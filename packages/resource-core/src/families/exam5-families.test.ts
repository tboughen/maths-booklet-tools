/**
 * Exam-first families, batch 5 (20 Dec 2026; ./exam-helpers.ts): the checks every family passes (QUESTION-ENGINE.md),
 * and the Edexcel parts each copies worked by hand.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { EXAM5_NUMBER } from "./exam5-number";
import { EXAM5_GRAPHS } from "./exam5-graphs";
import { EXAM5_GEO } from "./exam5-geo";
import { EXAM5_STATS } from "./exam5-stats";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const ALL = [...EXAM5_NUMBER, ...EXAM5_GRAPHS, ...EXAM5_GEO, ...EXAM5_STATS] as unknown as QuestionFamily<unknown>[];
const ONLY = process.env.EXAM_ONLY?.split(",");
const UNDER_TEST = ALL.filter((f) => !ONLY || ONLY.includes(f.id));
// Fewest distinct questions a level from 3,000 seeds; families not listed need 20 (the sign-off's own floor).
const DISTINCT: Record<string, number[]> = { "gm6.01-circle-parts": [20, 5] };
// Answers picked from a few words or letters (the probability scale's five words, a circle's parts): a looser cap.
const TOP_SHARE: Record<string, number> = { "sp3.02-probability-scale": 0.35, "gm6.01-circle-parts": 0.3 };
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
  it("statistics and probability", () => {
    // JUN 2017 3F Q15b: ξ = 1 to 15, A = even, B = multiples of 3: A ∪ B = 2, 3, 4, 6, 8, 9, 10, 12, 14, 15.
    expect(both("sp5.05-venn-probability", { level: 2, n: 15, a: 0, b: 2, reg: 1, freq: [0, 0, 0, 0], ctx: 0 })).toEqual(["{10/15}", "{10/15}"]);
    // JUN 2019 3H Q3a: plants 7, 13, 14, 12, 16, 18 (80): the 40.5th is in 40 < h ≤ 50 (running totals 34, then 46).
    expect(both("sp4.04-median-class", { level: 2, width: 10, start: 10, f: [7, 13, 14, 12, 16, 18], ctx: 0 })).toEqual(["40 < *h* ≤ 50", "40 < *h* ≤ 50"]);
    expect(both("sp2.06-comparative-bar-chart", { level: 3, g: [[5, 6, 8, 3], [7, 4, 6, 2]], ctx: 0, ask: [1, 2] })).toEqual(["4", "4"]); // JUN 2017 2F Q3c shape: bus + walk, 14 against 10
    expect(both("sp3.02-probability-scale", { level: 3, marks: [], word: 2, k: 2, n: 4, ctx: 0 })).toEqual(["evens", "evens"]); // JUN 2017 1F Q6: 2 of 4 sections
  });
});
