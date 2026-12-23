import { describe, expect, it } from "vitest";
import { renderSvg } from "../../packages/solid-core/src";
import { typedSolid } from "./typedSolid";

const labels = (text: string) => typedSolid(text).e.document.dims.map((m) => [m.id, m.label.text, m.label.state]);

describe("Type the maths for 3D solids", () => {
  it("draws a triangular prism with its lengths in order or by name", () => {
    expect(labels("triangular prism 8 cm, 6 cm, length 10 cm")).toEqual([
      ["b", "8 cm", "value"],
      ["h", "6 cm", "value"],
      ["l", "10 cm", "value"],
    ]);
    expect(labels("Triangular prism length 10cm base 8cm height 6cm").map((x) => x[1])).toEqual(["8 cm", "6 cm", "10 cm"]);
  });
  it("reads a cuboid as length by width by height, keeping the typed unit", () => {
    expect(labels("cuboid 7 x 3 x 2 cm")).toEqual([
      ["w", "7 cm", "value"],
      ["h", "2 cm", "value"],
      ["dp", "3 cm", "value"],
    ]);
  });
  it("prints a letter as a letter and never adds a unit nobody typed", () => {
    expect(labels("cuboid 7, x, 2")).toEqual([
      ["w", "7", "value"],
      ["h", "2", "value"],
      ["dp", "x", "symbol"],
    ]);
  });
  it("labels round solids with radius, diameter, height and slant", () => {
    expect(labels("cylinder radius 4 cm height 10 cm").map((x) => x[1])).toEqual(["4 cm", "10 cm"]);
    expect(labels("cone diameter 6 cm slant 8 cm").map((x) => x[1])).toEqual(["6 cm", "8 cm"]);
    expect(labels("a sphere of radius r")).toEqual([["rad", "r", "symbol"]]);
    expect(labels("hemisphere 5 cm")).toHaveLength(1);
    expect(labels("square-based pyramid base 6 cm height 9 cm").map((x) => x[1])).toEqual(["6 cm", "9 cm"]);
  });
  it("draws every shape it reads", () => {
    for (const t of ["cylinder 4 cm 10 cm", "cone r 3 h 7 s 8", "sphere diameter 10 cm", "pyramid 6 cm 9 cm slant 10 cm", "tent prism 10 cm 15 cm"]) {
      const { e } = typedSolid(t);
      expect(renderSvg(e, "pupil")).toContain("<svg");
    }
  });
  it("explains what it cannot read", () => {
    expect(() => typedSolid("")).toThrow(/Type a shape/);
    expect(() => typedSolid("octahedron 5 cm")).toThrow(/Start with a shape/);
    expect(() => typedSolid("cuboid 1 2 3 4")).toThrow(/takes 3 lengths/);
    expect(() => typedSolid("cylinder radius 4 diameter 8")).toThrow(/not both/);
    expect(() => typedSolid("sphere slant 4")).toThrow(/no slant/);
    expect(() => typedSolid("cuboid 7 apples")).toThrow(/"apples" is not a length/);
  });
});
