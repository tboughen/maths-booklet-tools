/**
 * June 2024 2H Q5: (a) complete a six-column table of values for y = x² + bx (b = ±1, no constant) with three of the
 * y values given; (b) draw the curve on a 2 mm grid (2 cm a unit across, 1 cm a unit up); (c) use the graph to
 * estimate the two solutions of x² + bx = k, read where the curve meets the line y = k.
 *
 * Difficulty kept: the same two-term quadratic with a coefficient of x of size 1 (so the table is the exam's own
 * numbers, mirrored when b = +1), six whole x values centred on the turning point (it sits half-way between two
 * columns), the same three cells blank (the 2nd, 4th and 6th columns: one negative x among them, and the blank
 * answers are 2, 0 and 6 either way; the mirror leaves x = 0 blank where the exam leaves x = 1, both giving 0), the same grid; k a whole number from 1 to 5 whose line meets the curve twice inside the table's
 * range at irrational x (1 + 4k not a square), so both readings are estimates to 1 d.p., never on a grid crossing,
 * and neither root's second decimal place is close to 5 (no borderline reading). Only seven sets of values keep all
 * of this (b = −1 with k = 1, 3, 5 and b = +1 with k = 1, 3, 4, 5); a wider draw would change the question.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { add, frac, mul, type Fraction } from "../../../engine/fraction";

type V = { b: number; k: number };

const MINUS = "\u2212";
const signed = (n: number) => (n < 0 ? `${MINUS}${-n}` : String(n));
/** ASCII minus for the diagram tools' numeric strings. */
const ascii = (n: number) => String(n);
/** The six x values: whole numbers centred on the turning point x = −b/2. */
const xsOf = (v: V) => Array.from({ length: 6 }, (_, i) => (v.b < 0 ? -2 : -3) + i);
const yOf = (v: V, x: number) => x * x + v.b * x;
/** The blank columns: the 2nd, 4th and 6th, as on the exam. */
const HIDDEN = [1, 3, 5];
const GIVEN = [0, 2, 4];
const KS = [1, 3, 4, 5];

/** The two exact solutions (−b ± √(b² + 4k)) / 2, as decimals. */
const roots = (v: V) => {
  const d = Math.sqrt(v.b * v.b + 4 * v.k);
  return [(-v.b - d) / 2, (-v.b + d) / 2];
};
const dp1 = (x: number) => {
  const r = Math.round(x * 10) / 10;
  return signed(Number(r.toFixed(1))).replace(/^(−?\d+)$/, "$1.0");
};
const point = (x: number, y: number) => `(${signed(x)},\u00a0${signed(y)})`;

/** Second way for the table: from the first two values, the differences grow by 2 each step (exact, as fractions). */
function byDifferences(v: V): number[] {
  const xs = xsOf(v);
  const ys: Fraction[] = [frac(yOf(v, xs[0])), frac(yOf(v, xs[1]))];
  let d = add(ys[1], mul(ys[0], frac(-1)));
  for (let i = 2; i < 6; i++) {
    d = add(d, frac(2));
    ys.push(add(ys[i - 1], d));
  }
  return ys.map((y) => y.n / y.d);
}

/** Second way for (c): bisection on f(x) = x² + bx − k from the turning point outwards, then rounding. */
function byBisection(v: V): number[] {
  const f = (x: number) => x * x + v.b * x - v.k;
  const h = -v.b / 2;
  const solve = (lo: number, hi: number) => {
    for (let i = 0; i < 80; i++) {
      const m = (lo + hi) / 2;
      if (Math.sign(f(m)) === Math.sign(f(lo))) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  };
  return [solve(h - 10, h), solve(h, h + 10)];
}

const tableAnswer = (ys: number[]) => HIDDEN.map((i) => signed(ys[i])).join(", ");
const curveAnswer = (v: V, ys: number[]) => `A smooth U-shaped curve through ${xsOf(v).map((x, i) => point(x, ys[i])).join(", ")}`;
const rootsAnswer = (rs: number[]) => `${dp1(rs[0])} and ${dp1(rs[1])}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q5",
  version: 1,
  title: "Quadratic table, graph and solutions from the graph",
  minVariants: 7,
  draw: (r) => ({ b: r.pick([-1, 1]), k: r.pick(KS) }),
  problems(v) {
    const out: string[] = [];
    if (v.b !== 1 && v.b !== -1) out.push("The equation is y = x² + x or y = x² − x.");
    if (!Number.isInteger(v.k) || v.k < 1 || v.k > 5) out.push("k is a whole number from 1 to 5.");
    const disc = v.b * v.b + 4 * v.k;
    if (Number.isInteger(Math.sqrt(disc))) out.push("The solutions are not whole numbers (1 + 4k is not a square).");
    const xs = xsOf(v);
    if (roots(v).some((x) => x <= xs[0] || x >= xs[5])) out.push("Both solutions lie inside the table's x range.");
    for (const x of roots(v)) {
      const hundredths = Math.abs(x * 100) % 10;
      if (Math.abs(hundredths - 5) < 1) out.push("No solution's second decimal place is close to 5 (no borderline reading).");
    }
    if (Math.max(...xs.map((x) => yOf(v, x))) > 8) out.push("The curve stays on the −4 to 8 grid.");
    return out;
  },
  answers(v) {
    const ys = xsOf(v).map((x) => yOf(v, x));
    return { "5a": tableAnswer(ys), "5b": curveAnswer(v, ys), "5c": rootsAnswer(roots(v)) };
  },
  checks(v) {
    const ys = byDifferences(v);
    return { "5a": tableAnswer(ys), "5b": curveAnswer(v, ys), "5c": rootsAnswer(byBisection(v)) };
  },
  key: (v) => `${v.b}|${v.k}`,
  features(v): Features {
    const xs = xsOf(v), rs = roots(v);
    return {
      form: "x² ± x, no constant",
      columns: xs.length,
      blanks: HIDDEN.length,
      blankNegativeX: HIDDEN.filter((i) => xs[i] < 0).length,
      turningPoint: Number.isInteger(-v.b / 2) ? "on a column" : "between columns",
      rhs: Number.isInteger(v.k) && v.k > 0 ? "positive whole" : "other",
      solutions: rs.every((x) => !Number.isInteger(Math.round(x * 1e9) / 1e9)) ? "two irrational" : "other",
      bothInRange: rs.every((x) => x > xs[0] && x < xs[5]) ? 1 : 0,
    };
  },
  slots(v) {
    const xs = xsOf(v), ys = xs.map((x) => yOf(v, x)), rs = roots(v);
    const eq = `*x*^2 ${v.b < 0 ? MINUS : "+"} *x*`;
    const s: Record<string, string | number> = {
      eq,
      eqPlain: `x^2 ${v.b < 0 ? MINUS : "+"} x`,
      k: String(v.k),
      kNum: v.k,
      bNum: v.b,
      xFrom: signed(xs[0]),
      xTo: signed(xs[5]),
      // Graph grid: 0.5 units a 1 cm square, half a unit beyond the table's x values on each side.
      xNeg: -2 * (xs[0] - 0.5),
      xPos: 2 * (xs[5] + 0.5),
      curveFrom: xs[0],
      curveTo: xs[5],
      r1: rs[0],
      r2: rs[1],
      r1Text: dp1(rs[0]),
      r2Text: dp1(rs[1]),
      r1Lo: dp1(rs[0] - 0.1),
      r1Hi: dp1(rs[0] + 0.1),
      r2Lo: dp1(rs[1] - 0.1),
      r2Hi: dp1(rs[1] + 0.1),
      tableAnswer: tableAnswer(ys),
      tableAnswerLong: HIDDEN.map((i) => `${signed(ys[i])} (at *x* = ${signed(xs[i])})`).join(", "),
      rootsAnswer: rootsAnswer(rs),
      curveAnswer: curveAnswer(v, ys),
    };
    xs.forEach((x, i) => {
      s[`x${i + 1}`] = ascii(x);
      s[`y${i + 1}`] = ascii(ys[i]);
      s[`p${i + 1}`] = point(x, ys[i]);
    });
    GIVEN.forEach((i) => { s[`given${i + 1}`] = signed(ys[i]); });
    return s;
  },
};
export default maker;
