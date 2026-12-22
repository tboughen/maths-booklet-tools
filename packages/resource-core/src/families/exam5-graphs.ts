/**
 * Exam-first graph families, batch 5 (20 Dec 2026; ./exam-helpers.ts): coordinates, lines parallel to the axes,
 * reading quadratic graphs, regions and the area under a speed-time graph. Every picture is the Graph tool's own spec
 * (graph-core): Edexcel axes with 1 cm squares, every line numbered and the origin O (./gm13-movement.ts `grid`), or a
 * titled real-life graph on the 2 mm grid (./a7-real-life-helpers.ts `graph`). Every point read sits on a grid
 * crossing, so readings are exact.
 */
import type { Features } from "../engine/family";
import { examFamily, line, NB, num, signed, type Item, type Shown } from "./exam-helpers";
import { grid, type Grid } from "./gm13-movement";
import { axis as titledAxis, graph as titledGraph } from "./a7-real-life-helpers";

type Pt = { x: number; y: number };
const point = (p: Pt) => `(${signed(p.x)}, ${signed(p.y)})`;
/** "( ____ , ____ )": the coordinates frame, as exam papers print it. */
const coordinateLine = (p: Pt): Item => ({ type: "answerLine", prefix: "(", suffix: ")", answer: "", inline: false, blanks: [{ before: "", answer: signed(p.x) }, { before: ",", answer: signed(p.y) }] }) as Item;
const pointObject = (id: string, p: Pt) => ({ id, kind: "point", position: p, name: id });
/** Not on the grid's outer lines (booklet rule P9), unless that line is an axis. */
const inside = (p: Pt, g: Grid) => p.x > g.x0 && p.x < g.x1 && p.y > g.y0 && p.y < g.y1;
const LETTERS = ["A", "B", "C", "D", "E", "P", "Q", "R"];

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * Coordinates (GM5.01 first quadrant, GM5.02 all four). Exam parts: JUN 2017 1F Q3 (write down the coordinates of
 * point A), NOV 2018 1F Q7 (A, B and C are three corners of a rectangle: the fourth corner), MOCK SET 02 1F Q4 (a
 * point with negative coordinates).
 * Answer, two ways: the point's own coordinates; and counting squares from the origin along the x-axis, then up.
 */
type CoordValues = { level: number; pts: Pt[]; which: number };
const FIRST: Grid = { x0: 0, x1: 8, y0: 0, y1: 6 };
const ALL4: Grid = { x0: -5, x1: 5, y0: -4, y1: 4 };
/** The fourth corner of a rectangle from three corners A, B, C in order (D = A + C − B). */
const fourth = (pts: Pt[]): Pt => ({ x: pts[0].x + pts[2].x - pts[1].x, y: pts[0].y + pts[2].y - pts[1].y });
function coordinatesFamily(id: string, objective: string, title: string, g: Grid, four: boolean) {
  const fam = examFamily<CoordValues>({
    id,
    version: 1,
    objective,
    title,
    levels: [
      { level: 1, name: "Read a point", adds: four ? "Write down the coordinates of a point in any quadrant: x first (across), then y (up or down)." : "Write down the coordinates of a point: x first (across), then y (up)." },
      { level: 2, name: "The fourth corner", adds: "A, B and C are three corners of a rectangle: write down the coordinates of the fourth corner, D." },
    ],
    draw(r, level) {
      const at = (): Pt => ({ x: r.int(g.x0 + 1, g.x1 - 1), y: r.int(g.y0 + 1, g.y1 - 1) });
      if (level === 1) return { level, pts: [at(), at(), at()], which: r.int(0, 2) };
      // A rectangle with sides along the grid: B the corner between A and C.
      const b = at(), w = r.pick([-4, -3, -2, 2, 3, 4]), h = r.pick([-3, -2, 2, 3]);
      return { level, pts: [{ x: b.x, y: b.y + h }, b, { x: b.x + w, y: b.y }], which: 3 };
    },
    problems(v, level) {
      const out: string[] = [];
      const all = level === 2 ? [...v.pts, fourth(v.pts)] : v.pts;
      if (all.some((p) => !inside(p, g))) out.push("Every point inside the grid.");
      if (new Set(all.map(point)).size < all.length) out.push("Different points.");
      if (level === 1) {
        const p = v.pts[v.which];
        if (p.x === p.y) out.push("x and y differ (so the order matters).");
        if (four && p.x > 0 && p.y > 0) out.push("A point with a negative coordinate.");
        if (p.x === 0 || p.y === 0) out.push("Not on an axis.");
        if (v.pts.some((q, i) => i !== v.which && q.x === p.y && q.y === p.x)) out.push("No point at the swapped coordinates.");
      }
      if (four && all.some((p) => p.x === 0 || p.y === 0)) out.push("Every point off the axes (clear of O and the scale numbers).");
      if (level === 2 && four) { const d = fourth(v.pts); if (d.x > 0 && d.y > 0) out.push("The fourth corner has a negative coordinate."); if (d.x === 0 || d.y === 0) out.push("Not on an axis."); }
      return out;
    },
    answer: (v) => point(v.level === 1 ? v.pts[v.which] : fourth(v.pts)),
    check(v) {
      const p = v.level === 1 ? v.pts[v.which] : { x: v.pts[2].x, y: v.pts[0].y };
      // Count squares from O: along, then up.
      let x = 0, y = 0;
      while (x !== p.x) x += Math.sign(p.x - x);
      while (y !== p.y) y += Math.sign(p.y - y);
      return point({ x, y });
    },
    key: (v) => `${v.level}|${v.pts.map(point).join("")}|${v.which}`,
    features: (v): Features => ({ level: v.level }),
    show(v): Shown {
      // Just below the x-axis the letter would sit on the scale numbers: print it below and to the right instead.
      const named = (id: string, p: Pt) => (p.y === -1 ? { ...pointObject(id, p), namePosition: { x: p.x + 0.35, y: p.y - 0.45 } } : pointObject(id, p));
      if (v.level === 1) {
        const objects = v.pts.map((p, i) => named(LETTERS[i], p));
        return { before: [grid(g, objects)], ask: `Write down the coordinates of point ${LETTERS[v.which]}.`, answer: coordinateLine(v.pts[v.which]) };
      }
      const objects = v.pts.map((p, i) => named(LETTERS[i], p));
      return { before: [grid(g, objects)], ask: "*A*, *B* and *C* are three corners of a rectangle *ABCD*. Write down the coordinates of the fourth corner, *D*.", answer: coordinateLine(fourth(v.pts)) };
    },
  });
  return { ...fam, columns: 1 as const };
}
export const coordinatesFirst = coordinatesFamily("gm5.01-coordinates-first-quadrant", "GM5.01", "Coordinates in the first quadrant", FIRST, false);
export const coordinatesFour = coordinatesFamily("gm5.02-coordinates-four-quadrants", "GM5.02", "Coordinates in all four quadrants", ALL4, true);

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm5.05-parallel-axes-lines: GM5.05 Write the equation of a line parallel to the x-axis or the y-axis (Year 8).
 * Exam parts: JUN 2018 1F Q9 (the equation of line L, drawn on a grid), NOV 2019 2F Q13 (the point where x = 3 and
 * y = −2 meet), MOCK SET 05 2F Q15 (the line through two points with the same x).
 * Answer, two ways: the coordinate every point on the line shares; and reading two points on the line and comparing.
 */
type AxisLineValues = { level: number; vertical: boolean; at: number; other: number; ends: [number, number] };
export const parallelAxesLines = examFamily<AxisLineValues>({
  id: "gm5.05-parallel-axes-lines",
  version: 1,
  objective: "GM5.05",
  title: "Lines parallel to the axes",
  columns: 1,
  levels: [
    { level: 1, name: "Name a drawn line", adds: "Write down the equation of a line drawn on a grid: x = a for a vertical line, y = b for a horizontal one." },
    { level: 2, name: "Where two lines meet", adds: "Write down the coordinates of the point where the lines x = a and y = b meet." },
    { level: 3, name: "Through two points", adds: "Two points share an x-coordinate (or a y-coordinate): write down the equation of the line through them." },
  ],
  draw(r, level) {
    const vertical = r.chance(0.5), at = level === 1 ? r.int(-4, 4) : r.int(-9, 9), other = r.int(-9, 9);
    return { level, vertical, at, other, ends: [r.int(-9, 9), r.int(-9, 9)] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.at === 0) out.push("Not an axis.");
    if (level === 1 && v.vertical && Math.abs(v.at) > 4) out.push("Inside the grid.");
    if (level === 1 && !v.vertical && Math.abs(v.at) > 3) out.push("Inside the grid.");
    if (level === 2 && (v.other === 0 || v.other === v.at || v.other === -v.at)) out.push("Two different non-zero values.");
    if (level === 3 && (Math.abs(v.ends[0] - v.ends[1]) < 3 || v.ends.includes(v.at))) out.push("Two clearly different points.");
    return out;
  },
  answer(v) {
    if (v.level === 2) return point(v.vertical ? { x: v.at, y: v.other } : { x: v.other, y: v.at });
    return `*${v.vertical ? "x" : "y"}* = ${signed(v.at)}`;
  },
  check(v) {
    if (v.level === 2) {
      // Test every whole-number point against the two printed equations, and write the one on both.
      const onFirst = (x: number, y: number) => (v.vertical ? x === v.at : y === v.at), onSecond = (x: number, y: number) => (v.vertical ? y === v.other : x === v.other);
      for (let x = -10; x <= 10; x++) for (let y = -10; y <= 10; y++) if (onFirst(x, y) && onSecond(x, y)) return `(${x < 0 ? "−" + -x : x}, ${y < 0 ? "−" + -y : y})`;
      return "none";
    }
    // Two points on the line: the coordinate they share names it.
    const a: Pt = v.vertical ? { x: v.at, y: v.ends[0] } : { x: v.ends[0], y: v.at }, b: Pt = v.vertical ? { x: v.at, y: v.ends[1] } : { x: v.ends[1], y: v.at };
    return a.x === b.x ? `*x* = ${signed(a.x)}` : `*y* = ${signed(a.y)}`;
  },
  key: (v) => `${v.level}|${v.vertical}|${v.at}|${v.level === 2 ? v.other : v.level === 3 ? v.ends.join(",") : ""}`,
  features: (v): Features => ({ vertical: String(v.vertical) }),
  show(v): Shown {
    if (v.level === 1) {
      const g = ALL4, s = v.vertical ? { x: v.at, y: g.y0 } : { x: g.x0, y: v.at }, e = v.vertical ? { x: v.at, y: g.y1 } : { x: g.x1, y: v.at };
      return { before: [grid(g, [{ id: "L", kind: "line", start: s, end: e, equationVisible: false, name: "L" }])], ask: "Write down the equation of the line *L*.", answer: line(parallelAxesLines.answer(v)) };
    }
    if (v.level === 2) {
      const [first, second] = v.vertical ? [`*x* = ${signed(v.at)}`, `*y* = ${signed(v.other)}`] : [`*y* = ${signed(v.at)}`, `*x* = ${signed(v.other)}`];
      return { ask: `The line with equation ${first} and the line with equation ${second} meet at the point *P*. Write down the coordinates of *P*.`, answer: coordinateLine(v.vertical ? { x: v.at, y: v.other } : { x: v.other, y: v.at }) };
    }
    const a: Pt = v.vertical ? { x: v.at, y: v.ends[0] } : { x: v.ends[0], y: v.at }, b: Pt = v.vertical ? { x: v.at, y: v.ends[1] } : { x: v.ends[1], y: v.at };
    return { ask: `*A* is the point ${point(a)} and *B* is the point ${point(b)}. Write down the equation of the line through *A* and *B*.`, answer: line(parallelAxesLines.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * Quadratic graphs read (A12.10 turning point, A12.11 roots). Exam parts: JUN 2017 1H Q9 (the graph of y = x² − 4x + 3:
 * the turning point, the roots), NOV 2018 2H Q8 (estimate the roots), MOCK SET 03 2H Q7 (solve x² − 2x − 3 = 2 from
 * the graph).
 * Answer, two ways: from the equation (completing the square, factorising); and scanning the curve's points at every
 * whole x on the grid.
 */
type QuadGraphValues = { level: number; h: number; k: number; s: number; t: number };
// The curve y = s(x − h)² + k; for roots, k = −s·t² so the roots are h ± t; level 2 of the roots reads y = t.
const QG: Grid = { x0: -2, x1: 6, y0: -5, y1: 5 };
const yAt = (v: QuadGraphValues, x: number) => v.s * (x - v.h) ** 2 + v.k;
function curveItem(v: QuadGraphValues): Item {
  // y = s x² − 2 s h x + (s h² + k), drawn only where it stays on the grid.
  let from = QG.x0, to = QG.x1;
  while (Math.abs(yAt(v, from)) > 5) from += 0.25;
  while (Math.abs(yAt(v, to)) > 5) to -= 0.25;
  const eq = { family: "polynomial", a: v.s, b: -2 * v.s * v.h, c: v.s * v.h * v.h + v.k };
  return grid(QG, [{ id: "f", kind: "function", equation: eq, from, to }]);
}
function quadEq(v: QuadGraphValues): string {
  const b = -2 * v.s * v.h, c = v.s * v.h * v.h + v.k;
  const t = (n: number, l: string, first: boolean) => (n === 0 ? "" : `${n < 0 ? (first ? "−" : " − ") : first ? "" : " + "}${Math.abs(n) === 1 && l ? "" : Math.abs(n)}${l}`);
  return `${t(v.s, "*x*²", true)}${t(b, "*x*", false)}${t(c, "", false)}`;
}
export const turningPointGraph = examFamily<QuadGraphValues>({
  id: "a12.10-turning-point-graph",
  version: 1,
  objective: "A12.10",
  title: "The turning point of a quadratic graph",
  columns: 1,
  levels: [
    { level: 1, name: "A minimum", adds: "Read the coordinates of the lowest point of a U-shaped graph y = x² + bx + c." },
    { level: 2, name: "A maximum", adds: "Read the coordinates of the highest point of an ∩-shaped graph y = −x² + bx + c." },
  ],
  draw(r, level) {
    return { level, h: r.int(-1, 5), k: level === 1 ? r.int(-4, 1) : r.int(-1, 4), s: level === 1 ? 1 : -1, t: 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.h === 0) out.push("The turning point is not on the y-axis.");
    if (v.k === 0) out.push("The turning point is not on the x-axis.");
    const xs = [QG.x0, QG.x0 + 1, QG.x0 + 2, QG.x0 + 3, QG.x0 + 4, QG.x0 + 5, QG.x0 + 6, QG.x0 + 7, QG.x1].filter((x) => Math.abs(yAt(v, x)) <= 5);
    if (xs.length < 5) out.push("At least five whole-number points on the grid.");
    if (v.h - 2 < QG.x0 || v.h + 2 > QG.x1) out.push("Both sides of the curve show.");
    return out;
  },
  answer: (v) => point({ x: v.h, y: v.k }),
  check(v) {
    // The whole-number x with the smallest (or largest) y: the curve is symmetrical about it.
    let best = QG.x0;
    for (let x = QG.x0; x <= QG.x1; x++) if (v.s * yAt(v, x) < v.s * yAt(v, best)) best = x;
    return point({ x: best, y: yAt(v, best) });
  },
  key: (v) => `${v.level}|${v.h}|${v.k}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    return { before: [curveItem(v)], ask: `The graph of *y* = ${quadEq(v)} is drawn on the grid. Write down the coordinates of the turning point of the graph.`, answer: coordinateLine({ x: v.h, y: v.k }) };
  },
});

export const rootsFromGraph = examFamily<QuadGraphValues>({
  id: "a12.11-roots-from-graph",
  version: 1,
  objective: "A12.11",
  title: "Solving a quadratic from its graph",
  columns: 1,
  levels: [
    { level: 1, name: "The roots", adds: "Use the graph of y = x² + bx + c (or y = −x² + bx + c) to solve the equation = 0: where the curve crosses the x-axis." },
    { level: 2, name: "Equal to a number", adds: "Use the graph to solve x² + bx + c = k: where the curve meets the line y = k." },
  ],
  draw(r, level) {
    // Two whole-number solutions p < q: h and t may be halves (h = 1.5, t = 1.5 gives 0 and 3), b and c stay whole.
    const p = r.int(-1, 4), q = p + r.int(1, 4), h = (p + q) / 2, t = (q - p) / 2;
    if (level === 1) { const s = r.pick([1, -1]); return { level, h, k: -s * t * t, s, t }; }
    // y = (x − h)² + k with the line y = m meeting it at h ± t: k = m − t².
    const m = r.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
    return { level, h, k: m - t * t, s: 1, t };
  },
  problems(v, level) {
    const out: string[] = [];
    const xs = [v.h - v.t, v.h + v.t];
    if (xs.some((x) => x <= QG.x0 || x >= QG.x1)) out.push("Both solutions inside the grid.");
    if (xs.includes(0)) out.push("No solution at x = 0.");
    if (level === 2) { const m = v.t * v.t + v.k; if (m === 0 || m > 4 || m < -4) out.push("The line y = k is on the grid and is not the x-axis."); }
    if (Math.abs(v.k) > 5) out.push("The turning point is on the grid.");
    return out;
  },
  answer: (v) => `*x* = ${signed(v.h - v.t)} or *x* = ${signed(v.h + v.t)}`,
  check(v) {
    const target = v.level === 1 ? 0 : v.t * v.t + v.k;
    const xs: number[] = [];
    for (let x = QG.x0; x <= QG.x1; x++) if (yAt(v, x) === target) xs.push(x);
    return xs.map((x) => `*x* = ${signed(x)}`).join(" or ");
  },
  key: (v) => `${v.level}|${v.h}|${v.k}|${v.t}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const eq = quadEq(v);
    if (v.level === 1) return { before: [curveItem(v)], ask: `The graph of *y* = ${eq} is drawn on the grid. Use the graph to find estimates for the solutions of ${eq} = 0`, answer: line(rootsFromGraph.answer(v)) };
    const m = v.t * v.t + v.k;
    return { before: [curveItem(v)], ask: `The graph of *y* = ${eq} is drawn on the grid. Use the graph to find estimates for the solutions of ${eq} = ${signed(m)}`, answer: line(rootsFromGraph.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a16.04-region-inequalities: A16.04 Construct and shade a graph to represent a set of linear inequalities in two
 * variables (Year 11). Exam parts: JUN 2018 2H Q13 (write down the three inequalities that define region R), NOV 2017
 * 3H Q14, MOCK SET 02 2H Q16.
 * Answer, two ways: from the three boundary lines; and from the triangle's three corners: the line through each pair,
 * with its side chosen by the third corner.
 */
type RegionValues = { level: number; a: number; b: number; m: number; c: number };
// Region: y ≥ a, x ≤ b, and y ≤ m x + c (m > 0) or y ≥ ... (m < 0 gives the line above-right). Both with ≤/≥.
const RG: Grid = { x0: -2, x1: 6, y0: -2, y1: 6 };
const lineIneq = (m: number, c: number, op: string) => {
  const mx = m === 1 ? "*x*" : m === -1 ? "−*x*" : `${signed(m)}*x*`;
  return `*y* ${op} ${mx}${c === 0 ? "" : c < 0 ? ` − ${-c}` : ` + ${c}`}`;
};
const plain = (s: string) => s.replaceAll("*", "");
function corners(v: RegionValues): Pt[] {
  // y = a meets x = b; y = a meets the line; x = b meets the line.
  return [{ x: v.b, y: v.a }, { x: (v.a - v.c) / v.m, y: v.a }, { x: v.b, y: v.m * v.b + v.c }];
}
function regionProblems(v: RegionValues): string[] {
  const out: string[] = [];
  const cs = corners(v);
  if (cs.some((p) => !Number.isInteger(p.x) || !Number.isInteger(p.y))) out.push("Every corner on a grid crossing.");
  if (cs.some((p) => p.x <= RG.x0 || p.x >= RG.x1 || p.y <= RG.y0 || p.y >= RG.y1)) out.push("The whole region inside the grid.");
  // A real triangle on the left of x = b, above y = a.
  if (!(cs[1].x < v.b && cs[2].y > v.a) && !(v.m < 0)) out.push("A triangle.");
  if (v.m < 0 && !(cs[1].x > v.b || cs[2].y > v.a)) out.push("A triangle.");
  const area = Math.abs((cs[1].x - cs[0].x) * (cs[2].y - cs[0].y)) / 2;
  if (area < 3) out.push("A region big enough to see.");
  if (v.a === 0 && v.c === 0) out.push("Not every line through the origin.");
  // R is printed at the triangle's centre: never on a grid line or an axis.
  const mid = { x: (cs[0].x + cs[1].x + cs[2].x) / 3, y: (cs[0].y + cs[1].y + cs[2].y) / 3 };
  if (Number.isInteger(mid.x) || Number.isInteger(mid.y)) out.push("The label R clear of the grid lines.");
  return out;
}
/** Every region that keeps the rules, listed once a level (random draws mostly miss: few lines cut a grid crossing). */
const REGION_CHOICES = new Map<number, RegionValues[]>();
function regionChoices(level: number): RegionValues[] {
  if (!REGION_CHOICES.has(level)) {
    const out: RegionValues[] = [];
    for (const m of level === 1 ? [1] : [2, -1, -2]) for (let a = -1; a <= 4; a++) for (let b = 0; b <= 5; b++) for (let c = -6; c <= 12; c++) {
      const v = { level, a, b, m, c };
      if (regionProblems(v).length === 0) out.push(v);
    }
    REGION_CHOICES.set(level, out);
  }
  return REGION_CHOICES.get(level)!;
}
export const regionInequalities = examFamily<RegionValues>({
  id: "a16.04-region-inequalities",
  version: 1,
  objective: "A16.04",
  title: "Inequalities that define a region",
  columns: 1,
  levels: [
    { level: 1, name: "Gradient 1", adds: "A region bounded by y = a, x = b and y = x + c: write down the three inequalities, with ≤ and ≥." },
    { level: 2, name: "Other gradients", adds: "The same with a sloping side y = 2x + c, y = −x + c or y = −2x + c." },
  ],
  draw(r, level) {
    return r.pick(regionChoices(level));
  },
  problems: regionProblems,
  answer(v) {
    const op = v.m > 0 ? "≤" : "≥";
    if (v.m < 0) return [`*y* ≥ ${signed(v.a)}`, `*x* ≥ ${signed(v.b)}`, lineIneq(v.m, v.c, "≤")].join(",   ");
    return [`*y* ≥ ${signed(v.a)}`, `*x* ≤ ${signed(v.b)}`, lineIneq(v.m, v.c, op)].join(",   ");
  },
  check(v) {
    const cs = corners(v), mid = { x: (cs[0].x + cs[1].x + cs[2].x) / 3, y: (cs[0].y + cs[1].y + cs[2].y) / 3 };
    const out: string[] = [];
    // Horizontal side, vertical side, sloping side: each line through two corners, the inside where the centre is.
    out.push(`*y* ${mid.y > cs[0].y ? "≥" : "≤"} ${signed(cs[0].y)}`);
    out.push(`*x* ${mid.x < cs[0].x ? "≤" : "≥"} ${signed(cs[0].x)}`);
    const m = (cs[2].y - cs[1].y) / (cs[2].x - cs[1].x), c = cs[1].y - m * cs[1].x;
    out.push(lineIneq(m, c, mid.y < m * mid.x + c ? "≤" : "≥"));
    return out.join(",   ");
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.m}|${v.c}`,
  features: (v): Features => ({ m: String(v.m) }),
  show(v): Shown {
    const inequalities = plain(regionInequalities.answer(v)).split(",   ");
    const cs = corners(v), namePosition = { x: (cs[0].x + cs[1].x + cs[2].x) / 3, y: (cs[0].y + cs[1].y + cs[2].y) / 3 };
    const region = { id: "R", kind: "region", inequalities, shade: "wanted", boundaries: true, name: "R", namePosition };
    return { before: [grid(RG, [region])], ask: "Write down the three inequalities that define the shaded region *R*.", answer: line(regionInequalities.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a17.10-area-under-graph: A17.10 Calculate the area under a graph, including the area under a speed-time graph to find
 * the distance travelled (Year 11). Exam parts: JUN 2019 2H Q16 (a speed-time graph: the total distance), NOV 2018 3H
 * Q12 (the distance in the first 20 seconds), MOCK SET 05 2H Q14 (the average speed for the whole journey).
 * Answer, two ways: the area as trapeziums between the corners; and as rectangles and triangles (each stage's
 * rectangle under its lower speed plus the triangle above it).
 */
type SpeedValues = { level: number; u: number; v1: number; t1: number; t2: number; T: number; xPer: number; yPer: number; ctx: number };
// Corners: (0, u) → (t1, v1) → (t2, v1) → (T, 0), all in squares; seconds = squares × xPer, m/s = squares × yPer.
const SPEED_CTX = [["A car", "car"], ["A cyclist", "cyclist"], ["A train", "train"], ["A runner", "runner"]] as const;
const cornersOf = (v: SpeedValues): [number, number][] => [[0, v.u], [v.t1, v.v1], [v.t2, v.v1], [v.T, 0]].map(([x, y]) => [x * v.xPer, y * v.yPer] as [number, number]);
const trapezia = (pts: [number, number][]) => pts.slice(1).reduce((s, [x, y], i) => s + ((x - pts[i][0]) * (y + pts[i][1])) / 2, 0);
export const areaUnderGraph = examFamily<SpeedValues>({
  id: "a17.10-area-under-graph",
  version: 1,
  objective: "A17.10",
  title: "Distance from the area under a speed-time graph",
  columns: 1,
  levels: [
    { level: 1, name: "From rest to rest", adds: "The total distance travelled: the area of the trapezium under the graph." },
    { level: 2, name: "Starting moving", adds: "The graph starts at a speed above 0: split the area into a trapezium, a rectangle and a triangle." },
    { level: 3, name: "Average speed", adds: "The average speed for the whole journey: total distance ÷ total time." },
  ],
  draw(r, level) {
    const T = r.int(5, 6), t1 = r.int(1, 2), t2 = r.int(t1 + 1, T - 1), yPer = r.pick([2, 4, 5]), v1 = r.int(3, 5);
    return { level, u: level === 1 ? 0 : r.int(1, v1 - 1), v1, t1, t2, T, xPer: r.pick([5, 10]), yPer, ctx: r.int(0, SPEED_CTX.length - 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    const top = v.v1 * v.yPer, d = trapezia(cornersOf(v));
    if (v.ctx === 1 && top > 12) out.push("A believable cycling speed (up to 12 m/s).");
    if (v.ctx === 3 && top > 8) out.push("A believable running speed (up to 8 m/s).");
    if (v.ctx === 0 && top < 10) out.push("A believable car speed (at least 10 m/s).");
    if (v.ctx === 2 && top < 10) out.push("A believable train speed (at least 10 m/s).");
    if (!Number.isInteger(d)) out.push("A whole number of metres.");
    if (level === 3 && !Number.isInteger((d * 10) / (v.T * v.xPer))) out.push("An average speed exact to 1 decimal place.");
    if (level === 3 && Number.isInteger(d / (v.T * v.xPer)) && v.ctx % 2 === 0) out.push("Some average speeds are decimals.");
    return out;
  },
  answer(v) {
    const d = trapezia(cornersOf(v));
    return v.level === 3 ? `${num(d / (v.T * v.xPer))}${NB}m/s` : `${num(d)}${NB}m`;
  },
  check(v) {
    // Each stage: the rectangle under its lower end plus the triangle above it.
    const pts = cornersOf(v);
    let d = 0;
    for (let i = 1; i < pts.length; i++) { const w = pts[i][0] - pts[i - 1][0], lo = Math.min(pts[i][1], pts[i - 1][1]), hi = Math.max(pts[i][1], pts[i - 1][1]); d += w * lo + (w * (hi - lo)) / 2; }
    if (v.level === 3) { const t = pts[pts.length - 1][0]; return `${num(Math.round((d / t) * 1000) / 1000)}${NB}m/s`; }
    return `${num(d)}${NB}m`;
  },
  key: (v) => `${v.level}|${v.u}|${v.v1}|${v.t1}|${v.t2}|${v.T}|${v.xPer}|${v.yPer}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const [who] = SPEED_CTX[v.ctx];
    const x = titledAxis(v.T + 1, v.xPer, "Time (seconds)"), y = titledAxis(6, v.yPer, "Speed (m/s)");
    const pts = cornersOf(v).map(([px, py]) => ({ x: px, y: py }));
    const g = titledGraph(x, y, [{ id: "j", kind: "curve", points: pts }]);
    const story = v.u === 0 ? `${who} starts from rest. The speed-time graph shows its journey of ${num(v.T * v.xPer)} seconds.` : `The speed-time graph shows ${who.toLowerCase()}’s speed over ${num(v.T * v.xPer)} seconds.`;
    const ask = v.level === 3 ? "Work out the average speed for the whole journey." : "Work out the total distance travelled.";
    return { before: [g], ask: `${story} ${ask}`, answer: line(areaUnderGraph.answer(v)) };
  },
});

export const EXAM5_GRAPHS = [coordinatesFirst, coordinatesFour, parallelAxesLines, turningPointGraph, rootsFromGraph, regionInequalities, areaUnderGraph] as const;
