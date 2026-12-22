/**
 * June 2026 1H Q18: a monthly amount follows P(n+1) = k × P(n). Given the amount at the end of one month and at the end
 * of the month two after it, find the constant k (non-calculator).
 * Difficulty kept: the two given amounts are five-digit whole thousands two months apart; their ratio cancels to a
 * square over a square (25 or 4 underneath), so k^2 is a two-decimal-place number and k = p/q is a one-decimal-place
 * growth factor between 1 and 2, found by a square root without a calculator; the middle month's amount is also a
 * whole number of thousands. The exam's own k (1.2) is never drawn, so no variant shares the exam's answer.
 */
import { answerText, div, frac } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { start: number; a: number; b: number };

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Every (first, third) pair in thousands that keeps the exam's form; k ≠ 1.2 for variants. */
const PAIRS: ReadonlyArray<[number, number]> = [
  [25, 49], [25, 64], [25, 81],
  ...[12, 16, 20, 24, 28, 32, 36, 40, 44].map((a): [number, number] => [a, (a * 9) / 4]),
];
const EXAM_PAIRS: ReadonlyArray<[number, number]> = [[25, 36]];
const ALLOWED = [...PAIRS, ...EXAM_PAIRS];

const isqrt = (n: number) => {
  const r = Math.round(Math.sqrt(n));
  return r * r === n ? r : null;
};
const nb = "\u00a0";
/** £ amounts as the paper prints them: 25 000 with a no-break space. */
const money = (n: number) => {
  const s = String(n);
  return s.length > 3 ? `${s.slice(0, -3)}${nb}${s.slice(-3)}` : s;
};
/** One decimal place text for a tenths value (12 → "1.2"). */
const tenths = (t: number) => (t % 10 === 0 ? String(t / 10) : `${Math.floor(t / 10)}.${t % 10}`);
/** Hundredths text for a value in hundredths (144 → "1.44"). */
const hundredths = (h: number) => `${Math.floor(h / 100)}.${String(h % 100).padStart(2, "0")}`;

/** k in tenths, by cancelling b/a to a square over a square and square-rooting top and bottom. */
function kTenthsByRatio(v: V): number | null {
  const r = div(frac(v.b), frac(v.a));
  const p = isqrt(r.n);
  const q = isqrt(r.d);
  if (p === null || q === null) return null;
  const t = (p * 10) / q;
  return Number.isInteger(t) ? t : null;
}
/** k in tenths a second way: the middle month's amount is the geometric mean, then k = middle ÷ first. */
function kTenthsByMiddle(v: V): number | null {
  const m = isqrt(v.a * v.b);
  if (m === null) return null;
  const t = (m * 10) / v.a;
  return Number.isInteger(t) ? t : null;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q18",
  version: 1,
  title: "Constant multiplier of a recurrence from two terms two steps apart",
  // Four growth factors (1.4, 1.5, 1.6, 1.8) are drawn equally: each answer is about a quarter of variants.
  maxAnswerShare: 0.3,
  draw(r) {
    const k = r.pick([14, 15, 16, 18]);
    const pairs = PAIRS.filter(([a, b]) => b * 100 === a * k * k);
    const [a, b] = r.pick(pairs);
    return { start: r.int(0, 11), a: a * 1000, b: b * 1000 };
  },
  problems(v) {
    const out: string[] = [];
    if (!Number.isInteger(v.start) || v.start < 0 || v.start > 11) out.push("The first month is not a month.");
    if (!ALLOWED.some(([a, b]) => a * 1000 === v.a && b * 1000 === v.b)) out.push("The two amounts are not an allowed pair of whole thousands.");
    if (v.a < 10000 || v.b > 99000) out.push("An amount is not a five-digit number of pounds.");
    const t = kTenthsByRatio(v);
    if (t === null || t <= 10 || t >= 20) out.push("k is not a one-decimal-place growth factor between 1 and 2.");
    const m = isqrt(v.a * v.b);
    if (m === null || m % 1000 !== 0) out.push("The middle month's amount is not a whole number of thousands.");
    return out;
  },
  answers: (v) => ({ "18": tenths(kTenthsByRatio(v) ?? NaN) }),
  checks: (v) => ({ "18": tenths(kTenthsByMiddle(v) ?? NaN) }),
  key: (v) => `${v.start}|${v.a}|${v.b}`,
  features(v) {
    const r = div(frac(v.b), frac(v.a));
    const t = kTenthsByRatio(v);
    return {
      monthsApart: 2,
      amounts: v.a >= 10000 && v.b <= 99000 && v.a % 1000 === 0 && v.b % 1000 === 0 ? "five-digit whole thousands" : "other",
      ratio: isqrt(r.n) !== null && isqrt(r.d) !== null ? "square over square" : "not square",
      kSquared: (v.b * 100) % v.a === 0 && (v.b * 10) % v.a !== 0 ? "two decimal places" : "other",
      k: t !== null && t > 10 && t < 20 && t % 10 !== 0 ? "one decimal place, between 1 and 2" : "other",
      middle: isqrt(v.a * v.b) !== null && (isqrt(v.a * v.b) ?? 1) % 1000 === 0 ? "whole thousands" : "other",
    };
  },
  slots(v) {
    const t = kTenthsByRatio(v) ?? 0;
    const m = isqrt(v.a * v.b) ?? 0;
    return {
      first: MONTHS[v.start],
      middle: MONTHS[(v.start + 1) % 12],
      third: MONTHS[(v.start + 2) % 12],
      A: money(v.a),
      B: money(v.b),
      M: money(m),
      k: tenths(t),
      k2: hundredths(t * t),
      kfrac: answerText(frac(t, 10)),
    };
  },
};
export default maker;
