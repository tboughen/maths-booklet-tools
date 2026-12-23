import { describe, expect, it } from "vitest";
import { create, keysFromSequence, setDocument } from "../../packages/calculator-core/src";
import { keysDisagree } from "./keys";

const withKeys = (sequence: string, input = "3.2×10^5×4.1×10^6") =>
  setDocument(create(), (d) => {
    d.keys = keysFromSequence(sequence);
    d.display!.input = { text: input, state: "shown" };
  }).document;

describe("keysDisagree (NUM-21)", () => {
  it("is quiet when the keys type the input line as written", () => {
    expect(keysDisagree(withKeys("3.2 ×10^x 5 × 4.1 ×10^x 6 ="))).toBe(false);
    expect(keysDisagree(withKeys("6.3 ×10^x (-) 3", "6.3 x 10^-3"))).toBe(false);
    expect(keysDisagree(withKeys("8 ÷ 2 =", "8/2"))).toBe(false);
  });
  it("notes keys that type a different sum, without working anything out", () => {
    expect(keysDisagree(withKeys("2.5 ×10^x 4 × 3 ="))).toBe(true);
    // 2 × 3 and 6 are equal in value but typed differently: the note compares what was typed only.
    expect(keysDisagree(withKeys("6 =", "2×3"))).toBe(true);
  });
  it("says nothing without keys, without an input line, or with keys it cannot compare", () => {
    expect(keysDisagree(create().document)).toBe(false);
    expect(keysDisagree(withKeys("Ans × 2 ="))).toBe(false);
    expect(keysDisagree(withKeys("1 ÷ 2 =", "{1/2}"))).toBe(false);
  });
});
