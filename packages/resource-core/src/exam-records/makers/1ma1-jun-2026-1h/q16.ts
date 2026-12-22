/**
 * June 2026 1H Q16: show that the product of three linear brackets (x + q1)(2x + q2)(3x + q3) can be written as a cubic
 * ax³ + bx² + cx + d with integer coefficients (a "show that": the pupil expands and simplifies fully).
 * Difficulty kept: the x coefficients stay 1, 2 and 3 in that order (so a = 6 and every cross product carries a
 * multiplier); exactly one bracket has a negative number, as in the exam; the numbers are 1 to 5 (the x bracket 1 to 6)
 * with no bracket sharing a factor with its x coefficient (no 2x + 4); every term of the cubic survives collection
 * (none collects to 0) and the coefficients stay of the exam's size (at most 60); and, as in the exam, only the
 * constant of the cubic is negative (b and c positive), so the collecting has the same sign handling.
 */
import type { ExamMaker } from "../../maker";
import { lin, m, mul, polyText, factorText, gcd, at, type Poly } from "../../../families/a13-helpers";
import { frac, equals, add as fadd, mul as fmul } from "../../../engine/fraction";

type V = { q1: number; q2: number; q3: number };
const P = [1, 2, 3] as const;
const MAX_COEFF = 60;

const brackets = (v: V): [number, number][] => [[P[0], v.q1], [P[1], v.q2], [P[2], v.q3]];
/** First way: multiply the first two brackets, then the result by the third (polynomial arithmetic). */
const cubic = (v: V): Poly => {
  const [b1, b2, b3] = brackets(v);
  return mul(mul(lin(...b1), lin(...b2)), lin(...b3));
};
/** Second way: the coefficients from sums of products of the brackets' numbers (no polynomial multiplication). */
function symmetric(v: V): Poly {
  const [[p1, q1], [p2, q2], [p3, q3]] = brackets(v);
  return [q1 * q2 * q3, p1 * q2 * q3 + q1 * p2 * q3 + q1 * q2 * p3, q1 * p2 * p3 + p1 * q2 * p3 + p1 * p2 * q3, p1 * p2 * p3];
}
const show = (plain: string) => m(plain);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q16",
  version: 1,
  title: "Show that a product of three linear brackets is a cubic with integer coefficients",
  draw(r) {
    const s = r.int(0, 2);
    const size = (i: number, hi: number) => (i === s ? -1 : 1) * r.int(1, hi);
    return { q1: size(0, 6), q2: size(1, 5), q3: size(2, 5) };
  },
  problems(v) {
    const out: string[] = [];
    const qs = [v.q1, v.q2, v.q3];
    if (!qs.every((q) => Number.isInteger(q) && q !== 0)) return ["Every bracket's number must be a non-zero whole number."];
    if (Math.abs(v.q1) > 6 || Math.abs(v.q2) > 5 || Math.abs(v.q3) > 5) out.push("The numbers must be 1 to 5 (1 to 6 with x).");
    if (gcd(2, v.q2) !== 1 || gcd(3, v.q3) !== 1) out.push("No bracket may share a factor with its x coefficient (no 2x + 4).");
    if (qs.filter((q) => q < 0).length !== 1) out.push("Exactly one bracket has a negative number.");
    const c = cubic(v);
    if (c.length !== 4 || c.some((k) => k === 0)) out.push("Every term of the cubic must survive collection.");
    if (c.some((k) => Math.abs(k) > MAX_COEFF)) out.push(`Every coefficient is at most ${MAX_COEFF}.`);
    return out;
  },
  answers: (v) => ({ "16": show(polyText(cubic(v))) }),
  // Second way: coefficients from the sums of products, then confirmed against the brackets at exact fractional x.
  checks(v) {
    const p = symmetric(v);
    for (const x of [frac(1, 2), frac(-7, 3), frac(5, 4)]) {
      const product = brackets(v).reduce((s, [a, b]) => fmul(s, fadd(fmul(frac(a, 1), x), frac(b, 1))), frac(1, 1));
      const poly = p.reduceRight((s, k) => fadd(fmul(s, x), frac(k, 1)), frac(0, 1));
      if (!equals(product, poly)) return { "16": "does not equal the product" };
    }
    if (at(p, 2) !== brackets(v).reduce((s, [a, b]) => s * (2 * a + b), 1)) return { "16": "does not equal the product" };
    return { "16": show(polyText(p)) };
  },
  key: (v) => `${v.q1},${v.q2},${v.q3}`,
  features(v) {
    const c = cubic(v);
    return {
      xCoefficients: "1, 2, 3",
      negativeBrackets: [v.q1, v.q2, v.q3].filter((q) => q < 0).length,
      termsInAnswer: c.filter((k) => k !== 0).length,
      negativeCoefficients: c.filter((k) => k < 0).length,
      steps: "two brackets, then times the third, then collect",
    };
  },
  slots(v) {
    const [b1, b2, b3] = brackets(v);
    const f = (b: [number, number]) => factorText(b[0], b[1]);
    const first = mul(lin(...b1), lin(...b2));
    const result = cubic(v);
    // (first quadratic) × third bracket, all six products before collecting, highest power first.
    const six = [
      { c: first[2] * b3[0], v: "x^3" }, { c: first[2] * b3[1], v: "x^2" },
      { c: first[1] * b3[0], v: "x^2" }, { c: first[1] * b3[1], v: "x" },
      { c: first[0] * b3[0], v: "x" }, { c: first[0] * b3[1], v: "" },
    ];
    const sixText = six
      .map((t, i) => {
        const body = t.v ? (Math.abs(t.c) === 1 ? t.v : `${Math.abs(t.c)}${t.v}`) : String(Math.abs(t.c));
        return i === 0 ? `${t.c < 0 ? "-" : ""}${body}` : ` ${t.c < 0 ? "-" : "+"} ${body}`;
      })
      .join("");
    const [d, c1, b, a] = result;
    return {
      expr: show(`${f(b1)}${f(b2)}${f(b3)}`),
      firstTwo: show(`${f(b1)}${f(b2)}`),
      firstProduct: show(polyText(first)),
      third: show(f(b3)),
      expanded: show(sixText),
      answer: show(polyText(result)),
      a: String(a).replace("-", "−"),
      b: String(b).replace("-", "−"),
      c: String(c1).replace("-", "−"),
      d: String(d).replace("-", "−"),
      working: `${show(`${f(b1)}${f(b2)}`)} = ${show(polyText(first))}; then × ${show(f(b3))}: ${show(sixText)} = ${show(polyText(result)).replace(/ /g, "\u00a0")}`,
    };
  },
};
export default maker;
