/**
 * June 2024 3H Q13: n people in a group; two are chosen; count the different (unordered) pairs, n(n − 1) ÷ 2.
 * Difficulty kept: the same context and task, a believable two-digit class size (16 to 40), so the answer n(n − 1) ÷ 2
 * is always a three-digit whole number (120 to 780) and the one trap (forgetting to halve n(n − 1)) is the same. Only the class size changes.
 */
import type { ExamMaker } from "../../maker";

type V = { n: number };
const MIN = 16;
const MAX = 40;
const SIZES = Array.from({ length: MAX - MIN + 1 }, (_, i) => MIN + i);

const pairs = (n: number) => (n * (n - 1)) / 2;
// Second way: the first person pairs with n − 1 others, the next with n − 2 new ones, ... so 1 + 2 + ... + (n − 1).
const sumPairs = (n: number) => {
  let s = 0;
  for (let k = 1; k < n; k++) s += k;
  return s;
};

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q13",
  version: 2,
  title: "Number of different pairs chosen from a group",
  // Twenty-four class sizes keep the difficulty (the exam's 30 is never drawn for a variant).
  minVariants: 24,
  draw: (r) => {
    const n = r.pick(SIZES);
    return n === 30 ? null : { n };
  },
  problems: (v) => [
    ...(Number.isInteger(v.n) && v.n >= MIN && v.n <= MAX ? [] : [`The class size is not a whole number from ${MIN} to ${MAX}.`]),
  ],
  answers: (v) => ({ "13": String(pairs(v.n)) }),
  checks: (v) => ({ "13": String(sumPairs(v.n)) }),
  key: (v) => String(v.n),
  features: (v) => ({
    classSize: `two-digit, ${MIN} to ${MAX}`,
    answer: pairs(v.n) >= 100 && pairs(v.n) <= 999 ? "three-digit whole number" : "other",
  }),
  slots: (v) => ({ n: v.n, n1: v.n - 1, prod: v.n * (v.n - 1), ans: pairs(v.n) }),
};
export default maker;
