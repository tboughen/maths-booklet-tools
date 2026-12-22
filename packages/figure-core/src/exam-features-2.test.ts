import { describe, expect, it } from "vitest";
import * as c from "./index";
import * as io from "./interchange";
import { examples } from "./examples";

/** Exam diagram features, batch 2 (22 December 2026): each is optional, and figures without it print as before. */
const free = (id: string, x: number, y: number, name = "") => ({ id, place: c.free(x, y), name });
const tri = { points: [free("a", 0, 0, "A"), free("b", 50, 0, "B"), free("c", 20, 35, "C")], segments: [{ id: "ab", a: "a", b: "b" }, { id: "ac", a: "a", b: "c" }] };

describe("exam diagram features, batch 2", () => {
  it("leaves every example's saved file unchanged (no labelAt on angles)", () => {
    for (const x of examples) for (const w of [false, true]) for (const a of x.make(w).document.angles) expect(a.labelAt).toBeUndefined();
  });

  it("takes up to 80 points and 120 segments (an octagon ring), and fills polygons through 48 points", () => {
    const ring = Array.from({ length: 48 }, (_, i) => free(`p${i}`, 60 * Math.cos((i * Math.PI) / 24), 60 * Math.sin((i * Math.PI) / 24)));
    const e = io.create({ spec: { points: ring, fills: [{ id: "f", points: ring.map((p) => p.id) }], regions: [{ id: "g", boundary: ring.map((p) => p.id) }] } });
    expect(e.document.fills[0].points).toHaveLength(48);
    const eight = io.create({
      spec: { regular: Array.from({ length: 8 }, (_, k) => ({ id: `r${k}`, centre: { x: 50 * Math.cos((k * Math.PI) / 4), y: 50 * Math.sin((k * Math.PI) / 4) }, sides: 8, side: 12 })) },
    });
    expect(eight.document.points).toHaveLength(65); // the blank figure's centre o, and 64 corners
    expect(eight.document.segments).toHaveLength(64);
    expect(() => io.create({ spec: { points: Array.from({ length: 81 }, (_, i) => free(`p${i}`, i, 0)) } })).toThrow();
  });

  it("prints a tick mark across a circle at a point on it, along the radius", () => {
    const e = io.create({
      spec: { points: [{ id: "o", place: c.free(0, 0), name: "O", show: "dot" }, { id: "p", place: c.on("k", 0), name: "P", show: "tick" }], circles: [{ id: "k", centre: "o", r: 20 }] },
    });
    const g = c.layout(e);
    expect(g.ticks).toHaveLength(1);
    // Across the curve: the tick runs along the radius through P (20, 0).
    expect(g.ticks[0].a.y).toBeCloseTo(0, 6);
    expect(Math.abs(g.ticks[0].a.x - g.ticks[0].b.x)).toBeCloseTo(2.6, 6);
    expect(c.warnings(e).join(" ")).not.toMatch(/tick/);
  });

  it("places an angle label at a fixed place: mm from the vertex, on the bisector or at deg", () => {
    const e = io.create({ spec: { ...tri, angles: [{ id: "x", at: "a", from: "b", to: "c", label: { text: "x", state: "symbol" }, degree: false, labelAt: { mm: 3.5 } }] } });
    const l = c.layout(e).angles[0];
    const mid = (l.slot.start + l.slot.sweep / 2) * (Math.PI / 180);
    expect(l.centre.x).toBeCloseTo(3.5 * Math.cos(mid), 6);
    expect(l.centre.y).toBeCloseTo(3.5 * Math.sin(mid), 6);
    const at = io.create({ spec: { ...tri, angles: [{ id: "x", at: "a", from: "b", to: "c", label: { text: "40" }, labelAt: { deg: 90, mm: 12 } }] } });
    expect(c.layout(at).angles[0].centre.x).toBeCloseTo(0, 6);
    expect(c.layout(at).angles[0].centre.y).toBeCloseTo(12, 6);
    // On a line it is kept, with a note for the teacher.
    const onLine = io.create({ spec: { ...tri, angles: [{ id: "x", at: "a", from: "b", to: "c", label: { text: "40" }, labelAt: { deg: 0, mm: 10 } }] } });
    expect(c.warnings(onLine).join(" ")).toMatch(/fixed place/);
  });

  it("clears a fixed angle label place with auto", async () => {
    const e = io.create({ spec: { ...tri, angles: [{ id: "x", at: "a", from: "b", to: "c", label: { text: "40" }, labelAt: { mm: 9 } }] } });
    const back = await io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "set_angle", angle: { id: "x", labelAt: "auto" } }] });
    expect(c.canonical(back)).not.toContain("labelAt");
  });

  it("grows an automatic arc until an inside label fits, and draws the arc there", () => {
    const e = io.create({ spec: { ...tri, angles: [{ id: "x", at: "a", from: "b", to: "c", label: { text: "148" }, inside: true }] } });
    const l = c.layout(e).angles[0];
    expect(l.arc).toBeGreaterThan(c.arcRadius(l.slot.sweep));
    expect(Math.hypot(l.centre.x, l.centre.y)).toBeLessThan(l.arc!);
    expect(c.renderSvg(e)).toContain(`A${l.arc} ${l.arc} 0 0 0`);
    expect(c.warnings(e).join(" ")).not.toMatch(/does not fit/);
  });

  it("moves equal-side ticks clear of parallel arrows on the same side", () => {
    const both = io.create({ spec: { points: [free("a", 0, 0), free("b", 40, 0)], segments: [{ id: "ab", a: "a", b: "b", ticks: 1, arrows: 1 }] } });
    const svg = c.renderSvg(both);
    // The chevron's open end is 0.9 mm before the middle; the tick sits 1.2 mm further back.
    const marks = svg.match(/M([\d.]+) [\d.]+L([\d.]+) [\d.]+L[\d.]+ [\d.]+M([\d.]+) /)!;
    expect(Number(marks[1]) - Number(marks[3])).toBeCloseTo(1.2, 3);
    const alone = c.renderSvg(io.create({ spec: { points: [free("a", 0, 0), free("b", 40, 0)], segments: [{ id: "ab", a: "a", b: "b", ticks: 1 }] } }));
    expect(alone).toContain(`M${Number(marks[2]) - 0.9} `);
  });
});
