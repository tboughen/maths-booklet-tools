import { describe, expect, it } from "vitest";
import { apply, defaultEnvelope, rangeColumns, validate } from "./interchange";
import { fitGraph, graphTooSmall } from "./fit";

const withTable = (equation: Record<string, unknown>, start: string, end: string) =>
  apply(defaultEnvelope(), [
    { op: "set_equation", equation },
    { op: "replace_columns", columns: rangeColumns(start, end, "1") },
  ] as never);

describe("graph paper that fits the table (ALG-08)", () => {
  it("runs the x-axis over the table and the y-axis over the values reached, on numbered lines", () => {
    const e = withTable({ a: "1", b: "0", c: "2" }, "-2", "4");
    const fit = fitGraph(e.document)!;
    expect(fit.bounds.xMin).toBe("-2");
    expect(fit.bounds.xMax).toBe("4");
    expect(Number(fit.bounds.yMax)).toBeGreaterThanOrEqual(18);
    expect(Number(fit.bounds.yMin)).toBe(0);
    // A valid graph once set.
    const fitted = apply(e, [{ op: "set_graph", settings: fit }] as never);
    expect(() => validate(fitted)).not.toThrow();
    expect(graphTooSmall(fitted.document)).toBe(false);
  });

  it("notices a curve that leaves the present grid", () => {
    const e = withTable({ a: "1", b: "0", c: "2" }, "-3", "3");
    expect(graphTooSmall(e.document)).toBe(true);
  });

  it("fits a straight line and a reciprocal without x = 0", () => {
    const line = withTable({ a: "0", b: "2", c: "1" }, "-2", "3");
    const fit = fitGraph(line.document)!;
    expect(fit.bounds).toMatchObject({ xMin: "-2", xMax: "3", yMin: "-3" });
    expect(Number(fit.bounds.yMax)).toBeGreaterThanOrEqual(7);
    expect(() => validate(apply(line, [{ op: "set_graph", settings: fit }] as never))).not.toThrow();
    const recip = apply(defaultEnvelope(), [
      { op: "replace_columns", columns: rangeColumns("1", "6", "1") },
      { op: "set_equation", equation: { a: "0", b: "0", c: "0", reciprocal: "6" } },
    ] as never);
    const r = fitGraph(recip.document)!;
    expect(Number(r.bounds.yMax)).toBeGreaterThanOrEqual(6);
    expect(() => validate(apply(recip, [{ op: "set_graph", settings: r }] as never))).not.toThrow();
  });
});
