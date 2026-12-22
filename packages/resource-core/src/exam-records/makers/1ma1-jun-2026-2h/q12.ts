/**
 * June 2026 2H Q12: someone makes items by choosing one of each of three options; the numbers of choices for two of
 * them and the total number of different items are given; find the number of choices for the third.
 * Difficulty kept: one reverse use of the product rule, total ÷ (a × b), with a calculator. The first given number
 * is a two-digit number in the teens, the second a single digit from 4 to 9, the answer a two-digit whole number in
 * the teens (never the exam's 11) and the total a four-digit number, so the sizes and the single division step match
 * the exam. The three numbers of choices are all different, so no factor can be guessed from another.
 */
import type { ExamMaker } from "../../maker";

type V = { name: string; a: number; b: number; c: number };

// Names with the pronoun the card prints.
const PEOPLE: Record<string, string> = {
  Polly: "She", Amira: "She", Grace: "She", Nadia: "She", Zara: "She", Lucy: "She",
  Omar: "He", Ben: "He", Ravi: "He", Tom: "He", Kofi: "He", Sam: "He",
};
const NAMES = Object.keys(PEOPLE);

const productBy = (v: V) => v.a * v.b * v.c;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q12",
  version: 1,
  title: "Product rule for counting in reverse: find a missing number of choices",
  draw: (r) => {
    const v: V = { name: r.pick(NAMES), a: r.int(11, 19), b: r.int(4, 9), c: r.int(12, 19) };
    return maker.problems(v).length ? null : v;
  },
  problems: (v) => [
    ...(v.name in PEOPLE ? [] : ["The name is not one of the list."]),
    ...(Number.isInteger(v.a) && v.a >= 11 && v.a <= 19 ? [] : ["The first number of choices is not 11 to 19."]),
    ...(Number.isInteger(v.b) && v.b >= 4 && v.b <= 9 ? [] : ["The second number of choices is not 4 to 9."]),
    ...(Number.isInteger(v.c) && v.c >= 11 && v.c <= 19 ? [] : ["The answer is not 11 to 19."]),
    ...(new Set([v.a, v.b, v.c]).size === 3 ? [] : ["Two numbers of choices are equal."]),
    ...(productBy(v) >= 1000 && productBy(v) <= 9999 ? [] : ["The total is not a four-digit number."]),
  ],
  // First way: total ÷ (a × b).
  answers: (v) => ({ "12": String(productBy(v) / (v.a * v.b)) }),
  // Second way: count up the third number of choices until a × b × n reaches the total.
  checks: (v) => {
    const total = productBy(v);
    let n = 0;
    let made = 0;
    while (made < total) {
      n += 1;
      made += v.a * v.b;
    }
    return { "12": made === total ? String(n) : "none" };
  },
  key: (v) => `${v.name}|${v.a}|${v.b}|${v.c}`,
  features: (v) => ({
    steps: "one division of the total by the product of two given numbers",
    first: v.a >= 11 && v.a <= 19 ? "two-digit in the teens" : "other",
    second: v.b >= 4 && v.b <= 9 ? "single digit 4 to 9" : "other",
    answer: v.c >= 11 && v.c <= 19 ? "two-digit whole number in the teens" : "other",
    total: productBy(v) >= 1000 && productBy(v) <= 9999 ? "four digits" : "other",
  }),
  slots: (v) => ({
    name: v.name,
    pronoun: PEOPLE[v.name] ?? "They",
    a: v.a,
    b: v.b,
    total: productBy(v),
    ab: v.a * v.b,
    ans: v.c,
  }),
};
export default maker;
