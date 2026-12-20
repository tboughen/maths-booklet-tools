/**
 * Exam-first families, batch 7 (20 Dec 2026; ./exam-helpers.ts): the checks every family passes (QUESTION-ENGINE.md),
 * and the Edexcel parts each copies worked by hand.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { EXAM7_NUMBER } from "./exam7-number";
import { EXAM7_ALGEBRA } from "./exam7-algebra";
import { EXAM7_GEOSTATS } from "./exam7-geostats";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const ALL = [...EXAM7_NUMBER, ...EXAM7_ALGEBRA, ...EXAM7_GEOSTATS] as unknown as QuestionFamily<unknown>[];
const ONLY = process.env.EXAM_ONLY?.split(",");
const UNDER_TEST = ALL.filter((f) => !ONLY || ONLY.includes(f.id));
// Fewest distinct questions a level from 3,000 seeds; families not listed need 20 (the sign-off's own floor).
const DISTINCT: Record<string, number[]> = { "gm3.04-polygon-symmetry": [6, 10, 6], "gm3.11-cuboid-surface": [20, 13, 13], "gm14.04-volume-solids": [14, 20, 14] };
// Answers picked from a few (inside, on or outside a circle; polygon names and orders; one pair of six): a looser cap.
const TOP_SHARE: Record<string, number> = { "a18.04-circle-equation": 0.4, "gm3.04-polygon-symmetry": 0.35, "a12.04-parallel-lines": 0.25 };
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
    expect(both("np9.07-subtract-mixed", { level: 3, w1: 7, n1: 3, d1: 8, w2: 2, n2: 1, d2: 2 })).toEqual(["4{7/8}", "4{7/8}"]); // NOV 2019 1F Q14
    expect(both("np2.02-written-subtract", { level: 3, a: 700, b: 452, ctx: 3 })).toEqual(["248", "248"]); // NOV 2017 1F Q2
    expect(both("a22.01-exponential-graph", { level: 3, a: 5, k: 3, n: 4 })).toEqual(["*p* = 5, *q* = 3", "*p* = 5, *q* = 3"]); // MOCK SET 01 2H Q20: 405 = 5q⁴
    expect(both("a18.04-circle-equation", { level: 1, r10: 35, px: 0, py: 0, n: 0 })).toEqual(["3.5", "3.5"]); // JUN 2018 2H Q16a: x² + y² = 12.25
    expect(both("a11.08-simultaneous-both", { level: 1, a: 5, b: 2, c: 4, d: 3, x: 3, y: -2 })).toEqual(["*x* = 3, *y* = −2", "*x* = 3, *y* = −2"]); // NOV 2022 1H Q12
    expect(both("a8.02-expand-simple", { level: 2, l: 0, a: 5, b: -9, sq: 0 })).toEqual(["*x*² − 4*x* − 45", "*x*² − 4*x* − 45"]); // NOV 2019 3F Q22a
    expect(both("a8.02-expand-simple", { level: 3, l: 1, a: -3, b: -3, sq: 0 })).toEqual(["*m*² − 6*m* + 9", "*m*² − 6*m* + 9"]); // MOCK SET 08 2F Q18a
    expect(both("a10.01-integer-solutions", { level: 2, l: 0, lo: -2, hi: 5, los: 0, his: 1, k: 1, ask: 1 })).toEqual(["4", "4"]); // JUN 2023 2F Q23a
    expect(both("a10.01-integer-solutions", { level: 1, l: 2, lo: 3, hi: 7, los: 1, his: 0, k: 1, ask: 0 })).toEqual(["4,   5,   6,   7", "4,   5,   6,   7"]); // NOV 2018 3F Q19b
    expect(both("a12.04-parallel-lines", { level: 3, lines: [], p: 3, q: 9, s: 5 })).toEqual(["3", "3"]); // JUN 2017 1H Q6: 3y − 9x + 5 = 0
    expect(both("a15.05-nth-term-ax2b", { level: 2, a2: 4, b: -3 })).toEqual(["2*n*² − 3", "2*n*² − 3"]); // JUN 2019 3H Q16
    expect(both("a15.05-nth-term-ax2b", { level: 3, a2: 1, b: 1 })).toEqual(["{1/2}*n*² + 1", "{1/2}*n*² + 1"]); // MOCK SET 01 1H Q18
    expect(both("a8.05-factorise-common", { level: 1, l: 1, g: 1, p: 1, q: 5, rev: 0 })).toEqual(["*m*(*m* + 5)", "*m*(*m* + 5)"]); // JUN 2024 3F Q21b
  });
  it("geometry, statistics and probability", () => {
    expect(both("gm14.05-composite-solid", { level: 1, r: 3, h: 7 })).toEqual(["39π\u00a0cm³", "39π\u00a0cm³"]); // 18π + 21π
    expect(both("gm3.04-polygon-symmetry", { level: 1, n: 8, shape: 0 })).toEqual(["octagon", "octagon"]); // MOCK SET 07 2F Q5
    expect(both("gm3.04-polygon-symmetry", { level: 2, n: 0, shape: 2 })).toEqual(["2", "2"]); // JUN 2022 3F Q6: parallelogram
    expect(both("gm3.11-cuboid-surface", { level: 3, a: 5, b: 5, c: 5 })).toEqual(["125\u00a0cm³", "125\u00a0cm³"]); // JUN 2023 1F Q22: 150 cm²
    expect(both("gm10.02-arc-length", { level: 2, r: 9, angle: 120 })).toEqual(["6π\u00a0cm", "6π\u00a0cm"]);
    expect(both("sp5.04-set-notation", { level: 1, n: 15, a: 2, b: 1, op: 0 })).toEqual(["3,   9,   15", "3,   9,   15"]);
    expect(both("sp9.08-conditional", { level: 2, ctx: 0, f: [10, 20, 30, 12], ask: 0 })).toEqual(["{12/32}", "{12/32}"]);
    expect(both("sp10.04-iqr-list", { level: 1, xs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], ctx: 0 })).toEqual(["6", "6"]);
    expect(both("gm14.04-volume-solids", { level: 1, r: 6, h: 0 })).toEqual(["905\u00a0cm³", "905\u00a0cm³"]); // 288π
    expect(both("gm17.12-cosine-rule-side", { level: 1, b: 9, c: 7, A: 50, names: 0 })).toEqual(["7.00\u00a0cm", "7.00\u00a0cm"]);
    expect(both("gm3.08-trapezium-area", { level: 1, a: 14, b: 8, h: 7, cover: 0 })).toEqual(["77\u00a0cm²", "77\u00a0cm²"]);
    expect(both("sp11.02-histogram-draw", { level: 2, edges: [0, 10, 15, 25, 45], freq: [8, 12, 15, 10], ctx: 0 })).toEqual(["0.8,   2.4,   1.5,   0.5", "0.8,   2.4,   1.5,   0.5"]);
  });
});
