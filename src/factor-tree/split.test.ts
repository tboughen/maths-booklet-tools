import { describe, expect, it } from "vitest";
import { parseSplit } from "./split";

describe("parseSplit", () => {
  it("reads the ways teachers write a split", () => {
    for (const t of ["6 x 10", "6×10", "6 * 10", "6, 10", "6 10", " 6 X 10 "]) expect(parseSplit(t)).toEqual({ number: null, factors: ["6", "10"] });
    expect(parseSplit("60 = 6 x 10")).toEqual({ number: "60", factors: ["6", "10"] });
  });
  it("keeps a missing factor as a blank for pupils", () => {
    expect(parseSplit("6 x")).toEqual({ number: null, factors: ["6", ""] });
    expect(parseSplit("x 10")).toEqual({ number: null, factors: ["", "10"] });
  });
  it("gives a reason for text it cannot read, and never works anything out", () => {
    expect(parseSplit("")).toMatch(/Type the two factors/);
    expect(parseSplit("60")).toMatch(/two factors/);
    expect(parseSplit("2 x 3 x 10")).toMatch(/into two factors/);
    expect(parseSplit("a x 10")).toMatch(/not a whole number/);
    expect(parseSplit("6.5 = 6 x 10")).toMatch(/not a whole number/);
  });
});
