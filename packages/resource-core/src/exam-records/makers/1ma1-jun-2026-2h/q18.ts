/**
 * June 2026 2H Q18: show that 1/(d1·x) − n/(d2·x) + k can be written as one fraction (ax − b)/(cx) with a, b and c
 * integers (a "show that": the target form is given, the values of a, b and c are not).
 * Difficulty kept: the first fraction is always a unit fraction over d1·x and the second is n over d2·x, with d1 and d2
 * different, coprime, both 2 to 7, so the common denominator is their product c (a two-digit number, 10 to 30) and both
 * fractions need converting; the second fraction is in its lowest terms; the whole number k (2 to 5) also has to go over
 * cx; the constant term comes out negative (so the result fits the "ax − b" form with b > 0); a = kc and b are two-digit;
 * b and c share no factor, so the result is already in its simplest form with no cancelling. Always three conversions
 * then one subtraction: the same three method steps as the exam. No variant gives the exam's result.
 */
import { add, equals, frac, mul, sub } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

/** d1, d2: the numbers in the two denominators; n: the second numerator (the first is 1); k: the whole number added. */
type V = { d1: number; d2: number; n: number; k: number };

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const EXAM = "{24x − 17/12x}";

/** First way: convert each term over d1·d2·x and combine the numerators. */
function combine(v: V) {
  const c = v.d1 * v.d2;
  const t1 = v.d2; // 1 × d2
  const t2 = v.n * v.d1;
  const a = v.k * c;
  return { a, b: t2 - t1, c, t1, t2 };
}

/**
 * Second way: the fraction parts' sum 1/d1 − n/d2 as an exact fraction gives −b/c (in lowest terms, when b and c share
 * no factor), and k = kc/c gives a; then check (ax − b)/(cx) against the original expression at many values of x.
 */
function byFractions(v: V) {
  const rest = sub(frac(1, v.d1), frac(v.n, v.d2));
  const c = rest.d, b = -rest.n, a = v.k * c;
  for (let x = 1; x <= 12; x++) {
    const original = add(sub(frac(1, v.d1 * x), frac(v.n, v.d2 * x)), frac(v.k));
    const form = frac(a * x - b, c * x);
    if (!equals(original, form)) return null;
  }
  if (!equals(mul(frac(a), frac(1, c)), frac(v.k))) return null;
  return { a, b, c };
}

const form = (a: number, b: number, c: number) => `{${a}x − ${b}/${c}x}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q18",
  version: 1,
  title: "Show that two algebraic fractions and a whole number make one fraction (ax − b)/cx",
  draw(r) {
    for (let i = 0; i < 2000; i++) {
      const v: V = { d1: r.int(2, 7), d2: r.int(2, 7), n: r.int(2, 9), k: r.int(2, 5) };
      if (!maker.problems(v).length) return v;
    }
    return null;
  },
  problems(v) {
    const out: string[] = [];
    if (![v.d1, v.d2, v.n, v.k].every(Number.isInteger)) out.push("All the values are whole numbers.");
    if (v.d1 < 2 || v.d1 > 7 || v.d2 < 2 || v.d2 > 7) out.push("Both denominator numbers are 2 to 7.");
    if (v.d1 === v.d2 || gcd(v.d1, v.d2) !== 1) out.push("The denominator numbers are different and share no factor, so the common denominator is their product.");
    const { a, b, c } = combine(v);
    if (c < 10 || c > 30) out.push("The common denominator number is 10 to 30.");
    if (v.n < 2 || v.n > 9) out.push("The second numerator is 2 to 9.");
    if (gcd(v.n, v.d2) !== 1) out.push("The second fraction is in its lowest terms.");
    if (v.k < 2 || v.k > 5) out.push("The whole number added is 2 to 5.");
    if (b <= 0) out.push("The constant term is negative, so the result has the form ax − b with b positive.");
    if (b < 10 || b > 99) out.push("b is a two-digit number.");
    if (a < 10 || a > 99) out.push("a is a two-digit number.");
    if (b > 0 && gcd(b, c) !== 1) out.push("b and c share no factor, so the result needs no cancelling.");
    const isExam = v.d1 === 4 && v.d2 === 3 && v.n === 5 && v.k === 2;
    if (!isExam && form(a, b, c) === EXAM) out.push("The result is the exam's own result.");
    return out;
  },
  answers(v) {
    const { a, b, c } = combine(v);
    return { "18": form(a, b, c) };
  },
  checks(v) {
    const r = byFractions(v);
    return { "18": r ? form(r.a, r.b, r.c) : "no single fraction" };
  },
  key: (v) => `${v.d1}|${v.d2}|${v.n}|${v.k}`,
  features(v) {
    const { a, b, c } = combine(v);
    return {
      firstFraction: "unit fraction over a number times x",
      denominators: v.d1 !== v.d2 && gcd(v.d1, v.d2) === 1 && c >= 10 && c <= 30 ? "coprime, product 10 to 30" : "other",
      secondFraction: v.n >= 2 && gcd(v.n, v.d2) === 1 ? "non-unit, lowest terms" : "other",
      wholeNumber: v.k >= 2 && v.k <= 5 ? "2 to 5" : "other",
      constant: b > 0 ? "negative" : "other",
      sizes: a >= 10 && a <= 99 && b >= 10 && b <= 99 ? "a and b two-digit" : "other",
      simplest: b > 0 && gcd(b, c) === 1 ? "no cancelling" : "other",
      steps: "three conversions, then combine",
    };
  },
  slots(v) {
    const { a, b, c, t1, t2 } = combine(v);
    return {
      d1: v.d1,
      d2: v.d2,
      n: v.n,
      k: v.k,
      a,
      b,
      c,
      t1,
      t2,
      f1: `{1/${v.d1}x}`,
      f2: `{${v.n}/${v.d2}x}`,
      c1: `{1 × ${v.d2}/${v.d1}x × ${v.d2}}`,
      c2: `{${v.n} × ${v.d1}/${v.d2}x × ${v.d1}}`,
      c3: `{${v.k} × ${c}x/1 × ${c}x}`,
      e1: `{${t1}/${c}x}`,
      e2: `{${t2}/${c}x}`,
      e3: `{${a}x/${c}x}`,
      neg: `−{${b}/${c}x}`,
      result: form(a, b, c),
    };
  },
};
export default maker;
