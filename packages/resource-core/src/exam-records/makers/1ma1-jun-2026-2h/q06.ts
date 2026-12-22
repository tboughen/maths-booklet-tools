/**
 * June 2026 2H Q6: money is invested at a compound rate for 3 years, an extra sum is then paid in, and the fourth year
 * earns a different (higher) annual rate; work out the total at the end of the fourth year, to the penny.
 * Difficulty kept: always 3 years at the first rate then one year at the second; both rates have one decimal place
 * (tenths digit never 0 or 5) between 3.1% and 6.9%, the second 0.8 to 2.0 points above the first; the start is a
 * 4-figure whole number of hundreds of pounds (not whole thousands), the deposit a 4-figure whole number of hundreds
 * (2000 to 4000); the first year's interest is a 1 d.p. amount, as the exam's; the answer is a 4-figure amount that
 * needs rounding to the penny and is never borderline (the part of a penny cut off is never within 0.05p of a half).
 * The exam's own values are never drawn.
 */
import type { Features } from "../../../engine/family";
import type { ExamMaker } from "../../maker";

/** P pounds at r1 tenths of a percent for 3 years, then D pounds added and one year at r2 tenths of a percent. */
type V = { P: number; r1: number; D: number; r2: number };
const YEARS = 3;

const okTenths = (t: number) => Number.isInteger(t) && t % 10 !== 0 && t % 10 !== 5;

/** Exact total after year 4 in units of 10^-12 pounds (BigInt): (P × (1000 + r1)³ + D × 10⁹) × (1000 + r2). */
const exactPico = (v: V) => {
  const m1 = BigInt(1000 + v.r1), m2 = BigInt(1000 + v.r2);
  return (BigInt(v.P) * m1 * m1 * m1 + BigInt(v.D) * 10n ** 9n) * m2;
};
/** Pennies (whole) and the leftover fraction of a penny, in units of 10^-10 penny. */
const pennies = (v: V) => {
  const e = exactPico(v), per = 10n ** 10n; // 10^-12 pounds per penny
  return { p: e / per, rem: Number(e % per) / 1e10 };
};
const money = (pence: bigint) => {
  const s = pence.toString();
  return `${s.slice(0, -2)}.${s.slice(-2)}`;
};
const roundedPence = (v: V) => {
  const { p, rem } = pennies(v);
  return rem >= 0.5 ? p + 1n : p;
};
/** A value in pounds shown as a mark scheme would: exact if it has at most `keep` decimals, else truncated with "...". */
const show = (x: number, keep: number) => {
  const r = Math.round(x * 10 ** keep) / 10 ** keep;
  if (Math.abs(r - x) < 1e-9) return String(r);
  const f = Math.floor(x * 10 ** keep + 1e-9) / 10 ** keep;
  return `${f.toFixed(keep)}...`;
};
const pct = (t: number) => (t / 10).toFixed(1);
const mult = (t: number) => (1 + t / 1000).toFixed(3);
const dec = (t: number) => (t / 1000).toFixed(3);

function problems(v: V): string[] {
  const out: string[] = [];
  if (!Number.isInteger(v.P) || v.P % 100 !== 0 || v.P < 2000 || v.P > 9900 || v.P % 1000 === 0)
    out.push("The start is not a 4-figure whole number of hundreds (not whole thousands) from £2000 to £9900.");
  if (!Number.isInteger(v.D) || v.D % 100 !== 0 || v.D < 2000 || v.D > 4000) out.push("The deposit is not £2000 to £4000 in whole hundreds.");
  if (!okTenths(v.r1) || v.r1 < 31 || v.r1 > 69) out.push("The first rate is not 3.1% to 6.9% with a tenths digit other than 0 or 5.");
  if (!okTenths(v.r2) || v.r2 < 31 || v.r2 > 69) out.push("The second rate is not 3.1% to 6.9% with a tenths digit other than 0 or 5.");
  if (out.length) return out;
  const gap = v.r2 - v.r1;
  if (gap < 8 || gap > 20) out.push("The second rate is not 0.8 to 2.0 points above the first.");
  if ((v.P * v.r1) % 1000 === 0) out.push("The first year's interest is a whole number of pounds, not a 1 d.p. amount.");
  const { rem } = pennies(v);
  if (rem === 0) out.push("The total is an exact number of pennies: no rounding is needed.");
  if (Math.abs(rem - 0.5) < 0.05) out.push("The part of a penny cut off is close to a half: the rounding is borderline.");
  const pounds = Number(roundedPence(v) / 100n);
  if (pounds < 1000 || pounds > 9999) out.push("The answer is not a 4-figure amount of pounds.");
  return out;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q6",
  version: 1,
  title: "Compound interest for 3 years, an extra deposit, then a year at a new rate",
  draw: (r) => {
    const v: V = { P: r.int(20, 99) * 100, r1: r.int(31, 59), D: r.int(20, 40) * 100, r2: 0 };
    v.r2 = v.r1 + r.int(8, 20);
    if (v.P === 3800 && v.r1 === 42 && v.D === 2500 && v.r2 === 56) return null;
    return v;
  },
  problems,
  // First way: exact closed form in BigInt, P × m1³ + D, × m2, rounded half-up to the penny.
  answers: (v) => ({ "6": money(roundedPence(v)) }),
  // Second way: year by year in floating point, adding each year's interest separately, rounded with toFixed.
  checks: (v) => {
    let x = v.P;
    for (let i = 0; i < YEARS; i++) x += (x * v.r1) / 1000;
    x += v.D;
    x += (x * v.r2) / 1000;
    return { "6": x.toFixed(2) };
  },
  key: (v) => `${v.P}|${v.r1}|${v.D}|${v.r2}`,
  features: (v): Features => {
    const p = problems(v);
    return {
      years: `${YEARS} then 1`,
      rates: p.some((s) => /rate/.test(s)) ? "other" : "1 d.p., 3.1-6.9%, second 0.8-2.0 higher",
      start: p.some((s) => /start/.test(s)) ? "other" : "4-figure hundreds",
      deposit: p.some((s) => /deposit/.test(s)) ? "other" : "4-figure hundreds",
      yearOne: p.some((s) => /first year/.test(s)) ? "whole" : "1 d.p.",
      answer: p.some((s) => /penn|answer/.test(s)) ? "other" : "4-figure pounds, rounded to the penny, not borderline",
    };
  },
  slots: (v) => {
    const m1 = 1 + v.r1 / 1000, m2 = 1 + v.r2 / 1000;
    const int1 = (v.P * v.r1) / 1000, y1 = v.P + int1, y2 = y1 * m1, y3 = v.P * m1 ** 3;
    const pre = y3 + v.D, total = pre * m2;
    const ans = money(roundedPence(v));
    const lo = Math.floor(total), hi = lo + 1;
    return {
      P: v.P, r1: pct(v.r1), D: v.D, r2: pct(v.r2), m1: mult(v.r1), m2: mult(v.r2), d1: dec(v.r1),
      int1: show(int1, 2), y1: show(y1, 2), int2: show(y1 * (v.r1 / 1000), 2), y2: show(y2, 2), y3: show(y3, 2),
      pre: show(pre, 2), total: show(total, 4), ans, lo, hi,
      si3: show(3 * int1, 2), siTot: show(v.P + 3 * int1, 2), down1: show(v.P - int1, 2),
    };
  },
};

export default maker;
