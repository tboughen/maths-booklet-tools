import { describe, expect, it } from "vitest";
import type { Stroke } from "./annotations";
import * as core from "./graphCoreLazy";
import { strokesIn, transformStrokes, NO_CHANGE } from "./inkSelect";
import {
  besideOffset, bind, isObject, keepOnPage, cleared, clearWriting, copies, DEFAULT_GRID, deleteObject, gridImage, gridSize, gridSnap, gridSpecFrom,
  GRID_PRESETS, placeGrid, rebind, respec, withBound,
} from "./mathsObjects";

const K = 72 / 25.4;
const page = { width: 595, height: 842 };
const pen = (id: string, points: [number, number][], on?: string): Stroke => ({ id, kind: "pen", colour: "#000", size: 3, scale: 1, points, ...(on ? { on } : {}) });
const grid = () => placeGrid(gridSize(core, DEFAULT_GRID), DEFAULT_GRID, [page.width / 2, page.height / 2], page);

describe("grid settings", () => {
  it("keeps Tim's default: square, -5 to 5 on both axes, 1 cm squares, O at the origin", () => {
    expect(gridSpecFrom(DEFAULT_GRID)).toEqual(DEFAULT_GRID);
    const size = gridSize(core, DEFAULT_GRID);
    expect(size.w).toBeCloseTo(size.h, -1);
    expect(gridImage(core, DEFAULT_GRID)).toMatch(/^data:image\/svg\+xml/);
  });
  it("makes every preset a sound grid", () => {
    for (const p of GRID_PRESETS) expect(gridSpecFrom(p.spec), p.id).toEqual(p.spec);
  });
  it("snaps ranges to whole squares, keeps 0 in the range and refuses nonsense", () => {
    expect(gridSpecFrom({ ...DEFAULT_GRID, step: 2, xMin: -9, xMax: 9 })).toMatchObject({ xMin: -10, xMax: 10 });
    expect(gridSpecFrom({ ...DEFAULT_GRID, xMin: 3, xMax: 8 })).toMatchObject({ xMin: 0, xMax: 8 });
    expect(gridSpecFrom({ ...DEFAULT_GRID, step: 3 })).toBeUndefined();
    expect(gridSpecFrom({ ...DEFAULT_GRID, xMin: "a" })).toBeUndefined();
    expect(gridSpecFrom(null)).toBeUndefined();
    expect(gridSpecFrom({ ...DEFAULT_GRID, axes: false, grid: "none" })?.grid).toBe("1cm");
  });
});

describe("writing on a grid", () => {
  it("drops the grid in the middle of the view, on the page", () => {
    const g = grid(), [[x0, y0], [x1, y1]] = g.points;
    expect((x0 + x1) / 2).toBeCloseTo(page.width / 2);
    expect((y0 + y1) / 2).toBeCloseTo(page.height / 2);
    const corner = placeGrid(gridSize(core, DEFAULT_GRID), DEFAULT_GRID, [0, 0], page);
    expect(corner.points[0][0]).toBeCloseTo(0); expect(corner.points[0][1]).toBeCloseTo(0);
  });
  it("gives a stroke to the grid it starts on, and only that", () => {
    const g = grid(), [ox, oy] = g.object!.origin;
    expect(bind([g], pen("a", [[ox, oy], [900, 900]])).on).toBe(g.id);
    expect(bind([g], pen("b", [[1, 1], [ox, oy]])).on).toBeUndefined();
    const moved = rebind([g, pen("c", [[1, 1]], g.id)], new Set(["c"]));
    expect(moved[1].on).toBeUndefined();
  });
  it("moves the grid with its writing, and a marquee picks a grid only when it is all inside", () => {
    const g = grid(), [ox, oy] = g.object!.origin, a = pen("a", [[ox, oy]], g.id), b = pen("b", [[1, 1]]);
    const chosen = withBound([g, a, b], [g.id]);
    expect([...chosen].sort()).toEqual([a.id, g.id].sort());
    const moved = transformStrokes([g, a, b], chosen, { ...NO_CHANGE, dx: 10, dy: 5 });
    expect(moved[0].object!.origin).toEqual([ox + 10, oy + 5]);
    expect(moved[1].points[0]).toEqual([ox + 10, oy + 5]);
    expect(strokesIn([g], [ox - 1, oy - 1], [ox + 1, oy + 1])).toEqual([]);
  });
  it("keeps the axes where they cross when the range changes", () => {
    const g = grid(), spec = { ...DEFAULT_GRID, xMin: 0, xMax: 10 }, next = respec(g, gridSize(core, spec), spec);
    expect(next.object!.origin).toEqual(g.object!.origin);
    expect(next.id).toBe(g.id);
  });
  it("snaps straight lines to half squares within 2 mm, never off the grid", () => {
    const g = grid(), [ox, oy] = g.object!.origin;
    const near = gridSnap([g], [ox + 5.8 * K, oy - 1 * K]);
    expect(near[0]).toBeCloseTo(ox + 5 * K); expect(near[1]).toBeCloseTo(oy);
    const far: [number, number] = [ox + 7.5 * K, oy + 2.5 * K];
    expect(gridSnap([g], far)).toEqual(far);
    expect(gridSnap([g], [2, 2])).toEqual([2, 2]);
  });
});

describe("keeping grids on the page", () => {
  it("moves a grid that has run off the page back on, with its writing, and leaves the rest", () => {
    const g = grid(), w = g.points[1][0] - g.points[0][0];
    const [moved] = copies([g], page.width, 0), b = pen("b", [[moved.points[0][0] + 5, 300]], moved.id), other = pen("c", [[1, 1]]);
    const kept = keepOnPage([moved, b, other], new Set([moved.id]), page);
    expect(kept[0].points[1][0]).toBeCloseTo(page.width);
    expect(kept[0].points[0][0]).toBeCloseTo(page.width - w);
    expect(kept[1].points[0][0] - kept[0].points[0][0]).toBeCloseTo(5);
    expect(kept[2]).toBe(other);
  });
  it("treats a damaged object as no object, so it can never break the board", () => {
    expect(isObject({ ...grid(), points: [] })).toBe(false);
    expect(isObject({ ...grid(), points: [[0, 0], [1, Number.NaN]] })).toBe(false);
  });
});

describe("clearing, deleting and copying", () => {
  it("clears the writing first, then the grids", () => {
    const g = grid(), a = pen("a", [[1, 1]]), b = pen("b", [[2, 2]], g.id);
    expect(cleared([g, a, b])).toEqual([g]);
    expect(cleared([g])).toEqual([]);
    expect(clearWriting([g, a, b], g.id)).toEqual([g, a]);
    expect(deleteObject([g, a, b], g.id)).toEqual([a]);
  });
  it("copies a grid exactly, its writing belonging to the copy", () => {
    const g = grid(), b = pen("b", [[300, 400]], g.id), [c, d] = copies([g, b], 20, 0);
    expect(c.id).not.toBe(g.id);
    expect(d.on).toBe(c.id);
    expect(d.points[0]).toEqual([320, 400]);
    expect(c.object!.origin[0]).toBeCloseTo(g.object!.origin[0] + 20);
  });
  it("puts the copy beside the grid, else below, else a little across", () => {
    const g = grid(), w = g.points[1][0] - g.points[0][0], h = g.points[1][1] - g.points[0][1];
    expect(besideOffset(g, { width: 2000, height: 842 })[0]).toBeCloseTo(w + 5 * K);
    expect(besideOffset(g, { width: 595, height: 2000 })[1]).toBeCloseTo(h + 5 * K);
    expect(besideOffset(g, page)).toEqual([10 * K, 10 * K]);
  });
});
