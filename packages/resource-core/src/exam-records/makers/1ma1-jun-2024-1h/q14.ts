/**
 * June 2024 1H Q14: expand and simplify the product of three linear brackets (p1x + q1)(p2x + q2)(x + q3), with no
 * help (no grid), to a cubic.
 * Difficulty kept: two brackets have 2x and 3x (in either order), the third has x; the numbers in the brackets are
 * 1 to 5 in size, all different, exactly two of them negative; no bracket has a common factor of its own; the first
 * two brackets' product keeps its x term, and the simplified cubic has four non-zero terms with no number above 45
 * (the exam's largest is 38) and none of size 1, so the collecting is as busy as the exam's and nothing cancels away.
 */
import type { ExamMaker } from "../../maker";
import { agreesAt, gcd, lin, m, mul, polyText, termText, type Poly } from "../../../families/a13-helpers";
import { evaluate } from "../../../families/a4-formulae";

/** Brackets (p1x + q1)(p2x + q2)(x + q3). */
type V = { p1: number; q1: number; p2: number; q2: number; q3: number };

const brackets = (v: V): [number, number][] => [[v.p1, v.q1], [v.p2, v.q2], [1, v.q3]];
const bracketText = (p: number, q: number) => `(${termText(p, "x", true)}${termText(q, "", false)})`;
const question = (v: V) => brackets(v).map(([p, q]) => bracketText(p, q)).join("");
/** First way: the first two brackets, then times the third. */
const first = (v: V): Poly => mul(lin(v.p1, v.q1), lin(v.p2, v.q2));
const cubic = (v: V): Poly => mul(first(v), lin(1, v.q3));
/** Second way: the first and third brackets, then times the second, coefficient by coefficient by hand. */
function cubicOtherWay(v: V): Poly {
  const [a, b] = [v.p1, v.q1];
  const [e, f] = [1, v.q3];
  const [c, d] = [v.p2, v.q2];
  // (a x + b)(e x + f) = ae x^2 + (af + be) x + bf
  const s2 = a * e, s1 = a * f + b * e, s0 = b * f;
  // times (c x + d)
  return [s0 * d, s1 * d + s0 * c, s2 * d + s1 * c, s2 * c];
}
const terms = (cs: { c: number; v: string }[]) => cs.map((t, i) => termText(t.c, t.v, i === 0)).join("");

const draw5 = (r: { int(a: number, b: number): number; chance(p: number): boolean }) => (r.chance(0.5) ? 1 : -1) * r.int(1, 5);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q14",
  version: 1,
  title: "Expand and simplify three brackets, two with 2x and 3x",
  draw: (r) => {
    const [p1, p2] = r.chance(0.5) ? [3, 2] : [2, 3];
    return { p1, q1: draw5(r), p2, q2: draw5(r), q3: draw5(r) };
  },
  problems(v) {
    const out: string[] = [];
    const ps = [v.p1, v.p2].sort().join(",");
    if (ps !== "2,3") out.push("The first two brackets have 2x and 3x.");
    const qs = [v.q1, v.q2, v.q3];
    if (qs.some((q) => !Number.isInteger(q) || q === 0 || Math.abs(q) > 5)) out.push("Each bracket's number is a whole number from 1 to 5 in size.");
    if (new Set(qs.map(Math.abs)).size !== 3) out.push("The brackets' numbers are all different in size.");
    if (qs.filter((q) => q < 0).length !== 2) out.push("Exactly two brackets have a negative number.");
    if (brackets(v).some(([p, q]) => gcd(p, q) !== 1)) out.push("No bracket has a common factor of its own.");
    const f = first(v);
    if (f.length !== 3 || f[1] === 0) out.push("The first two brackets' product keeps its x term.");
    const c = cubic(v);
    if (c.length !== 4 || c.some((k) => k === 0)) out.push("The simplified cubic has four non-zero terms.");
    if (c.some((k) => Math.abs(k) > 45)) out.push("No number in the answer is above 45.");
    if (c.some((k) => Math.abs(k) === 1)) out.push("No term of the answer is just x^2 or x (the exam's are all 6 or more).");
    return out;
  },
  answers: (v) => ({ "14": m(polyText(cubic(v))) }),
  checks(v) {
    const other = cubicOtherWay(v);
    const text = polyText(other);
    // And the answer worked out at test values must equal the question's brackets there.
    const ok = agreesAt(text, "x", (x) => evaluate(question(v).replace(/\)\(/g, ")×("), { x }));
    return { "14": ok ? m(text) : "does not equal the question" };
  },
  key: (v) => `${v.p1},${v.q1}|${v.p2},${v.q2}|${v.q3}`,
  features: (v) => {
    const c = cubic(v);
    return {
      fronts: [v.p1, v.p2, 1].sort().join(","),
      negatives: [v.q1, v.q2, v.q3].filter((q) => q < 0).length,
      answerTerms: c.filter((k) => k !== 0).length,
      help: "none",
    };
  },
  slots(v) {
    const f = first(v);
    const pair = terms([
      { c: v.p1 * v.p2, v: "x^2" },
      { c: v.p1 * v.q2, v: "x" },
      { c: v.q1 * v.p2, v: "x" },
      { c: v.q1 * v.q2, v: "" },
    ]);
    const full = terms([
      { c: f[2], v: "x^3" },
      { c: f[2] * v.q3, v: "x^2" },
      { c: f[1], v: "x^2" },
      { c: f[1] * v.q3, v: "x" },
      { c: f[0], v: "x" },
      { c: f[0] * v.q3, v: "" },
    ]);
    return {
      expr: m(question(v)),
      first2: m(`${bracketText(v.p1, v.q1)}${bracketText(v.p2, v.q2)}`),
      pair: m(pair),
      firstProduct: m(polyText(f)),
      full: m(full),
      answer: m(polyText(cubic(v))),
    };
  },
};
export default maker;
