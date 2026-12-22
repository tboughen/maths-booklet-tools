/**
 * June 2024 2H Q6: three people share some things in a ratio a : b : c (the third person has the most). The third
 * person gives a non-unit fraction p/q of theirs to the first, then a "something and a half" percent (12½% or 37½%,
 * a whole number of eighths) of what is left to the second, and claims all three now have the same number. Decide
 * whether the claim is right, with figures for all three.
 * Difficulty kept: three-term ratio in simplest form, smallest share first (at most 9) and the giver's share largest,
 * total 15 to 75 parts; the fraction non-unit with bottom 5, 7, 11 or 13 (the exam's 7) and the giver's share two or
 * more lots of the bottom (the exam's 14 ÷ 7), so it gives a whole number of parts in two steps; what is left is a
 * multiple of 8, so the 12½% or 37½% gives whole parts; all final amounts whole.
 * The verdict is mixed: half the variants make the claim true (all three equal), half make it a near miss (exactly two
 * equal and the third one part away, the closest a false claim can be), so the decision always needs all three amounts
 * and the same four marks of work, and pupils cannot guess the verdict. A systematic search (first share up to 12,
 * up to 100 parts, any bottom up to 16, 12½/37½/62½/87½%) finds only these true sets with a non-unit fraction of two
 * or more lots: 1 : 6 : 14 (the exam), 1 : 18 : 44 with 5/11, 5 : 18 : 40 with 2/5 (both 12½%), 9 : 10 : 56 with 2/7
 * and 1 : 10 : 64 with 3/8 (both 37½%; the second left out because 3/8 and 37½% are the same fraction). The exam's
 * numbers are never drawn; names and things vary.
 */
import type { Features } from "../../../engine/family";
import { add, frac, mul, sub, equals, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { n1: number; n2: number; n3: number; thing: number; a: number; b: number; c: number; p: number; q: number; r: number };

// [name, possessive pronoun]
const NAMES: readonly (readonly [string, string])[] = [
  ["Andy", "his"], ["Luke", "his"], ["Tina", "her"], ["Amira", "her"], ["Ravi", "his"], ["Chloe", "her"],
  ["Sam", "their"], ["Priya", "her"], ["Tom", "his"], ["Megan", "her"], ["Yusuf", "his"], ["Grace", "her"],
  ["Dan", "his"], ["Leah", "her"], ["Kasim", "his"], ["Hana", "her"],
];
const THINGS = ["sweets", "stickers", "marbles", "beads", "football cards"] as const;
const PERCENTS = [1, 3] as const; // r eighths: 12½% and 37½%
const BOTTOMS = [5, 7, 11, 13];

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : Math.abs(x));
const given = (v: V) => (v.c * v.p) / v.q;
const left = (v: V) => v.c - given(v);
const toSecond = (v: V) => (left(v) * v.r) / 8;
/** Final parts: [first, second, giver]. */
const finals = (v: V) => [v.a + given(v), v.b + toSecond(v), left(v) - toSecond(v)];
const total = (v: V) => v.a + v.b + v.c;
const pctText = (r: number) => `${(r * 25 - 1) / 2}{1/2}`;
const pctNum = (r: number) => `${(r * 125) / 10}`;

function shape(f: number[]): "all equal" | "two equal, near" | "other" {
  const eq = Number(f[0] === f[1]) + Number(f[1] === f[2]) + Number(f[0] === f[2]);
  if (eq === 3) return "all equal";
  if (eq === 1 && Math.max(...f) - Math.min(...f) <= 1) return "two equal, near";
  return "other";
}

function verdict(v: V, f: number[]): string {
  const [x, y, z] = [NAMES[v.n1][0], NAMES[v.n2][0], NAMES[v.n3][0]];
  const T = total(v);
  return f[0] === f[1] && f[1] === f[2]
    ? `Yes: ${x}, ${y} and ${z} each have ${f[0]} of every ${T} ${THINGS[v.thing]}`
    : `No: ${x} has ${f[0]}, ${y} has ${f[1]} and ${z} has ${f[2]} of every ${T} ${THINGS[v.thing]}`;
}

function problems(v: V): string[] {
  const out: string[] = [];
  const names = [v.n1, v.n2, v.n3];
  if (!names.every((n) => Number.isInteger(n) && n >= 0 && n < NAMES.length) || new Set(names).size !== 3)
    out.push("The names are not three different names from the list.");
  if (!(Number.isInteger(v.thing) && v.thing >= 0 && v.thing < THINGS.length)) out.push("The things are not one of the list.");
  if (!(PERCENTS as readonly number[]).includes(v.r)) out.push("The percentage is not 12½% or 37½%.");
  if (![v.a, v.b, v.c, v.p, v.q].every((x) => Number.isInteger(x) && x > 0)) out.push("The ratio or fraction is not whole numbers.");
  if (out.length) return out;
  if (!(v.a < v.b && v.b < v.c)) out.push("The ratio is not smallest first with the giver's share largest.");
  if (gcd(gcd(v.a, v.b), v.c) !== 1) out.push("The ratio is not in its simplest form.");
  if (v.a > 9) out.push("The first share is more than 9.");
  if (total(v) < 15 || total(v) > 75) out.push("The ratio does not have 15 to 75 parts.");
  if (!BOTTOMS.includes(v.q) || v.p < 2 || v.p >= v.q || gcd(v.p, v.q) !== 1)
    out.push("The fraction is not a non-unit proper fraction in lowest terms with bottom 5, 7, 11 or 13.");
  if (v.c % v.q || v.c < 2 * v.q) out.push("The fraction of the giver's share is not whole, or the share is not at least two lots of the bottom.");
  else if (left(v) % 8) out.push("The percentage of what is left is not whole.");
  else if (shape(finals(v)) === "other") out.push("The final amounts are not all equal or two equal with the third one away.");
  return out;
}

const EXAM = { a: 1, b: 6, c: 14, p: 3, q: 7, r: 1 };
const isExam = (v: V) => v.a === EXAM.a && v.b === EXAM.b && v.c === EXAM.c && v.p === EXAM.p && v.q === EXAM.q && v.r === EXAM.r;
const ALL: V[] = [];
for (let a = 1; a <= 9; a++)
  for (let b = a + 1; b <= 74; b++)
    for (let c = b + 1; a + b + c <= 75; c++)
      for (const q of BOTTOMS)
        for (let p = 2; p < q; p++)
          for (const r of PERCENTS) {
            const v: V = { n1: 0, n2: 1, n3: 2, thing: 0, a, b, c, p, q, r };
            if (!problems(v).length) ALL.push(v);
          }
// The exam's own numbers are never drawn (whatever the names). True and false claims are drawn half each.
const isYes = (v: V) => shape(finals(v)) === "all equal";
const YES_POOL = ALL.filter((v) => !isExam(v) && isYes(v));
const NO_POOL = ALL.filter((v) => !isYes(v));

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q6",
  version: 2,
  title: "Share in a ratio, give away a fraction then a percentage, test a claim",
  draw: (r) => {
    const base = r.pick(r.chance(0.5) ? YES_POOL : NO_POOL);
    const [n1, n2, n3] = r.shuffle(NAMES.map((_, i) => i)).slice(0, 3);
    return { ...base, n1, n2, n3, thing: r.int(0, THINGS.length - 1) };
  },
  problems,
  // First way: whole parts, step by step as the people pass things on.
  answers: (v) => ({ "6": verdict(v, finals(v)) }),
  // Second way: fractions of the whole total, exactly, then scaled back to parts of the total.
  checks: (v) => {
    const T = total(v);
    const share = (x: number) => frac(x, T);
    const toFirst = mul(share(v.c), frac(v.p, v.q));
    const rest = sub(share(v.c), toFirst);
    const toSec = mul(rest, frac(25 * v.r, 200)); // (12.5 × r)% = 25r/200
    const fs: Fraction[] = [add(share(v.a), toFirst), add(share(v.b), toSec), sub(rest, toSec)];
    const parts = fs.map((f) => mul(f, frac(T)));
    if (!parts.every((f) => f.d === 1)) return { "6": "not whole parts" };
    const same = equals(fs[0], fs[1]) && equals(fs[1], fs[2]);
    const nums = parts.map((f) => f.n);
    return { "6": same ? verdict(v, [nums[0], nums[0], nums[0]]) : verdict(v, nums) };
  },
  key: (v) => `${v.n1},${v.n2},${v.n3}|${v.thing}|${v.a}:${v.b}:${v.c}|${v.p}/${v.q}|${v.r}`,
  features: (v): Features => {
    const s = shape(finals(v));
    return {
      ratio: "three terms, smallest first, giver largest",
      parts: total(v) >= 15 && total(v) <= 75 ? "15 to 75" : "other",
      fraction: v.p >= 2 && BOTTOMS.includes(v.q) && v.c % v.q === 0 && v.c >= 2 * v.q ? "non-unit, the giver's share 2 or more lots of the bottom" : "other",
      percent: (PERCENTS as readonly number[]).includes(v.r) && left(v) % 8 === 0 ? "a half percent, whole number of eighths" : "other",
      amounts: finals(v).every((x) => Number.isInteger(x) && x > 0) ? "whole" : "other",
      answer: s === "other" ? "other" : "yes/no supported by three amounts, a match or a one-part near miss",
    };
  },
  slots: (v) => {
    const [x, y, z] = [NAMES[v.n1], NAMES[v.n2], NAMES[v.n3]];
    const f = finals(v);
    const yes = f[0] === f[1] && f[1] === f[2];
    return {
      A: x[0], L: y[0], T: z[0], her: z[1], things: THINGS[v.thing],
      a: v.a, b: v.b, c: v.c, total: total(v), shareC: `{${v.c}/${total(v)}}`, frac: `{${v.p}/${v.q}}`, p: v.p, q: v.q,
      pct: pctText(v.r), pctNum: pctNum(v.r), g: given(v), R: left(v), h: toSecond(v),
      fA: f[0], fL: f[1], fT: f[2],
      yn: yes ? "Yes" : "No",
      verdict: verdict(v, f),
    };
  },
};

export default maker;
