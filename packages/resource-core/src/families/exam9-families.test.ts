/**
 * Exam-first families, batch 9 (21 Dec 2026; ./exam-helpers.ts): the checks every family passes (QUESTION-ENGINE.md),
 * and the Edexcel parts each copies worked by hand.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { EXAM9_MIXED } from "./exam9-mixed";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const ALL = [...EXAM9_MIXED] as unknown as QuestionFamily<unknown>[];
const ONLY = process.env.EXAM_ONLY?.split(",");
const UNDER_TEST = ALL.filter((f) => !ONLY || ONLY.includes(f.id));
// Fewest distinct questions a level from 3,000 seeds; families not listed need 20 (the sign-off's own floor).
const DISTINCT: Record<string, number[]> = { "np15.02-proportion-graphs": [8, 20, 20], "a22.04-tan-graph": [8, 20, 20], "a12.15-graph-shapes": [20, 20, 20] };
// Few answers by nature (key features of a graph, exact values, types of angle, small numbers of tins): a looser cap.
// Few answers by nature (which equation of four, direct or not, an exact 60° or 120°): a looser cap.
const TOP_SHARE: Record<string, number> = { "a12.15-graph-shapes": 0.4, "gm17.13-cosine-rule-angle": 0.25, "np15.02-proportion-graphs": 0.6 };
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
  it("number, graphs and geometry", () => {
    expect(both("a22.04-tan-graph", { level: 3, kind: 0, a: 45, s: 1, range: 0 })).toEqual(["−315°,   −135°,   45°,   225°", "−315°,   −135°,   45°,   225°"]); // MOCK SET 07 2H Q20b: tan x = 1
    expect(both("a22.04-tan-graph", { level: 1, kind: 1, a: 0, s: 0, range: 0 })).toEqual(["*x* = 90,   *x* = 270", "*x* = 90,   *x* = 270"]); // NOV 2018 3H Q11
    expect(both("gm17.13-cosine-rule-angle", { level: 3, a: 3, b: 5, c: 7, names: 0, kind: 1 })).toEqual(["120°", "120°"]); // NOV 2023 1H Q20 style: cos C = −1/2
    expect(both("gm14.07-tank-volume", { level: 2, l: 60, w: 30, h: 40, r: 0, rate: 6, fill: 4 })).toEqual(["12 minutes", "12 minutes"]); // 72 litres at 6 litres a minute
    expect(both("np2.03-add-money", { level: 3, xs: [295, 140, 85], pay: 1000, ctx: 0, idx: [0, 1, 2] })).toEqual(["£4.80", "£4.80"]); // NOV 2021 1F Q9 style: change from £10
    expect(both("a12.15-graph-shapes", { level: 2, shape: 2, options: [0, 1, 2, 3] })).toEqual(["*y* = *x*³", "*y* = *x*³"]); // NOV 2020 1F Q22
  });
});
