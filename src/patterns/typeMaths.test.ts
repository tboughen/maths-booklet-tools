import { describe, expect, it } from "vitest";
import { countOf, newGrowing, validate, create } from "../../packages/pattern-core/src";
import { drawSequence, overlaps, presetOf, presetRule, readSequence } from "./typeMaths";

const counts = (text: string) => {
  const p = drawSequence(newGrowing(), readSequence(text));
  validate({ ...create(), document: { pattern: p } });
  return p.steps.map((s) => countOf(p, s.n));
};

describe("patterns: presets and type the sequence", () => {
  it("builds a pattern with the typed counts; ? is a pattern for pupils to draw", () => {
    expect(counts("4, 7, 10, ?")).toEqual([4, 7, 10, 13]);
    const p = drawSequence(newGrowing(), readSequence("4, 7, 10, ?"));
    expect(p.steps.map((s) => s.state)).toEqual(["drawn", "drawn", "drawn", "draw"]);
    expect(counts("3, 5, 7")).toEqual([3, 5, 7]);
    expect(counts("1, 5, 9")).toEqual([1, 5, 9]);
    expect(counts("5, 6, 7")).toEqual([5, 6, 7]);
  });
  it("reads a rectangle sequence", () => {
    expect(readSequence("2, 6, 12, ?").rule?.type).toBe("rectangle");
    expect(counts("2, 6, 12, ?")).toEqual([2, 6, 12, 20]);
  });
  it("reads shape names as a repeat", () => {
    expect(readSequence("circle, square, triangle").shapes).toEqual(["circle", "square", "triangle"]);
  });
  it("says why counts cannot be drawn", () => {
    expect(readSequence("4, 4, 4").error).toMatch(/same size/);
    expect(readSequence("10, 7, 4").error).toMatch(/go down/);
    expect(readSequence("1, 2, 4, 8").error).toMatch(/same amount/);
    expect(readSequence("4, x").error).toMatch(/not a number/);
  });
  it("recognises its presets and grows them as one control", () => {
    expect(presetOf(presetRule("row-both-ends", 2))).toEqual({ id: "row-both-ends", each: 2 });
    expect(presetOf(presetRule("rectangle"))?.id).toBe("rectangle");
    expect(presetOf(newGrowing().rule)?.id).toBe("l-shape");
  });
  it("finds arms that cover the same square", () => {
    const p = newGrowing();
    expect(overlaps(p)).toBeNull();
    if (p.rule.type === "arms") p.rule.arms[1] = { ...p.rule.arms[0] };
    expect(overlaps(p)).toMatchObject({ n: 1, cells: 1 });
  });
  it("keeps the teacher's picture while the typed counts still fit it", () => {
    const l = { ...newGrowing(), rule: presetRule("l-shape"), steps: [1, 2, 3].map((n) => ({ n, state: "drawn" as const })) };
    expect([1, 2, 3].map((n) => countOf(l, n))).toEqual([3, 5, 7]);
    const typed = drawSequence(l, readSequence("3, 5, ?"), l);
    expect(typed.rule).toEqual(l.rule);
    expect(typed.steps.map((s) => s.state)).toEqual(["drawn", "drawn", "draw"]);
    // Typed back to where it began: exactly the starting pattern.
    expect(drawSequence(typed, readSequence("3, 5, 7"), l)).toEqual(l);
    // Counts the picture cannot give: a new rule from the counts.
    expect(drawSequence(l, readSequence("4, 7, 10"), l).rule).not.toEqual(l.rule);
  });
});
