/**
 * June 2026 2H Q11: x is a whole number with lo ≤ a x + b < hi; list every value x can take.
 *
 * Difficulty kept: the same form and signs (≤ on the left, < on the right, a x + b with a whole a from 4 to 6 and b
 * positive, lo and hi positive whole numbers, lo < b so the lower end is negative); two steps (subtract b, divide by
 * a); the lower end a negative non-whole terminating decimal at the included (≤) end, so the pupil rounds up to the
 * next whole number; the upper end an exact whole number at the strict (<) end, so it is left out (the scheme's
 * common slip); 4 to 6 whole values in the answer, running from negative through 0 to positive. Variants never give the
 * exam's own list of values.
 */
import type { ExamMaker } from "../../maker";
import { div, frac, sub, type Fraction } from "../../../engine/fraction";

type V = { a: number; b: number; lo: number; hi: number };

const MINUS = "−";
const signed = (n: number) => (n < 0 ? `${MINUS}${Math.abs(n)}` : String(n));
/** A terminating decimal from a fraction, e.g. −1.5, −2.25 (null if it needs more than 2 places). */
function decimal(f: Fraction): string | null {
  const x = (f.n * 100) / f.d;
  if (!Number.isInteger(x)) return null;
  const s = Math.abs(x) / 100;
  return `${x < 0 ? MINUS : ""}${String(s)}`;
}
const ends = (v: V) => ({ left: div(sub(frac(v.lo), frac(v.b)), frac(v.a)), right: div(sub(frac(v.hi), frac(v.b)), frac(v.a)) });
const list = (xs: number[]) => xs.map(signed).join(", ");

/** First way: rearrange to (lo − b)/a ≤ x < (hi − b)/a, then the whole numbers from the ceiling of the left end. */
function byRearranging(v: V): number[] {
  const { left, right } = ends(v);
  const out: number[] = [];
  for (let x = Math.ceil(left.n / left.d); x * right.d < right.n; x++) out.push(x);
  return out;
}
/** Second way: put every whole number from −60 to 60 into the inequality as printed. */
function byTrying(v: V): number[] {
  const out: number[] = [];
  for (let x = -60; x <= 60; x++) {
    const y = v.a * x + v.b;
    if (v.lo <= y && y < v.hi) out.push(x);
  }
  return out;
}

/** Answer lists a variant may give: [smallest value, how many]. Negative, 0 and positive; not the exam's [−1, 5]. */
const LISTS: [number, number][] = [[-1, 4], [-2, 4], [-2, 5], [-3, 5], [-1, 6], [-2, 6], [-3, 6]];

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q11",
  version: 1,
  title: "Integer solutions of a double inequality",
  draw(rand) {
    for (let i = 0; i < 400; i++) {
      // The answer list first (smallest value s, k values), evenly; never the exam's own −1 to 3.
      const [s, k] = rand.pick(LISTS);
      const a = rand.int(4, 6), r = rand.int(1, a - 1);
      // lo = b + a s − r must be at least 1.
      const bMin = Math.max(2, 1 + r - a * s);
      if (bMin > 16) continue;
      const b = rand.int(bMin, 16);
      const lo = b + a * s - r;
      const v: V = { a, b, lo, hi: a * (s + k) + b };
      if (!maker.problems(v).length) return v;
    }
    return null;
  },
  problems(v) {
    const out: string[] = [];
    if (![v.a, v.b, v.lo, v.hi].every(Number.isInteger)) out.push("Whole numbers throughout.");
    if (v.a < 4 || v.a > 6) out.push("The coefficient a is 4 to 6.");
    if (v.b < 2 || v.b > 16) out.push("The number term b is 2 to 16.");
    if (v.lo < 1 || v.lo >= v.b) out.push("lo is a positive whole number less than b (a negative lower end).");
    if (v.hi > 40 || v.hi <= v.lo) out.push("hi is a whole number above lo, at most 40.");
    if (out.length) return out;
    const { left, right } = ends(v);
    if (left.d === 1) out.push("The lower end is not a whole number.");
    if (decimal(left) === null) out.push("The lower end is a decimal with at most 2 places.");
    if (right.d !== 1) out.push("The upper end is a whole number (left out by the strict sign).");
    const xs = byRearranging(v);
    if (xs.length < 4 || xs.length > 6) out.push("4 to 6 whole values.");
    if (!(xs[0] < 0 && xs.includes(0) && xs[xs.length - 1] > 0)) out.push("The values run from negative through 0 to positive.");
    return out;
  },
  answers: (v) => ({ "11": list(byRearranging(v)) }),
  checks: (v) => ({ "11": list(byTrying(v)) }),
  key: (v) => `${v.a}|${v.b}|${v.lo}|${v.hi}`,
  features(v) {
    const { left, right } = ends(v);
    const xs = byRearranging(v);
    return {
      form: "lo ≤ ax + b < hi, a 4 to 6, b and lo and hi positive",
      lowerEnd: left.n < 0 && left.d !== 1 && decimal(left) !== null ? "negative, not whole, terminating, included" : "other",
      upperEnd: right.d === 1 ? "whole, excluded" : "not whole",
      count: xs.length >= 4 && xs.length <= 6 ? "4 to 6 values" : `${xs.length} values`,
      signs: xs[0] < 0 && xs.includes(0) && xs[xs.length - 1] > 0 ? "negative, zero and positive" : "other",
    };
  },
  slots(v) {
    const { left, right } = ends(v);
    const xs = byRearranging(v);
    const L = decimal(left) ?? "?";
    const R = signed(right.n / right.d);
    return {
      a: v.a, b: v.b, lo: v.lo, hi: v.hi,
      loLess: signed(v.lo - v.b), hiLess: signed(v.hi - v.b),
      left: L, right: R,
      count: xs.length, countLess: xs.length - 1, countLess2: xs.length - 2,
      withTop: list([...xs, right.n / right.d]),
      withLeft: `${L}, ${list(xs)}`,
      answer: list(xs),
    };
  },
};
export default maker;
