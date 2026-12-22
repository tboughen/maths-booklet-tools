/**
 * Exam-first families, batch 3 (20 Dec 2026; ./exam-helpers.ts): the checks every family passes (QUESTION-ENGINE.md),
 * and the Edexcel parts each copies worked by hand. The twelve escape-room and mock families registered with this
 * batch keep their own suites; here they are only checked as registered.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { EXAM3_NUMBER } from "./exam3-number";
import { EXAM3_GEOALG } from "./exam3-geoalg";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const ALL = [...EXAM3_NUMBER, ...EXAM3_GEOALG] as unknown as QuestionFamily<unknown>[];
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

it("the escape-room and mock families are registered", () => {
  const ids = ["gm10.11-distance-points", "gm6.06-volume-units", "np7.01-temperature-change", "a4.05-multiply-divide-powers", "np6.10-compare-discounts", "gm7.07-isosceles-ratio", "np10.06-calculate-3sf", "np17.12-formula-change", "np17.13-density-two", "np9.11-reciprocal", "sp4.05-grouped-mean", "sp10.08-cf-between"];
  for (const id of ids) expect(FAMILIES[id]?.id).toBe(id);
});

describe("Edexcel parts worked by hand", () => {
  const both = (id: string, v: unknown) => { const f = FAMILIES[id] as unknown as QuestionFamily<unknown>; return [f.answer(v), f.check(v)]; };
  it("number", () => {
    expect(both("np5.12-unit-pricing", { level: 1, ctx: 0, nA: 6, pA: 270, nB: 0, pB: 0 })).toEqual(["45p", "45p"]); // JUN 2018 1F Q12
    expect(both("np8.09-calculator-order", { level: 1, a: 11, b: 35, c: 14, d: 2 })).toEqual(["5.46", "5.46"]); // √12.25 + 1.4²
    expect(both("np1.06-primes", { level: 1, lo: 20, list: [20] })).toEqual(["23,   29,   31,   37", "23,   29,   31,   37"]); // JUN 2017 1F Q2
    expect(both("np1.06-primes", { level: 3, lo: 0, list: [91] })).toEqual(["No: 91 = 7 × 13", "No: 91 = 7 × 13"]);
    expect(both("np1.12-special-numbers", { level: 2, list: [12, 27, 30, 35, 50, 81] })).toEqual(["27", "27"]); // JUN 2018 1F Q1
  });
  it("geometry, algebra and statistics", () => {
    expect(both("gm3.10-cuboid-volume", { level: 1, l: 50, w: 30, h: 20, ctx: 0 })).toEqual(["30\u00a0cm³", "30\u00a0cm³"]); // JUN 2017 1F Q9
    expect(both("gm5.04-midpoint", { level: 1, ax: 2, ay: 4, bx: 8, by: 10 })).toEqual(["(5, 7)", "(5, 7)"]);
    expect(both("gm11.08-trig-side", { level: 1, angle: 30, len: 100, kind: 0 })).toEqual(["5.0\u00a0cm", "5.0\u00a0cm"]);
    expect(both("gm11.10-trig-angle", { level: 2, p: 50, q: 50, pair: 2, ctx: 0 })).toEqual(["45.0°", "45.0°"]);
    expect(both("gm17.15-area-sine", { level: 1, a: 80, b: 110, C: 40 })).toEqual(["28.3\u00a0cm²", "28.3\u00a0cm²"]); // ½ × 8 × 11 × sin 40°
    expect(both("a19.05-turning-point", { level: 2, b: 6, c: 2 })).toEqual(["(−3, −7)", "(−3, −7)"]); // JUN 2017 1H Q20
    expect(both("a12.12-cubic-table", { level: 2, k: 3, c: 0, xs: [-2, -1, 0, 1, 2], hide: [0, 1, 4] })).toEqual(["−2, 2, 2", "−2, 2, 2"]); // JUN 2018 2H Q9a
    expect(both("a12.13-reciprocal-table", { level: 1, k: 4, c: 0, xs: [5, 10, 20, 40, 50], hide: [0, 2, 4] })).toEqual(["8, 2, 0.8", "8, 2, 0.8"]); // JUN 2017 3H Q12a
  });
});
