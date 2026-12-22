import { describe, expect, it } from "vitest";
import { parseEquation } from "./equation";
import { equationText } from "../../packages/value-graph-core/src/svg";
describe("expanded quadratic editing", () => {
  it("keeps exact fractions, decimals and displayed minus/squared characters", () => {
    expect(parseEquation("y = 1/2x² − .25x + 3/2")).toEqual({
      a: "1/2",
      b: "-1/4",
      c: "3/2",
    });
    expect(parseEquation("-x^2+x-x+0")).toEqual({ a: "-1", b: "0", c: "0" });
  });
  it("rejects malformed, unbounded and executable input", () => {
    for (const input of [
      "",
      "x²x",
      "x²+",
      "x²+1/0",
      "(x+1)^2",
      "alert(1)",
      "x^3+2/x",
      "1^x",
      "0^x",
      "2^x+x",
      "x²".repeat(100),
    ])
      expect(() => parseEquation(input)).toThrow();
  });
  it("reads straight lines and constants as tables of values (ALG-01)", () => {
    expect(parseEquation("y = 2x + 1")).toEqual({ a: "0", b: "2", c: "1" });
    expect(parseEquation("y = -x")).toEqual({ a: "0", b: "-1", c: "0" });
    expect(parseEquation("y = 3")).toEqual({ a: "0", b: "0", c: "3" });
    expect(parseEquation("x²-x²+x")).toEqual({ a: "0", b: "1", c: "0" });
    expect(equationText(parseEquation("y = 2x + 1"))).toBe("y = 2x + 1");
    expect(() => parseEquation("")).toThrow(/Type an equation such as y = 2x \+ 1/);
  });
  it("reads cubic, reciprocal and exponential equations and round-trips the printed form (U84)", () => {
    expect(parseEquation("y = x³ − 4x")).toEqual({ a: "0", b: "-4", c: "0", cubic: "1" });
    expect(parseEquation("y=x^3")).toEqual({ a: "0", b: "0", c: "0", cubic: "1" });
    expect(parseEquation("y = 3/x + 1")).toEqual({ a: "0", b: "0", c: "1", reciprocal: "3" });
    expect(parseEquation("y = -6/x")).toEqual({ a: "0", b: "0", c: "0", reciprocal: "-6" });
    expect(parseEquation("y = 2^x")).toEqual({ a: "0", b: "0", c: "0", exponential: { coefficient: "1", base: "2" } });
    expect(parseEquation("y = 3 × 2ˣ − 1")).toEqual({ a: "0", b: "0", c: "-1", exponential: { coefficient: "3", base: "2" } });
    expect(parseEquation("y = (1/2)ˣ")).toEqual({ a: "0", b: "0", c: "0", exponential: { coefficient: "1", base: "1/2" } });
  });
});
