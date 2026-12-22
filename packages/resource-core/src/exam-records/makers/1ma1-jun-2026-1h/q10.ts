/**
 * June 2026 1H Q10: a set of things comes in three kinds in the ratio a : b : c. All of the first kind have some
 * feature, p% of the second kind have it and m/n of the third kind have it. Find the fraction of all of them that
 * have it.
 * Difficulty kept: the ratio is three different numbers 2 to 9 in simplest form with a total of exactly 12 (as the
 * exam's 4 : 3 : 5), so the three shares a/12, (p/100)(b/12) and (m/n)(c/12) meet over a common denominator of
 * exactly 60; the percentage a multiple of 10 (not 50) whose share of b parts is a one-place decimal (as 60% of 3 =
 * 1.8); the fraction a non-unit fraction in lowest terms whose share of c parts is whole (as 2/5 of 5 = 2); the
 * answer a proper fraction. Four marks, the same three process steps. The exam's numbers and its answer are never drawn.
 */
import type { Features } from "../../../engine/family";
import { add, answerText, frac, mul, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { name: number; thing: number; a: number; b: number; c: number; p: number; m: number; n: number };

const NAMES = ["Aaran", "Bethan", "Callum", "Deepa", "Ewan", "Farah", "Gareth", "Isla", "Jamal", "Keira", "Luca", "Maya", "Niall", "Orla", "Rohan", "Zara"] as const;
// Flat things that come in square, circular and triangular shapes; plural nouns.
const THINGS = ["cards", "tiles", "stickers", "badges", "coasters", "counters"] as const;

const T = 12;
const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : Math.abs(x));
const lcm = (x: number, y: number) => (x / gcd(x, y)) * y;
const isInt = Number.isInteger;

/** The three shares of the whole, as fractions. */
const shares = (v: V): [Fraction, Fraction, Fraction] => [
  frac(v.a, v.a + v.b + v.c),
  mul(frac(v.p, 100), frac(v.b, v.a + v.b + v.c)),
  mul(frac(v.m, v.n), frac(v.c, v.a + v.b + v.c)),
];
const commonDen = (v: V) => shares(v).reduce((d, f) => lcm(d, f.d), 1);
/** First way: add the three shares exactly. */
const total = (v: V) => shares(v).reduce((s, f) => add(s, f), frac(0));
/** A count times 10 as a decimal with at most one place, "1.8" or "2". */
const dec10 = (t: number) => (t % 10 ? `${Math.floor(t / 10)}.${t % 10}` : String(t / 10));

function problems(v: V): string[] {
  const out: string[] = [];
  if (!(isInt(v.name) && v.name >= 0 && v.name < NAMES.length)) out.push("The name is not one of the list.");
  if (!(isInt(v.thing) && v.thing >= 0 && v.thing < THINGS.length)) out.push("The things are not one of the list.");
  for (const k of ["a", "b", "c"] as const) if (!(isInt(v[k]) && v[k] >= 2 && v[k] <= 9)) out.push(`The ratio number ${k} is not a whole number 2 to 9.`);
  if (out.length) return out;
  if (v.a === v.b || v.b === v.c || v.a === v.c) out.push("The ratio numbers are not all different.");
  if (gcd(gcd(v.a, v.b), v.c) !== 1) out.push("The ratio is not in its simplest form.");
  if (v.a + v.b + v.c !== T) out.push("The ratio's parts do not total 12.");
  if (!(isInt(v.p) && v.p % 10 === 0 && v.p >= 20 && v.p <= 90 && v.p !== 50)) out.push("The percentage is not a multiple of 10 from 20 to 90 (not 50).");
  else if ((v.b * v.p) % 100 === 0) out.push("The percentage of the second ratio number is whole, not a one-place decimal.");
  if (!(isInt(v.m) && isInt(v.n) && v.n >= 3 && v.n <= 5 && v.m >= 2 && v.m < v.n && gcd(v.m, v.n) === 1))
    out.push("The fraction is not a non-unit proper fraction in lowest terms with denominator 3, 4 or 5.");
  else if (v.c % v.n) out.push("The fraction of the third ratio number is not whole.");
  if (out.length) return out;
  if (commonDen(v) !== 60) out.push("The three shares do not have a lowest common denominator of 60.");
  const f = total(v);
  if (!(f.n > 1 && f.n < f.d)) out.push("The answer is not a proper fraction with a numerator above 1.");
  return out;
}

/** Every number set the rules allow except the exam's own numbers and any giving its answer (13/20), for drawing evenly. */
const ALL: V[] = [];
for (let a = 2; a <= 9; a++)
  for (let b = 2; b <= 9; b++) {
    const c = T - a - b;
    for (let p = 20; p <= 90; p += 10)
      for (let n = 3; n <= 5; n++)
        for (let m = 2; m < n; m++) {
          const v = { name: 0, thing: 0, a, b, c, p, m, n };
          const exam = a === 4 && b === 3 && p === 60 && m === 2 && n === 5;
          const f = problems(v).length ? null : total(v);
          if (!exam && f && !(f.n === 13 && f.d === 20)) ALL.push(v);
        }
  }

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q10",
  version: 1,
  title: "A three-part ratio with a percentage and a fraction of the parts",
  draw: (r) => ({ ...r.pick(ALL), name: r.int(0, NAMES.length - 1), thing: r.int(0, THINGS.length - 1) }),
  problems,
  // First way: each kind's share of the whole as an exact fraction, added.
  answers: (v) => ({ "10": answerText(total(v)) }),
  // Second way: take 10n things in each ratio part, count how many have the feature in whole numbers, over the total.
  checks: (v) => {
    const k = 10 * v.n;
    const all = (v.a + v.b + v.c) * k;
    const have = v.a * k + (v.b * k * v.p) / 100 + (v.c * k * v.m) / v.n;
    return { "10": isInt(have) ? answerText(frac(have, all)) : `not whole (${have})` };
  },
  key: (v) => `${v.name}|${v.thing}|${v.a}:${v.b}:${v.c}|${v.p}|${v.m}/${v.n}`,
  features: (v): Features => {
    const s = v.a + v.b + v.c;
    const f = total(v);
    return {
      ratio: v.a !== v.b && v.b !== v.c && v.a !== v.c && gcd(gcd(v.a, v.b), v.c) === 1 ? "three different, simplest form" : "other",
      ratioTotal: s,
      percent: v.p % 10 === 0 && v.p !== 50 && (v.b * v.p) % 100 !== 0 ? "multiple of 10, decimal share" : "other",
      fraction: v.m >= 2 && gcd(v.m, v.n) === 1 && v.c % v.n === 0 ? "non-unit, whole share" : "other",
      commonDenominator: commonDen(v),
      answer: f.n > 1 && f.n < f.d ? "proper fraction" : "other",
    };
  },
  slots: (v) => {
    const [fa, fb, fc] = shares(v);
    const D = commonDen(v);
    const f = total(v);
    const bShare10 = (v.b * v.p) / 10; // ten times p% of b
    const cShare = (v.c * v.m) / v.n;
    const sum10 = v.a * 10 + bShare10 + cShare * 10;
    return {
      name: NAMES[v.name], things: THINGS[v.thing],
      a: v.a, b: v.b, c: v.c, p: v.p, frac: `{${v.m}/${v.n}}`, T,
      fa: answerText(fa), fb: answerText(fb), fc: answerText(fc),
      fa60: `{${(fa.n * D) / fa.d}/${D}}`, fb60: `{${(fb.n * D) / fb.d}/${D}}`, fc60: `{${(fc.n * D) / fc.d}/${D}}`,
      aT: `{${v.a}/${T}}`, sum120: `{${sum10}/${T * 10}}`,
      bShare: dec10(bShare10), cShare, sum: dec10(sum10),
      answer: answerText(f),
    };
  },
};

export default maker;
