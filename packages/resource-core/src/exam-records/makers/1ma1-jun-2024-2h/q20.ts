/**
 * June 2024 2H Q20: a curve y = 2x² − bx + c is given; find the coordinates of its turning point (by completing the
 * square, or by finding the x coordinate and substituting). No form is given to work towards.
 * Difficulty kept: leading coefficient 2 (to be taken out first), b = 4h so the turning point's x coordinate h is a
 * positive whole number (2 to 5), c odd (so taking 2 out of all three terms gives a half) and positive, and the
 * turning point's y coordinate c − 2h² negative (a sign change to manage).
 */
import type { ExamMaker } from "../../maker";

type V = { h: number; c: number };
const A = 2;
const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q20",
  version: 1,
  title: "Turning point of a quadratic with leading coefficient 2",
  draw: (r) => ({ h: r.int(2, 5), c: 2 * r.int(0, 6) + 1 }),
  problems: (v) => [
    ...(Number.isInteger(v.h) && v.h >= 2 && v.h <= 5 ? [] : ["The turning point's x coordinate is not a whole number from 2 to 5."]),
    ...(Number.isInteger(v.c) && v.c >= 1 && v.c <= 13 && v.c % 2 === 1 ? [] : ["The constant is not an odd number from 1 to 13."]),
    ...(v.c - A * v.h * v.h < 0 ? [] : ["The turning point is not below the x axis."]),
  ],
  // Completing the square: 2x² − 4hx + c = 2(x − h)² + (c − 2h²).
  answers: (v) => ({ "20": `(${v.h}, ${minus(v.c - A * v.h * v.h)})` }),
  // Second way: x = b ÷ 2a from the coefficients, then substitute that x into the equation itself.
  checks: (v) => {
    const b = 4 * v.h;
    const x = b / (2 * A);
    const y = A * x * x - b * x + v.c;
    return { "20": `(${x}, ${minus(y)})` };
  },
  key: (v) => `${v.h}|${v.c}`,
  features: (v) => ({
    leading: String(A),
    xTurn: Number.isInteger(v.h) && v.h > 0 ? "positive whole" : "other",
    constant: v.c > 0 && v.c % 2 === 1 ? "positive odd" : "other",
    yTurn: Number.isInteger(v.c - A * v.h * v.h) && v.c - A * v.h * v.h < 0 ? "negative whole" : "other",
  }),
  slots: (v) => ({
    b: String(4 * v.h),
    c: String(v.c),
    half: String(2 * v.h),
    h: String(v.h),
    k: minus(v.c - A * v.h * v.h),
    kAbs: String(A * v.h * v.h - v.c),
  }),
};
export default maker;
