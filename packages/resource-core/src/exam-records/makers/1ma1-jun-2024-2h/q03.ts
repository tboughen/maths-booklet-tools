/**
 * June 2024 2H Q3: hours taken H = k/n for n machines; substitute two machine counts (one per day) and find how many
 * more hours the smaller number of machines took.
 * Difficulty kept: k a two-digit whole number; both machine counts single digits from 3 to 9 that divide k exactly
 * (whole hours), neither a multiple of the other (no halving/doubling shortcut); the difference at least 2 hours;
 * the first day's time at most 24 hours (one day's work, as the story says); one
 * substitution each, then a subtraction. Context words (days, item, batch size) only change the story.
 */
import type { ExamMaker } from "../../maker";

type V = { k: number; n1: number; n2: number; day1: string; day2: string; batch: number };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const BATCHES = [2000, 3000, 4000, 5000, 6000, 8000, 10000];

/** Every (k, n1, n2) that keeps the rules: whole hours, no multiples, difference at least 2, at most 24 hours. */
const TRIPLES: [number, number, number][] = [];
for (let k = 10; k <= 99; k++)
  for (let a = 3; a <= 8; a++)
    for (let b = a + 1; b <= 9; b++)
      if (k % a === 0 && k % b === 0 && b % a !== 0 && k / a - k / b >= 2 && k / a <= 24) TRIPLES.push([k, a, b]);

const hours = (v: V) => [v.k / v.n1, v.k / v.n2];

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q3",
  version: 2,
  title: "Substitute two values into H = k/n and compare",
  // Keeping each day's time to at most 24 hours leaves many small differences; 2 hours is about 22% of the fair
  // triples, which is acceptable for whole-hour answers of this size.
  maxAnswerShare: 0.25,
  draw(r) {
    const [k, n1, n2] = r.pick(TRIPLES);
    const d = r.int(0, DAYS.length - 2);
    return { k, n1, n2, day1: DAYS[d], day2: DAYS[d + 1], batch: r.pick(BATCHES) };
  },
  problems(v) {
    const out: string[] = [];
    if (!Number.isInteger(v.k) || v.k < 10 || v.k > 99) out.push("k is not a two-digit whole number.");
    if (!(v.n1 >= 3 && v.n2 <= 9 && v.n1 < v.n2)) out.push("The machine counts are not 3 to 9 with fewer on the first day.");
    if (v.k % v.n1 || v.k % v.n2) out.push("A time is not a whole number of hours.");
    if (v.n2 % v.n1 === 0) out.push("One machine count is a multiple of the other.");
    const [h1, h2] = hours(v);
    if (h1 - h2 < 2) out.push("The difference is less than 2 hours.");
    if (h1 > 24) out.push("The first day's time is more than 24 hours.");
    if (DAYS.indexOf(v.day2) !== DAYS.indexOf(v.day1) + 1 || DAYS.indexOf(v.day1) < 0) out.push("The days are not consecutive weekdays.");
    if (!BATCHES.includes(v.batch)) out.push("The batch size is not one of the list.");
    return out;
  },
  answers: (v) => {
    const [h1, h2] = hours(v);
    return { "3": String(h1 - h2) };
  },
  // Second way: k/n1 − k/n2 = k(n2 − n1)/(n1 n2), exact in integers.
  checks: (v) => {
    const num = v.k * (v.n2 - v.n1), den = v.n1 * v.n2;
    return { "3": num % den === 0 ? String(num / den) : `${num}/${den}` };
  },
  key: (v) => `${v.k}|${v.n1}|${v.n2}`,
  features: (v) => {
    const [h1, h2] = hours(v);
    return {
      kDigits: String(v.k).length,
      machineDigits: `${String(v.n1).length}${String(v.n2).length}`,
      wholeHours: Number.isInteger(h1) && Number.isInteger(h2) ? "yes" : "no",
      multiple: v.n2 % v.n1 === 0 ? "yes" : "no",
    };
  },
  slots: (v) => {
    const [h1, h2] = hours(v);
    return {
      k: String(v.k), n1: String(v.n1), n2: String(v.n2), day1: v.day1, day2: v.day2,
      batch: String(v.batch), h1: String(h1), h2: String(h2), diff: String(h1 - h2),
    };
  },
};
export default maker;
