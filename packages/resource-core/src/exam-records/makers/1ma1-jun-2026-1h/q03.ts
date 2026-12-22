/**
 * June 2026 1H Q3: a bag holds counters of four colours whose probabilities (all different, one decimal place each)
 * are given in a table. (a) The probability of NOT taking one colour (1 − p). (b) Given how many counters of another
 * colour there are, find the total in the bag (count ÷ p). (c) A pupil estimates a biased coin's chance of heads from
 * a few throws: say what would give a better estimate (more throws).
 *
 * Difficulty kept: the four probabilities are always 0.1, 0.2, 0.3 and 0.4 in some order (the only four different
 * tenths that add to 1), so (a) is one tenths subtraction from 1. (b) divides a multiple of 10 by 0.3 or 0.4 (never
 * 0.1 or 0.2, which are a single ×10 or ×5) to give a whole number of hundreds. (c) keeps a small number of throws
 * (10 or 20) with more than half heads and an estimate in its lowest terms, so the reason is the same.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { add, div, frac, fractionText, mul, sub, type Fraction } from "../../../engine/fraction";

type V = {
  /** Probabilities in tenths for blue, green, red, yellow (the table's order). */
  p: number[];
  /** The colour (index) part (a) asks about. */
  a: number;
  /** The colour (index) whose count part (b) gives. */
  b: number;
  /** How many counters of colour b. */
  count: number;
  name: string;
  pron: string;
  /** Throws and heads in part (c). */
  n: number;
  h: number;
};

const COLOURS = ["blue", "green", "red", "yellow"];
const NAMES: [string, string][] = [
  ["Hannah", "She"], ["Aisha", "She"], ["Megan", "She"], ["Zara", "She"], ["Lucy", "She"],
  ["Ben", "He"], ["Ravi", "He"], ["Callum", "He"], ["Daniel", "He"], ["Jamal", "He"],
];
const TOTALS = [200, 300, 400, 500, 600, 700, 800];
const THROWS: Record<number, number[]> = { 10: [7, 9], 20: [11, 13, 17, 19] };

const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
const dec = (f: Fraction) => {
  // A fraction with denominator 1, 10 or 100 written as a decimal (here only tenths occur).
  if (f.d === 1) return String(f.n);
  if (10 % f.d === 0) return (f.n / f.d).toFixed(1);
  return fractionText(f);
};
const tenth = (t: number) => frac(t, 10);
const total = (v: V) => div(frac(v.count), tenth(v.p[v.b]));
/** The model reason in two lines (each fits one answer line). */
const reasonLines = (n: number) => [`Throw the coin more times (e.g. ${n} times)`, "and use the fraction of throws that land on heads."];
const reasonC = (n: number) => reasonLines(n).join(" ");

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q3",
  version: 1,
  title: "Probability table: not an event, total from a count, better estimate",
  draw(r) {
    const p = r.shuffle([1, 2, 3, 4]);
    const b = r.pick([0, 1, 2, 3].filter((i) => p[i] >= 3));
    // Part (a) never asks about the 0.4 colour, so its answer is never the exam's 0.6.
    const a = r.pick([0, 1, 2, 3].filter((i) => i !== b && p[i] !== 4));
    const T = r.pick(TOTALS.filter((t) => t !== 300));
    const n = r.pick([10, 20]);
    const h = r.pick(THROWS[n]);
    if (n === 10 && h === 7) return null;
    const [name, pron] = r.pick(NAMES);
    return { p, a, b, count: (p[b] * T) / 10, name, pron, n, h };
  },
  problems(v) {
    const out: string[] = [];
    if (v.p.length !== 4 || [...v.p].sort().join() !== "1,2,3,4") out.push("The probabilities are 0.1, 0.2, 0.3 and 0.4 in some order.");
    if (!(v.a in v.p) || !(v.b in v.p) || v.a === v.b) out.push("Parts (a) and (b) use two different colours of the four.");
    if (![3, 4].includes(v.p[v.b])) out.push("Part (b)'s colour has probability 0.3 or 0.4.");
    const t = total(v);
    if (!Number.isInteger(v.count) || v.count % 10 !== 0 || t.d !== 1 || t.n % 100 !== 0 || t.n < 200 || t.n > 800)
      out.push("The count is a multiple of 10 giving a whole number of hundreds, 200 to 800, in the bag.");
    if (!NAMES.some(([n, p]) => n === v.name && p === v.pron)) out.push("The name is not one of the list.");
    if (!(THROWS[v.n] ?? []).includes(v.h)) out.push("The coin is thrown 10 or 20 times and lands on heads more than half the time, the estimate in its lowest terms.");
    return out;
  },
  answers: (v) => ({
    "3a": dec(sub(frac(1), tenth(v.p[v.a]))),
    "3b": String(total(v).n),
    "3c": reasonC(v.n * 10),
  }),
  // Second ways: (a) add the other three colours' probabilities; (b) the counters for each 0.1 of probability, times
  // each colour's tenths, added over all four colours; (c) the example count as the throws with a nought written on.
  checks: (v) => {
    const others = v.p.filter((_, i) => i !== v.a).reduce((s, t) => add(s, tenth(t)), frac(0));
    const perTenth = div(frac(v.count), frac(v.p[v.b]));
    const all = v.p.reduce((s, t) => add(s, mul(perTenth, frac(t))), frac(0));
    return { "3a": dec(others), "3b": fractionText(all), "3c": reasonC(Number(`${v.n}0`)) };
  },
  key: (v) => `${v.p.join("")}|${v.a}|${v.b}|${v.count}|${v.n}|${v.h}`,
  features: (v): Features => ({
    probabilities: [...v.p].sort().join() === "1,2,3,4" ? "0.1 to 0.4" : "other",
    notAnswer: v.p[v.a] >= 1 && v.p[v.a] <= 9 ? "one decimal place" : "other",
    divisor: [3, 4].includes(v.p[v.b]) ? "0.3 or 0.4" : "other",
    total: total(v).d === 1 && total(v).n % 100 === 0 ? "whole hundreds" : "other",
    throws: v.n <= 20 ? "few" : "many",
    estimate: gcd(v.h, v.n) === 1 && 2 * v.h > v.n ? "lowest terms, over a half" : "other",
  }),
  slots(v) {
    const T = total(v).n;
    const pb = v.p[v.b];
    const unit = v.count / pb;
    const parts = v.p.map((t) => unit * t);
    return {
      p0: `0.${v.p[0]}`,
      p1: `0.${v.p[1]}`,
      p2: `0.${v.p[2]}`,
      p3: `0.${v.p[3]}`,
      colA: COLOURS[v.a],
      colB: COLOURS[v.b],
      pa: `0.${v.p[v.a]}`,
      aAns: dec(sub(frac(1), tenth(v.p[v.a]))),
      aFrac: `{${10 - v.p[v.a]}/10}`,
      count: v.count,
      pb: `0.${pb}`,
      pb10: pb,
      unit,
      sumText: parts.join(" + "),
      total: T,
      name: v.name,
      pron: v.pron,
      n: v.n,
      h: v.h,
      est: `{${v.h}/${v.n}}`,
      cAns1: reasonLines(v.n * 10)[0],
      cAns2: reasonLines(v.n * 10)[1],
    };
  },
};
export default maker;
