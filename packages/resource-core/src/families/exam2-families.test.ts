/**
 * Exam-first families, batch 2 (20 Dec 2026; ./exam-helpers.ts): the checks every family passes (QUESTION-ENGINE.md),
 * and the Edexcel parts each copies worked by hand. The three escape-room families registered with this batch keep
 * their own suites (mock-3f-families.test.ts, mock-3h-families.test.ts); here they are only checked as registered.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { EXAM2_NUMBER } from "./exam2-number";
import { EXAM2_ALGEBRA } from "./exam2-algebra";
import { EXAM2_GEOSTATS } from "./exam2-geostats";
import { reversePercent } from "./np13-reverse-percent";
import { independentTree } from "./mock-3f-families";
import { cfIqr } from "./sp-grouped-cumulative";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const ALL = [...EXAM2_NUMBER, ...EXAM2_ALGEBRA, ...EXAM2_GEOSTATS] as unknown as QuestionFamily<unknown>[];
const ONLY = process.env.EXAM_ONLY?.split(",");
const UNDER_TEST = ALL.filter((f) => !ONLY || ONLY.includes(f.id));
// Fewest distinct questions a level from 3,000 seeds; families not listed need 20 (the sign-off's own floor).
const DISTINCT: Record<string, number[]> = { "gm7.11-polygon-angles": [8, 12, 12, 20] };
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
        expect(JSON.stringify(q.card)).not.toMatch(f.id === "np10.09-standard-form-small" ? /NaN|undefined|Infinity|—/ : /NaN|undefined|Infinity|—|\.\d*0{4,}\d/);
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

it("the escape-room families are registered", () => {
  for (const f of [reversePercent, independentTree, cfIqr] as unknown as QuestionFamily<unknown>[]) expect(FAMILIES[f.id]).toBe(f);
});

describe("a negative index is raised whole (text.ts)", () => {
  it("10^{−4} and f^{−1} print a raised −4 and −1", async () => {
    const { parseRuns } = await import("../text");
    expect(parseRuns("4.7 × 10^{−4}", "regular", true).filter((r) => r.sup).map((r) => r.text).join("")).toBe("−4");
    expect(parseRuns("*f*^{−1}(*x*)", "regular", true).filter((r) => r.sup).map((r) => r.text).join("")).toBe("−1");
  });
});

describe("Edexcel parts worked by hand", () => {
  const both = (id: string, v: unknown) => { const f = FAMILIES[id] as unknown as QuestionFamily<unknown>; return [f.answer(v), f.check(v)]; };
  it("number", () => {
    expect(both("np13.07-compound-interest", { level: 1, start: 2000, rate: 3, years: 3, ctx: 0 })).toEqual(["£2185.45", "£2185.45"]); // JUN 2017 2F Q22
    expect(both("np13.11-percent-change", { level: 1, old: 40, pct: 15, ctx: 0 })).toEqual(["15%", "15%"]); // JUN 2018 2F Q20
    expect(both("np10.08-standard-form-large", { level: 1, digits: "57", e: 6, shift: 0 })).toEqual(["5.7 × 10^6", "5.7 × 10^6"]); // JUN 2018 1F Q19
    expect(both("np10.08-standard-form-large", { level: 2, digits: "32", e: 4, shift: 0 })).toEqual(["32\u00a0000", "32\u00a0000"]); // NOV 2017 1H Q2
    expect(both("np10.09-standard-form-small", { level: 1, digits: "47", e: -4, shift: 0 })).toEqual(["4.7 × 10^{−4}", "4.7 × 10^{−4}"]); // JUN 2019 1F Q20
    expect(both("np10.02-prime-factors", { level: 1, exps: [2, 1, 1, 0, 0, 0] })).toEqual(["2 × 2 × 3 × 5", "2 × 2 × 3 × 5"]); // JUN 2017 1F Q18
    expect(both("np10.02-prime-factors", { level: 2, exps: [1, 2, 0, 1, 0, 0] })).toEqual(["2 × 3^2 × 7", "2 × 3^2 × 7"]); // JUN 2019 1H Q1
    expect(both("np1.10-lcm", { level: 1, ns: [6, 8], start: 540, ctx: 0 })).toEqual(["24", "24"]); // JUN 2017 1F Q15
    expect(both("np1.13-powers", { level: 1, a: 2, e: 4, b: 0, f: 0, op: 0 })).toEqual(["16", "16"]); // JUN 2017 1F Q1
    expect(both("np1.04-factors", { level: 1, n: 18 })).toEqual(["1,   2,   3,   6,   9,   18", "1,   2,   3,   6,   9,   18"]); // JUN 2018 1F Q1
    expect(both("np16.13-rationalise", { level: 1, a: 6, b: 0, c: 3, minus: false })).toEqual(["2√3", "2√3"]); // JUN 2017 1H Q20
  });
  it("algebra", () => {
    expect(both("a3.03-two-step-equations", { level: 1, a: 3, b: 7, x: 5, kind: 0, letter: "x" })).toEqual(["*x*\u00a0=\u00a05", "*x*\u00a0=\u00a05"]); // JUN 2017 1F Q10
    expect(both("a3.04-bracket-equations", { level: 1, a: 4, b: 1, c: 3, d: 0, x: 5, letter: "x" })).toEqual(["*x*\u00a0=\u00a05", "*x*\u00a0=\u00a05"]); // JUN 2018 1F Q15
    expect(both("a20.02-composite-functions", { level: 2, a: 3, b: -1, c: 0, d: 0, k: 3, order: false })).toEqual(["26", "26"]); // JUN 2017 3H Q19
  });
  it("geometry and statistics", () => {
    expect(both("gm10.12-pythagoras", { level: 1, p: 60, q: 80, ctx: 2 })).toEqual(["10", "10"]);
    expect(both("gm7.11-polygon-angles", { level: 1, n: 6, known: [] })).toEqual(["720°", "720°"]); // JUN 2017 1F Q22
    expect(both("gm7.11-polygon-angles", { level: 2, n: 8, known: [] })).toEqual(["135°", "135°"]); // NOV 2018 2F Q20
    expect(both("sp5.06-expected-outcomes", { level: 1, p: 30, trials: 200, probs: [], ask: 0, ctx: 0 })).toEqual(["60", "60"]); // JUN 2017 2F Q15
  });
});
