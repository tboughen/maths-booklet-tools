/**
 * June 2026 2H Q4: someone makes N bags of a product, small and large in the ratio a : b. Each small bag holds s grams
 * and each large bag L grams. They think they need less than K kilograms in all. Decide whether they are right, with
 * figures (the total mass against K kg, or an equivalent comparison).
 * Difficulty kept: a two-term ratio in simplest form with more small bags than large (a > b, 2 to 9), 7 to 15 parts;
 * N a multiple of 10 from 120 to 300 that shares exactly, 10 to 25 bags a part (the exam's 15); both masses whole
 * grams ending in 5 (small 35 to 95, large 105 to 195, the large 1.5 to 3 times the small), so the products stay as
 * awkward as 105 × 65 and 75 × 145; a grams-to-kilograms conversion; the total 200 to 800 g from a whole number of
 * kilograms (10 to 30 kg), so the verdict is never borderline and needs the full total. Same P1 P1 P1 P1 C1 steps.
 * The verdict is mixed: half the variants make the claim right (total just under K kg), half wrong (just over, as the
 * exam's 17.7 kg against 17 kg), so pupils cannot guess it. The exam's numbers are never drawn; names and products vary.
 */
import type { Features } from "../../../engine/family";
import { compare, frac, mul, sub } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { name: number; thing: number; N: number; a: number; b: number; s: number; L: number; K: number };

// [name, subject pronoun]
const NAMES: readonly (readonly [string, string])[] = [
  ["Serena", "she"], ["Amira", "she"], ["Tom", "he"], ["Priya", "she"], ["Ollie", "he"], ["Megan", "she"],
  ["Ravi", "he"], ["Chloe", "she"], ["Dan", "he"], ["Leah", "she"], ["Sam", "they"], ["Yusuf", "he"],
  ["Grace", "she"], ["Ben", "he"], ["Hana", "she"], ["Kasim", "he"],
];
// Things sold by mass in small bags; uncountable or plural nouns that read after "grams of".
const THINGS = ["beads", "sweets", "nuts", "bird seed", "dried fruit", "popcorn"] as const;

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : Math.abs(x));
const parts = (v: V) => v.a + v.b;
const perPart = (v: V) => v.N / parts(v);
const small = (v: V) => perPart(v) * v.a;
const large = (v: V) => perPart(v) * v.b;
const mass = (v: V) => small(v) * v.s + large(v) * v.L;
const gap = (v: V) => Math.abs(mass(v) - 1000 * v.K);
const isYes = (v: V) => mass(v) < 1000 * v.K;

/** Grams as printed: a space (no-break) between thousands from 10 000 up, as the exam prints. */
const grams = (n: number) => (n >= 10000 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") : String(n));
/** A whole number of grams as kilograms, exactly, with no trailing zeros. */
const kg = (g: number) => {
  const whole = Math.floor(g / 1000), rest = g % 1000;
  return rest ? `${whole}.${String(rest).padStart(3, "0").replace(/0+$/, "")}` : String(whole);
};

function verdict(v: V, total: number, yes: boolean): string {
  const name = NAMES[v.name][0];
  const verb = NAMES[v.name][1] === "they" ? "need" : "needs";
  return `${yes ? "Yes" : "No"}: ${name} ${verb} ${grams(total)} g (${kg(total)} kg), which is ${yes ? "less" : "more"} than ${v.K} kg`;
}

function problems(v: V): string[] {
  const out: string[] = [];
  if (!(Number.isInteger(v.name) && v.name >= 0 && v.name < NAMES.length)) out.push("The name is not one of the list.");
  if (!(Number.isInteger(v.thing) && v.thing >= 0 && v.thing < THINGS.length)) out.push("The product is not one of the list.");
  if (![v.N, v.a, v.b, v.s, v.L, v.K].every((x) => Number.isInteger(x) && x > 0)) out.push("The values are not positive whole numbers.");
  if (out.length) return out;
  if (!(v.a > v.b && v.b >= 2 && v.a <= 9 && gcd(v.a, v.b) === 1)) out.push("The ratio is not a : b in simplest form with 9 ≥ a > b ≥ 2.");
  if (parts(v) < 7 || parts(v) > 15) out.push("The ratio does not have 7 to 15 parts.");
  if (v.N % 10 || v.N < 120 || v.N > 300) out.push("The number of bags is not a multiple of 10 from 120 to 300.");
  if (v.N % parts(v)) out.push("The bags do not share exactly in the ratio.");
  else if (perPart(v) < 10 || perPart(v) > 25) out.push("One part of the ratio is not 10 to 25 bags.");
  if (v.s % 10 !== 5 || v.s < 35 || v.s > 95) out.push("The small bag's mass is not 35 to 95 g ending in 5.");
  if (v.L % 10 !== 5 || v.L < 105 || v.L > 195) out.push("The large bag's mass is not 105 to 195 g ending in 5.");
  if (2 * v.L < 3 * v.s || v.L > 3 * v.s) out.push("The large bag is not 1.5 to 3 times the small bag.");
  if (v.K < 10 || v.K > 30) out.push("The limit is not 10 to 30 kg.");
  if (out.length) return out;
  if (gap(v) < 200 || gap(v) > 800) out.push("The total is not 200 to 800 g from the limit.");
  return out;
}

const EXAM = { N: 180, a: 7, b: 5, s: 65, L: 145, K: 17 };
const isExam = (v: V) => v.N === EXAM.N && v.a === EXAM.a && v.b === EXAM.b && v.s === EXAM.s && v.L === EXAM.L && v.K === EXAM.K;
const ALL: V[] = [];
for (let a = 3; a <= 9; a++)
  for (let b = 2; b < a; b++)
    for (let N = 120; N <= 300; N += 10)
      for (let s = 35; s <= 95; s += 10)
        for (let L = 105; L <= 195; L += 10)
          for (let K = 10; K <= 30; K++) {
            const v: V = { name: 0, thing: 0, N, a, b, s, L, K };
            if (!isExam(v) && !problems(v).length) ALL.push(v);
          }
const YES_POOL = ALL.filter(isYes);
const NO_POOL = ALL.filter((v) => !isYes(v));

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q4",
  version: 1,
  title: "Share bags in a ratio, total the mass, test a claim",
  draw: (r) => ({ ...r.pick(r.chance(0.5) ? YES_POOL : NO_POOL), name: r.int(0, NAMES.length - 1), thing: r.int(0, THINGS.length - 1) }),
  problems,
  // First way: the numbers of small and large bags, each times its mass, added, against K × 1000 g.
  answers: (v) => ({ "4": verdict(v, mass(v), isYes(v)) }),
  // Second way: one batch of a small and b large bags in kilograms (exactly), times the number of batches, compared
  // with K kg as fractions.
  checks: (v) => {
    const batchKg = frac(v.a * v.s + v.b * v.L, 1000);
    const batches = frac(v.N, parts(v));
    const totalKg = mul(batchKg, batches);
    const totalG = mul(totalKg, frac(1000));
    if (totalG.d !== 1) return { "4": "not whole grams" };
    const yes = compare(totalKg, frac(v.K)) < 0;
    const diffG = mul(sub(totalKg, frac(v.K)), frac(1000));
    if (diffG.d !== 1 || Math.abs(diffG.n) < 200 || Math.abs(diffG.n) > 800) return { "4": "borderline" };
    return { "4": verdict(v, totalG.n, yes) };
  },
  key: (v) => `${v.name}|${v.thing}|${v.N}|${v.a}:${v.b}|${v.s}|${v.L}|${v.K}`,
  features: (v): Features => ({
    ratio: v.a > v.b && gcd(v.a, v.b) === 1 ? "two terms, simplest, more small than large" : "other",
    parts: parts(v) >= 7 && parts(v) <= 15 ? "7 to 15" : "other",
    perPart: Number.isInteger(perPart(v)) && perPart(v) >= 10 && perPart(v) <= 25 ? "whole, 10 to 25" : "other",
    masses: v.s % 10 === 5 && v.L % 10 === 5 && 2 * v.L >= 3 * v.s && v.L <= 3 * v.s ? "whole grams ending in 5, large 1.5 to 3 times small" : "other",
    units: "grams to whole kilograms",
    answer: gap(v) >= 200 && gap(v) <= 800 && mass(v) % 1000 !== 0 ? "yes/no from the total mass, 200 to 800 g from the limit" : "other",
  }),
  slots: (v) => {
    const [name, pro] = NAMES[v.name];
    const M = mass(v), yes = isYes(v), batch = v.a * v.s + v.b * v.L;
    const per = (1000 * v.K) / batch;
    return {
      name, She: pro[0].toUpperCase() + pro.slice(1), she: pro, thinks: pro === "they" ? "think" : "thinks",
      wants: pro === "they" ? "want" : "wants", things: THINGS[v.thing],
      N: v.N, a: v.a, b: v.b, T: parts(v), k: perPart(v), nS: small(v), nL: large(v), s: v.s, L: v.L,
      mS: grams(small(v) * v.s), mL: grams(large(v) * v.L), aS: v.a * v.s, bL: v.b * v.L, batch: grams(batch),
      M: grams(M), Mkg: kg(M), K: v.K, Kg: grams(1000 * v.K), diff: gap(v), overUnder: yes ? "under" : "over",
      batches: Number.isInteger(per) ? String(per) : `${Math.floor(per * 1000) / 1000}…`, yn: yes ? "Yes" : "No",
      rev: grams(small(v) * v.L + large(v) * v.s), revKg: kg(small(v) * v.L + large(v) * v.s),
      verdict: verdict(v, M, yes),
    };
  },
};

export default maker;
