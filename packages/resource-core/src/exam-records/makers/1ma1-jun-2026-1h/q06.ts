/**
 * June 2026 1H Q6: solve a monic quadratic x^2 + bx + c = 0 (no calculator, no help) that factorises as
 * (x + p)(x − q), giving two integer solutions −p and q.
 * Difficulty kept: x^2 has coefficient 1; b and c are both negative (one negative and one larger positive root);
 * b is even (so completing the square stays in whole numbers, as on the exam) and from 6 to 20 in size; c is a
 * two-digit number from 20 to 64 with at least three factor pairs, so the right pair has to be searched for; the
 * negative root is at least 2 in size (never the 1 × c pair). Only about a dozen quadratics keep all of this, so
 * the maker asks for fewer variants rather than widen the draw.
 */
import type { ExamMaker } from "../../maker";
import { MINUS, NB, m, polyText, signed } from "../../../families/a13-helpers";

/** Roots −p and q, so x^2 − (q − p)x − pq = 0. */
type V = { p: number; q: number };

const factorPairs = (n: number) => {
  let k = 0;
  for (let a = 1; a * a <= n; a++) if (n % a === 0) k++;
  return k;
};
const bOf = (v: V) => v.p - v.q;
const cOf = (v: V) => -v.p * v.q;

function rules(v: V): string[] {
  const out: string[] = [];
  const b = bOf(v), c = cOf(v);
  if (!Number.isInteger(v.p) || !Number.isInteger(v.q)) out.push("The roots are whole numbers.");
  if (v.p < 2) out.push("The negative root is at least 2 in size.");
  if (v.q <= v.p) out.push("The positive root is the larger in size (b is negative).");
  if (b % 2 !== 0) out.push("The x coefficient is even.");
  if (-b < 6 || -b > 20) out.push("The x coefficient is from 6 to 20 in size.");
  if (-c < 20 || -c > 64) out.push("The number term is from 20 to 64 in size.");
  if (factorPairs(-c) < 3) out.push("The number term has at least three factor pairs.");
  return out;
}

/** Every pair that keeps the rules (the draw's pool). */
const POOL: V[] = [];
for (let p = 2; p <= 10; p++) for (let q = p + 1; q <= 40; q++) if (!rules({ p, q }).length) POOL.push({ p, q });

const answerText = (lo: number, hi: number) => `${signed(lo)}, ${signed(hi)}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q6",
  version: 1,
  title: "Solve a quadratic by factorising, one negative and one positive root",
  minVariants: 10,
  draw: (r) => {
    const v = r.pick(POOL);
    return v.p === 2 && v.q === 14 ? null : { ...v };
  },
  problems: rules,
  answers: (v) => ({ "6": answerText(-v.p, v.q) }),
  // Second way: the quadratic formula on the coefficients, with an exact whole-number square root.
  checks(v) {
    const b = bOf(v), c = cOf(v);
    const disc = b * b - 4 * c;
    const root = Math.round(Math.sqrt(disc));
    if (root * root !== disc) return { "6": "no whole-number square root" };
    const xs = [(-b - root) / 2, (-b + root) / 2];
    if (xs.some((x) => !Number.isInteger(x) || x * x + b * x + c !== 0)) return { "6": "roots do not solve it" };
    return { "6": answerText(xs[0], xs[1]) };
  },
  key: (v) => `${v.p},${v.q}`,
  features: (v) => ({
    form: "x^2 + bx + c = 0, x^2 coefficient 1",
    signs: `${bOf(v) < 0 ? "b negative" : "b positive"}, ${cOf(v) < 0 ? "c negative" : "c positive"}`,
    roots: v.p >= 2 && v.q > v.p ? "two integers, one negative, larger positive" : "other",
    bParity: bOf(v) % 2 === 0 ? "even" : "odd",
    cSize: -cOf(v) >= 20 && -cOf(v) <= 64 ? "20 to 64" : "other",
    cPairs: factorPairs(Math.abs(cOf(v))) >= 3 ? "three or more factor pairs" : "fewer",
    help: "none",
  }),
  slots(v) {
    const b = bOf(v), c = cOf(v), h = -b / 2;
    return {
      eq: m(`${polyText([c, b, 1])} = 0`),
      factorsPM: m(`(x ± ${v.p})(x ± ${v.q})`),
      factors: m(`(x + ${v.p})(x - ${v.q})`),
      sum: signed(b),
      product: signed(c),
      formula: `(${MINUS}(${signed(b)}) ± √((${signed(b)})^2 − 4${NB}×${NB}1${NB}×${NB}(${signed(c)})))/(2${NB}×${NB}1)`,
      simplified: `(${-b} ± √${b * b - 4 * c})/2`,
      square: `${m(`(x - ${h})^2`)} − ${h * h} − ${-c} (= 0)`,
      isolate: `(*x* =) ${h} ± √(${-c} + ${h * h})`,
      answer: answerText(-v.p, v.q),
      lo: signed(-v.p),
      hi: signed(v.q),
    };
  },
};
export default maker;
