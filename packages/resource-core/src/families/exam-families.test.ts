/**
 * Exam-first families (20 Dec 2026; ./exam-helpers.ts): the checks every family passes (QUESTION-ENGINE.md), and the
 * Edexcel parts each copies worked by hand.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { EXAM_NUMBER } from "./exam-number";
import { EXAM_ALGEBRA } from "./exam-algebra";
import { EXAM_STATS } from "./exam-stats";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const ALL = [...EXAM_NUMBER, ...EXAM_ALGEBRA, ...EXAM_STATS] as unknown as QuestionFamily<unknown>[];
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

describe("a fraction index is raised whole, never stacked (text.ts, NP16.07)", () => {
  it("27^{−2/3} prints 27 with a raised −2/3; {8/27} still stacks", async () => {
    const { parseRuns } = await import("../text");
    const runs = parseRuns("Find the value of ({8/27})^{−2/3}", "regular", true);
    expect(runs.filter((r) => r.frac).map((r) => `${r.frac!.num}/${r.frac!.den}`)).toEqual(["8/27"]);
    expect(runs.filter((r) => r.sup).map((r) => r.text).join("")).toBe("−2/3");
  });
});

describe("Edexcel parts worked by hand", () => {
  const both = (id: string, v: unknown) => { const f = FAMILIES[id] as unknown as QuestionFamily<unknown>; return [f.answer(v), f.check(v)]; };
  it("number", () => {
    expect(both("np6.05-fdp", { level: 1, kind: 0, a: 73, d: 100 })).toEqual(["73%", "73%"]); // JUN 2019 1F Q2
    expect(both("np6.05-fdp", { level: 2, kind: 0, a: 20, d: 100 })).toEqual(["{1/5}", "{1/5}"]); // JUN 2018 1F Q3
    expect(both("np6.05-fdp", { level: 3, kind: 0, a: 4, d: 50 })).toEqual(["8%", "8%"]); // JUN 2018 2F Q1
    expect(both("np6.07-fraction-of", { level: 1, n: 1, d: 5, whole: 70, unit: 0 })).toEqual(["14", "14"]); // JUN 2019 1F Q14
    expect(both("np6.07-fraction-of", { level: 3, n: 4, d: 5, whole: 40, unit: 0 })).toEqual(["40", "40"]); // JUN 2017 3F Q4
    expect(both("np6.08-percent-of", { level: 2, p: 15, amount: 160, unit: 0 })).toEqual(["24", "24"]); // JUN 2018 1F Q15
    expect(both("np3.08-round-whole", { level: 2, n: 2538 })).toEqual(["2500", "2500"]); // JUN 2018 3F Q3
    expect(both("np3.08-round-whole", { level: 3, n: 41675 })).toEqual(["42\u00a0000", "42\u00a0000"]); // MOCK SET 01 3F Q1
    expect(both("np2.12-written-division", { level: 4, a: 5000, d: 350, ctx: 4 })).toEqual(["14", "14"]); // MOCK SET 03 2F Q11
    expect(both("np2.13-order-of-operations", { level: 1, shape: 1, n: [12, 2, 4, 0] })).toEqual(["4", "4"]); // JUN 2018 3F Q15
    expect(both("np5.07-ratio-fraction", { level: 3, parts: [6, 9, 10], ask: 1, who: [0, 1, 2], ctx: 0 })).toEqual(["{9/25}", "{9/25}"]); // JUN 2019 3F Q12
    expect(both("np5.07-ratio-fraction", { level: 4, parts: [6, 4], ask: 0, who: [], ctx: 0 })).toEqual(["1.5 : 1", "1.5 : 1"]); // MOCK SET 03 2F Q14
    expect(both("np16.07-fractional-indices", { level: 3, root: 3, m: 2, neg: true, r: 3, s: 1 })).toEqual(["{1/9}", "{1/9}"]); // JUN 2018 1H Q9c
    expect(both("np16.07-fractional-indices", { level: 4, root: 3, m: 2, neg: false, r: 2, s: 3 })).toEqual(["{4/9}", "{4/9}"]); // JUN 2017 1H Q12b
  });
  it("algebra", () => {
    expect(both("a1.07-notation", { level: 2, nums: [7, 8], letters: ["e", "f"], order: [0, 2, 3, 1], ctx: 0 })).toEqual(["56*ef*", "56*ef*"]); // JUN 2017 1F Q3
    expect(both("a1.08-collect-like-terms", { level: 2, terms: [{ c: 4, v: "e" }, { c: 6, v: "f" }, { c: 7, v: "e" }, { c: -1, v: "f" }] })).toEqual(["11*e* + 5*f*", "11*e* + 5*f*"]); // JUN 2019 3F Q9
    expect(both("a2.02-substitute", { level: 1, subject: "T", a: 4, x: "v", xv: 2, b: 3, y: "", yv: 0, c: 0 })).toEqual(["11", "11"]); // JUN 2017 3F Q11
    expect(both("a2.02-substitute", { level: 3, subject: "S", a: 125, x: "n", xv: 5, b: 32, y: "", yv: 0, c: 0 })).toEqual(["38.25", "38.25"]); // MOCK SET 03 2F Q12
    expect(both("a3.02-one-step-equations", { level: 2, kind: 4, a: 3, b: 51, x: "x" })).toEqual(["17", "17"]); // JUN 2018 2F Q11
    expect(both("a3.02-one-step-equations", { level: 2, kind: 3, a: 4, b: 3, x: "y" })).toEqual(["12", "12"]); // JUN 2018 2F Q11b
  });
  it("statistics and graphs", () => {
    expect(both("sp3.04-probability", { level: 1, kind: 0, counts: [], pick: [], ctx: 6 })).toEqual(["{3/6}", "{3/6}"]); // MOCK SET 02 3F Q1
    expect(both("sp9.02-product-rule", { level: 2, sizes: [5, 3], ctx: 0 })).toEqual(["125", "125"]); // JUN 2019 1H Q16a
    expect(both("sp9.02-product-rule", { level: 3, sizes: [5, 3], ctx: 0 })).toEqual(["60", "60"]); // JUN 2019 1H Q16b
    expect(both("sp9.02-product-rule", { level: 4, sizes: [16], ctx: 0 })).toEqual(["240", "240"]); // JUN 2018 3H Q14
    expect(both("gm1.02-clock-times", { level: 3, start: 630, mins: 125, to24: false })).toEqual(["12:35\u00a0pm", "12:35\u00a0pm"]); // JUN 2019 1F Q9 style
    expect(both("sp8.07-pie-chart-angles", { level: 1, total: 36, counts: [11, 17, 8], ask: 0, ctx: 0 })).toEqual(["110°", "110°"]); // JUN 2018 2F Q12
    expect(both("a22.06-graph-transformations", { level: 3, x: 2, y: 5, t: [2, 0], a: [0, -3] })).toEqual(["(−2, 2)", "(−2, 2)"]);
  });
});
