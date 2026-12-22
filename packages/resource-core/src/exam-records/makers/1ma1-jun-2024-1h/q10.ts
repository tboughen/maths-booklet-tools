/**
 * June 2024 1H Q10: solve two linear simultaneous equations a x − b y = e and c x − d y = f (non-calculator).
 * Difficulty kept: both equations must be multiplied to match either letter (each column's coefficients are co-prime,
 * all from 2 to 5); every x term positive and every y term negative, so either elimination is a subtraction; both
 * right-hand sides positive and at most 40; the solution is whole, with x positive and y negative (from 2 to 6 in size);
 * after subtracting first minus second the letter left has a coefficient of at least 5 (ad − bc ≥ 5, the exam's is 11), so a real division ends each elimination; neither equation can be
 * divided through first; the smaller of the two lowest common multiples a pupil can match is at most 10.
 */
import type { ExamMaker } from "../../maker";
import { add, div, frac, fractionText, isWhole, mul, sub, type Fraction } from "../../../engine/fraction";

/** a x − b y = e and c x − d y = f, with b and d the sizes of the (negative) y coefficients. */
type V = { a: number; b: number; c: number; d: number; x: number; y: number };

const NB = "\u00a0";
const gcd = (p: number, q: number): number => (q === 0 ? Math.abs(p) : gcd(q, p % q));
const lcm = (p: number, q: number) => (p * q) / gcd(p, q);
const minus = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));
const rhs = (v: V) => ({ e: v.a * v.x - v.b * v.y, f: v.c * v.x - v.d * v.y });
const pair = (x: Fraction, y: Fraction) => `*x* = ${fractionText(x)}, *y* = ${fractionText(y)}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q10",
  version: 1,
  title: "Simultaneous equations: multiply both, negative y terms",
  draw: (r) => ({ a: r.int(2, 5), b: r.int(2, 5), c: r.int(2, 5), d: r.int(2, 5), x: r.int(2, 6), y: -r.int(2, 6) }),
  problems(v) {
    const out: string[] = [];
    const { e, f } = rhs(v);
    const coefs = [v.a, v.b, v.c, v.d];
    if (!coefs.every((k) => Number.isInteger(k) && k >= 2 && k <= 5)) out.push("Every coefficient is a whole number from 2 to 5.");
    if (!(Number.isInteger(v.x) && v.x >= 2 && v.x <= 6)) out.push("x is a whole number from 2 to 6.");
    if (!(Number.isInteger(v.y) && v.y <= -2 && v.y >= -6)) out.push("y is a whole negative number from −2 to −6.");
    if (v.x === -v.y) out.push("x and y are different sizes.");
    if (gcd(v.a, v.c) !== 1 || gcd(v.b, v.d) !== 1) out.push("Both equations must be multiplied to match either letter (co-prime columns).");
    if (v.a * v.d - v.b * v.c < 5) out.push("First minus second leaves a coefficient of at least 5 to divide by.");
    if (e <= 0 || f <= 0 || e > 40 || f > 40) out.push("Both right-hand sides are positive and at most 40.");
    if (gcd(gcd(v.a, v.b), e) !== 1 || gcd(gcd(v.c, v.d), f) !== 1) out.push("Neither equation can be divided through first.");
    if (Math.min(lcm(v.a, v.c), lcm(v.b, v.d)) > 10) out.push("One letter can be matched at 10 or less.");
    return out;
  },
  // First way: eliminate y (first × d, second × b, subtract), then substitute x into the first equation.
  answers(v) {
    const { e, f } = rhs(v);
    const x = div(frac(e * v.d - f * v.b), frac(v.a * v.d - v.c * v.b));
    const y = div(sub(mul(frac(v.a), x), frac(e)), frac(v.b));
    return { "10": pair(x, y) };
  },
  // Second way: eliminate x (first × c, second × a, subtract), then substitute y into the second equation.
  checks(v) {
    const { e, f } = rhs(v);
    const y = div(frac(v.c * e - v.a * f), frac(v.a * v.d - v.c * v.b));
    const x = div(add(frac(f), mul(frac(v.d), y)), frac(v.c));
    if (!isWhole(x) || !isWhole(y)) return { "10": "not whole" };
    return { "10": pair(x, y) };
  },
  key: (v) => `${v.a}|${v.b}|${v.c}|${v.d}|${v.x}|${v.y}`,
  features: (v) => {
    const { e, f } = rhs(v);
    return {
      signs: "x terms +, y terms −",
      multiply: gcd(v.a, v.c) === 1 && gcd(v.b, v.d) === 1 ? "both equations" : "one or none",
      coefficients: [v.a, v.b, v.c, v.d].every((k) => k >= 2 && k <= 5) ? "2 to 5" : "other",
      rightSides: e > 0 && f > 0 && e <= 40 && f <= 40 ? "positive, at most 40" : "other",
      solution: Number.isInteger(v.x) && Number.isInteger(v.y) ? `whole, x ${v.x > 0 ? "+" : "−"}, y ${v.y > 0 ? "+" : "−"}` : "not whole",
      subtractOrder: v.a * v.d - v.b * v.c >= 5 ? "first minus second, then divide by 5 or more" : "other",
      smallestMatch: Math.min(lcm(v.a, v.c), lcm(v.b, v.d)) <= 10 ? "at most 10" : "over 10",
    };
  },
  slots(v) {
    const { e, f } = rhs(v);
    const k = v.a * v.d - v.b * v.c;
    return {
      a: v.a, b: v.b, c: v.c, d: v.d, e, f,
      x: minus(v.x), y: minus(v.y), k,
      // Eliminate y: first × d and second × b.
      ad: v.a * v.d, bd: v.b * v.d, ed: e * v.d, cb: v.c * v.b, fb: f * v.b, kx: k * v.x,
      // Eliminate x: first × c and second × a.
      ac: v.a * v.c, bc: v.b * v.c, ec: e * v.c, af: v.a * f, ky: minus(k * v.y),
      elimY: `${v.d}${NB}×${NB}first and ${v.b}${NB}×${NB}second: ${v.a * v.d}*x* − ${v.b * v.d}*y* = ${e * v.d} and ${v.c * v.b}*x* − ${v.b * v.d}*y* = ${f * v.b}, so ${k}*x* = ${k * v.x}`,
      elimX: `${v.c}${NB}×${NB}first and ${v.a}${NB}×${NB}second: ${v.a * v.c}*x* − ${v.b * v.c}*y* = ${e * v.c} and ${v.a * v.c}*x* − ${v.a * v.d}*y* = ${v.a * f}, so ${k}*y* = ${minus(k * v.y)}`,
      subX: `${v.a}${NB}×${NB}${minus(v.x)} − ${v.b}*y* = ${e}, so ${v.b}*y* = ${minus(v.a * v.x - e)}`,
      subY: `${v.a}*x* − ${v.b}${NB}×${NB}(${minus(v.y)}) = ${e}, so ${v.a}*x* = ${minus(e + v.b * v.y)}`,
    };
  },
};

export default maker;
