/**
 * June 2024 1H Q1: four terms of an increasing linear sequence are given; find the nth term (an + b).
 * Difficulty kept: four terms going up by a one-digit difference (3 to 8); the number after the times table is
 * subtracted (b negative) and the first term stays positive (1 or more), so every variant is "an − c" with small
 * whole numbers, as the exam's own values are. No help, one answer line.
 */
import type { ExamMaker } from "../../maker";
import { nthText } from "../../../families/a5-helpers";

type V = { a: number; b: number };
const NB = "\u00a0";

const terms = (v: V) => [1, 2, 3, 4].map((n) => v.a * n + v.b);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q1",
  version: 2,
  title: "The nth term of an increasing linear sequence",
  draw: (r) => {
    const a = r.int(3, 8);
    return { a, b: -r.int(1, a - 1) };
  },
  problems: (v) => [
    ...(Number.isInteger(v.a) && v.a >= 3 && v.a <= 8 ? [] : ["The difference is not a whole number from 3 to 8."]),
    ...(Number.isInteger(v.b) && v.b < 0 ? [] : ["The number after the times table is not subtracted."]),
    ...(v.a + v.b >= 1 ? [] : ["The first term is not positive."]),
  ],
  answers: (v) => ({ "1": nthText(v.a, v.b) }),
  // Second way: from the printed terms, the common difference, then the zeroth term (first term − difference).
  checks: (v) => {
    const t = terms(v);
    const d = t[1] - t[0];
    if (t[2] - t[1] !== d || t[3] - t[2] !== d) return { "1": "not arithmetic" };
    const zero = t[0] - d;
    return { "1": `${d}*n*${zero < 0 ? ` − ${-zero}` : zero > 0 ? ` + ${zero}` : ""}` };
  },
  key: (v) => `${v.a}|${v.b}`,
  features: (v) => ({
    direction: v.a > 0 ? "up" : "down",
    difference: v.a >= 3 && v.a <= 8 ? "one digit, 3 to 8" : "other",
    constant: v.b < 0 ? "subtract" : v.b > 0 ? "add" : "none",
    firstTerm: v.a + v.b >= 1 ? "positive" : "zero or negative",
    terms: 4,
  }),
  slots: (v) => {
    const t = terms(v);
    return {
      t1: String(t[0]),
      t2: String(t[1]),
      t3: String(t[2]),
      t4: String(t[3]),
      terms: t.join(NB.repeat(8)),
      d: String(v.a),
      zero: `−${-v.b}`,
      c: String(-v.b),
      nth: nthText(v.a, v.b),
    };
  },
};
export default maker;
