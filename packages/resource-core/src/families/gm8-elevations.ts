/**
 * Question family for plans and elevations (GM8.08). The elevations tool draws the solid on isometric paper and an
 * empty centimetre grid; the view itself prints only on the answers copy.
 *
 * gm8.08-plans-elevations  Levels: 1 front elevation, 2 side elevation (from the left), 3 plan (with lines where the
 *                          height changes), all of solids made of cubes; 4 a solid prism drawn with its lengths in cm
 *                          (front, side or plan), 5 the same prism with lengths in metres, drawn to a scale such as
 *                          2 cm to 1 m (Edexcel June 2017 2F Q19 / 2H Q3, Mock Set 2 2F Q27).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { flatView, lengthsCollide, shapeLines, type ElevationDocument, type Shape } from "../../../elevation-core/src/index";
import { card, diagram, num, text } from "./gm8-helpers";
import { sectionOf } from "./gm8-09-sketch";

type ViewKey = "front" | "side" | "plan";
export type CubeValues = { heights: number[][]; view: ViewKey };
/**
 * A solid prism: the cross-section (gm8.09's sectionOf: across w, up h, step e), mirrored when flip, carried `length`
 * squares back (axis y: the section is the front face) or to the right (axis x: the section is the left end).
 * scale is metres per grid square (level 5), or 1 for centimetres (level 4).
 */
export type PrismValues = {
  section: PrismSection;
  flip: boolean;
  axis: "x" | "y";
  w: number;
  h: number;
  e: number;
  length: number;
  scale: number;
  view: ViewKey;
};
export type ElevationValues = CubeValues | PrismValues;
type PrismSection = "lshape" | "trapezium" | "right";
const PRISM_SECTIONS: PrismSection[] = ["lshape", "trapezium", "right"];
/** Level 5 scales, metres per centimetre square: 2 cm to 1 m (the exam's), 1 cm to 2 m, 1 cm to 5 m. */
const PRISM_SCALES = [0.5, 2, 5];
const isPrism = (v: ElevationValues): v is PrismValues => !("heights" in v);
const VIEW_OF = ["front", "side", "plan"] as const;
const NAME = { front: "front elevation", side: "side elevation", plan: "plan" } as const;

export const plansElevations: QuestionFamily<ElevationValues> = {
  id: "gm8.08-plans-elevations",
  // v2 (12 Dec 2026, GM8 gaps): every cube joins the solid face to face (v1 let cubes meet only along an edge); the
  // front and side arrows show on plan questions too, so pupils know which face is the front; the grid is one square
  // taller than the solid (at least 3), not always 5.
  // v3 (13 Dec 2026, GM8.08 booklet hand cards): levels 4 and 5 added, a solid prism with its lengths (in cm, then in
  // metres to a scale); levels 1 to 3 draw the same questions as v2.
  version: 3,
  objective: "GM8.08",
  title: "Draw the plan or an elevation of a solid",
  columns: 1,
  levels: [
    { level: 1, name: "Front elevation", adds: "A solid of 5 to 11 cubes; pupils draw the view from the front." },
    { level: 2, name: "Side elevation", adds: "The view from the left, so the back of the solid is on the left of the drawing." },
    { level: 3, name: "Plan", adds: "The view from above, with a line wherever the height changes." },
    { level: 4, name: "Prism", adds: "A solid prism drawn with its lengths in centimetres: pupils draw its front elevation, side elevation or plan." },
    { level: 5, name: "Prism to a scale", adds: "The prism's lengths are in metres, so pupils draw the view to a scale such as 2 cm to 1 m." },
  ],
  draw: (r, level) => {
    if (level >= 4) return drawPrism(r, level);
    // Most random stacks hide a column from the front-left view, so try a few here before giving up on this draw.
    for (let k = 0; k < 40; k++) {
      const rows = r.int(2, 3), cols = level === 3 ? r.int(3, 4) : r.int(2, 4);
      const heights = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (r.chance(level === 3 ? 0.4 : 0.25) ? 0 : r.int(1, 4))));
      const cubes = heights.flat().reduce((a, b) => a + b, 0);
      if (cubes >= 5 && cubes <= 11 && everyColumnShows(heights)) return { heights, view: VIEW_OF[level - 1] };
    }
    return null;
  },
  problems(v, level) {
    if (isPrism(v)) return prismProblems(v, level);
    if (level > 3) return ["Levels 4 and 5 are prisms."];
    const out: string[] = [];
    const H = v.heights, cubes = H.flat().reduce((a, b) => a + b, 0);
    if (VIEW_OF[level - 1] !== v.view) out.push("The level sets the view.");
    if (cubes < 5 || cubes > 11) out.push("The solid has 5 to 11 cubes, so every cube can be counted on the drawing.");
    if (H.some((row) => row.every((h) => h === 0)) || H[0].some((_, c) => H.every((row) => row[c] === 0))) out.push("No empty row or column.");
    if (H.flat().every((h) => h === H[0][0])) out.push("The heights are not all the same.");
    if (!everyColumnShows(H)) out.push("Every column shows on the isometric drawing: its top face and a side of its top cube.");
    if (!faceJoined(H)) out.push("Every column joins the solid face to face, not only along an edge or at a corner.");
    const answer = describe(v.view, viewByHand(v));
    const others = (["front", "side", "plan"] as const).filter((x) => x !== v.view).map((x) => describe(v.view, viewByHand({ ...v, view: x })));
    if (others.includes(answer)) out.push("The asked view differs from the other two, so a pupil drawing the wrong view is marked wrong.");
    return [...new Set(out)];
  },
  answer: (v) => (isPrism(v) ? describePrism(v, prismByHand(v, v.view)) : describe(v.view, viewByHand(v))),
  // A second way: the elevations tool's own view of the solid (the squares it fills on the grid; for a prism, the
  // lines it draws on the grid).
  check(v) {
    if (isPrism(v)) return describePrism(v, prismFromTool(v, v.view));
    const flat = flatView(doc(v), v.view);
    const cols = flat.filled.map((col) => col.reduce((n, f) => n + (f ? 1 : 0), 0));
    if (v.view !== "plan") return describe(v.view, cols);
    // The plan as rows from the back: flat.filled[a][b] with b = 0 the front row.
    return describe(v.view, Array.from({ length: flat.up }, (_, k) => flat.up - 1 - k).map((b) => flat.filled.map((col) => (col[b] ? 1 : 0)).join("")) as unknown as number[]);
  },
  key: (v) => (isPrism(v) ? `prism|${v.view}|${v.section}|${v.flip}|${v.axis}|${v.w}|${v.h}|${v.e}|${v.length}|${v.scale}` : `${v.view}|${JSON.stringify(v.heights)}`),
  features: (v): Features =>
    isPrism(v)
      ? { view: v.view, section: v.section, axis: v.axis, scale: v.scale, shown: v.view === (v.axis === "y" ? "front" : "side") ? "cross-section" : "rectangle" }
      : { view: v.view, rows: v.heights.length, cols: v.heights[0].length, cubes: v.heights.flat().reduce((a, b) => a + b, 0) },
  card(v) {
    if (isPrism(v)) return prismCard(v);
    // One instruction, Edexcel style (sign-off review): the arrow names the direction for an elevation.
    const from = v.view === "plan" ? "" : ` from the direction of the arrow marked ${v.view}`;
    return card([
      text("The drawing shows a solid made from centimetre cubes."),
      text(`On the centimetre grid, draw the ${NAME[v.view]} of the solid${from}.`),
      diagram("elevations", {
        heights: v.heights,
        panels: [
          { view: "isometric", state: "drawn", label: "", labelHidden: true },
          { view: v.view, state: "answer", across: Math.max(v.heights.length, v.heights[0].length) + 2, up: v.view === "plan" ? v.heights.length + 2 : Math.max(3, Math.max(...v.heights.flat()) + 1) },
        ],
        // The arrows show which face is the front and which the side, on plan questions too (GM8 build flag, 10 Dec).
        settings: { unitCm: 1, arrows: true },
      }),
    ]);
  },
};
function doc(v: CubeValues): ElevationDocument {
  return { heights: v.heights, panels: [], unitCm: 1, arrows: true, isoDots: false, maxWidthCm: 26 } as unknown as ElevationDocument;
}
/** The columns (plan squares with cubes) are one piece when squares sharing a side are joined: a flood fill from one. */
export function faceJoined(H: number[][]): boolean {
  const cells = H.flatMap((row, r) => row.map((h, c) => (h > 0 ? `${r},${c}` : ""))).filter(Boolean);
  if (cells.length === 0) return false;
  const seen = new Set([cells[0]]), todo = [cells[0]];
  while (todo.length) {
    const [r, c] = todo.pop()!.split(",").map(Number);
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${r + dr},${c + dc}`;
      if (cells.includes(k) && !seen.has(k)) {
        seen.add(k);
        todo.push(k);
      }
    }
  }
  return seen.size === cells.length;
}
/** The view worked out by hand: the tallest cube in each column seen, or the plan's filled squares row by row from the back. */
function viewByHand(v: CubeValues): number[] {
  const H = v.heights, rows = H.length, cols = H[0].length;
  if (v.view === "front") return Array.from({ length: cols }, (_, c) => Math.max(...H.map((row) => row[c])));
  // From the left: the back row is on the left of the view.
  if (v.view === "side") return Array.from({ length: rows }, (_, k) => Math.max(...H[rows - 1 - k]));
  return Array.from({ length: rows }, (_, k) => H[rows - 1 - k].map((h) => (h > 0 ? 1 : 0)).join("")) as unknown as number[];
}
function describe(view: "front" | "side" | "plan", parts: (number | string)[]): string {
  if (view === "plan") return `plan, rows from the back: ${parts.map((p) => String(p).replace(/1/g, "■").replace(/0/g, "□")).join(" / ")}`;
  return `${NAME[view]}: columns ${parts.join(", ")} squares tall, left to right`;
}

/**
 * The elevations tool draws the solid from the front left (its iso(): x right, d back from the front, z up), so a
 * point is seen if the line from it towards the viewer, (-1, -1, +1), meets no cube. A column reads clearly only if
 * its top face and at least one side face (front or left) of its top cube are seen: a top face alone could be a
 * shorter column one step further back.
 */
export function everyColumnShows(H: number[][]): boolean {
  // Cubes are grown by 0.03 cm here, so a face that only lines up with another cube's edge on the drawing (the same
  // place on the page) counts as hidden.
  const g = 0.03;
  const filled = (x: number, d: number, z: number) =>
    [Math.floor(x - g), Math.floor(x + g)].some((c) =>
      [Math.floor(d - g), Math.floor(d + g)].some((r) => r >= 0 && r < H.length && c >= 0 && c < H[0].length && z >= -g && z < H[r][c] + g),
    );
  const seen = (p: [number, number, number]) => {
    for (let t = 0.1; t < 12; t += 0.05) if (filled(p[0] - t, p[1] - t, p[2] + t)) return false;
    return true;
  };
  for (let r = 0; r < H.length; r++)
    for (let c = 0; c < H[0].length; c++) {
      const h = H[r][c];
      if (!h) continue;
      const top = seen([c + 0.5, r + 0.5, h + 0.001]);
      const front = (r === 0 || H[r - 1][c] < h) && seen([c + 0.5, r - 0.001, h - 0.5]);
      const left = (c === 0 || H[r][c - 1] < h) && seen([c - 0.001, r + 0.5, h - 0.5]);
      if (!top || !(front || left)) return false;
    }
  return true;
}

/* ---------- Levels 4 and 5: a solid prism ---------- */

type Pt = [number, number];
/** A view of a prism: an outline (the cross-section seen face on), or a rectangle with lines across (ys) or up (xs). */
type PrismView = { kind: "outline"; pts: Pt[] } | { kind: "rect"; across: number; up: number; ys: number[]; xs: number[]; odd: string[] };
const NB = " ";
const SCALE_TEXT: Record<number, string> = { 0.5: `2${NB}cm to 1${NB}m`, 2: `1${NB}cm to 2${NB}m`, 5: `1${NB}cm to 5${NB}m` };

function drawPrism(r: { int(a: number, b: number): number; pick<T>(xs: readonly T[]): T; chance(p: number): boolean }, level: number): PrismValues {
  const section = r.pick(PRISM_SECTIONS);
  // Front and plan twice as often as side: a side question always keeps the rules, but only some fronts and plans do
  // (a plain rectangle is refused), so the three come out about equally often.
  const view = r.pick(["front", "front", "side", "plan", "plan"] as const);
  const w = r.int(section === "lshape" ? 3 : 2, 4),
    h = r.int(section === "lshape" ? 3 : 2, 4);
  const e = section === "lshape" ? (w >= 4 && h >= 4 && r.chance(0.5) ? 2 : 1) : section === "trapezium" ? r.int(1, h - 1) : 0;
  const length = r.int(2, Math.min(4, 7 - w));
  // A side elevation from the left is asked of the end that shows the cross-section, so drawing it from the right
  // (mirrored) is wrong; a rectangle looks the same from either side.
  const axis = view === "side" ? "x" : r.pick(["x", "y"] as const);
  return { section, flip: r.chance(0.5), axis, w, h, e, length, scale: level === 5 ? r.pick(PRISM_SCALES) : 1, view };
}
/** The cross-section's corners (across, up), anticlockwise. */
function sectionPts(v: PrismValues): Pt[] {
  const pts = sectionOf({ solid: "prism", section: v.section, w: v.w, h: v.h, e: v.e, depth: v.length, scale: v.scale }) as Pt[];
  return v.flip ? pts.map(([a, b]) => [v.w - a, b] as Pt).reverse() : pts;
}
const prismShape = (v: PrismValues): Shape => ({ type: "prism", at: { x: 0, y: 0, z: 0 }, section: sectionPts(v), axis: v.axis, length: v.length });
const unitOf = (v: PrismValues) => (v.scale === 1 ? "cm" : "m");
const real = (v: PrismValues, squares: number) => `${num(Math.round(squares * v.scale * 100) / 100)}${NB}${unitOf(v)}`;

/**
 * The lengths printed on the 3D drawing, enough to draw every view: the cross-section's width along its bottom, its
 * upright sides and the L's thickness, and the prism's length along a bottom edge. Each goes on an outline edge, so
 * the tool prints it outside the solid: an upright side at the solid's front left corner, and the L's top, are edges
 * between two faces seen at the near end, so those lengths go on the same edge at the far end.
 */
function prismLengths(v: PrismValues) {
  const { w, h, e, length } = v;
  const at = (a: number, b: number, s: number) => {
    const x = v.flip ? w - a : a;
    return v.axis === "y" ? { x, y: s, z: b } : { x: s, y: x, z: b };
  };
  // The end for an upright side at across a (before the mirror): the far end when it is the front left corner.
  const end = (a: number) => ((v.flip ? w - a : a) === 0 ? length : 0);
  const L: { a: ReturnType<typeof at>; b: ReturnType<typeof at>; text: string }[] = [{ a: at(0, 0, 0), b: at(w, 0, 0), text: real(v, w) }];
  L.push({ a: at(0, 0, end(0)), b: at(0, h, end(0)), text: real(v, h) });
  if (v.section !== "right") L.push({ a: at(w, 0, end(w)), b: at(w, e, end(w)), text: real(v, e) });
  if (v.section === "lshape") L.push({ a: at(0, h, length), b: at(e, h, length), text: real(v, e) });
  // The length runs along the bottom edge at the near side of the solid (x = 0 or y = 0), which is always drawn.
  L.push({ a: { x: 0, y: 0, z: 0 }, b: v.axis === "y" ? { x: 0, y: length, z: 0 } : { x: length, y: 0, z: 0 }, text: real(v, length) });
  return L;
}
function prismDoc(v: PrismValues): ElevationDocument {
  const lengths = prismLengths(v).map((l) => ({ ...l, show: "show" as const }));
  return { shapes: [prismShape(v)], lengths, panels: [], unitCm: 1, arrows: true, isoDots: false, maxWidthCm: 26 } as unknown as ElevationDocument;
}

/** Where the line along coordinate `along` at level t of the other coordinate crosses the section's edges. */
function crossings(pts: Pt[], other: 0 | 1, t: number): number[] {
  const along = 1 - other;
  const out: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i],
      q = pts[(i + 1) % pts.length];
    if ((p[other] - t) * (q[other] - t) < 0) out.push(p[along] + ((t - p[other]) / (q[other] - p[other])) * (q[along] - p[along]));
  }
  return out;
}
/**
 * The levels where a line crosses a rectangle view, worked out by hand from the cross-section: looking along the
 * section (from its low-across side, or from above), the nearest edge of the section at each level is the surface
 * seen; a line shows wherever that surface jumps (a step) or turns (two faces meet).
 */
function creases(pts: Pt[], fromAbove: boolean): number[] {
  const coord = fromAbove ? 0 : 1;
  const top = Math.max(...pts.map((p) => p[coord]));
  const seen = (t: number) => (fromAbove ? Math.max(...crossings(pts, 0, t)) : Math.min(...crossings(pts, 1, t)));
  const d = 0.01;
  const out = new Set<number>();
  for (const t of pts.map((p) => p[coord]))
    if (t > 0 && t < top) {
      const step = Math.abs(seen(t + d) - seen(t - d)) > 1e-6;
      const turn = Math.abs(seen(t + 2 * d) - seen(t + d) - (seen(t - d) - seen(t - 2 * d))) > 1e-6;
      if (step || turn) out.add(t);
    }
  return [...out].sort((a, b) => a - b);
}
/** The asked view, by hand from the values. */
function prismByHand(v: PrismValues, view: ViewKey): PrismView {
  const pts = sectionPts(v);
  if (v.axis === "y" && view === "front") return { kind: "outline", pts: loop(pts) };
  // From the left the back is on the left of the drawing: the end face is mirrored.
  if (v.axis === "x" && view === "side") return { kind: "outline", pts: loop(pts.map(([a, b]) => [v.w - a, b] as Pt)) };
  const left = creases(pts, false),
    above = creases(pts, true);
  // Seen along the section from its across-0 side: from the left (axis y) or from the front (axis x).
  if (view !== "plan") return { kind: "rect", across: v.length, up: v.h, ys: left, xs: [], odd: [] };
  if (v.axis === "y") return { kind: "rect", across: v.w, up: v.length, ys: [], xs: above, odd: [] };
  return { kind: "rect", across: v.length, up: v.w, ys: above, xs: [], odd: [] };
}
/** The same view read off the elevations tool's own drawing of it (its visible lines on the grid). */
function prismFromTool(v: PrismValues, view: ViewKey): PrismView {
  const l = shapeLines(prismDoc(v), view);
  const r = (x: number) => Math.round(x * 1000) / 1000;
  const segs: [Pt, Pt][] = [];
  for (const st of l.strokes.filter((s) => !s.hidden))
    for (let i = 1; i < st.pts.length; i++) {
      const p: Pt = [r(st.pts[i - 1].x - l.min.x), r(st.pts[i - 1].y - l.min.y)],
        q: Pt = [r(st.pts[i].x - l.min.x), r(st.pts[i].y - l.min.y)];
      if (p[0] !== q[0] || p[1] !== q[1]) segs.push([p, q]);
    }
  const W = r(l.max.x - l.min.x),
    H = r(l.max.y - l.min.y);
  // Pieces along one grid line, joined: does the line at c run the whole way from 0 to len?
  const whole = (horizontal: boolean, c: number, len: number) => {
    const iv = segs
      .filter(([p, q]) => (horizontal ? p[1] === c && q[1] === c : p[0] === c && q[0] === c))
      .map(([p, q]) => (horizontal ? [Math.min(p[0], q[0]), Math.max(p[0], q[0])] : [Math.min(p[1], q[1]), Math.max(p[1], q[1])]))
      .sort((a, b) => a[0] - b[0]);
    let reach = 0;
    for (const [a, b] of iv) if (a <= reach + 1e-9) reach = Math.max(reach, b);
    return reach >= len - 1e-9;
  };
  if (whole(true, 0, W) && whole(true, H, W) && whole(false, 0, H) && whole(false, W, H)) {
    const ys = new Set<number>(),
      xs = new Set<number>(),
      odd: string[] = [];
    for (const [p, q] of segs) {
      if (p[1] === q[1] && p[1] !== 0 && p[1] !== H) {
        if (whole(true, p[1], W)) ys.add(p[1]);
        else odd.push(`a part line at ${p[1]} up`);
      } else if (p[0] === q[0] && p[0] !== 0 && p[0] !== W) {
        if (whole(false, p[0], H)) xs.add(p[0]);
        else odd.push(`a part line at ${p[0]} across`);
      } else if (p[0] !== q[0] && p[1] !== q[1]) odd.push(`a sloping line (${p.join(", ")}) to (${q.join(", ")})`);
    }
    return { kind: "rect", across: W, up: H, ys: [...ys].sort((a, b) => a - b), xs: [...xs].sort((a, b) => a - b), odd: [...new Set(odd)] };
  }
  // One closed outline: walk round it from point to point.
  const key = (p: Pt) => `${p[0]},${p[1]}`;
  const next = new Map<string, Pt[]>();
  for (const [p, q] of segs) {
    next.set(key(p), [...(next.get(key(p)) ?? []), q]);
    next.set(key(q), [...(next.get(key(q)) ?? []), p]);
  }
  const start = segs[0][0],
    path: Pt[] = [start];
  let prev = "",
    at = start;
  for (let k = 0; k < 100; k++) {
    const ns = next.get(key(at)) ?? [];
    if (ns.length !== 2) return { kind: "rect", across: W, up: H, ys: [], xs: [], odd: ["lines that are not one outline"] };
    const n = key(ns[0]) !== prev ? ns[0] : ns[1];
    if (key(n) === key(start)) break;
    prev = key(at);
    at = n;
    path.push(n);
  }
  return { kind: "outline", pts: loop(path) };
}
/** An outline written one way: no corner in the middle of a straight side, anticlockwise, from its bottom left. */
function loop(pts: Pt[]): Pt[] {
  let ps = pts.filter((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length],
      c = pts[(i + 1) % pts.length];
    return Math.abs((p[0] - a[0]) * (c[1] - p[1]) - (p[1] - a[1]) * (c[0] - p[0])) > 1e-9;
  });
  const area = ps.reduce((s, p, i) => s + p[0] * ps[(i + 1) % ps.length][1] - ps[(i + 1) % ps.length][0] * p[1], 0);
  if (area < 0) ps = ps.reverse();
  const minX = Math.min(...ps.map((p) => p[0])),
    minY = Math.min(...ps.map((p) => p[1]));
  ps = ps.map(([x, y]) => [x - minX, y - minY] as Pt);
  const first = ps.reduce((best, p, i) => (p[1] < ps[best][1] || (p[1] === ps[best][1] && p[0] < ps[best][0]) ? i : best), 0);
  return [...ps.slice(first), ...ps.slice(0, first)];
}
const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
/** A view in words, in centimetres on the grid. */
function describeView(pv: PrismView): string {
  if (pv.kind === "outline") return `the shape with corners ${pv.pts.map(([x, y]) => `(${num(x)}, ${num(y)})`).join(" ")} cm, going round from the bottom left`;
  const lines: string[] = [];
  if (pv.ys.length) lines.push(`${pv.ys.length > 1 ? "lines" : "a line"} across at ${and(pv.ys.map((y) => `${num(y)}${NB}cm`))} up`);
  if (pv.xs.length) lines.push(`${pv.xs.length > 1 ? "lines" : "a line"} up at ${and(pv.xs.map((x) => `${num(x)}${NB}cm`))} from the left`);
  lines.push(...pv.odd);
  return `a rectangle ${num(pv.across)}${NB}cm across and ${num(pv.up)}${NB}cm up${lines.length ? `, with ${lines.join(" and ")}` : ""}`;
}
function describePrism(v: PrismValues, pv: PrismView): string {
  return `${NAME[v.view]}${v.scale === 1 ? "" : ` (${SCALE_TEXT[v.scale]})`}: ${describeView(pv)}`;
}
/** The same view seen from the opposite side (left and right swapped). */
function mirror(pv: PrismView): PrismView {
  if (pv.kind === "outline") {
    const W = Math.max(...pv.pts.map((p) => p[0]));
    return { kind: "outline", pts: loop(pv.pts.map(([x, y]) => [W - x, y] as Pt)) };
  }
  return { ...pv, xs: pv.xs.map((x) => pv.across - x).sort((a, b) => a - b) };
}
function prismProblems(v: PrismValues, level: number): string[] {
  const out: string[] = [];
  if (level < 4) out.push("Levels 1 to 3 are solids of cubes.");
  if ((level === 5) !== (v.scale !== 1)) out.push("Only level 5 has a scale.");
  if (v.scale !== 1 && !PRISM_SCALES.includes(v.scale)) out.push("The scale is 2 cm to 1 m, 1 cm to 2 m or 1 cm to 5 m.");
  if (!PRISM_SECTIONS.includes(v.section)) out.push("The cross-section is an L shape, a trapezium or a right-angled triangle.");
  if (v.w < 2 || v.w > 4 || v.h < 2 || v.h > 4 || v.length < 2 || v.length > 4) out.push("Width, height and length 2 to 4 squares.");
  if (v.w + v.length > 7) out.push("Width + length ≤ 7 squares, so the 3D drawing and the grid fit side by side across the page.");
  if (v.section === "lshape" && (![1, 2].includes(v.e) || v.w < v.e + 2 || v.h < v.e + 2)) out.push("The L is 1 or 2 squares thick, with arms at least 2 squares longer.");
  if (v.section === "trapezium" && (v.e < 1 || v.e >= v.h)) out.push("The trapezium's short side is shorter than its tall side.");
  if (v.section === "right" && v.e !== 0) out.push("A triangle has no step.");
  if (out.length) return out;
  const view = prismByHand(v, v.view);
  if (view.kind === "rect" && !view.xs.length && !view.ys.length) out.push("The asked view is the cross-section or has a line across it, not a plain rectangle.");
  const asked = describeView(view);
  const others = (["front", "side", "plan"] as const).filter((x) => x !== v.view).map((x) => describeView(prismByHand(v, x)));
  if (others.includes(asked)) out.push("The asked view differs from the other two, so a pupil drawing the wrong view is marked wrong.");
  if (v.view === "side" && describeView(mirror(prismByHand(v, "side"))) === asked) out.push("The side elevation from the left differs from the view from the right, so drawing it the wrong way round is marked wrong.");
  if (lengthsCollide(prismDoc(v))) out.push("No two lengths on the 3D drawing print over each other.");
  return out;
}
function prismCard(v: PrismValues) {
  const from = v.view === "plan" ? "" : ` from the direction of the arrow marked ${v.view}`;
  const items = [text(`The diagram shows a solid prism.${v.scale === 1 ? "" : " Its lengths are in metres."}`)];
  items.push(text(`On the centimetre grid, draw the ${NAME[v.view]} of the prism${from}.${v.scale === 1 ? "" : ` Use a scale of ${SCALE_TEXT[v.scale]}.`}`));
  // One grid size for every view of this prism (wide and tall enough for the widest and tallest of its three views,
  // with a square to spare all round), so the grid's size never says which view is asked.
  const across = Math.max(v.w, v.length) + 2,
    up = Math.max(v.h, v.axis === "y" ? v.length : v.w) + 2;
  items.push(
    diagram("elevations", {
      shapes: [prismShape(v)],
      lengths: prismLengths(v),
      panels: [
        { view: "isometric", state: "drawn", label: "", labelHidden: true },
        { view: v.view, state: "answer", across, up },
      ],
      settings: { unitCm: 1, arrows: true, isoDots: false, maxWidthCm: 26 },
    }),
  );
  return card(items);
}
