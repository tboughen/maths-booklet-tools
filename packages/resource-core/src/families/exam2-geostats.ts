/**
 * Exam-first geometry, statistics and probability families, batch 2 (20 Dec 2026; ./exam-helpers.ts). The exam parts
 * each family copies are named on it. Charts are drawn by the Charts tool. Probabilities are never simplified out of
 * habit (booklet rule N15).
 */
import { create as createChart, validate as validateChart, type Envelope as ChartEnvelope } from "../../../chart-core/src/index";
import type { Features } from "../engine/family";
import { examFamily, line, num, text, NB, sum, decimalOf, type Item, type Shown } from "./exam-helpers";

const chartItem = (e: ChartEnvelope): Item => ({ type: "diagram", diagram: { tool: "charts", envelope: e } }) as unknown as Item;
const oneDp = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
/** Within 0.005 of a rounding boundary at 1 decimal place. */
const nearHalfTenth = (x: number) => Math.abs(((x * 10) % 1) - 0.5) < 0.05;

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm10.12-pythagoras: GM10.12 Solve problems using Pythagoras' theorem in two-dimensional figures (Year 9). Exam parts:
 * JUN 2017 2F Q20 (the hypotenuse of a right-angled triangle), NOV 2018 3F Q21 (a shorter side), JUN 2019 3H Q3 (a
 * ladder against a wall), MOCK SET 01 3F Q19 (the diagonal of a rectangle).
 * Answer, two ways: the square root of the sum or difference of squares; and a search in steps of 0.001 for the side
 * whose square fits, then rounding.
 */
type PythValues = { level: number; p: number; q: number; ctx: number };
// ctx: 0 ladder, 1 rectangle, 2 triangle.
export const pythagoras = examFamily<PythValues>({
  id: "gm10.12-pythagoras",
  version: 3,
  objective: "GM10.12",
  title: "Pythagoras' theorem",
  columns: 2,
  levels: [
    { level: 1, name: "The hypotenuse", adds: "Work out the longest side of a right-angled triangle from the two shorter sides." },
    { level: 2, name: "A shorter side", adds: "Work out a shorter side from the hypotenuse and the other side." },
    { level: 3, name: "In context", adds: "A ladder against a wall or the diagonal of a rectangle." },
  ],
  draw(r, level) {
    // p, q in tenths of a cm: level 2's q is the hypotenuse.
    const tenths = r.chance(0.3);
    const ctx = level === 3 ? r.int(0, 1) : 2;
    // A ladder: 4 to 12 m long, its foot 1 m to a third of its length from the wall.
    if (ctx === 0) { const q = r.int(4, 12) * 10 + (tenths ? r.int(1, 9) : 0); return { level, p: r.int(10, Math.floor(q / 3)), q, ctx }; }
    const p = tenths ? r.int(30, 150) : r.int(3, 15) * 10;
    const q = level === 2 ? p + r.int(2, 12) * 10 : r.int(3, 15) * 10;
    // A rectangle is printed longer than it is wide.
    return ctx === 1 ? { level, p: Math.max(p, q), q: Math.min(p, q), ctx } : { level, p, q, ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    const x = pythSide(v);
    if (!Number.isFinite(x) || x <= 0) out.push("A real side.");
    if (Number.isFinite(x) && !Number.isInteger(Math.round(x * 1000) / 1000) && nearHalfTenth(x)) out.push("The answer is not close to a rounding boundary.");
    if (level !== 2 && v.p === v.q) out.push("Two different shorter sides.");
    if (level === 3 && v.ctx === 0 && (v.q < 40 || v.q > 129 || v.p < 10 || 3 * v.p > v.q)) out.push("A believable ladder (4 to 12 m, foot 1 m to a third of its length out).");
    return out;
  },
  answer(v) {
    const x = pythSide(v);
    return Number.isInteger(Math.round(x * 1e6) / 1e6) ? num(Math.round(x)) : oneDp(x);
  },
  check(v) {
    // A shorter side (level 2, or the height a ladder reaches) is hypotenuse² − side².
    const shorter = v.level === 2 || (v.level === 3 && v.ctx === 0);
    const target = shorter ? (v.q / 10) ** 2 - (v.p / 10) ** 2 : (v.p / 10) ** 2 + (v.q / 10) ** 2;
    let s = 0;
    while ((s + 0.001) ** 2 <= target + 1e-9) s += 0.001;
    const thousandths = Math.round(s * 1000);
    return thousandths % 1000 === 0 && Math.abs((thousandths / 1000) ** 2 - target) < 1e-6 ? num(thousandths / 1000) : oneDp(Math.round(thousandths / 100) / 10);
  },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.ctx}`,
  features: (v): Features => ({ whole: Number.isInteger(Math.round(pythSide(v) * 1e6) / 1e6) ? "yes" : "no" }),
  show(v): Shown {
    const a = decimalOf(v.p, 1), b = decimalOf(v.q, 1), dp = Number.isInteger(Math.round(pythSide(v) * 1e6) / 1e6) ? "" : " Give your answer correct to 1 decimal place.";
    if (v.level === 3)
      return v.ctx === 0
        ? { ask: `A ladder ${b}${NB}m long leans against a vertical wall. The foot of the ladder is ${a}${NB}m from the bottom of the wall on horizontal ground. Work out how far up the wall the ladder reaches.${dp}`, answer: line(pythagoras.answer(v), "m") }
        : { ask: `A rectangle is ${a}${NB}cm long and ${b}${NB}cm wide. Work out the length of a diagonal of the rectangle.${dp}`, answer: line(pythagoras.answer(v), "cm") };
    return v.level === 1
      ? { ask: `*ABC* is a right-angled triangle. Angle *ABC* = 90°. *AB* = ${a}${NB}cm and *BC* = ${b}${NB}cm. Work out the length of *AC*.${dp}`, answer: line(pythagoras.answer(v), "cm") }
      : { ask: `*ABC* is a right-angled triangle. Angle *ABC* = 90°. *AC* = ${b}${NB}cm and *AB* = ${a}${NB}cm. Work out the length of *BC*.${dp}`, answer: line(pythagoras.answer(v), "cm") };
  },
});
/** Level 3's printed angle: the exterior angle (known[0] = 0) or the interior angle. */
function polyAngleText(v: PolyValues): string {
  const ext = 360 / v.n;
  return `${num(v.known[0] === 0 ? ext : 180 - ext)}°`;
}
function pythSide(v: PythValues): number {
  const a = v.p / 10, b = v.q / 10;
  // Level 3 ladder: q is the ladder (hypotenuse), p the foot distance.
  if (v.level === 2 || (v.level === 3 && v.ctx === 0)) return Math.sqrt(b * b - a * a);
  return Math.sqrt(a * a + b * b);
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm7.11-polygon-angles: GM7.11 Solve missing-angle problems in polygons with more than 4 sides (Year 8). Exam parts:
 * JUN 2017 1F Q22 (the sum of the interior angles of a hexagon), NOV 2018 2F Q20 (each interior angle of a regular
 * octagon), JUN 2019 1H Q6 (the number of sides from an exterior angle), MOCK SET 03 1F Q18 (a missing angle in a
 * pentagon).
 * Answer, two ways: (n − 2) × 180 and the exterior angle 360 ÷ n; and splitting the polygon into triangles from one
 * corner and counting.
 */
type PolyValues = { level: number; n: number; known: number[] };
const POLY = ["", "", "", "triangle", "quadrilateral", "pentagon", "hexagon", "heptagon", "octagon", "nonagon", "decagon"] as const;
const polyName = (n: number) => (n <= 10 ? POLY[n] : `${n}-sided polygon`);
const article = (w: string) => (/^[aeiou8]/i.test(w) || /^1[18]-/.test(w) ? "an" : "a");
export const polygonAngles = examFamily<PolyValues>({
  id: "gm7.11-polygon-angles",
  version: 2,
  objective: "GM7.11",
  title: "Angles in polygons",
  starterForm: true,
  levels: [
    { level: 1, name: "The angle sum", adds: "The sum of the interior angles of a polygon with 5 to 12 sides." },
    { level: 2, name: "Regular polygons", adds: "The size of each interior angle of a regular polygon." },
    { level: 3, name: "How many sides?", adds: "The number of sides of a regular polygon from its exterior or interior angle." },
    { level: 4, name: "A missing angle", adds: "The missing angle in a pentagon or hexagon from the others." },
  ],
  draw(r, level) {
    const n = level === 4 ? r.int(5, 6) : level === 1 ? r.int(5, 12) : r.pick([5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36]);
    const known = level === 4 ? Array.from({ length: n - 1 }, () => r.int(80, 160)) : [];
    return { level, n, known, ...(level === 3 ? { known: [r.int(0, 1)] } : {}) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 4) {
      const missing = (v.n - 2) * 180 - sum(v.known);
      if (missing < 60 || missing > 170) out.push("The missing angle is believable (60° to 170°).");
      if (new Set(v.known).size < v.known.length - 1) out.push("Mostly different angles.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 1) return `${num((v.n - 2) * 180)}°`;
    if (v.level === 2) return `${num(180 - 360 / v.n)}°`;
    if (v.level === 3) return String(v.n);
    return `${num((v.n - 2) * 180 - sum(v.known))}°`;
  },
  check(v) {
    // Triangles from one corner: n − 2 of them.
    let triangles = 0;
    for (let corner = 2; corner < v.n; corner++) triangles++;
    const total = triangles * 180;
    if (v.level === 1) return `${num(total)}°`;
    if (v.level === 2) return `${num(total / v.n)}°`;
    if (v.level === 3) {
      // Read the printed angle back: exterior = the angle, or 180° − the interior angle; sides = 360 ÷ exterior.
      const printed = Number(polyAngleText(v).replace("°", ""));
      const ext = v.known[0] === 0 ? printed : 180 - printed;
      for (let n = 3; n <= 60; n++) if (n * ext === 360) return String(n);
      return "none";
    }
    return `${num(total - sum(v.known))}°`;
  },
  key: (v) => `${v.level}|${v.n}|${v.known.join(",")}`,
  features: (v): Features => ({ n: v.n }),
  show(v): Shown {
    if (v.level === 1) { const name = polyName(v.n); return { ask: `Work out the sum of the interior angles of ${article(name)} ${name}.`, answer: line(polygonAngles.answer(v)) }; }
    if (v.level === 2) { const name = polyName(v.n); return { ask: `Work out the size of each interior angle of a regular ${name}.`, answer: line(polygonAngles.answer(v)) }; }
    if (v.level === 3)
      return { ask: `Each ${v.known[0] === 0 ? "exterior" : "interior"} angle of a regular polygon is ${polyAngleText(v)}. Work out the number of sides of the polygon.`, answer: line(polygonAngles.answer(v)) };
    const name = POLY[v.n];
    const list = v.known.map((a) => `${a}°`);
    return { ask: `${article(name).replace(/^a/, "A")} ${name} has angles of ${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}. Work out the size of the other angle.`, answer: line(polygonAngles.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp6.03-correlation and sp6.04-line-of-best-fit: SP6.03 Interpret a scatter diagram using correlation and SP6.04 Use a
 * line of best fit to estimate (Year 10). Exam parts: JUN 2017 2F Q17 (the type of correlation), NOV 2018 3F Q19 (an
 * outlier's coordinates), JUN 2019 3F Q20 (estimate from a line of best fit), MOCK SET 08 3F Q21. Drawn by the Charts
 * tool; SP6.04's line and reading are hidden answers on the pupil copy.
 * Every point sits on a grid line across (x is a whole number of axis steps) and on a small square up (y is a whole
 * number of fifths of a y step), so an outlier's coordinates can be read exactly.
 * Answer, two ways: SP6.03 the direction each context keeps, and the point planted off the line; checked by the
 * least-squares slope of the printed points, and the point furthest from the others' line. SP6.04 the least-squares
 * line of the printed points (from the means); checked by solving the normal equations with Cramer's rule.
 */
type ScatterValues = { level: number; slope: number; icpt: number; xs: number[]; noise: number[]; ctx: number; ask: number; out: number };
type ScatterContext = {
  xt: string; yt: string; xlo: number; xs: number; ys: number;
  /** The direction this context believably has (a car's value falls with age; shoe size and test mark are unlinked). */
  sign: number;
  about: string; xw: string; yw: string;
  /** A value as the question prints it, with its unit. */
  xv: (n: number) => string; yv: (n: number) => string;
  /** A believable point. */
  ok: (x: number, y: number) => boolean;
  /** The y axis never goes past this (a test is out of 100). */
  cap?: number;
};
const SCATTER_CTX: readonly ScatterContext[] = [
  { xt: "Temperature (°C)", yt: "Ice creams sold", xlo: 10, xs: 2, ys: 10, sign: 1, about: "the temperature and the number of ice creams sold by a shop on some days", xw: "the temperature", yw: "the number of ice creams sold", xv: (n) => `${num(n)}${NB}°C`, yv: num, ok: (_x, y) => y >= 10 && y <= 200 },
  { xt: "Hours of revision", yt: "Test mark", xlo: 0, xs: 1, ys: 10, sign: 1, about: "the hours spent revising and the test marks of some students", xw: "the time spent revising", yw: "the test mark", xv: (n) => `${num(n)} hours`, yv: num, ok: (_x, y) => y >= 5 && y <= 100, cap: 100 },
  { xt: "Age of car (years)", yt: "Value of car (£)", xlo: 0, xs: 1, ys: 2000, sign: -1, about: "the ages and the values of some cars", xw: "the age of the car", yw: "the value of the car", xv: (n) => `${num(n)} years`, yv: (n) => `£${num(n)}`, ok: (_x, y) => y >= 1000 && y <= 30000 },
  { xt: "Height (cm)", yt: "Arm span (cm)", xlo: 140, xs: 5, ys: 5, sign: 1, about: "the heights and the arm spans of some people", xw: "the height", yw: "the arm span", xv: (n) => `${num(n)}${NB}cm`, yv: (n) => `${num(n)}${NB}cm`, ok: (_x, y) => y >= 130 && y <= 200 },
  { xt: "Hours of TV watched", yt: "Test mark", xlo: 0, xs: 1, ys: 10, sign: -1, about: "the hours of TV watched and the test marks of some students", xw: "the time spent watching TV", yw: "the test mark", xv: (n) => `${num(n)} hours`, yv: num, ok: (_x, y) => y >= 5 && y <= 100, cap: 100 },
  { xt: "Hours of sunshine", yt: "Visitors to the beach", xlo: 0, xs: 1, ys: 50, sign: 1, about: "the hours of sunshine and the number of visitors to a beach on some days", xw: "the number of hours of sunshine", yw: "the number of visitors", xv: (n) => `${num(n)} hours`, yv: num, ok: (_x, y) => y >= 20 && y <= 600 },
  { xt: "Outside temperature (°C)", yt: "Gas used (units)", xlo: 0, xs: 2, ys: 10, sign: -1, about: "the outside temperature and the gas used by a house on some days", xw: "the outside temperature", yw: "the amount of gas used", xv: (n) => `${num(n)}${NB}°C`, yv: (n) => `${num(n)} units`, ok: (_x, y) => y >= 5 && y <= 150 },
  { xt: "Distance from school (km)", yt: "Journey time (minutes)", xlo: 0, xs: 1, ys: 5, sign: 1, about: "the distances from school and the journey times of some students", xw: "the distance from school", yw: "the journey time", xv: (n) => `${num(n)}${NB}km`, yv: (n) => `${num(n)} minutes`, ok: (x, y) => y >= 3 && y >= 2 * x && y <= 60 },
  { xt: "Shoe size", yt: "Test mark", xlo: 3, xs: 1, ys: 10, sign: 0, about: "the shoe sizes and the test marks of some students", xw: "shoe size", yw: "test mark", xv: num, yv: num, ok: (_x, y) => y >= 5 && y <= 100, cap: 100 },
];
const NONE_CTX = SCATTER_CTX.findIndex((c) => c.sign === 0);
const HEIGHT_CTX = SCATTER_CTX.findIndex((c) => c.xt === "Height (cm)");
const roundTo = (x: number, step: number) => Math.round(Math.round(x / step) * step * 100) / 100;
/** The printed y values: on the line plus noise, to the nearest small square (a fifth of a y step). */
const ys = (v: ScatterValues) => { const c = SCATTER_CTX[v.ctx]; return v.xs.map((x, i) => roundTo(v.icpt + v.slope * (x - c.xlo) + v.noise[i], c.ys / 5)); };
/** The y axis starts at least a small square below the lowest point and ends at least one above the highest. */
function yRange(v: ScatterValues): [number, number] {
  const c = SCATTER_CTX[v.ctx], yv = ys(v), lo = Math.min(...yv), hi = Math.max(...yv);
  let min = Math.floor(lo / c.ys) * c.ys, max = Math.ceil(hi / c.ys) * c.ys;
  if (lo - min < c.ys / 5) min -= c.ys;
  if (max - hi < c.ys / 5) max += c.ys;
  if (c.cap !== undefined) max = Math.min(max, c.cap);
  return [Math.max(0, min), Math.max(max, Math.max(0, min) + 4 * c.ys)];
}
function scatterChart(v: ScatterValues, fit: boolean): ChartEnvelope {
  const c = SCATTER_CTX[v.ctx], yv = ys(v), [ymin, ymax] = yRange(v), [m, b] = lsq(v), x2 = c.xlo + 10 * c.xs;
  const e = createChart();
  e.document.kind = "scatter";
  e.document.scatter = {
    points: v.xs.map((x, i) => ({ x: String(x), y: String(yv[i]), show: "show" as const, ring: false })),
    xAxis: { min: String(c.xlo), max: String(x2), step: String(c.xs), title: c.xt, mm: 100, broken: c.xlo > 0 },
    yAxis: { min: String(ymin), max: String(ymax), step: String(c.ys), title: c.yt, mm: 80, broken: ymin > 0 },
    grid: "fine",
    minor: 5,
    // The hidden line of best fit is the least-squares line of the printed points.
    ...(fit ? { bestFit: { from: { x: String(c.xlo), y: String(round2(m * c.xlo + b)) }, to: { x: String(x2), y: String(round2(m * x2 + b)) }, show: "hidden" as const } } : {}),
    readings: fit ? [{ axis: v.ask ? ("y" as const) : ("x" as const), value: String(v.ask ? yAt(v) : askX(v)), show: "hidden" as const }] : [],
    table: "none",
  };
  return validateChart(e);
}
const round2 = (x: number) => Math.round(x * 100) / 100;
const askX = (v: ScatterValues) => SCATTER_CTX[v.ctx].xlo + SCATTER_CTX[v.ctx].xs * (3 + v.out);
/** SP6.04 level 2's printed y: the line's value at askX, to the nearest small square. */
const yAt = (v: ScatterValues) => { const [m, b] = lsq(v); return roundTo(m * askX(v) + b, SCATTER_CTX[v.ctx].ys / 5); };
/** Least-squares line of the printed points, from the means: [slope, intercept]. */
function lsq(v: ScatterValues, skip = -1): [number, number] {
  const yv = ys(v), pts = v.xs.map((x, i) => [x, yv[i]] as const).filter((_, i) => i !== skip);
  const mx = sum(pts.map((p) => p[0])) / pts.length, my = sum(pts.map((p) => p[1])) / pts.length;
  const m = sum(pts.map(([x, y]) => (x - mx) * (y - my))) / sum(pts.map(([x]) => (x - mx) ** 2));
  return [m, my - m * mx];
}
/** The same line by the normal equations (Cramer's rule): the check's own route. */
function normalLine(v: ScatterValues): [number, number] {
  const yv = ys(v), n = v.xs.length;
  const sx = sum(v.xs), sy = sum(yv), sxx = sum(v.xs.map((x) => x * x)), sxy = sum(v.xs.map((x, i) => x * yv[i]));
  const det = n * sxx - sx * sx;
  return [(n * sxy - sx * sy) / det, (sxx * sy - sx * sxy) / det];
}
/** How steep the points' line looks on the page: the rise across the whole x axis, in y steps. */
const steepness = (v: ScatterValues, m: number) => (Math.abs(m) * 10 * SCATTER_CTX[v.ctx].xs) / SCATTER_CTX[v.ctx].ys;
function scatterFamily(id: string, objective: string, estimate: boolean) {
  const fam = examFamily<ScatterValues>({
    id,
    version: 3,
    objective,
    title: estimate ? "Estimating from a line of best fit" : "Correlation and outliers",
    columns: 1,
    levels: estimate
      ? [
          { level: 1, name: "Estimate y", adds: "Draw a line of best fit and use it to estimate a *y* value from an *x* value inside the data." },
          { level: 2, name: "Estimate x", adds: "Draw a line of best fit and use it to estimate an *x* value from a *y* value." },
        ]
      : [
          { level: 1, name: "Type of correlation", adds: "Write down the type of correlation (positive, negative or none) and say what it means in context." },
          { level: 2, name: "The outlier", adds: "Write down the coordinates of the point that does not fit the pattern." },
        ],
    draw(r, level) {
      const none = !estimate && level === 1 && r.chance(0.15);
      const ctx = none ? NONE_CTX : r.pick(SCATTER_CTX.map((_, i) => i).filter((i) => i !== NONE_CTX)), c = SCATTER_CTX[ctx];
      const n = r.int(9, 11);
      const ks = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      const xsList = Array.from({ length: n }, (_, i) => c.xlo + c.xs * (i < 9 ? ks[i] : r.int(1, 9)));
      // Arm span is about the same as height, so that line has slope 1.
      const slope = ctx === HEIGHT_CTX ? 1 : c.sign === 0 ? 0 : (c.sign * c.ys * r.int(4, 8)) / (10 * c.xs);
      const icpt = ctx === HEIGHT_CTX ? 140 + r.int(-2, 2) : c.sign < 0 ? c.ys * r.int(8, 10) : c.sign === 0 ? c.ys * r.int(3, 6) : c.ys * r.int(1, 3);
      const spread = c.sign === 0 ? c.ys * 3 : c.ys / 2;
      const noise = xsList.map(() => (r.next() * 2 - 1) * spread);
      const out = level === 2 && !estimate ? r.int(0, n - 1) : r.int(0, 4);
      if (level === 2 && !estimate) noise[out] = (c.sign > 0 ? -1 : 1) * c.ys * r.int(3, 4);
      return { level, slope, icpt, xs: xsList, noise, ctx, ask: estimate ? level - 1 : 0, out };
    },
    problems(v, level) {
      const out: string[] = [];
      const c = SCATTER_CTX[v.ctx], yv = ys(v);
      if (v.xs.some((x, i) => !c.ok(x, yv[i]))) out.push("Every point is believable for its context.");
      if (new Set(v.xs.map((x, i) => `${x},${yv[i]}`)).size < v.xs.length) out.push("No two points the same.");
      const [m] = lsq(v);
      if (!estimate && level === 1 && (c.sign === 0 ? steepness(v, m) > 1 : steepness(v, m) <= 1.5 || Math.sign(m) !== c.sign)) out.push("The points show the context's correlation clearly.");
      if (!estimate && level === 2) {
        if (furthest(v) !== v.out) out.push("The planted point is the outlier.");
        const [m2, b2] = lsq(v, v.out);
        if (v.xs.some((x, i) => i !== v.out && Math.abs(yv[i] - (m2 * x + b2)) > c.ys * 1.2)) out.push("The other points follow the line closely.");
      }
      if (estimate) {
        if (steepness(v, m) < 2) out.push("A clear trend to draw a line along.");
        // Keep the mark-scheme range ends away from a rounding boundary.
        const ends = v.ask === 0 ? [m * askX(v) + b0(v) - c.ys / 2, m * askX(v) + b0(v) + c.ys / 2].map((y) => y / (c.ys / 5)) : [(yAt(v) - b0(v)) / m - c.xs / 2, (yAt(v) - b0(v)) / m + c.xs / 2].map((x) => x / (c.xs / 5));
        if (ends.some((e) => Math.abs((e % 1 + 1) % 1 - 0.5) < 0.05)) out.push("The range ends are not close to a rounding boundary.");
        if (v.ask === 1) { const x = (yAt(v) - b0(v)) / m; if (x < c.xlo + c.xs || x > c.xlo + 9 * c.xs) out.push("The estimate is inside the data."); }
      }
      return out;
    },
    answer(v) {
      if (!estimate) return v.level === 1 ? correlationText(v, SCATTER_CTX[v.ctx].sign) : `(${num(v.xs[v.out])}, ${num(ys(v)[v.out])})`;
      const [m, b] = lsq(v);
      return estimateRange(v, m, b);
    },
    check(v) {
      if (!estimate) {
        if (v.level === 1) { const [m] = normalLine(v); return correlationText(v, steepness(v, m) <= 1 ? 0 : Math.sign(m)); }
        const i = furthest(v);
        return `(${num(v.xs[i])}, ${num(ys(v)[i])})`;
      }
      const [m, b] = normalLine(v);
      return estimateRange(v, m, b);
    },
    key: (v) => `${v.level}|${v.ctx}|${v.slope}|${v.icpt}|${v.xs.join(",")}|${ys(v).join(",")}|${estimate || v.level === 2 ? v.out : ""}`,
    features: (v): Features => ({ context: SCATTER_CTX[v.ctx].yt, sign: SCATTER_CTX[v.ctx].sign > 0 ? "plus" : SCATTER_CTX[v.ctx].sign < 0 ? "minus" : "none" }),
    show(v): Shown {
      const c = SCATTER_CTX[v.ctx];
      const before = [text(`The scatter graph shows information about ${c.about}.`), chartItem(scatterChart(v, estimate))];
      if (!estimate)
        return v.level === 1
          ? { before, ask: "Write down the type of correlation shown by the scatter graph, and describe the relationship in words.", answer: line(fam.answer(v)) }
          : { before, ask: "One of the points is an outlier. Write down the coordinates of this point.", answer: line(fam.answer(v)) };
      return v.ask === 0
        ? { before, ask: `Draw a line of best fit on the scatter graph. Use your line of best fit to estimate ${c.yw} when ${c.xw} is ${c.xv(askX(v))}.`, answer: line(fam.answer(v)) }
        : { before, ask: `Draw a line of best fit on the scatter graph. Use your line of best fit to estimate ${c.xw} when ${c.yw} is ${c.yv(yAt(v))}.`, answer: line(fam.answer(v)) };
    },
  });
  /** The reading as a mark-scheme range: half a big square either side of the line's value, to the nearest small square. */
  function estimateRange(v: ScatterValues, m: number, b: number): string {
    const c = SCATTER_CTX[v.ctx];
    if (v.ask === 0) { const y = m * askX(v) + b; return `${num(roundTo(y - c.ys / 2, c.ys / 5))} to ${num(roundTo(y + c.ys / 2, c.ys / 5))}`; }
    const x = (yAt(v) - b) / m;
    return `${num(roundTo(x - c.xs / 2, c.xs / 5))} to ${num(roundTo(x + c.xs / 2, c.xs / 5))}`;
  }
  return fam;
}
const b0 = (v: ScatterValues) => lsq(v)[1];
/** The correlation and what it means here: "positive: as the temperature increases, the number of ice creams sold increases". */
function correlationText(v: ScatterValues, sign: number): string {
  const { xw, yw } = SCATTER_CTX[v.ctx];
  if (sign === 0) return `no correlation: no link between ${xw} and ${yw}`;
  return `${sign > 0 ? "positive" : "negative"}: as ${xw} increases, ${yw} ${sign > 0 ? "increases" : "decreases"}`;
}
function furthest(v: ScatterValues): number {
  // Fit without each point in turn; the outlier is the one furthest from the others' line.
  let best = -1, far = -1;
  const yv = ys(v);
  v.xs.forEach((x, i) => { const [m, c] = lsq(v, i); const d = Math.abs(yv[i] - (m * x + c)); if (d > far) { far = d; best = i; } });
  return best;
}
export const correlation = scatterFamily("sp6.03-correlation", "SP6.03", false);
export const lineOfBestFit = scatterFamily("sp6.04-line-of-best-fit", "SP6.04", true);

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp8.05-stem-and-leaf: SP8.05 Construct and interpret stem-and-leaf diagrams (Year 10). Exam parts: NOV 2017 1F Q10
 * (read: the range, the median), JUN 2019 2F Q16 (the mode), MOCK SET 04 1F Q14 (how many more than a value). Drawn
 * by the Charts tool.
 * Answer, two ways: from the sorted values the diagram was built from; and reading the leaves back row by row.
 */
type StemValues = { level: number; values: number[]; ask: number; ctx: number; k: number };
// [what, unit, highest lowest-tens, "How many ... K unit?"]: walks and dog masses stay in 10 to 49.
const STEM_CTX: readonly [string, string, number, string][] = [
  ["scores of some players in a game", "points", 5, "How many players scored more than"],
  ["ages of people at a party", "years", 5, "How many people are older than"],
  ["times, in minutes, some students took to walk to school", "minutes", 1, "How many students took more than"],
  ["masses, in kg, of some dogs", "kg", 1, "How many dogs have a mass of more than"],
];
function stemChart(v: StemValues): ChartEnvelope {
  const e = createChart();
  e.document.kind = "stemleaf";
  const lo = Math.floor(v.values[0] / 10), hi = Math.floor(v.values[v.values.length - 1] / 10);
  const rows = [];
  for (let s = lo; s <= hi; s++) rows.push({ stem: String(s), leaves: v.values.filter((x) => Math.floor(x / 10) === s).map((x) => x % 10).join(" "), stemShow: "show" as const, leavesShow: "show" as const });
  const first = v.values[0];
  e.document.stemleaf = { rows, key: { stem: String(Math.floor(first / 10)), leaf: String(first % 10), represents: `${first} ${STEM_CTX[v.ctx][1]}`, show: "show" }, leafMm: 52 };
  return validateChart(e);
}
const ASKS = [["the mode", "the range"], ["the median"], ["the number of values greater than"]] as const;
export const stemAndLeaf = examFamily<StemValues>({
  id: "sp8.05-stem-and-leaf",
  version: 2,
  objective: "SP8.05",
  title: "Reading a stem-and-leaf diagram",
  columns: 1,
  levels: [
    { level: 1, name: "Mode or range", adds: "Read the mode or the range from a stem-and-leaf diagram." },
    { level: 2, name: "How many?", adds: "Count how many values are more than a given value." },
    { level: 3, name: "The median", adds: "Find the median from a stem-and-leaf diagram (an odd number of values)." },
  ],
  draw(r, level) {
    const n = level === 3 ? r.pick([11, 13, 15, 17]) : r.int(12, 18);
    const ctx = r.int(0, STEM_CTX.length - 1), lo = r.int(1, STEM_CTX[ctx][2]) * 10;
    const values = Array.from({ length: n }, () => r.int(lo, lo + r.int(29, 39))).sort((a, b) => a - b);
    return { level, values, ask: level === 1 ? r.int(0, 1) : 0, ctx, k: values[r.int(3, n - 4)] };
  },
  problems(v, level) {
    const out: string[] = [];
    const counts = new Map<number, number>();
    v.values.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1));
    const top = Math.max(...counts.values());
    if (level === 1 && v.ask === 0 && [...counts.values()].filter((c) => c === top).length !== 1) out.push("One mode.");
    if (level === 1 && v.ask === 0 && top < 3) out.push("The mode appears at least three times.");
    if (level === 3 && v.values.length % 2 === 0) out.push("An odd number of values.");
    if (level === 2 && v.values.filter((x) => x > v.k).length < 3) out.push("At least three greater.");
    const stems = new Set(v.values.map((x) => Math.floor(x / 10)));
    if ([...stems].some((st) => v.values.filter((x) => Math.floor(x / 10) === st).length > 8)) out.push("At most 8 leaves a row.");
    if (stems.size < 3 || stems.size !== Math.floor(v.values[v.values.length - 1] / 10) - Math.floor(v.values[0] / 10) + 1) out.push("Three or more stems, none empty.");
    return out;
  },
  answer(v) {
    const unit = STEM_CTX[v.ctx][1];
    if (v.level === 1) {
      if (v.ask === 1) return `${v.values[v.values.length - 1] - v.values[0]} ${unit}`;
      const counts = new Map<number, number>();
      v.values.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1));
      const top = Math.max(...counts.values());
      return `${[...counts.entries()].find(([, c]) => c === top)![0]} ${unit}`;
    }
    if (v.level === 3) return `${v.values[(v.values.length - 1) / 2]} ${unit}`;
    return String(v.values.filter((x) => x > v.k).length);
  },
  check(v) {
    // Read the drawn diagram back.
    const d = stemChart(v).document.stemleaf!;
    const read = d.rows.flatMap((row) => row.leaves.split(" ").filter(Boolean).map((l) => Number(row.stem) * 10 + Number(l)));
    const unit = STEM_CTX[v.ctx][1];
    if (v.level === 1) {
      if (v.ask === 1) return `${Math.max(...read) - Math.min(...read)} ${unit}`;
      let best = read[0], bestN = 0;
      for (const x of read) { const c = read.filter((y) => y === x).length; if (c > bestN) { best = x; bestN = c; } }
      return `${best} ${unit}`;
    }
    if (v.level === 3) return `${read[Math.floor(read.length / 2)]} ${unit}`;
    return String(read.filter((x) => x > v.k).length);
  },
  key: (v) => `${v.level}|${v.values.join(",")}|${v.ask}|${v.ctx}|${v.level === 2 ? v.k : ""}`,
  features: (v): Features => ({ n: v.values.length }),
  show(v): Shown {
    const [about, unit] = STEM_CTX[v.ctx];
    const before = [text(`The stem-and-leaf diagram shows the ${about}.`), chartItem(stemChart(v))];
    const suffix = v.level === 2 ? "" : unit;
    const answer = line(stemAndLeaf.answer(v).replace(` ${unit}`, ""), suffix);
    if (v.level === 1) return { before, ask: `Work out ${ASKS[0][v.ask]}.`.replace("Work out the mode", "Write down the mode"), answer };
    if (v.level === 3) return { before, ask: "Find the median.", answer };
    return { before, ask: `${STEM_CTX[v.ctx][3]} ${v.k} ${unit}?`, answer };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp5.06-expected-outcomes: SP5.06 Use theoretical probability to calculate expected outcomes (Year 9). Exam parts:
 * JUN 2017 2F Q15 (a spinner with P(red) = 0.3 spun 200 times), NOV 2018 1F Q20 (a fair dice rolled 120 times), JUN
 * 2019 2F Q17 (complete a probability table, then the expected number).
 * Answer, two ways: probability × trials; and counting in a trial block (how many in each run of the denominator).
 */
type ExpectValues = { level: number; p: number; trials: number; probs: number[]; ask: number; ctx: number };
const COLOURS = ["red", "blue", "green", "yellow"] as const;
const DICE_EVENT: readonly [string, number][] = [["a 6", 1], ["an even number", 3], ["a number greater than 4", 2], ["a 1 or a 2", 2]];
export const expectedOutcomes = examFamily<ExpectValues>({
  id: "sp5.06-expected-outcomes",
  version: 1,
  objective: "SP5.06",
  title: "Expected outcomes",
  starterForm: true,
  levels: [
    { level: 1, name: "From a probability", adds: "A spinner with a given probability spun a number of times: the expected number." },
    { level: 2, name: "A fair dice", adds: "A fair dice rolled a number of times: the expected number of an event." },
    { level: 3, name: "Complete the table first", adds: "A probability table with one value missing: find it, then the expected number." },
  ],
  draw(r, level) {
    const trials = level === 2 ? r.int(2, 20) * 30 : r.pick([50, 100, 120, 150, 200, 250, 300, 400, 500]);
    if (level === 3) {
      const probs = [r.int(1, 4), r.int(1, 4), r.int(1, 3)].map((x) => x * 5);
      return { level, p: 0, trials, probs: [...probs, 100 - sum(probs)], ask: 3, ctx: 0 };
    }
    return { level, p: r.int(1, 9) * 10 + (r.chance(0.3) ? 5 : 0), trials, probs: [], ask: 0, ctx: level === 2 ? r.int(0, DICE_EVENT.length - 1) : r.int(0, COLOURS.length - 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && (v.p * v.trials) % 100) out.push("A whole expected number.");
    if (level === 3 && (v.probs[3] <= 0 || (v.probs[3] * v.trials) % 100)) out.push("The missing probability is positive and the answer whole.");
    return out;
  },
  answer(v) {
    if (v.level === 2) return num((v.trials * DICE_EVENT[v.ctx][1]) / 6);
    const p = v.level === 3 ? v.probs[3] : v.p;
    return num((p * v.trials) / 100);
  },
  check(v) {
    // Count through the trials in blocks.
    if (v.level === 2) { const blocks = v.trials / 6; let n = 0; for (let b = 0; b < blocks; b++) n += DICE_EVENT[v.ctx][1]; return num(n); }
    const p = v.level === 3 ? 100 - v.probs.slice(0, 3).reduce((a, b) => a + b, 0) : v.p;
    let n = 0;
    for (let b = 0; b < v.trials; b += 100) n += Math.min(100, v.trials - b) * p;
    return num(n / 100);
  },
  key: (v) => `${v.level}|${v.p}|${v.trials}|${v.probs.join(",")}|${v.ctx}`,
  features: (v): Features => ({ trials: v.trials }),
  show(v): Shown {
    if (v.level === 1) return { ask: `The probability that a biased spinner lands on ${COLOURS[v.ctx]} is ${decimalOf(v.p)}. The spinner is spun ${v.trials} times. Work out an estimate for the number of times it lands on ${COLOURS[v.ctx]}.`, answer: line(expectedOutcomes.answer(v)) };
    if (v.level === 2) return { ask: `A fair six-sided dice is rolled ${v.trials} times. Work out an estimate for the number of times it lands on ${DICE_EVENT[v.ctx][0]}.`, answer: line(expectedOutcomes.answer(v)) };
    const cell = (t: string, hidden = false) => ({ text: t, state: hidden ? ("hidden" as const) : ("supplied" as const) });
    const table = { type: "table", rows: [[cell("Colour"), ...COLOURS.map((c) => cell(c))], [cell("Probability"), ...v.probs.map((p, i) => cell(decimalOf(p), i === 3))]] } as unknown as Item;
    return {
      before: [text("A biased spinner can land on red, blue, green or yellow. The table shows the probabilities."), table],
      ask: `The spinner is spun ${v.trials} times. Work out an estimate for the number of times it lands on yellow.`,
      full: [line(decimalOf(v.probs[3]), "", "P(yellow) =")],
      answer: line(expectedOutcomes.answer(v)),
    };
  },
});

export const EXAM2_GEOSTATS = [pythagoras, polygonAngles, correlation, lineOfBestFit, stemAndLeaf, expectedOutcomes] as const;
