import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { directOrInverse, inverseProblems, proportionFormula } from "./np15-proportion";
import { exchangeRate, MIN_PAY, offers, pay, unitPrice } from "./np15-money";
import { F } from "./np15-helpers";
import { printedDocument, renderRatioSvg } from "../../../ratio-table-core/src/svg";
import { createRatioTable } from "../../../ratio-table-core/src/interchange";
import { combineRatios, fractionRatio, mixing } from "./np15-ratio";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const fam = (f: unknown) => f as QuestionFamily<unknown>;
// [family, fewest distinct questions a level (from 3,000 seeds), highest share of one answer].
const UNDER_TEST: [QuestionFamily<unknown>, number[], number][] = [
  [fam(directOrInverse), [1400, 1300, 90], 0.25],
  [fam(proportionFormula), [2500, 240], 0.12],
  [fam(inverseProblems), [1000, 900, 480, 780], 0.1],
  [fam(pay), [2400, 1200, 2400], 0.05],
  [fam(exchangeRate), [2000, 2300, 2300, 2200], 0.1],
  [fam(offers), [2400, 1350, 2400], 0.06],
  [fam(mixing), [1700, 1700, 2400, 2000], 0.05],
  [fam(combineRatios), [240, 180, 2300, 1000], 0.08],
  [fam(fractionRatio), [100, 80, 450, 44], 0.1],
];
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).map((help) => ({ title: "", items: [], help }) as unknown as Card);
const STARTER = { title: "", items: [], help: "none", starter: true } as unknown as Card;

describe.each(UNDER_TEST.map(([f, d, s]) => [f.id, f, d, s] as const))("%s", (_id, f, distinct, share) => {
  it("is registered", () => {
    expect(FAMILIES[f.id]).toBe(f);
    expect(f.levels.map((l) => l.level)).toEqual(distinct.map((_, i) => i + 1));
  });

  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of f.levels) {
      const r = sampleFamily(f, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      if (process.env.NP15_REPORT) process.stderr.write(JSON.stringify([f.id, l.level, r.distinct, r.topAnswer.share.toFixed(3), r.failed.slice(0, 2), r.features]) + "\n");
      expect(r.failed).toEqual([]);
      expect(r.distinct, `${f.id} level ${l.level}`).toBeGreaterThanOrEqual(Math.min(distinct[l.level - 1], Math.floor((SAMPLES * distinct[l.level - 1]) / 3000 / 2) || 1));
      expect(r.topAnswer.share, `${f.id} level ${l.level}`).toBeLessThan(share);
      for (const [name, counts] of Object.entries(r.features)) expect(Object.keys(counts).length, `${f.id} level ${l.level} feature ${name}`).toBeGreaterThan(0);
    }
  }, 600_000);

  it("200 cards a level are valid and fit a half-width column at printed size", () => {
    for (const l of f.levels)
      for (let i = 0; i < 200; i++) {
        const q = makeQuestion(f, l.level, `fit${i}`);
        const p = cardSchema.safeParse(q.card);
        expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true);
        expect(cardFit(q.card, f.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|—|\.\d*0{4,}\d/);
      }
  }, 600_000);

  it("every help and the starter form make valid cards that fit", () => {
    for (let i = 0; i < 24; i++)
      for (const template of [...TEMPLATES, STARTER]) {
        const q = makeQuestion(f, 1 + (i % f.levels.length), `form${i}`, { template });
        const p = cardSchema.safeParse(q.card);
        expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true);
        expect(cardFit(q.card, f.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
      }
  }, 600_000);

  it("help and the starter form never change the question or its answer", () => {
    for (let i = 0; i < 20; i++) {
      const level = 1 + (i % f.levels.length);
      const made = [...TEMPLATES, STARTER].map((template) => makeQuestion(f, level, `same${i}`, { template }));
      expect(new Set(made.map((q) => f.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
    }
  });

  it("a set of 6 repeats nothing and next-door answers differ", () => {
    const set = makeSet(f, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % f.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => f.key(q.values))).size).toBe(6);
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
  });

  it("review sheets (10 seeds) and blind sheets (5) of the big levels repeat nothing", () => {
    // A level of a few dozen questions (linked shares, 44) can meet one twice among 10 random seeds.
    for (const l of f.levels.filter((x) => distinct[x.level - 1] >= 1000))
      for (const [prefix, per] of [["sheet", 10], ["blind", 5]] as const) {
        const keys = Array.from({ length: per }, (_, i) => f.key(makeQuestion(f, l.level, `${prefix}-${l.level}-${i + 1}`).values));
        expect(new Set(keys).size, `${f.id} level ${l.level} ${prefix}`).toBe(per);
      }
  });

  it("refuses an unknown help", () => {
    expect(() => makeQuestion(f, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
  });

  it("hides every answer from the pupil copy, and help never fills one in", () => {
    for (const l of f.levels)
      for (const template of [...TEMPLATES, STARTER]) {
        const q = makeQuestion(f, l.level, "hide", { template });
        for (const item of q.card.items as unknown as { type: string; given?: boolean; answer?: unknown }[]) {
          expect(item.given).toBeUndefined();
          // No printed text states the answer.
          if (item.type === "text") expect(JSON.stringify(item)).not.toContain(JSON.stringify(q.answer).slice(1, -1).length > 3 ? JSON.stringify(q.answer).slice(1, -1) : "\u0000");
        }
      }
  });

  it("units and ratios stay with their numbers in the question text", () => {
    for (const l of f.levels)
      for (let i = 0; i < 100; i++) {
        const q = makeQuestion(f, l.level, `u${i}`);
        const raw = q.card.items.filter((x) => x.type === "text").map((x) => (x as unknown as { text: string }).text).join(" ");
        expect(raw).not.toMatch(/\d : \d/);
        expect(raw).not.toMatch(/\d (?:ml|kg|km)\b/);
      }
  });
});

describe("NP15 hand-worked answers (Edexcel questions)", () => {
  it("NP15.01", () => {
    // Doubling the workers halves the time; doubling the tickets doubles the cost.
    expect(directOrInverse.answer({ level: 3, picks: [8], kind: "direct", xs: [], ys: [], change: 0 })).toBe("It is halved");
    expect(directOrInverse.answer({ level: 3, picks: [0], kind: "direct", xs: [], ys: [], change: 0 })).toBe("It is doubled");
    expect(directOrInverse.check({ level: 3, picks: [8], kind: "direct", xs: [], ys: [], change: 2 })).toBe("It is doubled");
    expect(directOrInverse.answer({ level: 2, picks: [], kind: "inverse", xs: [2, 3, 4], ys: [60, 40, 30], change: 0 })).toBe("inversely proportional: *x* × *y* = 120 every time");
    expect(directOrInverse.check({ level: 2, picks: [], kind: "neither", xs: [2, 3, 4], ys: [9, 12, 15], change: 0 })).toBe("neither: *y* ÷ *x*: {9/2}, 4; *x* × *y*: 18, 36");
  });
  it("NP15.03: NOV 2025 2H Q10 (y = 4x, y = 5x + 3, y = 5/x, y = 3x²)", () => {
    const v = { level: 1, kinds: ["direct", "plus", "inverse", "square"] as ("direct" | "plus" | "inverse" | "square")[], as: [4, 5, 5, 3], bs: [0, 3, 0, 0], story: 0, a: 0, b: 0 };
    expect(proportionFormula.answer(v)).toBe("direct A, inverse C");
    expect(proportionFormula.check(v)).toBe("direct A, inverse C");
    expect(proportionFormula.answer({ level: 2, kinds: [], as: [], bs: [], story: 3, a: 2, b: 3 })).toBe("*C* = 2*m* + 3, neither");
  });
  it("NP15.04: NOV 2021 3H Q9a (12 people, 5 hours; 15 people take 4 hours)", () => {
    expect(inverseProblems.answer({ mode: "time", job: 1, n: 12, t: 5, m: 15, t2: 0 })).toBe("4 hours");
    expect(inverseProblems.check({ mode: "time", job: 1, n: 12, t: 5, m: 15, t2: 0 })).toBe("4 hours");
    expect(inverseProblems.answer({ mode: "hm", job: 2, n: 3, t: 6, m: 8, t2: 0 })).toBe("2 hours 15 minutes");
    expect(inverseProblems.answer({ mode: "more", job: 5, n: 6, t: 10, m: 0, t2: 4 })).toBe("9 painters");
  });
  it("NP15.05: JUN 2018 3F Q10 (12 hours at £8.40, 8 at £11.20: £190.40)", () => {
    const v = { mode: "rates" as const, who: 1, other: 2, place: 0, a: 840, b: 1120, x: 20, y: 8, times: 0, kind: "hour" as const, per: 0, count: 0 };
    expect(pay.answer(v)).toBe("£190.40");
    expect(pay.check(v)).toBe("£190.40");
    // Time and a half: 37 hours at £12.80 and 6 at £19.20 = £588.80.
    const o = { ...v, mode: "overtime" as const, a: 1280, b: 0, x: 37, y: 6, times: 3 };
    expect(pay.answer(o)).toBe("£588.80");
    expect(pay.check(o)).toBe("£588.80");
  });
  it("NP15.05: exchange rates (JUN 2019 3F Q21: £850 at 18.53 rand, 78 notes of 200 rand)", () => {
    const v = { mode: "notes" as const, cur: 0, place: 0, who: 0, rate: 1853, p: 85000, q: 200, good: 0 };
    expect(exchangeRate.answer(v)).toBe("78");
    expect(exchangeRate.check(v)).toBe("78");
    expect(exchangeRate.answer({ ...v, mode: "to", rate: 116, p: 35000, q: 0 })).toBe("406 euros");
  });
  it("NP15.08: MOCK SET 06 1F Q6 (5 tins for £3.00 against 4 tins for £2.00, 10 tins)", () => {
    const v = { mode: "multibuy" as const, shops: 0, item: 0, who: 0, p: [70, 70], offers: [{ kind: "for" as const, n: 5, x: 300 }, { kind: "for" as const, n: 4, x: 200 }], buy: 10, sizes: [], prices: [], off: 0, extra: 0 };
    expect(offers.answer(v)).toBe("Food Store, £5.40");
    expect(offers.check(v)).toBe("Food Store, £5.40");
    // NOV 2018 1F Q18: 400 g at 20% off £5 (100 g for each £1) against 520 g for £5 (104 g).
    const w = { ...v, mode: "percent" as const, sizes: [400, 400], prices: [500, 500], off: 20, extra: 30 };
    expect(offers.answer(w)).toBe("Food Store, 104 g for £1");
    expect(offers.check(w)).toBe("Food Store, 104 g for £1");
  });
  it("NP15.06: NOV 2018 1F Q15 (5 : 2, 300 ml juice and 200 ml lemonade: 420 ml)", () => {
    const v = { mode: "most" as const, mix: 3, who: 0, ra: 5, rb: 2, x: 300, y: 200, askB: false, na: 0, nb: 0 };
    expect(mixing.answer(v)).toBe("420 ml");
    expect(mixing.check(v)).toBe("420 ml");
  });
  it("NP15.07: JUN 2018 1F Q20 (7 : 4, 8 : 5, 50 bungalows: 140 houses); MOCK SET 08 3F Q19 (7 : 4, 3 : 2, 205: 60 vans)", () => {
    const v = { mode: "amount" as const, trio: 1, p: 7, q: 4, r: 8, s: 5, given: 2, asked: 0, k: 10 };
    expect(combineRatios.answer(v)).toBe("140");
    expect(combineRatios.check(v)).toBe("140");
    const w = { mode: "amount" as const, trio: 0, p: 7, q: 4, r: 3, s: 2, given: 3, asked: 1, k: 5 };
    expect(combineRatios.answer(w)).toBe("60");
    expect(combineRatios.check(w)).toBe("60");
  });
  it("NP15.10: JUN 2018 1F Q17 (1/4 contain nuts: 1 : 3); NOV 2020 2F Q19 (Linda: 3/10)", () => {
    const base = { ctx: 1, who: [0, 1, 2], p: 0, q: 0, ask: 0, form: true };
    expect(fractionRatio.answer({ ...base, mode: "to-ratio", a: 1, b: 4 })).toBe("1 : 3");
    expect(fractionRatio.answer({ ...base, mode: "linked", a: 3, b: 2, ask: 1 })).toBe("{3/10}");
    expect(fractionRatio.check({ ...base, mode: "linked", a: 3, b: 2, ask: 1 })).toBe("{3/10}");
  });
});

describe("NP15 sign-off round 1 fixes (19 Dec 2026)", () => {
  const n = 3000;
  it("np15.06-mixing level 3: the amounts are believable and roughly in the ratio", () => {
    for (let i = 0; i < n; i++) {
      const v = makeQuestion(mixing, 3, `m${i}`).values;
      const lotsA = v.x / v.ra, lotsB = v.y / v.rb;
      expect(Math.min(lotsA, lotsB) / Math.max(lotsA, lotsB)).toBeGreaterThanOrEqual(0.5);
      if (v.ra < v.rb) expect(v.x).toBeLessThan(v.y);
      if (v.ra > v.rb) expect(v.x).toBeGreaterThan(v.y);
      const greatest = Number(mixing.answer(v).split(" ")[0].replace(/\s/g, ""));
      const ml = mixing.answer(v).endsWith("ml");
      expect(greatest).toBeGreaterThanOrEqual(ml ? 200 : 8);
      expect(Math.max(v.x, v.y)).toBeLessThanOrEqual(ml ? 3000 : 60);
      expect(Math.min(v.x, v.y)).toBeGreaterThanOrEqual(ml ? 20 : 2);
    }
    // The round-1 faults are refused: 185 ml of feed with 15 ml of water (1 : 15); 210 ml squash with 60 ml water.
    const bad = { mode: "most" as const, mix: 5, who: 3, ra: 1, rb: 15, x: 185, y: 15, askB: false, na: 0, nb: 0 };
    expect(mixing.problems(bad, 3).length).toBeGreaterThan(0);
    expect(mixing.problems({ ...bad, mix: 2, ra: 1, rb: 6, x: 210, y: 60 }, 3).length).toBeGreaterThan(0);
  });

  it("np15.05-pay: every basic, by-the-item and implied hourly rate is at least £12.75 at every level", () => {
    expect(MIN_PAY).toBeGreaterThanOrEqual(1271);
    for (const level of [1, 2, 3])
      for (let i = 0; i < n; i++) {
        const v = makeQuestion(pay, level, `w${i}`).values;
        const rates = v.mode === "compare" ? [v.a, v.kind === "hour" ? v.per : v.kind === "item" ? v.per * v.count : v.per / 52 / v.count] : v.mode === "rates" ? [v.a, v.b] : [v.a];
        for (const r of rates) expect(r, JSON.stringify(v)).toBeGreaterThanOrEqual(MIN_PAY);
      }
  });

  it("np15.05-exchange-rate: ratio tables print money and rates as the question writes them", () => {
    // £1 = 1.90 Canadian dollars: 820.80 dollars back into pounds is £432.
    const v = { mode: "from" as const, cur: 2, place: 0, who: 0, rate: 190, p: 43200, q: 0, good: 0 };
    expect(exchangeRate.problems(v, 2)).toEqual([]);
    const spec = (exchangeRate.card(v) as unknown as { items: { type: string; diagram?: { tool: string; spec: unknown } }[] }).items.find((x) => x.diagram?.tool === "ratio-table")!.diagram!.spec;
    const svg = renderRatioSvg(createRatioTable(spec).document, "answer");
    for (const text of ["1.90", "820.80", "432"]) expect(svg).toContain(`>${text}<`);
    expect(svg).not.toContain(">1.9<");
    expect(svg).not.toContain("432.00");
    // Every level's tables: no money or rate printed to 1 decimal place (the steps are multipliers, printed as they are).
    for (const level of [1, 2, 3])
      for (let i = 0; i < 200; i++) {
        const q = makeQuestion(exchangeRate, level, `x${i}`);
        const d = (q.card.items as unknown as { diagram?: { tool: string; spec: unknown } }[]).find((x) => x.diagram?.tool === "ratio-table");
        if (!d) continue;
        const doc = createRatioTable(d.diagram!.spec).document;
        for (const row of printedDocument(doc).rows) for (const c of row.cells) if (c.kind === "number" || c.kind === "hidden") expect(c.value, JSON.stringify(d)).not.toMatch(/\.\d$/);
      }
  });

  it("np15.08-offers level 3: unit prices of £1 or more read in pounds, below £1 in pence", () => {
    expect(unitPrice(F(104))).toBe("£1.04");
    expect(unitPrice(F(100))).toBe("£1");
    expect(unitPrice(F(43, 2))).toBe("21.5p");
    const v = { mode: "three" as const, shops: 0, item: 3, who: 0, p: [], offers: [], buy: 0, sizes: [250, 500, 1000], prices: [275, 580, 1000], off: 0, extra: 0 };
    expect(offers.problems(v, 3)).toEqual([]);
    expect(offers.answer(v)).toBe("Large, £1 for 100 ml");
    expect(offers.check(v)).toBe("Large, £1 for 100 ml");
    const lines = offers.card(v).items.filter((x) => x.type === "answerLine") as unknown as { prefix: string; suffix: string; answer: string }[];
    expect(lines.slice(0, 3).map((l) => [l.prefix, l.answer, l.suffix])).toEqual([["Small, 100 ml: £", "1.10", ""], ["Medium, 100 ml: £", "1.16", ""], ["Large, 100 ml: £", "1", ""]]);
    for (let i = 0; i < n; i++) {
      const q = makeQuestion(offers, 3, `s${i}`);
      expect(q.answer).not.toMatch(/\d{3}(?:\.\d)?p/);
      for (const l of q.card.items.filter((x) => x.type === "answerLine") as unknown as { prefix: string; suffix: string; answer: string }[])
        if (l.suffix === "p") expect(Number(l.answer), q.answer).toBeLessThan(100);
    }
  });
});
