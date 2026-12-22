import { describe, expect, it } from "vitest";
import * as c from "./index";
import * as io from "./interchange";
import { examples } from "./examples";

/** Exam diagram features added 22 December 2026: each is optional, and figures without it print as before. */
const free = (id: string, x: number, y: number, name = "") => ({ id, place: c.free(x, y), name });
const rect = (w = 60, h = 30) => ({
  points: [free("a", 0, 0, "A"), free("b", w, 0, "B"), free("c", w, h, "C"), free("d", 0, h, "D")],
  segments: ["ab", "bc", "cd", "da"].map((k) => ({ id: k, a: k[0], b: k[1] })),
});
const heads = (svg: string) => [...svg.matchAll(/<path class="arrowhead"/g)].length;
const texts = (svg: string) => [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));

describe("exam diagram features", () => {
  it("leaves every example's saved file and print unchanged (no new keys)", () => {
    for (const x of examples)
      for (const w of [false, true]) {
        const text = c.canonical(x.make(w));
        for (const key of ["dimensions", "arcs", "regions", "curves", "heads", "weight", "tickAt", "radius", "inside", "degree", "holes"]) expect(text).not.toContain(`"${key}"`);
      }
  });

  it("draws dimension lines with filled arrowheads, extension lines when offset, and a length label", () => {
    const e = io.create({ spec: { ...rect(), dimensions: [{ id: "w", a: "a", b: "b", offset: -8, label: { text: "12 cm" } }, { id: "h", a: "b", b: "c", heads: "b", label: { text: "5 cm" } }] } });
    expect(e.document.dimensions![0].heads).toBeUndefined();
    expect(e.document.dimensions![0].label.state).toBe("value");
    const svg = c.renderSvg(e);
    expect(heads(svg)).toBe(3);
    expect(texts(svg)).toEqual(expect.arrayContaining(["12 cm", "5 cm"]));
    const g = c.layout(e);
    const w = g.geometry.dimensions.find((x) => x.id === "w")!;
    expect(w.a.y).toBeCloseTo(-8, 6);
    expect(w.extensions).toHaveLength(2);
    // The extension line leaves a 1 mm gap at the figure and runs 1.5 mm past the dimension line.
    expect(w.extensions[0][0].y).toBeCloseTo(-1, 6);
    expect(w.extensions[0][1].y).toBeCloseTo(-9.5, 6);
    expect(g.geometry.dimensions.find((x) => x.id === "h")!.extensions).toHaveLength(0);
    // The label goes below the offset line, away from the figure.
    expect(g.dimensions.find((x) => x.id === "w")!.centre.y).toBeLessThan(-8);
    expect(c.altText(e)).toContain("AB 12 cm");
  });

  it("puts an inline dimension label in a gap in the middle of the line", () => {
    const e = io.create({ spec: { ...rect(), dimensions: [{ id: "t", a: "d", b: "c", offset: 8, inline: true, label: { text: "x cm" } }] } });
    const g = c.layout(e);
    const t = g.dimensions[0];
    expect(t.centre.x).toBeCloseTo(30, 6);
    expect(t.centre.y).toBeCloseTo(38, 6);
    const line = c.renderSvg(e).match(/<path class="dimension" d="([^"]+)"/)![1];
    expect(line.match(/M/g)).toHaveLength(2);
  });

  it("keeps a dimension's hidden answer off the pupil copy", () => {
    const e = io.create({ spec: { ...rect(), dimensions: [{ id: "w", a: "a", b: "b", label: { state: "hidden", answer: "12 cm" } }] } });
    expect(c.hasHidden(e)).toBe(true);
    expect(texts(c.renderSvg(e))).not.toContain("12 cm");
    expect(texts(c.renderSvg(e, "answer"))).toContain("12 cm");
  });

  it("puts arrowheads on the ends of ordinary lines, and draws the line short of the tip", () => {
    const e = io.create({ spec: { points: [free("a", 0, 0), free("b", 40, 0)], segments: [{ id: "ab", a: "a", b: "b", heads: "b" }] } });
    expect(e.document.segments[0].heads).toBe("b");
    const svg = c.renderSvg(e);
    expect(heads(svg)).toBe(1);
    const none = io.create({ spec: { points: [free("a", 0, 0), free("b", 40, 0)], segments: [{ id: "ab", a: "a", b: "b", heads: "none" }] } });
    expect("heads" in none.document.segments[0] && none.document.segments[0].heads !== undefined).toBe(false);
    expect(heads(c.renderSvg(none))).toBe(0);
  });

  it("draws arcs and shades a segment between a chord and its arc, 25% grey with no outline", () => {
    const e = io.create({
      spec: {
        points: [free("o", 0, 0, "O"), free("a", -30, 0), free("b", 30, 0), free("p", 21.213, 21.213), free("q", -21.213, 21.213)],
        segments: [{ id: "ab", a: "a", b: "b" }],
        arcs: [{ id: "s", centre: "o", from: "b", to: "a" }],
        regions: [{ id: "g", boundary: ["p", { arc: "o" }, "q"] }],
      },
    });
    const g = c.geometry(e.document);
    expect(g.arcs[0].r).toBeCloseTo(30, 6);
    expect(g.arcs[0].sweep).toBeCloseTo(180, 6);
    const svg = c.renderSvg(e);
    const region = svg.match(/<path class="region" d="([^"]+)" fill="([^"]+)"[^>]*stroke="none"/)!;
    expect(region[2]).toBe(c.REGION_GREY);
    expect(region[1]).toMatch(/A30 30 0 0 0 /);
    // The semicircle reaches the top of the figure.
    expect(c.layout(e).height).toBeGreaterThan(30);
  });

  it("refuses regions with an arc between points at different distances from its centre, or no boundary", () => {
    const base = { points: [free("o", 0, 0), free("a", 10, 0), free("b", 0, 20)] };
    expect(() => io.create({ spec: { ...base, regions: [{ id: "g", boundary: ["a", { arc: "o" }, "b"] }] } })).toThrow(/not the same distance/);
    expect(() => io.create({ spec: { ...base, regions: [{ id: "g" }] } })).toThrow(/either a boundary/);
    expect(() => io.create({ spec: { ...base, regions: [{ id: "g", boundary: [{ arc: "o" }, "a", "b"] }] } })).toThrow(/start with a point/);
    expect(() => io.create({ spec: { ...base, regions: [{ id: "g", boundary: ["a", "b"] }] } })).toThrow(/at least 3 points/);
  });

  it("shades sectors and whole circles, and cuts circular holes out of fills and regions", () => {
    const e = io.create({
      spec: {
        ...rect(),
        points: [...rect().points, free("o", 30, 15), free("e", 120, 15)],
        circles: [{ id: "h", centre: "o", r: 8 }, { id: "big", centre: "e", r: 20 }, { id: "sm", centre: "e", r: 9 }],
        fills: [{ id: "f", points: ["a", "b", "c", "d"], holes: ["h"] }],
        regions: [{ id: "r", circle: "big", holes: ["sm"] }],
      },
    });
    const svg = c.renderSvg(e);
    expect(svg).toMatch(/fill="#c8c8c8" fill-rule="evenodd"/);
    expect(svg.match(/<path class="region" d="([^"]+)"/)![1].match(/M/g)).toHaveLength(2);
    expect(c.dependents(e.document, "circle", "h").fills).toEqual(["f"]);
    expect(c.dependents(e.document, "circle", "sm").regions).toEqual(["r"]);
    expect(() => io.create({ spec: { ...rect(), fills: [{ id: "f", points: ["a", "b", "c"], holes: ["zz"] }] } })).toThrow(/circle zz/);
  });

  it("makes regular polygons as ordinary points and sides, bottom side level", () => {
    const k = c.regularCorners({ x: 0, y: 0 }, 6, { side: 20 });
    expect(k).toHaveLength(6);
    expect(k[0].y).toBeCloseTo(k[1].y, 3);
    expect(k[1].x - k[0].x).toBeCloseTo(20, 3);
    const e = io.create({ spec: { points: [free("z", 0, 0)], regular: [{ id: "h", centre: { x: 0, y: 0 }, sides: 6, side: 20, names: ["A", "B"] }] } });
    expect(e.document.points.map((p) => p.id)).toEqual(["z", "h1", "h2", "h3", "h4", "h5", "h6"]);
    expect(e.document.points[1].name).toBe("A");
    expect(e.document.segments.map((s) => `${s.a}${s.b}`)).toEqual(["h1h2", "h2h3", "h3h4", "h4h5", "h5h6", "h6h1"]);
    expect(() => io.create({ spec: { regular: [{ id: "h", centre: { x: 0, y: 0 }, sides: 5 }] } })).toThrow(/r .* or side/);
  });

  it("draws smooth curves through points, open or closed", () => {
    const pts = [free("a", 0, 0), free("b", 20, 15), free("c", 45, 5), free("d", 60, 25)];
    const e = io.create({ spec: { points: pts, curves: [{ id: "k", points: ["a", "b", "c", "d"] }, { id: "m", points: ["a", "b", "c"], closed: true, style: "dashed" }] } });
    const g = c.geometry(e.document);
    expect(g.curves[0].beziers).toHaveLength(3);
    expect(g.curves[1].beziers).toHaveLength(3);
    expect(g.curves[0].beziers[2].end).toEqual({ x: 60, y: 25 });
    const svg = c.renderSvg(e);
    expect(svg).toMatch(/d="M[^"]*C[^"]*Z" fill="none"[^>]*stroke-dasharray/);
    expect(() => io.create({ spec: { points: pts, curves: [{ id: "k", points: ["a", "a"] }] } })).toThrow(/same place/);
  });

  it("prints one edge bold, dashed or not, and places ticks along a side", () => {
    const e = io.create({
      spec: {
        points: [free("a", 0, 0), free("b", 50, 0), free("c", 20, 35)],
        segments: [{ id: "ab", a: "a", b: "b", weight: "bold" }, { id: "bc", a: "b", b: "c", style: "dashed", weight: "bold" }, { id: "ca", a: "c", b: "a", ticks: 1, tickAt: 0.25 }],
      },
    });
    const svg = c.renderSvg(e);
    expect(svg.match(/stroke-width="0.52"/g)).toHaveLength(2);
    expect(svg).toMatch(/stroke-width="0.52" stroke-linecap="round" stroke-dasharray/);
    const piece = c.geometry(e.document).pieces.find((p) => p.id === "ca")!;
    expect(piece.tick!.x).toBeCloseTo(15, 6);
    expect(piece.tick!.y).toBeCloseTo(26.25, 6);
    const normal = io.create({ spec: { points: [free("a", 0, 0), free("b", 50, 0)], segments: [{ id: "ab", a: "a", b: "b", weight: "normal", tickAt: 0.5 }] } });
    expect(c.canonical(normal)).not.toMatch(/weight|tickAt/);
  });

  it("draws a larger angle arc with the label inside it, and labels without a degree sign", () => {
    const spec = { points: [free("a", 0, 0), free("b", 50, 0), free("c", 20, 35)], segments: [{ id: "ab", a: "a", b: "b" }, { id: "ac", a: "a", b: "c" }] };
    const e = io.create({ spec: { ...spec, angles: [{ id: "x", at: "a", from: "b", to: "c", label: { text: "48" }, radius: 14, inside: true }] } });
    const g = c.layout(e);
    const l = g.angles[0];
    expect(l.radius).toBe(14);
    const far = Math.max(...[l.box.x, l.box.x + l.box.w].flatMap((x) => [l.box.y, l.box.y + l.box.h].map((y) => Math.hypot(x, y))));
    expect(far).toBeLessThan(14);
    expect(c.renderSvg(e)).toContain("A14 14 0 0 0");
    const plain = io.create({ spec: { ...spec, angles: [{ id: "x", at: "a", from: "b", to: "c", label: { text: "y" }, degree: false }] } });
    expect(texts(c.renderSvg(plain))).toContain("y");
    expect(texts(c.renderSvg(plain))).not.toContain("y°");
    // Revisions can clear each choice again.
    return c.hash(e).then(async (baseHash) => {
      const back = await io.revise({ envelope: e, baseHash, operations: [{ op: "set_angle", angle: { id: "x", radius: "auto", inside: false, degree: true } }] });
      expect(c.canonical(back)).not.toMatch(/radius|inside|degree/);
    });
  });

  it("notes when a label cannot fit inside a chosen arc and prints it outside", () => {
    const e = io.create({
      spec: { points: [free("a", 0, 0), free("b", 50, 0), free("c", 20, 35)], segments: [{ id: "ab", a: "a", b: "b" }], angles: [{ id: "x", at: "a", from: "b", to: "c", label: { text: "148" }, inside: true, radius: 5 }] },
    });
    expect(c.warnings(e).join(" ")).toMatch(/does not fit inside its arc/);
  });

  it("fills polygons through up to 40 points", () => {
    const pts = Array.from({ length: 20 }, (_, i) => free(`p${i}`, 30 * Math.cos((i * Math.PI) / 10), 30 * Math.sin((i * Math.PI) / 10)));
    const e = io.create({ spec: { points: pts, fills: [{ id: "f", points: pts.map((p) => p.id) }] } });
    expect(e.document.fills[0].points).toHaveLength(20);
  });

  it("revises the new objects and refuses removing a point they use, naming them", async () => {
    const e = io.create({ spec: { points: [free("o", 0, 0), free("a", 20, 0), free("b", 0, 20)], arcs: [{ id: "s", centre: "o", from: "a", to: "b" }], dimensions: [{ id: "w", a: "o", b: "a", label: { text: "4 cm" } }] } });
    const h = await c.hash(e);
    await expect(io.revise({ envelope: e, baseHash: h, operations: [{ op: "remove", what: "point", id: "a" }] })).rejects.toThrow(/arc s.*|dimension line w/);
    const next = await io.revise({
      envelope: e,
      baseHash: h,
      operations: [
        { op: "set_region", region: { id: "g", boundary: ["o", "a", { arc: "o" }, "b"] } },
        { op: "set_curve", curve: { id: "k", points: ["o", "a", "b"] } },
        { op: "add_regular", regular: { id: "t", centre: { x: 50, y: 0 }, sides: 3, r: 10 } },
        { op: "remove", what: "dimension", id: "w" },
      ],
    });
    expect(next.document.regions).toHaveLength(1);
    expect(next.document.curves).toHaveLength(1);
    expect(next.document.dimensions).toBeUndefined();
    expect(next.document.segments.map((s) => s.id)).toEqual(["te1", "te2", "te3"]);
  });
  it("refuses a regular polygon whose ids would replace existing objects", async () => {
    const e = io.create({ spec: { points: [free("p1", 0, 0), free("q", 20, 0)], segments: [{ id: "s", a: "p1", b: "q" }] } });
    await expect(io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "add_regular", regular: { id: "p", centre: { x: 50, y: 50 }, sides: 4, r: 10 } }] })).rejects.toThrow(/would replace p1/);
  });
});
