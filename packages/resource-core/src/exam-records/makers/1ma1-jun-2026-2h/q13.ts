/**
 * June 2026 2H Q13: capture-recapture in a money context. Someone marks t coins taken at random from a jar of £1
 * coins and puts them back; a second random sample of s coins holds r marked ones. Estimate the total value of the
 * coins (the estimated number of £1 coins, t × s ÷ r, in pounds).
 * Difficulty kept: always £1 coins (value = number, no extra step); r = 4 as on the exam, with the marked number t and
 * the second sample s both 2 more than a multiple of 4 (as 18 and 50), so neither t ÷ r nor s ÷ r is whole (both
 * end in .5) but t × s ÷ r is a whole number; the first sample smaller than the second (t 10 to 30, s 30 to 70); the
 * answer a three-digit whole number of pounds, not a multiple of 10 (as 225). Three marks, the same two process
 * steps. The exam's numbers and its answer are never drawn.
 */
import type { Features } from "../../../engine/family";
import { div, frac, answerText } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { name: number; t: number; s: number; r: number };

// [name, subject pronoun]
const NAMES: readonly (readonly [string, string])[] = [
  ["Klaus", "He"], ["Amira", "She"], ["Ravi", "He"], ["Bethan", "She"], ["Callum", "He"], ["Deepa", "She"],
  ["Ewan", "He"], ["Farah", "She"], ["Jamal", "He"], ["Keira", "She"], ["Luca", "He"], ["Orla", "She"],
  ["Rohan", "He"], ["Zara", "She"], ["Tomasz", "He"], ["Grace", "She"],
];

const isInt = Number.isInteger;
const R = 4;
const estimate = (v: V) => (v.t * v.s) / v.r;
const dec = (x: number) => String(Math.round(x * 1000) / 1000);

function problems(v: V): string[] {
  const out: string[] = [];
  if (!(isInt(v.name) && v.name >= 0 && v.name < NAMES.length)) out.push("The name is not one of the list.");
  if (v.r !== R) out.push("The number of marked coins in the second sample is not 4.");
  if (!(isInt(v.t) && v.t >= 10 && v.t <= 30)) out.push("The number marked is not a whole number 10 to 30.");
  if (!(isInt(v.s) && v.s >= 30 && v.s <= 70)) out.push("The second sample is not a whole number 30 to 70.");
  if (out.length) return out;
  if (!(v.t < v.s)) out.push("The first sample is not smaller than the second.");
  if (v.t % 4 !== 2 || v.s % 4 !== 2) out.push("The marked number and second sample are not both 2 more than a multiple of 4.");
  const n = estimate(v);
  if (!isInt(n)) out.push("The estimate is not a whole number.");
  else if (n < 100 || n > 999 || n % 10 === 0) out.push("The estimate is not a three-digit whole number that is not a multiple of 10.");
  return out;
}

const ALL: V[] = [];
for (let t = 10; t <= 30; t++)
  for (let s = 30; s <= 70; s++) {
    const v = { name: 0, t, s, r: R };
    if (problems(v).length) continue;
    if (t === 18 && s === 50) continue; // the exam's own
    if (estimate(v) === 225) continue; // the exam's answer
    ALL.push(v);
  }

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q13",
  version: 1,
  title: "Capture-recapture estimate of the value of £1 coins in a jar",
  draw: (r) => ({ ...r.pick(ALL), name: r.int(0, NAMES.length - 1) }),
  problems,
  // First way: number marked × second sample ÷ marked in the second sample.
  answers: (v) => ({ "13": String(estimate(v)) }),
  // Second way: the marked proportion in the second sample, r/s, must equal t/N, so N = t ÷ (r/s), exactly.
  checks: (v) => ({ "13": answerText(div(frac(v.t), frac(v.r, v.s))) }),
  key: (v) => `${v.name}|${v.t}|${v.s}|${v.r}`,
  features: (v): Features => {
    const n = estimate(v);
    return {
      recaptured: v.r,
      remainders: `${v.t % 4},${v.s % 4}`,
      firstSmaller: v.t < v.s ? "yes" : "no",
      answer: isInt(n) && n >= 100 && n <= 999 && n % 10 !== 0 ? "three-digit whole, not a multiple of 10" : "other",
    };
  },
  slots: (v) => ({
    name: NAMES[v.name][0], He: NAMES[v.name][1],
    t: v.t, s: v.s, r: v.r,
    rs: dec(v.r / v.s), tr: dec(v.t / v.r), sr: dec(v.s / v.r),
    answer: estimate(v),
  }),
};

export default maker;
