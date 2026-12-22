/**
 * June 2024 2H Q19: a quadrilateral OACB with OA = a, OB = b and AC = kb (k a positive whole number, left as a letter).
 * M is the midpoint of OA and N divides BC in the ratio p : q from B.
 * (a) Write the vector MN in terms of k, a and b in its simplest form (route through B or C, then collect terms).
 * (b) Decide whether MN is parallel to OB, with a reason (it never is: MN keeps an a term).
 * MN = (p/s − 1/2)a + ((q + pk)/s)b with s = p + q, so in simplest form MN = 1/(2s)(2pk b + 2q b + (p − q)a).
 * Difficulty kept: the ratio is two consecutive whole numbers p : p + 1 with N nearer B (as the exam's 4 : 5), so s is
 * odd, the factor outside the bracket is 1/(2s) (an even denominator, double the ratio total), the a term is always
 * exactly −a (one negative term, coefficient 1) and nothing inside the bracket cancels. M stays the midpoint, k stays a
 * letter and the diagram keeps the exam's shape; only where N sits on BC moves. Ratios 1 : 2 to 8 : 9 (denominators 6
 * to 34 against the exam's 18), so only seven variants keep this form.
 */
import type { ExamMaker } from "../../maker";
import { add, frac, mul, sub, type Fraction } from "../../../engine/fraction";

/** BN : NC = p : q. */
type V = { p: number; q: number };

const P_MIN = 1, P_MAX = 8;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

/** One term of the bracket: "8*k***b**", "10**b**", "**a**" (coefficient 1 not printed). */
const term = (n: number, letters: string) => `${Math.abs(n) === 1 ? "" : Math.abs(n)}${letters}`;

/**
 * MN written as the exam's simplest form: 1/L(… k b … b … a), from its coefficients of kb, b and a. The terms keep the
 * exam's order (kb, b, a), each with its own sign.
 */
function simplest(ck: Fraction, cb: Fraction, ca: Fraction): string {
  const L = lcm(lcm(ck.d, cb.d), ca.d);
  const nums = [ck, cb, ca].map((c) => (c.n * L) / c.d);
  const g = nums.reduce((x, y) => gcd(x, y), 0);
  if (g !== 1) return `not simplest (common factor ${g})`;
  const parts: string[] = [];
  const letters = ["*k***b**", "**b**", "**a**"];
  nums.forEach((n, i) => {
    if (n === 0) return;
    const t = term(n, letters[i]);
    parts.push(parts.length === 0 ? (n < 0 ? `−${t}` : t) : `${n < 0 ? "−" : "+"} ${t}`);
  });
  return `{1/${L}}(${parts.join(" ")})`;
}

/** Part (b)'s model reason: never parallel while MN has an a term. */
function reason(ca: Fraction, mn: string): string {
  return ca.n === 0 ? `Yes, ${mn} is a multiple of **b**` : `No, because ${mn} has an **a** term, so it is not a multiple of **b**`;
}

/** First way: MN = MO + OB + BN, with BN = p/s of BC and BC = BO + OA + AC = a + (k − 1)b. */
function viaB(v: V) {
  const s = v.p + v.q;
  const t = frac(v.p, s);
  const ca = sub(t, frac(1, 2)); // −½a from MO, + (p/s)a from BN
  const ck = t; // (p/s)kb from BN
  const cb = sub(frac(1), t); // b from OB, − (p/s)b from BN
  return { ck, cb, ca };
}
/** Second way: MN = MA + AC + CN, with CN = q/s of CB and CB = CA + AO + OB = −kb − a + b. */
function viaC(v: V) {
  const s = v.p + v.q;
  const u = frac(v.q, s);
  const ca = add(frac(1, 2), mul(u, frac(-1))); // ½a from MA, − (q/s)a from CN
  const ck = add(frac(1), mul(u, frac(-1))); // kb from AC, − (q/s)kb from CN
  const cb = u; // + (q/s)b from CN
  return { ck, cb, ca };
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q19",
  version: 1,
  // Only ratios p : p + 1 (N nearer B) keep the exam's form, from 1 : 2 to 8 : 9 less the exam's 4 : 5: seven variants.
  minVariants: 7,
  title: "Vector across a quadrilateral using a midpoint and a ratio; parallel or not",
  draw(r) {
    const p = r.int(P_MIN, P_MAX);
    return p === 4 ? null : { p, q: p + 1 };
  },
  problems(v) {
    const out: string[] = [];
    if (!Number.isInteger(v.p) || !Number.isInteger(v.q) || v.p < 1 || v.q < 1) return ["The ratio must be two positive whole numbers."];
    if (v.q !== v.p + 1) out.push("The ratio BN : NC must be two consecutive whole numbers with N nearer B (as the exam's 4 : 5).");
    if (v.p < P_MIN || v.p > P_MAX) out.push(`BN must be ${P_MIN} to ${P_MAX} parts (the factor outside the bracket stays 1/6 to 1/34).`);
    return out;
  },
  answers(v) {
    const { ck, cb, ca } = viaB(v);
    const mn = simplest(ck, cb, ca);
    return { "19a": mn, "19b": reason(ca, mn) };
  },
  // Second way: the route through A and C, with CN the q/s share of CB; then the same simplest form from those
  // coefficients, and parallel to OB judged from that a coefficient.
  checks(v) {
    const { ck, cb, ca } = viaC(v);
    const mn = simplest(ck, cb, ca);
    return { "19a": mn, "19b": reason(ca, mn) };
  },
  key: (v) => `${v.p}:${v.q}`,
  features(v) {
    const s = v.p + v.q;
    const { ca } = viaB(v);
    return {
      ratio: v.q === v.p + 1 ? "consecutive, N nearer B" : "other",
      ratioTotal: s % 2 === 1 ? "odd" : "even",
      factor: ca.d === 2 * s ? "1/(2 × ratio total)" : "other",
      aTerm: ca.n === -1 ? "−a" : `${ca.n}a`,
      parallel: ca.n === 0 ? "yes" : "no",
    };
  },
  slots(v) {
    const s = v.p + v.q;
    const { ck, cb, ca } = viaB(v);
    const mn = simplest(ck, cb, ca);
    return {
      p: v.p, q: v.q, s, L: 2 * s,
      ansA: mn,
      ansB: reason(ca, mn),
      // The same answer as three separate terms: q/s b + p/s kb − 1/(2s) a.
      sep: `{${v.q}/${s}}**b** + {${v.p}/${s}}*k***b** − {1/${2 * s}}**a**`,
    };
  },
};
export default maker;
