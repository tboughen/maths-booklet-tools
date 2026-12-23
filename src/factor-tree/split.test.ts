import { describe, expect, it } from "vitest";
import { create, setNode, split } from "../../packages/factor-tree-core/src";
import { circlePrimeEnds, parseSplit, uncircledPrimeEnds } from "./split";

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

describe("Circle the end numbers chip", () => {
  it("offers only prime end numbers, and circles a pupil space on the answers copy only", () => {
    const e = split(create("60"), "t1", "n1", ["6", "10"]);
    expect(uncircledPrimeEnds(e.document)).toEqual([]);
    let f = split(create("21"), "t1", "n1", ["3", "7"]);
    const seven = f.document.trees[0].nodes.find((x) => x.value.text === "7")!;
    f = setNode(f, "t1", seven.id, { show: "hidden" });
    const circled = circlePrimeEnds(f).document.trees[0].nodes;
    expect(circled.find((x) => x.value.text === "3")!.circled).toBe(true);
    expect(circled.find((x) => x.value.text === "7")!.circled).toBe("hidden");
  });
});
