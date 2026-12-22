/**
 * June 2026 1H Q4: (a) five terms of an increasing linear sequence are given; find the nth term (an − c).
 * (b) a different sequence has nth term c − kn (decreasing, every term negative); show that a given negative
 * two-digit number is a term of it (solve c − kn = target, or substitute, to get a whole-number position).
 * Difficulty kept: (a) five terms going up by a one-digit difference (3 to 9), a number subtracted after the times
 * table and a positive first term, as the exam's; (b) a one-digit constant smaller than the one-digit k (3 to 9), so
 * the first term is already negative, and the target is a negative two-digit number sitting at position 7 to 12, so
 * listing terms is possible but long and solving needs dividing negatives. No help, (a) one answer line, (b) working only.
 */
import type { ExamMaker } from "../../maker";
import { nthText, MINUS } from "../../../families/a5-helpers";

type V = { a: number; b: number; c: number; k: number; m: number };
const NB = "\u00a0";

const neg = (x: number) => (x < 0 ? `${MINUS}${-x}` : String(x));
const termsA = (v: V) => [1, 2, 3, 4, 5].map((n) => v.a * n + v.b);
const target = (v: V) => v.c - v.k * v.m;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q4",
  version: 1,
  title: "The nth term of a linear sequence; show a number is a term",
  draw: (r) => {
    const a = r.int(3, 9);
    const b = -r.int(1, a - 1);
    const k = r.int(3, 9);
    const c = r.int(1, k - 1);
    const m = r.int(7, 12);
    // Never the exam's own answers (7n − 2 in (a), position 9 of 3 − 5n in (b)).
    if (a === 7 && b === -2) return null;
    if (c === 3 && k === 5) return null;
    return { a, b, c, k, m };
  },
  problems: (v) => {
    const out: string[] = [];
    const whole = [v.a, v.b, v.c, v.k, v.m].every(Number.isInteger);
    if (!whole) out.push("A value is not a whole number.");
    if (!(v.a >= 3 && v.a <= 9)) out.push("(a) The difference is not 3 to 9.");
    if (!(v.b < 0 && v.a + v.b >= 1)) out.push("(a) The constant is not subtracted with a positive first term.");
    if (!(v.k >= 3 && v.k <= 9)) out.push("(b) The multiple of n is not 3 to 9.");
    if (!(v.c >= 1 && v.c < v.k)) out.push("(b) The constant is not one digit below the multiple of n.");
    if (!(v.m >= 7 && v.m <= 12)) out.push("(b) The position is not 7 to 12.");
    const t = target(v);
    if (!(t <= -10 && t >= -99)) out.push("(b) The target is not a negative two-digit number.");
    if (v.a === v.k && v.b === -v.c) out.push("The two sequences are too alike.");
    return out;
  },
  answers: (v) => ({ "4a": nthText(v.a, v.b), "4b": `*n* = ${v.m}` }),
  // Second ways: (a) difference from the printed terms and the zeroth term; (b) list the terms of c − kn from the
  // first until the target is reached (or passed), counting positions.
  checks: (v) => {
    const t = termsA(v);
    const d = t[1] - t[0];
    const okA = t.every((x, i) => i === 0 || x - t[i - 1] === d);
    const zero = t[0] - d;
    const a = okA ? `${d}*n*${zero < 0 ? ` ${MINUS} ${-zero}` : zero > 0 ? ` + ${zero}` : ""}` : "not arithmetic";
    const goal = target(v);
    let term = v.c - v.k;
    let n = 1;
    while (term > goal && n < 100) { term -= v.k; n++; }
    return { "4a": a, "4b": term === goal ? `*n* = ${n}` : "not a term" };
  },
  key: (v) => `${v.a}|${v.b}|${v.c}|${v.k}|${v.m}`,
  features: (v) => {
    const t = target(v);
    return {
      aDirection: v.a > 0 ? "up" : "down",
      aDifference: v.a >= 3 && v.a <= 9 ? "one digit, 3 to 9" : "other",
      aConstant: v.b < 0 ? "subtract" : v.b > 0 ? "add" : "none",
      aFirstTerm: v.a + v.b >= 1 ? "positive" : "zero or negative",
      aTerms: 5,
      bForm: v.c > 0 && v.k > 0 ? "c − kn, c positive" : "other",
      bFirstTerm: v.c - v.k < 0 ? "negative" : "zero or positive",
      bTarget: t <= -10 && t >= -99 ? "negative two-digit" : "other",
      bPosition: v.m >= 7 && v.m <= 12 ? "7 to 12" : "other",
    };
  },
  slots: (v) => {
    const t = termsA(v);
    const g = target(v);
    const list: string[] = [];
    for (let n = 1; n <= v.m; n++) list.push(neg(v.c - v.k * n));
    return {
      terms: t.join(NB.repeat(12)),
      nth: nthText(v.a, v.b),
      d: String(v.a),
      zero: neg(v.b),
      cA: String(-v.b),
      nthB: nthText(-v.k, v.c),
      c: String(v.c),
      k: String(v.k),
      target: neg(g),
      targetPos: String(-g),
      m: String(v.m),
      diff: neg(g - v.c),
      bList: list.join(", "),
      bFirst: neg(v.c - v.k),
      bMinus: neg(-v.k),
      wrongM: String(v.m + 1),
    };
  },
};
export default maker;
