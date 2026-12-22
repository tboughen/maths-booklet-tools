/**
 * June 2024 2H Q2.
 * (a) Write a number as a product of its prime factors.
 * (b) Two numbers are given in index form, each a product of the same two primes; write down their LCM.
 * Difficulty kept:
 *   (a) the number is p² × q × r with three different primes from 2, 3, 5 and 7: four prime factors, one of them
 *       repeated, so a factor tree with three splits; the number stays between 60 and 150 (the exam's is two digits).
 *   (b) both numbers use the same two primes (from 2, 3, 5 and 7), powers 1 and 2 only, crossed: one number has the
 *       higher power of the smaller prime, the other the higher power of the larger prime, so the LCM is p² × q²
 *       (neither number is the LCM, and multiplying A × B is wrong). Which of A and B has the square of the smaller
 *       prime may swap.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";

/** n: the number in (a); p, q: the primes in (b), p < q; swap: B (not A) has the square of p. */
type V = { n: number; p: number; q: number; swap: boolean };

const PRIMES = [2, 3, 5, 7];
const NBSP = "\u00a0";
const TIMES = `${NBSP}×${NBSP}`;

/** Every p² × q × r from the primes, 60 to 150. */
const NUMBERS_A = (() => {
  const out = new Set<number>();
  for (const p of PRIMES) for (const q of PRIMES) for (const r of PRIMES) {
    if (p === q || p === r || q >= r) continue;
    const n = p * p * q * r;
    if (n >= 60 && n <= 150) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
})();
const PAIRS_B: Array<[number, number]> = [[2, 3], [2, 5], [2, 7], [3, 5], [3, 7]];

/** Prime factors by trial division, smallest first. */
const factorise = (n: number) => {
  const out: number[] = [];
  let m = n;
  for (let d = 2; m > 1; d++) while (m % d === 0) { out.push(d); m /= d; }
  return out;
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const power = (base: number, e: number) => (e === 1 ? String(base) : `${base}^${e}`);
/** A and B's powers of p and q. */
const powersB = (v: V) => (v.swap ? { a: [1, 2], b: [2, 1] } : { a: [2, 1], b: [1, 2] });
const valueB = (v: V) => {
  const e = powersB(v);
  return { A: v.p ** e.a[0] * v.q ** e.a[1], B: v.p ** e.b[0] * v.q ** e.b[1] };
};

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q2",
  version: 1,
  title: "Product of prime factors; LCM from index form",
  draw: (r) => {
    const [p, q] = r.pick(PAIRS_B);
    return { n: r.pick(NUMBERS_A), p, q, swap: r.chance(0.5) };
  },
  problems(v) {
    const out: string[] = [];
    if (!NUMBERS_A.includes(v.n)) out.push("(a) The number is p² × q × r with three different primes from 2, 3, 5 and 7, between 60 and 150.");
    if (!PAIRS_B.some(([p, q]) => p === v.p && q === v.q)) out.push("(b) Two different primes from 2, 3, 5 and 7, the smaller first (not 5 and 7).");
    if (typeof v.swap !== "boolean") out.push("(b) Which number has the square of the smaller prime is yes or no.");
    return out;
  },
  answers(v) {
    const f = factorise(v.n);
    return { "2a": f.join(TIMES), "2b": String(v.p * v.p * v.q * v.q) };
  },
  checks(v) {
    // (a) from the form p² × q × r: find the squared prime, the others divide once.
    const f: number[] = [];
    for (const p of PRIMES) {
      let m = v.n, k = 0;
      while (m % p === 0) { m /= p; k++; }
      for (let i = 0; i < k; i++) f.push(p);
    }
    // (b) LCM of the two whole numbers: A × B ÷ HCF.
    const { A, B } = valueB(v);
    return { "2a": f.join(TIMES), "2b": String((A * B) / gcd(A, B)) };
  },
  key: (v) => `${v.n}|${v.p},${v.q}|${v.swap ? 1 : 0}`,
  features(v): Features {
    const f = factorise(v.n);
    const distinct = new Set(f).size;
    const { A, B } = valueB(v);
    const L = v.p * v.p * v.q * v.q;
    return {
      aFactors: f.length,
      aDistinct: distinct,
      aLargestPrime: Math.max(...f) <= 7 ? "at most 7" : "over 7",
      aSize: v.n >= 60 && v.n <= 150 ? "60 to 150" : "other",
      bPrimes: v.p !== v.q && PRIMES.includes(v.p) && PRIMES.includes(v.q) ? "two primes up to 7" : "other",
      bPowers: "2 and 1, crossed",
      bNeitherIsLcm: A !== L && B !== L && A * B !== L ? "yes" : "no",
    };
  },
  slots(v) {
    const e = powersB(v);
    const { A, B } = valueB(v);
    const f = factorise(v.n);
    return {
      n: v.n,
      A: `${power(v.p, e.a[0])}${TIMES}${power(v.q, e.a[1])}`,
      B: `${power(v.p, e.b[0])}${TIMES}${power(v.q, e.b[1])}`,
      ansA: f.join(TIMES),
      ansAIndex: [...new Set(f)].map((p) => power(p, f.filter((x) => x === p).length)).join(TIMES),
      factorList: f.join(", "),
      p: v.p, q: v.q, valA: A, valB: B,
      ansB: String(v.p * v.p * v.q * v.q),
      ansBIndex: `${v.p}^2${TIMES}${v.q}^2`,
      ansBLong: [v.p, v.p, v.q, v.q].join(TIMES),
    };
  },
};
export default maker;
