/**
 * June 2026 1H Q1: multiply two one-decimal-place numbers, each between 1 and 10, without a calculator.
 * Difficulty kept: both numbers are "units.tenths" with every digit 2 to 9 (no 0 or 1 to make a partial product
 * trivial), the two numbers differ and the larger comes first, the whole-number product has four digits (answer
 * 10 or more) and does not end in 0 (so the answer keeps two decimal places). One answer line, no help.
 */
import type { ExamMaker } from "../../maker";
import { frac, mul } from "../../../engine/fraction";

/** The two numbers in tenths: 56 means 5.6. */
type V = { a: number; b: number };

const digitsOk = (t: number) =>
  Number.isInteger(t) && t >= 22 && t <= 99 && Math.floor(t / 10) >= 2 && t % 10 >= 2;
const dec1 = (t: number) => `${Math.floor(t / 10)}.${t % 10}`;
/** A whole number of hundredths written as a decimal with two places. */
const dec2 = (h: number) => `${Math.floor(h / 100)}.${String(h % 100).padStart(2, "0")}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q1",
  version: 1,
  title: "Multiply two one-decimal-place numbers",
  draw: (r) => {
    const x = r.int(22, 99);
    const y = r.int(22, 99);
    const v = { a: Math.max(x, y), b: Math.min(x, y) };
    if (v.a * v.b === 1904) return null; // never the exam's own answer
    return maker.problems(v).length ? null : v;
  },
  problems: (v) => [
    ...(digitsOk(v.a) && digitsOk(v.b) ? [] : ["A number is not units.tenths with both digits 2 to 9."]),
    ...(v.a > v.b ? [] : ["The numbers are equal or the smaller comes first."]),
    ...(v.a * v.b >= 1000 ? [] : ["The answer is less than 10."]),
    ...(v.a * v.b % 10 !== 0 ? [] : ["The answer does not keep two decimal places."]),
  ],
  // First way: whole-number product of the digits, then two decimal places back.
  answers: (v) => ({ "1": dec2(v.a * v.b) }),
  // Second way: exact fractions (a/10 × b/10) by partition (units + tenths) × (units + tenths).
  checks: (v) => {
    const p = mul(frac(v.a, 10), frac(v.b, 10));
    const grid = (Math.floor(v.a / 10) * Math.floor(v.b / 10)) * 100 +
      (Math.floor(v.a / 10) * (v.b % 10) + (v.a % 10) * Math.floor(v.b / 10)) * 10 + (v.a % 10) * (v.b % 10);
    const hundredths = (p.n * 100) / p.d;
    const fromFrac = Number.isInteger(hundredths) ? dec2(hundredths) : "not hundredths";
    return { "1": fromFrac === dec2(grid) ? fromFrac : `mismatch ${fromFrac} ${dec2(grid)}` };
  },
  key: (v) => `${Math.min(v.a, v.b)}|${Math.max(v.a, v.b)}`,
  features: (v) => ({
    form: digitsOk(v.a) && digitsOk(v.b) ? "1 d.p. × 1 d.p., digits 2 to 9" : "other",
    order: v.a > v.b ? "larger first" : "other",
    answerSize: v.a * v.b >= 1000 ? "10 to 100" : "under 10",
    answerPlaces: v.a * v.b % 10 !== 0 ? 2 : 1,
  }),
  slots: (v) => {
    const [aU, aT, bU, bT] = [Math.floor(v.a / 10), v.a % 10, Math.floor(v.b / 10), v.b % 10];
    return {
      x: dec1(v.a),
      y: dec1(v.b),
      A: String(v.a),
      B: String(v.b),
      digits: String(v.a * v.b),
      p1: String(v.a * bT),
      p2: String(v.a * bU * 10),
      g1: String(aU * 10 * bU * 10),
      g2: String(aT * bU * 10),
      g3: String(aU * 10 * bT),
      g4: String(aT * bT),
      ans: dec2(v.a * v.b),
    };
  },
};
export default maker;
