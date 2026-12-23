import { describe, expect, it } from "vitest";
import { readNet, typedNet } from "./typedNet";

describe("Type the maths for nets", () => {
  it("reads a cuboid as length by width by height, with or without units", () => {
    expect(typedNet("cuboid 3 by 2 by 1")).toEqual({ type: "cuboid", length: 3, width: 2, height: 1 });
    expect(typedNet("Cuboid 3cm x 2cm x 1cm")).toEqual({ type: "cuboid", length: 3, width: 2, height: 1 });
    expect(typedNet("cuboid height 5 length 2")).toEqual({ type: "cuboid", length: 2, width: 2, height: 5 });
  });
  it("reads a cube net number, and the other shapes", () => {
    expect(typedNet("cube net 5")).toEqual({ type: "cube", net: 5, side: 2 });
    expect(typedNet("cylinder radius 1.5 height 6")).toEqual({ type: "cylinder", radius: 1.5, height: 6 });
    expect(typedNet("cone r 2 slant 5")).toEqual({ type: "cone", radius: 2, slant: 5 });
    expect(typedNet("square-based pyramid 4, 3")).toEqual({ type: "square-pyramid", base: 4, slant: 3 });
    expect(typedNet("tetrahedron 3")).toEqual({ type: "tetrahedron", side: 3 });
    expect(typedNet("triangular prism 3 4 6")).toEqual({ type: "triangular-prism", a: 3, b: 4, length: 6 });
  });
  it("says what it cannot draw, beside the field", () => {
    expect(readNet("dodecahedron")).toMatch(/Start with a shape/);
    expect(readNet("cube net 12")).toMatch(/Net goes from 1 to 11/);
    expect(readNet("cuboid 3 by 2.3 by 1")).toMatch(/whole or half squares/);
    expect(readNet("cuboid 1 2 3 4")).toMatch(/takes 3 sizes/);
    expect(readNet("cuboid 3 by two")).toMatch(/"two" is not a size/);
    expect(readNet("cuboid 3 2 1")).toEqual({ chips: [{ name: "Net of a", value: "Cuboid" }, { name: "Length", value: "3" }, { name: "Width", value: "2" }, { name: "Height", value: "1" }] });
  });
});
