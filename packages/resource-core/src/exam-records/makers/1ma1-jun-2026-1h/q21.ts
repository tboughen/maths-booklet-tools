/**
 * June 2026 1H Q21 (non-calculator): find, algebraically, the x values that satisfy two quadratic inequalities at once:
 * an expanded quadratic ax² + (aq − 1)x − q > 0 (it factorises as (ax − 1)(x + q)) and x² > k². Pupils find the
 * critical values 1/a and −q (factorising with a composite leading coefficient), the regions x < −q or x > 1/a, the
 * regions x < −k or x > k, then combine them: x < −q and x > k.
 * Difficulty kept: the same expanded form and sign pattern (+ x², + x, − constant), a composite even leading
 * coefficient (4, 6 or 8) so there are several factor pairs to try, a prime constant (only one factor pair), a unit
 * fraction critical value 1/a, a middle coefficient no more than about twice the exam's, a square k² from 4 to 81 and
 * always k < q, so the answer takes the outer critical value of the first inequality on the left and of the second on
 * the right, exactly as the exam's does. Both inequalities strict ">". Only a, q and k change.
 */
import type { Features } from "../../../engine/family";
import { answerText, compare, frac, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { a: number; q: number; k: number };
const NB = "\u00a0";
const LEADS = [4, 6, 8];
const PRIMES = [3, 5, 7, 11, 13];
const MAX_MIDDLE = 55;
const isPrime = (n: number) => Number.isInteger(n) && n > 1 && Array.from({ length: n - 2 }, (_, i) => i + 2).every((d) => n % d !== 0);

/** Every (a, q, k) that keeps the rules; the pair (q, k) = (7, 5) is left out so no variant has the exam's answer. */
const POOL: V[] = LEADS.flatMap((a) =>
  PRIMES.filter((q) => a * q - 1 <= MAX_MIDDLE).flatMap((q) =>
    Array.from({ length: 8 }, (_, i) => i + 2)
      .filter((k) => k < q)
      .map((k) => ({ a, q, k })),
  ),
).filter((v) => !(v.q === 7 && v.k === 5));

const minus = (s: string) => s.replace(/^-/, "−");
const fText = (f: Fraction) => minus(answerText(f));
const below = (c: Fraction) => `*x*${NB}<${NB}${fText(c)}`;
const above = (c: Fraction) => `*x*${NB}>${NB}${fText(c)}`;

/** First way: factorise, read each inequality's two outside regions, then keep the overlap on each side. */
const byFactors = (v: V) => {
  const r1 = frac(-v.q), r2 = frac(1, v.a), s1 = frac(-v.k), s2 = frac(v.k);
  const left = compare(r1, s1) < 0 ? r1 : s1;
  const right = compare(r2, s2) > 0 ? r2 : s2;
  return `${below(left)}, ${above(right)}`;
};

/**
 * Second way: from the expanded coefficients, solve each equation (quadratic formula; x² = k² by square roots), sort
 * every critical value, test both inequalities at a point inside each interval and beyond the ends, and write the
 * intervals where both hold.
 */
const byTesting = (v: V) => {
  const A = v.a, B = v.a * v.q - 1, C = -v.q, K = v.k * v.k;
  const D = B * B - 4 * A * C, s = Math.round(Math.sqrt(D));
  if (s * s !== D) return "discriminant not square";
  const r = Math.round(Math.sqrt(K));
  if (r * r !== K) return "not a square";
  const crit = [frac(-B - s, 2 * A), frac(-B + s, 2 * A), frac(-r), frac(r)].sort(compare);
  const val = (f: Fraction) => f.n / f.d;
  const holds = (x: number) => A * x * x + B * x + C > 0 && x * x > K;
  const out: string[] = [];
  if (holds(val(crit[0]) - 1)) out.push(below(crit[0]));
  for (let i = 0; i + 1 < crit.length; i++) {
    if (compare(crit[i], crit[i + 1]) === 0) continue;
    if (holds((val(crit[i]) + val(crit[i + 1])) / 2)) out.push(`${fText(crit[i])}${NB}<${NB}*x*${NB}<${NB}${fText(crit[i + 1])}`);
  }
  if (holds(val(crit[3]) + 1)) out.push(above(crit[3]));
  return out.join(", ");
};

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q21",
  version: 1,
  title: "Solve two quadratic inequalities together (one factorises with a composite leading coefficient)",
  draw: (r) => ({ ...r.pick(POOL) }),
  problems: (v) => {
    const out: string[] = [];
    if (!LEADS.includes(v.a)) out.push("The leading coefficient is not 4, 6 or 8.");
    if (!isPrime(v.q)) out.push("The constant term is not a prime.");
    if (v.a * v.q - 1 > MAX_MIDDLE) out.push(`The middle coefficient is over ${MAX_MIDDLE}.`);
    if (!Number.isInteger(v.k) || v.k < 2 || v.k > 9) out.push("k is not a whole number from 2 to 9.");
    if (!(v.k < v.q)) out.push("k is not less than q, so the answer would not take one critical value from each inequality.");
    return out;
  },
  answers: (v) => ({ "21": byFactors(v) }),
  checks: (v) => ({ "21": byTesting(v) }),
  key: (v) => `${v.a}|${v.q}|${v.k}`,
  features: (v): Features => ({
    form: "ax² + bx − c > 0 and x² > k²",
    lead: LEADS.includes(v.a) ? "composite even 4–8" : "other",
    constant: isPrime(v.q) ? "prime" : "other",
    fractionRoot: v.a > 1 ? "positive unit fraction" : "other",
    middle: v.a * v.q - 1 <= MAX_MIDDLE ? "two digits, up to 55" : "other",
    square: v.k >= 2 && v.k <= 9 ? "square 4–81" : "other",
    answer: v.k < v.q && v.k > 1 / v.a ? "x < −q (first), x > k (second)" : "other",
  }),
  slots: (v) => ({
    a: v.a,
    q: v.q,
    k: v.k,
    b: v.a * v.q - 1,
    k2: v.k * v.k,
    quad: `${v.a}*x*^2${NB}+${NB}${v.a * v.q - 1}*x*${NB}−${NB}${v.q}${NB}>${NB}0`,
    sq: `*x*^2${NB}>${NB}${v.k * v.k}`,
    factors: `(${v.a}*x*${NB}−${NB}1)(*x*${NB}+${NB}${v.q})`,
    negQ: `−${v.q}`,
    root: fText(frac(1, v.a)),
    negK: `−${v.k}`,
    answer: byFactors(v),
  }),
};
export default maker;
