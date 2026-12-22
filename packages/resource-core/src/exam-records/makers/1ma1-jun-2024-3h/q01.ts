/**
 * June 2024 3H Q1: find the highest common factor of two whole numbers (no help given).
 * Difficulty kept: the HCF is the product of two different odd primes (so a pupil who finds only one shared prime
 * gets a partial answer); each number is that HCF times one more prime (the two extra primes different), so both
 * numbers have exactly three prime factors and a factor tree with two splits; neither number divides the other; the
 * smaller number has two digits and the larger three digits below 200, given smaller first. 19 pairs keep all of this
 * (18 besides the exam's); the draw picks the HCF first so no one answer dominates.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";

type V = { a: number; b: number };

const PRIMES = [2, 3, 5, 7, 11, 13];
const ODD = PRIMES.filter((p) => p > 2);
const NBSP = "\u00a0";
const TIMES = `${NBSP}×${NBSP}`;

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x);
const factorise = (n: number) => {
  const out: number[] = [];
  let m = n;
  for (let d = 2; m > 1; d++) while (m % d === 0) { out.push(d); m /= d; }
  return out;
};
const factors = (n: number) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);

/** Every pair keeping the rules, grouped by HCF. */
const POOL = (() => {
  const out: Array<V & { h: number }> = [];
  for (const p of ODD) for (const q of ODD) {
    if (q <= p) continue;
    const h = p * q;
    for (const m of PRIMES) for (const n of PRIMES) {
      if (m >= n) continue;
      const a = h * m, b = h * n;
      if (a >= 10 && a <= 99 && b >= 100 && b <= 199) out.push({ a, b, h });
    }
  }
  return out;
})();
const HCFS = [...new Set(POOL.map((x) => x.h))];

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q1",
  version: 1,
  title: "Highest common factor of two numbers",
  // 19 pairs keep the exam's form (18 besides the exam's own), so a class set repeats some.
  minVariants: 18,
  // Five possible HCFs (15, 21, 33, 35, 39), drawn evenly: each is about a fifth of variants.
  maxAnswerShare: 0.25,
  draw: (r) => {
    const h = r.pick(HCFS);
    const pair = r.pick(POOL.filter((x) => x.h === h && !(x.a === 63 && x.b === 105)));
    return { a: pair.a, b: pair.b };
  },
  problems(v) {
    return POOL.some((x) => x.a === v.a && x.b === v.b)
      ? []
      : ["The HCF is not two different odd primes multiplied, or the numbers are not the HCF times two different primes (two-digit then three-digit below 200)."];
  },
  answers: (v) => ({ "1": String(gcd(v.a, v.b)) }),
  // Second way: the largest number in both factor lists.
  checks: (v) => {
    const fb = factors(v.b);
    return { "1": String(Math.max(...factors(v.a).filter((d) => fb.includes(d)))) };
  },
  key: (v) => `${v.a}|${v.b}`,
  features(v): Features {
    const h = gcd(v.a, v.b);
    const hf = factorise(h);
    return {
      hcfForm: hf.length === 2 && hf[0] !== hf[1] && hf[0] > 2 ? "two different odd primes" : "other",
      primeFactorsEach: `${factorise(v.a).length} and ${factorise(v.b).length}`,
      cofactors: factorise(v.a / h).length === 1 && factorise(v.b / h).length === 1 && v.a / h !== v.b / h ? "different primes" : "other",
      sizes: `${String(v.a).length} then ${String(v.b).length} digits`,
      neitherDivides: v.b % v.a !== 0 ? "yes" : "no",
    };
  },
  slots(v) {
    const h = gcd(v.a, v.b);
    const [p, q] = factorise(h);
    return {
      a: v.a,
      b: v.b,
      hcf: String(h),
      factorsA: factors(v.a).join(", "),
      factorsB: factors(v.b).join(", "),
      primesA: factorise(v.a).join(", "),
      primesB: factorise(v.b).join(", "),
      p,
      q,
      pq: `${p}${TIMES}${q}`,
    };
  },
};
export default maker;
