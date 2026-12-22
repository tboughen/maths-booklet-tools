/**
 * June 2024 2H Q4: a bag holds objects of only three colours. The number of the third colour and the probability of
 * taking one of that colour are given; the other two colours are in a given ratio. Find how many of the first colour.
 * Steps: total = count ÷ probability; the rest = total − count; share the rest in a : b; take the first share.
 * Difficulty kept: the probability a two-decimal-place number 0.11 to 0.29 (hundredths digit not 0, as 0.16; never
 * 0.25, a quarter, which makes the division and 1 − p far easier than the exam's 0.16); the
 * total 120 to 300 and never whole hundreds (so the division is not read off at sight, as 150); the known count 10 to
 * 60; the ratio a : b in simplest form with a > b, both 2 to 9 and 5 to 15 parts in all (as 5 : 4); each part a whole
 * number 5 to 30; the question asks for the first colour of the ratio. Four marks, the same three process steps.
 * The exam's own numbers are never drawn.
 */
import type { Features } from "../../../engine/family";
import { frac, mul, sub } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { name: number; thing: number; colours: number; y: number; k: number; a: number; b: number };

const NAMES = ["Mel", "Ravi", "Amira", "Tom", "Priya", "Ollie", "Megan", "Yusuf", "Chloe", "Dan", "Leah", "Sam", "Grace", "Ben", "Hana"] as const;
// [plural, singular]
const THINGS: readonly (readonly [string, string])[] = [
  ["discs", "disc"], ["counters", "counter"], ["beads", "bead"], ["balls", "ball"], ["cubes", "cube"], ["marbles", "marble"],
];
// [first colour (asked for), second colour, colour with the known count]
const COLOURS: readonly (readonly [string, string, string])[] = [
  ["red", "blue", "yellow"], ["green", "white", "black"], ["blue", "green", "red"], ["white", "red", "orange"],
  ["yellow", "purple", "green"], ["black", "yellow", "blue"],
];

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : Math.abs(x));
const total = (v: V) => (100 * v.y) / v.k;
const perPart = (v: V) => (total(v) - v.y) / (v.a + v.b);
const first = (v: V) => perPart(v) * v.a;

function problems(v: V): string[] {
  const out: string[] = [];
  const inList = (i: number, n: number) => Number.isInteger(i) && i >= 0 && i < n;
  if (!inList(v.name, NAMES.length)) out.push("The name is not one of the list.");
  if (!inList(v.thing, THINGS.length)) out.push("The objects are not one of the list.");
  if (!inList(v.colours, COLOURS.length)) out.push("The colours are not one of the list.");
  if (!(Number.isInteger(v.k) && v.k >= 11 && v.k <= 29 && v.k % 10 !== 0))
    out.push("The probability is not 0.11 to 0.29 with two decimal places.");
  else if (v.k === 25) out.push("The probability must not be 0.25 (a quarter is easier than the exam's 0.16).");
  if (!(Number.isInteger(v.y) && v.y >= 10 && v.y <= 60)) out.push("The known count is not 10 to 60.");
  if (!(Number.isInteger(v.a) && Number.isInteger(v.b) && v.b >= 2 && v.a > v.b && v.a <= 9 && gcd(v.a, v.b) === 1))
    out.push("The ratio is not a : b in simplest form with 9 ≥ a > b ≥ 2.");
  else if (v.a + v.b < 5 || v.a + v.b > 15) out.push("The ratio does not have 5 to 15 parts.");
  if (out.length) return out;
  const T = total(v);
  if (!Number.isInteger(T)) out.push("The total is not whole.");
  else {
    if (T < 120 || T > 300) out.push("The total is not 120 to 300.");
    if (T % 100 === 0) out.push("The total is a whole number of hundreds.");
    const p = perPart(v);
    if (!Number.isInteger(p)) out.push("The rest do not share exactly in the ratio.");
    else if (p < 5 || p > 30) out.push("One part of the ratio is not 5 to 30.");
  }
  return out;
}

const ALL: V[] = [];
for (let k = 11; k <= 29; k++)
  for (let y = 10; y <= 60; y++)
    for (let a = 3; a <= 9; a++)
      for (let b = 2; b < a; b++) {
        const v = { name: 0, thing: 0, colours: 0, y, k, a, b };
        const exam = y === 24 && k === 16 && a === 5 && b === 4;
        if (!exam && !problems(v).length) ALL.push(v);
      }
/** Grouped by answer so no answer dominates a class set. */
const BY_ANSWER = [...new Set(ALL.map(first))].map((x) => ALL.filter((v) => first(v) === x));

const pText = (k: number) => `0.${k}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q4",
  version: 2,
  title: "A probability gives the total, then share the rest in a ratio",
  draw: (r) => ({
    ...r.pick(r.pick(BY_ANSWER)),
    name: r.int(0, NAMES.length - 1),
    thing: r.int(0, THINGS.length - 1),
    colours: r.int(0, COLOURS.length - 1),
  }),
  problems,
  // First way: total from count ÷ probability, the rest shared in a : b.
  answers: (v) => ({ "4": String(first(v)) }),
  // Second way: P(first colour) = (1 − p) × a/(a + b), exactly, then times the total y ÷ p.
  checks: (v) => {
    const p = frac(v.k, 100);
    const pFirst = mul(sub(frac(1), p), frac(v.a, v.a + v.b));
    const n = mul(pFirst, mul(frac(v.y), frac(100, v.k)));
    return { "4": n.d === 1 ? String(n.n) : `not whole (${n.n}/${n.d})` };
  },
  key: (v) => `${v.name}|${v.thing}|${v.colours}|${v.y}|${v.k}|${v.a}:${v.b}`,
  features: (v): Features => {
    const T = total(v), p = perPart(v);
    return {
      probability: v.k >= 11 && v.k <= 29 && v.k % 10 && v.k !== 25 ? "two decimal places, 0.11 to 0.29, not 0.25" : "other",
      total: Number.isInteger(T) && T >= 120 && T <= 300 && T % 100 ? "whole, 120 to 300, not whole hundreds" : "other",
      ratio: v.a > v.b && v.b >= 2 && v.a + v.b >= 5 && v.a + v.b <= 15 ? "a > b ≥ 2, 5 to 15 parts" : "other",
      perPart: Number.isInteger(p) && p >= 5 && p <= 30 ? "whole, 5 to 30" : "other",
      asked: "first term of the ratio",
      answer: Number.isInteger(first(v)) ? "whole number" : "other",
    };
  },
  slots: (v) => {
    const [c1, c2, c3] = COLOURS[v.colours];
    const [things, thing] = THINGS[v.thing];
    const T = total(v), R = T - v.y, p = perPart(v);
    const rest = frac(100 - v.k, 100);
    const pFirst = mul(rest, frac(v.a, v.a + v.b));
    return {
      name: NAMES[v.name], things, thing, c1, c2, c3,
      y: v.y, p: pText(v.k), a: v.a, b: v.b, s: v.a + v.b,
      T, R, part: p, ans: first(v), other: p * v.b,
      q: `0.${100 - v.k}`, qFrac: `{${rest.n}/${rest.d}}`,
      pFirst: `{${pFirst.n}/${pFirst.d}}`,
      // The probability of the first colour cut to 2 d.p. (the official "or better" decimal).
      pFirstDec: (Math.floor((100 * pFirst.n) / pFirst.d) / 100).toFixed(2),
      fracAns: `{${first(v)}/${T}}`,
    };
  },
};

export default maker;
