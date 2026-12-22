/**
 * June 2026 1H Q5: w workers take h hours to build one wall. (a) How long do m workers take to build k of the same
 * walls? (inverse proportion for the workers, direct proportion for the walls). (b) State an assumption behind (a).
 * Difficulty kept: 2 to 4 workers given, then more workers (m from w + 1 to 5, coprime to w), k from 2 to 5 walls
 * (coprime to m), all three counts different; h a multiple of m from 12 to 24 hours with h ÷ m at least 3, so every
 * usual route (w × h ÷ m × k, h × k ÷ m × w, w × h × k ÷ m) stays in whole numbers as the exam's does, worker-hours
 * a two-digit number and the answer a two-digit whole number of hours. Three P/A marks, the same steps; (b) the same
 * assumption (equal, steady work rate). The exam's own numbers are never drawn.
 */
import type { Features } from "../../../engine/family";
import { answerText, div, frac, mul } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { w: number; h: number; m: number; k: number };

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : Math.abs(x));
const ASSUMPTION = "The workers all build at the same rate";
const workerHours = (v: V) => v.w * v.h;
/** First way: one worker's time for one wall, shared by m workers, times k walls. */
const hoursA = (v: V) => (workerHours(v) / v.m) * v.k;

function problems(v: V): string[] {
  const out: string[] = [];
  const int = (x: number) => Number.isInteger(x);
  if (!(int(v.w) && v.w >= 2 && v.w <= 4)) out.push("The first number of workers is not 2 to 4.");
  if (!(int(v.m) && v.m > v.w && v.m <= 5)) out.push("The second number of workers is not more than the first and at most 5.");
  if (!(int(v.k) && v.k >= 2 && v.k <= 5)) out.push("The number of walls is not 2 to 5.");
  if (!(int(v.h) && v.h >= 12 && v.h <= 24)) out.push("The hours for one wall are not 12 to 24.");
  if (out.length) return out;
  if (new Set([v.w, v.m, v.k]).size < 3) out.push("Two of the counts (workers, workers, walls) are the same.");
  if (gcd(v.w, v.m) !== 1) out.push("The two numbers of workers share a factor.");
  if (gcd(v.k, v.m) !== 1) out.push("The number of walls shares a factor with the second number of workers.");
  if (v.h % v.m) out.push("The hours are not a multiple of the second number of workers.");
  else if (v.h / v.m < 3) out.push("The hours divided by the second number of workers is less than 3.");
  const wh = workerHours(v);
  if (wh < 10 || wh > 99) out.push("The worker-hours for one wall are not a two-digit number.");
  const t = hoursA(v);
  if (!(int(t) && t >= 10 && t <= 99)) out.push("The answer is not a two-digit whole number of hours.");
  return out;
}

const EXAM: V = { w: 3, h: 15, m: 5, k: 4 };
const ALL: V[] = [];
for (let w = 2; w <= 4; w++)
  for (let m = w + 1; m <= 5; m++)
    for (let k = 2; k <= 5; k++)
      for (let h = 12; h <= 24; h++) {
        const v = { w, h, m, k };
        const exam = w === EXAM.w && h === EXAM.h && m === EXAM.m && k === EXAM.k;
        if (!exam && !problems(v).length && hoursA(v) !== hoursA(EXAM)) ALL.push(v);
      }
/** Grouped by answer so no answer dominates a class set. */
const BY_ANSWER = [...new Set(ALL.map(hoursA))].map((t) => ALL.filter((v) => hoursA(v) === t));

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q5",
  version: 1,
  title: "Workers and walls: inverse then direct proportion; an assumption",
  draw: (r) => ({ ...r.pick(r.pick(BY_ANSWER)) }),
  problems,
  answers: (v) => ({ "5a": String(hoursA(v)), "5b": ASSUMPTION }),
  // Second way: scale by fractions, h × (w/m) for one wall with m workers, then × k, exactly.
  checks: (v) => ({
    "5a": answerText(mul(mul(frac(v.h), div(frac(v.w), frac(v.m))), frac(v.k))),
    "5b": v.m > v.w ? ASSUMPTION : "more workers should not be slower",
  }),
  key: (v) => `${v.w}|${v.h}|${v.m}|${v.k}`,
  features: (v): Features => ({
    workers: v.m > v.w ? "more workers than given" : "other",
    coprime: gcd(v.w, v.m) === 1 && gcd(v.k, v.m) === 1 ? "m coprime to w and k" : "other",
    hoursPerNewWorker: v.h % v.m === 0 && v.h / v.m >= 3 ? "h ÷ m whole, at least 3" : "other",
    workerHours: workerHours(v) >= 10 && workerHours(v) <= 99 ? "two-digit" : "other",
    answer: Number.isInteger(hoursA(v)) && hoursA(v) >= 10 && hoursA(v) <= 99 ? "two-digit whole" : "other",
    distinct: new Set([v.w, v.m, v.k]).size === 3 ? "three different counts" : "other",
  }),
  slots: (v) => ({
    w: v.w, h: v.h, m: v.m, k: v.k,
    wh: workerHours(v),
    kh: v.k * v.h,
    hm: (v.h * v.w) / v.m,
    whk: workerHours(v) * v.k,
    frac: `{${v.w}/${v.m}}`,
    walls: v.k === 1 ? "wall" : "walls",
    T: hoursA(v),
    reason: ASSUMPTION,
  }),
};

export default maker;
