/**
 * June 2024 3H Q4: a company's workforce (a whole number of thousands) grows by the same whole-number percentage every
 * year for 3 years; work out how many workers there are at the end (compound growth, answer to a whole number).
 * Difficulty kept: always 3 years; a whole single-digit rate (3, 4, 6, 7, 8 or 9%, never 5% or 10%); a start of
 * 12 000 to 60 000 workers in whole thousands, so the first year's increase is whole; the value after 2 years is
 * whole too (as the exam's), and only the third year gives a decimal, which is never close to a half (so the whole
 * number answer is never borderline), and the answer has 5 figures. The exam's own values are never drawn.
 */
import type { Features } from "../../../engine/family";
import { frac, mul, type Fraction } from "../../../engine/fraction";
import { num } from "../../../families/gm8-helpers";
import type { ExamMaker } from "../../maker";

/** k thousand workers at the start; rate r% a year; 3 years. */
type V = { k: number; r: number };
const RATES = [3, 4, 6, 7, 8, 9];
const YEARS = 3;

/** Workers after 3 years as an exact fraction-free pair: whole part and thousandths (k × (100 + r)³ / 1000). */
const exact = (v: V) => {
  const t = v.k * (100 + v.r) ** 3; // thousandths of a worker
  return { whole: Math.floor(t / 1000), milli: t % 1000 };
};
const afterTwo = (v: V) => (v.k * (100 + v.r) ** 2) / 10; // whole when the year-2 rule holds
const nearest = (v: V) => {
  const e = exact(v);
  return e.whole + (e.milli >= 500 ? 1 : 0);
};
/** The exact value rounded to the nearest 10^p (never a tie: the exact value is never whole). */
const roundTo = (v: V, p: number) => {
  const step = 10 ** p, t = v.k * (100 + v.r) ** 3; // thousandths
  return Math.floor((t + (step * 1000) / 2) / (step * 1000)) * step;
};
const decimalText = (v: V) => {
  const e = exact(v);
  return e.milli ? `${num(e.whole)}.${String(e.milli).padStart(3, "0").replace(/0+$/, "")}` : num(e.whole);
};

/** "a, b or c" with repeats already removed. */
const orList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`);

function problems(v: V): string[] {
  const out: string[] = [];
  if (!RATES.includes(v.r)) out.push("The rate is not 3, 4, 6, 7, 8 or 9 percent.");
  if (!Number.isInteger(v.k) || v.k < 12 || v.k > 60) out.push("The start is not 12 000 to 60 000 in whole thousands.");
  if (out.length) return out;
  if (!Number.isInteger(afterTwo(v))) out.push("The number after 2 years is not whole.");
  const e = exact(v);
  if (e.milli === 0) out.push("The number after 3 years is whole: no rounding is needed.");
  if (e.milli >= 450 && e.milli < 550) out.push("The decimal after 3 years is close to a half.");
  const n = nearest(v);
  if (n < 10000 || n > 99999) out.push("The answer does not have 5 figures.");
  return out;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q4",
  version: 1,
  title: "Compound percentage growth of a number of workers over 3 years",
  draw: (r) => {
    const v = { k: r.int(12, 60), r: r.pick(RATES) };
    return v.k === 25 && v.r === 6 ? null : v;
  },
  problems,
  // First way: exact whole-number arithmetic in thousandths, rounded to the nearest whole worker.
  answers: (v) => ({ "4": num(nearest(v)) }),
  // Second way: year by year with exact fractions, then rounded.
  checks: (v) => {
    let x: Fraction = frac(v.k * 1000);
    for (let i = 0; i < YEARS; i++) x = mul(x, frac(100 + v.r, 100));
    const n = Math.floor(x.n / x.d), rem = x.n - n * x.d;
    return { "4": num(2 * rem >= x.d ? n + 1 : n) };
  },
  key: (v) => `${v.k}|${v.r}`,
  features: (v): Features => {
    const e = exact(v), n = nearest(v);
    return {
      years: YEARS,
      rate: RATES.includes(v.r) ? "whole, single digit, not 5" : "other",
      start: Number.isInteger(v.k) && v.k >= 12 && v.k <= 60 ? "whole thousands, 5 figures" : "other",
      yearTwo: Number.isInteger(afterTwo(v)) ? "whole" : "decimal",
      answer: e.milli && n >= 10000 && n <= 99999 ? "5 figures, rounded from a decimal" : "other",
    };
  },
  slots: (v) => {
    const N = v.k * 1000, inc = (N * v.r) / 100, y1 = N + inc, y2 = afterTwo(v), n = nearest(v);
    const alt = exact(v).whole + 1 === n ? n - 1 : n + 1; // the other whole number either side
    const others = [...new Set([alt, roundTo(v, 1), roundTo(v, 2)])].filter((x) => x !== n);
    const m = `1.${String(v.r).padStart(2, "0")}`;
    return {
      N: num(N), r: v.r, m, pctDec: `0.${String(v.r).padStart(2, "0")}`,
      inc: num(inc), y1: num(y1), inc2: num(y2 - y1), y2: num(y2),
      exact: decimalText(v), ans: num(n),
      accept: orList(others.map(num)), gains: orList([n, ...others].map((x) => num(x - N))),
      simple2: num(2 * inc), simple3: num(3 * inc), simpleTot2: num(N + 2 * inc), simpleTot3: num(N + 3 * inc),
    };
  },
};

export default maker;
