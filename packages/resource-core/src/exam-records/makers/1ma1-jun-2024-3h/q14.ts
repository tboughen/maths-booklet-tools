/**
 * June 2024 3H Q14: someone puts money in a savings account paying a half-percent compound rate (r.5%). At the end of
 * each of two years interest is added, then a sum is taken out. The final balance is given; find the amount put in at
 * the start (work back: add the withdrawal, divide by the multiplier, twice).
 * Difficulty kept: rate 2.5%, 3.5% or 4.5% (a four-figure multiplier 1.0r5); the start a whole number of hundreds of
 * pounds from £2000 to £6000; both withdrawals multiples of £250 from £500 to £1500, different; the balance after the
 * first year's interest whole pounds (so the first reverse division gives whole pounds, as the exam's 3804); the final
 * balance pounds and pence with two non-zero pence digits (as .14), four figures of pounds and less than the start.
 * Same two reversals, same four marks. The exam's own numbers are never drawn.
 */
import type { Features } from "../../../engine/family";
import { add, div, frac, mul, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { name: number; year: number; k: number; P: number; w1: number; w2: number };

const NAMES = ["Kim", "Amir", "Rosa", "Liam", "Priya", "Owen", "Hana", "Jack", "Zara", "Tomas", "Ella", "Yusuf", "Megan", "Ravi", "Leah"] as const;
const RATES = [25, 35, 45] as const; // tenths of a percent
const WITHDRAW = [500, 750, 1000, 1250, 1500] as const;

/** Pence after interest on a sum in pence (null when not whole pence). */
const grow = (pence: number, k: number): number | null => {
  const t = pence * (1000 + k);
  return t % 1000 === 0 ? t / 1000 : null;
};
type Steps = { a1: number; b1: number; a2: number; f: number } | null;
/** The account forward in pence: after interest 1, after withdrawal 1, after interest 2, final. */
function steps(v: V): Steps {
  const a1 = grow(v.P * 100, v.k);
  if (a1 === null) return null;
  const b1 = a1 - v.w1 * 100;
  const a2 = grow(b1, v.k);
  if (a2 === null) return null;
  return { a1, b1, a2, f: a2 - v.w2 * 100 };
}
const money = (pence: number) => (pence % 100 === 0 ? String(pence / 100) : (pence / 100).toFixed(2));
const mult = (k: number) => `1.0${k}`;
const rateText = (k: number) => `${k / 10}`;

function problems(v: V): string[] {
  const out: string[] = [];
  if (!(Number.isInteger(v.name) && v.name >= 0 && v.name < NAMES.length)) out.push("The name is not one of the list.");
  if (!(Number.isInteger(v.year) && v.year >= 2019 && v.year <= 2024)) out.push("The start year is not 2019 to 2024.");
  if (!(RATES as readonly number[]).includes(v.k)) out.push("The rate is not 2.5%, 3.5% or 4.5%.");
  if (!(Number.isInteger(v.P) && v.P % 100 === 0 && v.P >= 2000 && v.P <= 6000)) out.push("The start is not whole hundreds of pounds from £2000 to £6000.");
  if (!(WITHDRAW as readonly number[]).includes(v.w1) || !(WITHDRAW as readonly number[]).includes(v.w2)) out.push("A withdrawal is not a multiple of £250 from £500 to £1500.");
  if (v.w1 === v.w2) out.push("The two withdrawals are the same.");
  if (out.length) return out;
  const s = steps(v);
  if (!s) return ["The balances are not whole pence."];
  if (s.a1 % 100 !== 0) out.push("The balance after the first year's interest is not whole pounds.");
  const p = s.f % 100;
  if (p < 11 || p % 10 === 0) out.push("The final balance's pence are not two non-zero digits.");
  if (s.f < 100000 || s.f >= v.P * 100) out.push("The final balance is not four figures of pounds less than the start.");
  return out;
}

const ALL: Omit<V, "name" | "year">[] = [];
for (const k of RATES)
  for (let P = 2000; P <= 6000; P += 100)
    for (const w1 of WITHDRAW)
      for (const w2 of WITHDRAW) {
        const v = { name: 0, year: 2022, k, P, w1, w2 };
        const exam = k === 35 && P === 4400 && w1 === 750 && w2 === 1000;
        if (!exam && !problems(v).length) ALL.push({ k, P, w1, w2 });
      }
/** Grouped by answer so no start amount dominates a class set. */
const BY_P = [...new Set(ALL.map((v) => v.P))].map((P) => ALL.filter((v) => v.P === P));

const fracPence = (pence: number): Fraction => frac(pence, 100);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q14",
  version: 1,
  title: "Compound interest with withdrawals, worked backwards",
  draw: (r) => ({ ...r.pick(r.pick(BY_P)), name: r.int(0, NAMES.length - 1), year: r.int(2019, 2024) }),
  problems,
  // First way: reverse each year in turn: add the withdrawal back, divide by the multiplier.
  answers: (v) => {
    const s = steps(v);
    if (!s) return { "14": "not whole pence" };
    const m = frac(1000 + v.k, 1000);
    const b1 = div(add(fracPence(s.f), frac(v.w2)), m);
    const p = div(add(b1, frac(v.w1)), m);
    return { "14": p.d === 1 ? String(p.n) : `not whole (${p.n}/${p.d})` };
  },
  // Second way: the whole equation m²P − w1·m − w2 = F, solved for P = (F + w2 + w1·m) ÷ m².
  checks: (v) => {
    const s = steps(v);
    if (!s) return { "14": "not whole pence" };
    const m = frac(1000 + v.k, 1000);
    const p = div(add(add(fracPence(s.f), frac(v.w2)), mul(frac(v.w1), m)), mul(m, m));
    return { "14": p.d === 1 ? String(p.n) : `not whole (${p.n}/${p.d})` };
  },
  key: (v) => `${v.name}|${v.year}|${v.k}|${v.P}|${v.w1}|${v.w2}`,
  features: (v): Features => {
    const s = steps(v);
    return {
      rate: (RATES as readonly number[]).includes(v.k) ? "r.5%, four-figure multiplier" : "other",
      years: "two years, interest then a withdrawal each",
      start: v.P % 100 === 0 && v.P >= 2000 && v.P <= 6000 ? "whole hundreds, 2000 to 6000" : "other",
      firstGrowth: s && s.a1 % 100 === 0 ? "whole pounds" : "other",
      final: s && s.f % 100 >= 11 && s.f % 10 !== 0 && s.f >= 100000 && s.f < v.P * 100 ? "four-figure pounds, two pence digits, below start" : "other",
    };
  },
  slots: (v) => {
    const s = steps(v);
    if (!s) throw new Error("These values do not give whole pence.");
    return {
      name: NAMES[v.name], y1: v.year, y2: v.year + 1,
      rate: rateText(v.k), m: mult(v.k), w1: v.w1, w2: v.w2,
      F: money(s.f), A2: money(s.a2), B1: money(s.b1), A1: money(s.a1),
      w1m: money(v.w1 * (1000 + v.k) / 10), ww: v.w1 + v.w2,
      Fw1: money(s.f + v.w1 * 100), Fww: money(s.f + (v.w1 + v.w2) * 100),
      P: v.P,
    };
  },
};

export default maker;
