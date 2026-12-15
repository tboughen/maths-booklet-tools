import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { frac } from "../engine/fraction";
import { cardFit } from "./family-fit";
import { MOVERS_KMH } from "./np17-review-measures";
import { averageSpeed, averageTable, DENSITIES, densityUnits, NP12_UNITS, PRESSES, pressureUnits, shiftDigits } from "./np12-units";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
type Fam = QuestionFamily<unknown>;
// [family, fewest distinct questions a level from 3,000 seeds (keys are the maths only), highest share of one answer]
const FAMILIES: [Fam, number[], number][] = [
  [averageSpeed as Fam, [150, 300, 500], 0.1],
  [densityUnits as Fam, [30, 30, 300], 0.1],
  [pressureUnits as Fam, [200, 200, 1500], 0.15],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).flatMap((help) =>
  (["card", "part"] as const).map((form) => ({ title: "", items: [], help, form }) as unknown as Card),
);
const tpl = (help: string, form = "card") => ({ title: "", items: [], help, form }) as unknown as Card;
type Spec = { headings: { text: string; italic: boolean; hidden?: boolean }[]; table: string[][]; steps: string[]; answerOnly?: boolean };
const tables = (card: Card) =>
  card.items.filter((i) => (i as unknown as { type: string; diagram?: { tool: string } }).type === "diagram")
    .map((i) => (i as unknown as { diagram: { tool: string; spec: Spec } }).diagram)
    .filter((d) => d.tool === "ratio-table").map((d) => d.spec);
const texts = (card: Card) => card.items.filter((i) => i.type === "text").map((i) => (i as unknown as { text: string }).text).join(" ");
const shown = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");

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

  it("30 cards in every help and form are valid, hide their answers and fit at printed size", () => {
    for (let i = 0; i < 30; i++) {
      for (const template of TEMPLATES) {
        const q = makeQuestion(fam, 1 + (i % fam.levels.length), `fit${i}`, { template });
        const p = cardSchema.safeParse(q.card);
        expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true);
        expect(cardFit(q.card, fam.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
        const json = JSON.stringify(q.card);
        expect(json).not.toMatch(/NaN|undefined|Infinity|\d\.\d*0000\d|99999/);
        expect(json).not.toMatch(/point move|decimal point/i);
        const last = q.card.items.at(-1) as unknown as { type: string; answer: string; given?: boolean };
        expect(last).toMatchObject({ type: "answerLine", answer: q.answer.replace(/ (km\/h|kg\/m³|g\/cm³|N\/m²|N\/cm²)$/, "") });
      }
    }
  }, 300_000);

  it("help and form never change the question, its key or its answer", () => {
    for (let i = 0; i < 20; i++) {
      const level = 1 + (i % fam.levels.length);
      const made = TEMPLATES.map((template) => makeQuestion(fam, level, `same${i}`, { template }));
      expect(new Set(made.map((q) => fam.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
      expect(makeQuestion(fam, level, `same${i}`).card).toEqual(makeQuestion(fam, level, `same${i}`, { template: tpl("full") }).card);
    }
  });

  it("ratio tables: upright unit headings, never × or ÷ 1; frame hides every number; none prints on the answers copy only", () => {
    for (const l of fam.levels) {
      for (let i = 0; i < 200; i++) {
        const full = makeQuestion(fam, l.level, `r${i}`);
        for (const s of tables(full.card)) {
          expect(s.headings.every((hd) => hd.italic === false && !hd.hidden)).toBe(true);
          for (const st of s.steps) { expect(st).not.toMatch(/[÷×] 1\]?$/); expect(st).toMatch(/^((left|right): )?\[[÷×] \d+\]$/); }
          expect(s.answerOnly).toBeUndefined();
        }
        for (const s of tables(makeQuestion(fam, l.level, `r${i}`, { template: tpl("frame") }).card)) {
          for (const c of [...s.table.flat(), ...s.steps]) expect(c === "" || /^((left|right): )?\[.*\]$/.test(c)).toBe(true);
        }
        for (const s of tables(makeQuestion(fam, l.level, `r${i}`, { template: tpl("none") }).card)) expect(s.answerOnly).toBe(true);
        // Units stay with their numbers: no plain space between a number and a unit.
        expect(texts(full.card)).not.toMatch(/\d (?:km\/h|kg\/m³|g\/cm³|N\/m²|N\/cm²|cm³|cm²|m³|m²|km|kg|minutes|hours?)(?![\w/])/);
      }
    }
  }, 300_000);

  it("part form leaves out the instruction; card form ends with it", () => {
    for (const l of fam.levels) {
      const first = (c: Card) => shown((c.items[0] as unknown as { text: string }).text);
      const card = first(makeQuestion(fam, l.level, "form").card);
      const part = first(makeQuestion(fam, l.level, "form", { template: tpl("full", "part") }).card);
      expect(card.startsWith(part)).toBe(true);
      expect(part.length).toBeLessThan(card.length);
      expect(card).toMatch(/\?$|\.$/);
    }
  });

  it("a set of 6 repeats nothing and next-door answers differ; review (10) and blind (5) sheets repeat nothing", () => {
    const set = makeSet(fam, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % fam.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(6);
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
    // np12.05 levels 1 and 2 have one question for each of about 33 real densities, so their sheets may repeat one.
    for (const l of fam.levels.filter((x) => !(fam === (densityUnits as unknown) && x.level < 3)))
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => fam.key(makeQuestion(fam, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        expect(new Set(keys).size).toBe(per);
      }
  });

  it("refuses an unknown help or form", () => {
    expect(() => makeQuestion(fam, 1, "x", { template: tpl("some") })).toThrow();
    expect(() => makeQuestion(fam, 1, "x", { template: tpl("full", "list") })).toThrow();
  });
});

const values = <V>(fam: QuestionFamily<V>, level: number, n = 1000) => Array.from({ length: n }, (_, i) => makeQuestion(fam, level, `v${level}-${i}`).values);

describe("np12.04-average-speed", () => {
  it("has the three NP12 unit families in order", () => {
    expect(NP12_UNITS.map((f) => f.id)).toEqual(["np12.04-average-speed", "np12.05-density-units", "np12.06-pressure-units"]);
  });

  it("hand-worked answers", () => {
    // 120 km in 2 h, then 90 km in 1 h: 210 km in 3 h, ÷ 3: 70 km/h.
    const one = { mode: "hours" as const, who: 3, d: [120, 90] as [number, number], t: [2, 1] as [number, number], stop: 0 };
    expect(averageSpeed.problems(one, 1)).toEqual([]);
    expect(averageSpeed.answer(one)).toBe("70 km/h");
    expect(averageSpeed.check(one)).toBe("70 km/h");
    // 8 km in 25 min, then 6 km in 15 min (Jess cycles): 14 km in 40 min, ÷ 2 to 20 min, × 3 to 60 min: 21 km/h.
    const two = { mode: "minutes" as const, who: 2, d: [8, 6] as [number, number], t: [25, 15] as [number, number], stop: 0 };
    expect(averageSpeed.problems(two, 2)).toEqual([]);
    expect(averageTable(two).steps).toEqual(["÷ 2", "× 3"]);
    expect(averageSpeed.answer(two)).toBe("21 km/h");
    // With a 15-minute stop: 14 km + 16 km = 30 km in 40 + 15 + 35 = 90 min, ÷ 3 to 30 min, × 2 to 60 min: 20 km/h.
    const three = { mode: "stop" as const, who: 2, d: [14, 16] as [number, number], t: [40, 35] as [number, number], stop: 15 };
    expect(averageSpeed.problems(three, 3)).toEqual([]);
    expect(averageTable(three).steps).toEqual(["÷ 3", "× 2"]);
    expect(averageSpeed.answer(three)).toBe("20 km/h");
    expect(averageSpeed.check(three)).toBe("20 km/h");
  });

  it("a two-hour total with whole hours is refused when the times are equal (the mean of the speeds would be right)", () => {
    const v = { mode: "hours" as const, who: 3, d: [60, 80] as [number, number], t: [1, 1] as [number, number], stop: 0 };
    expect(averageSpeed.problems(v, 1)).toContain("The parts take different times, so the mean of the two speeds is not the average speed.");
  });

  it("speeds suit the mover; journeys are believable; the stop only at level 3", () => {
    for (const level of [1, 2, 3]) {
      for (const v of values(averageSpeed, level, 1500)) {
        const [, , lo, hi, most] = MOVERS_KMH[v.who];
        const hours = level === 1 ? v.t[0] + v.t[1] : (v.t[0] + v.t[1] + v.stop) / 60;
        expect(hours).toBeLessThanOrEqual(most);
        for (const i of [0, 1]) {
          const s = level === 1 ? v.d[i] / v.t[i] : (v.d[i] * 60) / v.t[i];
          expect(s).toBeGreaterThanOrEqual(lo);
          expect(s).toBeLessThanOrEqual(hi);
        }
        expect(v.stop > 0).toBe(level === 3);
        const avg = Number(averageSpeed.answer(v).split(" ")[0]);
        expect(Number.isInteger(avg)).toBe(true);
        if (MOVERS_KMH[v.who][0] === "Ali" && hours >= 2) expect(avg).toBeLessThanOrEqual(90);
      }
    }
  });
});

describe("np12.05-density-units", () => {
  it("hand-worked answers", () => {
    const al = DENSITIES.findIndex(([n]) => n === "aluminium");
    const cu = DENSITIES.findIndex(([n]) => n === "copper");
    const ag = DENSITIES.findIndex(([n]) => n === "silver");
    const ice = DENSITIES.findIndex(([n]) => n === "ice");
    expect(densityUnits.answer({ mode: "to-kg", a: al, b: -1, first: "a" })).toBe("2700 kg/m³");
    expect(shown(densityUnits.answer({ mode: "to-kg", a: ag, b: -1, first: "a" }))).toBe("10 500 kg/m³");
    expect(densityUnits.answer({ mode: "to-kg", a: ice, b: -1, first: "a" })).toBe("920 kg/m³");
    expect(densityUnits.answer({ mode: "to-g", a: cu, b: -1, first: "a" })).toBe("8.9 g/cm³");
    expect(densityUnits.check({ mode: "to-g", a: ice, b: -1, first: "a" })).toBe("0.92 g/cm³");
    // Copper 8.9 g/cm³ against silver 10 500 kg/m³: 8900 kg/m³ < 10 500, so silver. Silver in g/cm³ against copper in kg/m³: silver.
    const v = { mode: "denser" as const, a: cu, b: ag, first: "a" as const };
    expect(densityUnits.problems(v, 3)).toEqual([]);
    expect(densityUnits.answer(v)).toBe("Silver");
    expect(densityUnits.check(v)).toBe("Silver");
    expect(densityUnits.answer({ mode: "denser", a: ag, b: cu, first: "b" })).toBe("Silver");
  });

  it("densities are real materials' (np17 table and a few more); level 3 is not always the bigger number", () => {
    const real = new Set(DENSITIES.map((m) => m[1]));
    const denser = new Set<string | number>();
    for (const level of [1, 2, 3]) for (const v of values(densityUnits, level)) {
      expect(real.has(DENSITIES[v.a][1])).toBe(true);
      if (level === 3) denser.add(densityUnits.features(v).denser);
    }
    expect(denser).toEqual(new Set(["g/cm³ one", "kg/m³ one"]));
  });

  it("the 1 000 000 cm³ row fits: wide unit headings (the tool's own rule), mass in kg (the tool holds up to 1 000 000)", () => {
    const q = makeQuestion(densityUnits, 1, "wide");
    const s = tables(q.card)[0];
    expect(s.headings.map((hd) => hd.text)).toEqual(["cm^3", "Mass (kg)"]);
    expect(s.table[1][0]).toBe("[1000000]");
    expect(shown(texts(q.card))).toContain("1 m³ = 1 000 000 cm³");
  });

  it("level 2 has a pupil-blank 'Mass of 1 cm³ = ____ g' line before the density, as level 1's kg line", () => {
    const cu = DENSITIES.findIndex(([n]) => n === "copper");
    for (const help of ["full", "frame"]) {
      const items = densityUnits.card({ mode: "to-g", a: cu, b: -1, first: "a" }, tpl(help)).items as unknown as { type: string; prefix?: string; suffix?: string; answer?: string }[];
      const lines = items.filter((i) => i.type === "answerLine");
      expect(lines.map((l) => [l.prefix, l.suffix, l.answer])).toEqual([["Mass of 1 cm³ =", " g", "8.9"], ["Density =", " g/cm³", "8.9"]]);
    }
    const none = makeQuestion(densityUnits, 2, "none", { template: tpl("none") }).card.items.filter((i) => i.type === "answerLine");
    expect(none).toHaveLength(1);
  });
});

describe("level 3 tables start empty: the value to change is in the question only", () => {
  it.each([[densityUnits as Fam], [pressureUnits as Fam]])("%#", (fam) => {
    for (let i = 0; i < 100; i++) for (const help of ["full", "frame"]) {
      for (const s of tables(makeQuestion(fam, 3, `empty${i}`, { template: tpl(help) }).card)) {
        for (const c of [...s.table.flat(), ...s.steps]) expect(c === "" || /^((left|right): )?\[.*\]$/.test(c)).toBe(true);
      }
    }
  });
});

describe("np12.06-pressure-units", () => {
  it("hand-worked answers", () => {
    const person = PRESSES.findIndex(([n]) => n === "a person's feet");
    const fridge = PRESSES.findIndex(([n]) => n === "a fridge");
    expect(shown(pressureUnits.answer({ mode: "to-m", a: person, pa: 12_500, b: -1, pb: 0, first: "a" }))).toBe("12 500 N/m²");
    expect(pressureUnits.answer({ mode: "to-cm", a: fridge, pa: 2500, b: -1, pb: 0, first: "a" })).toBe("0.25 N/cm²");
    expect(pressureUnits.check({ mode: "to-cm", a: fridge, pa: 2500, b: -1, pb: 0, first: "a" })).toBe("0.25 N/cm²");
    const v = { mode: "greater" as const, a: fridge, pa: 3000, b: PRESSES.findIndex(([n]) => n === "a wardrobe"), pb: 2500, first: "b" as const };
    expect(pressureUnits.problems(v, 3)).toEqual([]);
    expect(pressureUnits.answer(v)).toBe("The fridge");
    expect(pressureUnits.check(v)).toBe("The fridge");
  });

  it("pressures stay inside each object's range; level 3 is not always the bigger number", () => {
    const greater = new Set<string | number>();
    for (const level of [1, 2, 3]) for (const v of values(pressureUnits, level)) {
      const [, lo, hi] = PRESSES[v.a];
      expect(v.pa).toBeGreaterThanOrEqual(lo);
      expect(v.pa).toBeLessThanOrEqual(hi);
      if (level === 3) { greater.add(pressureUnits.features(v).greater); expect(v.b).not.toBe(v.a); }
    }
    expect(greater).toEqual(new Set(["N/cm² one", "N/m² one"]));
  });
});

describe("shiftDigits: the digits move, the point stays (N54)", () => {
  it("moves digits left and right exactly", () => {
    expect(shiftDigits("2.7", 3)).toEqual(frac(2700));
    expect(shiftDigits("0.25", 4)).toEqual(frac(2500));
    expect(shiftDigits("12 500", -4)).toEqual(frac(125, 100));
    expect(shiftDigits("920", -3)).toEqual(frac(92, 100));
    expect(() => shiftDigits("1e5", 1)).toThrow();
  });
});
