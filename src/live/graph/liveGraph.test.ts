import { describe, expect, it } from "vitest";
import { fitGraphView, graphAt, graphBack, graphNext, graphNextName, graphShow, graphStart, graphSteps, readSetup } from "./liveGraph";

// One step sequence with Back (Tim, 9 December 2026): each value, then plot, line, gradient and equation.
describe("live graph steps", () => {
  const s = readSetup(new URLSearchParams("m=2&c=1&from=-2&to=1"));
  it("fills one value a step, then plot, line, gradient and equation", () => {
    let v = graphStart(s);
    const names: string[] = [];
    while (graphAt(v) < graphSteps(s)) { names.push(graphNextName(s, v)); v = graphNext(s, v); }
    expect(names).toEqual(["Next value", "Next value", "Next value", "Next value", "Plot", "Draw line", "Gradient", "Equation"]);
    expect(graphShow(s, v)).toMatchObject({ points: true, line: true, triangle: true, equation: true });
    expect(graphNext(s, v)).toEqual(v);
  });
  it("steps back one at a time, last value first", () => {
    let v = graphStart(s);
    for (let i = 0; i < 5; i++) v = graphNext(s, v);
    expect(graphShow(s, v).points).toBe(true);
    v = graphBack(s, v);
    expect(v).toEqual({ filled: [true, true, true, true], stage: 0 });
    v = graphBack(s, v);
    expect(v.filled).toEqual([true, true, true, false]);
    expect(graphBack(s, graphStart(s))).toEqual(graphStart(s));
  });
  it("a flat line has no gradient step", () => {
    const flat = readSetup(new URLSearchParams("m=0&c=2&from=0&to=1"));
    expect(graphSteps(flat)).toBe(2 + 3);
  });
  it("a saved view is fitted to the table and the points wait for the whole table", () => {
    expect(fitGraphView(s, { filled: [true, true, true, true, true, true], stage: 9 })).toEqual({ filled: [true, true, true, true], stage: 4 });
    expect(fitGraphView(s, { filled: [true, false], stage: 2 })).toEqual({ filled: [true, false, false, false], stage: 0 });
    expect(fitGraphView(s, "nonsense")).toEqual(graphStart(s));
  });
});

describe("changing the table's range", () => {
  it("keeps each value with its own x", () => {
    const before = readSetup(new URLSearchParams("m=2&c=1&from=-2&to=1"));
    const after = readSetup(new URLSearchParams("m=2&c=1&from=-1&to=1"));
    // −2 and −1 were filled; from −1 on, only −1 is.
    expect(fitGraphView(after, { filled: [true, true, false, false], stage: 0 }, before.from).filled).toEqual([true, false, false]);
  });
});
