import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { compareRatio, simplifyRatio, writeRatio } from "./np5-ratio";
import { ratioOneValue, shareBar } from "./np5-bar";
import { multiplier, recipe } from "./np5-proportion";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const fam = (f: unknown) => f as QuestionFamily<unknown>;
// [family, fewest distinct questions a level (from 3,000 seeds), highest share of one answer].
const UNDER_TEST: [QuestionFamily<unknown>, number[], number][] = [
  [fam(writeRatio), [1650, 1450, 2400, 1350], 0.08],
  [fam(simplifyRatio), [220, 500, 350, 280], 0.09],
  [fam(shareBar), [520, 850, 840], 0.04],
  [fam(ratioOneValue), [640, 1550, 1700], 0.04],
  [fam(multiplier), [1900, 2050, 2280, 1720], 0.02],
  [fam(recipe), [2280, 2300, 1750, 2300], 0.08],
  [fam(compareRatio), [20, 18, 2000], 0.15],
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
      if (process.env.NP5_REPORT) process.stderr.write(JSON.stringify([f.id, l.level, r.distinct, r.topAnswer.share.toFixed(3), r.failed.slice(0, 2), r.features]) + "\n");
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

});

describe("NP5 hand-worked answers (Edexcel questions)", () => {
  const both = (f: QuestionFamily<unknown>, v: unknown) => [f.answer(v), f.check(v)];
  it("NP5.01: NOV 2019 3F Q6 (3 shaded, 5 unshaded: 3 : 5); MOCK SET 04 2F Q3 (rods 12 cm and 7 cm: 12 : 7)", () => {
    expect(both(fam(writeRatio), { level: 1, ctx: 0, rows: 2, cols: 4, shaded: [0, 1, 2], amounts: [3, 5], order: [0, 1] })).toEqual(["3 : 5", "3 : 5"]);
    expect(both(fam(writeRatio), { level: 2, ctx: 100, rows: 0, cols: 0, shaded: [], amounts: [12, 7], order: [0, 1] })).toEqual(["12 : 7", "12 : 7"]);
    expect(both(fam(writeRatio), { level: 4, ctx: 1, rows: 0, cols: 0, shaded: [], amounts: [13, 17], order: [1, 0] })).toEqual(["17 : 13", "17 : 13"]);
  });
  it("NP5.02: MOCK SET 05 2F Q2 (3 : 12 = 1 : 4); NOV 2024 2F Q9 (90 : 150 = 3 : 5); 45 minutes to 2 hours (3 : 8)", () => {
    expect(both(fam(simplifyRatio), { level: 1, p: 1, q: 4, k: 3, ctx: 0, small: 0, big: 0, bigFirst: false })).toEqual(["1 : 4", "1 : 4"]);
    expect(both(fam(simplifyRatio), { level: 3, p: 3, q: 5, k: 30, ctx: 0, small: 0, big: 0, bigFirst: false })).toEqual(["3 : 5", "3 : 5"]);
    expect(both(fam(simplifyRatio), { level: 4, p: 0, q: 0, k: 0, ctx: 3, small: 45, big: 120, bigFirst: false })).toEqual(["3 : 8", "3 : 8"]);
  });
  it("NP5.03: BM01 (64 in the ratio 3 : 5: 24 and 40); how much more", () => {
    expect(both(fam(shareBar), { level: 2, parts: [3, 5], k: 8, thing: 0, who: [0, 1] })).toEqual(["Amir: 24, Beth: 40", "Amir: 24, Beth: 40"]);
    expect(both(fam(shareBar), { level: 3, parts: [3, 5], k: 8, thing: -1, who: [0, 1] })).toEqual(["£16", "£16"]);
  });
  it("NP5.04: JUN 2023 3F Q15 (1 : 4, 35 red beads: 175 beads); MOCK SET 01 1F Q14 (5 : 2, 80 scones: 200 cakes)", () => {
    expect(both(fam(ratioOneValue), { level: 3, ctx: 0, who: [0, 1], parts: [1, 4], k: 35, given: 0 })).toEqual(["175", "175"]);
    expect(both(fam(ratioOneValue), { level: 2, ctx: 1, who: [0, 1], parts: [5, 2], k: 40, given: 1 })).toEqual(["200", "200"]);
  });
  it("NP5.06: JUN 2018 1F Q8 (3 kg £54, 2 kg: £36); NOV 2017 3F Q12 (2.5 kg £3.60, 3.5 kg: £5.04); JUN 2026 3F Q16 (5 pens £3.40, 8: £5.44)", () => {
    expect(both(fam(multiplier), { mode: "through", buy: 4, who: 0, a2: 6, b2: 4, per: 1800 })).toEqual(["£36", "£36"]);
    expect(both(fam(multiplier), { mode: "halves", buy: 1, who: 0, a2: 5, b2: 7, per: 144 })).toEqual(["£5.04", "£5.04"]);
    expect(both(fam(multiplier), { mode: "through", buy: 6, who: 0, a2: 10, b2: 16, per: 68 })).toEqual(["£5.44", "£5.44"]);
  });
  it("NP5.11: JUN 2023 1F Q16 (250 g flour for 20, 60 biscuits: 750 g); JUN 2024 3F Q17 (20 to 30 shortbread); JUN 2026 1F Q15 (milk 25 ml a pancake, 160 ml: 6)", () => {
    expect(both(fam(recipe), { mode: "times", recipe: 1, who: 0, amounts: [150, 250, 100], n: 60, ask: 1, have: 0 })).toEqual(["750 g", "750 g"]);
    expect(both(fam(recipe), { mode: "all", recipe: 1, who: 0, amounts: [120, 200, 50], n: 30, ask: 0, have: 0 })).toEqual(["butter: 180 g, flour: 300 g, sugar: 75 g", "butter: 180 g, flour: 300 g, sugar: 75 g"]);
    expect(both(fam(recipe), { mode: "most", recipe: 3, who: 0, amounts: [160, 200, 4], n: 0, ask: 1, have: 160 })).toEqual(["6", "6"]);
  });
  it("NP5.09: NOV 2022 3F Q12 (6 times, half: 1 : 6 : 3); NOV 2021 1F Q12 (36 boys and 48 girls)", () => {
    expect(both(fam(compareRatio), { level: 2, thing: 0, who: [0, 1, 2], m: 6, n: 2, phrase: "part", aFirst: true, pair: 0, g: [] })).toEqual(["1 : 6 : 3", "1 : 6 : 3"]);
    expect(both(fam(compareRatio), { level: 3, thing: 0, who: [0, 1, 2], m: 0, n: 0, phrase: "times", aFirst: true, pair: 0, g: [36, 48, 30, 40] })).toEqual(["Yes: 3 : 4 and 3 : 4", "Yes: 3 : 4 and 3 : 4"]);
    expect(both(fam(compareRatio), { level: 3, thing: 0, who: [0, 1, 2], m: 0, n: 0, phrase: "times", aFirst: true, pair: 0, g: [36, 48, 30, 45] })).toEqual(["No: 3 : 4 and 2 : 3", "No: 3 : 4 and 2 : 3"]);
    expect(both(fam(compareRatio), { level: 1, thing: 0, who: [0, 1, 2], m: 6, n: 0, phrase: "times", aFirst: false, pair: 0, g: [] })).toEqual(["6 : 1", "6 : 1"]);
  });
});
