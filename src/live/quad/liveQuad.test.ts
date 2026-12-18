import { describe, expect, it } from "vitest";
import { renderDiagramSvg } from "../../../packages/graph-core/src/svg";
import { fitQuadView, quadAt, quadAtStep, quadBack, quadDocument, quadFacts, quadNext, quadNextName, quadStart, quadSteps, readQuad, roots, writeQuad } from "./liveQuad";

const at = (q: string) => readQuad(new URLSearchParams(q));
const runAll = (s: ReturnType<typeof readQuad>) => {
  let v = quadStart(s);
  const names: string[] = [];
  while (quadAtStep(v) < quadSteps(s)) { names.push(quadNextName(s, v)); v = quadNext(s, v); }
  return { v, names };
};

describe("live quadratic graph", () => {
  it("falls back to y = x² − 2x − 3 from −2 to 4, and never lets a be 0", () => {
    expect(at("")).toMatchObject({ a: 1, b: -2, c: -3, from: -2, to: 4 });
    expect(at("a=0").a).toBe(1);
    expect(at("a=9&b=-40").a).toBe(3);
    expect(at("a=9&b=-40").b).toBe(-10);
    const s = at("a=-1&b=4&c=5&from=-1&to=5");
    expect(readQuad(writeQuad(s))).toEqual(s);
  });
  it("fills one value a step, then plot, curve, symmetry, turning point, roots and equation", () => {
    const s = at("a=1&b=-2&c=-3&from=-2&to=4");
    const { v, names } = runAll(s);
    expect(names).toEqual([...Array(7).fill("Next value"), "Plot", "Draw curve", "Line of symmetry", "Turning point", "Roots", "Equation"]);
    expect(quadFacts(s, v).map((f) => f.text)).toEqual(["Line of symmetry: x = 1", "Turning point: (1, −4)", "Roots: x = −1 and x = 3", "y = x² − 2x − 3"]);
    expect(quadNext(s, v)).toEqual(v);
  });
  it("shows nothing until asked, and steps back one at a time", () => {
    const s = at("");
    let v = quadStart(s);
    expect(quadDocument(s, v).objects).toEqual([]);
    expect(quadFacts(s, v)).toEqual([]);
    for (let i = 0; i < 9; i++) v = quadNext(s, v);
    expect(quadDocument(s, v).objects.map((o) => o.kind)).toContain("function");
    v = quadBack(s, v);
    expect(quadDocument(s, v).objects.some((o) => o.kind === "function")).toBe(false);
  });
  it("leaves out roots when the curve misses the x-axis, and writes irrational ones to 1 dp", () => {
    expect(runAll(at("a=1&b=0&c=2&from=-3&to=3")).names).not.toContain("Roots");
    expect(roots({ a: 1, b: 0, c: -2 })).toHaveLength(2);
    const s = at("a=1&b=0&c=-2&from=-3&to=3");
    expect(quadFacts(s, runAll(s).v).find((f) => f.key === "roots")?.text).toBe("Roots: x ≈ −1.4 and x ≈ 1.4");
    expect(quadAt(s, 2)).toBe(2);
  });
  it("keeps each table value with its own x when the range changes", () => {
    const s = at("from=-2&to=4");
    const v = fitQuadView({ ...s, from: -1 }, { filled: [false, true, true, false, false, false, false], stage: 0 }, -2);
    expect(v.filled.slice(0, 2)).toEqual([true, true]);
  });
  it("draws with graph-core", () => {
    const s = at("");
    expect(renderDiagramSvg(quadDocument(s, runAll(s).v))).toContain("<svg");
  });
});

describe("live quadratic graph, changed while the class watches", () => {
  it("never shows a step the class has not reached when the steps change", () => {
    const s = at("a=1&b=-2&c=-3&from=-2&to=4");
    let v = quadStart(s);
    for (let i = 0; i < 7 + 4; i++) v = quadNext(s, v); // plot, curve, symmetry, turning point
    const moved = { ...s, b: -10 }; // turning point at x = 5, outside the table: steps are plot, curve, roots, equation
    const w = fitQuadView(moved, v, s.from, s);
    expect(w.stage).toBe(2);
    expect(quadFacts(moved, w)).toEqual([]);
  });
  it("writes exact fractions, never ≈ for a rational value", () => {
    const s = at("a=3&b=-2&c=0&from=-2&to=2");
    const facts = quadFacts(s, runAll(s).v).map((f) => f.text);
    expect(facts[0]).toBe("Line of symmetry: x = 1/3");
    expect(facts[1]).toBe("Turning point: (1/3, −1/3)");
    expect(facts[2]).toBe("Roots: x = 0 and x = 2/3");
  });
});
