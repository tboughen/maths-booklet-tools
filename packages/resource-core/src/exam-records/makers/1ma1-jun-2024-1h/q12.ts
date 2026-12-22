/**
 * June 2024 1H Q12: nine lettered sketch graphs (two straight lines, two parabolas, a three-root cubic, y = x³ and its
 * mirror, y = k/x and its mirror); give the letter of the graph that could be (i) y = x² − c, (ii) y = −x³ and
 * (iii) y = −k/x.
 * Difficulty kept: the same nine sketches every time, so each asked equation always has its mirror image among the
 * graphs (−x² + c beside x² − c, x³ beside −x³, k/x beside −k/x) and the three asked forms and signs never change;
 * c and k stay single-digit positive whole numbers. What varies: c, k and which letter each sketch has. Sketches stay
 * in cells of their own kind (curves of the Graph tool's polynomial kind among the five polynomial cells, the two
 * reciprocals between themselves, the two lines between themselves), so the card's diagrams keep one shape.
 */
import type { Features } from "../../../engine/family";
import type { ExamMaker, Slots } from "../../maker";

/** The sketches, by id. */
type Shape = "quadDown" | "quadUp" | "cubic3" | "cubeUp" | "cubeDown" | "recipUp" | "recipDown" | "lineUp" | "lineDown";
type V = { c: number; k: number; order: Shape[] };

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "J"] as const;
/** Cells by the kind of object the card draws in them (exam layout: A C E F H curves, B J reciprocals, D G lines). */
const POLY_CELLS = [0, 2, 4, 5, 7], RECIP_CELLS = [1, 8], LINE_CELLS = [3, 6];
const POLY: Shape[] = ["quadDown", "quadUp", "cubic3", "cubeUp", "cubeDown"];
const RECIP: Shape[] = ["recipUp", "recipDown"];
const LINES: Shape[] = ["lineUp", "lineDown"];

/** What each sketch draws (graph units: x −6 to 6, y −4 to 8): y = cubic x³ + a x² + b x + c over [from, to]. */
type Poly = { cubic: number; a: number; b: number; c: number; from: number; to: number };
const POLY_DRAW: Record<string, Poly> = {
  quadDown: { cubic: 0, a: -0.55, b: 0, c: 3.2, from: -3.2, to: 3.2 },
  quadUp: { cubic: 0, a: 0.55, b: 0, c: -3.2, from: -3.2, to: 3.2 },
  cubic3: { cubic: 0.8, a: 0, b: -3.2, c: 0, from: -2.45, to: 2.45 },
  cubeUp: { cubic: 0.14, a: 0, b: 0, c: 0, from: -3, to: 3 },
  cubeDown: { cubic: -0.14, a: 0, b: 0, c: 0, from: -3, to: 3 },
};
/** y = k/x, drawn as two branches [−5.6, −0.95] and [0.95, 5.6]. */
const RECIP_K: Record<string, number> = { recipUp: 3.6, recipDown: -3.6 };
/** Straight lines by their end points. */
const LINE_DRAW: Record<string, [number, number, number, number]> = {
  lineUp: [-4.8, -1.888, 4.5, 3.32],
  lineDown: [-3.8, 3.8, 3.4, -3.4],
};

const PART_SHAPE: Record<string, Shape> = { "12i": "quadUp", "12ii": "cubeDown", "12iii": "recipDown" };

const isPerm = (xs: readonly string[], of: readonly string[]) => xs.length === of.length && of.every((s) => xs.includes(s));
const fmt = (x: number) => Math.round(x * 1e4) / 1e4;

/** The drawn curve of a cell as a function of x (null where it has no value), read from the numbers the card prints. */
function drawn(v: V, cell: number): (x: number) => number | null {
  const s = slotsOf(v);
  if (POLY_CELLS.includes(cell)) {
    const [d, a, b, c] = ["cubic", "a", "b", "c"].map((n) => s[`p${cell}_${n}`] as number);
    return (x) => d * x ** 3 + a * x * x + b * x + c;
  }
  if (RECIP_CELLS.includes(cell)) {
    const k = s[`r${cell}_k`] as number;
    return (x) => (x === 0 ? null : k / x);
  }
  const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((n) => s[`l${cell}_${n}`] as number);
  return (x) => y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
}

/** A graph's look, scale-free: how fast it grows, its signs far left and far right, where it meets the y-axis, how many times it crosses the x-axis. */
function look(f: (x: number) => number | null): string {
  const sg = (y: number | null) => (y === null ? "none" : Math.abs(y) < 1e-9 ? "0" : y > 0 ? "+" : "-");
  const big = f(1000), mid = f(100);
  const growth = big !== null && mid !== null && mid !== 0 ? Math.round(Math.log10(Math.abs(big / mid))) : NaN;
  let crossings = 0, last: string | null = null;
  for (let i = -4000; i <= 4000; i++) {
    const s = sg(f(i / 40 + 1e-7));
    if (s === "none") { last = null; continue; }
    if (s === "0") continue;
    if (last && s !== last) crossings++;
    last = s;
  }
  return [growth, sg(f(-1000)), sg(f(1000)), sg(f(0)), crossings].join("|");
}

/** The asked equation of a part as a function. */
function asked(v: V, part: string): (x: number) => number | null {
  if (part === "12i") return (x) => x * x - v.c;
  if (part === "12ii") return (x) => -(x ** 3);
  return (x) => (x === 0 ? null : -v.k / x);
}

function slotsOf(v: V): Slots {
  const out: Slots = { c: v.c, k: v.k };
  v.order.forEach((shape, cell) => {
    if (POLY_CELLS.includes(cell)) {
      const p = POLY_DRAW[shape] ?? POLY_DRAW.quadUp;
      for (const [n, x] of Object.entries(p)) out[`p${cell}_${n}`] = x;
    } else if (RECIP_CELLS.includes(cell)) {
      out[`r${cell}_k`] = RECIP_K[shape] ?? 3.6;
    } else {
      const [x1, y1, x2, y2] = LINE_DRAW[shape] ?? LINE_DRAW.lineUp;
      Object.assign(out, { [`l${cell}_x1`]: x1, [`l${cell}_y1`]: y1, [`l${cell}_x2`]: x2, [`l${cell}_y2`]: y2 });
    }
  });
  for (const [part, shape] of Object.entries(PART_SHAPE)) out[`ans_${part.slice(2)}`] = LETTERS[v.order.indexOf(shape)] ?? "?";
  return out;
}

function shuffle<T>(xs: readonly T[], int: (lo: number, hi: number) => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) { const j = int(0, i); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q12",
  version: 1,
  title: "Match quadratic, cubic and reciprocal equations to sketch graphs",
  draw(r) {
    const int = (lo: number, hi: number) => r.int(lo, hi);
    const poly = shuffle(POLY, int), recip = shuffle(RECIP, int), lines = shuffle(LINES, int);
    const order: Shape[] = [];
    POLY_CELLS.forEach((cell, i) => (order[cell] = poly[i]));
    RECIP_CELLS.forEach((cell, i) => (order[cell] = recip[i]));
    LINE_CELLS.forEach((cell, i) => (order[cell] = lines[i]));
    return { c: r.int(2, 9), k: r.int(2, 9), order };
  },
  problems(v) {
    const out: string[] = [];
    if (!Number.isInteger(v.c) || v.c < 2 || v.c > 9) out.push("c in y = x² − c is not a whole number from 2 to 9.");
    if (!Number.isInteger(v.k) || v.k < 2 || v.k > 9) out.push("k in y = −k/x is not a whole number from 2 to 9.");
    if (!Array.isArray(v.order) || v.order.length !== 9) { out.push("There are not nine graphs."); return out; }
    if (!isPerm(POLY_CELLS.map((i) => v.order[i]), POLY)) out.push("The curve cells do not hold the five polynomial sketches once each.");
    if (!isPerm(RECIP_CELLS.map((i) => v.order[i]), RECIP)) out.push("The reciprocal cells do not hold y = k/x and its mirror.");
    if (!isPerm(LINE_CELLS.map((i) => v.order[i]), LINES)) out.push("The line cells do not hold the two lines.");
    // Every asked equation has exactly one graph with its look.
    if (!out.length)
      for (const part of Object.keys(PART_SHAPE)) {
        const want = look(asked(v, part));
        const n = v.order.filter((_, cell) => look(drawn(v, cell)) === want).length;
        if (n !== 1) out.push(`Part ${part}: ${n} graphs could have the equation, not one.`);
      }
    return out;
  },
  // Way 1: the letter of the cell holding the sketch drawn for the asked form.
  answers: (v) => Object.fromEntries(Object.entries(PART_SHAPE).map(([part, shape]) => [part, LETTERS[v.order.indexOf(shape)] ?? "?"])),
  // Way 2: the asked equation's look (growth, end signs, y-intercept, x-axis crossings) against each drawn curve's look,
  // the curves read back from the numbers the card's diagrams print.
  checks(v) {
    const out: Record<string, string> = {};
    for (const part of Object.keys(PART_SHAPE)) {
      const want = look(asked(v, part));
      const hits = LETTERS.filter((_, cell) => look(drawn(v, cell)) === want);
      out[part] = hits.length === 1 ? hits[0] : "?";
    }
    return out;
  },
  key: (v) => `${v.c}|${v.k}|${v.order.join(",")}`,
  features: (v): Features => ({
    graphs: [...v.order].sort().join(","),
    i: `x² − c, c whole ${v.c >= 2 && v.c <= 9 ? "2 to 9" : "other"}`,
    ii: "−x³",
    iii: `−k/x, k whole ${v.k >= 2 && v.k <= 9 ? "2 to 9" : "other"}`,
    mirrors: (["quadDown", "cubeUp", "recipUp"] as Shape[]).every((s) => v.order.includes(s)) ? "all present" : "missing",
  }),
  slots: (v) => {
    const s = slotsOf(v);
    for (const key of Object.keys(s)) if (typeof s[key] === "number") s[key] = fmt(s[key] as number);
    return s;
  },
};
export default maker;
