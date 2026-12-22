/**
 * June 2024 1H Q9: a price is reduced by R%; given sale price = m × normal price (m one decimal place below 1), find R.
 * Difficulty kept: a one-decimal-place multiplier, so R is a multiple of 10 found without a calculator. Never 0.5
 * (reading R off the multiplier would then be right) and never 0.1 or 0.2 (an 80% or 90% sale is not believable).
 */
import type { ExamMaker } from "../../maker";

type V = { item: string; m10: number };
const MULTIPLIERS = [3, 4, 6, 7, 8, 9];
const ITEMS = ["coat", "jacket", "lamp", "bike", "sofa", "watch", "tent", "rug", "kettle", "chair"];

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q9",
  version: 3,
  // Five multipliers keep the difficulty, so each answer is about a fifth of variants.
  maxAnswerShare: 0.25,
  title: "Percentage reduction from a decimal multiplier",
  // The exam's own 0.7 stays allowed (the copy keeps its rules) but is never drawn for a variant.
  draw: (r) => ({ item: r.pick(ITEMS), m10: r.pick(MULTIPLIERS.filter((m) => m !== 7)) }),
  problems: (v) => [
    ...(MULTIPLIERS.includes(v.m10) ? [] : ["The multiplier is not 0.3, 0.4, 0.6, 0.7, 0.8 or 0.9."]),
    ...(ITEMS.includes(v.item) ? [] : ["The item is not one of the list."]),
  ],
  answers: (v) => ({ "9": String(100 - 10 * v.m10) }),
  // Second way: the sale price of £100 is m × 100, so the reduction in pounds out of 100 is the percentage.
  checks: (v) => ({ "9": String(Math.round(100 - (v.m10 / 10) * 100)) }),
  key: (v) => `${v.item}|${v.m10}`,
  features: () => ({ multiplier: "one decimal place below 1" }),
  slots: (v) => ({ item: v.item, m: `0.${v.m10}`, R: String(100 - 10 * v.m10) }),
};
export default maker;
