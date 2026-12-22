/**
 * June 2026 1H Q14: two similar containers have surface areas c·p² and c·q² (cm²); the smaller fills in t seconds from
 * a tap at a constant rate. Find the time to fill the larger one (non-calculator).
 * Difficulty kept: the areas share a common factor c that is not a square (so neither area is a square and the area
 * ratio must first be simplified to p² : q²); the length ratio p : q is a non-whole ratio with 2 <= p < q <= 5 and
 * p, q coprime (2 : 3, 2 : 5, 3 : 4 or 3 : 5); the smaller container's time is given and the larger one's found, so the
 * time is divided by p³ and multiplied by q³ to a whole number of seconds (t = m·p³ with m from 2). Same four marks:
 * length factor, volume factor, scale the time, answer. The exam's own answer is never a variant's answer.
 */
import type { Features } from "../../../engine/family";
import { div, frac, mul } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { p: number; q: number; c: number; m: number };

const PAIRS: readonly (readonly [number, number])[] = [[2, 3], [2, 5], [3, 4], [3, 5]];
/** Square-free common factors, so the given areas are never square numbers. */
const FACTORS = [2, 3, 5, 6, 7, 10];
const EXAM = { p: 2, q: 3, c: 10, m: 6 };
const EXAM_ANSWER = EXAM.m * EXAM.q ** 3;

const areaA = (v: V) => v.c * v.p ** 2;
const areaB = (v: V) => v.c * v.q ** 2;
const timeA = (v: V) => v.m * v.p ** 3;
const timeB = (v: V) => v.m * v.q ** 3;

const isqrt = (n: number) => { const r = Math.round(Math.sqrt(n)); return r * r === n ? r : NaN; };

function problems(v: V): string[] {
  const out: string[] = [];
  if (!PAIRS.some(([p, q]) => p === v.p && q === v.q)) out.push("The length ratio is not 2 : 3, 2 : 5, 3 : 4 or 3 : 5.");
  if (!FACTORS.includes(v.c)) out.push("The common factor of the areas is not a square-free number from the list.");
  if (!(Number.isInteger(v.m) && v.m >= 2)) out.push("The time for A is not a whole multiple (2 or more) of p³.");
  if (out.length) return out;
  if (timeA(v) < 16 || timeA(v) > 120) out.push("The time for A is not between 16 and 120 seconds.");
  if (timeB(v) > 400) out.push("The time for B is more than 400 seconds.");
  if (areaB(v) > 250) out.push("Container B's surface area is more than 250 cm².");
  return out;
}

/** Every (p, q, m) the rules allow, grouped by answer so no answer dominates; never the exam's answer. */
const COMBOS: V[] = [];
for (const [p, q] of PAIRS)
  for (let m = 2; m <= 20; m++) {
    const v = { p, q, c: 2, m };
    if (!problems(v).length && timeB(v) !== EXAM_ANSWER) COMBOS.push(v);
  }
const BY_ANSWER = [...new Set(COMBOS.map(timeB))].map((t) => COMBOS.filter((v) => timeB(v) === t));

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q14",
  version: 1,
  title: "Similar containers: surface areas to a filling time",
  draw: (r) => {
    const v = { ...r.pick(r.pick(BY_ANSWER)), c: r.pick(FACTORS) };
    return problems(v).length ? null : v;
  },
  problems,
  // First way: the time per p³ part, times q³.
  answers: (v) => ({ "14": String((timeA(v) / v.p ** 3) * v.q ** 3) }),
  // Second way, from the printed numbers only: area ratio B/A in lowest terms, square-rooted (top and bottom), cubed,
  // times A's time, as an exact fraction.
  checks: (v) => {
    const ratio = div(frac(areaB(v)), frac(areaA(v)));
    const k = frac(isqrt(ratio.n), isqrt(ratio.d));
    const t = mul(mul(mul(frac(timeA(v)), k), k), k);
    return { "14": t.d === 1 ? String(t.n) : `${t.n}/${t.d}` };
  },
  key: (v) => `${v.p}:${v.q}|${v.c}|${v.m}`,
  features: (v): Features => ({
    lengthRatio: v.p >= 2 && v.p < v.q && v.q <= 5 ? "non-whole p : q, 2 <= p < q <= 5" : "other",
    areas: FACTORS.includes(v.c) ? "common factor not a square: simplify before rooting" : "other",
    direction: "smaller container's time given, larger found",
    answer: Number.isInteger((timeA(v) / v.p ** 3) * v.q ** 3) ? "whole seconds" : "not whole",
  }),
  slots: (v) => ({
    areaA: areaA(v), areaB: areaB(v), tA: timeA(v), answer: timeB(v),
    p: v.p, q: v.q, p2: v.p ** 2, q2: v.q ** 2, p3: v.p ** 3, q3: v.q ** 3,
  }),
};
export default maker;
