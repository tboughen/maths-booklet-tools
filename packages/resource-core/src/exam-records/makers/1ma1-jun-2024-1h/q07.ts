/**
 * June 2024 1H Q7: a person has N containers in three sizes (small, medium, large). A non-unit fraction p/8 of them are
 * empty; for the empty ones small : medium = a : b and medium : large = 1 : d. Find the percentage of all N that are
 * empty small ones.
 * Difficulty kept: N 200, 400 or 800 (so N × p/8 is whole and the last step divides by 2, 4 or 8, as the exam's
 * 400); the fraction a non-unit number of eighths; the second ratio starts with 1, so only it is scaled (by b) to link
 * the ratios; the empty count shares exactly into a + b + bd (9 to 25) parts with at most 20 in each part, so the
 * share division stays as light as the exam's; the answer a percentage with one decimal place ending in .5 (as 7.5).
 * Five marks, the same four process steps. The exam's own numbers are never drawn.
 */
import type { Features } from "../../../engine/family";
import { frac, mul } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { name: number; thing: number; total: number; p: number; a: number; b: number; d: number };

// [name, the next sentence's start ("He has")]
const NAMES: readonly (readonly [string, string])[] = [
  ["Kasim", "He has"], ["Amira", "She has"], ["Tom", "He has"], ["Priya", "She has"], ["Ollie", "He has"],
  ["Megan", "She has"], ["Ravi", "He has"], ["Chloe", "She has"], ["Dan", "He has"], ["Leah", "She has"],
  ["Sam", "They have"], ["Yusuf", "He has"], ["Grace", "She has"], ["Ben", "He has"], ["Hana", "She has"],
];
// Containers a shop or store room keeps in three sizes; plural nouns.
const THINGS = ["jars", "boxes", "tins", "pots", "bottles", "baskets", "crates", "tubs"] as const;

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : Math.abs(x));
const parts = (v: V) => v.a + v.b + v.b * v.d;
const empty = (v: V) => (v.total * v.p) / 8;
const smallEmpty = (v: V) => (empty(v) / parts(v)) * v.a;
/** The percentage times 10, when it is whole (else NaN). */
const pct10 = (v: V) => { const t = (smallEmpty(v) * 1000) / v.total; return Number.isInteger(t) ? t : NaN; };
const pctText = (t10: number) => `${Math.floor(t10 / 10)}.${t10 % 10}`;

function problems(v: V): string[] {
  const out: string[] = [];
  if (!(v.name >= 0 && v.name < NAMES.length && Number.isInteger(v.name))) out.push("The name is not one of the list.");
  if (!(v.thing >= 0 && v.thing < THINGS.length && Number.isInteger(v.thing))) out.push("The containers are not one of the list.");
  if (![200, 400, 800].includes(v.total)) out.push("The total is not 200, 400 or 800.");
  if (![3, 5, 7].includes(v.p)) out.push("The fraction is not a non-unit number of eighths in lowest terms.");
  if (!(Number.isInteger(v.a) && Number.isInteger(v.b) && v.a >= 2 && v.a <= 9 && v.b >= 2 && v.b <= 9 && v.a !== v.b && gcd(v.a, v.b) === 1))
    out.push("The first ratio is not two different numbers 2 to 9 in their simplest form.");
  if (!(Number.isInteger(v.d) && v.d >= 2 && v.d <= 6)) out.push("The second ratio is not 1 : d with d from 2 to 6.");
  if (out.length) return out;
  const T = parts(v);
  if (T < 9 || T > 25) out.push("The linked ratio has fewer than 9 or more than 25 parts.");
  if (!Number.isInteger(empty(v))) out.push("The number of empty ones is not whole.");
  else if (empty(v) % T) out.push("The empty ones do not share exactly in the linked ratio.");
  else if (empty(v) / T > 20) out.push("One part of the linked ratio is more than 20.");
  else {
    const t10 = pct10(v);
    if (Number.isNaN(t10) || t10 % 10 !== 5) out.push("The percentage does not have one decimal place ending in 5.");
  }
  return out;
}

/** Every value set the rules allow except the exam's own numbers, for drawing evenly. */
const ALL: V[] = [];
for (const total of [200, 400, 800])
  for (const p of [3, 5, 7])
    for (let a = 2; a <= 9; a++)
      for (let b = 2; b <= 9; b++)
        for (let d = 2; d <= 6; d++) {
          const v = { name: 0, thing: 0, total, p, a, b, d };
          const exam = total === 400 && p === 3 && a === 3 && b === 4 && d === 2;
          if (!exam && !problems(v).length) ALL.push(v);
        }
/** The same value sets grouped by answer, so each answer is as likely as any other (no answer dominates a class set). */
const BY_ANSWER = [...new Set(ALL.map(pct10))].map((t) => ALL.filter((v) => pct10(v) === t));

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q7",
  version: 2,
  title: "A fraction, then linked ratios, as a percentage",
  draw: (r) => ({ ...r.pick(r.pick(BY_ANSWER)), name: r.int(0, NAMES.length - 1), thing: r.int(0, THINGS.length - 1) }),
  problems,
  // First way: the number empty, shared in a : b : bd, then the small share out of the total as a percentage.
  answers: (v) => ({ "7": pctText(pct10(v)) }),
  // Second way: the fraction of all of them, p/8 × a/(a + b + bd), exactly, times 100.
  checks: (v) => {
    const f = mul(mul(frac(v.p, 8), frac(v.a, parts(v))), frac(1000));
    return { "7": f.d === 1 ? pctText(f.n) : `not one decimal place (${f.n}/${f.d})` };
  },
  key: (v) => `${v.name}|${v.thing}|${v.total}|${v.p}|${v.a}:${v.b}|1:${v.d}`,
  features: (v): Features => ({
    total: "200, 400 or 800",
    fraction: "non-unit eighths",
    link: "second ratio 1 : d, scale it",
    parts: parts(v) >= 9 && parts(v) <= 25 ? "9 to 25" : "other",
    perPart: empty(v) / parts(v) <= 20 ? "at most 20" : "other",
    answer: Number.isNaN(pct10(v)) ? "other" : pct10(v) % 10 === 5 ? "one decimal place, .5" : "other",
  }),
  slots: (v) => {
    const [name, has] = NAMES[v.name];
    const T = parts(v), E = empty(v), s = smallEmpty(v);
    return {
      name, has, things: THINGS[v.thing], whose: `${name}’s`,
      frac: `{${v.p}/8}`, p: v.p, N: v.total, a: v.a, b: v.b, d: v.d,
      c: v.b * v.d, T, E, s, m: (E / T) * v.b, l: (E / T) * v.b * v.d,
      share: answerSimplest(v.a, T),
      overall: answerSimplest(v.p * v.a, 8 * T),
      pct: pctText(pct10(v)),
    };
  },
};

/** A stacked fraction in lowest terms, "{1/5}", or a whole number. */
function answerSimplest(n: number, d: number): string {
  const f = frac(n, d);
  return f.d === 1 ? String(f.n) : `{${f.n}/${f.d}}`;
}

export default maker;
