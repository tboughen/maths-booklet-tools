import { describe, expect, it } from "vitest";
import { cardSchema } from "../schema";
import { EngineError, makeQuestion, makeSet, sampleFamily } from "../engine/family";
import { gradientGrid as fam, MAX_Y_SQUARES, type GradientValues } from "./a7-03-gradient";
import { q1Template, q9Template, q17Template } from "./a7-03-fixtures";
import { cardFit } from "./family-fit";

const SAMPLES = Number(process.env.FAMILY_SAMPLES ?? 10_000);
const rise = (v: GradientValues) => v.y2 - v.y1, run = (v: GradientValues) => v.x2 - v.x1;

describe("A7.03 gradient on a grid", () => {
  for (const level of [1, 2, 3, 4]) {
    it(`level ${level}: ${SAMPLES} samples all keep the rules, with answers spread out`, () => {
      const report = sampleFamily(fam, level, SAMPLES, { seedPrefix: `l${level}` });
      expect(report.failed).toEqual([]);
      expect(report.distinct).toBeGreaterThanOrEqual(20);
      // Hidden cue (A7.03 scaled axes, 8 Dec 2026: half the answers were 4): no answer is a third of the samples.
      expect(report.topAnswer.share).toBeLessThan(level === 2 ? 0.45 : 0.34);
      expect(Object.keys(report.features.start).length).toBeGreaterThanOrEqual(2);
    });
  }

  it("never leaves A7.03: every gradient is positive, and only level 3 has fractions", () => {
    for (const level of [1, 2, 3, 4]) {
      for (let i = 0; i < 2000; i++) {
        const q = makeQuestion(fam, level, `p${i}`);
        expect(rise(q.values)).toBeGreaterThan(0);
        expect(run(q.values)).toBeGreaterThan(0);
        expect(q.answer.startsWith("{")).toBe(level === 3);
        expect(q.values.y2 / q.values.ys + 1).toBeLessThanOrEqual(MAX_Y_SQUARES);
      }
    }
  });

  it("works the answer out exactly and agrees with the table", () => {
    const q = makeQuestion(fam, 3, "exact");
    const table = (q.card.items.find((i) => i.type === "diagram" && (i as { diagram: { tool: string } }).diagram.tool === "ratio-table") as unknown as { diagram: { spec: { table: string[][] } } }).diagram.spec.table;
    expect(table[0]).toEqual([`[${run(q.values)}]`, `[${rise(q.values)}]`]);
    expect(q.answer).toMatch(/^\{\d+\/\d+\}$/);
    expect(`{${table[1][1].slice(1, -1)}}`).toBe(q.answer);
  });

  it("copies the booklet's own card exactly, changing only the numbers", () => {
    const q = makeQuestion(fam, 1, "copy", { template: q1Template });
    const shape = (c: typeof q1Template) => c.items.map((i) => JSON.stringify({ ...i, diagram: undefined, answer: undefined }) + ((i as { diagram?: { tool: string } }).diagram?.tool ?? ""));
    expect(shape(q.card)).toEqual(shape(q1Template));
    const axes = (c: typeof q1Template) => (c.items[0] as unknown as { diagram: { spec: { axes: { x: unknown }; originLabel: string } } }).diagram.spec;
    expect(axes(q.card).axes.x).toEqual(axes(q1Template).axes.x);
    expect(axes(q.card).originLabel).toBe("O");
    expect(cardSchema.safeParse(q.card).success).toBe(true);
    expect(JSON.stringify(q1Template)).not.toBe(JSON.stringify(q.card));
  });

  it("keeps the question's own grid width at level 1; levels 2 and 3 move to the Q9 form when they need room; never squeezed", () => {
    const grid = (c: unknown) => (c as { items: { diagram?: { tool: string; spec: { axes: { x: { positiveSquares: number } } } } }[] }).items.find((i) => i.diagram?.tool === "graph")!.diagram!.spec.axes.x.positiveSquares;
    for (let i = 0; i < 300; i++) {
      const q = makeQuestion(fam, 1 + (i % 3), `w${i}`, { template: q1Template });
      if (q.ref.level === 1) { expect(q.values.x2).toBeLessThan(3); expect(q.card).toEqual(fam.card(q.values, q1Template, 1)); }
      else expect(q.values.x2).toBeLessThan(grid(q.card));
      if (q.values.x2 >= 3) { expect(grid(q.card)).toBeGreaterThanOrEqual(6); expect(cardFit(q.card).issues).toEqual([]); }
    }
    expect(() => makeQuestion(fam, 4, "scale", { template: q1Template })).toThrow(EngineError);
    expect(makeQuestion(fam, 4, "scale", { template: q17Template }).values.ys).toBe(2);
    expect(makeQuestion(fam, 3, "frac", { template: q9Template }).answer).toMatch(/^\{/);
  });

  it("makes the three Model board whiteboard sets: 10 like each question, never the booklet's own", () => {
    const booklet = [fam.key({ x1: 0, y1: 0, x2: 2, y2: 4, ys: 1 })];
    for (const [level, template] of [[1, q1Template], [3, q9Template], [4, q17Template]] as const) {
      const set = makeSet(fam, { levels: Array(10).fill(level), seed: `wb${level}`, template, avoid: booklet });
      expect(set).toHaveLength(10);
      expect(new Set(set.map((q) => fam.key(q.values))).size).toBe(10);
      for (let i = 1; i < 10; i++) expect(set[i].answer).not.toBe(set[i - 1].answer);
      expect(set.map((q) => fam.key(q.values))).not.toContain(booklet[0]);
    }
  });

  it("fits a two-column card at printed size, on the tallest grid each level allows and on 200 samples", () => {
    const tallest: GradientValues[] = [
      { x1: 1, y1: 3, x2: 2, y2: 7, ys: 1 },
      { x1: 1, y1: 1, x2: 4, y2: 7, ys: 1 },
      { x1: 1, y1: 3, x2: 6, y2: 6, ys: 1 },
      { x1: 1, y1: 4, x2: 3, y2: 14, ys: 2 },
    ];
    for (const v of tallest) {
      const fit = cardFit(fam.card(v));
      expect(fit.issues).toEqual([]);
      expect(fit.height).toBeLessThan(180);
    }
    for (let i = 0; i < 200; i++) {
      const level = 1 + (i % 4);
      const fit = cardFit(makeQuestion(fam, level, `fit${i}`).card);
      expect(fit.issues, `level ${level} seed fit${i}`).toEqual([]);
    }
  }, 120_000);
});
