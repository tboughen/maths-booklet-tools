import { describe, expect, it } from "vitest";
import * as c from "./index";
import * as io from "./interchange";
import { examples } from "./examples";

const ex = (id: string, worked = false) => examples.find((x) => x.id === id)!.make(worked);
const texts = (svg: string) => [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
const near = (p: c.P, x: number, y: number) => {
  expect(p.x).toBeCloseTo(x, 6);
  expect(p.y).toBeCloseTo(y, 6);
};

describe("geometry figures", () => {
  it("places points exactly: on circles, along lines, where lines meet, on tangents and at feet", () => {
    const e = c.blank(),
      d = e.document;
    d.circles = [{ id: "c", centre: "o", r: 10, style: "solid" }];
    d.points.push(
      c.point("a", c.on("c", 90)),
      c.point("b", c.on("c", 0)),
      c.point("m", { type: "along", a: "a", b: "b", t: 0.5 }),
      c.point("t", { type: "tangent", at: "b", mm: 5 }),
      c.point("x", { type: "tangents", a: "a", b: "b" }),
      c.point("f", { type: "foot", from: "o", a: "a", b: "b" }),
      c.point("k", { type: "meet", a: "o", b: "x", c: "a", d: "b" }),
    );
    const g = c.resolve(c.validate(e).document).points;
    near(g.get("a")!, 0, 10);
    near(g.get("m")!, 5, 5);
    // Anticlockwise along the tangent at the rightmost point is upwards.
    near(g.get("t")!, 10, 5);
    near(g.get("x")!, 10, 10);
    near(g.get("f")!, 5, 5);
    near(g.get("k")!, 5, 5);
  });

  it("refuses missing points, loops, parallel lines and tangents at points not on a circle, with a reason", () => {
    const loop = c.blank();
    loop.document.points.push(c.point("a", { type: "along", a: "o", b: "b", t: 1 }), c.point("b", { type: "along", a: "o", b: "a", t: 1 }));
    expect(() => c.validate(loop)).toThrow(/placed using itself/);
    const missing = c.blank();
    missing.document.segments = [c.segment("s", "o", "q")];
    expect(() => c.validate(missing)).toThrow(/point q/);
    const parallel = c.blank();
    parallel.document.points.push(c.point("a", c.free(10, 0)), c.point("b", c.free(0, 5)), c.point("e", c.free(10, 5)), c.point("m", { type: "meet", a: "o", b: "a", c: "b", d: "e" }));
    expect(() => c.validate(parallel)).toThrow(/parallel/);
    const tangent = c.blank();
    tangent.document.points.push(c.point("a", c.free(10, 0)), c.point("t", { type: "tangent", at: "a", mm: 5 }));
    expect(() => c.validate(tangent)).toThrow(/on a circle/);
    const given = c.blank();
    given.document.points.push(c.point("a", c.free(10, 0)));
    given.document.segments = [c.segment("s", "o", "a", c.label("", "value"))];
    expect(() => c.validate(given)).toThrow(/no text/);
    const answered = structuredClone(given);
    answered.document.segments[0].label = c.label("4 cm", "value", "5 cm");
    expect(() => c.validate(answered)).toThrow(/cannot hold a saved answer/);
  });

  it("measures each angle anticlockwise from its from-arm to its to-arm", () => {
    const e = c.blank();
    e.document.points.push(c.point("a", c.free(10, 0)), c.point("b", c.free(0, 10)));
    e.document.angles = [c.angle("x", "o", "a", "b"), c.angle("y", "o", "b", "a")];
    const s = c.geometry(c.validate(e).document).slots;
    expect(s.map((x) => Math.round(x.sweep))).toEqual([90, 270]);
  });

  it("prints angle sizes and letters with degree signs, lengths as typed, and keeps blank, answer line, hidden and zero distinct", () => {
    const e = c.blank(),
      d = e.document;
    d.points.push(c.point("a", c.free(40, 0)), c.point("b", c.free(0, 30)), c.point("e", c.free(-40, 0)), c.point("f", c.free(0, -30)));
    d.segments = [c.segment("oa", "o", "a", c.label("9 cm")), c.segment("ob", "o", "b", c.label("", "blank", "7 cm")), c.segment("oe", "o", "e", c.label("", "answer-line")), c.segment("of", "o", "f", c.label("", "hidden", "7 cm"))];
    d.angles = [c.angle("aob", "o", "a", "b", c.label("0")), c.angle("boe", "o", "b", "e", c.label("x", "symbol")), c.angle("eof", "o", "e", "f", c.label("2x + 10"))];
    const v = c.validate(e);
    // Each run of maths text (italic letters, upright numbers) is its own text element, so read them joined.
    const pupil = texts(c.renderSvg(v, "pupil")).join(""),
      answer = texts(c.renderSvg(v, "answer")).join("");
    expect(pupil).toContain("0°");
    expect(pupil).toContain("x°");
    expect(pupil).toContain("(2x + 10)°");
    expect(pupil).toContain("9 cm");
    expect(pupil).toContain("______");
    expect(pupil).not.toContain("7 cm");
    expect(answer.split("7 cm").length - 1).toBe(2);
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

  it("draws every example without overlaps or print problems, at 11 pt or more, in STIX Two", () => {
    for (const x of examples)
      for (const worked of [false, true]) {
        const e = x.make(worked);
        expect(c.layout(e).issues, x.id).toEqual([]);
        expect(c.warnings(e), x.id).toEqual([]);
        const svg = c.renderSvg(e);
        expect(svg).toContain("STIX Two Text");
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
      expect(texts(svg), x.id).toEqual(texts(c.renderSvg(x.make(false), "pupil")));
      expect(svg.match(/aria-label="[^"]*"/)![0]).toBe(c.renderSvg(x.make(false)).match(/aria-label="[^"]*"/)![0]);
    }
  });

  it("notes a right-angle mark drawn far from 90° and repeated names, for the teacher only", () => {
    const e = c.blank();
    e.document.points.push(c.point("a", c.free(10, 0), "A"), c.point("b", c.free(10, 10), "A"));
    e.document.angles = [c.angle("r", "o", "a", "b", c.label(), "right")];
    const notes = c.teacherNotes(c.validate(e).document);
    expect(notes.join(" ")).toContain("drawn at 45°");
    expect(notes.join(" ")).toContain("both named A");
  });

  it("round-trips files and links", () => {
    for (const x of examples) {
      const e = x.make(true);
      expect(c.canonical(c.parseFile(c.canonical(e)))).toBe(c.canonical(e));
      expect(c.canonical(c.decodeLinkHash(c.linkHash(e)))).toBe(c.canonical(e));
    }
    expect(c.editorLink(ex("two-tangents"), "https://mathsdock.co.uk/tools/graph")).toMatch(/^https:\/\/mathsdock\.co\.uk\/tools\/figures#figures=/);
  });

  it("keeps text size and bold lines as overrides that are not saved at their defaults", () => {
    const e = c.blank();
    e.document.fontPt = 11;
    (e.document as { lines?: string }).lines = "normal";
    const v = c.validate(e);
    expect(v.document.fontPt).toBeUndefined();
    expect(v.document.lines).toBeUndefined();
    const bold = c.create();
    bold.document.lines = "bold";
    expect(c.renderSvg(c.validate(bold))).toContain('stroke-width="0.39"');
  });

  it("drags points on their own paths: round a circle, along a line or tangent, freely", () => {
    const e = ex("two-tangents");
    const moved = c.dragTo(e, "a", { x: 0, y: 30 })!;
    expect(moved.document.points.find((p) => p.id === "a")!.place).toMatchObject({ type: "on", deg: 90 });
    // D follows A because it is where the tangents meet.
    expect(c.resolve(moved.document).points.get("d")!.y).not.toBeCloseTo(0, 1);
    const free = c.dragTo(ex("similar-right"), "a", { x: 3.3, y: -2.6 })!;
    expect(free.document.points.find((p) => p.id === "a")!.place).toEqual({ type: "free", x: 3, y: -3 });
    expect(c.dragTo(e, "d", { x: 0, y: 0 })).toBeNull();
  });
});

describe("geometry figure connector adapter", () => {
  it("creates from a spec, defaulting label states, and fills every field", () => {
    const e = io.create({
      spec: {
        points: [{ id: "o", place: { type: "free", x: 0, y: 0 }, name: "O", show: "dot" }, { id: "a", place: { type: "on", circle: "c", deg: 30 }, name: "A" }, { id: "b", place: { type: "on", circle: "c", deg: 150 }, name: "B" }],
        circles: [{ id: "c", centre: "o", r: 20 }],
        segments: [{ id: "oa", a: "o", b: "a", label: { text: "6 cm" } }, { id: "ob", a: "o", b: "b", label: { text: "r", answer: "6 cm" } }],
        angles: [{ id: "aob", at: "o", from: "a", to: "b", label: { text: "120" } }],
      },
    });
    expect(e.document.segments.map((s) => s.label.state)).toEqual(["value", "symbol"]);
    expect(e.document.segments[0]).toMatchObject({ style: "solid", extend: [0, 0], ticks: 0, arrows: 0, side: "auto" });
    expect(e.document.angles[0]).toMatchObject({ mark: "arc", shade: false, label: { state: "value", text: "120" } });
    expect(e.document.circles[0].style).toBe("solid");
  });

  it("revises atomically: a point and the objects using it can arrive in one list, and stale hashes are refused", async () => {
    const e = io.create({ spec: { example: "two-tangents" } });
    const h = await c.hash(e);
    const r = await io.revise({
      envelope: e,
      baseHash: h,
      operations: [
        { op: "set_segment", segment: { id: "ab", a: "a", b: "b2", style: "dashed" } },
        { op: "set_point", point: { id: "b2", place: { type: "on", circle: "c", deg: 120 }, name: "E" } },
        { op: "set_angle", angle: { id: "ado", at: "d", from: "a", to: "o", label: { text: "y" } } },
        { op: "set_segment", segment: { id: "oa", ticks: 1 } },
      ],
    });
    expect(r.document.segments.find((s) => s.id === "oa")).toMatchObject({ ticks: 1, label: { text: "5 cm" } });
    expect(r.document.angles.at(-1)!.label).toMatchObject({ state: "symbol", text: "y" });
    await expect(io.revise({ envelope: e, baseHash: "0".repeat(64), operations: [] })).rejects.toThrow(/stale_hash/);
  });

  it("refuses to remove a point still in use, naming what uses it", async () => {
    const e = io.create({ spec: { example: "two-tangents" } });
    await expect(io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "remove", what: "point", id: "a" }] })).rejects.toThrow(/segment ad/);
    const r = await io.revise({
      envelope: e,
      baseHash: await c.hash(e),
      operations: [
        { op: "remove", what: "segment", id: "od" },
        { op: "remove", what: "segment", id: "ad" },
        { op: "remove", what: "segment", id: "cd" },
        { op: "remove", what: "point", id: "d" },
      ],
    });
    expect(r.document.points.map((p) => p.id)).not.toContain("d");
  });

  it("finds users by place fields, not by text, and applies removes after every change", async () => {
    // An along point names a and b as fields; a point called a that nothing uses can still go.
    const e = io.create({
      spec: {
        points: [
          { id: "e", place: { type: "free", x: 0, y: 0 } },
          { id: "c1", place: { type: "free", x: 40, y: 0 } },
          { id: "p1", place: { type: "along", a: "c1", b: "e", t: 0.5 } },
          { id: "a", place: { type: "free", x: 0, y: 30 } },
          { id: "x", place: { type: "free", x: 10, y: 30 } },
        ],
      },
    });
    const r = await io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "remove", what: "point", id: "a" }, { op: "remove", what: "point", id: "x" }] });
    expect(r.document.points.map((p) => p.id)).toEqual(["e", "c1", "p1"]);
    // A remove listed before the change that frees the point still works.
    const s = await io.revise({
      envelope: r,
      baseHash: await c.hash(r),
      operations: [
        { op: "remove", what: "point", id: "e" },
        { op: "set_point", point: { id: "p1", place: { type: "free", x: 20, y: 0 } } },
      ],
    });
    expect(s.document.points.map((p) => p.id)).toEqual(["c1", "p1"]);
    // A remove listed before the remove that frees its point works too.
    const t = await io.revise({
      envelope: r,
      baseHash: await c.hash(r),
      operations: [
        { op: "remove", what: "point", id: "e" },
        { op: "remove", what: "point", id: "p1" },
      ],
    });
    expect(t.document.points.map((p) => p.id)).toEqual(["c1"]);
  });

  it("keeps point and circle ids apart when finding what is built on them", () => {
    const e = c.blank(),
      d = e.document;
    d.points.push(c.point("c", c.free(30, 0)), c.point("a", { type: "on", circle: "c", deg: 0 }));
    d.circles = [{ id: "c", centre: "o", r: 10, style: "solid" }];
    expect(c.dependents(c.validate(e).document, "point", "c").points).toEqual([]);
    expect(c.dependents(d, "point", "o").points).toEqual(["a"]);
    expect(c.dependents(d, "point", "o", true).points).toEqual([]);
    expect(c.dependents(d, "circle", "c", true).points).toEqual(["a"]);
  });

  it("puts ticks and arrows at the middle of the side, not of its extension", () => {
    const e = c.blank(),
      d = e.document;
    d.points.push(c.point("b", c.free(40, 0)));
    d.segments = [c.segment("ob", "o", "b", c.label(), { ticks: 1, extend: [0, 40] })];
    const g = c.geometry(c.validate(e).document);
    near(g.pieces[0].mid, 20, 0);
  });

  it("refuses fills and captions alongside an example, as it does points", () => {
    expect(() => io.create({ spec: { example: "congruent-four", captions: [{ id: "t9", x: 0, y: -40, text: "Q5" }] } })).toThrow(/revise the result/);
  });

  it("names a caption's own length limit and same-point tangents plainly", () => {
    const e = c.blank();
    e.document.captions = [{ id: "t", x: 0, y: 0, text: "x".repeat(40), bold: false }];
    expect(() => c.validate(e)).toThrow(/captions of at most 32/);
    const f = c.blank();
    f.document.circles = [{ id: "c", centre: "o", r: 10, style: "solid" }];
    f.document.points.push(c.point("a", c.on("c", 0)), c.point("d", { type: "tangents", a: "a", b: "a" }));
    expect(() => c.validate(f)).toThrow(/same point/);
  });

  it("makes worked examples only from the example's saved mark-scheme answers", () => {
    const pupil = io.create({ spec: { example: "similar-right" } }),
      worked = io.create({ spec: { example: "similar-right", worked: true } });
    expect(c.hasHidden(pupil)).toBe(false);
    expect(c.hasHidden(worked)).toBe(true);
  });

  describe("vector diagrams", () => {
    const oabc = () => {
      const e = c.blank(),
        d = e.document;
      d.points = [
        c.point("o", c.free(0, 0), "O"),
        c.point("a", c.free(20, 30), "A"),
        c.point("b", c.free(80, 30), "B"),
        c.point("c1", c.free(60, 0), "C"),
        c.point("m", { type: "ratio", a: "a", b: "b", m: 1, n: 1 }, "M", "tick"),
        c.point("nn", { type: "ratio", a: "b", b: "c1", m: 4, n: 5 }, "N", "tick"),
      ];
      d.segments = [
        c.segment("oa", "o", "a", c.label("a", "symbol"), { direction: "ab", vector: true }),
        c.segment("ab", "a", "b"),
        c.segment("bc", "b", "c1"),
        c.segment("oc", "o", "c1", c.label("c", "symbol"), { direction: "ba", vector: true }),
      ];
      return c.validate(e);
    };

    it("divides a side exactly in a ratio, 1 : 1 being the midpoint", () => {
      const g = c.resolve(oabc().document).points;
      near(g.get("m")!, 50, 30);
      near(g.get("nn")!, 80 - (20 * 4) / 9, 30 - (30 * 4) / 9);
      const bad = oabc();
      bad.document.points[4].place = { type: "ratio", a: "a", b: "b", m: 0, n: 1 };
      expect(() => c.validate(bad)).toThrow();
    });

    it("draws a filled arrowhead centred on the middle of the side, pointing the chosen way", () => {
      const e = oabc(),
        g = c.layout(e).geometry;
      const oa = c.arrowhead(g.pieces.find((p) => p.id === "oa")!)!,
        oc = c.arrowhead(g.pieces.find((p) => p.id === "oc")!)!;
      // The tip is half a head beyond the middle, towards a for oa and back towards o for oc (ba).
      expect(oa[0].y).toBeGreaterThan(15);
      near(oc[0], 30 - 1.25, 0);
      expect(c.arrowhead(g.pieces.find((p) => p.id === "ab")!)).toBeNull();
      const svg = c.renderSvg(e);
      expect(svg.match(/class="vector-arrow"/g)).toHaveLength(2);
      expect(svg).toMatch(/class="vector-arrow"[^>]*fill="black" stroke="none"/);
    });

    it("prints vector letters bold and upright, numbers and signs regular, in the answer colour on the answers copy", () => {
      const e = oabc();
      Object.assign(e.document.segments[1], { label: c.label("", "hidden", "2a + c"), vector: true });
      const pupil = c.renderSvg(e),
        answer = c.renderSvg(e, "answer");
      const bold = (svg: string) => [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].filter((m) => m[1].includes("stroke-width")).map((m) => m[2]);
      expect(bold(pupil)).toEqual(["a", "c"]);
      expect(bold(answer)).toEqual(["a", "a", "c", "c"]);
      expect(answer).toContain(`fill="${c.ANSWER_COLOUR}" stroke="${c.ANSWER_COLOUR}"`);
      // Never italic, and the outline is kept out of bold lines' reach.
      expect(pupil).not.toMatch(/font-style="italic"[^>]*>a</);
      e.document.lines = "bold";
      expect(c.renderSvg(e)).toContain('style="stroke-width:');
      expect(c.labelWidth("a", 4, true)).toBeGreaterThan(c.labelWidth("a", 4) * 0.9);
    });

    it("ticks a point across the side it is on, and notes a tick on no side", () => {
      const e = oabc(),
        g = c.layout(e);
      expect(g.ticks.map((t) => t.id)).toEqual(["m", "nn"]);
      const m = g.ticks[0];
      expect(Math.abs(m.a.x - m.b.x)).toBeLessThan(1e-9);
      expect(Math.abs(m.a.y - m.b.y)).toBeCloseTo(2.6, 6);
      e.document.points.push(c.point("z", c.free(40, 15), "Z", "tick"));
      expect(c.warnings(c.validate(e)).some((w) => /Point Z has a tick/.test(w))).toBe(true);
    });

    it("keeps old files the same: no direction or vector flag is saved when off", () => {
      const e = c.validate({ ...oabc(), document: { ...oabc().document, segments: [{ ...c.segment("x", "o", "a"), direction: "none", vector: false }] } });
      expect(c.canonical(e)).not.toMatch(/direction|vector/);
      expect(c.canonical(ex("tangent-cyclic"))).not.toMatch(/direction|vector/);
    });

    it("sets and clears vector arrows through the connector", async () => {
      const e = io.create({ spec: { example: "vector-parallelogram" } });
      expect(c.altText(e)).toContain("vectors OA a, OB b");
      const r = await io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "set_segment", segment: { id: "oa", direction: "none", vector: false } }, { op: "set_point", point: { id: "x", place: { type: "ratio", a: "a", b: "b", m: 1, n: 1 }, name: "X", show: "tick" } }] });
      const oa = r.document.segments.find((s) => s.id === "oa")!;
      expect(oa.direction).toBeUndefined();
      expect(oa.vector).toBeUndefined();
      expect(r.document.points.find((p) => p.id === "x")!.show).toBe("tick");
    });
  });

  describe("chosen side for a point's name (labelAt)", () => {
    // A centre O with a dot and a radius to the right: automatically its name goes opposite the radius (left).
    const centre = (labelAt?: c.Point["labelAt"]) => {
      const e = c.blank();
      e.document.circles = [{ id: "c", centre: "o", r: 30, style: "solid" }];
      e.document.points.push(c.point("a", c.on("c", 0), "A"));
      e.document.segments = [c.segment("oa", "o", "a")];
      if (labelAt !== undefined) e.document.points[0].labelAt = labelAt;
      return c.validate(e);
    };
    const nameAt = (e: c.Envelope, pid: string) => {
      const l = c.layout(e);
      return { at: l.geometry.points.get(pid)!, centre: l.names.find((n) => n.id === pid)!.centre, issues: l.issues };
    };

    it("maps compass sides to degrees anticlockwise from the right", () => {
      expect(c.LABEL_AT.map(c.labelAtDeg)).toEqual([90, 45, 0, 315, 270, 225, 180, 135]);
      expect(c.labelAtDeg(200)).toBe(200);
    });

    it("leaves today's automatic placement when absent, and puts the name on the chosen side when set", () => {
      const auto = nameAt(centre(), "o");
      expect(auto.centre.x).toBeLessThan(auto.at.x);
      expect(Math.abs(auto.centre.y - auto.at.y)).toBeLessThan(Math.abs(auto.centre.x - auto.at.x));
      const sw = nameAt(centre("sw"), "o");
      expect(sw.centre.x).toBeLessThan(sw.at.x - 1);
      expect(sw.centre.y).toBeLessThan(sw.at.y - 1);
      expect(sw.issues).toEqual([]);
      const up = nameAt(centre(90), "o");
      expect(up.centre.y).toBeGreaterThan(up.at.y + 1);
      expect(Math.abs(up.centre.x - up.at.x)).toBeLessThan(Math.abs(up.centre.y - up.at.y));
    });

    it("labels an inner shape's vertex inside it, away from the outer shape", () => {
      // A vertex P of an inner square sits near A on an outer one; automatically P's name goes outwards towards A.
      const e = c.blank();
      const d = e.document;
      d.points = [c.point("a", c.free(20, 20), "A"), c.point("b", c.free(-20, 20), "B"), c.point("c", c.free(-20, -20), "C"), c.point("e", c.free(20, -20), "D")];
      d.points.push(c.point("p", c.free(14, 14), "P"), c.point("q", c.free(-14, 14), "Q"), c.point("r", c.free(-14, -14), "R"), c.point("s", c.free(14, -14), "S"));
      d.segments = ["ab", "bc", "ce", "ea", "pq", "qr", "rs", "sp"].map((k) => c.segment(k, k[0], k[1]));
      const auto = nameAt(c.validate(structuredClone(e)), "p");
      expect(auto.centre.x).toBeGreaterThan(auto.at.x);
      d.points.find((x) => x.id === "p")!.labelAt = "sw";
      const inside = nameAt(c.validate(e), "p");
      expect(inside.centre.x).toBeLessThan(inside.at.x);
      expect(inside.centre.y).toBeLessThan(inside.at.y);
    });

    it("saves only a chosen side: auto is never saved, files without it load unchanged, bad values are refused", () => {
      const plain = centre();
      expect("labelAt" in plain.document.points[0]).toBe(false);
      expect(c.canonical(plain)).not.toContain("labelAt");
      expect(centre("auto" as never).document.points[0].labelAt).toBeUndefined();
      expect(c.canonical(centre("auto" as never))).not.toContain("labelAt");
      expect(c.parseFile(c.canonical(centre("sw"))).document.points[0].labelAt).toBe("sw");
      expect(() => centre("up" as never)).toThrow();
      expect(() => centre(400)).toThrow();
    });

    it("sets and clears it through the connector, keeping it on other point edits", async () => {
      const e = io.create({ spec: { points: [{ id: "o", place: c.free(0, 0), name: "O", show: "dot", labelAt: "sw" }] } });
      expect(e.document.points[0].labelAt).toBe("sw");
      const kept = await io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "set_point", point: { id: "o", name: "O" } }] });
      expect(kept.document.points[0].labelAt).toBe("sw");
      const cleared = await io.revise({ envelope: kept, baseHash: await c.hash(kept), operations: [{ op: "set_point", point: { id: "o", labelAt: "auto" } }] });
      expect("labelAt" in cleared.document.points[0]).toBe(false);
    });
  });
});
