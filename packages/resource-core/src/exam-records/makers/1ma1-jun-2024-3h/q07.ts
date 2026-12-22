/**
 * June 2024 3H Q7: an empty cylindrical pool (radius and depth in cm, drawn) is filled at a steady rate in cm³ per
 * second; find the time to fill it in minutes, to the nearest minute, showing working.
 * Steps: volume πr²h, divide by the rate (seconds), divide by 60 (minutes), round.
 * Difficulty kept: the radius a whole number of tens of cm (60 to 150), the depth a multiple of 5 cm (20 to 50) and
 * shallow (at most 0.4 of the radius, a paddling pool), the rate a multiple of 50 cm³/s (100 to 500); the time is a
 * two-digit number of minutes (30 to 99) that is not close to a whole number or to a half (fractional part 0.05 to 0.4
 * or 0.6 to 0.95), so rounding to the nearest minute is never borderline and the answer is never exact.
 */
import type { ExamMaker } from "../../maker";

/** r: radius (cm); h: depth (cm); q: rate (cm³ per second). */
type V = { r: number; h: number; q: number };

const RADII = [60, 70, 80, 90, 100, 110, 120, 130, 140, 150];
const DEPTHS = [20, 25, 30, 35, 40, 45, 50];
const RATES = [100, 150, 200, 250, 300, 350, 400, 450, 500];
const NB = "\u00a0";

/** First way: volume in cm³, then seconds, then minutes. */
const minutesBySeconds = (v: V) => (Math.PI * v.r * v.r * v.h) / v.q / 60;
/** Second way: volume in litres, rate in litres per minute. */
const minutesByLitres = (v: V) => ((Math.PI * v.r * v.r * v.h) / 1000) / ((v.q * 60) / 1000);

/** Whole numbers of five or more digits grouped in threes with no-break spaces, as the papers print them. */
const group = (n: number) => (n < 10000 ? String(n) : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB));
/** A value cut (not rounded) to dp decimal places and shown with "...", as working is written. */
function cut(x: number, dp: number): string {
  const f = 10 ** dp;
  const t = Math.floor(x * f + 1e-9) / f;
  const [w, d] = t.toFixed(dp).split(".");
  return `${group(Number(w))}.${d}...`;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q7",
  version: 1,
  title: "Time to fill a cylindrical pool at a given rate",
  draw: (rd) => ({ r: rd.pick(RADII), h: rd.pick(DEPTHS), q: rd.pick(RATES) }),
  problems: (v) => {
    const out: string[] = [];
    if (!RADII.includes(v.r)) out.push("The radius is not a whole number of tens of cm from 60 to 150.");
    if (!DEPTHS.includes(v.h)) out.push("The depth is not a multiple of 5 cm from 20 to 50.");
    if (!RATES.includes(v.q)) out.push("The rate is not a multiple of 50 cm³/s from 100 to 500.");
    if (v.h * 2.5 > v.r) out.push("The pool is too deep for its radius (depth more than 0.4 of the radius).");
    const m = minutesBySeconds(v);
    if (m < 30 || m >= 100) out.push("The time is not a two-digit number of minutes from 30 to 99.");
    const f = m - Math.floor(m);
    if (f < 0.05 || f > 0.95) out.push("The time is too close to a whole number of minutes.");
    if (Math.abs(f - 0.5) < 0.1) out.push("The time is too close to a half minute: rounding would be borderline.");
    return out;
  },
  answers: (v) => ({ "7": String(Math.round(minutesBySeconds(v))) }),
  checks: (v) => ({ "7": String(Math.round(minutesByLitres(v))) }),
  key: (v) => `${v.r}|${v.h}|${v.q}`,
  features: (v) => ({
    steps: "volume, ÷ rate, ÷ 60, round",
    minutesDigits: String(Math.round(minutesBySeconds(v))).length,
    radius: v.r % 10 === 0 ? "tens of cm" : "other",
    rate: v.q % 50 === 0 ? "multiple of 50 cm³/s" : "other",
  }),
  slots: (v) => {
    const m = minutesBySeconds(v);
    const vol = Math.PI * v.r * v.r * v.h;
    const secs = vol / v.q;
    const ans = Math.round(m);
    return {
      r: v.r,
      h: v.h,
      q: v.q,
      ans: String(ans),
      lo: String(Math.floor(m)),
      hi: String(Math.ceil(m)),
      volPi: `${group(v.r * v.r * v.h)}π`,
      vol: cut(vol, 3),
      volR: group(Math.round(vol)),
      secs: cut(secs, 3),
      secsR: group(Math.round(secs)),
      perMin: group(v.q * 60),
      mins: cut(m, 3),
    };
  },
};
export default maker;
