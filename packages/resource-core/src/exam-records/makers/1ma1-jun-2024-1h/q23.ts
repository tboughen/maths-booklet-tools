/**
 * June 2024 1H Q23: a circle centred on the origin passes through a given point P with whole-number coordinates (in
 * the first quadrant on the exam). A line through P meets the circle again at Q; only Q's x coordinate is given (on
 * the other side of the y-axis), and the sign of the line's gradient is given. Find the line's y-intercept k.
 *
 * Difficulty kept: r² = a² + b² is not a square (no radius to see); Q's y comes from a whole-number square root (a
 * square up to 22², so 484 at most) and the stated gradient sign forces the NEGATIVE root in every variant (the obvious
 * positive root gives a gradient of the other sign, so the choice really matters, as on the exam); the gradient is a
 * whole number of size 2 or more and k is a negative whole number, so everything is exact without a calculator; Q is
 * never P turned through 90° (which would make the gradient ±1).
 * Half the variants mirror the picture in the y-axis (P in the second quadrant, Q's x positive, "negative gradient"):
 * Q is still below the x-axis, so the negative root is still the one to choose and k is unchanged.
 * The exam's own P, Q pair is left out of the pool (also mirrored).
 */
import type { ExamMaker } from "../../maker";
import { add, answerText, div, frac, isWhole, mul, sub, type Fraction } from "../../../engine/fraction";

/** P = (px, py), Q = (qx, qy): P above the x-axis, Q below it and on the other side of the y-axis. */
type V = { px: number; py: number; qx: number; qy: number };

const MAX = 22;
const sign = (n: number) => Math.sign(n);
/** The exam's own P and Q, kept out of the variants (also mirrored in the y-axis). */
const EXAM = { px: 5, py: 10, qx: -2, qy: -11 };

function rules(v: V): string[] {
  const out: string[] = [];
  const { px, py, qx, qy } = v;
  if (![px, py, qx, qy].every(Number.isInteger)) return ["The coordinates are not whole numbers."];
  if (!(px !== 0 && py > 0 && sign(qx) === -sign(px) && qy < 0)) {
    out.push("P is not above the x-axis with Q below it on the other side of the y-axis.");
  }
  if (![px, py, qx, qy].every((n) => Math.abs(n) <= MAX)) out.push(`A coordinate is more than ${MAX} from 0.`);
  const r2 = px * px + py * py;
  if (qx * qx + qy * qy !== r2) out.push("Q is not on the circle through P.");
  if (Number.isInteger(Math.sqrt(r2))) out.push("r² is a square number, so the radius is whole.");
  if (px === qx) return [...out, "P and Q are on the same vertical line."];
  const m = frac(py - qy, px - qx);
  // The gradient's sign is the side P is on (positive with P on the right, as on the exam).
  if (!isWhole(m) || m.n * sign(px) < 2) out.push("The gradient of PQ is not a whole number of size at least 2 with the sign of P's x.");
  if (!(frac(py + qy, px - qx).n * sign(px) < 0)) out.push("The other point on the circle with Q's x coordinate does not give a gradient of the other sign.");
  const k = sub(frac(py), mul(m, frac(px)));
  if (!isWhole(k) || k.n >= 0) out.push("k is not a negative whole number.");
  return out;
}

/** k from the gradient, then y = mx + k at P. */
function kByGradient(v: V): Fraction {
  const m = div(frac(v.py - v.qy), frac(v.px - v.qx));
  return sub(frac(v.py), mul(m, frac(v.px)));
}

/** Every allowed P and Q with P in the first quadrant (30 with coordinates up to 22, the exam's pair left out), grouped by k. */
const BY_K = new Map<number, V[]>();
for (let px = 1; px <= MAX; px++)
  for (let py = 1; py <= MAX; py++)
    for (let qx = -MAX; qx <= -1; qx++)
      for (let qy = -MAX; qy <= -1; qy++) {
        const v = { px, py, qx, qy };
        if (px * px + py * py !== qx * qx + qy * qy || rules(v).length) continue;
        if (px === EXAM.px && py === EXAM.py && qx === EXAM.qx && qy === EXAM.qy) continue;
        const k = kByGradient(v).n;
        BY_K.set(k, [...(BY_K.get(k) ?? []), v]);
      }
/**
 * The k groups (−5, −10, −13, −15, −17, −20) drawn almost evenly so no answer passes a fifth of the variants: a group of
 * several pairs counts 11, a group of one pair 10 (each single pair is about 1 in 6, which the answer spread forces).
 */
const GROUP_DRAW = [...BY_K.values()].flatMap((g) => Array<V[]>(g.length > 1 ? 11 : 10).fill(g));

const neg = (n: number) => (n < 0 ? `−${-n}` : String(n));
/** A number as it is written after an operation sign: −3 in brackets. */
const bracket = (n: number) => (n < 0 ? `(${neg(n)})` : String(n));
const sq = (n: number) => `${bracket(n)}²`;
const minus = (a: number, b: number) => `${neg(a)} − ${bracket(b)}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q23",
  version: 2,
  title: "y-intercept of a chord of a circle centred on the origin",
  // A k first (k = −5 is structurally the largest group), then a pair; half the time mirrored in the y-axis, which
  // keeps Q below the x-axis (so the negative root) and k, and turns the gradient negative.
  draw: (r) => {
    const v = r.pick(r.pick(GROUP_DRAW));
    return r.chance(0.5) ? { ...v } : { px: -v.px, py: v.py, qx: -v.qx, qy: v.qy };
  },
  problems: rules,
  answers: (v) => ({ "23": answerText(kByGradient(v)) }),
  // Second way: the circle again gives Q's y (the negative root of r² − qx²), then k is where PQ crosses x = 0,
  // found by sharing the rise from Q to P in the ratio of the horizontal distances: k = qy + (−qx)/(px − qx) × (py − qy).
  checks: (v) => {
    const r2 = v.px * v.px + v.py * v.py;
    const root = Math.round(Math.sqrt(r2 - v.qx * v.qx));
    // Of the two points with Q's x coordinate, the one whose gradient has the stated sign (the sign of P's x).
    const y = [root, -root].find((t) => ((v.py - t) / (v.px - v.qx)) * sign(v.px) > 0) ?? Number.NaN;
    const k = add(frac(y), mul(frac(-v.qx, v.px - v.qx), frac(v.py - y)));
    return { "23": answerText(k) };
  },
  key: (v) => `${v.px},${v.py}|${v.qx},${v.qy}`,
  features: (v) => {
    const m = div(frac(v.py - v.qy), frac(v.px - v.qx));
    const k = kByGradient(v);
    const r2 = v.px * v.px + v.py * v.py;
    return {
      position: v.py > 0 && v.qy < 0 && sign(v.qx) === -sign(v.px) ? "P above the x-axis, Q below it across the y-axis" : "other",
      rSquared: Number.isInteger(Math.sqrt(r2)) ? "square" : "not a square",
      root: v.qy < 0 && -v.qy <= MAX && v.qy * v.qy === r2 - v.qx * v.qx ? `negative whole square root up to ${MAX}` : "other",
      choice: ((v.py + v.qy) / (v.px - v.qx)) * sign(v.px) < 0 ? "the positive root gives the other gradient sign" : "no choice",
      gradient: isWhole(m) && Math.abs(m.n) >= 2 ? "whole number, size at least 2" : "other",
      k: isWhole(k) && k.n < 0 ? "negative whole number" : "other",
    };
  },
  slots: (v) => {
    const r2 = v.px * v.px + v.py * v.py;
    const m = div(frac(v.py - v.qy), frac(v.px - v.qx));
    const mpx = mul(m, frac(v.px));
    return {
      px: neg(v.px),
      py: neg(v.py),
      qx: neg(v.qx),
      qy: neg(v.qy),
      qyUp: Math.abs(v.qy),
      r2,
      pSquares: `${sq(v.px)} + ${sq(v.py)}`,
      qxSquare: sq(v.qx),
      inside: r2 - v.qx * v.qx,
      root: v.qy < 0 ? "negative" : "positive",
      gradientSign: v.px > 0 ? "positive" : "negative",
      GradientSign: v.px > 0 ? "Positive" : "Negative",
      gradient: `(${minus(v.py, v.qy)}) ÷ (${minus(v.px, v.qx)})`,
      riseRun: `${neg(v.py - v.qy)} ÷ ${bracket(v.px - v.qx)}`,
      m: answerText(m),
      mTimesPx: `${answerText(m)} × ${bracket(v.px)}`,
      kSum: `${minus(v.py, mpx.n)}`,
      kFromQ: `${neg(v.qy)} − ${bracket(m.n)} × ${bracket(v.qx)}`,
      k: answerText(kByGradient(v)),
    };
  },
};
export default maker;
