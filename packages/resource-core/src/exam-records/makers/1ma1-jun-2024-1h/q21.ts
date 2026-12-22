/**
 * June 2024 1H Q21: a cuboid's volume, total surface area and length are given, and its width is more than its height.
 * Pupils form wh = V ÷ L and 2(Lw + Lh + wh) = S, eliminate w to reach a quadratic in h, solve it and pick the smaller
 * root as the height.
 * Difficulty kept: the length is a multiple of 10 and divides the volume; the height is an odd number of halves
 * (answer x.5) and the width an even whole number bigger than it, so the quadratic always simplifies to
 * 2h² − Bh + C = 0 (leading coefficient 2, B odd) and factorises as (2h − a)(h − w); volume and surface area are
 * three-digit whole numbers, as in the exam; B stays 13 to 25 and C 12 to 66 (exam 17 and 30; 66 only so a 5.5 cm height can occur).
 */
import type { ExamMaker } from "../../maker";

/** Length L cm, width w cm (even whole number), height a/2 cm (a odd). */
type V = { L: number; w: number; a: number };

const LENGTHS = [10, 20, 30, 40, 50];
const WIDTHS = [4, 6, 8, 10, 12];
const HALVES = [1, 3, 5, 7, 9, 11];

const half = (n: number) => (n % 2 === 0 ? String(n / 2) : `${(n - 1) / 2}.5`);
const volume = (v: V) => (v.L * v.w * v.a) / 2;
const surface = (v: V) => 2 * v.L * v.w + v.L * v.a + v.w * v.a;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q21",
  version: 2,
  title: "Cuboid height from volume and surface area (quadratic)",
  // The height first, evenly, so no one answer dominates; then a width and length that keep every rule.
  draw: (r) => {
    const a = r.pick(HALVES);
    const options: V[] = [];
    for (const L of LENGTHS) for (const w of WIDTHS) {
      const v = { L, w, a };
      if (maker.problems(v).length === 0 && !(L === 20 && w === 6 && a === 5)) options.push(v);
    }
    return options.length ? r.pick(options) : null;
  },
  problems: (v) => {
    const out: string[] = [];
    if (!LENGTHS.includes(v.L)) out.push("The length is not a multiple of 10 from 10 to 50 cm.");
    if (!WIDTHS.includes(v.w)) out.push("The width is not an even whole number from 4 to 12 cm.");
    if (!HALVES.includes(v.a)) out.push("The height is not an odd number of halves from 0.5 to 5.5 cm.");
    if (!(2 * v.w > v.a)) out.push("The width is not greater than the height.");
    if (!(v.L > v.w)) out.push("The length is not the longest edge.");
    const V = volume(v), S = surface(v);
    if (!Number.isInteger(V) || V < 100 || V > 999) out.push("The volume is not a three-digit whole number.");
    if (!Number.isInteger(S) || S < 100 || S > 999) out.push("The surface area is not a three-digit whole number.");
    // The simplified quadratic 2h² − Bh + C stays near the exam's size (B 17, C 30): not tiny, not hard to factorise.
    const B = 2 * v.w + v.a, C = v.w * v.a;
    if (B < 13 || B > 25) out.push("The middle coefficient of the simplified quadratic is outside 13 to 25.");
    if (C < 12 || C > 66) out.push("The constant of the simplified quadratic is outside 12 to 66.");
    return out;
  },
  answers: (v) => ({ "21": half(v.a) }),
  // Second way: start from the printed V, S and L only. wh = V/L, w + h = (S/2 − wh)/L; the quadratic
  // 2L h² − (S − 2wh) h + 2L·wh = 0 solved by the formula, taking the smaller root.
  checks: (v) => {
    const V = volume(v), S = surface(v), L = v.L;
    const P = V / L; // wh
    const A = 2 * L, B = S - 2 * P, C = 2 * L * P;
    const disc = B * B - 4 * A * C;
    const root = Math.round(Math.sqrt(disc));
    if (root * root !== disc) return { "21": "no exact root" };
    // Smaller root h = (B − root) / (2A) = (B − root) / (4L), so 2h = (B − root) / (2L): printed in halves, exactly.
    const twice = (B - root) / (2 * L);
    return { "21": Number.isInteger(twice) ? half(twice) : "not a half" };
  },
  key: (v) => `${v.L}|${v.w}|${v.a}`,
  features: (v) => ({
    height: v.a % 2 === 1 ? "odd number of halves" : "whole",
    width: v.w % 2 === 0 && 2 * v.w > v.a ? "even whole, larger root" : "other",
    length: v.L % 10 === 0 ? "multiple of 10" : "other",
    quadratic: (2 * v.w + v.a) % 2 === 1 ? "2h² − Bh + C, B odd, factorises" : "other",
    volume: Number.isInteger(volume(v)) && volume(v) >= 100 && volume(v) <= 999 ? "three-digit" : "other",
    surface: surface(v) >= 100 && surface(v) <= 999 ? "three-digit" : "other",
    middleCoefficient: 2 * v.w + v.a >= 13 && 2 * v.w + v.a <= 25 ? "13 to 25" : "other",
    constant: v.w * v.a >= 12 && v.w * v.a <= 66 ? "12 to 66" : "other",
  }),
  slots: (v) => {
    const V = volume(v), S = surface(v), P = (v.w * v.a) / 2;
    const B = 2 * v.w + v.a, C = v.w * v.a;
    return {
      V, S, L: v.L, P, w: v.w, h: half(v.a), a: v.a, B, C,
      twoL: 2 * v.L, twoLP: 2 * v.L * P, twoP: 2 * P, SminusTwoP: S - 2 * P,
      sum: half(B), // w + h
    };
  },
};
export default maker;
