/**
 * np13.08-reverse-percent: NP13.08 Find the original amount after a percentage increase or decrease (reverse
 * multiplier) (Year 9). Edexcel: "In a sale, normal prices are reduced by 15%. The sale price of a coat is £76.50.
 * Work out the normal price" (June 2026 3H Q7). The classic mistake adds the percentage back on.
 *
 * Levels: 1 After a decrease (a sale) · 2 After an increase (a price rise, VAT at 20%).
 * Original prices are whole pounds; new prices are whole pence.
 *
 * Exact numbers in pence. Answer: new ÷ multiplier; check: a ratio table, new price for (100 ∓ p)%, then ÷ (100 ∓ p)
 * to 1%, × 100.
 */
import type { Features, QuestionFamily } from "../engine/family";
import { div, frac, mul } from "../engine/fraction";
import { checkA4Template, line, money, oneQuestion } from "./retrieval-helpers";

const PERCENTS: Record<number, number[]> = { 1: [10, 15, 20, 25, 30, 35, 40, 45, 60], 2: [5, 10, 12, 15, 20, 25, 30, 40] };
const ITEMS = ["coat", "bike", "watch", "lamp", "jacket", "game", "camera", "pair of boots"];
/** Each item's believable normal price in whole pounds [lowest, highest] (same order as ITEMS). */
const RANGES: readonly [number, number][] = [[30, 200], [150, 600], [20, 300], [15, 120], [25, 180], [15, 70], [80, 400], [30, 160]];

export type ReverseValues = { level: number; /** Original price in whole pounds. */ pounds: number; p: number; item: number };

const factor = (v: ReverseValues) => (v.level === 1 ? 100 - v.p : 100 + v.p);
/** The new price in pence (always whole: problems() checks). */
export const reverseNewPence = (v: ReverseValues) => (v.pounds * 100 * factor(v)) / 100;
const back = (pence: number) => {
  if (!Number.isInteger(pence)) throw new Error("Not whole pence.");
  return money(pence);
};

export const reversePercent: QuestionFamily<ReverseValues> = {
  id: "np13.08-reverse-percent",
  version: 2,
  objective: "NP13.08",
  title: "Reverse percentages: the original amount",
  levels: [
    { level: 1, name: "After a decrease", adds: "A sale price is (100 − p)% of the normal price: divide by the multiplier, never add p% back on." },
    { level: 2, name: "After an increase", adds: "The new price is (100 + p)% of the old one: divide by the multiplier, never take p% off." },
  ],
  draw(r, level) {
    const item = r.int(0, ITEMS.length - 1), [lo, hi] = RANGES[item];
    return { level, pounds: r.chance(0.25) ? 5 * r.int(Math.ceil(lo / 5), Math.floor(hi / 5)) : r.int(lo, hi), p: r.pick(PERCENTS[level]), item };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!PERCENTS[level]?.includes(v.p)) out.push(`Level ${level} uses ${PERCENTS[level]?.join("%, ")}%.`);
    if (!Number.isInteger(reverseNewPence(v))) out.push("The new price is whole pence.");
    if (v.pounds < 12 || v.pounds > 300) out.push("Prices from £12 to £300.");
    // Adding p% back on (the mistake) must not land on the answer to the penny.
    const wrong = mul(frac(reverseNewPence(v)), frac(level === 1 ? 100 + v.p : 100 - v.p, 100));
    if (wrong.d === 1 && wrong.n === v.pounds * 100) out.push("The mistake gives a different answer.");
    return out;
  },
  answer: (v) => back(Number(div(frac(reverseNewPence(v)), frac(factor(v), 100)).n)),
  check(v) {
    const one = div(frac(reverseNewPence(v)), frac(factor(v)));
    const whole = mul(one, frac(100));
    if (whole.d !== 1) throw new Error("The original price is whole pence.");
    return money(whole.n);
  },
  key: (v) => `${v.level}|${v.pounds}|${v.p}`,
  features(v): Features {
    return { level: v.level, p: v.p };
  },
  card(v, template) {
    const item = ITEMS[v.item], now = back(reverseNewPence(v));
    const ask = v.level === 1
      ? `In a sale, normal prices are reduced by ${v.p}%. The sale price of a ${item} is ${now}. Work out the normal price of the ${item}.`
      : `The price of a ${item} goes up by ${v.p}%. The new price is ${now}. Work out the price before the increase.`;
    return oneQuestion(template, {
      ask,
      part: `${now} after ${v.level === 1 ? "a" : "an"} ${v.p}% ${v.level === 1 ? "decrease" : "increase"}`,
      full: [line(`${factor(v)}%`, "", `${now} is`)],
      answer: line(reversePercent.answer(v)),
    });
  },
  checkTemplate: checkA4Template,
};

export const NP13_REVERSE = [reversePercent] as unknown as QuestionFamily<never>[];
