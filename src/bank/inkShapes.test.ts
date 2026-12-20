import { describe, expect, it } from "vitest";
import { BRACKET_CELL, BRACKET_WIDE, dragCorner, shapeById, shapeIcon, SHAPES, SHAPE_GROUPS, type MmPoint } from "./inkShapes";
import { chosenShape, reshape, transformStrokes } from "./inkSelect";
import type { Stroke } from "./annotations";

const close = (a: MmPoint, b: MmPoint) => { expect(a[0]).toBeCloseTo(b[0], 6); expect(a[1]).toBeCloseTo(b[1], 6); };
const sub = (a: MmPoint, b: MmPoint): MmPoint => [a[0] - b[0], a[1] - b[1]];
const cross = (a: MmPoint, b: MmPoint) => a[0] * b[1] - a[1] * b[0];
const dot = (a: MmPoint, b: MmPoint) => a[0] * b[0] + a[1] * b[1];
const len = (a: MmPoint) => Math.hypot(a[0], a[1]);
const drag = (id: string, i: number, p: MmPoint) => { const c = shapeById(id)!.corners!; return c.drag(c.start, i, p); };

describe("the shape tool's shapes", () => {
  it("has every shape Tim asked for, in its group, each drawable", () => {
    for (const id of ["line", "arrow", "double-arrow", "triangle", "isosceles", "right-triangle", "square", "rectangle", "parallelogram", "rhombus", "kite", "trapezium", "isosceles-trapezium", "right-trapezium", "arrowhead", "pentagon", "octagon", "decagon", "circle", "axes", "axes-grid", "ratio-table", "single-bracket", "double-bracket", "three-by-two-bracket"]) expect(shapeById(id), id).toBeDefined();
    for (const shape of SHAPES) {
      expect(SHAPE_GROUPS).toContain(shape.group);
      const parts = shape.parts();
      expect(parts.length, shape.id).toBeGreaterThan(0);
      for (const p of parts) expect(p.points.length, shape.id).toBeGreaterThanOrEqual(2);
      expect(shapeIcon(shape).d, shape.id).toMatch(/^M/);
    }
  });
  it("draws bracket grids with inside lines only, × in the corner, double bracket grids wider than tall", () => {
    const single = shapeById("single-bracket")!.parts(), double = shapeById("double-bracket")!.parts(), three = shapeById("three-by-two-bracket")!.parts();
    // 2 upright + 1 across + the two strokes of ×; 2 + 2 + 2; 3 + 2 + 2.
    expect(single).toHaveLength(5);
    expect(double).toHaveLength(6);
    expect(three).toHaveLength(7);
    const size = (parts: typeof double) => {
      const xs = parts.flatMap(p => p.points.map(q => q[0])), ys = parts.flatMap(p => p.points.map(q => q[1]));
      return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    };
    expect(size(single)).toEqual([3 * BRACKET_CELL, 2 * BRACKET_CELL]);
    expect(size(double)).toEqual([BRACKET_CELL + 2 * BRACKET_WIDE, 3 * BRACKET_CELL]);
    expect(size(three)).toEqual([BRACKET_CELL + 3 * BRACKET_WIDE, 3 * BRACKET_CELL]);
    // The uprights: heading column 15 mm, then 25 mm term columns; no outer border.
    const uprights = (parts: typeof double) => parts.filter(p => p.points[0][0] === p.points[1][0] && Math.abs(p.points[0][1] - p.points[1][1]) > 5).map(p => p.points[0][0]).sort((a, b) => a - b);
    expect(uprights(double)).toEqual([-32.5 + BRACKET_CELL, -32.5 + BRACKET_CELL + BRACKET_WIDE]);
    expect(uprights(three)).toEqual([-45 + BRACKET_CELL, -45 + BRACKET_CELL + BRACKET_WIDE, -45 + BRACKET_CELL + 2 * BRACKET_WIDE]);
  });
  it("puts the coordinate grid's squares 1 cm apart, faint behind the axes", () => {
    const grid = shapeById("axes-grid")!.parts();
    expect(grid.filter(p => p.faint)).toHaveLength(18);
    expect(grid.filter(p => !p.faint)).toHaveLength(2);
  });
});

describe("dragging a corner keeps the shape's kind", () => {
  it("keeps a parallelogram a parallelogram, moving the next corner with it", () => {
    const v = drag("parallelogram", 0, [-30, -25]);
    close(sub(v[1], v[0]), sub(v[2], v[3]));
    close(sub(v[3], v[0]), sub(v[2], v[1]));
    close(v[0], [-30, -25]);
  });
  it("keeps a rectangle's right angles with the opposite corner fixed, and a square's sides equal", () => {
    const r = drag("rectangle", 2, [40, 30]);
    close(r[0], [-30, -18]); close(r[2], [40, 30]);
    expect(dot(sub(r[1], r[0]), sub(r[3], r[0]))).toBeCloseTo(0);
    const s = drag("square", 2, [40, 25]);
    expect(len(sub(s[1], s[0]))).toBeCloseTo(len(sub(s[3], s[0])));
  });
  it("keeps a trapezium's parallel sides parallel, and an isosceles trapezium symmetric", () => {
    const t = drag("trapezium", 0, [-14, -24]);
    expect(cross(sub(t[1], t[0]), sub(t[2], t[3]))).toBeCloseTo(0);
    const i = drag("isosceles-trapezium", 1, [22, -20]);
    expect(cross(sub(i[1], i[0]), sub(i[2], i[3]))).toBeCloseTo(0);
    expect(len(sub(i[3], i[0]))).toBeCloseTo(len(sub(i[2], i[1])));
  });
  it("keeps a right-angled trapezium's right angles", () => {
    for (const [k, p] of [[0, [-26, -24]], [1, [16, -10]], [3, [-31, 20]]] as [number, MmPoint][]) {
      const v = drag("right-trapezium", k, p);
      expect(dot(sub(v[1], v[0]), sub(v[3], v[0]))).toBeCloseTo(0);
      expect(cross(sub(v[1], v[0]), sub(v[2], v[3]))).toBeCloseTo(0);
    }
  });
  it("keeps a rhombus's sides equal and a kite symmetric", () => {
    const r = drag("rhombus", 1, [26, 4]);
    const sides = [0, 1, 2, 3].map(i => len(sub(r[(i + 1) % 4], r[i])));
    for (const s of sides) expect(s).toBeCloseTo(sides[0]);
    const k = drag("kite", 1, [22, -2]);
    expect(len(sub(k[1], k[0]))).toBeCloseTo(len(sub(k[3], k[0])));
    expect(len(sub(k[1], k[2]))).toBeCloseTo(len(sub(k[3], k[2])));
  });
  it("keeps an isosceles triangle isosceles and a right-angled triangle's right angle", () => {
    for (const [k, p] of [[0, [5, -30]], [1, [20, 16]]] as [number, MmPoint][]) {
      const v = drag("isosceles", k, p);
      expect(len(sub(v[1], v[0]))).toBeCloseTo(len(sub(v[2], v[0])));
    }
    const r = drag("right-triangle", 2, [40, 25]);
    expect(dot(sub(r[0], r[1]), sub(r[2], r[1]))).toBeCloseTo(0);
    expect(shapeById("right-triangle")!.corners!.handles).toEqual([0, 2]);
  });
  it("refuses a drag that would cross sides or put one corner on another", () => {
    const c = shapeById("right-trapezium")!.corners!;
    expect(dragCorner(c, c.start, 1, [-40, -16])).toBeUndefined();
    const r = shapeById("right-triangle")!.corners!;
    expect(dragCorner(r, r.start, 0, [-22, 18])).toBeUndefined();
    expect(dragCorner(c, c.start, 1, [0, -16])).toBeDefined();
  });
  it("lets a plain triangle's corner go anywhere", () => close(drag("triangle", 0, [7, -40])[0], [7, -40]));
});

describe("a dropped shape on the page", () => {
  const def = shapeById("parallelogram")!, k = 2.83;
  const v = def.corners!.start.map(([x, y]) => [100 + x * k, 100 + y * k] as MmPoint);
  const strokes: Stroke[] = def.corners!.outline(v, k).map((p, i) => ({ id: `s${i}`, kind: "pen", colour: "#000", size: 1.4, scale: 1, points: p.points, ruled: true, group: "g", shape: { id: "parallelogram", v, unit: k } }));
  it("is reshaped from new corners, keeping its strokes", () => {
    const shape = chosenShape(strokes, new Set(["s0"]))!;
    expect(shape.handles).toEqual([0, 1, 2, 3]);
    const next = reshape(strokes, "g", shape.corners.drag(v, 0, [50, 40]));
    expect(next[0].id).toBe("s0");
    close(next[0].points[0], [50, 40]);
    close(next[0].shape!.v[0], [50, 40]);
  });
  it("moves its corners with it and scales its unit with a resize", () => {
    const moved = transformStrokes(strokes, new Set(["s0"]), { dx: 10, dy: 0, angle: 0, factor: 2, centre: [0, 0], anchor: [100, 100] });
    close(moved[0].shape!.v[0], [100 + (v[0][0] - 100) * 2 + 10, 100 + (v[0][1] - 100) * 2]);
    expect(moved[0].shape!.unit).toBeCloseTo(2 * k);
  });
  it("offers no dots once part of an arrow has been rubbed out", () => {
    const arrow = shapeById("arrow")!, av = arrow.corners!.start;
    const parts = arrow.corners!.outline(av, 1).map((p, i): Stroke => ({ id: `a${i}`, kind: "pen", colour: "#000", size: 1, scale: 1, points: p.points, ruled: true, group: "h", shape: { id: "arrow", v: av, unit: 1 } }));
    expect(chosenShape(parts, new Set(["a0", "a1"]))).toBeDefined();
    expect(chosenShape(parts.slice(0, 1), new Set(["a0"]))).toBeUndefined();
  });
  it("offers no dots when other ink is chosen with it", () => {
    expect(chosenShape([...strokes, { id: "x", kind: "pen", colour: "#000", size: 1, scale: 1, points: [[0, 0], [1, 1]] }], new Set(["s0", "x"]))).toBeUndefined();
  });
});
