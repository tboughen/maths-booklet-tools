/**
 * June 2024 2H Q14: a velocity-time curve for a vehicle slowing down over 10 seconds (a smooth falling curve on 2 mm
 * graph paper, 1 cm to 1 s across, 1 cm to 2.5 m/s up). (a) Estimate the acceleration at a given time by drawing a
 * tangent and finding its gradient. (b) Estimate the distance in the first 6 seconds with 3 equal strips (trapezia).
 * The curve is v = ¼(10 − t)² + m, so it falls from 25 + m to m (the exam's: m = 0, it stops at t = 10).
 * Difficulty kept: the exam's grid, axes and curve shape (only lifted by a whole m from 0 to 4, so the top stays on
 * the exam's 30 m/s axis); the strip readings at t = 0, 2, 4, 6 are whole numbers on bold-ish grid lines, the area
 * is a whole number of metres; the tangent is asked at an odd whole time (3, 5 or 7, between the strip readings), so
 * the true gradient is a negative half (−3.5, −2.5 or −1.5): one decimal place, as the exam's −2.5.
 * Marking range in (a): the exam accepts −2.8 to −2.0 for a true −2.5 at t = 5. On this grid (1 cm = 1 s across,
 * 1 cm = 2.5 m/s up) that is a tangent up to about 3.2° steeper or 6.3° flatter than the true one. Each variant's
 * range keeps those same angle tolerances at its own t (so t = 3 and t = 7 are marked as fairly as the exam's t = 5),
 * rounded to the nearest 0.05: t = 3 gives −3.95 to −2.8, t = 7 gives −1.7 to −1.15.
 * Few number sets keep all this (14 besides the exam's own), so minVariants is lowered; the vehicle also varies.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { add, frac, mul, sub, type Fraction } from "../../../engine/fraction";

/** vehicle: the context noun; m: the curve's lift (its value at t = 10); t0: when the acceleration is asked. */
type V = { vehicle: string; m: number; t0: number };

const VEHICLES = ["car", "van", "taxi", "motorbike"];
const LIFTS = [0, 1, 2, 3, 4];
const TIMES = [3, 5, 7];
const NB = "\u00a0";
const MINUS = "\u2212";

/** The velocity at t: ¼(10 − t)² + m, exactly. */
const vel = (v: V, t: Fraction | number): Fraction => {
  const tt = typeof t === "number" ? frac(t) : t;
  const d = sub(frac(10), tt);
  return add(mul(frac(1, 4), mul(d, d)), frac(v.m));
};
/** A fraction as a short decimal (halves and quarters only here), with a true minus sign. */
function dec(f: Fraction): string {
  const x = f.n / f.d;
  const s = String(Math.round(Math.abs(x) * 10000) / 10000);
  return (x < 0 ? MINUS : "") + s;
}
/** First way: the derivative of ¼t² − 5t + 25 + m is t/2 − 5. */
const gradient = (v: V) => sub(frac(v.t0, 2), frac(5));
/** Second way: the chord from t0 − 1 to t0 + 1 (exact for a quadratic). */
const chordGradient = (v: V) => mul(sub(vel(v, v.t0 + 1), vel(v, v.t0 - 1)), frac(1, 2));
const READ = [0, 2, 4, 6];
/** First way: three trapezia, ½ × 2 × (left + right) each. */
const trapezia = (v: V) => [0, 1, 2].reduce((s, i) => add(s, mul(frac(1), add(vel(v, READ[i]), vel(v, READ[i + 1])))), frac(0));
/** Second way: the trapezium rule, ½h(first + last + 2 × middles). */
const rule = (v: V) => mul(frac(1), add(add(vel(v, 0), vel(v, 6)), mul(frac(2), add(vel(v, 2), vel(v, 4)))));

/** The exam's true gradient and accepted range, and the grid's m/s per cm up (1 cm across is 1 s). */
const EXAM_G = -2.5, EXAM_LO = -2.8, EXAM_HI = -2.0, Y_PER_CM = 2.5;
/** Angle of a (falling) line below the horizontal on the paper, in radians. */
const angleOf = (g: number) => Math.atan(-g / Y_PER_CM);
/** How much steeper and flatter than the true tangent the exam's range allows, as angles on the paper. */
const STEEPER = angleOf(EXAM_LO) - angleOf(EXAM_G);
const FLATTER = angleOf(EXAM_G) - angleOf(EXAM_HI);
/** Accepted gradient range at a variant's true gradient: the same angle tolerances, to the nearest 0.05. */
function acceptRange(g: number): [number, number] {
  const a = angleOf(g);
  const to = (ang: number) => -Math.round(Math.tan(ang) * Y_PER_CM * 20) / 20;
  return [to(a + STEEPER), to(a - FLATTER)];
}
/** A range end: at least one decimal place (−2.0 as the exam writes it), at most two. */
const num = (x: number) => { const a = Math.round(Math.abs(x) * 100) / 100; return (x < 0 ? MINUS : "") + (Number.isInteger(a * 10) ? a.toFixed(1) : String(a)); };

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q14",
  version: 2,
  title: "Tangent gradient and strip area under a velocity-time curve",
  minVariants: 12,
  draw: (r) => ({ vehicle: r.pick(VEHICLES), m: r.pick(LIFTS), t0: r.pick(TIMES) }),
  problems(v) {
    const out: string[] = [];
    if (!VEHICLES.includes(v.vehicle)) out.push("The vehicle is not one of the list.");
    if (!LIFTS.includes(v.m)) out.push("The curve ends at a whole number from 0 to 4 m/s, so it starts below the 30 m/s top of the axis.");
    if (!TIMES.includes(v.t0)) out.push("The tangent is asked at t = 3, 5 or 7 (an odd whole time, gradient a negative half).");
    if (READ.some((t) => vel(v, t).d !== 1)) out.push("Every strip reading is a whole number.");
    return out;
  },
  answers: (v) => ({ "14a": dec(gradient(v)), "14b": dec(trapezia(v)) }),
  checks: (v) => ({ "14a": dec(chordGradient(v)), "14b": dec(rule(v)) }),
  key: (v) => `${v.m}|${v.t0}`,
  features(v): Features {
    const g = gradient(v), area = trapezia(v);
    return {
      gradient: g.d === 2 && g.n < 0 && g.n >= -7 && g.n <= -3 ? "negative half, 1.5 to 3.5" : "other",
      tangentAt: v.t0 % 2 === 1 ? "odd time between readings" : "other",
      readings: READ.every((t) => vel(v, t).d === 1) ? "whole" : "other",
      area: area.d === 1 ? "whole" : "other",
      strips: 3,
    } as Features;
  },
  slots(v) {
    const g = gradient(v), [y0, y1, y2, y3] = READ.map((t) => vel(v, t).n);
    const area = trapezia(v).n;
    const [lo, hi] = acceptRange(g.n / g.d);
    const drop = -g.n * 2; // over a run of 4 seconds: 4 × |gradient|
    return {
      vehicle: v.vehicle,
      t0: v.t0,
      c: 25 + v.m,
      answerA: dec(g),
      lo: num(lo),
      hi: num(hi),
      loPos: num(-hi),
      hiPos: num(-lo),
      drop,
      y0, y1, y2, y3,
      s1: y0 + y1, s2: y1 + y2, s3: y2 + y3,
      t1: `½${NB}×${NB}2${NB}×${NB}(${y0}${NB}+${NB}${y1})`,
      t2: `½${NB}×${NB}2${NB}×${NB}(${y1}${NB}+${NB}${y2})`,
      t3: `½${NB}×${NB}2${NB}×${NB}(${y2}${NB}+${NB}${y3})`,
      ruleText: `½${NB}×${NB}2${NB}×${NB}(${y0}${NB}+${NB}${y3}${NB}+${NB}2(${y1}${NB}+${NB}${y2}))`,
      vMid: dec(vel(v, v.t0)),
      area,
      areaMid: area - 1,
    };
  },
};
export default maker;
