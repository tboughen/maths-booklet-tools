/**
 * np6.09-percent-change: NP6.09 Increase and decrease an amount by a percentage using mental methods (Year 7,
 * Exploring fractions, decimals and percentages). Edexcel Foundation non-calculator: "Increase £80 by 15%",
 * "Decrease 240 by 35%" (9 of 17 sittings; only 70% of grade 4 pupils get it, GCSE topic value 29 Nov 2026).
 * School method: build the percentage from 10%, 5% and 1%, then add it on or take it away.
 *
 * Levels: 1 Multiples of 10% (10%, 20%, 30%, 40%, 50%) · 2 With 5% or 25% (5%, 15%, 25%, 35%, 45%, 75%) · 3 With 1%
 * (such as 12%, 3% or 21%). Amounts are money (most) or plain numbers. Money answers are whole pence; plain numbers
 * keep to 1 decimal place.
 *
 * Exact numbers only: money is kept in pence. Each answer is worked out two ways: the amount × (100 ± p) ÷ 100, and
 * the mental method itself (10%, 5% and 1% pieces added up, then added on or taken away).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { add, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import { dec } from "./np17-review-helpers";
import { checkA4Template, line, money, oneQuestion } from "./retrieval-helpers";

const PERCENTS: Record<number, number[]> = {
  1: [10, 20, 30, 40, 50],
  2: [5, 15, 25, 35, 45, 75],
  3: [1, 2, 3, 4, 6, 11, 12, 21, 31, 51],
};

export type PercentValues = {
  level: number;
  /** The amount: pence for money, tenths for a plain number. */
  amount: number;
  money: boolean;
  p: number;
  up: boolean;
};

const F = (n: number, d = 1) => frac(n, d);
/** The amount as an exact fraction of pounds (or of the plain number). */
const value = (v: PercentValues): Fraction => F(v.amount, v.money ? 100 : 10);
const shown = (v: PercentValues, x: Fraction): string => {
  if (!v.money) return dec(x);
  const pence = mul(x, F(100));
  if (pence.d !== 1) throw new Error("Money answers are whole pence.");
  return money(pence.n);
};
const ask = (v: PercentValues) => `${v.up ? "Increase" : "Decrease"} ${shown(v, value(v))} by ${v.p}%.`;

/** Method 1: the multiplier (100 ± p)%. */
const byMultiplier = (v: PercentValues) => mul(value(v), F(100 + (v.up ? v.p : -v.p), 100));
/** The pieces of the mental method: tens of 10%, a 5%, then 1%s (p = 10a + 5b + c). */
const pieces = (p: number) => ({ tens: Math.floor(p / 10), five: p % 10 >= 5 ? 1 : 0, ones: (p % 10) % 5 });
/** Method 2: 10%, 5% and 1% of the amount, added up, then added on or taken away. */
function byPieces(v: PercentValues): Fraction {
  const ten = div(value(v), F(10)), five = div(ten, F(2)), one = div(ten, F(10));
  const { tens, five: f, ones } = pieces(v.p);
  let change = F(0);
  for (let i = 0; i < tens; i++) change = add(change, ten);
  if (f) change = add(change, five);
  for (let i = 0; i < ones; i++) change = add(change, one);
  return v.up ? add(value(v), change) : sub(value(v), change);
}
const isShort = (x: Fraction, dp: number) => mul(x, F(10 ** dp)).d === 1;

export const percentChange: QuestionFamily<PercentValues> = {
  id: "np6.09-percent-change",
  version: 1,
  objective: "NP6.09",
  title: "Increase or decrease by a percentage (mental methods)",
  starterForm: true,
  levels: [
    { level: 1, name: "Multiples of 10%", adds: "Find 10% first: increase or decrease by 10%, 20%, 30%, 40% or 50%." },
    { level: 2, name: "With 5%", adds: "5% is half of 10%: increase or decrease by 5%, 15%, 25%, 35%, 45% or 75%." },
    { level: 3, name: "With 1%", adds: "1% is a tenth of 10%: increase or decrease by 1%, 2%, 3%, 4%, 6%, 11%, 12%, 21%, 31% or 51%." },
  ],
  draw(r, level) {
    const p = r.pick(PERCENTS[level]);
    const isMoney = r.chance(0.7);
    // Money: whole pounds (levels 1 and 2 in 10s or 20s up to £500, level 3 in 100s up to £900 or 10s up to £300).
    let pounds: number;
    if (level === 1) pounds = 10 * r.int(2, 50);
    else if (level === 2) pounds = r.chance(0.5) ? 20 * r.int(1, 25) : 10 * r.int(2, 50);
    else pounds = r.chance(0.5) ? 100 * r.int(1, 9) : 10 * r.int(2, 30);
    return { level, amount: isMoney ? pounds * 100 : pounds * 10, money: isMoney, p, up: r.chance(0.5) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!PERCENTS[level]?.includes(v.p)) out.push(`Level ${level} uses ${PERCENTS[level]?.join("%, ")}%.`);
    if (!Number.isInteger(v.amount) || v.amount <= 0) out.push("The amount is positive.");
    const a = value(v);
    if (a.d !== 1) out.push("The amount is a whole number.");
    if (a.n < 20 || a.n > 900) out.push("Amounts from 20 to 900.");
    const r = byMultiplier(v);
    if (!isShort(r, v.money ? 2 : 1)) out.push(v.money ? "The answer is whole pence." : "The answer has at most 1 decimal place.");
    if (!isShort(div(a, F(10)), v.money ? 2 : 1)) out.push("10% is easy to find.");
    return out;
  },
  answer: (v) => shown(v, byMultiplier(v)),
  check: (v) => shown(v, byPieces(v)),
  key: (v) => `${v.money ? "£" : ""}${v.amount}|${v.p}|${v.up ? "+" : "-"}`,
  features(v): Features {
    return { way: v.up ? "increase" : "decrease", context: v.money ? "money" : "number", p: v.p };
  },
  card(v, template) {
    const ten = div(value(v), F(10));
    const { tens, five, ones } = pieces(v.p);
    // "35% = 3 × 10% + 5%": the pieces of the mental method. A single 10%, 5% or 1% needs no second line.
    const times = (k: number, p: string) => (k === 1 ? p : `${k} × ${p}`);
    const said = [tens ? times(tens, "10%") : "", five ? "5%" : "", ones ? times(ones, "1%") : ""].filter(Boolean).join(" + ");
    const single = [10, 5, 1].includes(v.p);
    const change = sub(byMultiplier(v), value(v)).n < 0 ? sub(value(v), byMultiplier(v)) : sub(byMultiplier(v), value(v));
    return oneQuestion(template, {
      ask: ask(v),
      part: `${shown(v, value(v))} by ${v.p}%`,
      full: [line(shown(v, ten), "", "10% ="), ...(single ? [] : [line(shown(v, change), "", `${v.p}% = ${said} =`)])],
      frame: [line(shown(v, ten), "", "10% =")],
      answer: line(percentChange.answer(v)),
    });
  },
  checkTemplate: checkA4Template,
};

export const NP6_PERCENT = [percentChange] as unknown as QuestionFamily<never>[];
