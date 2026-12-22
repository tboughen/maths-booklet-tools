/**
 * June 2024 2H Q16: solve a strict quadratic inequality given already factorised as (ax − p)(x + q) < 0. Pupils find the
 * critical values p/a and −q, then pick the region between them (the curve opens upwards and the sign is "<").
 * Difficulty kept: the same factor shapes in the same order (a leading coefficient over 1 in the first bracket with a
 * minus, a plain x plus a whole number in the second), so one critical value is a positive proper fraction that is not
 * a unit fraction and does not cancel (a = 3, 4 or 5), the other a negative whole number from −2 to −9; strict "<", so
 * the answer is always the inside region with strict signs. Only a, p and q change.
 */
import type { Features } from "../../../engine/family";
import { answerText, compare, frac, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { a: number; p: number; q: number };
const NB = "\u00a0";
const LEADS = [3, 4, 5];
const gcd = (x: number, y: number): number => (y === 0 ? Math.abs(x) : gcd(y, x % y));
const fracOk = (a: number, p: number) => p >= 2 && p < a && gcd(a, p) === 1;
/** Every (a, p, q) that keeps the rules, except the exam's own (4, 3, 5). */
const POOL: V[] = LEADS.flatMap((a) =>
  Array.from({ length: a }, (_, p) => p)
    .filter((p) => fracOk(a, p))
    .flatMap((p) => Array.from({ length: 8 }, (_, i) => ({ a, p, q: i + 2 }))),
).filter((v) => !(v.a === 4 && v.p === 3 && v.q === 5));

const minus = (s: string) => s.replace(/^-/, "−");
const fText = (f: Fraction) => minus(answerText(f));
const inside = (lo: Fraction, hi: Fraction) => `${fText(lo)} < *x* < ${fText(hi)}`;

/** First way: each bracket equals zero gives a critical value; a > 0 and "<" give the region between them. */
const byFactors = (v: V) => {
  const r1 = frac(v.p, v.a), r2 = frac(-v.q);
  return compare(r1, r2) < 0 ? inside(r1, r2) : inside(r2, r1);
};
/**
 * Second way: expand to Ax² + Bx + C, solve Ax² + Bx + C = 0 with the quadratic formula (the discriminant is a perfect
 * square), then test the sign of the expression at a point between the roots and at points outside them.
 */
const byFormula = (v: V) => {
  const A = v.a, B = v.a * v.q - v.p, C = -v.p * v.q;
  const D = B * B - 4 * A * C, s = Math.round(Math.sqrt(D));
  if (s * s !== D) return "discriminant not square";
  const lo = frac(-B - s, 2 * A), hi = frac(-B + s, 2 * A);
  const f = (x: number) => A * x * x + B * x + C;
  const mid = (lo.n / lo.d + hi.n / hi.d) / 2;
  const insideNeg = f(mid) < 0 && f(lo.n / lo.d - 1) > 0 && f(hi.n / hi.d + 1) > 0;
  return insideNeg ? inside(lo, hi) : "outside";
};

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q16",
  version: 1,
  title: "Solve a factorised quadratic inequality (inside region, one fractional critical value)",
  draw: (r) => ({ ...r.pick(POOL) }),
  problems: (v) => {
    const out: string[] = [];
    if (!LEADS.includes(v.a)) out.push("The leading coefficient is not 3, 4 or 5.");
    if (!fracOk(v.a, v.p)) out.push("The critical value p/a is not a proper, non-unit fraction in its lowest terms.");
    if (!Number.isInteger(v.q) || v.q < 2 || v.q > 9) out.push("The second bracket's number is not a whole number from 2 to 9.");
    return out;
  },
  answers: (v) => ({ "16": byFactors(v) }),
  checks: (v) => ({ "16": byFormula(v) }),
  key: (v) => `${v.a}|${v.p}|${v.q}`,
  features: (v): Features => {
    const r1 = frac(v.p, v.a);
    return {
      form: "(ax − p)(x + q) < 0",
      fractionRoot: r1.d > 1 && r1.n > 1 && r1.n < r1.d ? "positive proper non-unit fraction" : "other",
      wholeRoot: v.q >= 2 ? "negative whole number" : "other",
      region: "inside, strict",
    };
  },
  slots: (v) => ({
    a: v.a,
    p: v.p,
    q: v.q,
    lhs: `(${v.a}*x*${NB}−${NB}${v.p})(*x*${NB}+${NB}${v.q})${NB}<${NB}0`,
    crit: fText(frac(v.p, v.a)),
    negQ: `−${v.q}`,
    answer: byFactors(v),
  }),
};
export default maker;
