/**
 * June 2024 1H Q8: the mean of n items and the mean of k of them are given; find the mean of the other n − k.
 * Difficulty kept: the whole-group mean ends in .5, the small group's mean is a whole number below it, both totals
 * are whole numbers, the group is 8 items split 3 and 5 as in the exam (8 × a .5 decimal and 3 × a whole number), and
 * the answer is a one-decimal-place number that is not whole (a division by 5). Three steps (two products, a
 * subtraction, a division), no help. Means stay believable weights (overall 1.5 to 9.5 kg).
 */
import { add, div, frac, mul, sub, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { name: string; item: string; n: number; mean10: number; m: number };
const NAMES = ["Len", "Asha", "Tom", "Priya", "Sam", "Jade", "Owen", "Ruby", "Max", "Nadia", "Leo", "Ella"];
const ITEMS = ["parcels", "boxes", "bags", "packages"];
const N = 8;
const REST = 5;

const tenths = (f: Fraction): string => {
  // Exact one-decimal-place text for a fraction whose value is a whole number of tenths.
  const t = mul(f, frac(10));
  if (t.d !== 1) throw new Error("Not a whole number of tenths.");
  const whole = Math.floor(t.n / 10), tenth = t.n - 10 * whole;
  return tenth === 0 ? String(whole) : `${whole}.${tenth}`;
};
const mean = (v: V) => frac(v.mean10, 10);
const answer = (v: V) => div(sub(mul(frac(v.n), mean(v)), mul(frac(v.n - REST), frac(v.m))), frac(REST));
// Second way: each of the k items is (mean − m) under the overall mean; the 5 others share that shortfall above it.
const check = (v: V) => add(mean(v), div(mul(frac(v.n - REST), sub(mean(v), frac(v.m))), frac(REST)));

const PAIRS: [number, number][] = [];
for (let mean10 = 15; mean10 <= 95; mean10 += 10) {
  for (let m = 1; m * 10 < mean10; m++) {
    const top = N * mean10 - 10 * (N - REST) * m; // ten times the rest's total
    if (top % (10 * REST) !== 0 && !(mean10 === 25 && m === 2)) PAIRS.push([mean10, m]);
  }
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q8",
  version: 2,
  title: "Mean of the rest from two means",
  draw: (r) => {
    // Every pair is equally likely, so no answer crowds the set; the exam's own pair is left out.
    const [mean10, m] = r.pick(PAIRS);
    return { name: r.pick(NAMES), item: r.pick(ITEMS), n: N, mean10, m };
  },
  problems: (v) => {
    const out: string[] = [];
    if (!NAMES.includes(v.name)) out.push("The name is not one of the list.");
    if (!ITEMS.includes(v.item)) out.push("The item is not one of the list.");
    if (v.n !== N) out.push("The group is not 8 items.");
    if (!Number.isInteger(v.mean10) || v.mean10 % 10 !== 5 || v.mean10 < 15 || v.mean10 > 95) out.push("The overall mean does not end in .5 between 1.5 and 9.5.");
    if (!Number.isInteger(v.m) || v.m < 1 || v.m * 10 >= v.mean10) out.push("The small group's mean is not a whole number below the overall mean.");
    try {
      const a = answer(v);
      if (a.d === 1 || mul(a, frac(10)).d !== 1) out.push("The answer is not a one-decimal-place number that is not whole.");
    } catch { out.push("The answer cannot be worked out."); }
    return out;
  },
  answers: (v) => ({ "8": tenths(answer(v)) }),
  checks: (v) => ({ "8": tenths(check(v)) }),
  key: (v) => `${v.n}|${v.mean10}|${v.m}`,
  features: (v) => ({
    groupSizes: `${v.n - REST} and ${REST} of ${v.n}`,
    overallMean: v.mean10 % 10 === 5 ? "ends in .5" : "other",
    smallMean: Number.isInteger(v.m) && v.m * 10 < v.mean10 ? "whole, below the overall mean" : "other",
    answer: (() => { const a = answer(v); return a.d !== 1 && mul(a, frac(10)).d === 1 ? "one decimal place, not whole" : "other"; })(),
  }),
  slots: (v) => {
    const k = v.n - REST;
    const total = tenths(mul(frac(v.n), mean(v))), part = String(k * v.m);
    return {
      name: v.name, item: v.item, n: String(v.n), k: String(k), rest: String(REST),
      mean: tenths(mean(v)), m: String(v.m), total, part,
      diff: tenths(sub(mul(frac(v.n), mean(v)), frac(k * v.m))), answer: tenths(answer(v)),
    };
  },
};
export default maker;
