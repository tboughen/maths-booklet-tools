/**
 * June 2024 1H Q5: a driver travels a three-digit number of kilometres and pays a two-decimal-place number of euros
 * (below 1) for every 10 km. (a) Estimate the total cost by rounding both numbers to 1 significant figure. (b) Say
 * whether the estimate is an under- or overestimate, with a reason.
 * Difficulty kept: the distance is three digits that round DOWN to a hundred (tens digit 1 to 4, units not 0), the rate
 * is 0.ab with a from 3 to 9 that rounds DOWN to 0.a (b from 1 to 4), always per 10 km, so the estimate is
 * (hundred ÷ 10) × 0.a, a two-digit whole number, and (b) is always an underestimate because both were rounded down.
 */
import type { Features } from "../../../engine/family";
import type { ExamMaker } from "../../maker";

type V = { name: string; country: string; D: number; r100: number };

// Names with the pronoun the card prints at the start of its second sentence.
const NAMES: Record<string, string> = {
  Sophie: "She", Amir: "He", Grace: "She", Jack: "He", Priya: "She", Leon: "He", Hannah: "She", Owen: "He",
  Freya: "She", Kofi: "He", Isla: "She", Dev: "He",
};
// Countries whose motorway tolls are paid in euros.
const COUNTRIES = ["France", "Spain", "Italy", "Portugal", "Greece", "Croatia"];

const hundreds = (v: V) => Math.floor(v.D / 100);
const tenths = (v: V) => Math.floor(v.r100 / 10);
const estimate = (v: V) => hundreds(v) * tenths(v); // (100h ÷ 10) × 0.t = 10h × t / 10 = h × t
const REASON = "Underestimate, because both numbers were rounded down";
const rate = (r100: number) => `0.${String(r100).padStart(2, "0")}`;

/** Round a positive number to 1 significant figure, by its size (a separate way from reading the leading digits). */
function oneSigFig(x: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  return Math.round(Math.round(x / p) * p * 1e6) / 1e6;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q5",
  version: 1,
  title: "Estimate a cost per 10 km; under- or overestimate",
  draw: (r) => {
    const D = r.int(2, 9) * 100 + r.int(1, 4) * 10 + r.int(1, 9);
    const r100 = r.int(3, 9) * 10 + r.int(1, 4);
    const v = { name: r.pick(Object.keys(NAMES)), country: r.pick(COUNTRIES), D, r100 };
    return estimate(v) >= 10 ? v : null;
  },
  problems: (v) => {
    const out: string[] = [];
    if (!(v.name in NAMES)) out.push("The name is not one of the list.");
    if (!COUNTRIES.includes(v.country)) out.push("The country is not one of the list.");
    if (!Number.isInteger(v.D) || v.D < 200 || v.D > 999) out.push("The distance is not a three-digit number from 200.");
    else {
      if (v.D % 10 === 0) out.push("The distance ends in 0.");
      if (Math.floor((v.D % 100) / 10) < 1 || Math.floor((v.D % 100) / 10) > 4) out.push("The distance's tens digit is not 1 to 4, so it does not clearly round down.");
    }
    if (!Number.isInteger(v.r100) || v.r100 < 31 || v.r100 > 94) out.push("The rate is not 0.31 to 0.94.");
    else if (v.r100 % 10 < 1 || v.r100 % 10 > 4) out.push("The rate's second decimal digit is not 1 to 4, so it does not round down.");
    const e = estimate(v);
    if (e < 10 || e > 99) out.push("The estimate is not a two-digit whole number.");
    return out;
  },
  answers: (v) => ({ "5a": String(estimate(v)), "5b": REASON }),
  // Second way: round each printed number by its size to 1 s.f., work out rounded distance ÷ 10 × rounded rate in
  // hundredths, and compare each rounded number with the printed one for (b).
  checks: (v) => {
    const Dr = oneSigFig(v.D), rr = oneSigFig(v.r100 / 100);
    const hundredths = (Dr / 10) * Math.round(rr * 100);
    const a = String(hundredths / 100);
    const b = Dr < v.D && rr < v.r100 / 100 ? REASON : Dr > v.D && rr > v.r100 / 100 ? "Overestimate" : "Unclear";
    return { "5a": a, "5b": b };
  },
  key: (v) => `${v.name}|${v.country}|${v.D}|${v.r100}`,
  features: (v): Features => ({
    distance: v.D >= 100 && v.D <= 999 && v.D % 10 !== 0 && (v.D % 100) >= 10 && (v.D % 100) < 50 ? "three digits, rounds down" : "other",
    rate: v.r100 >= 30 && v.r100 < 100 && v.r100 % 10 !== 0 && v.r100 % 10 < 5 ? "0.ab below 1, rounds down" : "other",
    per: "10 km",
    estimate: Number.isInteger(estimate(v)) && estimate(v) >= 10 && estimate(v) <= 99 ? "two-digit whole number" : "other",
    direction: "underestimate",
  }),
  slots: (v) => ({
    name: v.name,
    pronoun: NAMES[v.name] ?? "They",
    pronounLower: (NAMES[v.name] ?? "They").toLowerCase(),
    country: v.country,
    D: String(v.D),
    rate: rate(v.r100),
    Dr: String(hundreds(v) * 100),
    rr: `0.${tenths(v)}`,
    D10: String(hundreds(v) * 10),
    est: String(estimate(v)),
    reason: REASON,
  }),
};
export default maker;
