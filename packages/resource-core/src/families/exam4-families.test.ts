/**
 * Exam-first families, batch 4 (20 Dec 2026; ./exam-helpers.ts): the checks every family passes (QUESTION-ENGINE.md),
 * and the Edexcel parts each copies worked by hand.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { EXAM4_NUMBER } from "./exam4-number";
import { EXAM4_GEOALG } from "./exam4-geoalg";
import { EXAM4_STATS } from "./exam4-stats";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const ALL = [...EXAM4_NUMBER, ...EXAM4_GEOALG, ...EXAM4_STATS] as unknown as QuestionFamily<unknown>[];
const ONLY = process.env.EXAM_ONLY?.split(",");
const UNDER_TEST = ALL.filter((f) => !ONLY || ONLY.includes(f.id));
// Fewest distinct questions a level from 3,000 seeds; families not listed need 20 (the sign-off's own floor).
const DISTINCT: Record<string, number[]> = {};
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
      expect(r.topAnswer.share, `${f.id} level ${l.level}`).toBeLessThan(0.2);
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
  it("number", () => {
    expect(both("np2.11-long-multiplication", { level: 2, a: 347, b: 26, ctx: 0 })).toEqual(["9022", "9022"]); // MOCK SET 03 1F Q14
    expect(both("np2.14-decimal-multiply", { level: 2, a: 37, da: 1, b: 24, db: 1, ctx: 0 })).toEqual(["8.88", "8.88"]); // 3.7 × 2.4
    expect(both("np2.14-decimal-multiply", { level: 1, a: 750, da: 2, b: 13, db: 0, ctx: 0 })).toEqual(["£97.50", "£97.50"]); // NOV 2019 3F Q11a
    expect(both("np6.06-percentage-of", { level: 1, n: 3, d: 8, ctx: 0 })).toEqual(["37.5%", "37.5%"]); // MOCK SET 06 2F Q12b
    expect(both("np6.06-percentage-of", { level: 2, n: 7, d: 25, ctx: 0 })).toEqual(["28%", "28%"]); // MOCK SET 04 3F Q12b
    expect(both("np16.06-negative-index", { level: 1, p: 3, q: 1, n: 2 })).toEqual(["{1/9}", "{1/9}"]); // MOCK SET 03 1F Q20c
    expect(both("np16.06-negative-index", { level: 2, p: 2, q: 3, n: 2 })).toEqual(["{9/4}", "{9/4}"]);
    // 7.4 × 3.2 (both to 1 dp): upper bound 7.45 × 3.25.
    expect(both("np16.05-bounds-calculation", { level: 1, a: { t: 74, u: 1 }, b: { t: 32, u: 1 }, op: 2, up: true, ctx: 0 })).toEqual(["24.2125\u00a0cm²", "24.2125\u00a0cm²"]);
  });
  it("geometry and algebra", () => {
    expect(both("gm16.03-vector-scalar", { level: 3, a: [3, 1], b: [2, 4], k: 1, m: 2 })).toEqual(["[−1;−7]", "[−1;−7]"]); // JUN 2019 2F Q29: a − 2b
    expect(both("gm14.10-scale-factors", { level: 1, p: 3, q: 1, base: 12, ctx: 0 })).toEqual(["108\u00a0cm²", "108\u00a0cm²"]);
    expect(both("gm3.07-triangle-area", { level: 1, b: 60, h: 40 })).toEqual(["12\u00a0cm²", "12\u00a0cm²"]); // MOCK SET 04 1F Q8c
    expect(both("gm3.02-perimeter", { level: 3, l: 100, w: 45 })).toEqual(["29\u00a0cm", "29\u00a0cm"]); // JUN 2019 1F Q28: 45 ÷ 10 = 4.5
    expect(both("a21.02-quadratic-inequality", { level: 1, a: 1, p: 5, q: -5, r: 1, gt: false, eq: false })).toEqual(["−5 < *x* < 5", "−5 < *x* < 5"]); // x² < 25
    // 2x² + 3x − 2 > 0 = (2x − 1)(x + 2): x < −2 or x > ½ (JUN 2017 3H Q19).
    expect(both("a21.02-quadratic-inequality", { level: 3, a: 2, p: 1, q: -2, r: 1, gt: true, eq: false })).toEqual(["*x* < −2 or *x* > {1/2}", "*x* < −2 or *x* > {1/2}"]);
  });
  it("statistics and probability", () => {
    expect(both("sp7.05-at-least-one", { level: 2, p: 3, q: 3, ctx: 0 })).toEqual(["0.42", "0.42"]); // NOV 2020 1H Q14: 0.3 × 0.7 twice
    expect(both("sp10.01-capture-recapture", { level: 1, M: 90, n: 120, m: 20, ctx: 0 })).toEqual(["540", "540"]); // NOV 2020 1H Q16a
    expect(both("sp5.03-venn-regions", { level: 3, n: 12, a: 0, b: 2, reg: 2 })).toEqual(["6,   12", "6,   12"]);
  });
});
