/**
 * June 2024 1H Q6. (a) A straight line is drawn on a fixed grid (x −4 to 4, y −3 to 7); pupils find its equation
 * y = mx + c from the drawing. (b) Given a line y = kx, write the equation of any line parallel to it.
 *
 * Difficulty kept: the gradient is a fraction with denominator 2 greater than 1 (pupils must read a rise of p over a
 * run of 2, not count one square), the intercept is a positive whole number read off the y-axis, the line goes up
 * left to right and passes through grid crossings on both sides of the y-axis (so a gradient triangle fits either
 * way), and the same grid is used. Part (b) keeps a whole-number gradient of 2 or more with no number term, so the
 * answer is y = kx + c with any c other than 0.
 */
import type { ExamMaker } from "../../maker";
import { answerText, div, frac, mul, sub, type Fraction } from "../../../engine/fraction";

/** p: rise over a run of 2 (gradient p/2); c: y-intercept; k: gradient of the line in part (b). */
type V = { p: number; c: number; k: number };

const X_MIN = -4, X_MAX = 4, Y_MIN = -3, Y_MAX = 7;
const PS = [3, 5];

/** "{3/2}*x* + 3": y = mx + c with a positive gradient and intercept. */
const rhs = (m: Fraction, c: Fraction) => `${m.d === 1 ? (m.n === 1 ? "" : String(m.n)) : `{${m.n}/${m.d}}`}*x* + ${answerText(c)}`;
const partB = (k: number) => `*y* = ${k}*x* + *c*, *c* ≠ 0`;

/** Grid crossings (whole x and y) the line passes through inside the drawn grid. */
function perfectPoints(v: V): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let x = X_MIN; x <= X_MAX; x++) {
    if ((v.p * x) % 2 !== 0) continue;
    const y = (v.p * x) / 2 + v.c;
    if (y >= Y_MIN && y <= Y_MAX) out.push({ x, y });
  }
  return out;
}

const EXAM = { p: 3, c: 3, k: 5 };
const crossesBothSides = (v: V) => {
  const pts = perfectPoints(v);
  return pts.some((q) => q.x < 0) && pts.some((q) => q.x > 0);
};
const LINES = PS.flatMap((p) => [1, 2, 3, 4, 5].map((c) => ({ p, c })))
  .filter((l) => crossesBothSides({ ...l, k: 2 }) && !(l.p === EXAM.p && l.c === EXAM.c));
const KS = [2, 3, 4, 6, 7, 8, 9];

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q6",
  version: 2,
  title: "Equation of a line drawn on a grid; a parallel line",
  // Draw only from the lines that keep every rule, and never the exam's own line (3/2, 3) or its M (k = 5), so no
  // variant repeats a part of the real paper. That leaves 4 lines x 7 values of k.
  draw: (r) => ({ ...r.pick(LINES), k: r.pick(KS) }),
  problems(v) {
    const out: string[] = [];
    if (!PS.includes(v.p)) out.push("The gradient is 3/2 or 5/2 (a half-fraction greater than 1).");
    if (!Number.isInteger(v.c) || v.c < 1 || v.c > 5) out.push("The intercept is a whole number from 1 to 5.");
    const pts = perfectPoints(v);
    if (!pts.some((q) => q.x < 0) || !pts.some((q) => q.x > 0)) out.push("The line passes through grid crossings on both sides of the y-axis.");
    if (!Number.isInteger(v.k) || v.k < 2 || v.k > 9) out.push("Line M has a whole-number gradient from 2 to 9.");
    return out;
  },
  answers: (v) => ({ "6a": `*y* = ${rhs(frac(v.p, 2), frac(v.c))}`, "6b": partB(v.k) }),
  // Second way: the gradient from the two outermost grid crossings on the line, then c = y − mx at one of them.
  checks(v) {
    const pts = perfectPoints(v), a = pts[0], b = pts[pts.length - 1];
    const m = div(frac(b.y - a.y), frac(b.x - a.x));
    const c = sub(frac(a.y), mul(m, frac(a.x)));
    // Part (b): M's gradient is its rise from x = 0 to x = 1 (y = kx), which a parallel line keeps.
    const rise = sub(frac(v.k * 1), frac(v.k * 0));
    return { "6a": `*y* = ${rhs(m, c)}`, "6b": partB(rise.n) };
  },
  key: (v) => `${v.p}|${v.c}|${v.k}`,
  features: (v) => ({
    gradient: "fraction with denominator 2, greater than 1",
    gradientOk: PS.includes(v.p) ? "yes" : "no",
    intercept: v.c >= 1 && v.c <= 5 ? "positive whole" : "other",
    crossingsBothSides: perfectPoints(v).some((q) => q.x < 0) && perfectPoints(v).some((q) => q.x > 0) ? "yes" : "no",
    parallelGradient: v.k >= 2 && v.k <= 9 ? "whole, 2 to 9, no number term" : "other",
  }),
  slots(v) {
    const pts = perfectPoints(v), a = pts.find((q) => q.x === 0)!, b = pts.find((q) => q.x === 2) ?? pts[pts.length - 1];
    return {
      m: `${v.p}/2`,
      mText: `{${v.p}/2}`,
      c: v.c,
      k: v.k,
      x1: String(a.x), y1: String(a.y), x2: String(b.x), y2: String(b.y),
      rise: String(b.y - a.y), run: String(b.x - a.x),
      eqA: `*y* = ${rhs(frac(v.p, 2), frac(v.c))}`,
      eqB: partB(v.k),
    };
  },
};
export default maker;
