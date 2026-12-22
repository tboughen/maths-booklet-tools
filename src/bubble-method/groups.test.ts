import { describe, expect, it } from "vitest";
import { create } from "../../packages/bubble-method-core/src/index";
import { itemsOf } from "./groups";

describe("bubble method group switches", () => {
  it("leaves the question line out of Sides of the lines (ALG-12)", () => {
    const d = create().document;
    const sides = itemsOf(d, "sides");
    expect(sides).not.toContain(d.first.lhs);
    expect(sides).not.toContain(d.first.rhs);
    expect(sides).toEqual([d.steps[0].line.lhs, d.steps[0].line.rhs]);
    expect(itemsOf(d, "bubbles")).toEqual([d.steps[0].left.op, d.steps[0].right.op]);
  });
});
