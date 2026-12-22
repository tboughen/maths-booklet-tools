/**
 * June 2024 2H Q9: a number N rounds to a 2 s.f. value with one decimal place (units digit u, tenths digit t).
 * (a) the least possible value of N; (b) judge a claim that N can be no more than the upper bound less 0.001
 * (because the upper bound itself rounds up): wrong, since values such as u.t49x lie between and still round down.
 * Difficulty kept: the rounded value is u.t with u 2 to 9 and t 1 to 8, so the lower bound never crosses a whole
 * number (no 6.95 from 7.0) and the upper bound never rolls the units over (no 8.0 from 7.95); the bounds have
 * three significant figures and two decimal places, as the exam's; the claim always stops at three decimal places.
 */
import type { ExamMaker } from "../../maker";

type V = { name: string; u: number; t: number };
const NAMES = ["Leila", "Amara", "Priya", "Sofia", "Hannah", "Zara", "Chloe", "Maya", "Ella", "Nadia"];
const ok = (v: V) => Number.isInteger(v.u) && Number.isInteger(v.t) && v.u >= 2 && v.u <= 9 && v.t >= 1 && v.t <= 8;

// First way: in thousandths, from the rounded value in tenths.
const lower = (v: V) => ((100 * (10 * v.u + v.t) - 50) / 1000).toFixed(2);
const claim = (v: V) => ((100 * (10 * v.u + v.t) + 49) / 1000).toFixed(3);
const upper = (v: V) => ((100 * (10 * v.u + v.t) + 50) / 1000).toFixed(3);
const next = (v: V) => ((10 * v.u + v.t + 1) / 10).toFixed(1);
// A model reason short enough for one answer line.
const reasonB = (c: string, ub: string, r: string) =>
  `No, ${c}1 is greater than ${c}, is less than ${ub}, and rounds to ${r}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q9",
  version: 1,
  title: "Lower bound and a claim about the upper bound (2 s.f.)",
  // The exam's own 7.3 stays allowed (the copy keeps its rules) but is never drawn.
  draw: (r) => {
    const v = { name: r.pick(NAMES), u: r.int(2, 9), t: r.int(1, 8) };
    return v.u === 7 && v.t === 3 ? null : v;
  },
  problems: (v) => [
    ...(ok(v) ? [] : ["The rounded value is not u.t with u 2 to 9 and t 1 to 8."]),
    ...(NAMES.includes(v.name) ? [] : ["The name is not one of the list."]),
  ],
  answers: (v) => ({ "9a": lower(v), "9b": reasonB(claim(v), upper(v), `${v.u}.${v.t}`) }),
  // Second way: by digits (t is 1 to 8, so nothing carries).
  checks: (v) => {
    const c = `${v.u}.${v.t}49`;
    return { "9a": `${v.u}.${v.t - 1}5`, "9b": reasonB(c, `${v.u}.${v.t}50`, `${v.u}.${v.t}`) };
  },
  key: (v) => `${v.u}.${v.t}|${v.name}`,
  features: (v) => ({
    rounded: "2 s.f., one decimal place, units 2 to 9",
    lowerBound: lower(v).replace(/\d/g, "d"),
    boundsInsideUnit: Math.floor(Number(lower(v))) === v.u && Math.floor(Number(upper(v))) === v.u ? "yes" : "no",
  }),
  slots: (v) => ({
    name: v.name,
    r: `${v.u}.${v.t}`,
    lb: lower(v),
    ub: upper(v),
    claim: claim(v),
    up: next(v),
    reason: reasonB(claim(v), upper(v), `${v.u}.${v.t}`),
  }),
};
export default maker;
