/**
 * June 2026 1H Q13: write a recurring decimal with one digit before a two-digit repeat (0.c then de recurring) as a
 * fraction, showing the working.
 * Difficulty kept: always one non-recurring digit then a two-digit repeat, so the method is 1000x − 10x (or 100x − x
 * with a terminating difference), as in the exam; the digits c, d, e are non-zero and all different (as 3, 4, 6), and
 * the answer (cde − c)/990 is already in lowest terms, as the exam's is, so no cancelling step appears or disappears.
 * Until the card renderer prints recurring dots, the decimal is written out with repeats and "...", which is easier than
 * dot notation (said in the record's notes).
 */
import type { ExamMaker } from "../../maker";
import { add, frac, type Fraction } from "../../../engine/fraction";

type V = { c: number; d: number; e: number };

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const numOf = (v: V) => 100 * v.c + 10 * v.d + v.e - v.c;
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const ok = (v: V) =>
  DIGITS.includes(v.c) && DIGITS.includes(v.d) && DIGITS.includes(v.e) &&
  new Set([v.c, v.d, v.e]).size === 3 && gcd(numOf(v), 990) === 1;

/** Every allowed value set except the exam's own (3, 4, 6). */
const POOL: V[] = [];
for (const c of DIGITS) for (const d of DIGITS) for (const e of DIGITS) {
  const v = { c, d, e };
  if (ok(v) && !(c === 3 && d === 4 && e === 6)) POOL.push(v);
}

/** The decimal's first `count` digits after the point: c, then d e repeated. */
const digits = (v: V, count: number) => Array.from({ length: count }, (_, i) => (i === 0 ? v.c : i % 2 === 1 ? v.d : v.e));

const fracText = (f: Fraction) => `{${f.n}/${f.d}}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q13",
  version: 1,
  title: "Recurring decimal with one digit before a two-digit repeat to a fraction",
  draw: (r) => ({ ...r.pick(POOL) }),
  problems(v) {
    const out: string[] = [];
    if (![v.c, v.d, v.e].every((x) => DIGITS.includes(x))) out.push("A digit is not 1 to 9.");
    if (new Set([v.c, v.d, v.e]).size !== 3) out.push("The digits are not all different (the repeat could start earlier or be one digit).");
    if (gcd(numOf(v), 990) !== 1) out.push("The fraction over 990 would cancel.");
    return out;
  },
  answers(v) {
    // 1000x − 10x: the two printed multiples subtract to the whole number cde − c, over 990.
    return { "13": fracText(frac(numOf(v), 990)) };
  },
  checks(v) {
    // Second way: the decimal is c/10 plus the repeat de/99 shifted one place (de/990), added exactly; and a cross-check
    // that the long division of the answer gives the decimal's own digits.
    const f = add(frac(v.c, 10), frac(10 * v.d + v.e, 990));
    let r = f.n % f.d;
    const got: number[] = [];
    for (let i = 0; i < 9; i++) { r *= 10; got.push(Math.floor(r / f.d)); r %= f.d; }
    if (got.join("") !== digits(v, 9).join("")) return { "13": "digits mismatch" };
    return { "13": fracText(f) };
  },
  key: (v) => `${v.c}${v.d}${v.e}`,
  features(v) {
    const n = numOf(v);
    return {
      form: "0.c then a two-digit repeat",
      digits: new Set([v.c, v.d, v.e]).size === 3 && [v.c, v.d, v.e].every((x) => x >= 1 && x <= 9) ? "three different non-zero digits" : "other",
      answer: gcd(n, 990) === 1 ? "over 990, lowest terms" : "cancels",
    };
  },
  slots(v) {
    const de = `${v.d}${v.e}`;
    const n = numOf(v);
    return {
      dec: `0.${v.c}${de}${de}${de}...`,
      x10: `${v.c}.${de}${de}${de}...`,
      x100: `${v.c}${v.d}.${v.e}${v.d}${v.e}${v.d}...`,
      x1000: `${v.c}${de}.${de}${de}...`,
      cde: `${v.c}${de}`,
      c: String(v.c),
      num: String(n),
      diff100: (n / 10).toFixed(1),
      answer: fracText(frac(n, 990)),
    };
  },
};
export default maker;
