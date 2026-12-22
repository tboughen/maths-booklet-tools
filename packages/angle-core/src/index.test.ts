import { describe, expect, it } from "vitest";
import * as c from "./index";
import * as io from "./interchange";
import { examples } from "./examples";

const ex = (id: string, worked = false) => examples.find((x) => x.id === id)!.make(worked);
const texts = (svg: string) => [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));

describe("angle diagrams", () => {
  it("makes the angles of each figure, in a fixed order", () => {
    const ids = (figure: c.Figure) => c.slotsOf(c.blank(figure).document).map((s) => [s.id, Math.round(s.sweep)]);
    expect(ids({ type: "straight-line", rays: [115, 48] })).toEqual([["s1", 48], ["s2", 67], ["s3", 65]]);
    expect(ids({ type: "point", rays: [10, 105, 200, 285] })).toEqual([["s1", 95], ["s2", 95], ["s3", 85], ["s4", 85]]);
    expect(ids({ type: "crossing", lines: [20, 75] })).toEqual([["s1", 55], ["s2", 125], ["s3", 55], ["s4", 125]]);
    const parallel = ids({ type: "parallel", count: 2, gapMm: 24, crossDeg: 60, arrows: 1 });
    expect(parallel).toEqual([["p1-ur", 60], ["p1-ul", 120], ["p1-ll", 60], ["p1-lr", 120], ["p2-ur", 60], ["p2-ul", 120], ["p2-ll", 60], ["p2-lr", 120]]);
    const hexagon = ids({ type: "polygon", sides: 6, corners: null, exterior: [2], diagonals: false, ticks: [1, 1, 1, 1, 1, 1] });
    expect(hexagon.filter(([id]) => String(id).startsWith("i")).every(([, s]) => s === 120)).toBe(true);
    expect(hexagon).toContainEqual(["e2", 60]);
  });

  it("prints sizes with degree signs, letters as typed and stacked algebra in brackets", () => {
    expect(c.degrees("62")).toBe("62°");
    expect(c.degrees("3x")).toBe("3x°");
    expect(c.degrees("2x + 10")).toBe("(2x + 10)°");
    expect(c.degrees("x - 5")).toBe("(x - 5)°");
    expect(c.degrees("45°")).toBe("45°");
    const svg = c.renderSvg(ex("algebra-line"));
    expect(texts(svg)).toContain("(3x + 5)°");
    expect(svg).toMatch(/<tspan font-style="italic">x<\/tspan>/);
  });

  it("keeps blank, answer-line, hidden and zero distinct, and shows saved answers only on the answers copy", () => {
    const e = c.blank({ type: "point", rays: [0, 90, 180, 270] });
    e.document.angles = [
      c.angle("s1", c.label("0", "value")),
      c.angle("s2", c.label("", "blank", "90")),
      c.angle("s3", c.label("", "answer-line")),
      c.angle("s4", c.label("", "hidden", "90")),
    ];
    const v = c.validate(e);
    const pupil = texts(c.renderSvg(v, "pupil")),
      answer = texts(c.renderSvg(v, "answer"));
    expect(pupil).toContain("0°");
    expect(pupil.filter((t) => t === "90°")).toHaveLength(0);
    expect(pupil).toContain("______°");
    expect(answer.filter((t) => t === "90°")).toHaveLength(2);
    expect(c.renderSvg(v, "pupil")).not.toContain(c.ANSWER_COLOUR);
    expect(c.renderSvg(v, "answer")).toContain(c.ANSWER_COLOUR);
  });

  it("gives both copies one size", () => {
    for (const x of examples) {
      const e = x.make(true);
      const size = (svg: string) => svg.match(/width="([\d.]+)mm" height="([\d.]+)mm"/)!.slice(1);
      expect(size(c.renderSvg(e, "pupil"))).toEqual(size(c.renderSvg(e, "answer")));
    }
  });

  it("draws every example without overlaps or print problems, at 11 pt or more", () => {
    for (const x of examples)
      for (const worked of [false, true]) {
        const e = x.make(worked);
        expect(c.layout(e).issues, x.id).toEqual([]);
        expect(c.warnings(e), x.id).toEqual([]);
        // Labels print at 11 pt; "Diagram NOT accurately drawn" at the 10 pt house minimum, as small as papers print it.
        const svg = c.renderSvg(e);
        const sizes = [...svg.matchAll(/<text\b[^>]*font-size="([\d.]+)"[^>]*>([^<]*)/g)].map((m) => ({ pt: (Number(m[1]) * 72) / 25.4, caption: m[2].startsWith("Diagram NOT") }));
        expect(Math.min(...sizes.filter((s) => !s.caption).map((s) => s.pt))).toBeGreaterThanOrEqual(10.99);
        expect(Math.min(...sizes.map((s) => s.pt))).toBeGreaterThanOrEqual(9.99);
      }
  });

  it("never prints a saved answer or its colour on a pupil copy, nor in the alt text", () => {
    for (const x of examples) {
      const e = x.make(true),
        svg = c.renderSvg(e, "pupil");
      expect(svg).not.toContain(c.ANSWER_COLOUR);
      // The same printed text as the file with no answers saved (positions may differ: one layout fits both copies).
      expect(texts(svg), x.id).toEqual(texts(c.renderSvg(x.make(false), "pupil")));
      expect(svg.match(/aria-label="[^"]*"/)![0]).toBe(c.renderSvg(x.make(false)).match(/aria-label="[^"]*"/)![0]);
    }
  });

  it("raises teacher notes for sizes that cannot all be right, and stays quiet otherwise", () => {
    const line = c.blank({ type: "straight-line", rays: [60] });
    line.document.angles = [c.angle("s1", c.label("60")), c.angle("s2", c.label("100"))];
    expect(c.sizeNotes(c.validate(line).document)).toEqual(["The angles on the straight line add to 160°, not 180°."]);
    const cross = c.blank({ type: "crossing", lines: [20, 75] });
    cross.document.angles = [c.angle("s1", c.label("55")), c.angle("s3", c.label("60"))];
    expect(c.sizeNotes(c.validate(cross).document).join(" ")).toContain("should be equal");
    const parallel = c.blank({ type: "parallel", count: 2, gapMm: 24, crossDeg: 60, arrows: 1 });
    parallel.document.angles = [c.angle("p1-ur", c.label("60")), c.angle("p2-ur", c.label("65"))];
    expect(c.sizeNotes(c.validate(parallel).document).join(" ")).toContain("Corresponding angles");
    // Algebra and letters are never checked: nothing is calculated.
    expect(c.sizeNotes(ex("algebra-line").document)).toEqual([]);
    expect(c.sizeNotes(ex("polygon-sum", true).document)).toEqual([]);
  });

  it("refuses unknown angles and points, crowded rays and concave polygons with a reason", () => {
    const e = c.blank({ type: "straight-line", rays: [60] });
    e.document.angles = [c.angle("s9")];
    expect(() => c.validate(e)).toThrow(/no angle s9/);
    const named = c.blank();
    named.document.names = [{ id: "v1", text: "A" }];
    expect(() => c.validate(named)).toThrow(/no point v1/);
    expect(() => c.validate(c.blank({ type: "point", rays: [10, 12, 200] }))).toThrow(/5 degrees apart/);
    const concave: c.Figure = { type: "polygon", sides: 4, corners: [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 5, y: 5 }, { x: 0, y: 20 }], exterior: [], diagonals: false, ticks: [0, 0, 0, 0] };
    expect(() => c.validate(c.blank(concave))).toThrow(/convex/);
    const given = c.blank();
    given.document.angles = [c.angle("s1", c.label("", "value"))];
    expect(() => c.validate(given)).toThrow(/no text/);
  });

  it("round-trips files and links", () => {
    for (const x of examples) {
      const e = x.make(true);
      expect(c.canonical(c.parseFile(c.canonical(e)))).toBe(c.canonical(e));
      expect(c.canonical(c.decodeLinkHash(c.linkHash(e)))).toBe(c.canonical(e));
    }
    expect(c.editorLink(ex("parallel"), "https://mathsdock.co.uk/tools/graph")).toMatch(/^https:\/\/mathsdock\.co\.uk\/tools\/angles#angles=/);
  });

  it("keeps text size and bold lines as overrides that are not saved at their defaults", () => {
    const e = c.blank();
    e.document.fontPt = 11;
    (e.document as { lines?: string }).lines = "normal";
    const v = c.validate(e);
    expect("fontPt" in v.document && v.document.fontPt !== undefined).toBe(false);
    expect(v.document.lines).toBeUndefined();
    const bold = c.blank();
    bold.document.lines = "bold";
    expect(c.renderSvg(c.validate(bold))).toContain('stroke-width="0.6"');
  });
});

describe("angle diagram connector adapter", () => {
  it("creates from a spec with sensible label states", () => {
    const e = io.create({ spec: { figure: { type: "polygon", sides: 5, exterior: [3] }, angles: [{ id: "e3", text: "e" }, { id: "i1", text: "108" }, { id: "i2" }] } });
    expect(e.document.figure).toMatchObject({ type: "polygon", sides: 5, corners: null, exterior: [3], ticks: [1, 1, 1, 1, 1] });
    expect(e.document.angles.map((a) => a.label.state)).toEqual(["symbol", "value", "blank"]);
  });

  it("revises against the exact hash and keeps what it was not asked to change", async () => {
    const e = ex("parallel");
    const baseHash = await c.hash(e);
    const r = await io.revise({ envelope: e, baseHash, operations: [{ op: "set_angle", angle: { id: "p1-ur", shade: true } }, { op: "set_settings", settings: { fontPt: 12 } }] });
    expect(r.document.angles[0]).toMatchObject({ id: "p1-ur", shade: true, label: { state: "value", text: "58" } });
    expect(r.document.fontPt).toBe(12);
    await expect(io.revise({ envelope: e, baseHash: "0".repeat(64), operations: [] })).rejects.toThrow(/stale_hash/);
  });

  it("makes a worked example only when asked", () => {
    const pupil = io.create({ spec: { example: "parallel" } }),
      worked = io.create({ spec: { example: "parallel", worked: true } });
    expect(pupil.document.angles.every((a) => !a.label.answer)).toBe(true);
    expect(worked.document.angles.some((a) => a.label.answer)).toBe(true);
  });
});

describe("angle diagram review fixes", () => {
  it("keeps labels and point names with their rays when rays are added or removed", () => {
    const before = c.blank({ type: "straight-line", rays: [40, 120] });
    before.document.angles = [c.angle("s1", c.label("40")), c.angle("s2", c.label("x", "symbol")), c.angle("s3", c.label("60"))];
    before.document.names = [{ id: "r2", text: "C" }];
    const after = structuredClone(before);
    after.document.figure = { type: "straight-line", rays: [40, 90, 120] };
    const r = c.remapRays(before.document, after.document);
    expect(r.angles.map((a) => [a.id, a.label.text])).toEqual([["s1", "40"], ["s2", "x"], ["s4", "60"]]);
    expect(r.names).toEqual([{ id: "r3", text: "C" }]);
  });

  it("runs parallel lines past every crossing, however steep the transversal", () => {
    const e = c.blank({ type: "parallel", count: 3, gapMm: 24, crossDeg: 20, arrows: 1 });
    const g = c.geometry(c.validate(e).document);
    const line = g.segments[0];
    for (const k of [1, 2, 3]) expect(Math.abs(g.points[`x${k}`].at.x)).toBeLessThan(Math.max(line.a.x, line.b.x));
  });

  it("refuses a saved answer on a given size, and names corners out of range", () => {
    const e = c.blank();
    e.document.angles = [c.angle("s1", c.label("62", "value", "62"))];
    expect(() => c.validate(e)).toThrow(/cannot hold a saved answer/);
    const far: c.Figure = { type: "polygon", sides: 3, corners: [{ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 0, y: 20 }], exterior: [], diagonals: false, ticks: [0, 0, 0] };
    expect(() => c.validate(c.blank(far))).toThrow(/200 mm/);
  });

  it("keeps labels by position when the connector moves a ray, and follows rays when one is added", async () => {
    const e = c.validate(io.create({ spec: { figure: { type: "straight-line", rays: [60] }, angles: [{ id: "s1", text: "62" }, { id: "s2", text: "x" }], names: [{ point: "r1", text: "B" }] } }));
    const moved = await io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "set_figure", figure: { type: "straight-line", rays: [70] } }] });
    expect(moved.document.angles.map((a) => [a.id, a.label.text])).toEqual([["s1", "62"], ["s2", "x"]]);
    expect(moved.document.names).toEqual([{ id: "r1", text: "B" }]);
    const cross = c.validate(io.create({ spec: { figure: { type: "crossing", lines: [15, 70] }, angles: [{ id: "s1", text: "55" }, { id: "s2", text: "y" }] } }));
    const turned = await io.revise({ envelope: cross, baseHash: await c.hash(cross), operations: [{ op: "set_figure", figure: { type: "crossing", lines: [20, 70] } }] });
    expect(turned.document.angles.map((a) => a.id)).toEqual(["s1", "s2"]);
    const added = await io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "set_figure", figure: { type: "straight-line", rays: [30, 60] } }] });
    expect(added.document.angles.map((a) => [a.id, a.label.text])).toEqual([["s1", "62"], ["s3", "x"]]);
  });

  it("treats connector text with a saved answer as an expression to find", () => {
    const e = io.create({ spec: { figure: { type: "straight-line", rays: [60] }, angles: [{ id: "s2", text: "2x + 10", answer: "x = 54" }, { id: "s1", text: "62" }] } });
    expect(e.document.angles.map((a) => a.label.state)).toEqual(["symbol", "value"]);
  });
});

describe("angle diagram extras", () => {
  const parallel = (extra: Partial<c.ParallelFigure> = {}): c.Figure => ({ type: "parallel", count: 2, gapMm: 24, crossDeg: 60, arrows: 1, ...extra });

  it("names Z, F and C pairs and refuses other pairs", () => {
    expect(c.letterOf("p1-lr", "p2-ul")?.letter).toBe("Z");
    expect(c.letterOf("p2-ur", "p1-ll")?.letter).toBe("Z");
    expect(c.letterOf("p1-ur", "p2-ur")?.letter).toBe("F");
    expect(c.letterOf("p1-lr", "p2-ur")?.letter).toBe("C");
    expect(c.letterOf("p1-ur", "p2-ll")).toBeNull();
    expect(c.letterOf("p1-ur", "p1-ll")).toBeNull();
    expect(c.letterOf("p1-lr", "q2-ul")).toBeNull();
    const e = c.blank(parallel());
    e.document.letters = [{ a: "p1-lr", b: "p2-ul" }];
    const svg = c.renderSvg(c.validate(e));
    expect(svg).toContain('stroke="#bdbdbd"');
    expect(svg).toContain("a Z shape shows alternate angles");
    e.document.letters = [{ a: "p1-ur", b: "p2-ll" }];
    expect(() => c.validate(e)).toThrow(/not an alternate, corresponding or co-interior pair/);
    const line = c.blank();
    line.document.letters = [{ a: "s1", b: "s2" }];
    expect(() => c.validate(line)).toThrow(/parallel lines/);
    // An empty list is not saved.
    const none = c.blank(parallel());
    none.document.letters = [];
    expect(c.validate(none).document.letters).toBeUndefined();
  });

  it("draws the letter's arms along the lines and joins them along the transversal", () => {
    const e = c.blank(parallel());
    e.document.letters = [{ a: "p1-ur", b: "p2-ur" }];
    const g = c.geometry(c.validate(e).document);
    expect(g.highlights).toHaveLength(3);
    const [armA, armB, cross] = g.highlights;
    expect(armA[1].x).toBeGreaterThan(armA[0].x);
    expect(armB[1].x).toBeGreaterThan(armB[0].x);
    // F: the transversal piece runs on above the top crossing.
    expect(Math.max(cross[0].y, cross[1].y)).toBeGreaterThan(g.points.x1.at.y);
    expect(Math.min(cross[0].y, cross[1].y)).toBeCloseTo(g.points.x2.at.y);
  });

  it("adds a second transversal, its meeting point and the triangles it makes", () => {
    const e = c.blank(parallel({ crossDeg: 60, second: { crossDeg: 120, offsetMm: 20 } }));
    const d = c.validate(e).document;
    const ids = c.slotsOf(d).map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["q1-ur", "q2-ll", "m1", "m2", "m3", "m4"]));
    expect(c.pointIdsOf(d)).toEqual(expect.arrayContaining(["y1", "y2", "ua", "ub", "m"]));
    const tris = c.triangles(d);
    expect(tris.length).toBeGreaterThanOrEqual(1);
    for (const t of tris) {
      const sweep = (id: string) => c.slotsOf(d).find((s) => s.id === id)!.sweep;
      expect(t.ids.reduce((s, id) => s + sweep(id), 0)).toBeCloseTo(180);
    }
    // A triangle whose given angles do not add to 180 raises a note.
    const t = tris[0];
    e.document.angles = t.ids.map((id) => c.angle(id, c.label("70")));
    expect(c.sizeNotes(c.validate(e).document).join(" ")).toContain(`triangle between line ${t.line}`);
    expect(c.layout(c.validate(e)).issues).toEqual([]);
  });

  it("leaves transversals that do not meet in the drawing apart, and refuses crossings that crowd", () => {
    const apart = c.validate(c.blank(parallel({ second: { crossDeg: 60, offsetMm: 30 } }))).document;
    expect(c.slotsOf(apart).some((s) => s.id === "m1")).toBe(false);
    expect(() => c.validate(c.blank(parallel({ second: { crossDeg: 62, offsetMm: 2 } })))).toThrow(/too close together/);
    expect(() => c.validate(c.blank(parallel({ second: { crossDeg: 120, offsetMm: 0.5 } })))).toThrow(/too close/);
  });

  it("draws regular polygons meeting at a corner with a gap angle", () => {
    const e = c.blank({ type: "polygons", sides: [5, 6], ticks: 1 });
    const d = c.validate(e).document;
    const slots = c.slotsOf(d);
    const sweep = (id: string) => Math.round(slots.find((s) => s.id === id)!.sweep);
    expect([sweep("a1"), sweep("a2"), sweep("g")]).toEqual([108, 120, 132]);
    expect(slots.filter((s) => s.id.startsWith("p2-i"))).toHaveLength(5);
    // The shared side is drawn once: 4 + 5 sides.
    expect(c.geometry(d).segments).toHaveLength(10);
    const fit = c.validate(c.blank({ type: "polygons", sides: [6, 6, 6], ticks: 0 })).document;
    expect(c.slotsOf(fit).some((s) => s.id === "g")).toBe(false);
    expect(c.geometry(fit).segments).toHaveLength(15);
    expect(() => c.validate(c.blank({ type: "polygons", sides: [10, 10, 4], ticks: 0 }))).toThrow(/overlap/);
    e.document.angles = [c.angle("a1", c.label("108")), c.angle("a2", c.label("120")), c.angle("g", c.label("130"))];
    expect(c.sizeNotes(c.validate(e).document)).toEqual(["The angles at the shared corner add to 358°, not 360°."]);
    expect(c.altText(e)).toContain("2 regular polygons (5, 6 sides) meeting at a corner");
    expect(c.layout(c.validate(c.starter("polygons"))).issues).toEqual([]);
  });

  it("drops Z, F and C shapes the figure no longer has", () => {
    const e = c.blank(parallel({ count: 3 }));
    e.document.letters = [{ a: "p2-lr", b: "p3-ul" }];
    const n = structuredClone(c.validate(e));
    n.document.figure = parallel({ count: 2 });
    expect(c.prune(n).document.letters).toBeUndefined();
  });
});

describe("dragging", () => {
  it("moves a ray in 5 degree steps (1 with fine), never past its neighbours", () => {
    const e = c.blank({ type: "straight-line", rays: [40, 120] });
    const to = (deg: number, fine = false) => c.dragTo(e, "r1", { x: Math.cos((deg * Math.PI) / 180) * 30, y: Math.sin((deg * Math.PI) / 180) * 30 }, fine);
    expect((to(62)!.document.figure as { rays: number[] }).rays).toEqual([60, 120]);
    expect((to(62, true)!.document.figure as { rays: number[] }).rays).toEqual([62, 120]);
    expect((to(150)!.document.figure as { rays: number[] }).rays).toEqual([115, 120]);
    const round = c.blank({ type: "point", rays: [10, 120, 250] });
    expect((c.dragTo(round, "r1", { x: 30, y: -2 })!.document.figure as { rays: number[] }).rays).toEqual([0, 120, 250]);
  });

  it("turns the transversals, slides the second one and drags polygon corners", () => {
    const e = c.blank({ type: "parallel", count: 2, gapMm: 24, crossDeg: 60, arrows: 1, second: { crossDeg: 120, offsetMm: 30 } });
    const turned = c.dragTo(e, "tb", { x: 10, y: 20 })!.document.figure as c.ParallelFigure;
    expect(turned.crossDeg).toBe(65);
    expect((c.dragTo(e, "y1", { x: 40, y: 12 })!.document.figure as c.ParallelFigure).second!.offsetMm).toBe(Math.round(40 - 12 / Math.tan(Math.PI / 3)));
    const poly = c.starter("polygon");
    const moved = c.dragTo(poly, "v2", { x: 30, y: -25 })!;
    const f = moved.document.figure as Extract<c.Figure, { type: "polygon" }>;
    expect(f.corners![1]).toEqual({ x: 30, y: -25 });
    expect(f.ticks.every((t) => t === 0)).toBe(true);
    // A corner dragged inside the polygon would make it concave: refused.
    expect(c.dragTo(poly, "v2", { x: 0, y: 0 })).toBeNull();
    expect(c.dragHandles(moved.document).map((h) => h.id)).toEqual(["v1", "v2", "v3", "v4", "v5", "v6"]);
  });
});

describe("dragging review fixes", () => {
  it("drags a crossing line smoothly more than 90 degrees from where it began", () => {
    const e = c.blank({ type: "crossing", lines: [20, 75] });
    const r = c.dragHandles(c.validate(e).document).find((h) => h.name === "line 2")!.id;
    const at = (deg: number) => ({ x: Math.cos((deg * Math.PI) / 180) * 30, y: Math.sin((deg * Math.PI) / 180) * 30 });
    expect((c.dragTo(e, r, at(170))!.document.figure as { lines: number[] }).lines).toEqual([20, 170]);
  });

  it("stops a transversal at the limit it is nearer instead of jumping across", () => {
    const e = c.blank({ type: "parallel", count: 2, gapMm: 24, crossDeg: 25, arrows: 1 });
    expect((c.dragTo(e, "tb", { x: 30, y: -3 })!.document.figure as c.ParallelFigure).crossDeg).toBe(20);
  });

  it("keeps labels clear of a Z, F or C shape", () => {
    const e = c.blank({ type: "parallel", count: 2, gapMm: 12, crossDeg: 30, arrows: 1 });
    e.document.angles = [c.angle("p2-ur", c.label("30")), c.angle("p1-ur", c.label("x", "symbol"))];
    e.document.letters = [{ a: "p1-ur", b: "p2-ur" }];
    const g = c.layout(c.validate(e));
    for (const l of g.labels) for (const [a, b] of g.geometry.highlights) {
      // Distance from the label box centre line to the stroke is at least half its width.
      const box = l.box;
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const p = { x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps };
        const inside = p.x > box.x - 0.9 && p.x < box.x + box.w + 0.9 && p.y > box.y - 0.9 && p.y < box.y + box.h + 0.9;
        expect(inside).toBe(false);
      }
    }
  });
});

describe("line lengths for measuring (rule N43)", () => {
  const accurate = (sizeMm: number) => {
    const e = c.blank({ type: "straight-line", rays: [62] });
    e.document.sizeMm = sizeMm;
    e.document.notToScale = false;
    e.document.angles = [c.angle("s1", c.label("x", "symbol"))];
    return e;
  };
  it("measures the arms of the unknown angles in an accurately drawn figure", () => {
    expect(c.measureArms(accurate(120).document)).toEqual([{ id: "s1", name: "angle 1", arms: [60, 60] }]);
    expect(c.measureArms(accurate(70).document)[0].arms.map(Math.round)).toEqual([35, 35]);
  });
  it("notes arms too short to measure, but never on a diagram not accurately drawn", () => {
    expect(c.warnings(accurate(120))).not.toContainEqual(expect.stringMatching(/protractor/));
    expect(c.warnings(accurate(70))).toContainEqual(expect.stringMatching(/^Angle x has arms of 35 mm and 35 mm: too short/));
    const sketch = accurate(70);
    sketch.document.notToScale = true;
    expect(c.measureArms(sketch.document)).toEqual([]);
  });
  it("skips given sizes, right angles and figures with no unknown angle", () => {
    const given = accurate(70);
    given.document.angles = [c.angle("s1", c.label("62", "value"))];
    expect(c.measureArms(given.document)).toEqual([]);
    const bare = accurate(70);
    bare.document.angles = [];
    expect(c.measureArms(bare.document)).toEqual([]);
    const square = accurate(70);
    square.document.figure = { type: "straight-line", rays: [90] };
    square.document.angles = [c.angle("s1", c.label(), "right")];
    expect(c.measureArms(square.document)).toEqual([]);
  });
});

describe("neighbouring arcs stay apart (audit GEO-06)", () => {
  it("two marked angles on a straight line get different arc radii", () => {
    for (const ex of examples) {
      const e = ex.make(true);
      const g = c.layout(e);
      const arcs = g.labels.filter((l) => l.arc !== undefined);
      for (const a of arcs)
        for (const b of arcs) {
          if (a === b || Math.hypot(a.slot.vertex.x - b.slot.vertex.x, a.slot.vertex.y - b.slot.vertex.y) > 0.01) continue;
          const turn = (x: number) => ((x % 360) + 360) % 360;
          const meet = Math.min(turn(a.slot.start + a.slot.sweep - b.slot.start), 360 - turn(a.slot.start + a.slot.sweep - b.slot.start)) < 0.5;
          const marked = (id: string) => !["none", "right"].includes(e.document.angles.find((x) => x.id === id)!.mark);
          if (meet && marked(a.id) && marked(b.id)) expect(Math.abs(a.arc! - b.arc!), `${ex.title}: ${a.id} and ${b.id}`).toBeGreaterThan(1.5);
        }
    }
  });
});
