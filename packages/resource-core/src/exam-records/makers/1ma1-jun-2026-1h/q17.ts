/**
 * June 2026 1H Q17: complete the square on y = x² + bx + c (leading coefficient 1) to find the turning point's
 * coordinates. Non-calculator, no form given to work towards, working required.
 * Difficulty kept: leading coefficient 1, b = 2h positive and even (so half of b is a whole number 3 to 6 and the
 * turning point's x coordinate −h is a negative whole number), c a positive whole number with c > h² so the turning
 * point's y coordinate c − h² is a small positive whole number (1 to 9): the same sign pattern as the exam's values.
 */
import type { ExamMaker } from "../../maker";

type V = { h: number; k: number };
const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q17",
  version: 1,
  title: "Turning point of x² + bx + c by completing the square",
  draw: (r) => ({ h: r.int(3, 6), k: r.int(1, 9) }),
  problems: (v) => [
    ...(Number.isInteger(v.h) && v.h >= 3 && v.h <= 6 ? [] : ["Half the x coefficient is not a whole number from 3 to 6."]),
    ...(Number.isInteger(v.k) && v.k >= 1 && v.k <= 9 ? [] : ["The turning point's y coordinate is not a whole number from 1 to 9."]),
  ],
  // Completing the square: x² + 2hx + c = (x + h)² − h² + c, so the turning point is (−h, c − h²).
  answers: (v) => {
    const b = 2 * v.h;
    const c = v.h * v.h + v.k;
    const half = b / 2;
    return { "17": `(${minus(-half)}, ${minus(c - half * half)})` };
  },
  // Second way: x = −b ÷ 2a, then substitute that x into the equation itself.
  checks: (v) => {
    const b = 2 * v.h;
    const c = v.h * v.h + v.k;
    const x = -b / 2;
    const y = x * x + b * x + c;
    return { "17": `(${minus(x)}, ${minus(y)})` };
  },
  key: (v) => `${v.h}|${v.k}`,
  features: (v) => {
    const b = 2 * v.h;
    const c = v.h * v.h + v.k;
    return {
      leading: "1",
      xCoefficient: b > 0 && b % 2 === 0 ? "positive even" : "other",
      constant: c > 0 && Number.isInteger(c) ? "positive whole" : "other",
      xTurn: Number.isInteger(-b / 2) && -b / 2 < 0 ? "negative whole" : "other",
      yTurn: Number.isInteger(c - (b * b) / 4) && c - (b * b) / 4 > 0 ? "positive whole" : "other",
    };
  },
  slots: (v) => ({
    b: String(2 * v.h),
    c: String(v.h * v.h + v.k),
    h: String(v.h),
    hSq: String(v.h * v.h),
    x: minus(-v.h),
    k: String(v.k),
  }),
};
export default maker;
