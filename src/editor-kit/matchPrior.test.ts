import { describe, expect, it } from "vitest";
import { matchPrior } from "./matchPrior";

const id = (s: string) => s;
describe("matchPrior", () => {
  it("matches by text first, nearest first", () => {
    expect(matchPrior(["×4", "+3"], ["+1", "×4", "+3"], id)).toEqual([undefined, "×4", "+3"]);
    expect(matchPrior(["a", "b", "a"], ["x", "x", "a"], id)).toEqual(["a", "b", "a"]);
  });
  it("falls back to position relative to matched neighbours", () => {
    // b edited to b2 between unchanged a and c: continues b.
    expect(matchPrior(["a", "b", "c"], ["a", "b2", "c"], id)).toEqual(["a", "b", "c"]);
    // first deleted and second edited: no matched neighbour, own position.
    expect(matchPrior(["a", "b"], ["b2"], id)).toEqual(["a"]);
    // first deleted, rest unchanged: no inheritance.
    expect(matchPrior(["a", "b", "c"], ["b", "c"], id)).toEqual(["b", "c"]);
    // a new item squeezed between two matched ones takes nothing.
    expect(matchPrior(["a", "c"], ["a", "b", "c"], id)).toEqual(["a", undefined, "c"]);
  });
  it("uses similarity before position when given", () => {
    const sim = (o: string, t: string) => [...o].filter((c) => t.includes(c)).length;
    expect(matchPrior(["pq", "xy"], ["xz"], id, sim)).toEqual(["xy"]);
  });
});
