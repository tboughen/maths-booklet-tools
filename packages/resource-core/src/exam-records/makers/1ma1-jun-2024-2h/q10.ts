/**
 * June 2024 2H Q10: two right-angled triangles. In the first, angle a faces the side c − 2x and the hypotenuse is h;
 * in the second, angle b faces the side d + x and the side next to it is w. Given sin a = tan b, find x.
 * Method: sin a = (c − 2x)/h, tan b = (d + x)/w; set them equal, clear the fractions and solve the linear equation.
 * Difficulty kept: the hypotenuse h is always twice w (so the equation clears to c − 2x = 2(d + x) as in the exam),
 * the left side is always "number − 2x" over h and the right side "number + x" over w, so after expanding the x terms
 * collect to 4x and x = (c − 2d)/4 is always a positive quarter that is not a half or whole (two decimal places, as
 * the exam's 1.25). The triangles stay possible: sin a = tan b = (d + x)/w is between 0.3 and 0.85, so the leg c − 2x
 * is shorter than the hypotenuse. Three steps every time: write the two ratios, form and clear the equation, solve.
 */
import type { ExamMaker } from "../../maker";
import { frac, sub, div, type Fraction } from "../../../engine/fraction";

/** c and d from the two expressions, w the side next to b, h the first triangle's hypotenuse. */
type V = { c: number; d: number; w: number; h: number };

const W_MIN = 3, W_MAX = 7;
const D_MIN = 1, D_MAX = 4;
/** x = q/4 with q odd, from 1/4 to 15/4. */
const Q_MAX = 15;
const SIN_MIN = 0.3, SIN_MAX = 0.85;

/** x as the solver writes it: x = (c − 2d)/4. */
const xOf = (v: V) => frac(v.c - 2 * v.d, 4);

/** A quarter as a decimal, worked digit by digit (never through floating point). */
function decimal(f: Fraction): string {
  const whole = Math.floor(f.n / f.d);
  const rest = f.n - whole * f.d;
  if (rest === 0) return String(whole);
  const hundredths = (rest * 100) / f.d;
  if (!Number.isInteger(hundredths)) return `${f.n}/${f.d}`;
  return `${whole}.${String(hundredths).padStart(2, "0").replace(/0$/, "")}`;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q10",
  version: 1,
  title: "Form and solve an equation from sin a = tan b in two right-angled triangles",
  draw(r) {
    const w = r.int(W_MIN, W_MAX);
    const d = r.int(D_MIN, D_MAX);
    const q = 2 * r.int(0, (Q_MAX - 1) / 2) + 1;
    return { c: q + 2 * d, d, w, h: 2 * w };
  },
  problems(v) {
    const out: string[] = [];
    if (![v.c, v.d, v.w, v.h].every((n) => Number.isInteger(n) && n > 0)) return ["c, d, w and h must be positive whole numbers."];
    if (v.h !== 2 * v.w) out.push("The hypotenuse h must be twice w, as in the exam.");
    if (v.w < W_MIN || v.w > W_MAX) out.push(`w must be from ${W_MIN} to ${W_MAX}.`);
    if (v.d < D_MIN || v.d > D_MAX) out.push(`d must be from ${D_MIN} to ${D_MAX}.`);
    const q = v.c - 2 * v.d;
    if (q < 1 || q > Q_MAX || q % 2 === 0) out.push("x = (c − 2d)/4 must be an odd number of quarters from 1/4 to 15/4.");
    const x = q / 4;
    const s = (v.d + x) / v.w;
    if (s < SIN_MIN || s > SIN_MAX) out.push(`sin a = tan b = (d + x)/w must be from ${SIN_MIN} to ${SIN_MAX}, so both triangles look possible.`);
    if (v.c - 2 * x <= 0 || v.c - 2 * x >= v.h) out.push("The side c − 2x must be positive and shorter than the hypotenuse.");
    return out;
  },
  // First way: c − 2x = (h/w)(d + x) = 2d + 2x, so 4x = c − 2d.
  answers(v) {
    return { "10": decimal(xOf(v)) };
  },
  // Second way: f(x) = (c − 2x)/h − (d + x)/w is linear; its root is f(0)/(f(0) − f(1)), worked in exact fractions.
  checks(v) {
    const f = (x: number) => sub(frac(v.c - 2 * x, v.h), frac(v.d + x, v.w));
    const f0 = f(0), f1 = f(1);
    const x = div(f0, sub(f0, f1));
    return { "10": (x.n / x.d).toFixed(2).replace(/0$/, "") };
  },
  key: (v) => `${v.c},${v.d},${v.w},${v.h}`,
  features(v) {
    const x = xOf(v);
    return {
      hypotenuseOverAdjacent: v.h / v.w,
      leftExpression: "number − 2x",
      rightExpression: "number + x",
      xCollected: 4,
      answer: x.n > 0 && x.d === 4 ? "positive, two decimal places (quarter)" : "other",
      steps: 3,
    };
  },
  slots(v) {
    const x = decimal(xOf(v));
    return {
      c: v.c,
      d: v.d,
      w: v.w,
      h: v.h,
      x,
      // w(c − 2x) = h(d + x) expanded.
      wc: v.w * v.c,
      w2: 2 * v.w,
      hd: v.h * v.d,
      // c − 2x = 2(d + x) expanded.
      d2: 2 * v.d,
      // 4x = c − 2d.
      q: v.c - 2 * v.d,
    };
  },
};
export default maker;
