/**
 * June 2024 3H Q10: bag A holds two colours of counter in a given ratio p : q; bag B holds two other colours and has a
 * unit fraction 1/m of bag A's counters. Given x counters of one bag-A colour, pupils show algebraically that the two
 * bags together hold kx counters.
 * Difficulty kept: a ratio p : q in its simplest form with both parts from 2 to 12 and the first smaller; x is one of the
 * two parts (G), which does not divide p + q, so bag A is a genuine fraction of x ((p + q)x/G); bag B is a unit
 * fraction (a half to a fifth) of bag A and is also a non-whole multiple of x; the total is a whole multiple kx
 * (k ≥ 2). So every variant needs the same three steps with algebraic fractions (other colour, bag B, add) and lands on
 * a whole multiple of x, exactly as the exam does. Only 12 sets of numbers keep all of this (see minVariants).
 */
import type { ExamMaker } from "../../maker";
import { add, div, equals, frac, isWhole, mul, type Fraction } from "../../../engine/fraction";

/** Ratio p : q (first : second colour of bag A), which part is x, bag B = bag A ÷ m, and the four colours. */
type V = { p: number; q: number; given: "first" | "second"; m: number; colours: string[] };

const COLOURS = ["red", "yellow", "green", "blue", "white", "black", "orange", "purple", "pink"];
const FRACTION_WORDS: Record<number, string> = { 2: "half", 3: "a third of", 4: "a quarter of", 5: "a fifth of" };

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const givenPart = (v: V) => (v.given === "first" ? v.p : v.q);
const otherPart = (v: V) => (v.given === "first" ? v.q : v.p);
/** Bag A as a multiple of x. */
const bagA = (v: V) => frac(v.p + v.q, givenPart(v));
/** Bag B as a multiple of x. */
const bagB = (v: V) => div(bagA(v), frac(v.m));
const total = (v: V) => add(bagA(v), bagB(v));

/** A multiple of x as card text: "4*x*", "*x*", or a stacked fraction "{5x/3}". */
const ofX = (f: Fraction) => (isWhole(f) ? (f.n === 1 ? "*x*" : `${f.n}*x*`) : f.n === 1 ? `{x/${f.d}}` : `{${f.n}x/${f.d}}`);

/** Every set of numbers that keeps the exam's difficulty (the exam's own included). */
function allNumbers(): Omit<V, "colours">[] {
  const out: Omit<V, "colours">[] = [];
  for (let p = 2; p <= 12; p++)
    for (let q = p + 1; q <= 12; q++)
      for (const given of ["first", "second"] as const)
        for (let m = 2; m <= 5; m++) {
          const v = { p, q, given, m, colours: [] };
          if (numberProblems(v).length === 0) out.push({ p, q, given, m });
        }
  return out;
}

function numberProblems(v: V): string[] {
  const out: string[] = [];
  if (![v.p, v.q].every((n) => Number.isInteger(n) && n >= 2 && n <= 12)) return ["A ratio part is not a whole number from 2 to 12."];
  if (v.p >= v.q) out.push("The first ratio part is not the smaller.");
  if (gcd(v.p, v.q) !== 1) out.push("The ratio is not in its simplest form.");
  if (!(v.m in FRACTION_WORDS)) return [...out, "Bag B is not a half, a third, a quarter or a fifth of bag A."];
  if (isWhole(bagA(v))) out.push("Bag A is a whole multiple of x (no fraction to handle).");
  if (isWhole(bagB(v))) out.push("Bag B is a whole multiple of x (no fraction to handle).");
  const t = total(v);
  if (!isWhole(t) || t.n < 2) out.push("The total is not a whole multiple of x, at least 2x.");
  return out;
}

const NUMBERS = allNumbers();

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q10",
  version: 1,
  title: "Two bags of counters: ratio and a fraction, show the total in x",
  // Only 12 sets of numbers keep the difficulty (11 besides the exam's), so the check asks for 10.
  minVariants: 10,
  // Totals 2x to 7x; 3x comes from three of the eleven sets.
  maxAnswerShare: 0.3,
  draw(r) {
    const n = r.pick(NUMBERS);
    return { ...n, colours: r.shuffle(COLOURS).slice(0, 4) };
  },
  problems(v) {
    const out = numberProblems(v);
    if (v.colours.length !== 4 || new Set(v.colours).size !== 4 || !v.colours.every((c) => COLOURS.includes(c))) {
      out.push("The bags do not use four different colours from the list.");
    }
    return out;
  },
  answers(v) {
    // Bag A = (p + q)x / G, bag B = bag A / m; add.
    const t = total(v);
    return { "10": `${t.n}x` };
  },
  checks(v) {
    // Second way, with one share s: bag A is (p + q)s, bag B is (p + q)s / m; the given colour is Gs = x.
    const shares = add(frac(v.p + v.q), frac(v.p + v.q, v.m));
    const k = mul(shares, frac(1, givenPart(v)));
    if (!equals(k, total(v))) return { "10": "the share method disagrees" };
    return { "10": isWhole(k) ? `${k.n}x` : "not whole" };
  },
  key: (v) => `${v.p}:${v.q}|${v.given}|${v.m}`,
  features: (v) => ({
    ratio: v.p < v.q && gcd(v.p, v.q) === 1 && v.p >= 2 && v.q <= 12 ? "simplest form, parts 2 to 12, first smaller" : "other",
    bagA: isWhole(bagA(v)) ? "whole multiple of x" : "fraction of x",
    bagB: isWhole(bagB(v)) ? "whole multiple of x" : "fraction of x",
    fraction: v.m in FRACTION_WORDS ? "unit fraction, a half to a fifth" : "other",
    total: isWhole(total(v)) && total(v).n >= 2 ? "whole multiple of x, at least 2x" : "other",
  }),
  slots(v) {
    const [a1, a2, b1, b2] = v.colours;
    const G = givenPart(v), O = otherPart(v), s = v.p + v.q;
    const t = total(v);
    const shareB = s / v.m; // whole: m divides p + q whenever the total is whole
    return {
      p: v.p,
      q: v.q,
      a1,
      a2,
      b1,
      b2,
      givenColour: v.given === "first" ? a1 : a2,
      otherColour: v.given === "first" ? a2 : a1,
      fractionWords: FRACTION_WORDS[v.m],
      m: v.m,
      G,
      O,
      s,
      other: ofX(frac(O, G)),
      bagA: ofX(bagA(v)),
      bagB: ofX(bagB(v)),
      k: t.n,
      total: ofX(t),
      shareG: `${G}*y*`,
      shareO: `${O}*y*`,
      shareP: `${v.p}*y*`,
      shareQ: `${v.q}*y*`,
      shareB: shareB === 1 ? "*y*" : `${shareB}*y*`,
      shareAll: `${s + shareB}*y*`,
    };
  },
};
export default maker;
