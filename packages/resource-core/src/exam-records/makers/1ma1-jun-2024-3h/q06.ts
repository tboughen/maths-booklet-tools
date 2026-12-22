/**
 * June 2024 3H Q6: two biased coins, each with a given probability of heads.
 * (a) Fill in the four missing branch probabilities of a two-stage tree (heads / not heads): 1 − p for the first coin,
 *     1 − q and q again for the second coin on both sets of branches.
 * (b) The probability that both coins land on heads: multiply along the branches, p × q.
 * Difficulty kept: the first coin's probability has one decimal place (an even tenth, 0.4, 0.6 or 0.8), the second's
 * has two decimal places ending in 5 (0.15 to 0.85, never 0.25, 0.5 or 0.75), so the complements are 1 d.p. and
 * 2 d.p. as in the exam and p × q is an exact two-decimal-place answer from 0.1 to 1 whose hundredths digit is not zero.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { frac, mul, sub, type Fraction } from "../../../engine/fraction";
import { dec } from "../../../families/np17-review-helpers";

/** name: index into NAMES; a: coin A's P(heads) in tenths; b: coin B's P(heads) in hundredths. */
type V = { name: number; a: number; b: number };

const A_TENTHS = [4, 6, 8];
const B_HUNDREDTHS = [15, 35, 45, 55, 65, 85];
const NAMES: Array<[string, string]> = [
  ["Tim", "He"], ["Ravi", "He"], ["Owen", "He"], ["Sam", "He"], ["Leo", "He"],
  ["Amy", "She"], ["Priya", "She"], ["Nina", "She"], ["Zoe", "She"], ["Hana", "She"],
];
const NBSP = "\u00a0";
const TIMES = `${NBSP}×${NBSP}`;

const pA = (v: V) => frac(v.a, 10);
const pB = (v: V) => frac(v.b, 100);
const both = (v: V): Fraction => mul(pA(v), pB(v));
/** Decimal digits after the point in a decimal text. */
const places = (s: string) => (s.split(".")[1] ?? "").length;

const answersOf = (v: V) => {
  const qA = dec(sub(frac(1), pA(v))), qB = dec(sub(frac(1), pB(v))), b = dec(pB(v));
  return { "6a": `${qA}, ${qB}, ${b}, ${qB}`, "6b": dec(both(v)) };
};

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q6",
  version: 1,
  title: "Complete a tree for two biased coins; P(both heads)",
  // 3 × 6 probability pairs keep the exam's decimal forms; 0.4 × 0.15 and 0.6 × 0.15 give 0.0x answers and one pair is
  // the exam's own, so 15 variants (names vary too, but are not counted).
  minVariants: 14,
  draw: (r) => ({ name: r.int(0, NAMES.length - 1), a: r.pick(A_TENTHS), b: r.pick(B_HUNDREDTHS) }),
  problems(v) {
    const out: string[] = [];
    if (!A_TENTHS.includes(v.a)) out.push("Coin A's probability of heads is 0.4, 0.6 or 0.8.");
    if (!B_HUNDREDTHS.includes(v.b)) out.push("Coin B's probability of heads is 0.15, 0.35, 0.45, 0.55, 0.65 or 0.85.");
    if (!(v.name >= 0 && v.name < NAMES.length && Number.isInteger(v.name))) out.push("The name is one of the list.");
    const t = v.a * v.b; // P(both heads) in thousandths
    if (t % 100 === 0 || t % 10 !== 0) out.push("P(both heads) has exactly two decimal places.");
    if (t < 100) out.push("P(both heads) is at least 0.1 (no 0.0x answers).");
    return out;
  },
  answers: answersOf,
  // Second way: whole-number arithmetic in thousandths, no fractions.
  checks(v) {
    const fmt = (thousandths: number) => {
      const s = String(thousandths).padStart(4, "0");
      return `${s.slice(0, -3)}.${s.slice(-3)}`.replace(/0+$/, "").replace(/\.$/, "");
    };
    const qA = fmt((10 - v.a) * 100), qB = fmt((100 - v.b) * 10), b = fmt(v.b * 10);
    return { "6a": `${qA}, ${qB}, ${b}, ${qB}`, "6b": fmt(v.a * v.b) };
  },
  key: (v) => `${v.a}|${v.b}`,
  features: (v): Features => {
    const ans = dec(both(v));
    return {
      coinA: `${places(dec(pA(v)))} d.p.`,
      coinB: `${places(dec(pB(v)))} d.p.`,
      answer: `${places(ans)} d.p.`,
    };
  },
  slots(v) {
    const [name, He] = NAMES[v.name];
    const a = answersOf(v);
    return {
      name,
      He,
      he: He.toLowerCase(),
      pA: dec(pA(v)),
      pB: dec(pB(v)),
      qA: dec(sub(frac(1), pA(v))),
      qB: dec(sub(frac(1), pB(v))),
      both: a["6b"],
      product: `${dec(pA(v))}${TIMES}${dec(pB(v))}`,
      ansA: a["6a"],
    };
  },
};
export default maker;
