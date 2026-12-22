import { describe, expect, it } from "vitest";
import * as core from "./index";
import * as io from "./interchange";
import { examples } from "./examples";

/** Exam diagram features (22 December 2026): each is optional, and diagrams without it save as before. */
const sector = (more: Record<string, unknown> = {}) => io.create({ spec: { shape: { type: "circle", part: "sector", radiusMm: 40, angleDeg: 70, ...more } } });

describe("area exam diagram features", () => {
  it("adds no new keys to any example or preset", () => {
    for (const x of examples)
      for (const w of [false, true]) {
        const text = core.canonical(x.make(w));
        for (const key of ["startDeg", "angleMark", "diameters", "nameStyle"]) expect(text).not.toContain(`"${key}"`);
      }
  });

  it("prints curved edges as true circular arcs, not straight pieces", () => {
    const svg = core.renderSvg(sector());
    const outline = svg.match(/<path d="(M[^"]*Z)[^"]*" fill="none" stroke="black" stroke-width="0.4"/)![1];
    // The centre, the first radius, then one 70° arc, closed back to the centre: no sampled points along the arc.
    expect(outline.match(/A40 40 0 0 0/g)).toHaveLength(1);
    expect(outline.match(/L/g)).toHaveLength(1); // the first radius
    const circle = core.renderSvg(io.create({ spec: { shape: { type: "circle", part: "full", radiusMm: 30 } } }));
    expect(circle.match(/A30 30 0 0 0/g)!.length).toBeGreaterThanOrEqual(4);
    // A semicircle on a side and one cut out bulge opposite ways (SVG y runs down).
    const both = core.renderSvg(io.create({ spec: { shape: { type: "polygon", corners: [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 30 }, { x: 0, y: 30 }], arcs: ["in", "none", "out", "none"] } } }));
    expect(both).toMatch(/A30 30 0 0 0/);
    expect(both).toMatch(/A30 30 0 0 1/);
  });

  it("turns a sector so it is symmetric about the horizontal", () => {
    const e = sector({ startDeg: -35 });
    expect((e.document.shape as core.Circle).startDeg).toBe(-35);
    const g = core.geometry(e.document);
    expect(g.points.a.at.y).toBeCloseTo(-g.points.b.at.y, 6);
    expect(g.points.a.at.x).toBeCloseTo(g.points.b.at.x, 6);
    expect(g.angleArc!.start).toBe(-35);
    expect(core.layout(e).issues).toEqual([]);
    // 0 is never saved.
    expect(core.canonical(sector({ startDeg: 0 }))).not.toContain("startDeg");
  });

  it("leaves out a sector's angle arc on request, and only on a sector", () => {
    const plain = core.renderSvg(sector());
    const bare = core.renderSvg(sector({ angleMark: false }));
    expect(plain).toContain('stroke-width="0.3"');
    expect(bare).not.toContain('stroke-width="0.3"');
    expect(core.canonical(sector({ angleMark: true }))).not.toContain("angleMark");
    expect(() => io.create({ spec: { shape: { type: "circle", part: "quarter", angleMark: false } } })).toThrow(/Only a sector/);
  });

  it("prints point names in italic when asked", () => {
    const e = io.create({ spec: { shape: { type: "circle", part: "sector", radiusMm: 40, angleDeg: 70, startDeg: -35 }, names: [{ point: "o", text: "O" }, { point: "a", text: "A" }, { point: "b", text: "B" }], settings: { nameStyle: "italic" } } });
    const svg = core.renderSvg(e);
    expect(svg.match(/font-style="italic" fill="black">[OAB]</g)).toHaveLength(3);
    const upright = io.create({ spec: { shape: { type: "circle", part: "sector", radiusMm: 40, angleDeg: 70 }, names: [{ point: "o", text: "O" }], settings: { nameStyle: "upright" } } });
    expect(core.canonical(upright)).not.toContain("nameStyle");
    expect(core.renderSvg(upright)).not.toContain('font-style="italic" fill="black">O<');
  });

  it("draws the diameter of a semicircle added on a side", () => {
    const shape = { type: "polygon" as const, corners: [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 30 }, { x: 0, y: 30 }], arcs: ["none", "none", "out", "none"] as core.ArcKind[] };
    const without = core.renderSvg(io.create({ spec: { shape } }));
    const withLine = io.create({ spec: { shape: { ...shape, diameters: [3] } } });
    const svg = core.renderSvg(withLine);
    expect(svg.length).toBeGreaterThan(without.length);
    expect(core.geometry(withLine.document).strokes.some((s) => s.a.x === 60 && s.a.y === 30 && s.b.x === 0 && s.b.y === 30)).toBe(true);
    expect(() => io.create({ spec: { shape: { ...shape, diameters: [1] } } })).toThrow(/straight/);
  });
});
