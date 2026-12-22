/**
 * June 2026 1H Q7 (non-calculator): a solid cuboid is drawn with its width and length labelled and its height not
 * given; its total surface area is given. Pupils take off the top and bottom faces (2 × width × length), divide what
 * is left by the perimeter of the four side faces (2(width + length)) to find the height, then work out the volume.
 * Difficulty kept: whole-number width (3 to 8 cm) and length (9 to 15 cm, never 10), a whole-number height strictly
 * between them (so the front face is taller than it is wide, as drawn, and at most 9 cm); the divisor 2(width + length)
 * is a two-digit number that is not a multiple of 10 (exam 34), so the division is a genuine non-calculator step; the
 * surface area and the volume are three-digit whole numbers (exam 324 and 360).
 */
import type { ExamMaker } from "../../maker";
import { add, div, frac, isWhole, mul, sub, answerText } from "../../../engine/fraction";

/** Width w cm (front edge), length l cm (receding edge), height h cm (not printed). */
type V = { w: number; l: number; h: number };

const WIDTHS = [3, 4, 5, 6, 7, 8];
const LENGTHS = [9, 11, 12, 13, 14, 15];

const surface = (v: V) => 2 * (v.w * v.l + v.w * v.h + v.l * v.h);
const volume = (v: V) => v.w * v.l * v.h;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q7",
  version: 1,
  title: "Cuboid volume from its total surface area (missing height)",
  draw: (r) => {
    const w = r.pick(WIDTHS), l = r.pick(LENGTHS);
    const h = r.int(w + 1, Math.min(9, l - 1));
    const v = { w, l, h };
    // Never the exam's values, nor its published answer (360).
    if ((w === 5 && l === 12 && h === 6) || volume(v) === 360) return null;
    return maker.problems(v).length === 0 ? v : null;
  },
  problems: (v) => {
    const out: string[] = [];
    if (!WIDTHS.includes(v.w)) out.push("The width is not a whole number from 3 to 8 cm.");
    if (!LENGTHS.includes(v.l)) out.push("The length is not a whole number from 9 to 15 cm (not 10).");
    if (!Number.isInteger(v.h) || v.h <= v.w || v.h >= v.l || v.h > 9) out.push("The height is not a whole number between the width and the length (at most 9 cm).");
    const d = 2 * (v.w + v.l);
    if (d < 10 || d > 99 || d % 10 === 0) out.push("The divisor 2(width + length) is not a two-digit number off the tens.");
    const S = surface(v), Vol = volume(v);
    if (S < 100 || S > 999) out.push("The surface area is not a three-digit whole number.");
    if (Vol < 100 || Vol > 999) out.push("The volume is not a three-digit whole number.");
    return out;
  },
  answers: (v) => ({ "7": String(volume(v)) }),
  // Second way: start from the printed S, w and l only. Solve 2wl + 2h(w + l) = S exactly as a fraction, then
  // multiply the three edges as fractions.
  checks: (v) => {
    const S = frac(surface(v));
    const sides = sub(S, frac(2 * v.w * v.l));
    const h = div(sides, mul(frac(2), add(frac(v.w), frac(v.l))));
    const vol = mul(mul(frac(v.w), frac(v.l)), h);
    return { "7": isWhole(h) ? answerText(vol) : "height not whole" };
  },
  key: (v) => `${v.w}|${v.l}|${v.h}`,
  features: (v) => {
    const d = 2 * (v.w + v.l), S = surface(v), Vol = volume(v);
    return {
      edges: Number.isInteger(v.w) && Number.isInteger(v.l) && Number.isInteger(v.h) ? "whole" : "other",
      shape: v.w < v.h && v.h < v.l ? "width < height < length" : "other",
      divisor: d >= 10 && d <= 99 && d % 10 !== 0 ? "two-digit, not a multiple of 10" : "other",
      surface: S >= 100 && S <= 999 ? "three-digit" : "other",
      volume: Vol >= 100 && Vol <= 999 ? "three-digit" : "other",
    };
  },
  slots: (v) => {
    const S = surface(v), top = v.w * v.l, rest = S - 2 * top, d = 2 * (v.w + v.l);
    return {
      w: v.w, l: v.l, h: v.h, S, V: volume(v),
      top, twoTop: 2 * top, rest, d, sum: v.w + v.l,
      wh: v.w * v.h, lh: v.l * v.h,
    };
  },
};
export default maker;
