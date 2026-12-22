/**
 * June 2026 1H Q8 (non-calculator): someone buys an item and sells it for more; work out the percentage profit.
 * Difficulty kept: the cost is a four-digit multiple of £500 (from £2000 to £9500), the selling price a four-digit
 * multiple of £100 above it, so the profit is a whole number of hundreds; the percentage profit is a whole multiple of
 * 5 from 15 to 40 (never the exam's 20), so profit ÷ cost simplifies to a fraction over 4, 5, 10 or 20 with no
 * calculator. A 40% profit only comes with an odd multiple of £500, so no one answer takes over the class set.
 * Three marks, one answer line in per cent, no help given.
 */
import type { ExamMaker } from "../../maker";
import { div, frac, fractionText, isWhole, mul, sub } from "../../../engine/fraction";

type V = { name: string; he: string; cost: number; sale: number };

const PEOPLE: readonly (readonly [string, string])[] = [
  ["Lee", "He"], ["Amir", "He"], ["Sam", "She"], ["Priya", "She"], ["Tom", "He"], ["Jess", "She"],
  ["Ravi", "He"], ["Nadia", "She"], ["Owen", "He"], ["Grace", "She"],
];
const PERCENTS = [15, 25, 30, 35, 40] as const;
const NB = "\u00a0";

/** The ratio sale ÷ cost as a short decimal, e.g. 1.2 or 1.35. */
const decimal = (n: number, d: number) => {
  const r = div(frac(n), frac(d));
  const hundredths = div(mul(r, frac(100)), frac(1));
  if (!isWhole(hundredths)) return fractionText(r);
  const h = hundredths.n;
  const s = `${Math.floor(h / 100)}.${String(h % 100).padStart(2, "0")}`.replace(/0+$/, "").replace(/\.$/, "");
  return s;
};

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q8",
  version: 1,
  title: "Percentage profit from buying and selling prices",
  maxAnswerShare: 0.3,
  draw(r) {
    const [name, he] = r.pick(PEOPLE);
    const p = r.pick(PERCENTS);
    const cost = 500 * r.int(4, 19);
    return { name, he, cost, sale: (cost * (100 + p)) / 100 };
  },
  problems(v) {
    const out: string[] = [];
    if (!(Number.isInteger(v.cost) && v.cost % 500 === 0 && v.cost >= 2000 && v.cost <= 9500)) out.push("The cost is a multiple of £500 from £2000 to £9500.");
    if (!(Number.isInteger(v.sale) && v.sale % 100 === 0 && v.sale > v.cost && v.sale < 10000)) out.push("The selling price is a four-digit multiple of £100, more than the cost.");
    const pct = div(mul(sub(frac(v.sale), frac(v.cost)), frac(100)), frac(v.cost));
    if (!isWhole(pct) || pct.n % 5 !== 0 || pct.n < 15 || pct.n > 40) out.push("The percentage profit is a whole multiple of 5 from 15 to 40.");
    if (isWhole(pct) && pct.n === 40 && v.cost % 1000 === 0) out.push("A 40% profit comes only with an odd multiple of £500, to keep the answers balanced.");
    if (!PEOPLE.some(([n, h]) => n === v.name && h === v.he)) out.push("The name and pronoun come from the list.");
    return out;
  },
  // First way: profit ÷ cost × 100.
  answers: (v) => ({ "8": fractionText(div(mul(sub(frac(v.sale), frac(v.cost)), frac(100)), frac(v.cost))) }),
  // Second way: selling price as a percentage of the cost, take away 100.
  checks: (v) => ({ "8": fractionText(sub(mul(div(frac(v.sale), frac(v.cost)), frac(100)), frac(100))) }),
  key: (v) => `${v.cost}|${v.sale}`,
  features(v) {
    const pct = div(mul(sub(frac(v.sale), frac(v.cost)), frac(100)), frac(v.cost));
    const f = div(sub(frac(v.sale), frac(v.cost)), frac(v.cost));
    return {
      cost: v.cost % 500 === 0 && v.cost >= 2000 && v.cost <= 9500 ? "4-digit multiple of 500" : "other",
      sale: v.sale % 100 === 0 && v.sale < 10000 ? "4-digit multiple of 100" : "other",
      answer: isWhole(pct) && pct.n % 5 === 0 && pct.n >= 15 && pct.n <= 40 ? "whole multiple of 5, 15 to 40" : "other",
      fraction: [4, 5, 10, 20].includes(f.d) ? "denominator 4, 5, 10 or 20" : "other",
      steps: "profit, divide by cost, × 100",
    };
  },
  slots(v) {
    const profit = v.sale - v.cost;
    const pct = (profit * 100) / v.cost;
    return {
      name: v.name, He: v.he, cost: v.cost, sale: v.sale, profit, pct,
      ratio: decimal(v.sale, v.cost), whole: 100 + pct,
      method: `{${profit}/${v.cost}}${NB}×${NB}100`,
      ratioFrac: `{${v.sale}/${v.cost}}`,
    };
  },
};

export default maker;
