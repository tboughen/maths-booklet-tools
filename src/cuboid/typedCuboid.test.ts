import { describe, expect, it } from "vitest";
import { readCuboid, typedCuboid } from "./typedCuboid";

describe("Type the maths for cuboids", () => {
  it("reads length by width by height, with the unit once or on each edge", () => {
    expect(typedCuboid("7 × 3 × 2 cm")).toEqual({ cube: false, unit: "cm", width: "7", depth: "3", height: "2" });
    expect(typedCuboid("cuboid 7cm x 3cm x 2cm")).toEqual({ cube: false, unit: "cm", width: "7", depth: "3", height: "2" });
    expect(typedCuboid("height 2, length 7, width 3 m")).toEqual({ cube: false, unit: "m", width: "7", depth: "3", height: "2" });
    expect(typedCuboid("7 by 3 by 2")).toEqual({ cube: false, unit: undefined, width: "7", depth: "3", height: "2" });
  });
  it("reads a cube's one edge", () => {
    expect(typedCuboid("cube 4 cm")).toEqual({ cube: true, unit: "cm", width: "4", depth: "4", height: "4" });
  });
  it("explains what it cannot read", () => {
    expect(readCuboid("7 × 3 cm")).toMatch(/height missing/);
    expect(readCuboid("7 cm × 3 mm × 2 cm")).toMatch(/one unit/);
    expect(readCuboid("cube 4 5")).toMatch(/one edge/);
    expect(readCuboid("7 × three × 2")).toMatch(/"three" is not a length/);
    expect(readCuboid("7 x 3 x 2 cm")).toEqual({ chips: [{ name: "Length", value: "7 cm" }, { name: "Width", value: "3 cm" }, { name: "Height", value: "2 cm" }] });
  });
});
