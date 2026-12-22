/**
 * June 2024 3H Q17: a bouncing ball's height after each bounce follows h(n+1) = r × h(n). Given the height after one
 * bounce, find the height three bounces later (three applications of the multiplier, or r³ × the start height).
 *
 * Difficulty kept: exactly three steps; r a two-decimal-place multiplier ending in 5 (0.45 to 0.85, a believable
 * bounce); the start a whole number of metres (8, 16 or 24) chosen so the answer is an exact terminating decimal with
 * exactly three decimal places and one digit before the point (1 to 10 m), as the exam's is. The given bounce is the
 * 1st, 2nd or 3rd (the target is always three bounces later), so the step count never changes. The exam's own
 * start height and multiplier pair is never drawn for a variant.
 */
import type { ExamMaker } from "../../maker";
import { frac, mul, type Fraction } from "../../../engine/fraction";

type V = { h1: number; k: number; start: number };

const STARTS = [8, 16, 24];
const KS = [45, 55, 65, 75, 85];
const BOUNCES = [1, 2, 3];
const PART = "17";

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** An integer count of millionths as a decimal, trailing zeros dropped. */
const millionths = (m: number) => {
  const whole = Math.floor(m / 1e6);
  const rest = String(m % 1e6).padStart(6, "0").replace(/0+$/, "");
  return rest ? `${whole}.${rest}` : String(whole);
};
/** The answer in millionths: h1 × k³ (k³ is in millionths, as r = k/100). */
const answerMillionths = (v: V) => v.h1 * v.k ** 3;
/** Round a count of thousandths to `places` (2 or 1) decimal places, half up, as text with trailing zeros kept. */
const roundThousandths = (t: number, places: number) => {
  const unit = 10 ** (3 - places);
  const r = Math.floor((t + unit / 2) / unit);
  const s = String(r).padStart(places + 1, "0");
  return `${s.slice(0, -places)}.${s.slice(-places)}`;
};

/** Second way: apply the multiplier three times as exact fractions, then write the fraction as a decimal. */
function byIteration(v: V): string {
  const r = frac(v.k, 100);
  let h: Fraction = frac(v.h1);
  for (let i = 0; i < 3; i++) h = mul(h, r);
  return fractionDecimal(h);
}
/** A fraction whose denominator divides a power of ten, written as a decimal by long division. */
function fractionDecimal(f: Fraction): string {
  let out = `${Math.floor(f.n / f.d)}`;
  let rem = f.n % f.d;
  if (rem === 0) return out;
  out += ".";
  for (let i = 0; i < 12 && rem !== 0; i++) {
    rem *= 10;
    out += String(Math.floor(rem / f.d));
    rem %= f.d;
  }
  return out;
}

const decimals = (s: string) => (s.includes(".") ? s.split(".")[1].length : 0);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q17",
  version: 1,
  title: "Height after three bounces from an iterative formula",
  draw: (r) => {
    const v = { h1: r.pick(STARTS), k: r.pick(KS), start: r.pick(BOUNCES) };
    if (v.h1 === 8 && v.k === 55) return null;
    return maker.problems(v).length ? null : v;
  },
  problems: (v) => {
    const out: string[] = [];
    if (!STARTS.includes(v.h1)) out.push("The start height is not 8, 16 or 24 metres.");
    if (!KS.includes(v.k)) out.push("The multiplier is not 0.45, 0.55, 0.65, 0.75 or 0.85.");
    if (!BOUNCES.includes(v.start)) out.push("The given bounce is not the 1st, 2nd or 3rd.");
    const m = answerMillionths(v);
    if (m % 1000 !== 0 || m % 10000 === 0) out.push("The answer does not have exactly three decimal places.");
    if (m < 1e6 || m >= 1e7) out.push("The answer is not between 1 and 10 metres.");
    return out;
  },
  answers: (v) => ({ [PART]: millionths(answerMillionths(v)) }),
  checks: (v) => ({ [PART]: byIteration(v) }),
  key: (v) => `${v.h1}|${v.k}|${v.start}`,
  features: (v) => {
    const a = millionths(answerMillionths(v));
    return {
      steps: 3,
      multiplier: v.k % 10 === 5 && v.k > 0 && v.k < 100 ? "two d.p. ending in 5" : "other",
      start: Number.isInteger(v.h1) ? "whole metres" : "other",
      answerDecimals: decimals(a),
      answerSize: Number(a) >= 1 && Number(a) < 10 ? "1 to 10" : "other",
    };
  },
  slots: (v) => {
    const r = `0.${v.k}`;
    const h2 = millionths(v.h1 * v.k * 1e4);
    const h3 = millionths(v.h1 * v.k * v.k * 100);
    const t = answerMillionths(v) / 1000;
    return {
      h1: v.h1,
      r,
      first: ordinal(v.start),
      target: ordinal(v.start + 3),
      b2: ordinal(v.start + 1),
      b3: ordinal(v.start + 2),
      b5: ordinal(v.start + 4),
      h2,
      h3,
      ans: millionths(answerMillionths(v)),
      ans3sf: roundThousandths(t, 2),
      ans2sf: roundThousandths(t, 1),
    };
  },
};
export default maker;
