/**
 * June 2026 2H Q7: a length is given correct to the nearest 5 cm. A pupil writes its error interval by adding and
 * subtracting the whole 5 cm (n − 5 ≤ x < n + 5). Explain what is wrong with the method (it should use half the
 * rounding unit, 2.5 cm, so n − 2.5 ≤ x < n + 2.5).
 *
 * Difficulty kept: always the nearest 5 cm, so the right half-unit is the decimal 2.5 and the wrong interval is 10 wide
 * instead of 5; the same single mistake (the whole unit used in place of half of it), shown in two lines of working;
 * the measured value is a whole multiple of 5 from 20 to 150 cm (a believable plant height), so the bounds stay
 * positive and end in .5. Only the height and the pupil's name change.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { div, frac, sub, add, type Fraction } from "../../../engine/fraction";

type V = { name: string; n: number };

const NB = "\u00a0";
const MINUS = "−";
/** The accuracy: to the nearest 5 cm (fixed, as on the exam). */
const UNIT = 5;
/** The card says "her working", so the names are girls' names. */
const NAMES = ["Maggie", "Aisha", "Holly", "Zara", "Freya", "Priya", "Chloe", "Nadia", "Ellie", "Sofia"];
const HEIGHTS: number[] = [];
for (let n = 20; n <= 150; n += UNIT) HEIGHTS.push(n);

const num = (x: number) => String(x);

/** The model reason over two answer lines, from the half-unit and the bounds it gives. */
const reasonLines = (v: V, half: string, lo: string, hi: string) => [
  `${v.name} added and subtracted ${UNIT}${NB}cm, but should have used half of ${UNIT}${NB}cm, which is ${half}${NB}cm:`,
  `${v.n} ${MINUS} ${half} ≤ height < ${v.n} + ${half}, so ${lo} ≤ height < ${hi}`,
];
const reason = (v: V, half: string, lo: string, hi: string) => reasonLines(v, half, lo, hi).join(" ");

const halfOf = () => UNIT / 2;

/** A positive fraction in halves as a decimal, from its numerator and denominator only (7/2 → "3.5"). */
function halvesText(f: Fraction): string {
  if (f.d === 1) return String(f.n);
  if (f.d === 2 && f.n > 0) return `${(f.n - 1) / 2}.5`;
  return `${f.n}/${f.d}`;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q7",
  version: 1,
  title: "Explain the mistake in an error interval to the nearest 5 cm",
  draw: (r) => ({ name: r.pick(NAMES), n: r.pick(HEIGHTS) }),
  problems(v) {
    const out: string[] = [];
    if (!NAMES.includes(v.name)) out.push("The name is not one of the list.");
    if (!Number.isInteger(v.n) || v.n % UNIT !== 0) out.push("The height is a whole multiple of 5 cm (it is rounded to the nearest 5 cm).");
    if (v.n < 20 || v.n > 150) out.push("The height is from 20 to 150 cm (a believable plant).");
    return out;
  },
  // First way: half the rounding unit added to and taken from the height.
  answers(v) {
    const h = halfOf();
    return { "7": reason(v, num(h), num(v.n - h), num(v.n + h)) };
  },
  // Second way, exact fractions: the bounds are the midpoints between the height and its neighbouring values to the
  // nearest 5 (n − 5 and n + 5); the half-unit is then the height less the lower bound.
  checks(v) {
    const n = frac(v.n), u = frac(UNIT), two = frac(2);
    const lo = div(add(sub(n, u), n), two), hi = div(add(n, add(n, u)), two);
    const half = sub(n, lo);
    return { "7": reason(v, halvesText(half), halvesText(lo), halvesText(hi)) };
  },
  key: (v) => String(v.n),
  features: (v): Features => ({
    unit: UNIT,
    half: Number.isInteger(halfOf()) ? "whole" : "decimal",
    bounds: (v.n - halfOf()) > 0 && !Number.isInteger(v.n - halfOf()) ? "positive, end in .5" : "other",
    mistake: "whole unit in place of half",
  }),
  slots(v) {
    const h = halfOf();
    const [a1, a2] = reasonLines(v, num(h), num(v.n - h), num(v.n + h));
    return {
      name: v.name,
      n: v.n,
      unit: UNIT,
      wrongLo: v.n - UNIT,
      wrongHi: v.n + UNIT,
      half: num(h),
      lo: num(v.n - h),
      hi: num(v.n + h),
      // The wrong interval is also the right one for the height to the nearest 10, but only when the height is a
      // multiple of 10: the scheme names that reason only then.
      tenReason: v.n % 10 === 0 ? `the interval found is the one for ${v.n} to the nearest 10, not the nearest 5; ` : "",
      lowerMid: `${v.n - UNIT} and ${v.n}`,
      upperMid: `${v.n} and ${v.n + UNIT}`,
      a1,
      a2,
    };
  },
};
export default maker;
