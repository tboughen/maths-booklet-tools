/**
 * June 2026 2H Q14 (calculator): solve a quadratic given as a x^2 = c − b x (a, b, c positive whole numbers), giving
 * both solutions to 3 significant figures. Pupils rearrange to a x^2 + b x − c = 0 and use the formula (or complete
 * the square); no help is given.
 * Difficulty kept: the same arrangement (x^2 term alone on the left, number then x term on the right, so two terms
 * move and c turns negative); a from 3 to 9 (never 1), b from 2 to 9, c from 3 to 12, all different, no common
 * factor; the discriminant b^2 + 4ac is not a square (irrational roots, so a calculator and rounding are needed); one
 * root between 0.1 and 1 (3 s.f. is three decimal places, as 0.797) and one between −10 and −1 (two decimal places,
 * as −1.46); neither rounding is borderline (the digit after the cut is never 4.5 to 5.5 tenths away) and neither
 * rounded answer ends in 0 (no "keep the zero" trap the exam does not set).
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { frac, type Fraction } from "../../../engine/fraction";
import { MINUS, NB, gcdAll, m, signed } from "../../../families/a13-helpers";

/** a x^2 = c − b x. */
type V = { a: number; b: number; c: number };

const disc = (v: V) => v.b * v.b + 4 * v.a * v.c;
const isSquare = (n: number) => Number.isInteger(Math.sqrt(n));

/** First way: the quadratic formula on a x^2 + b x − c = 0. Returns [positive root, negative root]. */
const formulaRoots = (v: V): [number, number] => {
  const r = Math.sqrt(disc(v));
  return [(-v.b + r) / (2 * v.a), (-v.b - r) / (2 * v.a)];
};

/** Second way: bisection on f(x) = a x^2 + b x − c inside (0, 1) and (−10, −1), using only sign changes. */
const bisectRoots = (v: V): [number, number] | null => {
  const f = (x: number) => v.a * x * x + v.b * x - v.c;
  const find = (lo: number, hi: number) => {
    if (Math.sign(f(lo)) === Math.sign(f(hi))) return null;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      if (Math.sign(f(mid)) === Math.sign(f(lo))) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const p = find(0, 1), q = find(-10, -1);
  return p === null || q === null ? null : [p, q];
};

/** Decimal places for 3 s.f.: three for 0.1 to 1, two for 1 to 10 (in size). */
const places = (x: number) => (Math.abs(x) < 1 ? 3 : 2);
/** 3 s.f. by toPrecision (first way). */
const sf3 = (x: number) => {
  const s = Math.abs(x).toPrecision(3);
  return (x < 0 ? MINUS : "") + s;
};
/** 3 s.f. by scaling and rounding (second way). */
const round3 = (x: number) => {
  const k = places(x);
  const s = (Math.round(Math.abs(x) * 10 ** k) / 10 ** k).toFixed(k);
  return (x < 0 ? MINUS : "") + s;
};
/** The other end of the accepted range: the root to 2 s.f., trailing zeros dropped (as 0.8 for 0.797). */
const sf2 = (x: number) => (x < 0 ? MINUS : "") + String(Number(Math.abs(x).toPrecision(2)));
/** The accepted range for a root, smaller size first (as 0.797 to 0.8, −1.46 to −1.5). */
const rangeOf = (x: number) => {
  const ends = [sf3(x), sf2(x)];
  const size = (t: string) => Math.abs(Number(t.replace(MINUS, "-")));
  return size(ends[0]) <= size(ends[1]) ? `${ends[0]} to ${ends[1]}` : `${ends[1]} to ${ends[0]}`;
};
const answerOf = (p: string, q: string) => `${p} and ${q}`;

function rules(v: V): string[] {
  const out: string[] = [];
  const { a, b, c } = v;
  if (![a, b, c].every(Number.isInteger)) out.push("a, b and c are whole numbers.");
  if (a < 3 || a > 9) out.push("The x^2 coefficient is from 3 to 9.");
  if (b < 2 || b > 9) out.push("The x coefficient is from 2 to 9.");
  if (c < 3 || c > 12) out.push("The number is from 3 to 12.");
  if (new Set([a, b, c]).size !== 3) out.push("a, b and c are all different.");
  if (gcdAll([a, b, c]) !== 1) out.push("a, b and c have no common factor (nothing to divide out first).");
  if (isSquare(disc(v))) out.push("The discriminant is not a square (the roots are irrational).");
  if (out.length) return out;
  const [p, q] = formulaRoots(v);
  if (!(p >= 0.1 && p < 0.995)) out.push("The positive root is between 0.1 and 1 (3 s.f. is three decimal places).");
  if (!(q <= -1.005 && q > -9.95)) out.push("The negative root is between −10 and −1 (3 s.f. is two decimal places).");
  for (const x of [p, q]) {
    const t = Math.abs(x) * 10 ** places(x);
    const f = t - Math.floor(t);
    if (Math.abs(f - 0.5) < 0.05) out.push(`The root ${x} is close to a rounding boundary.`);
    if (round3(x).endsWith("0")) out.push(`The root ${x} rounds to an answer ending in 0.`);
  }
  return out;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q14",
  version: 1,
  title: "Rearrange and solve a quadratic with the formula, answers to 3 s.f.",
  draw: (r) => ({ a: r.int(3, 9), b: r.int(2, 9), c: r.int(3, 12) }),
  problems: rules,
  answers(v) {
    const [p, q] = formulaRoots(v);
    return { "14": answerOf(sf3(p), sf3(q)) };
  },
  checks(v) {
    const roots = bisectRoots(v);
    if (!roots) return { "14": "no sign change found" };
    return { "14": answerOf(round3(roots[0]), round3(roots[1])) };
  },
  key: (v) => `${v.a},${v.b},${v.c}`,
  features(v): Features {
    const [p, q] = formulaRoots(v);
    return {
      form: "a x^2 = c − b x, two terms to move",
      leading: v.a >= 3 && v.a <= 9 ? "3 to 9" : "other",
      discriminant: isSquare(disc(v)) ? "square" : "not a square",
      positiveRoot: p >= 0.1 && p < 1 ? "0.1 to 1, three decimal places" : "other",
      negativeRoot: q < -1 && q > -10 ? "−10 to −1, two decimal places" : "other",
      accuracy: "3 s.f.",
      help: "none",
    };
  },
  slots(v) {
    const { a, b, c } = v;
    const D = disc(v);
    const [p, q] = formulaRoots(v);
    const half: Fraction = frac(b, 2 * a);
    const under: Fraction = frac(D, 4 * a * a);
    const ft = (f: Fraction) => (f.d === 1 ? String(f.n) : `${f.n}/${f.d}`);
    return {
      eq: m(`${a}x^2 = ${c} - ${b}x`),
      zero: `${m(`${a}x^2 + ${b}x - ${c}`)} (= 0)`,
      zeroNeg: `${m(`-${a}x^2 - ${b}x + ${c}`)} (= 0)`,
      formula: `(${MINUS}${b} ± √(${b}^2 − 4${NB}×${NB}${a}${NB}×${NB}(${signed(-c)})))/(2${NB}×${NB}${a})`,
      simplified: `(${MINUS}${b} ± √${D})/${2 * a}`,
      square: `±√(${ft(under)}) − ${ft(half)}`,
      p: sf3(p),
      q: sf3(q),
      pRange: rangeOf(p),
      qRange: rangeOf(q),
      answer: answerOf(sf3(p), sf3(q)),
    };
  },
};
export default maker;
