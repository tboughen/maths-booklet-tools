import { describe, expect, it } from "vitest";
import { shapeById, shapeIcon, SHAPES } from "./inkShapes";

describe("the shape tool's shapes", () => {
  it("has the lines, shapes and maths shapes Tim asked for, each drawable", () => {
    for (const id of ["line", "arrow", "double-arrow", "square", "rectangle", "circle", "triangle", "right-triangle", "axes", "axes-grid", "ratio-table", "single-bracket", "double-bracket"]) expect(shapeById(id), id).toBeDefined();
    for (const shape of SHAPES) {
      const parts = shape.parts();
      expect(parts.length, shape.id).toBeGreaterThan(0);
      for (const p of parts) expect(p.points.length, shape.id).toBeGreaterThanOrEqual(2);
      expect(shapeIcon(shape).d, shape.id).toMatch(/^M/);
    }
  });
  it("draws bracket grids with the corner cell open and a two-column ratio table", () => {
    expect(shapeById("single-bracket")!.parts()).toHaveLength(7);
    expect(shapeById("double-bracket")!.parts()).toHaveLength(8);
    const ratio = shapeById("ratio-table")!.parts();
    expect(ratio.filter(p => p.points[0][1] === p.points[1][1])).toHaveLength(5);
    expect(ratio.filter(p => p.points[0][0] === p.points[1][0])).toHaveLength(3);
  });
  it("puts the coordinate grid's squares 1 cm apart, faint behind the axes", () => {
    const grid = shapeById("axes-grid")!.parts();
    expect(grid.filter(p => p.faint)).toHaveLength(18);
    expect(grid.filter(p => !p.faint)).toHaveLength(2);
  });
});
