/**
 * June 2026 2H Q1 (calculator, no help given).
 * (a) Find the lowest common multiple of two two-digit numbers.
 * (b) Find the highest common factor of a two-digit and a three-digit number.
 * Difficulty kept:
 *   (a) the smaller number is even, from 10 to 20, with exactly three prime factors (12, 18 or 20); the larger is 2 × a
 *       prime from 11 to 31, so the two share only the factor 2 and the LCM is neither number nor their product; the
 *       LCM is three digits and is at most the 10th multiple of the larger number (a short list of multiples).
 *   (b) the HCF is two digits and is 2 × an odd prime; the smaller number is two digits from 40 to 99 with exactly
 *       three prime factors and is at least 3 × the HCF (the HCF is never simply half of it); the larger is three
 *       digits below 200 with three or four prime factors (a factor list of modest length); neither divides the
 *       other and they are not both multiples of 10. Given smaller first in both parts.
 * Neither part ever repeats the exam's own pair. Part (b) draws its HCF evenly from 14, 22 and 26.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";

type V = { a1: number; b1: number; a2: number; b2: number };

const NBSP = "\u00a0";
const TIMES = `${NBSP}×${NBSP}`;
const EXAM = { a1: 12, b1: 34, a2: 98, b2: 140 };

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x);
const factorise = (n: number) => {
  const out: number[] = [];
  let m = n;
  for (let d = 2; m > 1; d++) while (m % d === 0) { out.push(d); m /= d; }
  return out;
};
const isPrime = (n: number) => n > 1 && factorise(n).length === 1;
const factors = (n: number) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
const multiples = (n: number, upTo: number) => Array.from({ length: Math.floor(upTo / n) }, (_, i) => n * (i + 1));

const okA = (a: number, b: number) =>
  a >= 10 && a <= 20 && a % 2 === 0 && factorise(a).length === 3 && b % 2 === 0 && isPrime(b / 2) && b / 2 >= 11 && b / 2 <= 31;

const okB = (a: number, b: number) => {
  const h = gcd(a, b);
  const hf = factorise(h);
  return (
    a >= 40 && a <= 99 && b >= 100 && b <= 199 &&
    h >= 10 && h <= 99 && hf.length === 2 && hf[0] === 2 && hf[1] > 2 &&
    a / h >= 3 && factorise(a).length === 3 && [3, 4].includes(factorise(b).length) &&
    b % a !== 0 && !(a % 10 === 0 && b % 10 === 0)
  );
};

const POOL_A = (() => {
  const out: Array<[number, number]> = [];
  for (let a = 10; a <= 20; a++) for (let p = 11; p <= 31; p++) if (okA(a, 2 * p)) out.push([a, 2 * p]);
  return out;
})();
const POOL_B = (() => {
  const out: Array<[number, number]> = [];
  for (let a = 40; a <= 99; a++) for (let b = 100; b <= 199; b++) if (okB(a, b)) out.push([a, b]);
  return out;
})();
const HCFS = [...new Set(POOL_B.map(([a, b]) => gcd(a, b)))];

const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q1",
  version: 1,
  title: "LCM and HCF of two pairs of numbers",
  draw: (r) => {
    const [a1, b1] = r.pick(POOL_A.filter(([a, b]) => !(a === EXAM.a1 && b === EXAM.b1)));
    const h = r.pick(HCFS);
    const [a2, b2] = r.pick(POOL_B.filter(([a, b]) => gcd(a, b) === h && !(a === EXAM.a2 && b === EXAM.b2)));
    return { a1, b1, a2, b2 };
  },
  problems(v) {
    const out: string[] = [];
    if (!okA(v.a1, v.b1))
      out.push("(a) needs an even number 10 to 20 with three prime factors, then 2 × a prime from 11 to 31.");
    if (!okB(v.a2, v.b2))
      out.push("(b) needs an HCF of 2 × an odd prime (two digits), a two-digit number 40 to 99 with three prime factors and at least three times the HCF, then a three-digit number below 200 with three or four prime factors, neither dividing the other, not both multiples of 10.");
    return out;
  },
  answers: (v) => ({ "1a": String(lcm(v.a1, v.b1)), "1b": String(gcd(v.a2, v.b2)) }),
  // Second ways: (a) the first multiple of the larger number that the smaller divides; (b) the largest number in both factor lists.
  checks: (v) => {
    let m = v.b1;
    while (m % v.a1 !== 0) m += v.b1;
    const fb = factors(v.b2);
    return { "1a": String(m), "1b": String(Math.max(...factors(v.a2).filter((d) => fb.includes(d)))) };
  },
  key: (v) => `${v.a1}|${v.b1}|${v.a2}|${v.b2}`,
  features(v): Features {
    const l = lcm(v.a1, v.b1);
    const h = gcd(v.a2, v.b2);
    const hf = factorise(h);
    return {
      aSharedFactor: String(gcd(v.a1, v.b1)),
      aPrimeFactors: `${factorise(v.a1).length} and ${factorise(v.b1).length}`,
      aSizes: `${String(v.a1).length} then ${String(v.b1).length} digits`,
      aLcmDigits: String(l).length,
      aShortList: l / v.b1 <= 10 ? "yes" : "no",
      bHcfForm: hf.length === 2 && hf[0] === 2 && hf[1] > 2 ? "2 × odd prime" : "other",
      bHcfDigits: String(h).length,
      bSizes: `${String(v.a2).length} then ${String(v.b2).length} digits`,
      bSmallerPrimeFactors: factorise(v.a2).length,
      bNeitherDivides: v.b2 % v.a2 !== 0 ? "yes" : "no",
    };
  },
  slots(v) {
    const l = lcm(v.a1, v.b1);
    const g = gcd(v.a1, v.b1);
    const h = gcd(v.a2, v.b2);
    const cut = (list: number[]) => `${list.slice(0, 6).join(", ")}, …`;
    return {
      a1: v.a1,
      b1: v.b1,
      lcm: String(l),
      multiplesA: cut(multiples(v.a1, 6 * v.a1)),
      multiplesB: cut(multiples(v.b1, 6 * v.b1)),
      primesA1: factorise(v.a1).join(", "),
      primesB1: factorise(v.b1).join(", "),
      productA1: factorise(v.a1).join(TIMES),
      productB1: factorise(v.b1).join(TIMES),
      lcmProduct: factorise(l).join(TIMES),
      vennA: `${g}, ${v.a1 / g} and ${v.b1 / g}`,
      otherMultiples: `${2 * l}, ${3 * l}`,
      a2: v.a2,
      b2: v.b2,
      hcf: String(h),
      factorsA2: factors(v.a2).join(", "),
      factorsB2: factors(v.b2).join(", "),
      primesA2: factorise(v.a2).join(", "),
      primesB2: factorise(v.b2).join(", "),
      hcfProduct: factorise(h).join(TIMES),
      hcfPrimes: factorise(h).join(", "),
    };
  },
};
export default maker;
