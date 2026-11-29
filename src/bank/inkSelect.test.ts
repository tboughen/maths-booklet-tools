import { describe, expect, it } from "vitest";
import type { Stroke } from "./annotations";
import { boxOf, NO_CHANGE, sizeFactor, strokesIn, transformStrokes, turnAngle, turnLabel } from "./inkSelect";

const stroke = (id: string, points: [number, number][]): Stroke => ({ id, kind: "pen", colour: "#000", size: 3, scale: 1, points });

describe("choosing and changing ink", () => {
  const a = stroke("a", [[0, 0], [10, 0]]), b = stroke("b", [[50, 50], [60, 70]]);
  it("finds the box round strokes and the strokes a dragged box reaches", () => {
    expect(boxOf([a, b])).toEqual({ x: 0, y: 0, w: 60, h: 70 });
    expect(strokesIn([a, b], [40, 40], [55, 55])).toEqual(["b"]);
  });
  it("moves, turns and resizes only the chosen strokes", () => {
    const moved = transformStrokes([a, b], new Set(["a"]), { ...NO_CHANGE, dx: 5, dy: 1 });
    expect(moved[0].points).toEqual([[5, 1], [15, 1]]);
    expect(moved[1]).toBe(b);
    const turned = transformStrokes([a], new Set(["a"]), { ...NO_CHANGE, angle: Math.PI / 2, centre: [5, 0] });
    expect(turned[0].points.map(([x, y]) => [Math.round(x), Math.round(y)])).toEqual([[5, -5], [5, 5]]);
  });
  it("keeps freehand pen ink the same thickness when resized", () => {
    const [big] = transformStrokes([a], new Set(["a"]), { ...NO_CHANGE, factor: 2 });
    expect(big.scale).toBe(0.5);
    const [ruled] = transformStrokes([{ ...a, ruled: true }], new Set(["a"]), { ...NO_CHANGE, factor: 2 });
    expect(ruled.scale).toBe(1);
  });
  it("snaps a turn to a quarter within 5° and reads it out", () => {
    expect(turnAngle([0, 0], [0, -10], [10, -0.5])).toBeCloseTo(Math.PI / 2);
    expect(turnAngle([0, 0], [0, -10], [10, -3]) * 180 / Math.PI).toBeCloseTo(73.3, 0);
    expect(turnLabel(Math.PI / 2)).toBe("Turned 90° clockwise");
    expect(turnLabel(-Math.PI / 4)).toBe("Turned 45° anticlockwise");
  });
  it("resizes by how far the corner moves along its line from the anchor", () => {
    expect(sizeFactor([0, 0], [10, 10], [20, 20])).toBeCloseTo(2);
    expect(sizeFactor([0, 0], [10, 10], [-5, -5])).toBe(0.1);
  });
});
