/**
 * Exam-first families, batch 6 (20 Dec 2026; ./exam-helpers.ts): the checks every family passes (QUESTION-ENGINE.md),
 * and the Edexcel parts each copies worked by hand.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { EXAM6_NUMBER } from "./exam6-number";
import { EXAM6_ALGEBRA } from "./exam6-algebra";
import { EXAM6_GEOSTATS } from "./exam6-geostats";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const ALL = [...EXAM6_NUMBER, ...EXAM6_ALGEBRA, ...EXAM6_GEOSTATS] as unknown as QuestionFamily<unknown>[];
const ONLY = process.env.EXAM_ONLY?.split(",");
const UNDER_TEST = ALL.filter((f) => !ONLY || ONLY.includes(f.id));
// Fewest distinct questions a level from 3,000 seeds; families not listed need 20 (the sign-off's own floor).
const DISTINCT: Record<string, number[]> = {};
// Answers picked from a few words or letters (the probability scale's five words, a circle's parts): a looser cap.
// Answers picked from a few words or whole numbers (the five words of probability, a sign change between 0 and 5).
const TOP_SHARE: Record<string, number> = { "sp3.01-probability-words": 0.35, "a14.13-sign-change": 0.3 };
const TEMPLATES: Card[] = (["full", "frame", "none"] as const).map((help) => ({ title: "", items: [], help }) as unknown as Card);
const STARTER = { title: "", items: [], help: "none", starter: true } as unknown as Card;

describe.each(UNDER_TEST.map((f) => [f.id, f] as const))("%s", (_id, f) => {
  it("is registered", () => {
    expect(FAMILIES[f.id]).toBe(f);
  });

  it(`every level: ${SAMPLES} samples keep the rules`, () => {
    for (const l of f.levels) {
      const r = sampleFamily(f, l.level, SAMPLES, { seedPrefix: `t${l.level}` });
      if (process.env.EXAM_REPORT) process.stderr.write(JSON.stringify([f.id, l.level, r.distinct, r.topAnswer.share.toFixed(3), r.failed.slice(0, 2)]) + "\n");
      expect(r.failed).toEqual([]);
      const floor = DISTINCT[f.id]?.[l.level - 1] ?? 20;
      expect(r.distinct, `${f.id} level ${l.level}`).toBeGreaterThanOrEqual(Math.min(floor, Math.floor((SAMPLES * floor) / 3000 / 2) || 1));
      expect(r.topAnswer.share, `${f.id} level ${l.level}`).toBeLessThan(TOP_SHARE[f.id] ?? 0.2);
    }
  }, 600_000);

  it("200 cards a level are valid and fit at printed size", () => {
    for (const l of f.levels)
      for (let i = 0; i < 200; i++) {
        const q = makeQuestion(f, l.level, `fit${i}`);
        const p = cardSchema.safeParse(q.card);
        expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true);
        expect(cardFit(q.card, f.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
        // Small numbers in standard form are written out in full (0.00004), so only they may hold four zeros.
        expect(JSON.stringify(q.card)).not.toMatch(/NaN|undefined|Infinity|—|\.\d*0{4,}\d/);
      }
  }, 600_000);

  it("every help and the starter form make valid cards that fit, and never change the question", () => {
    for (let i = 0; i < 24; i++) {
      const level = 1 + (i % f.levels.length);
      const forms = f.starterForm ? [...TEMPLATES, STARTER] : TEMPLATES;
      const made = forms.map((template) => makeQuestion(f, level, `form${i}`, { template }));
      for (const q of made) {
        const p = cardSchema.safeParse(q.card);
        expect(p.success, JSON.stringify([q.card, p.error?.issues])).toBe(true);
        expect(cardFit(q.card, f.columns ?? 2).issues, JSON.stringify(q.card)).toEqual([]);
      }
      expect(new Set(made.map((q) => f.key(q.values))).size).toBe(1);
      expect(new Set(made.map((q) => q.answer)).size).toBe(1);
    }
  }, 600_000);

  it("a set of 6 repeats nothing and next-door answers differ", () => {
    const set = makeSet(f, { levels: Array.from({ length: 6 }, (_, i) => 1 + (i % f.levels.length)), seed: "set" });
    expect(new Set(set.map((q) => f.key(q.values))).size).toBe(6);
    for (let i = 1; i < set.length; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
  });

  it("refuses an unknown help", () => {
    expect(() => makeQuestion(f, 1, "x", { template: { title: "", items: [], help: "some" } as unknown as Card })).toThrow();
  });

  it("hides every answer from the pupil copy", () => {
    for (const l of f.levels) {
      const q = makeQuestion(f, l.level, "hide");
      for (const item of q.card.items as unknown as { given?: boolean }[]) expect(item.given).toBeUndefined();
    }
  });
});


describe("Edexcel parts worked by hand", () => {
  const both = (id: string, v: unknown) => { const f = FAMILIES[id] as unknown as QuestionFamily<unknown>; return [f.answer(v), f.check(v)]; };
  it("number and algebra", () => {
    expect(both("np2.16-decimal-divide", { level: 2, d: 3, dDp: 1, q: 24, qDp: 0 })).toEqual(["24", "24"]); // JUN 2018 1F Q12: 7.2 ÷ 0.3
    expect(both("np2.04-subtract-decimals", { level: 2, a: 840, b: 367, ctx: 0 })).toEqual(["4.73", "4.73"]); // JUN 2017 1F Q4: 8.4 − 3.67
    expect(both("np1.08-hcf", { level: 1, nums: [24, 36] })).toEqual(["12", "12"]);
    expect(both("np13.04-simple-interest", { level: 1, P: 2000, r2: 6, n: 3, ctx: 0 })).toEqual(["£180", "£180"]); // 3% of £2000 for 3 years
    expect(both("a11.06-simultaneous-linear", { level: 1, a: 3, b: 2, c: 5, d: -2, x: 3, y: 4 })).toEqual(["*x* = 3, *y* = 4", "*x* = 3, *y* = 4"]);
    expect(both("a14.03-solve-factorising", { level: 1, p: 2, q: -5 })).toEqual(["*x* = −5 or *x* = 2", "*x* = −5 or *x* = 2"]);
    expect(both("a8.03-expand-binomials", { level: 1, a: 1, b: 3, c: 1, d: -5 })).toEqual(["*x*² − 2*x* − 15", "*x*² − 2*x* − 15"]); // (x + 3)(x − 5)
  });
  it("geometry, statistics and probability", () => {
    expect(both("gm14.03-surface-area", { level: 1, s: 6, t: 5 })).toEqual(["96\u00a0cm²", "96\u00a0cm²"]); // JUN 2018 1F Q23b: 36 + 4 × 15
    expect(both("gm14.03-surface-area", { level: 2, s: 4, t: 9 })).toEqual(["163\u00a0cm²", "163\u00a0cm²"]); // 52π = 163.36…
    expect(both("gm14.03-surface-area", { level: 3, s: 5, t: 0 })).toEqual(["75π\u00a0cm²", "75π\u00a0cm²"]); // 50π + 25π
    expect(both("gm16.02-add-vectors", { level: 2, a: [4, -3], b: [-1, 5] })).toEqual(["[5;−8]", "[5;−8]"]);
    expect(both("sp10.09-cf-table", { level: 1, start: 0, width: 10, f: [4, 8, 13, 8, 7], ctx: 0 })).toEqual(["4,   12,   25,   33,   40", "4,   12,   25,   33,   40"]);
    expect(both("sp2.04-vertical-line-chart", { level: 3, vals: [5, 8, 6, 11], ctx: 2, ask: [3, 1] })).toEqual(["11", "11"]); // JUN 2019 1F Q7a: 30 − 19
    expect(both("sp7.02-multiplication-law", { level: 2, nA: 60, kA: 15, nB: 0, kB: 0, ctx: 1 })).toEqual(["{225/3600}", "{225/3600}"]); // JUN 2023 2H Q10a: 15/60 × 15/60
    expect(both("sp3.01-probability-words", { level: 1, ev: 3, k: 0, counts: [], ctx: 0 })).toEqual(["evens", "evens"]); // NOV 2023 2F Q11b: an odd number
    expect(both("gm6.04-prism-volume", { level: 2, b: 10, h: 8, l: 5, t: 2, a: 3 })).toEqual(["190\u00a0cm³", "190\u00a0cm³"]); // (20 + 18) × 5
  });
});
