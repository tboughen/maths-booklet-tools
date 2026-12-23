import { describe, expect, it } from "vitest";
import { create, setLabel, setParts } from "../../packages/fraction-core/src";
import { shadeOffer } from "./shadeOffer";

describe("Shade n of m chip", () => {
  it("is offered when a typed fraction label differs from the shading", () => {
    const e = setLabel(create(), "f1", { text: "3/4" });
    expect(shadeOffer(e.document.items[0])).toEqual({ n: 3, of: 4 });
  });
  it("is never offered on a pupil shading task (a shape with answer parts)", () => {
    let e = setLabel(create(), "f1", { text: "3/4" });
    e = setParts(e, "f1", [1, 2], "answer");
    expect(shadeOffer(e.document.items[0])).toBeNull();
  });
});
