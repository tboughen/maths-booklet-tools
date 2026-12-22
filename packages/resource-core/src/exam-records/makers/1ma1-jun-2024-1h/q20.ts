/**
 * June 2024 1H Q20: two powers of the same prime base b are given, b^x = b^n ÷ (cube root of b) and
 * b^y = (square root of b)^k, together with x + y = S; find n.
 * Pupils write both roots as fractional powers (x = n − 1/3, y = k/2) and solve n − 1/3 + k/2 = S with fractions.
 * Difficulty kept: always a cube root dividing and an odd power k (3, 5 or 7) of a square root, so y is a half and
 * the answer n is a mixed number in sixths; a whole total S from 6 to 12; a prime base below 10 (the base changes
 * nothing in the method, only the look).
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { add, frac, sub, type Fraction } from "../../../engine/fraction";

type V = { b: number; k: number; S: number };
const BASES = [2, 3, 5, 7];
const POWERS = [3, 5, 7];

/** A positive fraction as a mixed number in the card's fraction markup: 5{5/6}, or a whole number. */
const mixed = (f: Fraction): string => {
  const w = Math.floor(f.n / f.d), r = f.n - w * f.d;
  return r === 0 ? String(w) : `${w > 0 ? w : ""}{${r}/${f.d}}`;
};

// First way: exact fractions, n = S − y + 1/3 with y = k/2.
const nOf = (v: V): Fraction => add(sub(frac(v.S), frac(v.k, 2)), frac(1, 3));

// Second way: try every n in sixths and keep the one where log_b(b^n / b^(1/3)) + log_b((√b)^k) equals S.
function nBySearch(v: V): string {
  const lb = Math.log(v.b);
  for (let six = 1; six <= 6 * 20; six++) {
    const n = six / 6;
    const x = (n * lb - Math.log(Math.cbrt(v.b))) / lb;
    const y = (v.k * Math.log(Math.sqrt(v.b))) / lb;
    if (Math.abs(x + y - v.S) < 1e-9) {
      const w = Math.floor(six / 6), r = six % 6;
      if (r === 0) return String(w);
      const g = r % 2 === 0 ? 2 : r % 3 === 0 ? 3 : 1;
      return `${w > 0 ? w : ""}{${r / g}/${6 / g}}`;
    }
  }
  return "none";
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q20",
  version: 1,
  title: "Index laws with roots: find an unknown power",
  draw: (r) => ({ b: r.pick(BASES), k: r.pick(POWERS), S: r.int(6, 12) }),
  problems(v) {
    const out: string[] = [];
    if (!BASES.includes(v.b)) out.push("The base is a prime below 10.");
    if (!POWERS.includes(v.k)) out.push("The power of the square root is odd, 3 to 7, so y is a half.");
    if (!Number.isInteger(v.S) || v.S < 6 || v.S > 12) out.push("The total x + y is a whole number from 6 to 12.");
    else {
      const n = nOf(v);
      if (n.d !== 6 || n.n <= 6) out.push("The answer n is a mixed number in sixths, more than 1.");
    }
    return out;
  },
  answers: (v) => ({ "20": mixed(nOf(v)) }),
  checks: (v) => ({ "20": nBySearch(v) }),
  key: (v) => `${v.b}|${v.k}|${v.S}`,
  features: (v): Features => {
    const n = nOf(v);
    return {
      root: "cube root divides, square root raised",
      yKind: v.k % 2 === 1 ? "half" : "whole",
      answer: n.d === 1 ? "whole" : n.n > n.d ? `mixed, ${n.d}ths` : `proper, ${n.d}ths`,
      total: Number.isInteger(v.S) ? "whole" : "fraction",
    };
  },
  slots(v) {
    const n = nOf(v);
    return {
      b: v.b,
      k: v.k,
      S: v.S,
      n: mixed(n),
      nImproper: `{${n.n}/${n.d}}`,
      // S − k/2 as an improper fraction: the value of n − 1/3.
      rest: `{${2 * v.S - v.k}/2}`,
    };
  },
};
export default maker;
