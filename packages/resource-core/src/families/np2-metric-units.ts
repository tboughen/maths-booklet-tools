/**
 * np2.10-metric-units: NP2.10 Convert fluently between metric units of length, mass, volume/capacity and time (Year 7,
 * Place value and calculating). On every Edexcel Foundation sitting since 2017 (17 of 17, about 5 marks a sitting; GCSE
 * topic value, 29 Nov 2026): "Change 3.5 kg into grams", "Change 2400 ml into litres", "How many minutes are there in
 * 2.4 hours?".
 *
 * Levels: 1 Bigger to smaller unit, whole numbers (7 m into cm) · 2 Smaller to bigger unit, whole numbers given
 * (4500 g into kg) · 3 Decimals into a smaller unit (2.35 km into m) · 4 Answers less than 1 or with 2 decimal places
 * (250 g into kg) · 5 Hours and minutes (2.4 hours into minutes, 150 minutes into hours, 2 hours 25 minutes into
 * minutes). Pairs: mm and cm, cm and m, mm and m, m and km, g and kg, ml and litres.
 *
 * Exact numbers only: the amount is kept as a whole number of the pair's smaller unit (or of minutes). Each answer is
 * worked out two ways: moving the digits by the power of 10 (a digit string), and dividing the count exactly.
 */
import type { Features, QuestionFamily } from "../engine/family";
import { add, div, frac } from "../engine/fraction";
import { dec } from "./np17-review-helpers";
import { NB, checkA4Template, line, oneQuestion, scaled, shiftDigits, text } from "./retrieval-helpers";

// [small symbol, small word, big symbol, big word, how many small in one big (a power of 10)]
export const PAIRS = [
  ["mm", "millimetres", "cm", "centimetres", 10],
  ["cm", "centimetres", "m", "metres", 100],
  ["mm", "millimetres", "m", "metres", 1000],
  ["m", "metres", "km", "kilometres", 1000],
  ["g", "grams", "kg", "kilograms", 1000],
  ["ml", "millilitres", "litres", "litres", 1000],
] as const;
const places = (pair: number) => Math.log10(PAIRS[pair][4]);

export type MetricValues = {
  level: number;
  /** Levels 1 to 4: the index in PAIRS; level 5: -1. */
  pair: number;
  /** "down" into the smaller unit, "up" into the bigger unit; level 5: "h-m" hours into minutes, "hm-m" hours and minutes into minutes, "m-h" minutes into hours. */
  way: "down" | "up" | "h-m" | "hm-m" | "m-h";
  /** The amount as a whole number of the pair's smaller unit, or of minutes. */
  count: number;
};

/** The amount in the bigger unit, written exactly. */
const inBig = (v: MetricValues) => scaled(v.count, places(v.pair));
const inSmall = (v: MetricValues) => scaled(v.count, 0);
const hoursText = (minutes: number) => dec(div(frac(minutes), frac(60)));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function given(v: MetricValues): string {
  if (v.way === "h-m") return `${hoursText(v.count)} hours`;
  if (v.way === "hm-m") return `${plural(Math.floor(v.count / 60), "hour")} ${plural(v.count % 60, "minute")}`;
  if (v.way === "m-h") return `${v.count} minutes`;
  const [s, , b] = PAIRS[v.pair];
  return v.way === "down" ? `${inBig(v)}${NB}${b}` : `${inSmall(v)}${NB}${s}`;
}
function into(v: MetricValues): string {
  if (v.way === "h-m" || v.way === "hm-m") return "minutes";
  if (v.way === "m-h") return "hours";
  const [, sw, , bw] = PAIRS[v.pair];
  return v.way === "down" ? sw : bw;
}
const suffix = (v: MetricValues) => (v.way === "m-h" ? "hours" : v.way === "h-m" || v.way === "hm-m" ? "minutes" : v.way === "down" ? PAIRS[v.pair][0] : PAIRS[v.pair][2]);
const ask = (v: MetricValues) => `Change ${given(v)} into ${into(v)}.`;

/** Method 1: move the digits (a power of 10), or work with 60 for time. */
function byDigits(v: MetricValues): string {
  // Time, from the printed hours: whole hours × 60, then the tenths (6 minutes each) or quarters (15 minutes each).
  if (v.way === "h-m") {
    const [w, f = ""] = hoursText(v.count).split(".");
    const part = f.length === 1 ? Number(f) * 6 : f === "25" ? 15 : f === "5" ? 30 : f === "75" ? 45 : NaN;
    return String(Number(w) * 60 + (f ? part : 0));
  }
  if (v.way === "hm-m") { const [h, , m] = given(v).split(" "); return String(Number(h) * 60 + Number(m)); }
  if (v.way === "m-h") return hoursText(v.count);
  const p = places(v.pair);
  return v.way === "down" ? shiftDigits(inBig(v), p) : shiftDigits(inSmall(v), -p);
}
/** Method 2: exact division of the count. */
function byDivision(v: MetricValues): string {
  if (v.way === "h-m" || v.way === "hm-m") return dec(frac(v.count));
  if (v.way === "m-h") { let h = 0; while ((h + 1) * 60 <= v.count) h++; return dec(add(frac(h), frac(v.count - h * 60, 60))); } // whole hours, then the minutes left as a fraction of an hour
  return v.way === "down" ? dec(frac(v.count)) : dec(div(frac(v.count), frac(PAIRS[v.pair][4])));
}
const decimals = (s: string) => (s.split(".")[1] ?? "").length;

export const metricUnits: QuestionFamily<MetricValues> = {
  id: "np2.10-metric-units",
  version: 1,
  objective: "NP2.10",
  title: "Convert metric units and time",
  starterForm: true,
  levels: [
    { level: 1, name: "Into a smaller unit", adds: "A whole number into a smaller unit: multiply by 10, 100 or 1000, such as 7 m into centimetres." },
    { level: 2, name: "Into a bigger unit", adds: "A whole number into a bigger unit: divide by 10, 100 or 1000, such as 4500 g into kilograms (the answer may be a decimal)." },
    { level: 3, name: "Decimals into a smaller unit", adds: "A decimal into a smaller unit, such as 2.35 km into metres or 0.6 litres into millilitres." },
    { level: 4, name: "Small answers", adds: "Into a bigger unit with an answer less than 1 or with 2 decimal places, such as 250 g into kilograms." },
    { level: 5, name: "Hours and minutes", adds: "Time does not use 10s: decimal hours into minutes, hours and minutes into minutes, minutes into hours." },
  ],
  draw(r, level) {
    if (level === 5) {
      const way = r.pick(["h-m", "hm-m", "m-h"] as const);
      const hours = r.int(1, 6);
      // h-m and m-h: whole tenths or quarters of an hour; hm-m: any number of minutes.
      const extra = way === "hm-m" ? r.int(2, 58) : r.chance(0.5) ? 6 * r.int(1, 9) : 15 * r.int(1, 3);
      return { level, pair: -1, way, count: hours * 60 + extra };
    }
    const pair = r.int(0, PAIRS.length - 1), f = PAIRS[pair][4];
    if (level === 1) return { level, pair, way: "down", count: f * r.int(2, 40) };
    if (level === 2) {
      // Whole number given (no decimals), the answer whole or with 1 decimal place, at least 1.
      const tenths = r.int(11, 150);
      return { level, pair, way: "up", count: f >= 10 ? (tenths * f) / 10 : tenths };
    }
    if (level === 3) {
      // A decimal with 1 or 2 places (or 1 place when the factor is 10), from 0.1 to 20.
      const dp = f === 10 ? 1 : r.int(1, 2);
      const big = r.int(1, 20 * 10 ** dp);
      return { level, pair, way: "down", count: (big * f) / 10 ** dp };
    }
    // Level 4: into a bigger unit, the answer less than 1 (most) or with exactly 2 decimal places.
    const count = r.chance(0.6) ? r.int(1, f - 1) : r.int(f + 1, 9 * f);
    return { level, pair, way: "up", count };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!Number.isInteger(v.count) || v.count <= 0) out.push("The amount is a whole number of the smaller unit.");
    if (level === 5) {
      if (v.pair !== -1 || !["h-m", "hm-m", "m-h"].includes(v.way)) out.push("Level 5 converts hours and minutes.");
      const m = v.count % 60;
      if (m === 0) out.push("Not a whole number of hours.");
      if (v.count > 7 * 60) out.push("At most 7 hours.");
      if (v.way !== "hm-m" && m % 6 && m % 15) out.push("Decimal hours are whole tenths or quarters.");
      return out;
    }
    if (v.pair < 0 || v.pair >= PAIRS.length) out.push("A metric pair.");
    if (level === 5 || ["h-m", "hm-m", "m-h"].includes(v.way)) out.push("Only level 5 converts time.");
    const f = PAIRS[v.pair]?.[4] ?? 10;
    const big = v.count / f;
    const g = v.way === "down" ? inBig(v) : inSmall(v), a = byDigits(v);
    if (level === 1 && (v.way !== "down" || !Number.isInteger(big) || big < 2 || big > 40)) out.push("Level 1: a whole number from 2 to 40 into a smaller unit.");
    if (level === 2 && (v.way !== "up" || decimals(a) > 1 || big < 1)) out.push("Level 2: a whole number into a bigger unit, the answer at least 1 with at most 1 decimal place.");
    if (level === 3 && (v.way !== "down" || decimals(g) < 1 || decimals(g) > 2)) out.push("Level 3: a decimal with 1 or 2 places into a smaller unit.");
    if (level === 4 && (v.way !== "up" || !(big < 1 || decimals(a) === 2))) out.push("Level 4: into a bigger unit, the answer less than 1 or with 2 decimal places.");
    if (decimals(a) > 3 || decimals(g) > 2) out.push("At most 2 decimal places given and 3 in the answer.");
    if (big > (level === 1 ? 40 : 20)) out.push("At most 20 of the bigger unit (40 at level 1).");
    return out;
  },
  answer: (v) => `${byDigits(v)}${NB}${suffix(v)}`,
  check: (v) => `${byDivision(v)}${NB}${suffix(v)}`,
  key: (v) => `${v.way}|${v.pair}|${v.count}`,
  features(v): Features {
    return { pair: v.pair < 0 ? "time" : `${PAIRS[v.pair][0]}-${PAIRS[v.pair][2]}`, way: v.way, kind: v.pair < 0 ? "time" : v.pair <= 3 ? "length" : v.pair === 4 ? "mass" : "capacity" };
  },
  card(v, template) {
    const f = v.pair < 0 ? 60 : PAIRS[v.pair][4];
    const op = v.way === "down" || v.way === "h-m" || v.way === "hm-m" ? "×" : "÷";
    const one = v.pair >= 0 && PAIRS[v.pair][2] === "litres" ? "litre" : v.pair >= 0 ? PAIRS[v.pair][2] : "";
    const unit = v.pair < 0 ? `1${NB}hour = 60${NB}minutes` : `1${NB}${one} = ${f}${NB}${PAIRS[v.pair][0]}`;
    return oneQuestion(template, {
      ask: ask(v),
      part: given(v),
      full: [text(unit), line(`${op} ${f}`, "", "Multiply or divide by:")],
      frame: [line(String(f), "", v.pair < 0 ? "Minutes in an hour:" : `${PAIRS[v.pair][0]} in 1${NB}${one}:`)],
      answer: line(byDigits(v), suffix(v)),
    });
  },
  checkTemplate: checkA4Template,
};

export const NP2_METRIC = [metricUnits] as unknown as QuestionFamily<never>[];
