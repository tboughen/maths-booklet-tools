/**
 * Exam-first families, batch 8 (21 Dec 2026; ./exam-helpers.ts): the checks every family passes (QUESTION-ENGINE.md),
 * and the Edexcel parts each copies worked by hand.
 */
import { describe, expect, it } from "vitest";
import { cardSchema, type Card } from "../schema";
import { makeQuestion, makeSet, sampleFamily, type QuestionFamily } from "../engine/family";
import { cardFit } from "./family-fit";
import { EXAM8_NUMALG } from "./exam8-numalg";
import { EXAM8_GEOSTATS } from "./exam8-geostats";
import { FAMILIES } from "./index";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 3_000);
const ALL = [...EXAM8_NUMALG, ...EXAM8_GEOSTATS] as unknown as QuestionFamily<unknown>[];
const ONLY = process.env.EXAM_ONLY?.split(",");
const UNDER_TEST = ALL.filter((f) => !ONLY || ONLY.includes(f.id));
// Fewest distinct questions a level from 3,000 seeds; families not listed need 20 (the sign-off's own floor).
const DISTINCT: Record<string, number[]> = { "a22.02-sin-graph": [7, 20, 20], "a22.03-cos-graph": [4, 20, 20], "gm11.04-exact-trig": [14, 20, 20] };
// Answers picked from a few (inside, on or outside a circle; polygon names and orders; one pair of six): a looser cap.
// Few answers by nature (key features of a graph, exact values, types of angle, small numbers of tins): a looser cap.
const TOP_SHARE: Record<string, number> = { "a22.02-sin-graph": 0.4, "a22.03-cos-graph": 0.4, "gm11.04-exact-trig": 0.25, "gm1.07-angle-types": 0.4, "gm3.13-paint-surface": 0.35 };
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
    expect(both("a14.04-rearrange-factorise", { level: 1, a: 1, p: -3, q: 8, s: 1 })).toEqual(["*x* = −3 or *x* = 8", "*x* = −3 or *x* = 8"]); // NOV 2021 1H Q8: x² = 5x + 24
    expect(both("a14.04-rearrange-factorise", { level: 2, a: 1, p: -6, q: -5, s: 1 })).toEqual(["*x* = −6 or *x* = −5", "*x* = −6 or *x* = −5"]); // x(x + 11) = −30
    expect(both("a19.01-complete-square", { level: 1, b: -6, c: 1 })).toEqual(["(*x* − 3)² − 8", "(*x* − 3)² − 8"]); // JUN 2019 1H Q19
    expect(both("a10.07-double-inequality", { level: 1, a: 1, b: 3, lo: -2, hi: 4, los: 1, his: 0, letter: 0 })).toEqual(["−5 < *x* ≤ 1", "−5 < *x* ≤ 1"]); // JUN 2019 2H Q1b
  });
  it("geometry, statistics and probability", () => {
    expect(both("gm11.04-exact-trig", { level: 1, fn: 1, angle: 60, h: 0, kind: 0, names: 0 })).toEqual(["{1/2}", "{1/2}"]); // JUN 2023 1F Q30
    expect(both("a22.03-cos-graph", { level: 1, kind: 1, a: 0, k: 0, c: 0, range: 0 })).toEqual(["(180, −1)", "(180, −1)"]); // NOV 2022 1H Q21
    expect(both("a22.02-sin-graph", { level: 3, kind: 1, a: 0, k: 2, c: -1, range: 0 })).toEqual(["210°,   330°", "210°,   330°"]); // JUN 2024 1H Q22b: 2 sin x = −1
    expect(both("a22.02-sin-graph", { level: 3, kind: 2, a: 0, k: 0, c: 20, range: 0 })).toEqual(["160°,   340°", "160°,   340°"]); // NOV 2023 1H Q19b
    expect(both("a22.03-cos-graph", { level: 2, kind: 2, a: 60, k: 0, c: 0, range: 0 })).toEqual(["0.5", "0.5"]); // MOCK SET 05 1H Q20b(i): cos 300
    expect(both("sp8.03-compound-bar", { level: 2, ctx: 1, vals: [[160, 100, 120], [50, 60, 40], [70, 80, 90]], s: 1, c: 0 })).toEqual(["50", "50"]); // NOV 2022 1F Q13b style: 210 − 160
    expect(both("gm7.02-straight-line", { level: 1, given: [150], p: 0, q: 0, s: 0, t: 0, x: 30 })).toEqual(["30°", "30°"]); // NOV 2020 2F Q8a
    expect(both("gm7.02-straight-line", { level: 3, given: [], p: 3, q: 5, s: 4, t: 0, x: 25 })).toEqual(["25", "25"]); // 3x + 5 and 4x
    expect(both("gm1.07-angle-types", { level: 1, angles: [53], type: 0 })).toEqual(["acute", "acute"]); // JUN 2025 1F Q5
    expect(both("gm17.10-sine-rule-angle", { level: 3, a: 10, b: 6, A: 30, names: 0 })).toEqual(["{3/10}", "{3/10}"]);
  });
});
