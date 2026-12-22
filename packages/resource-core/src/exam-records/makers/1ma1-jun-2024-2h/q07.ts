/**
 * June 2024 2H Q7: a quadrilateral ABCD (AD along the bottom, BC along the top) has its four angles given as linear
 * expressions ax + b in x. Pupils form the angle-sum equation (= 360), solve for x, substitute, and show that a pair of
 * co-interior angles (A + B, or C + D) adds to 180, so AD is parallel to BC and ABCD is a trapezium.
 * Difficulty kept: four expressions with x-coefficients 2 to 4 (never a bare x), whole constants from 1 to 25 in size
 * with exactly one negative, the coefficients totalling 11 to 14 (the exam's 13; never 10, which makes the division
 * trivial), x a whole number from 15 to 35; A and D acute (50° to 80°), B and C obtuse, so A + B and
 * C + D are both 180 and the only parallel pair is AD and BC (A + D is never 180, A never equals C). The picture is
 * drawn to the variant's own angles at the exam's size.
 */
import type { ExamMaker } from "../../maker";
import { add, equals, frac, fractionText, mul, type Fraction } from "../../../engine/fraction";

/** x, and for the angles at A, B, C, D in turn: the x-coefficients a and the constants b. */
type V = { x: number; a: number[]; b: number[] };

const NAMES = ["A", "B", "C", "D"];
const HEIGHT = 37;
const BASE = 98;

const angleAt = (v: V, i: number) => v.a[i] * v.x + v.b[i];
const expr = (a: number, b: number) => `${a}x ${b < 0 ? "−" : "+"} ${Math.abs(b)}`;
const exprCard = (a: number, b: number) => `${a}*x* ${b < 0 ? "−" : "+"} ${Math.abs(b)}`;
const sumA = (v: V) => v.a.reduce((s, n) => s + n, 0);
const sumB = (v: V) => v.b.reduce((s, n) => s + n, 0);
const signed = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);
const r1 = (n: number) => Math.round(n * 10) / 10;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q7",
  version: 1,
  title: "Angles in a quadrilateral as expressions: show it is a trapezium",
  draw(r) {
    for (let tries = 0; tries < 50; tries++) {
      const x = r.int(15, 35);
      const A = r.int(50, 80), D = r.int(50, 80);
      if (A === D) continue;
      const angles = [A, 180 - A, 180 - D, D];
      // Every choice of coefficients that keeps each constant from 1 to 25 in size with exactly one negative.
      const sets: number[][] = [];
      for (let i = 0; i < 81; i++) {
        const a = [0, 1, 2, 3].map((k) => 2 + (Math.floor(i / 3 ** k) % 3));
        const b = angles.map((g, k) => g - a[k] * x);
        const total = a.reduce((t, n) => t + n, 0);
        if (total >= 11 && total <= 14 && b.every((n) => n !== 0 && Math.abs(n) <= 25) && b.filter((n) => n < 0).length === 1) sets.push(a);
      }
      if (!sets.length) continue;
      const a = r.pick(sets);
      return { x, a, b: angles.map((g, k) => g - a[k] * x) };
    }
    return null;
  },
  problems(v) {
    const out: string[] = [];
    if (!Number.isInteger(v.x) || v.x < 15 || v.x > 35) out.push("x is not a whole number from 15 to 35.");
    if (v.a.length !== 4 || v.b.length !== 4) return [...out, "There are not four angles."];
    if (v.a.some((n) => !Number.isInteger(n) || n < 2 || n > 4)) out.push("An x-coefficient is not 2, 3 or 4.");
    if (v.b.some((n) => !Number.isInteger(n) || n === 0 || Math.abs(n) > 25)) out.push("A constant is not a whole number from 1 to 25 in size.");
    if (v.b.filter((n) => n < 0).length !== 1) out.push("Not exactly one constant is negative.");
    if (sumA(v) < 11 || sumA(v) > 14) out.push("The x-coefficients do not total 11 to 14 (10 makes the division trivial).");
    const g = [0, 1, 2, 3].map((i) => angleAt(v, i));
    if (g[0] < 50 || g[0] > 80 || g[3] < 50 || g[3] > 80) out.push("A and D are not acute angles from 50° to 80°.");
    if (g[0] + g[1] !== 180 || g[2] + g[3] !== 180) out.push("A + B and C + D are not both 180°.");
    if (g[0] === g[3]) out.push("A equals D (an isosceles trapezium, unlike the exam).");
    if (sumA(v) * v.x + sumB(v) !== 360) out.push("The angles do not add to 360°.");
    const keys = v.a.map((n, i) => `${n}|${v.b[i]}`);
    if (new Set(keys).size !== 4) out.push("Two angles have the same expression.");
    return out;
  },
  answers(v) {
    // From the angle sum: (sum of a) x + (sum of b) = 360.
    const x: Fraction = frac(360 - sumB(v), sumA(v));
    return { "7": `x = ${fractionText(x)}` };
  },
  checks(v) {
    // Second way: from one co-interior pair, A + B = 180, then confirm the other pair C + D = 180 with it.
    const x = frac(180 - v.b[0] - v.b[1], v.a[0] + v.a[1]);
    const cd = add(mul(frac(v.a[2] + v.a[3]), x), frac(v.b[2] + v.b[3]));
    if (!equals(cd, frac(180))) return { "7": "C + D is not 180 at this x" };
    return { "7": `x = ${fractionText(x)}` };
  },
  key: (v) => `${v.x}|${v.a.join(",")}|${v.b.join(",")}`,
  features: (v) => ({
    coefficients: v.a.every((n) => n >= 2 && n <= 4) ? "2 to 4" : "other",
    total: sumA(v) >= 11 && sumA(v) <= 14 ? "11 to 14" : "other",
    negatives: v.b.filter((n) => n < 0).length,
    constants: v.b.every((n) => n !== 0 && Math.abs(n) <= 25) ? "1 to 25 in size" : "other",
    x: Number.isInteger(v.x) && v.x >= 15 && v.x <= 35 ? "whole, 15 to 35" : "other",
    parallel: "AD and BC, A and D acute",
  }),
  slots(v) {
    const g = [0, 1, 2, 3].map((i) => angleAt(v, i));
    const rad = (d: number) => (d * Math.PI) / 180;
    const s: Record<string, string | number> = {
      x: v.x,
      sumA: sumA(v),
      sumB: signed(sumB(v)),
      rhs: 360 - sumB(v),
      bx: r1(HEIGHT / Math.tan(rad(g[0]))),
      cx: r1(BASE - HEIGHT / Math.tan(rad(g[3]))),
      ab: g[0] + g[1],
      cd: g[2] + g[3],
    };
    NAMES.forEach((n, i) => {
      s[`e${n}`] = expr(v.a[i], v.b[i]);
      s[`t${n}`] = exprCard(v.a[i], v.b[i]);
      s[`g${n}`] = g[i];
    });
    return s;
  },
};
export default maker;
