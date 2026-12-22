/**
 * June 2024 2H Q12: one letter is inversely proportional to the square of another; one pair of values is given.
 * (a) find the equation (the constant k from the given pair); (b) find the positive value of the second letter for a
 * new value of the first, to 3 significant figures.
 * Difficulty kept: the given value of f is a half (one decimal place, x.5) and d is an even whole number, so k is a
 * three-digit whole number; the new f is a whole number 2 to 5 times the given f, so the answer is a square root of a
 * non-square, between 2 and 10, rounded to 3 s.f. (two decimal places), never near a rounding boundary.
 */
import type { ExamMaker } from "../../maker";
import { div, frac, mul, type Fraction } from "../../../engine/fraction";

/** f0h = the given f in halves (7 means 3.5); d0 = the given d; f1 = the new f. */
type V = { f0h: number; d0: number; f1: number };

const D0S = [4, 6, 8, 10, 12];
const PINNED_KEY = "7|8|10";

const half = (h: number) => (h % 2 === 0 ? String(h / 2) : `${(h - 1) / 2}.5`);
/** k by whole numbers: halves of f times d squared, then halved (d even, so d² is even). */
const kWhole = (v: V) => (v.f0h * v.d0 * v.d0) / 2;
/** k by exact fractions: f × d². */
const kFrac = (v: V): Fraction => mul(frac(v.f0h, 2), frac(v.d0 * v.d0));

/** 3 s.f. by floating point: the square root of k ÷ f. */
const dFloat = (v: V) => Math.sqrt(kWhole(v) / v.f1);
const sf3 = (x: number) => x.toPrecision(3);
/** 3 s.f. by whole numbers only: the largest m with m² ≤ k × 10⁶ ÷ f gives d to 3 d.p. (truncated), then round. */
function dInteger(v: V): string {
  const q = div(kFrac(v), frac(v.f1));
  const target = (q.n * 1_000_000) / q.d; // d² × 10⁶
  let m = 0;
  while ((m + 1) * (m + 1) <= target) m++;
  const hundredths = Math.floor(m / 10) + (m % 10 >= 5 ? 1 : 0);
  return (hundredths / 100).toFixed(2);
}

/** k ÷ f as a decimal: exact when it ends within 3 places, else to 3 d.p. with "...". */
const kOverF = (k: number, f: number) => {
  const x = k / f;
  return Number.isInteger(x * 1000) ? String(x) : `${x.toFixed(3)}...`;
};

/** The accepted range: from the 3 s.f. answer to the 4 s.f. value, whichever is smaller first. */
const range = (d: number) => {
  const a = sf3(d), b = d.toPrecision(4);
  return Number(a) <= Number(b) ? { dLo: a, dHi: b } : { dLo: b, dHi: a };
};

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q12",
  version: 1,
  title: "Inverse proportion to a square: equation, then a value to 3 s.f.",
  draw: (r) => {
    const v = { f0h: 2 * r.int(1, 9) + 1, d0: r.pick(D0S), f1: r.int(3, 40) };
    return `${v.f0h}|${v.d0}|${v.f1}` === PINNED_KEY ? null : v;
  },
  problems: (v) => {
    const out: string[] = [];
    if (!Number.isInteger(v.f0h) || v.f0h % 2 !== 1 || v.f0h < 3 || v.f0h > 19) out.push("The given f is not a half from 1.5 to 9.5.");
    if (!D0S.includes(v.d0)) out.push("The given d is not an even number from 4 to 12.");
    const k = kWhole(v);
    if (!Number.isInteger(k) || k < 100 || k > 999) out.push("k is not a three-digit whole number.");
    if (!Number.isInteger(v.f1)) out.push("The new f is not a whole number.");
    const ratio = (2 * v.f1) / v.f0h;
    if (ratio < 2 || ratio > 5) out.push("The new f is not 2 to 5 times the given f.");
    const d = dFloat(v);
    if (!(d > 2 && d < 10)) out.push("The answer is not between 2 and 10.");
    if (Number.isInteger(Math.round(d * 1e6) / 1e4)) out.push("The answer is exact to 2 decimal places (no rounding needed).");
    const frac100 = d * 100 - Math.floor(d * 100);
    if (Math.abs(frac100 - 0.5) < 0.05 || frac100 < 0.02 || frac100 > 0.98) out.push("The answer is too close to a rounding boundary.");
    return out;
  },
  answers: (v) => ({ "12a": `*f* = {${kWhole(v)}/d²}`, "12b": sf3(dFloat(v)) }),
  // Second ways: k as an exact fraction f × d²; d from a whole-number square root search, rounded by its next digit.
  checks: (v) => {
    const k = kFrac(v);
    return { "12a": `*f* = {${k.d === 1 ? k.n : "?"}/d²}`, "12b": dInteger(v) };
  },
  key: (v) => `${v.f0h}|${v.d0}|${v.f1}`,
  features: (v) => ({
    givenF: v.f0h % 2 === 1 ? "one decimal place (a half)" : "other",
    givenD: D0S.includes(v.d0) ? "even whole number" : "other",
    k: Number.isInteger(kWhole(v)) && kWhole(v) >= 100 && kWhole(v) <= 999 ? "three-digit whole number" : "other",
    newF: Number.isInteger(v.f1) && v.f1 > v.f0h / 2 ? "whole number, larger than the given f" : "other",
    answer: dFloat(v) > 2 && dFloat(v) < 10 && !Number.isInteger(dFloat(v) * 100) ? "irrational root, 3 s.f. = 2 d.p." : "other",
  }),
  slots: (v) => {
    const k = kWhole(v);
    return {
      f0: half(v.f0h),
      d0: v.d0,
      d0sq: v.d0 * v.d0,
      f1: v.f1,
      k,
      kOverF: kOverF(k, v.f1),
      d: sf3(dFloat(v)),
      ...range(dFloat(v)),
    };
  },
};
export default maker;
