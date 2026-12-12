/**
 * GM2 families gm2.04 to gm2.07 (Year 7, engine-first GM2, 12 Dec 2026): 3D shapes, faces, edges and vertices,
 * Euler's formula and nets. Every picture comes from a Diagram Tool: solids from the 3D solids tool (solid-core,
 * `{"tool": "solids"}`), nets from the nets tool (net-core, `{"tool": "nets"}`), in the spec forms the GM2.04 to
 * GM2.07 booklets use.
 *
 * Card options, as the A4 families (./a4-helpers.ts): the template carries `help` ("full", the default: the help the
 * lesson's first Your turn of that type prints; "frame": its emptied or shorter version; "none") and `form` ("card",
 * the default, with the instruction; "part": the instruction left to the section, as the lessons' Your turn cards
 * print it). The values, key and answer of a seed never change with either option.
 *
 * - gm2.04-name-solid: name a cube, cuboid, cylinder, cone or sphere from a drawing (GM2.04 Q1 to Q4).
 * - gm2.04-name-prism-pyramid: name a prism or a pyramid from a drawing (GM2.04 Q11 to Q14).
 * - gm2.04-name-from-words: name a solid from a description (GM2.04 Q8 "What am I?", Q15, Q16).
 * - gm2.05-vertex-edge-face: is a letter, a pair or a ring of letters a vertex, an edge or a face (GM2.05 Q1 to Q4).
 * - gm2.05-count-faces-edges-vertices: count all three on a drawing, hidden ones too (GM2.05 Q10 to Q13).
 * - gm2.06-check-euler: count F and V, work out F + V − 2 and count E (GM2.06 Q1 to Q5).
 * - gm2.06-euler-missing: find E, V or F with F + V − 2 = E (GM2.06 Q12 to Q17).
 * - gm2.06-prism-pyramid-counts: F, V and E of a prism or pyramid from its number of sides, and back (Q8, Q19, Q20).
 * - gm2.07-name-net: which solid a net makes (GM2.07 Q1 to Q4).
 * - gm2.07-cube-net: which arrangement of six squares is (or is not) a net of a cube (GM2.07 Q5, Q8).
 * - gm2.07-opposite-face: where the dot ends up on a cube net, and opposite pairs (GM2.07 Q9 to Q15).
 *
 * Kept off (unit-info "later" and each spine's limits): no rule linking F, V and E before GM2.06; faces and edges of
 * cylinders and cones are never counted; no surface area or volume; whole numbers under 40 in GM2.06.
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { build, projection, type SolidsDocument } from "../../../solid-core/src/index";
import { CUBE_NETS, foldBox, presetFaces, squaresNet, type Preset, type Pt } from "../../../net-core/src/index";
import { asRect } from "../../../net-core/src/fold";
import { answerLine, card, diagram, text, working } from "./gm8-helpers";
import { checkA4Template, formOf, helpOf } from "./a4-helpers";

type Item = Card["items"][number];
const NB = " ";
/** F + V − 2 = E as the school prints it, never broken across lines. */
const EULER = `*F*${NB}+${NB}*V*${NB}−${NB}2${NB}=${NB}*E*`;
const FV2 = `*F*${NB}+${NB}*V*${NB}−${NB}2`;
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Letters in maths italic, in runs of at most three, as the GM2.05 booklet writes *ABC**D*. */
const lit = (s: string) => (s.match(/.{1,3}/g) ?? []).map((c) => `*${c}*`).join("");
/** An answer frame: two to four short blanks on one line. */
const frame = (blanks: { before: string; answer: string }[], prefix = "", suffix = ""): Item =>
  ({ type: "answerLine", prefix, suffix, answer: "", inline: false, blanks }) as unknown as Item;
/** A text item printed to the right of the drawing before it. */
const besideText = (t: string): Item => ({ type: "text", text: t, beside: true }) as unknown as Item;
/** Text whose last three words stay together, so a short word never ends up alone on the last line (P10). */
const text3 = (t: string): Item => ({ type: "text", text: t.replace(/ (\S+) (\S+)$/, `${NB}$1${NB}$2`) }) as unknown as Item;
const line = (prefix: string, answer: string): Item => answerLine(answer, "", prefix);
const stacked = (prefix: string, answer: string): Item => ({ ...(answerLine(answer, "", prefix) as object), inline: false }) as Item;

/* ------------------------------------------------------------------------------------------------------------ */
/* Solids: shapes, drawing specs and counting                                                                    */

type P2 = { x: number; y: number };
const SHAPE: Record<number, string> = { 3: "triangle", 4: "square", 5: "pentagon", 6: "hexagon", 8: "octagon" };
const ADJ: Record<number, string> = { 3: "triangular", 5: "pentagonal", 6: "hexagonal", 8: "octagonal" };
const PYR: Record<number, string> = { 3: "triangular-based pyramid", 4: "square-based pyramid", 5: "pentagonal-based pyramid", 6: "hexagonal-based pyramid" };

/** A regular polygon with a level bottom edge, corners anticlockwise from the bottom left, moved to start at 0. */
function regular(n: number, size: number, turn = 0): P2[] {
  const pts = Array.from({ length: n }, (_, k) => {
    const a = ((-90 - 180 / n + turn + (k * 360) / n) * Math.PI) / 180;
    return { x: Math.cos(a), y: Math.sin(a) };
  });
  const minX = Math.min(...pts.map((p) => p.x)), minY = Math.min(...pts.map((p) => p.y));
  const w = Math.max(...pts.map((p) => p.x)) - minX;
  const k = size / w;
  return pts.map((p) => ({ x: r2((p.x - minX) * k), y: r2((p.y - minY) * k) }));
}
const rectangle = (w: number, h: number): P2[] => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
const triangle = (w: number, h: number, top: number): P2[] => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: top, y: h }];
/** Prism ends with corners anticlockwise from the bottom left: an L, a T and a U shape (GM2.06 Q5, Challenge A). */
const L_END = (a: number, b: number, t: number): P2[] => [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: a, y: t }, { x: t, y: t }, { x: t, y: b }, { x: 0, y: b }];
const T_END = (w: number, h: number, s: number, t: number): P2[] => {
  const l = (w - s) / 2;
  return [{ x: l, y: 0 }, { x: l + s, y: 0 }, { x: l + s, y: h - t }, { x: w, y: h - t }, { x: w, y: h }, { x: 0, y: h }, { x: 0, y: h - t }, { x: l, y: h - t }];
};
const U_END = (w: number, h: number, t: number): P2[] => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: w - t, y: h }, { x: w - t, y: t }, { x: t, y: t }, { x: t, y: h }, { x: 0, y: h }];
const HOUSE_END = (w: number, h: number, roof: number): P2[] => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: w / 2, y: h + roof }, { x: 0, y: h }];
const CROSS_END = (w: number, t: number): P2[] => {
  const a = (w - t) / 2, b = a + t;
  return [{ x: a, y: 0 }, { x: b, y: 0 }, { x: b, y: a }, { x: w, y: a }, { x: w, y: b }, { x: b, y: b }, { x: b, y: w }, { x: a, y: w }, { x: a, y: b }, { x: 0, y: b }, { x: 0, y: a }, { x: a, y: a }];
};

type Axis = "x" | "y" | "z";
/** A prism or pyramid as the 3D solids tool draws it. */
type Poly =
  | { type: "prism"; section: P2[]; length: number; axis: Axis; angle: number }
  | { type: "pyramid"; base: P2[]; height: number; angle: number };

function polySolid(s: Poly, id: string) {
  if (s.type === "prism") return { id, type: "prism", at: { x: 0, y: 0, z: 0 }, section: s.section, length: s.length, axis: s.axis };
  const cx = r2(s.base.reduce((a, p) => a + p.x, 0) / s.base.length), cy = r2(s.base.reduce((a, p) => a + p.y, 0) / s.base.length);
  return { id, type: "pyramid", at: { x: 0, y: 0, z: 0 }, base: s.base, apex: { x: cx, y: s.height, z: -cy }, top: 0 };
}
/** The solids tool's spec for one prism or pyramid, oblique as Edexcel draws them, hidden edges dashed. */
function polySpec(s: Poly, names?: { id: string; text: string }[], marks?: ReturnType<typeof equalMarks>) {
  const id = s.type === "prism" ? "p" : "q";
  return {
    solids: [polySolid(s, id)],
    settings: { view: { type: "oblique", angle: s.angle, scale: 0.5 }, hidden: "dashed", notToScale: false },
    ...(names ? { names } : {}),
    ...(marks ? marks : {}),
  };
}
/**
 * Equal-length marks (one dash across the middle of each edge, as GM2.02 marks a square's sides) on a pyramid's base,
 * drawn with the solids tool's own points and lines. Each dash is 3.2 mm long on the page and square to the edge as
 * drawn: it runs up from the base plane and along the edge just enough to cancel the slant (the projection is linear).
 */
function placeMarks(s: Poly) {
  if (s.type !== "pyramid") return { marks: { points: [], lines: [] }, clear: true };
  const { angle } = s;
  const c = Math.cos((angle * Math.PI) / 180) * 0.5, sn = Math.sin((angle * Math.PI) / 180) * 0.5;
  const proj = (p: { x: number; y: number; z: number }) => ({ x: p.x - p.z * c, y: p.y - p.z * sn });
  // A base corner (x, y) sits at (x, 0, −y) in 3D (the tool's sectionPoint for a pyramid's base).
  const at3 = (p: P2) => ({ x: p.x, y: 0, z: -p.y });
  const points: { id: string; place: { type: "at"; x: number; y: number; z: number }; show: "none" }[] = [];
  const lines: { id: string; a: string; b: string; style: "solid" }[] = [];
  // Every edge as drawn: the base ring first (edge k from corner k), then the side edges up to the apex.
  const base2d = s.base.map((p) => proj(at3(p)));
  const apex = polySolid(s, "q") as { apex: { x: number; y: number; z: number } };
  const top = proj(apex.apex);
  const edges2d: [P2, P2][] = [...base2d.map((a, k): [P2, P2] => [a, base2d[(k + 1) % base2d.length]]), ...base2d.map((a): [P2, P2] => [a, top])];
  const segGap = (q: P2, a: P2, b: P2) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(q.x - a.x - t * dx, q.y - a.y - t * dy);
  };
  let allClear = true;
  s.base.forEach((p, k) => {
    const A = at3(p), B = at3(s.base[(k + 1) % s.base.length]);
    const E = { x: B.x - A.x, y: 0, z: B.z - A.z }, e = proj(E);
    const t = -e.y / (e.x * e.x + e.y * e.y);
    const D = { x: t * E.x, y: 1, z: t * E.z }, d = proj(D), f = 1.6 / Math.hypot(d.x, d.y);
    // The middle of the edge, or near it where another drawn edge crosses there (a back edge behind a side edge).
    const tickAt = (u: number) => ({ x: A.x + u * E.x, y: 0, z: A.z + u * E.z });
    const others = edges2d.filter((_, j) => j !== k);
    const clear = (u: number) => {
      const M = tickAt(u);
      const ends = [-1, -0.5, 0, 0.5, 1].map((sg) => proj({ x: M.x + sg * f * D.x, y: sg * f * D.y, z: M.z + sg * f * D.z }));
      return others.every(([a, b]) => ends.every((q) => segGap(q, a, b) > 1.2));
    };
    const u = [0.5, 0.42, 0.58, 0.35, 0.65].find(clear);
    if (u === undefined) allClear = false;
    const M = tickAt(u ?? 0.5);
    const end = (sg: number) => ({ type: "at" as const, x: r2(M.x + sg * f * D.x), y: r2(sg * f * D.y), z: r2(M.z + sg * f * D.z) });
    points.push({ id: `m${k + 1}a`, place: end(-1), show: "none" }, { id: `m${k + 1}b`, place: end(1), show: "none" });
    lines.push({ id: `e${k + 1}`, a: `m${k + 1}a`, b: `m${k + 1}b`, style: "solid" });
  });
  return { marks: { points, lines }, clear: allClear };
}
const equalMarks = (s: Poly) => placeMarks(s).marks;
/**
 * Faces, edges and vertices counted from the solids tool's own model of the drawing (build: every face as a ring of
 * corner ids): the second, separate way of counting.
 */
function toolCounts(s: Poly): { F: number; E: number; V: number; rings: string[][] } {
  const id = s.type === "prism" ? "p" : "q";
  const built = build({ solids: [polySolid(s, id)], points: [] } as unknown as SolidsDocument);
  const rings = built.faces.get(id)!.map((f) => f.ids);
  const edges = new Set<string>();
  for (const r of rings) r.forEach((a, k) => edges.add([a, r[(k + 1) % r.length]].sort().join("-")));
  return { F: rings.length, E: edges.size, V: new Set(rings.flat()).size, rings };
}
/**
 * Can every corner and edge be told apart on the drawing? Corners at least 4 mm apart on the page, and no corner
 * within 2.5 mm of an edge it is not on (a hidden corner lying on a front edge cannot be counted).
 */
function unreadable(s: Poly): string[] {
  const id = s.type === "prism" ? "p" : "q";
  const built = build({ solids: [polySolid(s, id)], points: [] } as unknown as SolidsDocument);
  const { project } = projection({ type: "oblique", angle: s.angle, scale: 0.5 } as never);
  const at = new Map([...built.points.entries()].map(([k, p]) => [k, project(p)]));
  const ids = [...at.keys()];
  const edges = new Set<string>();
  for (const f of built.faces.get(id)!) f.ids.forEach((a, k) => edges.add([a, f.ids[(k + 1) % f.ids.length]].sort().join("|")));
  const out: string[] = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const a = at.get(ids[i])!, b = at.get(ids[j])!;
      if (Math.hypot(a.x - b.x, a.y - b.y) < 4) out.push("Every corner is at least 4 mm from every other on the drawing.");
    }
  for (const e of edges) {
    const [a, b] = e.split("|").map((k) => at.get(k)!);
    for (const k of ids) {
      if (e.split("|").includes(k)) continue;
      const p = at.get(k)!;
      const dx = b.x - a.x, dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
      if (Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) < 2.5) out.push("No corner lies on (within 2.5 mm of) an edge it is not on.");
    }
  }
  return [...new Set(out)];
}
/** Draws a solid's sizes again (its kind kept) until every corner and edge can be told apart, so no kind is rarer. */
function readableDraw(make: () => Poly): Poly | null {
  for (let k = 0; k < 40; k++) {
    const s = make();
    if (!unreadable(s).length) return s;
  }
  return null;
}
/** Faces, edges and vertices by the rule for an n-sided end or base. */
const ruleCounts = (type: "prism" | "pyramid", n: number) =>
  type === "prism" ? { F: n + 2, E: 3 * n, V: 2 * n } : { F: n + 1, E: 2 * n, V: n + 1 };
const cornersOf = (s: Poly) => (s.type === "prism" ? s.section.length : s.base.length);

/** A prism drawing: an n-sided regular end (or a given end), facing you, lying along, or standing on its end. */
function drawPrismOnce(r: Random, n: number, pose: "end" | "lying" | "standing", section?: P2[]): Poly {
  let sec = section;
  if (!sec && n === 3) {
    const w = r.int(10, 13) * 2;
    sec = triangle(w, r.int(16, 20), r.chance(0.7) ? w / 2 : r2(w * r.pick([0.3, 0.7])));
  }
  sec ??= regular(n, r.int(22, 28));
  if (pose === "end") return { type: "prism", section: sec, length: r.int(14, 30), axis: "z", angle: r.int(20, 45) };
  if (pose === "lying") return { type: "prism", section: sec, length: r.int(28, 38), axis: "x", angle: r.int(20, 40) };
  return { type: "prism", section: sec, length: r.int(26, 34), axis: "y", angle: r.int(25, 40) };
}
function drawPyramidOnce(r: Random, n: number): Poly {
  // A wide base and a low apex, so the base's corners (hidden ones dashed) can be counted.
  const side = r.int(30, 36);
  // The base turned a little, as Edexcel draws pyramids, so no back corner hides behind a front edge.
  const base = regular(n, side, r.pick([0, 10, 15, 20, 25, -10, -15, -20]));
  return { type: "pyramid", base, height: r.int(20, 26), angle: r.pick([25, 30]) };
}
/** A readable prism or pyramid of the kind asked for, or null (draw again) if none comes after 40 tries. */
const drawPrism = (r: Random, n: number, pose: "end" | "lying" | "standing") => readableDraw(() => drawPrismOnce(r, n, pose));
const drawPyramid = (r: Random, n: number) => readableDraw(() => drawPyramidOnce(r, n));
const cuboidShape = (r: Random, cube: boolean) =>
  readableDraw((): Poly => {
    if (cube) { const a = r.int(20, 26); return { type: "prism", section: rectangle(a, a), length: a, axis: "z", angle: r.pick([35, 40]) }; }
    return { type: "prism", section: rectangle(r.int(28, 36), r.int(16, 22)), length: r.int(18, 26), axis: "z", angle: r.pick([35, 40]) };
  });
/** Wraps values round a drawn shape, or null when no readable shape came. */
const withShape = <T extends object>(shape: Poly | null, rest: T) => (shape ? { ...rest, shape } : null);

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.04-name-solid                                                                                             */

type Everyday = "cube" | "cuboid" | "cylinder" | "cone" | "sphere";
const EVERYDAY: readonly Everyday[] = ["cube", "cuboid", "cylinder", "cone", "sphere"];
type NameSolidV = { level: number; solid: Everyday; pose: "standing" | "lying" | "tall"; dims: number[] };

function everydaySpec(v: NameSolidV) {
  const [a, b, c] = v.dims;
  const turned = (turn: number) => ({ view: { type: "turned", turn, tilt: 15 }, hidden: "dashed", notToScale: false });
  const oblique = (angle: number) => ({ view: { type: "oblique", angle, scale: 0.5 }, hidden: "dashed", notToScale: false });
  const at = { x: 0, y: 0, z: 0 };
  switch (v.solid) {
    case "cube":
      return { solids: [{ id: "p", type: "prism", at, section: rectangle(a, a), length: a, axis: "z" }], settings: oblique(b) };
    case "cuboid":
      return { solids: [{ id: "p", type: "prism", at, section: rectangle(a, b), length: c, axis: "z" }], settings: oblique(v.dims[3]) };
    case "cylinder":
      return { solids: [{ id: "c", type: "cylinder", at, r: a, h: b, axis: v.pose === "lying" ? "x" : "y" }], settings: turned(v.pose === "lying" ? 35 : 0) };
    case "cone":
      return { solids: [{ id: "k", type: "cone", at, r: a, h: b, top: 0, axis: v.pose === "lying" ? "x" : "y" }], settings: turned(v.pose === "lying" ? 35 : 0) };
    case "sphere":
      return { solids: [{ id: "s", type: "sphere", at, r: a, equator: true }], settings: turned(0) };
  }
}
/** The second way: name the solid from the drawing's own parts in the solids tool (round surfaces, flat ends, corners). */
function nameFromDrawing(spec: ReturnType<typeof everydaySpec>): string {
  const s = spec.solids[0] as Record<string, unknown>;
  if (s.type === "sphere") return "sphere";
  if (s.type === "cylinder") return "cylinder";
  if (s.type === "cone") return (s.top as number) === 0 ? "cone" : "frustum";
  const built = build({ solids: [s], points: [] } as unknown as SolidsDocument);
  const pts = [...built.points.values()];
  const span = (k: "x" | "y" | "z") => r2(Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k])));
  const sizes = new Set([span("x"), span("y"), span("z")]);
  const faces = built.faces.get(s.id as string)!;
  if (faces.length !== 6 || faces.some((f) => f.ids.length !== 4)) return "another prism";
  return sizes.size === 1 ? "cube" : "cuboid";
}

export const nameSolid: QuestionFamily<NameSolidV> = {
  id: "gm2.04-name-solid",
  version: 1,
  objective: "GM2.04",
  title: "Name a cube, cuboid, cylinder, cone or sphere",
  levels: [
    { level: 1, name: "Standing as usual", adds: "A cube, cuboid, cylinder, cone or sphere drawn the usual way up." },
    { level: 2, name: "Lying down or tall", adds: "Cylinders and cones lying on their side, tall thin cuboids and cubes from another angle." },
  ],
  draw(r, level) {
    const solid = r.pick(EVERYDAY);
    if (level === 1) {
      if (solid === "cube") return { level, solid, pose: "standing", dims: [r.int(20, 26), r.pick([35, 40])] };
      if (solid === "cuboid") return { level, solid, pose: "standing", dims: [r.int(28, 36), r.int(14, 20), r.int(16, 24), r.pick([35, 40])] };
      if (solid === "sphere") return { level, solid, pose: "standing", dims: [r.int(12, 16)] };
      return { level, solid, pose: "standing", dims: [r.int(9, 12), r.int(22, 30)] };
    }
    if (solid === "sphere") return null;
    if (solid === "cube") return { level, solid, pose: "tall", dims: [r.int(18, 24), r.pick([25, 30, 45])] };
    if (solid === "cuboid") return { level, solid, pose: "tall", dims: [r.int(14, 20), r.int(30, 36), r.int(12, 18), r.pick([30, 40, 45])] };
    return { level, solid, pose: "lying", dims: [r.int(9, 12), r.int(26, 32)] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 2 && v.solid === "sphere") out.push("A sphere looks the same any way up, so it stays at level 1.");
    if (level === 1 && v.pose !== "standing") out.push("Level 1 draws each solid the usual way up.");
    if (v.solid === "cuboid") {
      const [w, h, d] = v.dims;
      if (Math.min(Math.abs(w - h), Math.abs(h - d), Math.abs(w - d)) < 4) out.push("A cuboid's three lengths differ by 4 mm or more, so it never looks like a cube.");
    }
    if ((v.solid === "cylinder" || v.solid === "cone") && v.dims[1] < 2 * v.dims[0]) out.push("Cylinders and cones are at least twice as long as their radius.");
    return out;
  },
  answer: (v) => v.solid,
  check: (v) => nameFromDrawing(everydaySpec(v)),
  key: (v) => `${v.level}|${v.solid}|${v.pose}|${v.dims.join(",")}`,
  features: (v) => ({ solid: v.solid, pose: v.pose }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [];
    if (formOf(template) === "card") items.push(text("Write down the name of this 3D shape."));
    items.push(diagram("solids", everydaySpec(v)));
    if (help === "full") items.push(text("Names: cube, cuboid, cylinder, cone, sphere."));
    if (help === "frame") items.push(text("Look for curved surfaces, a point and flat ends."));
    items.push(line("Name:", v.solid));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.04-name-prism-pyramid                                                                                     */

type PrismPyramidV = { level: number; solid: Poly };

const ppName = (s: Poly) => (s.type === "prism" ? `${ADJ[s.section.length]} prism` : PYR[s.base.length]);
/** The second way: from the tool's faces. All side faces triangles meeting at one corner: a pyramid named by its base. */
function ppFromTool(s: Poly): string {
  const { rings } = toolCounts(s);
  const counts = new Map<string, number>();
  for (const r of rings) for (const id of r) counts.set(id, (counts.get(id) ?? 0) + 1);
  const top = [...counts.entries()].find(([, c]) => c === rings.length - 1 && rings.length > 4);
  const tri = rings.filter((r) => r.length === 3).length;
  if (top || (rings.length === 4 && tri === 4)) {
    const base = rings.length - 1;
    if (base === 4) {
      // A 4-sided base: a square only if the tool's base corners give 4 equal sides and equal diagonals.
      const built = build({ solids: [polySolid(s, "q")], points: [] } as unknown as SolidsDocument);
      const ring = rings.find((r) => r.length === 4)!.map((id) => built.points.get(id)!);
      const d = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      const sides = ring.map((p, k) => d(p, ring[(k + 1) % 4]));
      const equalSides = Math.max(...sides) - Math.min(...sides) < 0.05, equalDiagonals = Math.abs(d(ring[0], ring[2]) - d(ring[1], ring[3])) < 0.05;
      return equalSides && equalDiagonals ? "square-based pyramid" : equalDiagonals ? "rectangle-based pyramid" : "4-sided-based pyramid";
    }
    return PYR[base] ?? `${base}-sided pyramid`;
  }
  const n = rings.length - 2;
  return ADJ[n] ? `${ADJ[n]} prism` : `${n}-sided prism`;
}

export const namePrismPyramid: QuestionFamily<PrismPyramidV> = {
  id: "gm2.04-name-prism-pyramid",
  version: 1,
  objective: "GM2.04",
  title: "Name a prism or a pyramid",
  levels: [
    { level: 1, name: "Prisms", adds: "A triangular, pentagonal, hexagonal or octagonal prism, its end facing you or lying along." },
    { level: 2, name: "Pyramids", adds: "A pyramid with a triangle, square, pentagon or hexagon base." },
    { level: 3, name: "Prism or pyramid", adds: "Either kind, and prisms standing on their end, so pupils decide which it is first." },
  ],
  draw(r, level) {
    const kind = level === 1 ? "prism" : level === 2 ? "pyramid" : r.pick(["prism", "pyramid"] as const);
    const pose = level === 3 ? r.pick(["end", "lying", "standing"] as const) : r.pick(["end", "lying"] as const);
    const solid = kind === "pyramid" ? drawPyramid(r, r.pick([3, 4, 5, 6])) : drawPrism(r, r.pick([3, 5, 6, 8]), pose);
    return solid ? { level, solid } : null;
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1 && v.solid.type !== "prism") out.push("Level 1 is prisms only.");
    if (level === 2 && v.solid.type !== "pyramid") out.push("Level 2 is pyramids only.");
    out.push(...unreadable(v.solid));
    if (level < 3 && v.solid.type === "prism" && v.solid.axis === "y") out.push("Prisms stand on their end only at level 3.");
    const n = cornersOf(v.solid);
    if (v.solid.type === "prism" && !ADJ[n]) out.push("A prism's end is a triangle, pentagon, hexagon or octagon (a square end is a cuboid).");
    if (v.solid.type === "pyramid" && !PYR[n]) out.push("A pyramid's base has 3 to 6 sides.");
    if (v.solid.type === "pyramid" && n === 4 && ppFromTool(v.solid) !== PYR[4]) out.push("A 4-sided base is a square (its equal-length marks say so).");
    if (v.solid.type === "pyramid" && n === 4 && !placeMarks(v.solid).clear) out.push("Each equal-length mark is at least 1.2 mm from every other edge.");
    return out;
  },
  answer: (v) => ppName(v.solid),
  check: (v) => ppFromTool(v.solid),
  key: (v) => `${v.level}|${JSON.stringify(v.solid)}`,
  features: (v) => ({ kind: v.solid.type, sides: cornersOf(v.solid), pose: v.solid.type === "prism" ? v.solid.axis : "base" }),
  card(v, template) {
    const help = helpOf(template);
    const s = v.solid, n = cornersOf(s);
    const items: Item[] = [];
    if (formOf(template) === "card") items.push(text("Write down the name of this 3D shape."));
    // A 4-sided base looks the same square or not in an oblique drawing, so a square base has equal-length marks.
    items.push(diagram("solids", polySpec(s, undefined, s.type === "pyramid" && n === 4 ? equalMarks(s) : undefined)));
    // Level 3 tests prism or pyramid, so its help does not say "end" or "base".
    const shapeOf = v.level === 3 ? "Shape of the end or base:" : s.type === "prism" ? "Shape of the end:" : "Shape of the base:";
    if (help === "full") items.push(line(shapeOf, SHAPE[n]));
    if (help !== "none") items.push(line("Prism or pyramid?", s.type));
    items.push(line("Name:", ppName(s)));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.04-name-from-words                                                                                        */

/** What each everyday solid has, in GM2.04's words only (flat surface, curved surface, a point). */
const PROPS: Record<Everyday, { flat: number; shape: string; curved: number; point: boolean }> = {
  cube: { flat: 6, shape: "square", curved: 0, point: false },
  cuboid: { flat: 6, shape: "rectangle", curved: 0, point: false },
  cylinder: { flat: 2, shape: "circle", curved: 1, point: false },
  cone: { flat: 1, shape: "circle", curved: 1, point: true },
  sphere: { flat: 0, shape: "", curved: 1, point: false },
};
type Clue = "flat" | "shape" | "curved" | "point";
const clueText = (c: Clue, p: (typeof PROPS)[Everyday]): string => {
  if (c === "flat") return p.flat === 0 ? "I have no flat surfaces." : p.flat === 1 ? "I have one flat surface." : `I have ${p.flat} flat surfaces.`;
  if (c === "shape")
    return p.shape === "circle" ? (p.flat === 1 ? "My flat surface is a circle." : "My flat surfaces are circles.") : p.shape === "square" ? "Every flat surface is a square." : "My flat surfaces are rectangles, not all squares.";
  if (c === "curved") return p.curved ? "I have one curved surface." : "I have no curved surfaces.";
  return p.point ? "I come to a point." : "I do not come to a point.";
};
/** Is a clue true of a solid (the property table read clue by clue)? */
const clueHolds = (c: Clue, about: Everyday, s: Everyday) => clueText(c, PROPS[about]) === clueText(c, PROPS[s]);

type WordsV =
  | { level: 1; solid: Everyday; clues: Clue[] }
  | { level: 2 | 3; kind: "prism" | "pyramid"; n: number; shape: string };

const PRISM_ENDS = ["triangle", "pentagon", "hexagon", "octagon"] as const;
const PYRAMID_BASES = ["triangle", "square", "rectangle", "pentagon", "hexagon", "octagon"] as const;
const SIDES: Record<string, number> = { triangle: 3, square: 4, rectangle: 4, pentagon: 5, hexagon: 6, octagon: 8 };
const ADJ_OF: Record<string, string> = { triangle: "triangular", pentagon: "pentagonal", hexagon: "hexagonal", octagon: "octagonal" };

/** A pyramid named by its base as GM2.04 and gm2.04-name-prism-pyramid do: triangular-, square-, rectangle-,
 * pentagonal-, hexagonal-, octagonal-based. */
const PYR_OF: Record<string, string> = { triangle: "triangular", square: "square", rectangle: "rectangle", pentagon: "pentagonal", hexagon: "hexagonal", octagon: "octagonal" };
const wordsName = (v: WordsV): string => {
  if (v.level === 1) return `a ${v.solid}`;
  if (v.kind === "prism") return `${ADJ_OF[v.shape]} prism`;
  return `${PYR_OF[v.shape]}-based pyramid`;
};

export const nameFromWords: QuestionFamily<WordsV> = {
  id: "gm2.04-name-from-words",
  version: 1,
  objective: "GM2.04",
  title: "Name a 3D shape from a description",
  levels: [
    { level: 1, name: "What am I?", adds: "Clues about flat surfaces, curved surfaces and a point name a cube, cuboid, cylinder, cone or sphere." },
    { level: 2, name: "End or base named", adds: "A prism's end or a pyramid's base is named (a hexagon), and pupils name the solid." },
    { level: 3, name: "Sides counted", adds: "Only the number of sides of the end or base is given, so pupils name the shape first." },
  ],
  draw(r, level) {
    if (level === 1) {
      const solid = r.pick(EVERYDAY);
      const pool: Clue[] = PROPS[solid].flat === 0 ? ["flat", "curved", "point"] : ["flat", "shape", "curved", "point"];
      return { level, solid, clues: r.shuffle(pool).slice(0, r.int(2, Math.min(3, pool.length))) };
    }
    const kind = r.pick(["prism", "pyramid"] as const);
    const shape = r.pick(kind === "prism" ? PRISM_ENDS : PYRAMID_BASES);
    return { level: level as 2 | 3, kind, n: SIDES[shape], shape };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.level === 1) {
      const fits = EVERYDAY.filter((s) => v.clues.every((c) => clueHolds(c, v.solid, s)));
      if (fits.length !== 1) out.push("The clues fit exactly one solid.");
    } else {
      if (v.kind === "prism" && v.n === 4) out.push("A prism with a 4-sided end is a cuboid.");
      if (level === 3 && v.n === 4) out.push("4 sides could be a square or a rectangle, so level 3 leaves them out.");
      if (SIDES[v.shape] !== v.n) out.push("The number of sides matches the shape.");
    }
    return out;
  },
  answer: (v) => wordsName(v),
  check(v) {
    if (v.level === 1) {
      const fits = EVERYDAY.filter((s) => v.clues.every((c) => clueHolds(c, v.solid, s)));
      return fits.length === 1 ? `a ${fits[0]}` : "no single solid";
    }
    // From the number of sides: the polygon's name, then the solid's.
    const shape = Object.entries(SIDES).find(([s, n]) => n === v.n && (v.n !== 4 || s === v.shape))![0];
    if (v.kind === "prism") return `${ADJ_OF[shape]} prism`;
    // Named from the sides by the same rule the drawn family uses (PYR), rectangle as GM2.04 Q16 words it.
    return shape === "rectangle" ? "rectangle-based pyramid" : shape === "octagon" ? "octagonal-based pyramid" : PYR[v.n];
  },
  key: (v) => (v.level === 1 ? `1|${v.solid}|${[...v.clues].sort().join(",")}` : `${v.level}|${v.kind}|${v.shape}`),
  features: (v): Features => (v.level === 1 ? { solid: v.solid, clues: v.clues.length } : { kind: v.kind, sides: v.n }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [];
    if (v.level === 1) {
      items.push(text(`I am a 3D shape. ${v.clues.map((c) => clueText(c, PROPS[v.solid])).join(" ")}`), text("What am I?"));
      if (help === "full") items.push(text("Names: cube, cuboid, cylinder, cone, sphere."));
      items.push(line("", wordsName(v)));
      return card(items);
    }
    const a = v.kind === "prism" ? "an end" : "a base";
    const what = v.level === 2 ? `${a} that is ${v.shape === "octagon" ? "an" : "a"} ${v.shape}` : `${a} with ${v.n} sides`;
    const note = v.level === 3 && v.n === 8 ? "An 8-sided shape is an octagon. " : "";
    items.push(text(`${note}A ${v.kind} has ${what}.`));
    if (formOf(template) === "card") items.push(text(`Write down the name of the ${v.kind}.`));
    if (help === "full") items.push(text(v.kind === "prism" ? "Name a prism by the shape of its end." : "Name a pyramid by the shape of its base."));
    if (help === "frame" && v.level === 3) items.push(line(v.kind === "prism" ? "Shape of the end:" : "Shape of the base:", v.shape));
    items.push(line("", wordsName(v)));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.05-vertex-edge-face                                                                                       */

type VefSolid = "cube" | "cuboid" | "triangular prism" | "square-based pyramid";
type Asked = { kind: "vertex" | "edge" | "face"; ids: string[] };
type VefV = { level: number; solid: VefSolid; shape: Poly; letters: string[]; asked: Asked[] };

/** Letter runs, never I or O (read as 1 and 0). */
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const vefIds = (s: Poly) => (s.type === "prism" ? [...s.section.map((_, k) => `p${k + 1}`), ...s.section.map((_, k) => `pb${k + 1}`)] : [...s.base.map((_, k) => `q${k + 1}`), "qt"]);
/** The topology by hand: a prism's two end rings and joining lines, a pyramid's base ring and lines to the apex. */
function handTopology(s: Poly): { edges: string[][]; faces: string[][] } {
  const n = cornersOf(s);
  const at = (k: number) => (k % n) + 1;
  if (s.type === "prism") {
    const f = (k: number) => `p${at(k)}`, b = (k: number) => `pb${at(k)}`;
    const edges = Array.from({ length: n }, (_, k) => [[f(k), f(k + 1)], [b(k), b(k + 1)], [f(k), b(k)]]).flat();
    const faces = [Array.from({ length: n }, (_, k) => f(k)), Array.from({ length: n }, (_, k) => b(k)), ...Array.from({ length: n }, (_, k) => [f(k), f(k + 1), b(k + 1), b(k)])];
    return { edges, faces };
  }
  const f = (k: number) => `q${at(k)}`;
  const edges = Array.from({ length: n }, (_, k) => [[f(k), f(k + 1)], [f(k), "qt"]]).flat();
  const faces = [Array.from({ length: n }, (_, k) => f(k)), ...Array.from({ length: n }, (_, k) => [f(k), f(k + 1), "qt"])];
  return { edges, faces };
}
/** A ring of letters read the way that comes first in the alphabet, from any start, either way round. */
function ringName(ring: string[]): string {
  const out: string[] = [];
  for (let k = 0; k < ring.length; k++) {
    const turn = [...ring.slice(k), ...ring.slice(0, k)];
    out.push(turn.join(""), [turn[0], ...turn.slice(1).reverse()].join(""));
  }
  return out.sort()[0];
}
const letterOf = (v: VefV) => new Map(vefIds(v.shape).map((id, k) => [id, v.letters[k]]));
const askedName = (v: VefV, a: Asked) => {
  const L = letterOf(v);
  const ls = a.ids.map((id) => L.get(id)!);
  return a.kind === "face" ? ringName(ls) : a.kind === "edge" ? [...ls].sort().join("") : ls[0];
};
const ARTICLE = { vertex: "a vertex", edge: "an edge", face: "a face" } as const;

export const vertexEdgeFace: QuestionFamily<VefV> = {
  id: "gm2.05-vertex-edge-face",
  version: 1,
  objective: "GM2.05",
  title: "Vertex, edge or face from letters on a solid",
  levels: [
    { level: 1, name: "Cubes and cuboids", adds: "A lettered cube or cuboid: one vertex, one edge and one face to name." },
    { level: 2, name: "Prisms and pyramids", adds: "A triangular prism or a square-based pyramid, where faces have three letters too." },
  ],
  draw(r, level) {
    const solid: VefSolid = level === 1 ? r.pick(["cube", "cuboid"] as const) : r.pick(["triangular prism", "square-based pyramid"] as const);
    const shape =
      solid === "cube" || solid === "cuboid" ? cuboidShape(r, solid === "cube")
      : solid === "triangular prism" ? drawPrism(r, 3, r.pick(["end", "lying"] as const))
      : drawPyramid(r, 4);
    if (!shape) return null;
    const ids = vefIds(shape);
    let letters: string[];
    if (shape.type === "pyramid") {
      const start = r.pick([0, 4, 8, 13]);
      letters = [...ALPHA.slice(start, start + 4).split(""), r.pick(["V", "T", "E"].filter((x) => !ALPHA.slice(start, start + 4).includes(x)))];
    } else {
      const start = r.int(0, ALPHA.length - ids.length);
      letters = ALPHA.slice(start, start + ids.length).split("");
    }
    const topo = handTopology(shape);
    const asked: Asked[] = r.shuffle([
      { kind: "vertex" as const, ids: [r.pick(ids)] },
      { kind: "edge" as const, ids: r.pick(topo.edges) },
      { kind: "face" as const, ids: r.pick(topo.faces) },
    ]);
    return { level, solid, shape, letters, asked };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if ((level === 1) !== (v.solid === "cube" || v.solid === "cuboid")) out.push("Level 1 is cubes and cuboids; level 2 prisms and pyramids.");
    out.push(...unreadable(v.shape));
    if (new Set(v.letters).size !== v.letters.length) out.push("Every corner has its own letter.");
    const L = letterOf(v);
    const used = new Set(v.asked.flatMap((a) => a.ids));
    if (used.size < v.asked.reduce((s, a) => s + a.ids.length, 0) - 2) out.push("The three things asked are spread over the solid.");
    const [vx, ed] = [v.asked.find((a) => a.kind === "vertex")!, v.asked.find((a) => a.kind === "edge")!];
    if (ed.ids.includes(vx.ids[0])) out.push("The vertex asked is not an end of the edge asked.");
    if (v.asked.some((a) => a.ids.some((id) => !L.has(id)))) out.push("Every letter asked is on the drawing.");
    return out;
  },
  answer: (v) => v.asked.map((a) => `${askedName(v, a)}: ${ARTICLE[a.kind]}`).join("; "),
  // The second way: classify each set of letters from the solids tool's own faces (a face ring, two corners next to
  // each other in a ring, a corner).
  check(v) {
    const { rings } = toolCounts(v.shape);
    const L = letterOf(v);
    const name = (ids: string[]) => ids.map((id) => L.get(id)!);
    return v.asked
      .map((a) => {
        const ls = name(a.ids);
        let kind = "nothing";
        if (a.ids.length === 1 && rings.some((r) => r.includes(a.ids[0]))) kind = "vertex";
        else if (a.ids.length === 2 && rings.some((r) => r.some((x, k) => [x, r[(k + 1) % r.length]].sort().join() === [...a.ids].sort().join()))) kind = "edge";
        else if (a.ids.length >= 3 && rings.some((r) => ringName(name(r)) === ringName(ls))) kind = "face";
        const shown = kind === "face" ? ringName(ls) : kind === "edge" ? [...ls].sort().join("") : ls.join("");
        return `${shown}: ${kind === "nothing" ? "nothing" : ARTICLE[kind as Asked["kind"]]}`;
      })
      .join("; ");
  },
  key: (v) => `${v.level}|${v.solid}|${JSON.stringify(v.shape)}|${v.letters.join("")}|${v.asked.map((a) => askedName(v, a)).join(",")}`,
  features: (v) => ({ solid: v.solid, first: v.asked[0].kind, faceLetters: v.asked.find((a) => a.kind === "face")!.ids.length }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [];
    if (formOf(template) === "card") items.push(text(`Here is a ${v.solid} ${lit(v.letters.join(""))}. Write vertex, edge or face.`));
    items.push(diagram("solids", polySpec(v.shape, vefIds(v.shape).map((id, k) => ({ id, text: v.letters[k] })))));
    if (help === "full") items.push(text("1 letter: vertex. 2 letters joined by a line: edge. 3 or more round a flat surface: face."));
    if (help === "frame") items.push(text("Count the letters. Are they joined by a line, or round a flat surface?"));
    for (const a of v.asked) items.push(line(`${lit(askedName(v, a))} is`, ARTICLE[a.kind]));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.05-count-faces-edges-vertices                                                                             */

type CountV = { level: number; shape: Poly };
const fevText = (c: { F: number; E: number; V: number }) => `Faces: ${c.F}, Edges: ${c.E}, Vertices: ${c.V}`;

export const countFaces: QuestionFamily<CountV> = {
  id: "gm2.05-count-faces-edges-vertices",
  version: 1,
  objective: "GM2.05",
  title: "Count the faces, edges and vertices of a solid",
  levels: [
    { level: 1, name: "Cuboids and triangular prisms", adds: "Cubes, cuboids and triangular prisms, hidden edges dashed." },
    { level: 2, name: "Other prisms", adds: "Pentagonal, hexagonal and octagonal prisms: more of everything to count." },
    { level: 3, name: "Pyramids", adds: "Pyramids, where the apex is one more vertex and the edges meet there." },
  ],
  draw(r, level) {
    if (level === 3) return withShape(drawPyramid(r, r.pick([3, 4, 5, 6])), { level });
    if (level === 2) return withShape(drawPrism(r, r.pick([5, 6, 8]), r.pick(["end", "end", "lying"] as const)), { level });
    const k = r.pick(["cube", "cuboid", "tri", "tri"] as const);
    return withShape(k === "tri" ? drawPrism(r, 3, r.pick(["end", "lying"] as const)) : cuboidShape(r, k === "cube"), { level });
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const n = cornersOf(v.shape);
    if (level === 1 && !(v.shape.type === "prism" && (n === 3 || n === 4))) out.push("Level 1 is cuboids and triangular prisms.");
    if (level === 2 && !(v.shape.type === "prism" && n >= 5)) out.push("Level 2 is prisms with 5 or more sides to the end.");
    if (level === 3 && v.shape.type !== "pyramid") out.push("Level 3 is pyramids.");
    out.push(...unreadable(v.shape));
    return out;
  },
  answer: (v) => fevText(ruleCounts(v.shape.type, cornersOf(v.shape))),
  check: (v) => fevText(toolCounts(v.shape)),
  key: (v) => `${v.level}|${JSON.stringify(v.shape)}`,
  features: (v) => ({ kind: v.shape.type, sides: cornersOf(v.shape), pose: v.shape.type === "prism" ? v.shape.axis : "base" }),
  card(v, template) {
    const help = helpOf(template);
    const s = v.shape, n = cornersOf(s), c = ruleCounts(s.type, n);
    const items: Item[] = [];
    if (formOf(template) === "card") items.push(text("Write the number of faces, edges and vertices."));
    items.push(diagram("solids", polySpec(s)));
    if (help === "full")
      items.push(text(s.type === "prism" ? "Edges: the two ends, then the joining lines. Vertices: the two ends." : "Edges: round the base, then up to the apex. Vertices: the base and the apex."));
    if (help === "frame")
      items.push(s.type === "prism"
        ? frame([{ before: "ends", answer: `${n} + ${n}` }, { before: "+ joining", answer: String(n) }], "Edges:")
        : frame([{ before: "base", answer: String(n) }, { before: "+ to apex", answer: String(n) }], "Edges:"));
    items.push(line("Faces:", String(c.F)), line("Edges:", String(c.E)), line("Vertices:", String(c.V)));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.06-check-euler                                                                                            */

type EulerShape = "regular" | "L" | "T" | "U" | "cross" | "house";
type CheckEulerV = { level: number; shape: Poly; end: EulerShape };
const eulerName = (v: CheckEulerV) => {
  const n = cornersOf(v.shape);
  if (v.shape.type === "pyramid") return n === 3 ? "Tetrahedron (triangular-based pyramid)" : PYR[n][0].toUpperCase() + PYR[n].slice(1);
  if (v.end !== "regular") return `${v.end[0].toUpperCase()}${v.end.slice(1)}-shaped prism`;
  return n === 4 ? "Cuboid" : `${ADJ[n][0].toUpperCase()}${ADJ[n].slice(1)} prism`;
};
const eulerAnswer = (c: { F: number; E: number; V: number }) => `F = ${c.F}, V = ${c.V}, F + V − 2 = ${c.F + c.V - 2}, E = ${c.E}`;

export const checkEuler: QuestionFamily<CheckEulerV> = {
  id: "gm2.06-check-euler",
  version: 1,
  objective: "GM2.06",
  title: "Check Euler's formula for a solid",
  levels: [
    { level: 1, name: "Prisms", adds: "Cuboids and triangular, pentagonal, hexagonal and octagonal prisms." },
    { level: 2, name: "Pyramids", adds: "Pyramids: the apex is one vertex and the base one face." },
    { level: 3, name: "Prisms with new ends", adds: "Prisms with an L, T, U, cross or house-shaped end, shapes pupils have not met." },
  ],
  draw(r, level) {
    if (level === 2) return withShape(drawPyramid(r, r.pick([3, 4, 5, 6])), { level, end: "regular" as const });
    if (level === 1) {
      const n = r.pick([3, 4, 5, 6, 8]);
      return withShape(n === 4 ? cuboidShape(r, false) : drawPrism(r, n, r.pick(["end", "lying"] as const)), { level, end: "regular" as const });
    }
    // One end in four has 8 corners (T or U), so no answer stands out.
    const end = r.pick(["L", "L", "T", "U", "cross", "cross", "house", "house"] as const);
    const shape = readableDraw((): Poly => {
      const t = r.pick([8, 10]);
      const section =
        end === "L" ? L_END(r.int(24, 30), r.int(24, 30), t)
        : end === "T" ? T_END(r.int(28, 32), r.int(24, 30), r.pick([10, 12]), t)
        : end === "U" ? U_END(r.int(26, 32), r.int(20, 26), t)
        : end === "cross" ? CROSS_END(r.pick([26, 28, 30]), r.pick([8, 10]))
        : HOUSE_END(r.pick([22, 24, 26]), r.int(14, 18), r.int(8, 12));
      return { type: "prism", section, length: r.int(16, 40), axis: "z", angle: r.int(25, 45) };
    });
    return withShape(shape, { level, end });
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1 && !(v.shape.type === "prism" && v.end === "regular")) out.push("Level 1 is prisms with regular ends and cuboids.");
    if (level === 2 && v.shape.type !== "pyramid") out.push("Level 2 is pyramids.");
    if (level === 3 && v.end === "regular") out.push("Level 3 is L, T, U, cross and house-shaped ends.");
    out.push(...unreadable(v.shape));
    return out;
  },
  answer: (v) => eulerAnswer(ruleCounts(v.shape.type, cornersOf(v.shape))),
  check: (v) => eulerAnswer(toolCounts(v.shape)),
  key: (v) => `${v.level}|${JSON.stringify(v.shape)}`,
  features: (v) => ({ kind: v.shape.type, end: v.end, sides: cornersOf(v.shape) }),
  card(v, template) {
    const help = helpOf(template);
    const s = v.shape, n = cornersOf(s), c = ruleCounts(s.type, n);
    const items: Item[] = [];
    if (formOf(template) === "card") items.push(text("Check Euler’s formula for this solid."));
    items.push(diagram("solids", polySpec(s)));
    let words = `**${eulerName(v)}.**`;
    if (v.end !== "regular") words += ` This prism has ${v.end === "L" ? "an" : "a"} ${v.end}-shaped end. It is a shape you have not met before.`;
    if (help === "full")
      words += s.type === "prism" ? ` Faces: 2 ends and ${n} rectangles. Vertices: ${n} on each end.` : ` Faces: 1 base and ${n} triangles. Vertices: ${n} on the base and 1 on top.`;
    items.push(besideText(words));
    items.push(frame([{ before: "*F* =", answer: String(c.F) }, { before: "*V* =", answer: String(c.V) }]));
    items.push(frame([{ before: `${FV2} =`, answer: String(c.F + c.V - 2) }, { before: "*E* =", answer: String(c.E) }]));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.06-euler-missing                                                                                          */

/** A real solid's counts: an n-sided prism or pyramid, a double pyramid or a regular solid (octahedron and so on). */
type Real = { kind: "prism" | "pyramid" | "bipyramid" | "platonic"; n: number };
const PLATONIC: Record<number, { F: number; V: number; E: number }> = {
  8: { F: 8, V: 6, E: 12 },
  12: { F: 12, V: 20, E: 30 },
  20: { F: 20, V: 12, E: 30 },
};
/** The counts by building each solid's corners and edges one by one (the second way). */
function countReal(s: Real): { F: number; V: number; E: number } {
  if (s.kind === "platonic") return PLATONIC[s.n];
  const n = s.n;
  if (s.kind === "prism") return { F: 2 + n, V: n + n, E: n + n + n };
  if (s.kind === "pyramid") return { F: 1 + n, V: n + 1, E: n + n };
  return { F: n + n, V: n + 2, E: n + n + n };
}
/** Real solids with every number under 40, one for each different (F, V, E). */
const REAL_SOLIDS: Real[] = (() => {
  const all: Real[] = [
    ...Array.from({ length: 10 }, (_, k) => ({ kind: "prism" as const, n: k + 3 })),
    ...Array.from({ length: 10 }, (_, k) => ({ kind: "pyramid" as const, n: k + 3 })),
    ...Array.from({ length: 7 }, (_, k) => ({ kind: "bipyramid" as const, n: k + 3 })),
    { kind: "platonic", n: 8 },
    { kind: "platonic", n: 12 },
    { kind: "platonic", n: 20 },
  ];
  const seen = new Set<string>();
  return all.filter((s) => {
    const c = countReal(s), k = `${c.F},${c.V},${c.E}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
})();
type MissingV = { level: number; solid: Real; F: number; V: number; E: number };
const LETTER = ["E", "V", "F"] as const;
const missingOf = (level: number) => LETTER[level - 1];

export const eulerMissing: QuestionFamily<MissingV> = {
  id: "gm2.06-euler-missing",
  version: 1,
  objective: "GM2.06",
  title: "Use F + V − 2 = E to find a missing number",
  levels: [
    { level: 1, name: "Find E", adds: "Faces and vertices given: substitute and work out the edges." },
    { level: 2, name: "Find V", adds: "Faces and edges given: the missing number is in the middle of the formula." },
    { level: 3, name: "Find F", adds: "Vertices and edges given: the missing number comes first." },
  ],
  draw(r, level) {
    // Each different set of numbers is equally likely, so common ones (12 edges) do not stand out.
    const solid = r.pick(REAL_SOLIDS);
    return { level, solid, ...countReal(solid) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.F + v.V - 2 !== v.E) out.push("The numbers are a real solid's, so they fit the formula.");
    if (Math.max(v.F, v.V, v.E) >= 40) out.push("Every number is under 40.");
    return out;
  },
  answer: (v) => String(v.level === 1 ? v.F + v.V - 2 : v.level === 2 ? v.E - v.F + 2 : v.E - v.V + 2),
  check: (v) => String(countReal(v.solid)[missingOf(v.level)]),
  key: (v) => `${v.level}|${v.F},${v.V},${v.E}`,
  features: (v) => ({ solid: v.solid.kind, size: v.E > 20 ? "big" : "small" }),
  card(v, template) {
    const help = helpOf(template);
    const m = missingOf(v.level);
    const given = m === "E" ? `${v.F} faces and ${v.V} vertices` : m === "V" ? `${v.F} faces and ${v.E} edges` : `${v.V} vertices and ${v.E} edges`;
    const what = { E: "edges", V: "vertices", F: "faces" }[m];
    const items: Item[] = [];
    items.push(text3(formOf(template) === "card" ? `A solid has ${given}. Use Euler’s formula to work out how many ${what} it has.` : `A solid has ${given}. How many ${what} does it have?`));
    const sub = m === "E" ? `${v.F} + ${v.V} − 2 = *E*` : m === "V" ? `${v.F} + *V* − 2 = ${v.E}` : `*F* + ${v.V} − 2 = ${v.E}`;
    if (help === "full") items.push(text(sub.replace(/ /g, NB)));
    if (help === "frame") items.push(text(EULER));
    const ans = v.level === 1 ? v.F + v.V - 2 : v.level === 2 ? v.E - v.F + 2 : v.E - v.V + 2;
    items.push(working(14), line(`*${m}* =`, String(ans)));
    return card(items);
  },
  checkTemplate: checkA4Template,
};
/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.06-prism-pyramid-counts                                                                                   */

type SidesV = { level: number; kind: "prism" | "pyramid"; n: number };

export const prismPyramidCounts: QuestionFamily<SidesV> = {
  id: "gm2.06-prism-pyramid-counts",
  version: 1,
  objective: "GM2.06",
  title: "Faces, vertices and edges from the number of sides",
  levels: [
    { level: 1, name: "Prism from its end", adds: "The number of sides of a prism's end is given: count faces and vertices, then use the formula for the edges." },
    { level: 2, name: "Pyramid from its base", adds: "The number of sides of a pyramid's base is given: one face and one vertex more than the base has sides." },
    { level: 3, name: "Work backwards from the edges", adds: "Only the number of edges is given: find the sides of the end or base, then the faces and vertices." },
  ],
  draw(r, level) {
    const kind = level === 1 ? "prism" : level === 2 ? "pyramid" : r.pick(["prism", "pyramid"] as const);
    return { level, kind, n: kind === "prism" ? r.int(3, 12) : r.int(3, 15) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.n < 3) out.push("An end or base has at least 3 sides.");
    const c = ruleCounts(v.kind, v.n);
    if (Math.max(c.F, c.V, c.E) >= 40) out.push("Every number is under 40.");
    if (level < 3 && v.n === 4 && v.kind === "prism") out.push("A prism with a 4-sided end is a cuboid, met in GM2.05.");
    return out;
  },
  answer(v) {
    const c = ruleCounts(v.kind, v.n);
    return v.level === 3 ? `${v.n} sides, F = ${c.F}, V = ${c.V}` : `F = ${c.F}, V = ${c.V}, E = ${c.E}`;
  },
  check(v) {
    // Faces and vertices by counting what the solid is made of; E by Euler's formula (as the card asks); the sides
    // in level 3 by dividing the edges among the end's sides.
    const F = v.kind === "prism" ? v.n + 2 : v.n + 1;
    const V = v.kind === "prism" ? v.n * 2 : v.n + 1;
    if (v.level !== 3) return `F = ${F}, V = ${V}, E = ${F + V - 2}`;
    const E = F + V - 2;
    const sides = v.kind === "prism" ? E / 3 : E / 2;
    return `${sides} sides, F = ${F}, V = ${V}`;
  },
  key: (v) => `${v.level}|${v.kind}|${v.n}`,
  features: (v) => ({ kind: v.kind, size: v.n > 6 ? "big" : "small" }),
  card(v, template) {
    const help = helpOf(template);
    const c = ruleCounts(v.kind, v.n);
    const part = (t: string, its: Item[]) => ({ type: "part", text: t.replace(/ (\S+) (\S+)$/, `${NB}$1${NB}$2`), items: its }) as unknown as Item;
    const items: Item[] = [];
    const end = v.kind === "prism" ? "an end" : "a base";
    if (v.level < 3) {
      items.push(text(`A ${v.kind} has ${end} with ${v.n} sides.`));
      if (help === "full") items.push(text(v.kind === "prism" ? "Faces: the 2 ends and a rectangle for each side." : "Faces: the base and a triangle for each side."));
      if (help === "frame")
        items.push(v.kind === "prism" ? frame([{ before: "Faces: 2 ends +", answer: String(v.n) }, { before: "=", answer: String(c.F) }]) : frame([{ before: "Faces: 1 base +", answer: String(v.n) }, { before: "=", answer: String(c.F) }]));
      items.push(
        part(`How many faces does the ${v.kind} have?`, [line("*F* =", String(c.F))]),
        part(`How many vertices does the ${v.kind} have?`, [line("*V* =", String(c.V))]),
        part("Use Euler’s formula to work out the number of edges.", [working(8), line("*E* =", String(c.E))]),
      );
      return card(items);
    }
    items.push(text(`A ${v.kind} has ${c.E} edges.`));
    if (help === "full") items.push(text(v.kind === "prism" ? "Each side of the end gives 3 edges: one on each end and one joining." : "Each side of the base gives 2 edges: one on the base and one to the apex."));
    items.push(
      part(`How many sides does its ${v.kind === "prism" ? "end" : "base"} have?`, [working(10), line("", String(v.n))]),
      part(`How many faces and vertices does the ${v.kind} have?`, [working(8), frame([{ before: "*F* =", answer: String(c.F) }, { before: "*V* =", answer: String(c.V) }])]),
    );
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* Nets                                                                                                          */

const netSpec = (nets: unknown[]) => ({ nets, grid: "squares", unitCm: 0.5 });

/* gm2.07-name-net ---------------------------------------------------------------------------------------------- */

type NetSolid = "cube" | "cuboid" | "triangular prism" | "square-based pyramid" | "tetrahedron" | "cylinder";
type NameNetV = { level: number; solid: NetSolid; preset: Preset };
const NET_SHAPES: Record<NetSolid, { faces?: number; shapes: string }> = {
  cube: { faces: 6, shapes: "6 squares" },
  cuboid: { faces: 6, shapes: "6 rectangles" },
  "triangular prism": { faces: 5, shapes: "3 rectangles and 2 triangles" },
  "square-based pyramid": { faces: 5, shapes: "1 square and 4 triangles" },
  tetrahedron: { faces: 4, shapes: "4 triangles" },
  cylinder: { shapes: "1 rectangle and 2 circles" },
};
/** The second way: name the solid from the faces the nets tool draws (circles, squares, other rectangles, triangles). */
function solidFromNet(p: Preset): string {
  const faces = presetFaces(p);
  let circles = 0, squares = 0, rects = 0, tris = 0, other = 0;
  for (const f of faces) {
    if (f.arcs?.length) { circles++; continue; }
    const r = asRect(f.points);
    if (r) { if (Math.abs(r.x1 - r.x0 - (r.y1 - r.y0)) < 1e-6) squares++; else rects++; }
    else if (f.points.length === 3) tris++;
    else other++;
  }
  if (other) return "not one of these";
  if (circles === 2 && rects + squares === 1 && !tris) return "cylinder";
  if (faces.length === 6 && squares === 6) return "cube";
  if (faces.length === 6 && rects + squares === 6) return "cuboid";
  if (tris === 2 && rects + squares === 3) return "triangular prism";
  if (tris === 4 && squares === 1) return "square-based pyramid";
  if (tris === 4 && faces.length === 4) return "tetrahedron";
  return "not one of these";
}
/** A net's printed width in grid squares (the nets tool keeps one square of margin each side). */
function netWidth(p: Preset): { w: number; h: number } {
  const pts = presetFaces(p).flatMap((f) => f.points);
  const faces = presetFaces(p);
  let maxX = Math.max(...pts.map((q) => q[0])), maxY = Math.max(...pts.map((q) => q[1]));
  for (const f of faces) for (const a of f.arcs ?? []) {
    const rr = Math.hypot(f.points[0][0] - a.centre[0], f.points[0][1] - a.centre[1]);
    maxX = Math.max(maxX, a.centre[0] + rr); maxY = Math.max(maxY, a.centre[1] + rr);
  }
  return { w: maxX + 1, h: maxY + 1 };
}

export const nameNet: QuestionFamily<NameNetV> = {
  id: "gm2.07-name-net",
  version: 1,
  objective: "GM2.07",
  title: "Which solid does this net make?",
  levels: [
    { level: 1, name: "Boxes and prisms", adds: "Nets of cubes, cuboids and triangular prisms." },
    { level: 2, name: "Pyramids and cylinders", adds: "Nets of square-based pyramids, tetrahedrons and cylinders: triangles that meet at a point, and circles." },
  ],
  draw(r, level) {
    const solid: NetSolid = level === 1 ? r.pick(["cube", "cuboid", "triangular prism"] as const) : r.pick(["square-based pyramid", "tetrahedron", "cylinder"] as const);
    let preset: Preset;
    if (solid === "cube") preset = { type: "cube", net: r.int(1, 11), side: 2 };
    else if (solid === "cuboid") { const [a, b, c] = r.shuffle([1, 2, 3, 4]).slice(0, 3); preset = { type: "cuboid", length: a, width: b, height: c }; }
    else if (solid === "triangular prism") { const [a, b] = r.pick([[3, 4], [4, 3], [2, 4], [4, 2]] as const); preset = { type: "triangular-prism", a, b, length: r.pick([2, 3, 5].filter((x) => x !== a && x !== b)) }; }
    else if (solid === "square-based pyramid") preset = { type: "square-pyramid", base: r.int(2, 4), slant: r.int(2, 5) };
    else if (solid === "tetrahedron") preset = { type: "tetrahedron", side: r.int(2, 5) };
    else preset = { type: "cylinder", radius: r.pick([1, 1.5, 2]), height: r.int(2, 5) };
    return { level, solid, preset };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const one = ["cube", "cuboid", "triangular prism"].includes(v.solid);
    if ((level === 1) !== one) out.push("Level 1 is cubes, cuboids and prisms; level 2 pyramids, tetrahedrons and cylinders.");
    const p = v.preset;
    if (p.type === "square-pyramid" && p.slant <= p.base / 2 + 0.5) out.push("The triangles are tall enough to meet at a point.");
    if (p.type === "triangular-prism" && Math.abs(Math.hypot(p.a, p.b) - p.length) < 0.6) out.push("No rectangle of the prism looks like a square.");
    if (p.type === "cuboid" && new Set([p.length, p.width, p.height]).size < 3) out.push("A cuboid's three lengths differ, so no face is a square.");
    const { w, h } = netWidth(p);
    if (w > 15 || h > 15) out.push("The net fits a card: at most 15 squares across and down.");
    return out;
  },
  answer: (v) => v.solid,
  check: (v) => solidFromNet(v.preset),
  key: (v) => `${v.level}|${JSON.stringify(v.preset)}`,
  features: (v) => ({ solid: v.solid }),
  card(v, template) {
    const help = helpOf(template);
    const s = NET_SHAPES[v.solid];
    const items: Item[] = [];
    if (formOf(template) === "card") items.push(text("Which solid does this net make?"));
    items.push(diagram("nets", netSpec([{ preset: v.preset }])));
    if (help !== "none" && s.faces) items.push(stacked("Faces:", String(s.faces)));
    if (help === "full") items.push(stacked("Shapes:", s.shapes));
    items.push(stacked("Solid:", v.solid));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* Cube nets: cells, symmetry and folding by rolling a cube --------------------------------------------------- */

type Cells = Pt[];
/** Cells moved to start at column 0, row 0, in reading order (row by row, left to right). */
function normal(cells: readonly Pt[]): Cells {
  const mx = Math.min(...cells.map((c) => c[0])), my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]): Pt => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
const cellsKey = (cells: readonly Pt[]) => normal(cells).map((c) => c.join(",")).join(";");
/** The eight turns and flips of an arrangement of squares. */
function symmetries(cells: readonly Pt[]): Cells[] {
  const out: Cells[] = [];
  for (let t = 0; t < 8; t++) {
    out.push(normal(cells.map(([x, y]): Pt => {
      let p: Pt = [x, y];
      for (let k = 0; k < t % 4; k++) p = [-p[1], p[0]];
      return t >= 4 ? [-p[0], p[1]] : p;
    })));
  }
  return out;
}
const CUBE_NET_KEYS = new Set(CUBE_NETS.flatMap((n) => symmetries(n).map(cellsKey)));
/** The first way: a cube net is one of the eleven, turned or flipped. */
const isCubeNetByList = (cells: readonly Pt[]) => CUBE_NET_KEYS.has(cellsKey(cells));
/** The second way: the nets tool folds the squares (null when they cannot fold to a cube). */
const toolFold = (cells: readonly Pt[]) => {
  const f = foldBox(squaresNet(cells, 1));
  return f && f.ok && f.solid === "cube" ? f : null;
};
/**
 * Rolls a cube across the squares from the first one, as if the net were folded round it: each square gets the face
 * of the cube that lies on it. Returns the cube face (0 bottom, 1 top, 2 north, 3 south, 4 east, 5 west) of each
 * square, or null if two squares get the same face (it does not fold to a cube).
 */
function rollFaces(cells: readonly Pt[]): number[] | null {
  type O = [number, number, number, number, number, number]; // which cube face is bottom, top, north, south, east, west
  const start: O = [0, 1, 2, 3, 4, 5];
  const roll = (o: O, dx: number, dy: number): O => {
    const [b, t, n, s, e, w] = o;
    if (dx === 1) return [e, w, n, s, t, b];
    if (dx === -1) return [w, e, n, s, b, t];
    if (dy === 1) return [s, n, b, t, e, w]; // rows go down the page: roll south
    return [n, s, t, b, e, w];
  };
  const at = new Map<string, O>([[cells[0].join(","), start]]);
  const queue = [cells[0]];
  const has = new Set(cells.map((c) => c.join(",")));
  while (queue.length) {
    const c = queue.shift()!;
    const o = at.get(c.join(","))!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${c[0] + dx},${c[1] + dy}`;
      if (has.has(k) && !at.has(k)) { at.set(k, roll(o, dx, dy)); queue.push([c[0] + dx, c[1] + dy]); }
    }
  }
  if (at.size !== cells.length) return null;
  const faces = cells.map((c) => at.get(c.join(","))![0]);
  return new Set(faces).size === faces.length ? faces : null;
}
const OPP = [1, 0, 3, 2, 5, 4];
/** Squares in a straight line of three with square i at one end: the far end of each. */
function lineOfThree(cells: readonly Pt[], i: number): number[] {
  const idx = (x: number, y: number) => cells.findIndex((c) => c[0] === x && c[1] === y);
  const [x, y] = cells[i];
  const out: number[] = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (idx(x + dx, y + dy) >= 0 && idx(x + 2 * dx, y + 2 * dy) >= 0) out.push(idx(x + 2 * dx, y + 2 * dy));
  }
  return out;
}
/** Six joined squares grown at random from one (any hexomino, net or not). */
function growSix(r: Random): Cells {
  const cells: Pt[] = [[0, 0]];
  while (cells.length < 6) {
    const c = r.pick(cells);
    const [dx, dy] = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    const p: Pt = [c[0] + dx, c[1] + dy];
    if (!cells.some((q) => q[0] === p[0] && q[1] === p[1])) cells.push(p);
  }
  return normal(cells);
}
const size = (cells: readonly Pt[]) => ({ w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1 });
/** One of the eleven cube nets, turned or flipped at random. */
const randomCubeNet = (r: Random, which?: number) => r.pick(symmetries(CUBE_NETS[which ?? r.int(0, 10)]));

/* gm2.07-cube-net ---------------------------------------------------------------------------------------------- */

type CubeNetV = { level: number; options: Cells[]; odd: number };
const CAPTIONS = ["A", "B", "C"];

export const cubeNet: QuestionFamily<CubeNetV> = {
  id: "gm2.07-cube-net",
  version: 1,
  objective: "GM2.07",
  title: "Is it a net of a cube?",
  levels: [
    { level: 1, name: "Which is a net", adds: "Three arrangements of six squares; only one folds to make a cube." },
    { level: 2, name: "Which is not a net", adds: "Two of the three are cube nets, so pupils must fold all three in their heads." },
  ],
  draw(r, level) {
    const odd = r.int(0, 2);
    const options: Cells[] = [];
    let used = 0;
    for (let k = 0; k < 3; k++) {
      // The three side by side are at most 8 squares across in all, so they fit a half-page card at 5 mm squares.
      const maxW = Math.min(3, 8 - used - 2 * (2 - k));
      const wantNet = level === 1 ? k === odd : k !== odd;
      let c: Cells | null = null;
      for (let t = 0; t < 200 && !c; t++) {
        const cand = wantNet ? randomCubeNet(r) : growSix(r);
        const s = size(cand);
        if (isCubeNetByList(cand) === wantNet && s.w <= maxW && s.h <= 5) c = cand;
      }
      if (!c) return null;
      used += size(c).w;
      options.push(c);
    }
    return { level, options, odd };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const nets = v.options.map(isCubeNetByList);
    const count = nets.filter(Boolean).length;
    if (level === 1 && (count !== 1 || !nets[v.odd])) out.push("Exactly one arrangement is a cube net.");
    if (level === 2 && (count !== 2 || nets[v.odd])) out.push("Exactly one arrangement is not a cube net.");
    if (new Set(v.options.map(cellsKey)).size < 3) out.push("The three arrangements are different.");
    if (new Set(v.options.map((o) => symmetries(o).map(cellsKey).sort()[0])).size < 3) out.push("No arrangement is another one turned or flipped.");
    if (v.options.some((o) => size(o).w > 3 || size(o).h > 5) || v.options.reduce((a, o) => a + size(o).w, 0) > 8)
      out.push("Each arrangement is at most 3 squares across and 5 down, 8 across in all, so all three fit across a card.");
    return out;
  },
  answer: (v) => CAPTIONS[v.odd],
  check(v) {
    const folds = v.options.map((o) => !!toolFold(o));
    const i = v.level === 1 ? folds.indexOf(true) : folds.indexOf(false);
    const unique = folds.filter((f) => f === (v.level === 1)).length === 1;
    return unique ? CAPTIONS[i] : "none";
  },
  key: (v) => `${v.level}|${v.options.map(cellsKey).join("|")}`,
  features: (v) => ({ answer: CAPTIONS[v.odd], wrong: v.options.filter((o) => !isCubeNetByList(o)).some((o) => size(o).w === 4 && size(o).h === 2) ? "row of four" : "other" }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [];
    const ask = v.level === 1 ? "Which of these is a net of a cube?" : "Which of these is not a net of a cube?";
    items.push(text(formOf(template) === "card" ? `Here are three ways of joining six squares. ${ask}` : ask));
    items.push(diagram("nets", netSpec(v.options.map((o, k) => ({ squares: o, side: 1, solid: "cube", faces: [null, null, null, null, null, null], caption: CAPTIONS[k] })))));
    if (help === "full") items.push(text("Picture folding each one. Do two squares land on the same face?"));
    if (help === "frame") items.push(text("Picture folding each one."));
    items.push(line("", CAPTIONS[v.odd]));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* gm2.07-opposite-face ----------------------------------------------------------------------------------------- */

type OppV = { level: number; cells: Cells; dot: number; letters: string };
/** Labels in reading order: the dot's square has none, the rest take the letters in order (A to E, P to T ...). */
const oppLabels = (v: OppV) => {
  let k = 0;
  return v.cells.map((_, i) => (i === v.dot ? "dot" : v.letters[k++]));
};
const LETTER_RUNS = ["ABCDEF", "PQRSTU", "JKLMNP", "UVWXYZ"];
const pairsText = (pairs: [string, string][]) => pairs.map((p) => p.sort().join(" and ")).sort().join(", ");

/** The first way: roll a cube over the net and read which square lands on the face opposite. */
function oppAnswer(v: OppV): string {
  const faces = rollFaces(v.cells);
  if (!faces) return "does not fold";
  const L = oppLabels(v);
  if (v.dot < 0) {
    const pairs: [string, string][] = [];
    faces.forEach((f, i) => {
      const j = faces.indexOf(OPP[f]);
      if (i < j) pairs.push([L[i], L[j]]);
    });
    return pairsText(pairs);
  }
  return L[faces.indexOf(OPP[faces[v.dot]])];
}

export const oppositeFace: QuestionFamily<OppV> = {
  id: "gm2.07-opposite-face",
  version: 1,
  objective: "GM2.07",
  title: "Which face is opposite the dot on a cube net?",
  columns: 2,
  levels: [
    { level: 1, name: "A long row", adds: "1-4-1 nets: the dot is at the end of a straight line of three squares." },
    { level: 2, name: "Other nets", adds: "2-3-1 and 3-3 nets: still a straight line of three from the dot, but shorter rows." },
    { level: 3, name: "No straight line", adds: "No straight line of three from the dot: pupils picture the net folding." },
    { level: 4, name: "Opposite pairs", adds: "Six lettered faces: write all three pairs of opposite faces." },
  ],
  draw(r, level) {
    const which = level === 1 ? r.int(0, 5) : level === 2 ? r.int(6, 10) : r.int(0, 10);
    const cells = normal(randomCubeNet(r, which));
    const dot = level === 4 ? -1 : r.int(0, 5);
    return { level, cells, dot, letters: r.pick(LETTER_RUNS) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!isCubeNetByList(v.cells)) out.push("The squares are a cube net.");
    const s = size(v.cells);
    if (s.w > 5 || s.h > 5) out.push("The net fits a card.");
    const longRow = (() => {
      const rows = new Map<number, number>(), cols = new Map<number, number>();
      for (const [x, y] of v.cells) { rows.set(y, (rows.get(y) ?? 0) + 1); cols.set(x, (cols.get(x) ?? 0) + 1); }
      return Math.max(...rows.values(), ...cols.values());
    })();
    if (level === 1 && longRow !== 4) out.push("Level 1 is 1-4-1 nets (a row of four).");
    if (level === 2 && longRow === 4) out.push("Level 2 is nets without a row of four.");
    if (level <= 2 && lineOfThree(v.cells, v.dot).length === 0) out.push("The dot is at the end of a straight line of three.");
    if (level === 3 && (v.dot < 0 || lineOfThree(v.cells, v.dot).length > 0)) out.push("Level 3: no straight line of three from the dot.");
    if (level === 4 && v.dot !== -1) out.push("Level 4 letters all six faces.");
    return out;
  },
  answer: (v) => oppAnswer(v),
  check(v) {
    const f = toolFold(v.cells);
    if (!f) return "does not fold";
    const L = oppLabels(v);
    if (v.dot < 0) {
      const pairs: [string, string][] = [];
      f.opposite.forEach((j, i) => { if (i < j) pairs.push([L[i], L[j]]); });
      return pairsText(pairs);
    }
    return L[f.opposite[v.dot]];
  },
  key: (v) => `${v.level}|${cellsKey(v.cells)}|${v.dot}|${v.letters}`,
  features: (v) => ({ dot: v.dot < 0 ? "none" : v.dot, shape: `${size(v.cells).w}x${size(v.cells).h}` }),
  card(v, template) {
    const help = helpOf(template);
    const L = oppLabels(v);
    const faces = L.map((l) => (l === "dot" ? { mark: "dot" } : { label: l }));
    const items: Item[] = [];
    const pairs = v.dot < 0;
    if (formOf(template) === "card")
      items.push(text(pairs ? "This net is folded to make a cube. Write the faces in three pairs that are opposite each other." : "The net is folded to make a cube. Which face is opposite the dot?"));
    items.push(diagram("nets", netSpec([{ squares: v.cells, side: 2, solid: "cube", faces }])));
    if (help === "full")
      items.push(text(v.level === 3 ? "There is no straight line of three from the dot. Picture folding it." : pairs ? "The end squares of a straight line of three are opposite." : "Find a straight line of three squares with the dot at one end."));
    if (help === "frame") items.push(text(v.level === 3 ? "Picture folding it." : "Look along the rows and down the columns."));
    if (pairs) {
      const ps = oppAnswer(v).split(", ");
      items.push(frame(ps.map((p, k) => ({ before: k ? "," : "", answer: p }))));
    } else items.push(line("Opposite the dot:", oppAnswer(v)));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const GM2_SOLIDS: QuestionFamily<never>[] = [
  nameSolid,
  namePrismPyramid,
  nameFromWords,
  vertexEdgeFace,
  countFaces,
  checkEuler,
  eulerMissing,
  prismPyramidCounts,
  nameNet,
  cubeNet,
  oppositeFace,
] as unknown as QuestionFamily<never>[];
