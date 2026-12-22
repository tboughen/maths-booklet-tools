/**
 * June 2024 2H Q1: a right-angled triangle ABC (right angle at B) shows the hypotenuse AC and the vertical side AB as
 * whole numbers of cm; find the horizontal side CB with Pythagoras' theorem, to 3 significant figures.
 * Difficulty kept: one Pythagoras step for a SHORTER side (subtract the squares, then square root), both given sides
 * two-digit whole numbers (hypotenuse 15 to 26 cm, other side 10 to 15 cm), the answer never whole, from 10 to 99.9
 * so 3 s.f. is one decimal place, its last digit never 0 (no "keep the zero" trap the exam does not set), and at least
 * as far from a rounding boundary as the exam's 16.155 (0.005). The labelled side is shorter than the side found, as
 * in the exam's picture, and the picture keeps near the exam's shape (vertical side 0.42 to 0.8 of the horizontal).
 * About 25 pairs keep all of this.
 */
import type { ExamMaker } from "../../maker";

/** h: hypotenuse AC, p: the given shorter side AB (cm). */
type V = { h: number; p: number };

const H_MIN = 15, H_MAX = 26, P_MIN = 10, P_MAX = 15;
const isSquare = (n: number) => Number.isInteger(Math.sqrt(n)) && Math.round(Math.sqrt(n)) ** 2 === n;
const side = (v: V) => Math.sqrt(v.h * v.h - v.p * v.p);
/** Distance of x from the nearest rounding boundary for one decimal place (x.x5). */
const offBoundary = (x: number) => Math.abs(((x * 10) % 1) - 0.5) / 10;
/** Width of the drawn CB in the triangle's own units; AB is drawn to scale beside it. */
const CB_UNITS = 100;
const r1 = (x: number) => Math.round(x * 10) / 10;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q1",
  version: 1,
  title: "Pythagoras: a shorter side to 3 significant figures",
  draw(r) {
    const h = r.int(H_MIN, H_MAX);
    const p = r.int(P_MIN, P_MAX);
    return { h, p };
  },
  problems(v) {
    const out: string[] = [];
    if (!Number.isInteger(v.h) || !Number.isInteger(v.p)) return ["Both sides must be whole numbers of cm."];
    if (v.h < H_MIN || v.h > H_MAX) out.push(`The hypotenuse must be ${H_MIN} to ${H_MAX} cm.`);
    if (v.p < P_MIN || v.p > P_MAX) out.push(`The given side must be ${P_MIN} to ${P_MAX} cm.`);
    if (v.p >= v.h) return [...out, "The hypotenuse must be the longest side."];
    const d = v.h * v.h - v.p * v.p;
    if (isSquare(d)) out.push("The answer must not be a whole number (no Pythagorean triple).");
    const x = side(v);
    if (x < 10 || x >= 99.95) out.push("The answer must be from 10 to 99.9, so 3 s.f. is one decimal place.");
    if (offBoundary(x) < 0.005) out.push("The answer is too close to a rounding boundary.");
    if (Math.round(x * 10) % 10 === 0) out.push("The rounded answer must not end in 0.");
    const ratio = v.p / x;
    if (ratio < 0.42 || ratio > 0.8) out.push("The given side must be 0.42 to 0.8 of the side found (the exam's picture shape).");
    return out;
  },
  // First way: square root of the difference of the squares, rounded to 3 significant figures.
  answers: (v) => ({ "1": Number(side(v).toPrecision(3)).toFixed(1) }),
  // Second way, whole numbers only: t tenths is the rounded answer when (2t − 1)² ≤ 400(h² − p²) < (2t + 1)².
  checks(v) {
    const n = 400 * (v.h * v.h - v.p * v.p);
    let t = 0;
    while ((2 * t + 1) ** 2 <= n) t++;
    return { "1": `${Math.floor(t / 10)}.${t % 10}` };
  },
  key: (v) => `${v.h}|${v.p}`,
  features(v) {
    const x = side(v);
    return {
      find: "a shorter side",
      given: Number.isInteger(v.h) && Number.isInteger(v.p) && v.h >= 10 && v.h < 100 && v.p >= 10 && v.p < 100 ? "two-digit whole numbers" : "other",
      answer: Number.isInteger(x) ? "whole" : x >= 10 && x < 100 ? "3 s.f. with one decimal place" : "other",
      lastDigit: Math.round(x * 10) % 10 === 0 ? "zero" : "not zero",
      givenShorter: v.p < x ? "yes" : "no",
    };
  },
  slots(v) {
    const x = side(v);
    const d = v.h * v.h - v.p * v.p;
    return {
      h: v.h,
      p: v.p,
      hh: v.h * v.h,
      pp: v.p * v.p,
      d,
      ans: Number(x.toPrecision(3)).toFixed(1),
      // The official range runs from the answer cut to 1 d.p. up to the answer rounded; when they agree (the answer
      // rounds down) only that value, or a more accurate one, is in range.
      accept: Math.floor(x * 10) === Math.round(x * 10)
        ? `an answer of ${x.toFixed(1)} or a more accurate value such as ${x.toFixed(3).replace(/0+$/, "")}`
        : `an answer in the range ${(Math.floor(x * 10) / 10).toFixed(1)} to ${(Math.round(x * 10) / 10).toFixed(1)}`,
      cbx: CB_UNITS,
      aby: r1((CB_UNITS * v.p) / x),
    };
  },
};
export default maker;
