/**
 * June 2026 2H Q2: (a) expand and simplify a product of two linear brackets (x + p)(x − q); (b) solve a linear
 * equation with the unknown on both sides, a + bx = cx − d, whose solution is a positive whole number.
 * Difficulty kept, part (a): both brackets are x plus or minus a single digit, the first a plus and the second
 * a minus (both 3 to 9), the minus number larger by 2 to 5, so the simplified x term is negative and never ±x or 0, and the number
 * term is negative (p × q from a times table).
 * Part (b): the constant a is on the left and added first, the right side is "cx − d"; b and c are positive single
 * digits with c larger by 2 to 6 (so the x terms collect on the right and a division is still needed); a and d are
 * two-digit numbers from 10 to 40; x = (a + d)/(c − b) is a whole number from 3 to 12. Three steps every time: collect
 * x terms, collect numbers, divide.
 */
import type { ExamMaker } from "../../maker";
import { m, mul, lin, polyText, at, agreesAt } from "../../../families/a13-helpers";

/** (a): (x + p)(x − q). (b): a + bx = cx − d with solution x. */
type V = { p: number; q: number; a: number; b: number; c: number; d: number };

const xOf = (v: V) => (v.a + v.d) / (v.c - v.b);

function rules(v: V): string[] {
  const out: string[] = [];
  const all = [v.p, v.q, v.a, v.b, v.c, v.d];
  if (all.some((n) => !Number.isInteger(n))) out.push("Every value is a whole number.");
  if (v.p < 3 || v.p > 9 || v.q < 3 || v.q > 9) out.push("The bracket numbers are single digits from 3 to 9.");
  if (v.q - v.p < 2 || v.q - v.p > 5) out.push("The subtracted number is 2 to 5 more than the added one (x term negative, not ±x).");
  if (v.b < 2 || v.c > 9) out.push("The x coefficients are single digits, the smaller at least 2.");
  if (v.c - v.b < 2 || v.c - v.b > 6) out.push("The right-hand x coefficient is 2 to 6 more than the left.");
  if (v.a < 10 || v.a > 40 || v.d < 10 || v.d > 40) out.push("Both constants are two-digit numbers from 10 to 40.");
  if (v.a === v.d) out.push("The two constants differ.");
  const x = xOf(v);
  if (!Number.isInteger(x) || x < 3 || x > 12) out.push("The solution is a whole number from 3 to 12.");
  if (x === v.b || x === v.c) out.push("The solution is not one of the coefficients.");
  return out;
}

/** Every equation a + bx = cx − d that keeps the rules, by its solution. */
const EQUATIONS = new Map<number, { a: number; b: number; c: number; d: number }[]>();
for (let b = 2; b <= 7; b++)
  for (let c = b + 2; c <= 9; c++)
    for (let a = 10; a <= 40; a++)
      for (let d = 10; d <= 40; d++) {
        const v = { p: 3, q: 5, a, b, c, d };
        if (!rules(v).length) EQUATIONS.set(xOf(v), [...(EQUATIONS.get(xOf(v)) ?? []), { a, b, c, d }]);
      }
const SOLUTIONS = [...EQUATIONS.keys()].filter((x) => x !== 8).sort((s, t) => s - t);

const expansion = (v: V) => polyText([-v.p * v.q, v.p - v.q, 1]);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q2",
  version: 1,
  title: "Expand (x + p)(x − q); solve a linear equation with x on both sides",
  draw(r) {
    const p = r.int(3, 7);
    const q = r.int(p + 2, Math.min(9, p + 5));
    // Never the exam's published answers: no (x + 7)(x − 9), never x = 8. The solution is drawn first so every
    // solution from 3 to 12 is equally likely, then an equation that gives it.
    if (p === 7 && q === 9) return null;
    const x = r.pick(SOLUTIONS);
    const e = r.pick(EQUATIONS.get(x) ?? []);
    if (!e) return null;
    const v = { p, q, ...e };
    return rules(v).length ? null : v;
  },
  problems: rules,
  answers: (v) => ({ "2a": m(expansion(v)), "2b": String(xOf(v)) }),
  // Second ways: (a) multiply the brackets term by term as polynomials and test the result at several x;
  // (b) search the whole numbers for the one that balances both sides.
  checks(v) {
    const prod = mul(lin(1, v.p), lin(1, -v.q));
    const text = polyText(prod);
    const ok = agreesAt(text, "x", (x) => (x + v.p) * (x - v.q)) && at(prod, 2) === (2 + v.p) * (2 - v.q);
    let sol = "no whole-number solution";
    for (let x = -100; x <= 100; x++) if (v.a + v.b * x === v.c * x - v.d) sol = String(x);
    return { "2a": ok ? m(text) : "expansion disagrees", "2b": sol };
  },
  key: (v) => `${v.p},${v.q}|${v.a},${v.b},${v.c},${v.d}`,
  features: (v) => {
    const x = xOf(v);
    return {
      aForm: "(x + p)(x − q), x coefficients 1",
      aSigns: v.q > v.p ? "x term negative, number term negative" : "other",
      aMiddle: v.q - v.p >= 2 ? "middle coefficient not ±1 or 0" : "other",
      aDigits: v.p >= 3 && v.q <= 9 ? "single digits" : "other",
      bForm: "a + bx = cx − d",
      bCoefficients: v.b >= 2 && v.c <= 9 && v.c - v.b >= 2 ? "positive single digits, right larger, divide needed" : "other",
      bConstants: v.a >= 10 && v.a <= 40 && v.d >= 10 && v.d <= 40 ? "two-digit" : "other",
      bAnswer: Number.isInteger(x) && x >= 3 && x <= 12 ? "positive whole number" : "other",
      help: "none",
    };
  },
  slots(v) {
    const k = v.c - v.b, sum = v.a + v.d;
    return {
      brackets: m(`(x + ${v.p})(x - ${v.q})`),
      equation: m(`${v.a} + ${v.b}x = ${v.c}x - ${v.d}`),
      expansion: m(expansion(v)),
      fourTerms: m(`x^2 - ${v.q}x + ${v.p}x - ${v.p * v.q}`),
      threeA: m(polyText([0, v.p - v.q, 1])),
      threeB: m(`${polyText([0, v.p - v.q])} - ${v.p * v.q}`),
      stepB: m(`${v.a} = ${k}x - ${v.d}`),
      stepC: m(`${v.a} - ${k}x = -${v.d}`),
      stepD: m(`${sum} + ${v.b}x = ${v.c}x`),
      stepA: m(`${v.b}x = ${v.c}x - ${sum}`),
      bx: m(`${v.b}x`),
      cx: m(`${v.c}x`),
      d: v.d,
      a: v.a,
      isolated: m(`${sum} = ${k}x`),
      x: String(xOf(v)),
    };
  },
};
export default maker;
