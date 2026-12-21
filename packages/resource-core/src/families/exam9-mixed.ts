/**
 * Exam-first families, batch 9 (21 Dec 2026; ./exam-helpers.ts): recognising graph shapes, the graph of tan, graphs of
 * proportion, adding money, volume problems with tanks and the cosine rule for an angle. Sketches and graphs come from
 * the Graph tool. Listed answers use a comma and a wide gap (N47).
 */
import type { Features } from "../engine/family";
import { examFamily, line, money, NB, num, text, type Item, type Shown } from "./exam-helpers";
import { diagram } from "./gm8-helpers";

const DEG = Math.PI / 180;
const join = (xs: readonly (number | string)[]) => xs.join(",   ");
const minus = (s: string) => s.replace(/^-/, "−");
const oneDp = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const nearEdge1dp = (x: number) => Math.abs(((x * 10) % 1) - 0.5) < 0.05;
const exactTenth = (x: number) => Math.abs(x * 10 - Math.round(x * 10)) < 1e-9;
/** 3 decimal places with their zeros (1.192), or an exact tenth as it is (0.5). */
const dp3 = (x: number) => minus(exactTenth(x) ? String(Math.round(x * 10) / 10) : x.toFixed(3));
type Eq =
  | { family: "polynomial"; a: number; b: number; c: number; cubic?: number }
  | { family: "reciprocal"; k: number; c: number };
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
/** A curve from the Graph tool; y = bx + c (no x² or x³ term) is drawn as a straight line between its end points. */
const fn = (id: string, equation: Eq, from: number, to: number) =>
  equation.family === "polynomial" && !equation.a && !equation.cubic
    ? { id, kind: "line", start: { x: r4(from), y: r4(equation.b * from + equation.c) }, end: { x: r4(to), y: r4(equation.b * to + equation.c) }, equationVisible: false }
    : { id, kind: "function", equation, from: r4(from), to: r4(to) };
/** Sketch axes: no grid and no numbers, only the axes, x, y and O (as Edexcel prints a sketch). */
const sketch = (x: [number, number], y: [number, number], yPer: number, objects: unknown[]): Item =>
  diagram("graph", { axes: { x: { negativeSquares: -x[0], positiveSquares: x[1], unitsPerSquare: 1 }, y: { negativeSquares: -y[0], positiveSquares: y[1], unitsPerSquare: yPer } }, grid: "none", originLabel: "O", objects });

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a12.15-graph-shapes: A12.15 Recognise and sketch the graphs of cubic functions (Year 9), with A12.14 (quadratics).
 * Exam parts: NOV 2020 1F Q22 / 1H Q3 (match y = x³, y = −x³, y = x² and y = 1/x to their graphs), NOV 2019 2F Q25a /
 * 2H Q5a (the graph of y = x³), MOCK SET 08 3F Q27 (y = x, y = x² and y = −x).
 * Answer, two ways: the shape the sketch was drawn from; and the drawn curve's own equation evaluated at five values
 * of x and compared with each equation offered.
 */
type GsValues = { level: number; shape: number; options: number[] };
// [printed equation, the Graph tool's equation, its own evaluator for the check]
const SHAPES: readonly { text: string; eq: Eq; f: (x: number) => number }[] = [
  { text: "*y* = *x*²", eq: { family: "polynomial", a: 1, b: 0, c: 0 }, f: (x) => x * x },
  { text: "*y* = −*x*²", eq: { family: "polynomial", a: -1, b: 0, c: 0 }, f: (x) => -x * x },
  { text: "*y* = *x*³", eq: { family: "polynomial", a: 0, b: 0, c: 0, cubic: 1 }, f: (x) => x ** 3 },
  { text: "*y* = −*x*³", eq: { family: "polynomial", a: 0, b: 0, c: 0, cubic: -1 }, f: (x) => -(x ** 3) },
  { text: "*y* = {1/*x*}", eq: { family: "reciprocal", k: 1, c: 0 }, f: (x) => 1 / x },
  { text: "*y* = −{1/*x*}", eq: { family: "reciprocal", k: -1, c: 0 }, f: (x) => -1 / x },
  { text: "*y* = 2*x* + 1", eq: { family: "polynomial", a: 0, b: 2, c: 1 }, f: (x) => 2 * x + 1 },
  { text: "*y* = 2 − *x*", eq: { family: "polynomial", a: 0, b: -1, c: 2 }, f: (x) => 2 - x },
];
// Level 3 always offers the drawn curve's mirror image (x² and −x², x³ and −x³, 1/x and −1/x): shape ^ 1.
const GS_DRAW: readonly number[][] = [[0, 1, 6, 7], [2, 3, 4, 0], [0, 1, 2, 3, 4, 5]];
const GS_POOL: readonly number[][] = [[0, 1, 6, 7], [0, 1, 2, 3, 4, 6], [0, 1, 2, 3, 4, 5]];
/** The curve inside y = ±6, as pieces [from, to] (the reciprocal skips x = 0). */
function pieces(s: number): [number, number][] {
  const e = SHAPES[s].eq;
  if (e.family === "reciprocal") return [[-2.8, -1 / 5.6], [1 / 5.6, 2.8]];
  if (e.family === "polynomial" && e.cubic) return [[-(5.6 ** (1 / 3)), 5.6 ** (1 / 3)]];
  if (e.family === "polynomial" && e.a !== 0) return [[-Math.sqrt(5.6), Math.sqrt(5.6)]];
  // A line: y = bx + c kept inside the axes (x within ±2.8, y within ±5.6), clear of the arrowheads.
  const lo = Math.max(-2.8, (e.b > 0 ? -5.6 - e.c : 5.6 - e.c) / e.b), hi = Math.min(2.8, (e.b > 0 ? 5.6 - e.c : -5.6 - e.c) / e.b);
  return [[lo, hi]];
}
export const graphShapes = examFamily<GsValues>({
  id: "a12.15-graph-shapes",
  version: 1,
  objective: "A12.15",
  title: "Recognise the shapes of graphs",
  levels: [
    { level: 1, name: "Lines and parabolas", adds: "y = x² is a U, y = −x² an upside-down U; a line slopes up for a positive gradient, down for a negative one." },
    { level: 2, name: "Cubics and reciprocals", adds: "y = x³ rises through O with a flat point; y = −x³ falls; y = 1/x has two separate branches." },
    { level: 3, name: "Mirror images", adds: "Tell a curve from its reflection: y = −x³ falls from top left; y = −1/x has branches top left and bottom right." },
  ],
  draw(r, level) {
    const shape = r.pick(GS_DRAW[level - 1]);
    const others = GS_POOL[level - 1].filter((s) => s !== shape);
    const options = level === 3 ? [shape, shape ^ 1] : [shape];
    while (options.length < 4) { const o = r.pick(others); if (!options.includes(o)) options.push(o); }
    for (let i = options.length - 1; i > 0; i--) { const j = r.int(0, i); [options[i], options[j]] = [options[j], options[i]]; }
    return { level, shape, options };
  },
  problems(v) {
    const out: string[] = [];
    if (!v.options.includes(v.shape)) out.push("The drawn graph is one of the options.");
    if (v.level === 3 && !v.options.includes(v.shape ^ 1)) out.push("Level 3 offers the mirror image.");
    return out;
  },
  answer: (v) => SHAPES[v.shape].text,
  check(v) {
    // The drawn equation, evaluated at five values of x, against each option's own rule.
    const e = SHAPES[v.shape].eq;
    const drawn = (x: number) => (e.family === "polynomial" ? (e.cubic ?? 0) * x ** 3 + e.a * x * x + e.b * x + e.c : e.family === "reciprocal" ? e.k / x + e.c : Number.NaN);
    const match = v.options.filter((o) => [-2, -1, 0.5, 1, 2].every((x) => Math.abs(SHAPES[o].f(x) - drawn(x)) < 1e-9));
    return match.length === 1 ? SHAPES[match[0]].text : "?";
  },
  key: (v) => `${v.level}|${v.shape}|${v.options.join(",")}`,
  features: (v): Features => ({ shape: v.shape }),
  show(v): Shown {
    const objects = pieces(v.shape).map(([a, b], i) => fn(`c${i}`, SHAPES[v.shape].eq, a, b));
    const pic = sketch([-3, 3], [-3, 3], 2, objects);
    return {
      before: [text("Here is a sketch of a graph."), pic, text(v.options.map((o) => SHAPES[o].text.replace(/ /g, NB)).join(` ${NB.repeat(6)} `))],
      ask: "Which of these equations could it be the graph of?",
      answer: line(graphShapes.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np15.02-proportion-graphs: NP15.02 Know the features of graphs that represent a direct or inverse proportion
 * situation (Year 9). Exam parts: graphs of direct proportion (a straight line through O), inverse proportion (a curve
 * y = k/x), and tables of values that show either.
 * Answer, two ways: the rule the sketch or table was made from; and the drawn values tested: y ÷ x the same for
 * direct, x × y the same for inverse.
 */
type PgValues = { level: number; kind: number; k: number; c: number; xs: number[] };
// kind: 0 direct (y = kx), 1 a line not through O (y = kx + c), 2 inverse (y = k/x), 3 a curve y = kx² (neither)
const PG_WORD = ["direct proportion", "neither", "inverse proportion", "neither"] as const;
const pgY = (v: PgValues, x: number) => (v.kind === 0 ? v.k * x : v.kind === 1 ? v.k * x + v.c : v.kind === 2 ? v.k / x : v.k * x * x);
export const proportionGraphs = examFamily<PgValues>({
  id: "np15.02-proportion-graphs",
  version: 1,
  objective: "NP15.02",
  title: "Graphs of direct and inverse proportion",
  starterForm: true,
  levels: [
    { level: 1, name: "Direct proportion", adds: "Direct proportion is a straight line through the origin; a line that misses O is not." },
    { level: 2, name: "Inverse proportion too", adds: "Inverse proportion is a curve y = k/x: as x doubles, y halves, and it never meets the axes." },
    { level: 3, name: "From a table", adds: "y ÷ x the same every time: direct. x × y the same every time: inverse. Neither: neither." },
  ],
  draw(r, level) {
    const kind = level === 1 ? r.pick([0, 1]) : r.int(0, 3);
    if (level < 3) return { level, kind, k: kind === 2 ? r.pick([2, 3, 4]) : kind === 3 ? 0.5 : r.pick([0.5, 1, 1.5]), c: kind === 1 ? r.pick([1, 2]) : 0, xs: [] };
    const k = kind === 2 ? r.pick([12, 24, 36, 60]) : r.int(2, 9), c = kind === 1 ? r.int(1, 9) : 0;
    const xs = kind === 2 ? r.pick([[1, 2, 3, 4], [1, 2, 3, 6], [2, 3, 4, 6]]) : r.pick([[1, 2, 3, 4], [1, 2, 4, 5], [2, 3, 5, 6]]);
    return { level, kind, k, c, xs };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 3 && v.kind === 2 && v.xs.some((x) => v.k % x !== 0)) out.push("Whole numbers in the table.");
    return out;
  },
  answer: (v) => PG_WORD[v.kind],
  check(v) {
    const xs = v.level === 3 ? v.xs : [1, 2, 3, 4];
    const ys = xs.map((x) => pgY(v, x));
    const same = (a: number[]) => a.every((t) => Math.abs(t - a[0]) < 1e-9);
    if (same(ys.map((y, i) => y / xs[i]))) return "direct proportion";
    if (same(ys.map((y, i) => y * xs[i]))) return "inverse proportion";
    return "neither";
  },
  key: (v) => `${v.level}|${v.kind}|${v.k}|${v.c}|${v.xs.join(",")}`,
  features: (v): Features => ({ kind: v.kind }),
  show(v): Shown {
    const ask = "Does this show *y* in direct proportion to *x*, *y* in inverse proportion to *x*, or neither?";
    if (v.level === 3) {
      const table = { type: "table", columns: ["*x*", ...v.xs.map(String)], rows: [["*y*", ...v.xs.map((x) => num(pgY(v, x)))].map((t) => ({ text: t, state: "supplied" as const }))] } as unknown as Item;
      return { before: [text("Here is a table of values."), table], ask, answer: line(proportionGraphs.answer(v)) };
    }
    const e: Eq = v.kind === 2 ? { family: "reciprocal", k: v.k, c: 0 } : v.kind === 3 ? { family: "polynomial", a: v.k, b: 0, c: 0 } : { family: "polynomial", a: 0, b: v.k, c: v.c };
    const to = v.kind === 3 ? Math.sqrt(5 / v.k) : v.kind === 2 ? 5 : Math.min(5, (5 - v.c) / v.k);
    const pic = sketch([0, 5], [0, 5], 1, [fn("c0", e, v.kind === 2 ? v.k / 5 : 0, to)]);
    return { before: [text("Here is a sketch of a graph of *y* against *x*."), pic], ask, answer: line(proportionGraphs.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a22.04-tan-graph: A22.04 Plot and use the key features of the graph of y = tan x (Year 11). Exam parts: NOV 2018 3H
 * Q11 (asymptotes at 90 and 270), MOCK SET 07 2H Q20b (tan x = 1, its period of 180, four solutions from −360 to 360),
 * MOCK SET 04 2H Q16b (recognising y = tan x).
 * Answer, two ways: the period of 180 (tan(180 + x) = tan x, tan(180 − x) = −tan x); and a scan of every whole degree
 * (or tenth of a degree) of the range for the same value.
 */
type TgValues = { level: number; kind: number; a: number; s: number; range: number };
// Level 1 ranges of x for the sketch.
const TG_RANGE: readonly [number, number][] = [[0, 360], [-180, 180], [0, 720], [-360, 360]];
const tan = (x: number) => Math.tan(x * DEG);
const nearT = (a: number, b: number) => Math.abs(a - b) < 1e-7;
export const tanGraph = examFamily<TgValues>({
  id: "a22.04-tan-graph",
  version: 1,
  objective: "A22.04",
  title: `The graph of tan${NB}*x*`,
  columns: 1,
  levels: [
    { level: 1, name: "Key features", adds: "y = tan x crosses the x-axis at 0, 180 and 360 and has asymptotes at x = 90 and x = 270." },
    { level: 2, name: "Symmetry", adds: "tan repeats every 180°: tan(180 + x) = tan x; tan(180 − x) = tan(360 − x) = −tan x." },
    { level: 3, name: "Every solution", adds: "tan x = 1 has x = 45, then add or take 180: −315, −135, 45, 225 for −360 ≤ x ≤ 360." },
  ],
  draw(r, level) {
    if (level === 1) return { level, kind: r.int(0, 1), a: 0, s: 0, range: r.int(0, 3) };
    if (level === 2) return { level, kind: r.int(0, 3), a: r.int(1, 8) * 10, s: 0, range: 0 };
    return { level, kind: r.int(0, 1), a: r.int(1, 8) * 10 + r.pick([0, 5]), s: r.pick([-1, 1]), range: 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level > 1 && v.a === 45 && v.level === 2) out.push("Not 45° at level 2 (tan 45 = 1 is level 3's).");
    return out;
  },
  answer(v) {
    if (v.level === 1) {
      // Zeros at multiples of 180, asymptotes half way between, inside the range.
      const [lo, hi] = TG_RANGE[v.range], out: number[] = [];
      for (let x = lo; x <= hi; x += 90) if ((((x / 90) % 2) + 2) % 2 === (v.kind === 0 ? 0 : 1)) out.push(x);
      return v.kind === 0 ? join(out.map((x) => minus(String(x)))) : join(out.map((x) => `*x* = ${minus(String(x))}`));
    }
    if (v.level === 2) {
      const t = Math.round(tan(v.a) * 1000) / 1000;
      if (v.kind === 0) return dp3(t); // tan(180 + a)
      if (v.kind === 1) return dp3(-t); // tan(180 − a)
      if (v.kind === 2) return dp3(-t); // tan(360 − a)
      return `${180 + v.a}°`; // another x in 180..270 with tan x = tan a
    }
    // Level 3: tan x = ±tan a for −360 ≤ x ≤ 360 (kind 0) or 0 ≤ x ≤ 720 (kind 1): the base angle plus multiples of 180.
    const base = v.s > 0 ? v.a : 180 - v.a;
    const [lo, hi] = v.kind === 0 ? [-360, 360] : [0, 720];
    const out: number[] = [];
    for (let k = -3; k <= 4; k++) { const x = base + 180 * k; if (x >= lo && x <= hi) out.push(x); }
    return join(out.map((x) => `${minus(String(x))}°`));
  },
  check(v) {
    if (v.level === 1) {
      const zeros: number[] = [], gaps: number[] = [];
      const [lo, hi] = TG_RANGE[v.range];
      for (let x = lo; x <= hi; x++) { const c = Math.cos(x * DEG); if (Math.abs(c) < 1e-12) gaps.push(x); else if (Math.abs(Math.sin(x * DEG)) < 1e-12) zeros.push(x); }
      return v.kind === 0 ? join(zeros.map((x) => minus(String(x)))) : join(gaps.map((x) => `*x* = ${minus(String(x))}`));
    }
    const given = Math.round(tan(v.a) * 1000) / 1000;
    if (v.level === 2) {
      if (v.kind < 3) { const t = [180 + v.a, 180 - v.a, 360 - v.a][v.kind]; return dp3(Math.sign(tan(t)) * given); }
      for (let x = 180; x <= 270; x++) if (nearT(tan(x), tan(v.a))) return `${x}°`;
      return "?";
    }
    const want = v.s * tan(v.a);
    const [lo, hi] = v.kind === 0 ? [-360, 360] : [0, 720];
    const out: string[] = [];
    for (let x = lo; x <= hi; x++) if (Math.abs(Math.cos(x * DEG)) > 1e-9 && nearT(tan(x), want)) out.push(`${minus(String(x))}°`);
    return join(out);
  },
  key: (v) => `${v.level}|${v.kind}|${v.a}|${v.s}|${v.range}`,
  features: (v): Features => ({ kind: v.kind }),
  show(v): Shown {
    const range = (lo: number, hi: number) => `${minus(String(lo))}${NB}≤${NB}*x*${NB}≤${NB}${hi}`;
    const graph = (lo: number, hi: number, numbered: boolean): Item => {
      const per = hi - lo > 360 ? 45 : 30;
      const curve = { id: "t", kind: "function", equation: { family: "trig", fn: "tan", amplitude: 1, multiplier: 1, shift: 0, c: 0 }, from: lo, to: hi };
      return diagram("graph", { axes: { x: { negativeSquares: Math.round(-lo / per), positiveSquares: Math.round(hi / per), unitsPerSquare: per, labelEvery: 90 / per }, y: { negativeSquares: 3, positiveSquares: 3, unitsPerSquare: 1 } }, grid: numbered ? "2mm" : "none", originLabel: "O", objects: [curve] });
    };
    if (v.level === 1) {
      const [lo, hi] = TG_RANGE[v.range];
      const ask = v.kind === 0 ? "Write down all the values of *x* for which *y* = 0." : "Write down the equations of all the asymptotes of the graph.";
      return { before: [text(`Here is a sketch of the graph of *y* = tan${NB}*x* for ${range(lo, hi)}.`), graph(lo, hi, false)], ask, answer: line(tanGraph.answer(v)) };
    }
    const t = Math.round(tan(v.a) * 1000) / 1000;
    if (v.level === 2) {
      const given = `tan${NB}${v.a}° = ${dp3(t)} correct to 3 decimal places.`;
      const intro = [text(`Here is the graph of *y* = tan${NB}*x* for ${range(0, 360)}.`), graph(0, 360, true)];
      if (v.kind < 3) return { before: intro, ask: `${given} Use the graph to write down the value of tan${NB}${[180 + v.a, 180 - v.a, 360 - v.a][v.kind]}°.`, answer: line(tanGraph.answer(v)) };
      return { before: intro, ask: `${given} Use the graph to find the value of *x* between 180 and 270 for which tan${NB}*x* = ${dp3(t)}.`, answer: line(tanGraph.answer(v), "", "*x* =") };
    }
    const [lo, hi] = v.kind === 0 ? [-360, 360] : [0, 720];
    const value = v.s > 0 ? dp3(t) : dp3(-t);
    const one = v.s > 0 ? v.a : 180 - v.a;
    return {
      before: [text(`Here is the graph of *y* = tan${NB}*x* for ${range(lo, hi)}.`), graph(lo, hi, true)],
      ask: `One solution of tan${NB}*x* = ${value}${v.a === 45 ? "" : " (correct to 3 decimal places)"} is *x* = ${one}. Find all the solutions of tan${NB}*x* = ${value} for ${range(lo, hi)}.`,
      answer: line(tanGraph.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np2.03-add-money: NP2.03 Add decimals with the same, and different, numbers of decimal places (Year 7). Exam parts:
 * NOV 2021 1F Q9 (add money amounts, then the change from £10), NOV 2022 1F Q6 (costs including £24.50 twice, from
 * £200), MOCK SET 03 1F Q9 (a bill against £10).
 * Answer, two ways: whole pence added; and the decimals lined up by the point and added column by column.
 */
type AmValues = { level: number; xs: number[]; pay: number; ctx: number; idx: number[] };
const AM_ITEMS: readonly [string, number, number][][] = [
  [["a sandwich", 250, 495], ["a drink", 95, 260], ["a bag of crisps", 65, 150], ["an apple", 35, 80], ["a muffin", 145, 295]],
  [["a T-shirt", 799, 1899], ["a cap", 499, 1250], ["a pair of socks", 250, 699], ["a scarf", 899, 1599]],
  [["a notebook", 120, 399], ["a pen", 45, 175], ["a ruler", 60, 150], ["a calculator", 699, 1299], ["a glue stick", 89, 199]],
];
const AM_SHOP = ["a café", "a clothes shop", "a stationery shop"] as const;
/** A decimal sum column by column from the written decimals (the check). */
function columnAdd(ds: string[]): string {
  const parts = ds.map((d) => d.split("."));
  const dp = Math.max(...parts.map((p) => (p[1] ?? "").length));
  let total = 0n;
  for (const [w, f = ""] of parts) total += BigInt(w + f.padEnd(dp, "0"));
  const s = total.toString().padStart(dp + 1, "0");
  const whole = s.slice(0, s.length - dp), frac = s.slice(s.length - dp).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}
const pounds = (p: number) => (p / 100).toFixed(2);
export const addMoney = examFamily<AmValues>({
  id: "np2.03-add-money",
  version: 1,
  objective: "NP2.03",
  title: "Adding decimals and money",
  starterForm: true,
  levels: [
    { level: 1, name: "Line up the points", adds: "12.7 + 3.45: line up the decimal points, write 12.70, then add column by column." },
    { level: 2, name: "A bill", adds: "Add the prices on a bill: £2.95 + £1.40 + £0.85 = £5.20." },
    { level: 3, name: "The change", adds: "Add the bill, then take it from the money paid: £10 − £7.35 = £2.65." },
  ],
  draw(r, level) {
    if (level === 1) {
      const a = r.int(10, 999) / r.pick([10, 100]), b = r.int(10, 9999) / r.pick([10, 100, 1000]);
      return { level, xs: [a, b], pay: 0, ctx: 0, idx: [] };
    }
    const ctx = r.int(0, 2), n = r.int(3, 4), items = AM_ITEMS[ctx];
    const xs: number[] = [];
    const used: number[] = [];
    while (xs.length < n) { const i = r.int(0, items.length - 1); if (used.includes(i)) continue; used.push(i); const [, lo, hi] = items[i]; xs.push(5 * r.int(Math.ceil(lo / 5), Math.floor(hi / 5)) - (r.chance(0.3) ? 1 : 0)); }
    return { level, xs, pay: level === 3 ? r.pick([1000, 2000, 5000]) : 0, ctx, idx: used };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 1) {
      const dp = v.xs.map((x) => (String(x).split(".")[1] ?? "").length);
      if (dp[0] === dp[1] || dp.includes(0)) out.push("Different numbers of decimal places, both decimals.");
    }
    if (v.level > 1 && new Set(v.xs).size < v.xs.length) out.push("Different prices.");
    if (v.level === 3 && (v.xs.reduce((a, b) => a + b, 0) >= v.pay || v.pay - v.xs.reduce((a, b) => a + b, 0) > 0.6 * v.pay)) out.push("The bill under the money paid, using most of it.");
    if (v.level === 2 && v.xs.reduce((a, b) => a + b, 0) % 100 === 0) out.push("Not a whole number of pounds.");
    return out;
  },
  answer(v) {
    if (v.level === 1) { const dp = Math.max(...v.xs.map((x) => (String(x).split(".")[1] ?? "").length)); return num(Number((v.xs[0] + v.xs[1]).toFixed(dp))); }
    const total = v.xs.reduce((a, b) => a + b, 0);
    return money(v.level === 3 ? v.pay - total : total);
  },
  check(v) {
    if (v.level === 1) return num(Number(columnAdd(v.xs.map(String))));
    const total = columnAdd(v.xs.map(pounds));
    const t = Math.round(Number(total) * 100);
    return money(v.level === 3 ? v.pay - t : t);
  },
  key: (v) => `${v.level}|${v.xs.join(",")}|${v.idx.join(",")}|${v.pay}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) return { ask: `Work out ${v.xs[0]} + ${v.xs[1]}`, answer: line(addMoney.answer(v)) };
    const items = AM_ITEMS[v.ctx];
    const names = v.idx.map((i) => items[i][0]);
    const list = v.xs.map((p, i) => `${names[i]} for ${money(p)}`);
    const bought = `Sam buys ${list.slice(0, -1).join(", ")} and ${list[list.length - 1]} at ${AM_SHOP[v.ctx]}.`;
    if (v.level === 2) return { ask: `${bought} Work out the total cost.`, answer: line(addMoney.answer(v)) };
    return { ask: `${bought} Sam pays with a ${money(v.pay)} note. How much change should Sam get?`, answer: line(addMoney.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm14.07-tank-volume: GM14.07 Solve practical problems involving the volume of solids (Year 10). Exam parts: NOV 2023
 * 2F Q28 / 2H Q7 (a cylindrical tank, litres, a rate in litres per minute, the time to fill it), NOV 2022 3F Q24 / 3H Q4
 * (four cylindrical tanks in litres), MOCK SET 06 3F Q21 (a cylinder filled to 7/8 of its height).
 * Answer, two ways: volume = base area × height, then ÷ 1000 and ÷ the rate; and the volume built up in half-centimetre layers,
 * then the minutes counted until the water reaches it.
 */
type TvValues = { level: number; l: number; w: number; h: number; r: number; rate: number; fill: number };
const tvLitres = (v: TvValues) => (v.level === 3 ? (Math.PI * v.r * v.r * v.h * v.fill) / 4 / 1000 : (v.l * v.w * v.h) / 1000);
export const tankVolume = examFamily<TvValues>({
  id: "gm14.07-tank-volume",
  version: 1,
  objective: "GM14.07",
  title: "Volume problems: filling tanks",
  levels: [
    { level: 1, name: "Litres in a tank", adds: "Volume in cm³, then 1000 cm³ = 1 litre." },
    { level: 2, name: "Time to fill", adds: "Litres in the tank ÷ litres a minute = minutes to fill it." },
    { level: 3, name: "A cylinder, part full", adds: "πr²h for the cylinder, times the fraction filled, in litres, then ÷ the rate, to the nearest minute." },
  ],
  draw(r, level) {
    if (level === 3) return { level, l: 0, w: 0, h: r.int(6, 15) * 10, r: r.int(3, 10) * 5, rate: r.pick([4, 5, 6, 8, 10, 12, 15]), fill: r.pick([2, 3, 4]) };
    return { level, l: r.int(4, 12) * 10, w: r.int(5, 12) * 5, h: r.int(2, 6) * 10, r: 0, rate: level === 2 ? r.pick([2, 3, 4, 5, 6, 8, 10, 12]) : 0, fill: 4 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level < 3 && (v.l <= v.w || v.h > v.l)) out.push("A believable fish tank: longer than it is wide, no taller than it is long.");
    if (v.level === 2 && !Number.isInteger(tvLitres(v) / v.rate)) out.push("A whole number of minutes at level 2.");
    if (v.level === 2 && (tvLitres(v) / v.rate < 5 || tvLitres(v) / v.rate > 120)) out.push("5 to 120 minutes.");
    if (v.level === 3) { const m = tvLitres(v) / v.rate; if (m < 3 || m > 180 || Math.abs((m % 1) - 0.5) < 0.05) out.push("3 to 180 minutes, not near a half."); }
    return out;
  },
  answer(v) {
    if (v.level === 1) return `${num(tvLitres(v))} litres`;
    const m = tvLitres(v) / v.rate;
    return `${num(Math.round(m))} minutes`;
  },
  check(v) {
    // Layers: each holds the base area × its depth in cm³; count layers, then minutes until the water covers the volume.
    const layer = v.level === 3 ? Math.PI * v.r * v.r : v.l * v.w;
    // Half-centimetre layers: a three-quarters depth can end on a half (52.5 cm).
    let cm3 = 0;
    const depth = v.level === 3 ? (v.h * v.fill) / 4 : v.h;
    for (let d = 0; d < depth * 2; d++) cm3 += layer / 2;
    const litres = cm3 / 1000;
    if (v.level === 1) return `${num(Math.round(litres * 1000) / 1000)} litres`;
    if (v.level === 2) { let t = 0; while (t * v.rate < litres - 1e-9) t++; return `${num(t)} minutes`; }
    return `${num(Math.round(litres / v.rate))} minutes`;
  },
  key: (v) => `${v.level}|${v.l}|${v.w}|${v.h}|${v.r}|${v.rate}|${v.fill}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const cm = (n: number) => `${num(n)}${NB}cm`;
    const box = `A fish tank is a cuboid ${cm(v.l)} long, ${cm(v.w)} wide and ${cm(v.h)} high.`;
    if (v.level === 1) return { before: [text("1 litre = 1000 cm³")], ask: `${box} Work out how many litres of water the tank holds when it is full.`, answer: line(tankVolume.answer(v)) };
    if (v.level === 2) return { before: [text("1 litre = 1000 cm³")], ask: `${box} The empty tank is filled with water at ${v.rate} litres a minute. How many minutes does it take to fill the tank?`, answer: line(tankVolume.answer(v)) };
    const part = ["", "", "half", "three-quarters", "full"][v.fill];
    return {
      before: [text("1 litre = 1000 cm³")],
      ask: `A water tank is a cylinder with radius ${cm(v.r)} and height ${cm(v.h)}. The empty tank is filled with water at ${v.rate} litres a minute until it is ${part === "full" ? "full" : `${part} full`}. How long does this take? Give your answer to the nearest minute.`,
      answer: line(tankVolume.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm17.13-cosine-rule-angle: GM17.13 Use the cosine rule to find a missing angle (Year 11). Exam parts: NOV 2023 1H Q20
 * (cos B = −0.5, so B = 120°), MOCK SET 07 2H Q13 (an angle by the cosine rule, to 1 decimal place), NOV 2019 3H Q18.
 * Answer, two ways: cos C = (a² + b² − c²) ÷ 2ab; and the triangle placed on axes (C at the origin, B on the x-axis),
 * A found from its two distances, then the angle at C by atan2.
 */
type CaValues = { level: number; a: number; b: number; c: number; names: number; kind: number };
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** cos C = (a² + b² − c²) ÷ 2ab in its simplest form, as [numerator, denominator]. */
const caCos = (v: CaValues): [number, number] => { const n = v.a * v.a + v.b * v.b - v.c * v.c, d = 2 * v.a * v.b, g = gcd(n, d) || 1; return [n / g, d / g]; };
const fracText = ([n, d]: [number, number]) => (d === 1 ? minus(String(n)) : `${n < 0 ? "−" : ""}{${Math.abs(n)}/${d}}`);
const CA_NAMES = ["ABC", "PQR", "XYZ", "DEF", "LMN"] as const;
const caAngle = (v: CaValues) => Math.acos((v.a * v.a + v.b * v.b - v.c * v.c) / (2 * v.a * v.b)) / DEG;
/** Whole-number triangles with an angle of exactly 60° or 120° opposite c (c² = a² + b² ∓ ab). */
const CA_EXACT: [number, number, number][] = [];
for (let a = 2; a <= 20; a++) for (let b = a + 1; b <= 20; b++) for (const s of [-1, 1]) {
  const c = Math.sqrt(a * a + b * b + s * a * b);
  if (Number.isInteger(c) && c <= 30) CA_EXACT.push([a, b, c]);
}
export const cosineRuleAngle = examFamily<CaValues>({
  id: "gm17.13-cosine-rule-angle",
  version: 1,
  objective: "GM17.13",
  title: "Cosine rule: a missing angle",
  levels: [
    { level: 1, name: "An acute angle", adds: "cos C = (a² + b² − c²) ÷ 2ab, then the inverse cosine, to 1 decimal place." },
    { level: 2, name: "An obtuse angle", adds: "c² more than a² + b² makes cos C negative: the angle is obtuse." },
    { level: 3, name: "Exact values", adds: "No calculator: cos C as a fraction in its simplest form; cos C = −{1/2} gives C = 120° exactly, {1/2} gives 60°." },
  ],
  draw(r, level) {
    const names = r.int(0, CA_NAMES.length - 1);
    if (level === 3 && r.chance(0.2)) { const [a, b, c] = r.pick(CA_EXACT); return { level, a, b, c, names, kind: 1 }; }
    if (level === 3) return { level, a: r.int(2, 9), b: r.int(2, 9), c: r.int(2, 12), names, kind: 0 };
    return { level, a: r.int(4, 15), b: r.int(4, 15), c: r.int(3, 25), names, kind: 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.a + v.b <= v.c || v.a + v.c <= v.b || v.b + v.c <= v.a) out.push("A real triangle.");
    else {
      const C = caAngle(v);
      if (v.level === 1 && (C >= 85 || C < 20)) out.push("An acute angle from 20° to 85°.");
      if (v.level === 2 && (C <= 95 || C > 160)) out.push("An obtuse angle from 95° to 160°.");
      if (v.level < 3 && nearEdge1dp(C)) out.push("Not near a rounding edge.");
    }
    if (v.a === v.b) out.push("Two different sides next to the angle.");
    if (v.level === 3 && v.kind === 0) { const [n, d] = caCos(v); if (n === 0 || d === 1 || d === 2 || d > 40) out.push("A fraction, not 0 or ±{1/2}, denominator at most 40."); }
    return out;
  },
  answer: (v) => (v.level === 3 && v.kind === 0 ? fracText(caCos(v)) : v.level === 3 ? `${Math.round(caAngle(v))}°` : `${oneDp(caAngle(v))}°`),
  check(v) {
    // C at the origin, B at (a, 0); A where it is b from C and c from B.
    const x = (v.a * v.a + v.b * v.b - v.c * v.c) / (2 * v.a), y = Math.sqrt(Math.max(0, v.b * v.b - x * x));
    const C = Math.atan2(y, x) / DEG;
    if (v.level === 3 && v.kind === 0) {
      // cos C = x ÷ b from the placed triangle; the smallest denominator that gives it.
      const cos = x / v.b;
      for (let d = 1; d <= 400; d++) { const n = Math.round(cos * d); if (Math.abs(n / d - cos) < 1e-9) return fracText([n, d]); }
      return "?";
    }
    return v.level === 3 ? `${Math.round(C)}°` : `${oneDp(C)}°`;
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.names}|${v.kind}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    // The angle asked is at the third letter, between the sides a and b.
    const [P, Q, R] = CA_NAMES[v.names].split("");
    const cm = (n: number) => `${n}${NB}cm`;
    const given = `In triangle *${P}${Q}${R}*, *${Q}${R}* = ${cm(v.a)}, *${P}${R}* = ${cm(v.b)} and *${P}${Q}* = ${cm(v.c)}.`;
    if (v.level === 3 && v.kind === 0) return { ask: `${given} Work out the exact value of cos${NB}*${P}${R}${Q}*. Give your answer as a fraction in its simplest form.`, answer: line(cosineRuleAngle.answer(v), "", `cos${NB}*${P}${R}${Q}* =`) };
    const tail = v.level === 3 ? "You must show your working." : "Give your answer correct to 1 decimal place.";
    return { ask: `${given} Work out the size of angle *${P}${R}${Q}*. ${tail}`, answer: line(cosineRuleAngle.answer(v)) };
  },
});

export const EXAM9_MIXED = [graphShapes, proportionGraphs, tanGraph, addMoney, tankVolume, cosineRuleAngle] as const;
