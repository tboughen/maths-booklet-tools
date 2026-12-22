/**
 * June 2026 2H Q10: two biased coins, each with a given probability (one decimal place) of landing on tails. Both
 * are thrown once: find the probability that at least one lands on tails (1 − P(no tails), or add the three
 * outcomes with a tail). No tree diagram is given.
 *
 * Difficulty kept: both probabilities are tenths, one below 0.5 and one above (either coin may hold the larger), so
 * the "not tails" probabilities are tenths too and every product is a two-decimal-place number. The answer always
 * has exactly two decimal places (0.5 is never used, so no product ends in a zero). The two probabilities never add
 * to 1 (as on the exam), so no "not tails" value repeats the other coin's tails value. Variants never give the
 * exam's answer.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { add, frac, mul, sub, type Fraction } from "../../../engine/fraction";

type V = {
  /** Probability (in tenths) that coin A lands on tails. */
  a: number;
  /** Probability (in tenths) that coin B lands on tails. */
  b: number;
  name: string;
};

const NAMES = ["Florence", "Amira", "Chloe", "Priya", "Grace", "Oliver", "Tomasz", "Kieran", "Samir", "Ethan"];
const SMALL = [1, 2, 3, 4];
const LARGE = [6, 7, 8, 9];
/** The exam's answer as hundredths of "no tails": 0.8 × 0.3 = 0.24. */
const EXAM_NONE = 24;

const t = (n: number) => frac(n, 10);
/** A fraction with denominator dividing 100 written as a decimal. */
const dec = (f: Fraction) => {
  if (100 % f.d !== 0) throw new Error(`Not a hundredths value: ${f.n}/${f.d}`);
  const h = (f.n * 100) / f.d;
  return (h / 100).toFixed(h % 10 === 0 ? (h % 100 === 0 ? 0 : 1) : 2);
};
const none = (v: V) => mul(sub(frac(1), t(v.a)), sub(frac(1), t(v.b)));
const atLeastOne = (v: V) => sub(frac(1), none(v));

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q10",
  version: 1,
  title: "Two biased coins: probability at least one lands on tails",
  draw(r) {
    const s = r.pick(SMALL);
    const l = r.pick(LARGE);
    const [a, b] = r.pick([true, false]) ? [s, l] : [l, s];
    if ((10 - a) * (10 - b) === EXAM_NONE || a + b === 10) return null;
    return { a, b, name: r.pick(NAMES) };
  },
  problems(v) {
    const out: string[] = [];
    const lo = Math.min(v.a, v.b);
    const hi = Math.max(v.a, v.b);
    if (!SMALL.includes(lo) || !LARGE.includes(hi)) out.push("One coin's tails probability is 0.1 to 0.4 and the other's is 0.6 to 0.9.");
    const n = none(v);
    if (n.d !== 100 && n.d !== 50 && n.d !== 25 && n.d !== 20) out.push("The probability of no tails has two decimal places.");
    if (v.a + v.b === 10) out.push("The two probabilities do not add to 1 (one coin's heads would equal the other's tails).");
    if (!NAMES.includes(v.name)) out.push("The name is not one of the list.");
    return out;
  },
  answers: (v) => ({ "10": dec(atLeastOne(v)) }),
  // Second way: add the three outcomes with a tail (TT + TH + HT), in whole hundredths.
  checks: (v) => {
    const qa = 10 - v.a;
    const qb = 10 - v.b;
    const hundredths = v.a * v.b + v.a * qb + qa * v.b;
    const sum = add(add(mul(t(v.a), t(v.b)), mul(t(v.a), t(qb))), mul(t(qa), t(v.b)));
    if (sum.n * 100 !== hundredths * sum.d) throw new Error("Hundredths sum disagrees.");
    return { "10": (hundredths / 100).toFixed(2) };
  },
  key: (v) => `${v.a}|${v.b}`,
  features: (v): Features => {
    const n = (10 - v.a) * (10 - v.b);
    return {
      given: "two one-decimal-place probabilities",
      split: Math.min(v.a, v.b) < 5 && Math.max(v.a, v.b) > 5 ? "one below a half, one above" : "other",
      answer: n % 10 !== 0 ? "two decimal places" : "other",
    };
  },
  slots(v) {
    const qa = 10 - v.a;
    const qb = 10 - v.b;
    const h = (n: number) => (n / 100).toFixed(2);
    return {
      name: v.name,
      pA: `0.${v.a}`,
      pB: `0.${v.b}`,
      qA: `0.${qa}`,
      qB: `0.${qb}`,
      tt: h(v.a * v.b),
      th: h(v.a * qb),
      ht: h(qa * v.b),
      hh: h(qa * qb),
      ans: dec(atLeastOne(v)),
      ansPct: `${100 - qa * qb}%`,
      ansFrac: `{${100 - qa * qb}/100}`,
    };
  },
};
export default maker;
