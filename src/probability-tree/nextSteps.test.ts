import { describe, expect, it } from "vitest";
import { create, setOutcome } from "../../packages/probability-tree-core/src";
import { applyRename, complementOf, complementOffer, renameOffers } from "./nextSteps";

describe("complementOf", () => {
  it("keeps the form the teacher typed, never simplifying", () => {
    expect(complementOf("3/8")).toBe("5/8");
    expect(complementOf("6/20")).toBe("14/20");
    expect(complementOf("0.3")).toBe("0.7");
    expect(complementOf("30%")).toBe("70%");
    expect(complementOf("12.5%")).toBe("87.5%");
  });
  it("offers nothing for algebra or values outside 0 to 1", () => {
    expect(complementOf("x")).toBeNull();
    expect(complementOf("1 − x")).toBeNull();
    expect(complementOf("9/8")).toBeNull();
  });
});

describe("next-step offers", () => {
  it("offers the other branch of a pair only when it does not already hold 1 − p", () => {
    const e = create();
    const d = e.document;
    expect(complementOffer(d, "b1")).toBeNull();
    d.branches[0].probability.text = "0.3";
    expect(complementOffer(d, "b1")).toEqual({ id: "b4", text: "0.7" });
  });
  it("offers to carry a first-stage rename to the later stages", () => {
    let e = setOutcome(create(), "b1", "Green");
    expect(renameOffers(e.document)).toEqual([{ from: "Red", to: "Green" }]);
    e = applyRename(e, "Red", "Green");
    expect(e.document.branches.filter((b) => b.outcome.text === "Green")).toHaveLength(3);
    expect(renameOffers(e.document)).toEqual([]);
  });
});
