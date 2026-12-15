import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { frac } from "../engine/fraction";
import { cardFit } from "./family-fit";
import { INGREDIENTS } from "./np17-review-proportion";
import {
  chainOf, COMPARE_KINDS, ITEMS, MINUTE_MOVERS, MS_KINDS, MS_VALUES, NP12_RATES, np1201Multiplier, np1202RateMeaning, np1203SpeedMinutes, np1209CompareSpeeds,
  RATE_MOVERS, SECOND_MOVERS, TRAVELLERS, UNIT_NAMES, type CompareValues, type MinutesValues, type MultiplierValues, type RateValues,
} from "./np12-rates";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
type Fam = QuestionFamily<unknown>;
// [family, fewest distinct questions a level (of 3,000), highest share of one answer]
const FAMILIES: [Fam, number[], number][] = [
  [np1201Multiplier as Fam, [2000, 2000, 2000], 0.02],
  [np1202RateMeaning as Fam, [100, 800, 1500], 0.15],
  [np1203SpeedMinutes as Fam, [600, 300, 600], 0.1],
  [np1209CompareSpeeds as Fam, [1500, 300, 400], 0.15],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) => (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card));
type Flat = { type: string; text?: string; items?: Flat[] };
/** Every item, with a lettered part's own items after it. */
const flat = (items: readonly unknown[]): Flat[] => (items as Flat[]).flatMap((i) => (i.type === "part" ? [i, ...flat(i.items ?? [])] : [i]));
const texts = (card: Card) => flat(card.items).filter((i) => i.type === "text" || i.type === "part").map((i) => i.text).join(" ");
type Diagram = { type: "diagram"; diagram: { tool: string; spec: { headings?: { text: string; italic: boolean }[]; table: string[][]; steps?: string[]; answerOnly?: boolean } } };
const tables = (card: Card) => (flat(card.items) as unknown as Diagram[]).filter((x) => x.type === "diagram" && x.diagram.tool === "ratio-table");
const shown = (s: string) => s.replace(/\u00a0/g, " ");

describe.each(FAMILIES.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, fam, distinct, share) => {
  it(`every level: ${SAMPLES} samples keep the rules, with answers spread out`, () => {
    expect(fam.levels.map((l) => l.level)).toEqual(distinct.map((_, i) => i + 1));
    for (const l of fam.levels) {
      const r = sampleFamily(fam, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      expect(r.failed.slice(0, 3)).toEqual([]);
      expect(r.distinct).toBeGreaterThanOrEqual(distinct[l.level - 1]);
      expect(r.topAnswer.share).toBeLessThan(share);
    }
  }, 600_000);

  it("cards are valid and fit at printed size in every help and form", () => {
    for (let i = 0; i < 30; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        { const p = cardSchema.safeParse(q.card); expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true); }
        const fit = cardFit(q.card, fam.columns ?? 2);
        expect(fit.issues, JSON.stringify(q.card)).toEqual([]);
        expect(fit.height).toBeLessThan(200);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|\d\.\d*0{4,}|decimal point/);
      }
    }
  }, 600_000);

  it("help and form never change the question or its answer", () => {
    for (let i = 0; i < 20; i++) {
      const level = 1 + (i % fam.levels.length);
      const made = TEMPLATES.map((template) => makeQuestion(fam, level, `same${i}`, { template }));
      expect(new Set(made.map((q) => fam.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
    }
  });

  it("answers are hidden; ratio tables never × or ÷ 1; units print upright and stay with their numbers", () => {
    for (const l of fam.levels) {
      for (let i = 0; i < 300; i++) {
        const q = makeQuestion(fam, l.level, `r${l.level}-${i}`);
        const json = JSON.stringify(q.card);
        expect(json).toMatch(/"answer"|\[/);
        for (const d of tables(q.card)) {
          for (const s of d.diagram.spec.steps ?? []) expect(s).not.toMatch(/[÷×] 1\]?$/);
          expect(d.diagram.spec.headings?.every((x) => x.italic === false)).toBe(true);
          for (const row of d.diagram.spec.table) for (const c of row) expect(c.replace(/[[\]]/g, "").length).toBeLessThanOrEqual(6);
        }
        expect(texts(q.card)).not.toMatch(/\d (?:km\/h|m\/s|g\/cm³|N\/m²|cm³|cm²|m²|km|cm|kg|ml|m|g|minutes|seconds|hours)(?![\w/])/);
      }
    }
  }, 300_000);

  it("a set repeats nothing (6 mixed, or 10 of one level); review sheets (10 seeds) and blind sheets (5) rarely repeat", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
    for (const l of fam.levels) {
      const one = makeSet(fam, { levels: Array(10).fill(l.level), seed: `set${l.level}` });
      expect(new Set(one.map((q) => fam.key(q.values))).size).toBe(10);
      expect(new Set(one.map((q) => texts(q.card))).size).toBe(10);
    }
    // Sample sheets are 10 independent seeds: a level of a few hundred questions may repeat one.
    for (const l of fam.levels)
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => fam.key(makeQuestion(fam, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        expect(new Set(keys).size).toBeGreaterThanOrEqual(distinct[l.level - 1] >= 1000 ? per : per - 1);
      }
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
    expect(() => makeQuestion(fam, 1, "x", { template: { title: "", items: [], form: "list" } as unknown as Card })).toThrow();
  });
});

const values = <V>(fam: QuestionFamily<V>, level: number, n = 600) => Array.from({ length: n }, (_, i) => makeQuestion(fam, level, `v${level}-${i}`).values);

describe("NP12 rates: registry", () => {
  it("has the four families", () => {
    expect(NP12_RATES.map((f) => f.id)).toEqual(["np12.01-multiplier", "np12.02-rate-meaning", "np12.03-speed-minutes", "np12.09-compare-speeds"]);
  });
});

describe("np12.01-multiplier", () => {
  it("hand-worked answers", () => {
    const cases: [MultiplierValues, string][] = [
      [{ level: 1, ctx: "cost", thing: 0, who: 0, u: 500, a: 4, b: 12 }, "£6"], // 4 pens £2, × 3
      [{ level: 1, ctx: "travel", thing: 0, who: 0, u: 40, a: 6, b: 2 }, "8 km"], // 24 km in 6 hours, ÷ 3
      [{ level: 2, ctx: "recipe", thing: 0, who: 0, u: 250, a: 6, b: 10 }, "250 g"], // 150 g for 6, 25 g for 1
      [{ level: 2, ctx: "cost", thing: 1, who: 0, u: 1250, a: 3, b: 7 }, "£8.75"], // 3 notebooks £3.75, £1.25 for 1
      [{ level: 2, ctx: "pay", thing: 0, who: 0, u: 9500, a: 3, b: 5 }, "£47.50"],
      [{ level: 3, ctx: "cost", thing: 0, who: 0, u: 500, a: 8, b: 12 }, "£6"], // 8 to 12 is × 1.5
      [{ level: 3, ctx: "recipe", thing: 0, who: 0, u: 500, a: 10, b: 4 }, "200 g"], // 10 to 4 is × 0.4
    ];
    for (const [v, want] of cases) {
      expect(np1201Multiplier.problems(v, v.level)).toEqual([]);
      expect(np1201Multiplier.answer(v)).toBe(want);
      expect(np1201Multiplier.check(v)).toBe(want);
    }
    // 4 to 6 has a decimal multiplier (× 1.5), so it is level 3, never level 2.
    expect(np1201Multiplier.problems({ level: 2, ctx: "cost", thing: 0, who: 0, u: 500, a: 4, b: 6 }, 2).join()).toMatch(/short decimal/);
    // Division to 1 is short division: not ÷ 21, and not a five-digit amount.
    expect(np1201Multiplier.problems({ level: 2, ctx: "pay", thing: 0, who: 0, u: 12500, a: 21, b: 34 }, 2).join()).toMatch(/short division/);
    expect(np1201Multiplier.problems({ level: 2, ctx: "pay", thing: 0, who: 0, u: 10500, a: 18, b: 25 }, 2).join()).toMatch(/short division|4 digits/);
    // 3 packs cost £3: £1 for 1 does nothing.
    expect(np1201Multiplier.problems({ level: 2, ctx: "cost", thing: 7, who: 0, u: 1000, a: 3, b: 17 }, 2).join()).toMatch(/not 1/);
    // Level 3 has no travel: a speed goes through 1 hour.
    expect(np1201Multiplier.problems({ level: 3, ctx: "travel", thing: 0, who: 0, u: 40, a: 4, b: 3 }, 3).join()).toMatch(/no travel/);
  });

  it("level 2 divides by 2 to 9, 10 or 12 with at most 4 digits; level 3 is never travel; the value for 1 is never 1", () => {
    for (const v of values(np1201Multiplier, 2)) expect([2, 3, 4, 5, 6, 7, 8, 9, 10, 12]).toContain(v.a);
    for (const v of values(np1201Multiplier, 3)) expect(v.ctx).not.toBe("travel");
    for (const level of [1, 2, 3]) for (const v of values(np1201Multiplier, level)) expect(v.ctx === "cost" || v.ctx === "pay" ? [10, 1000] : [10]).not.toContain(v.u);
  });

  it("level 2 is friendly without a calculator: the amount for 1 is whole, or .5 times at most 6", () => {
    for (const v of values(np1201Multiplier, 2, 3000)) {
      const one = v.u / 10;
      if (!Number.isInteger(one)) { expect(one % 1).toBe(0.5); expect(v.b).toBeLessThanOrEqual(6); }
    }
    // 273 g for 6 people is 45.5 g for 1, then × 11: too hard.
    expect(np1201Multiplier.problems({ level: 2, ctx: "recipe", thing: 4, who: 0, u: 455, a: 6, b: 11 }, 2).join()).toMatch(/\.5/);
  });

  it("recipes ask how many grams or millilitres are needed", () => {
    for (let i = 0; i < 300; i++) {
      const q = makeQuestion(np1201Multiplier, 1 + (i % 3), `g${i}`);
      if (q.values.ctx !== "recipe") continue;
      expect(shown(texts(q.card))).toMatch(/Work out how many (grams|millilitres) of \w+ are needed for \d+ people\.$/);
      expect(texts(q.card)).not.toMatch(/how much/);
    }
  });

  it("level 3 steps print the decimal multiplier; level 2 goes through 1", () => {
    const q3 = makeQuestion(np1201Multiplier, 3, "m3");
    expect(tables(q3.card)[0].diagram.spec.steps?.[0]).toMatch(/^\[× \d\.\d+\]$/);
    const q2 = makeQuestion(np1201Multiplier, 2, "m2");
    expect(tables(q2.card)[0].diagram.spec.table[1][0]).toBe("1");
  });

  it("ranges: prices, pay, recipe amounts and steady speeds are believable", () => {
    for (const level of [1, 2, 3]) {
      for (const v of values(np1201Multiplier, level)) {
        expect(v.a).toBeGreaterThanOrEqual(2);
        expect(v.b).toBeGreaterThanOrEqual(2);
        if (v.ctx === "cost") { expect(v.u).toBeGreaterThanOrEqual(ITEMS[v.thing][2] * 10); expect(v.u).toBeLessThanOrEqual(ITEMS[v.thing][3] * 10); expect(Math.max(v.a, v.b)).toBeLessThanOrEqual(ITEMS[v.thing][4]); }
        if (v.ctx === "pay") { expect(v.u).toBeGreaterThanOrEqual(9000); expect(v.u).toBeLessThanOrEqual(15000); expect(Math.max(v.a, v.b)).toBeLessThanOrEqual(40); }
        if (v.ctx === "recipe") { expect(v.u / 10).toBeGreaterThanOrEqual(INGREDIENTS[v.thing][2]); expect(v.u / 10).toBeLessThanOrEqual(INGREDIENTS[v.thing][3]); }
        if (v.ctx === "travel") { expect(v.u / 10).toBeGreaterThanOrEqual(TRAVELLERS[v.thing][2]); expect(v.u / 10).toBeLessThanOrEqual(TRAVELLERS[v.thing][3]); expect(Math.max(v.a, v.b)).toBeLessThanOrEqual(TRAVELLERS[v.thing][4]); }
      }
    }
  });
});

describe("np12.02-rate-meaning", () => {
  it("hand-worked answers", () => {
    const meaning: RateValues = { mode: "meaning", who: 0, r: 48, k: 3, times: [] };
    expect(np1202RateMeaning.problems(meaning, 2)).toEqual([]);
    expect(np1202RateMeaning.answer(meaning)).toBe("144 km");
    expect(np1202RateMeaning.check(meaning)).toBe("144 km");
    const fill: RateValues = { mode: "fill", who: 0, r: 48, k: 0, times: [[2, 1], [1, 2], [5, 2]] };
    expect(np1202RateMeaning.problems(fill, 3)).toEqual([]);
    expect(np1202RateMeaning.answer(fill)).toBe("96 km, 24 km, 120 km");
    expect(np1202RateMeaning.check(fill)).toBe("96 km, 24 km, 120 km");
    for (let who = 0; who < UNIT_NAMES.length; who++) {
      const pressure = UNIT_NAMES[who][0] === "pressure";
      const v: RateValues = { mode: "unit", who, r: 0, k: pressure ? 0 : 1, times: [] };
      expect(np1202RateMeaning.problems(v, 1)).toEqual([]);
      // Pressure names the force first, in its unit's order (N/m²): swapped is refused.
      if (pressure) expect(np1202RateMeaning.problems({ ...v, k: 1 }, 1)).toEqual(["Pressure names the force first, as its unit does."]);
      expect(np1202RateMeaning.check(v)).toBe(np1202RateMeaning.answer(v));
    }
    expect(np1202RateMeaning.answer({ mode: "unit", who: 5, r: 0, k: 0, times: [] })).toBe("g/cm³");
  });

  it("levels: name the unit, then what the rate means, then fill the table; at least 60 unit questions", () => {
    expect(np1202RateMeaning.levels.map((l) => l.name)).toEqual(["Name the unit", "What the rate means", "Fill the ratio table"]);
    expect(UNIT_NAMES.reduce((n, u) => n + u[1].length * 2, 0)).toBeGreaterThanOrEqual(60);
  });

  it("what the rate means is the pupil's: no printed meaning, the 1 row's distance and the sentence are blanks", () => {
    for (const template of TEMPLATES) {
      const q = makeQuestion(np1202RateMeaning, 2, "mean", { template });
      const v = q.values;
      expect(texts(q.card)).not.toMatch(/ means \d/);
      const frame = flat(q.card.items).find((x) => x.type === "answerLine" && (x as unknown as { blanks?: unknown[] }).blanks) as unknown as { prefix: string; blanks: { answer: string }[] };
      expect(frame.prefix).toBe("");
      const plain = flat(q.card.items).filter((i) => i.type === "text").map((i) => i.text).join(" ");
      expect(shown(plain)).toMatch(new RegExp(`${v.r} (km/h|m/s) means$`));
      expect(frame.blanks.map((b) => b.answer)).toEqual([String(v.r), "1"]);
      const t0 = tables(q.card)[0];
      if (!t0.diagram.spec.answerOnly) expect(t0.diagram.spec.table.flat()).not.toContain(String(v.r));
    }
  });

  it("chains go from the 1 row by whole steps", () => {
    expect(chainOf([frac(2), frac(5), frac(1, 2)])).toEqual([frac(2), frac(1, 2), frac(5)]);
    expect(chainOf([frac(2), frac(4), frac(1, 2)])).toEqual([frac(1, 2), frac(2), frac(4)]); // ÷ 2, × 4, × 2 rather than × 2, × 2, ÷ 8
    expect(chainOf([frac(3, 2), frac(2), frac(5)])).toBeNull();
  });

  it("level 3 always has half an hour for km/h; the times print with full and frame help; none lays nothing out", () => {
    for (const v of values(np1202RateMeaning, 3)) if (RATE_MOVERS[v.who][3] === "kmh") expect(v.times.some(([n, d]) => n === 1 && d === 2)).toBe(true);
    const made = (["full", "frame", "none"] as const).map((help) => makeQuestion(np1202RateMeaning, 3, "t", { template: { title: "", items: [], help } as unknown as Card }).card);
    for (const c of made.slice(0, 2)) {
      const rows = tables(c)[0].diagram.spec.table;
      expect(rows.slice(1).every((r) => !r[0].startsWith("["))).toBe(true);
      expect(tables(c)[0].diagram.spec.answerOnly).toBeUndefined();
    }
    // Each help gives less: full prints the rate and steps, frame only the times, none no table (an answer line a time).
    expect(new Set(made.map((c) => JSON.stringify(c))).size).toBe(3);
    expect(tables(made[2])[0].diagram.spec.answerOnly).toBe(true);
    const lines = flat(made[2].items).filter((x) => x.type === "answerLine") as unknown as { prefix: string; answer: string; inline: boolean }[];
    // One part a time, each with a lone short line.
    expect(lines.every((x) => x.inline && x.prefix === "")).toBe(true);
    expect(lines.map((x) => x.answer).join(" km, ") + " km").toBe(makeQuestion(np1202RateMeaning, 3, "t").answer);
    // In part form the times still show, on the answer lines.
    const part = makeQuestion(np1202RateMeaning, 3, "t", { template: { title: "", items: [], help: "none", form: "part" } as unknown as Card }).card;
    expect((part.items.filter((x) => x.type === "part") as unknown as { text: string }[]).every((x) => /^(Half an hour|[\d.]+ (hours|seconds)):$/.test(shown(x.text)))).toBe(true);
  });

  it("level 1 full help is one short example line", () => {
    for (let i = 0; i < 50; i++) {
      const q = makeQuestion(np1202RateMeaning, 1, `ex${i}`);
      expect(shown(texts(q.card))).toMatch(/Example: (km in 1 hour gives km\/h|m in 1 second gives m\/s)\.$/);
    }
  });

  it("speeds suit the mover", () => {
    for (const level of [2, 3]) for (const v of values(np1202RateMeaning, level)) { expect(v.r).toBeGreaterThanOrEqual(RATE_MOVERS[v.who][4]); expect(v.r).toBeLessThanOrEqual(RATE_MOVERS[v.who][5]); }
  });
});

describe("np12.03-speed-minutes", () => {
  it("hand-worked answers", () => {
    const cases: [MinutesValues, string][] = [
      [{ level: 1, who: 0, s: 50, m: 20 }, "5 m/s"], // 100 m in 20 seconds
      [{ level: 1, who: 3, s: 15, m: 40 }, "1.5 m/s"], // 60 m in 40 seconds
      [{ level: 1, who: 2, s: 270, m: 9 }, "27 m/s"], // 243 m in 9 seconds
      [{ level: 2, who: 2, s: 160, m: 30 }, "16 km/h"], // 8 km in 30 minutes
      [{ level: 2, who: 3, s: 600, m: 15 }, "60 km/h"], // 15 km in 15 minutes
      [{ level: 2, who: 0, s: 48, m: 15 }, "4.8 km/h"], // 1.2 km in 15 minutes
      [{ level: 3, who: 2, s: 180, m: 40 }, "18 km/h"], // 12 km in 40 minutes: ÷ 2, × 3
      [{ level: 3, who: 3, s: 600, m: 45 }, "60 km/h"], // 45 km in 45 minutes: ÷ 3, × 4
      [{ level: 3, who: 3, s: 500, m: 48 }, "50 km/h"], // 40 km in 48 minutes: ÷ 4 to 12, × 5
    ];
    for (const [v, want] of cases) {
      expect(np1203SpeedMinutes.problems(v, v.level)).toEqual([]);
      expect(np1203SpeedMinutes.answer(v)).toBe(want);
      expect(np1203SpeedMinutes.check(v)).toBe(want);
    }
    // Level 1 divides by an easy number of seconds, and never to 1 m/s.
    expect(np1203SpeedMinutes.problems({ level: 1, who: 3, s: 10, m: 14 }, 1).join()).toMatch(/divides easily.*not 1 m\/s|not 1 m\/s/);
    expect(np1203SpeedMinutes.problems({ level: 1, who: 0, s: 40, m: 17 }, 1).join()).toMatch(/divides easily/);
    const q = makeQuestion(np1203SpeedMinutes, 3, "x");
    expect(shown(texts(q.card))).toMatch(/km in (40|45|50|24|36|48) minutes\. Work out/);
  });

  it("levels: one division to 1 second, then one step to 60 minutes, then two steps", () => {
    expect(np1203SpeedMinutes.levels.map((l) => l.name)).toEqual(["Metres per second", "Half and quarter hours", "Other minutes"]);
    for (const level of [1, 2, 3])
      for (let i = 0; i < 100; i++) expect(tables(makeQuestion(np1203SpeedMinutes, level, `st${i}`).card)[0].diagram.spec.steps).toHaveLength(level === 3 ? 2 : 1);
  });

  it("speeds suit the mover", () => {
    for (const level of [2, 3]) for (const v of values(np1203SpeedMinutes, level)) { expect(v.s).toBeGreaterThanOrEqual(MINUTE_MOVERS[v.who][3] * 10); expect(v.s).toBeLessThanOrEqual(MINUTE_MOVERS[v.who][4] * 10); }
    for (const v of values(np1203SpeedMinutes, 1)) { expect(v.s).toBeGreaterThanOrEqual(SECOND_MOVERS[v.who][3]); expect(v.s).toBeLessThanOrEqual(SECOND_MOVERS[v.who][4]); }
  });
});

describe("np12.09-compare-speeds", () => {
  it("hand-worked answers", () => {
    // Mia (index 0) cycles 54 km in 3 hours (18 km/h); Ali (1) cycles 80 km in 4 hours (20 km/h).
    const same: CompareValues = { mode: "same", kind: 2, a: 0, b: 1, sa: 18, sb: 20, ta: 3, tb: 4, d: 0 };
    expect(np1209CompareSpeeds.problems(same, 1)).toEqual([]);
    expect(np1209CompareSpeeds.answer(same)).toBe("Ali");
    expect(np1209CompareSpeeds.check(same)).toBe("Ali");
    // 20 m/s = 72 km/h, faster than 70 km/h.
    const units: CompareValues = { mode: "units", kind: 2, a: 0, b: 1, sa: 20, sb: 70, ta: 1, tb: 0, d: 0 };
    expect(np1209CompareSpeeds.problems(units, 2)).toEqual([]);
    expect(np1209CompareSpeeds.answer(units)).toBe("Mia");
    expect(np1209CompareSpeeds.check(units)).toBe("Mia");
    // 12 km: Mia at 16 km/h takes 45 minutes; Ali at 24 km/h takes 30 minutes but sets off 10 minutes later: Ali at 40.
    const arrive: CompareValues = { mode: "arrive", kind: 2, a: 0, b: 1, sa: 16, sb: 24, ta: 10, tb: 0, d: 12 };
    expect(np1209CompareSpeeds.problems(arrive, 3)).toEqual([]);
    expect(np1209CompareSpeeds.answer(arrive)).toBe("Ali");
    expect(np1209CompareSpeeds.check(arrive)).toBe("Ali");
    expect(np1209CompareSpeeds.answer({ ...arrive, ta: 20 })).toBe("Mia");
    // Each arrival time has its own line: Mia 45, Ali 10 + 30 = 40 minutes after Mia sets off.
    const lines = (np1209CompareSpeeds.card(arrive).items as unknown as { type: string; prefix?: string; answer?: string }[]).filter((x) => x.type === "answerLine");
    expect(lines.map((x) => [shown(x.prefix ?? ""), x.answer])).toEqual([["Mia:", "45"], ["Ali:", "40"], ["Arrives first:", "Ali"]]);
    // 2 m/s = 7.2 km/h, slower than 8 km/h.
    const slow: CompareValues = { mode: "units", kind: 0, a: 0, b: 1, sa: 2, sb: 8, ta: 1, tb: 0, d: 0 };
    expect(np1209CompareSpeeds.problems(slow, 2)).toEqual([]);
    expect(np1209CompareSpeeds.answer(slow)).toBe("Ali");
    expect(np1209CompareSpeeds.check(slow)).toBe("Ali");
  });

  it("both winners come up at every level", () => {
    for (const level of [1, 2, 3]) {
      const wins = new Set(values(np1209CompareSpeeds, level, 300).map((v) => np1209CompareSpeeds.features(v).winner));
      expect(wins.size).toBe(2);
    }
  });

  it("ranges: speeds suit the movers; m/s values are friendly", () => {
    for (const v of values(np1209CompareSpeeds, 1)) for (const s of [v.sa, v.sb]) { expect(s).toBeGreaterThanOrEqual(COMPARE_KINDS[v.kind][2]); expect(s).toBeLessThanOrEqual(COMPARE_KINDS[v.kind][3]); }
    const l2 = values(np1209CompareSpeeds, 2);
    for (const v of l2) { expect([2, 4, 5, 8, 10, 15, 20, 25, 30]).toContain(v.sa); expect(MS_KINDS[v.kind][2] as readonly number[]).toContain(v.sa); }
    // No m/s value dominates.
    expect(MS_VALUES).toEqual([2, 4, 5, 8, 10, 15, 20, 25, 30]);
    for (const m of MS_VALUES) expect(l2.filter((v) => v.sa === m).length / l2.length).toBeLessThan(0.2);
    for (const v of values(np1209CompareSpeeds, 3)) { expect(v.sa).toBeLessThan(v.sb); expect([5, 10, 15, 20]).toContain(v.ta); }
  });
});
