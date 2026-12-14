/**
 * SP1 averages and range of a list (Year 7, Measuring data; engine-first SP1, 13 Dec 2026):
 * SP1.03 range, SP1.04 mean, SP1.05 mode, SP1.06 median. Edexcel Foundation style ("Here are ... Work out the range",
 * "Write down the mode", "Find the median", "Work out the mean"; June 2022 2F Q3, June 2023 1F Q12, June 2026 1F Q10,
 * November 2023 1F Q1, June 2023 2F Q17). Shared pieces and Year 7 limits: ./sp1-helpers.ts.
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { add, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import {
  LIST_GAP, NAMES, answerLine, answerRow, ascending, card, checkSp1Template, decFrac, decText, fracDecimal, helpOf, levelsOf, listText,
  placesOf, starterOf, tallyOf, text, working, type Item, type Level,
} from "./sp1-helpers";

/* ------------------------------------------------------------------------------------------------------------ */
/* Contexts                                                                                                     */
/* ------------------------------------------------------------------------------------------------------------ */

/** A believable list: what it is (with {n} for how many), its unit, and the range of its values (in 10^-dp units). */
type Context = { id: string; words: string; unit: string; lo: number; hi: number; dp: number };
const WHOLE: Context[] = [
  { id: "goals", words: "the numbers of goals a team scored in {n} matches", unit: "", lo: 0, hi: 7, dp: 0 },
  { id: "marks", words: "the marks {n} students got in a test out of 50", unit: "", lo: 12, hi: 50, dp: 0 },
  { id: "ages", words: "the ages, in years, of {n} people at a party", unit: "years", lo: 8, hi: 65, dp: 0 },
  { id: "plants", words: "the heights, in cm, of {n} plants", unit: "cm", lo: 12, hi: 60, dp: 0 },
  { id: "books", words: "the numbers of books {n} students read last term", unit: "", lo: 0, hi: 15, dp: 0 },
  { id: "pages", words: "the numbers of pages in {n} books", unit: "", lo: 95, hi: 340, dp: 0 },
  // Three-dart totals (one turn): every whole number from 15 to 140 can be scored with three darts (a single dart
  // cannot score 37, 49 or 58).
  { id: "darts", words: "the scores Jo got with three darts in each of {n} turns", unit: "", lo: 15, hi: 140, dp: 0 },
  { id: "texts", words: "the numbers of texts Jo sent on {n} days", unit: "", lo: 3, hi: 40, dp: 0 },
];
const DECIMAL: Context[] = [
  { id: "sprint", words: "the times, in seconds, {n} students took to run 100 m", unit: "seconds", lo: 128, hi: 189, dp: 1 },
  { id: "jump", words: "the lengths, in metres, of {n} long jumps", unit: "m", lo: 21, hi: 59, dp: 1 },
  { id: "rain", words: "the amounts of rain, in mm, that fell on {n} days", unit: "mm", lo: 0, hi: 186, dp: 1 },
  { id: "babies", words: "the masses, in kg, of {n} new-born babies", unit: "kg", lo: 24, hi: 46, dp: 1 },
  { id: "pencils", words: "the lengths, in cm, of {n} pencils", unit: "cm", lo: 52, hi: 178, dp: 1 },
];
const NEGATIVE: Context[] = [
  { id: "temps", words: "the midday temperatures, in °C, in a town on {n} days in January", unit: "°C", lo: -8, hi: 9, dp: 0 },
  { id: "night", words: "the lowest temperatures, in °C, on {n} nights", unit: "°C", lo: -12, hi: 6, dp: 0 },
];
const ALL = [...WHOLE, ...DECIMAL, ...NEGATIVE];
const contextById = (id: string) => ALL.find((c) => c.id === id)!;
const wordsOf = (c: Context, n: number) => c.words.replace("{n}", String(n));
const lead = (c: Context, n: number) => { const w = wordsOf(c, n); return `Here are ${w}.`; };

/** Values of a list: m / 10^dp each, in the order printed, with their context. */
export type ListValues = { ctx: string; xs: number[] };
const dpOf = (v: ListValues) => contextById(v.ctx).dp;
const drawList = (r: Random, c: Context, n: number): ListValues => ({ ctx: c.id, xs: Array.from({ length: n }, () => r.int(c.lo, c.hi)) });
const suffixOf = (unit: string) => (unit === "years" ? "" : unit);

/** The plain card: the question, its help, working space and an answer line. */
function listCard(c: Context, xs: number[], ask: string, answer: string, unit: string, helpItems: Item[], space: number, starter: boolean): Item[] {
  const items: Item[] = [text(lead(c, xs.length)), text(listText(xs, c.dp)), text(ask)];
  if (!starter) items.push(...helpItems, working(space));
  items.push(answerLine(answer, suffixOf(unit)));
  return items;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* SP1.03 Range                                                                                                 */
/* ------------------------------------------------------------------------------------------------------------ */

export type RangeValues = ListValues & { missing?: { ends: "big" | "small"; range: number; name: string } };

const rangeOf = (xs: readonly number[]) => Math.max(...xs) - Math.min(...xs);
/** The range by ordering the list and taking the last from the first (the check's way). */
const rangeBySort = (xs: readonly number[]) => { const s = ascending(xs); return s[s.length - 1] - s[0]; };
/** The missing number, found from the range (answer's way): smallest + range, or largest − range. */
const missingByRange = (v: RangeValues) => (v.missing!.ends === "big" ? Math.min(...v.xs) + v.missing!.range : Math.max(...v.xs) - v.missing!.range);
/** The missing number, found by trying every candidate (the check's way). */
function missingBySearch(v: RangeValues): number | null {
  const c = contextById(v.ctx), hits: number[] = [];
  for (let x = c.lo - 100; x <= c.hi + 300; x++) {
    const all = [...v.xs, x];
    const fits = rangeBySort(all) === v.missing!.range && (v.missing!.ends === "big" ? v.xs.every((y) => x > y) : v.xs.every((y) => x < y));
    if (fits) hits.push(x);
  }
  return hits.length === 1 ? hits[0] : null;
}

const rangeLevels: Level<RangeValues>[] = [
  { level: 1, name: "Whole numbers", adds: "Five to seven whole numbers, not in order: the largest take away the smallest.",
    draw: (r) => drawList(r, r.pick(WHOLE), r.int(5, 7)) },
  { level: 2, name: "Longer lists", adds: "Eight to ten values, not in order: the largest and smallest are harder to spot.",
    draw: (r) => drawList(r, r.pick(WHOLE.filter((c) => c.unit || c.hi > 50)), r.int(8, 10)) },
  { level: 3, name: "Negative numbers", adds: "Temperatures below zero: the range counts up from the lowest through 0 (6 − −3 = 9).",
    draw(r) {
      // A window of temperatures that changes from card to card, so the ranges spread out (not all near 15).
      const c = r.pick(NEGATIVE), lo = r.int(c.lo, -2), hi = r.int(2, c.hi);
      return { ctx: c.id, xs: Array.from({ length: r.int(6, 8) }, () => r.int(lo, hi)) };
    } },
  { level: 4, name: "Decimals", adds: "Measurements to 1 decimal place: the range keeps its decimal place.",
    draw: (r) => drawList(r, r.pick(DECIMAL), r.int(5, 8)) },
  { level: 5, name: "Find a missing value", adds: "Work backwards: the range and all but the largest (or smallest) value are given.",
    draw(r) {
      const c = r.pick(WHOLE.filter((x) => x.hi - x.lo >= 20));
      const base = drawList(r, c, r.int(4, 6));
      const ends = r.chance(0.5) ? "big" : "small";
      const spread = rangeOf(base.xs);
      const range = spread + r.int(2, Math.max(3, Math.round((c.hi - c.lo) / 3)));
      return { ...base, missing: { ends, range, name: r.pick(NAMES) } };
    } },
];

export const sp103Range: QuestionFamily<RangeValues> = {
  id: "sp1.03-range", version: 1, objective: "SP1.03", title: "Work out the range of a set of numbers", levels: levelsOf(rangeLevels),
  draw: (r, level) => rangeLevels[level - 1].draw(r),
  problems(v, level) {
    const out: string[] = [];
    const c = contextById(v.ctx);
    if (new Set(v.xs).size < 3) out.push("The list has at least three different values.");
    if (v.missing) {
      const x = missingByRange(v);
      if (x < (c.id === "goals" || c.id === "books" ? 0 : 1)) out.push("The missing value is believable (not below 1).");
      if (x > c.hi + 40) out.push("The missing value is believable (not far above the others).");
      if (c.id === "darts" && x > 160) out.push("Three darts can score the missing value (160 or less).");
    } else {
      const s = ascending(v.xs);
      if (s.filter((y) => y === s[0]).length > 1 || s.filter((y) => y === s[s.length - 1]).length > 1) out.push("The largest and smallest values each appear once.");
      if (v.xs[0] === s[0] && v.xs[v.xs.length - 1] === s[s.length - 1]) out.push("The list is not in order.");
      if (v.xs[0] === s[s.length - 1] && v.xs[v.xs.length - 1] === s[0]) out.push("The list is not in reverse order.");
    }
    if (level === 3 && !(Math.min(...v.xs) < 0 && Math.max(...v.xs) > 0)) out.push("Level 3 has values both sides of 0.");
    if (level === 4 && v.xs.every((m) => m % 10 === 0)) out.push("Level 4 has decimal values.");
    return out;
  },
  answer: (v) => (v.missing ? decText(missingByRange(v), dpOf(v)) : decText(rangeOf(v.xs), dpOf(v))),
  check(v) {
    if (!v.missing) return decText(rangeBySort(v.xs), dpOf(v));
    const x = missingBySearch(v);
    return x === null ? "no single value" : decText(x, dpOf(v));
  },
  key: (v) => `${v.ctx}:${v.xs.join(",")}${v.missing ? `:${v.missing.ends}${v.missing.range}` : ""}`,
  features: (v): Features => ({ ctx: v.ctx, n: v.xs.length, ...(v.missing ? { ends: v.missing.ends } : {}) }),
  starterForm: true,
  card(v, template) {
    const help = helpOf(template), starter = starterOf(template), c = contextById(v.ctx), unit = suffixOf(c.unit);
    const answer = this.answer(v);
    if (v.missing) {
      const m = v.missing, words = wordsOf(c, v.xs.length + 1);
      const which = m.ends === "big" ? "larger" : "smaller";
      if (starter) return card([
        text(`Here are ${v.xs.length} of ${words}: ${listText(v.xs, c.dp)}.`),
        text(`The last value is ${m.ends === "big" ? "the largest" : "the smallest"}. The range is ${decText(m.range, c.dp)}. Find the last value.`),
        answerLine(answer, unit),
      ]);
      const items: Item[] = [
        text(`${m.name} writes down ${words}.`),
        text(`Here are ${v.xs.length} of the values.`), text(listText(v.xs, c.dp)),
        text(`The last value is ${which} than all the others. The range of all ${v.xs.length + 1} values is ${decText(m.range, c.dp)}.`),
        text("Work out the last value."),
      ];
      if (!starter) {
        if (help === "full") items.push(text(m.ends === "big" ? "The last value is the largest: smallest value + range." : "The last value is the smallest: largest value − range."));
        items.push(working(help === "none" ? 12 : 10));
      }
      items.push(answerLine(answer, unit));
      return card(items);
    }
    const helpItems = help === "full" ? [answerRow(decText(Math.max(...v.xs), c.dp), "Largest:"), answerRow(decText(Math.min(...v.xs), c.dp), "Smallest:")] : [];
    return card(listCard(c, v.xs, "Work out the range.", answer, c.unit, helpItems, help === "full" ? 8 : 12, starter));
  },
  checkTemplate: checkSp1Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* SP1.04 Mean                                                                                                  */
/* ------------------------------------------------------------------------------------------------------------ */

/**
 * kind "list": the mean of the list. "missing": n values have mean `mean`; all but one are given. "added": the mean
 * of the list is `mean`; one more value makes the mean `mean2` (the list itself is not printed, only how many).
 */
export type MeanValues =
  | (ListValues & { kind: "list" })
  | (ListValues & { kind: "missing"; mean: number })
  | { kind: "added"; ctx: string; n: number; mean: number; mean2: number };

const meanByTotal = (xs: readonly number[], dp: number): Fraction => div(decFrac(xs.reduce((a, b) => a + b, 0), dp), frac(xs.length));
/** The mean by an assumed mean (the first value) and the differences from it (the check's way). */
const meanByDifferences = (xs: readonly number[], dp: number): Fraction => {
  const base = xs[0];
  const diff = xs.reduce((a, x) => add(a, decFrac(x - base, dp)), frac(0));
  return add(decFrac(base, dp), div(diff, frac(xs.length)));
};

const meanLevels: Level<MeanValues>[] = [
  { level: 1, name: "Whole-number mean", adds: "Three to six whole numbers whose mean is a whole number: add them, divide by how many.",
    draw: (r) => ({ kind: "list", ...drawList(r, r.pick(WHOLE.filter((c) => c.hi <= 60)), r.int(3, 6)) }) },
  { level: 2, name: "Decimal mean", adds: "The total does not share exactly: the mean is a decimal (no rounding: 4 or 5 values).",
    draw: (r) => ({ kind: "list", ...drawList(r, r.pick(WHOLE.filter((c) => c.hi <= 60)), r.pick([4, 5])) }) },
  { level: 3, name: "Decimal values", adds: "Measurements to 1 decimal place: add decimals, then divide.",
    draw: (r) => ({ kind: "list", ...drawList(r, r.pick(DECIMAL.filter((c) => c.lo > 0)), r.pick([4, 5, 5])) }) },
  { level: 4, name: "Find a missing value", adds: "Work backwards: the mean gives the total (mean × how many), then take away the values given.",
    draw(r) {
      const c = r.pick(WHOLE.filter((x) => x.hi <= 60 && x.hi - x.lo >= 10)), n = r.int(4, 6);
      return { kind: "missing", ...drawList(r, c, n), mean: 0 };
    } },
  { level: 5, name: "One more value", adds: "Two means: work out both totals; the new value is the difference.",
    draw(r) {
      const c = r.pick(WHOLE.filter((x) => x.hi <= 60 && x.hi - x.lo >= 10)), n = r.int(3, 6);
      const mean = r.int(c.lo + 2, Math.round((c.lo + c.hi) / 2) + 3);
      const mean2 = mean + r.pick([-2, -1, 1, 1, 2, 2, 3]);
      return { kind: "added", ctx: c.id, n, mean, mean2 };
    } },
];

/** For "missing": the mean is the true mean of the whole list, and the last value printed is the missing one. */
const fixMissing = (v: MeanValues): MeanValues => {
  if (v.kind !== "missing") return v;
  const total = v.xs.reduce((a, b) => a + b, 0);
  return total % v.xs.length === 0 ? { ...v, mean: total / v.xs.length } : v;
};
const meanAnswer = (v: MeanValues): string => {
  const dp = contextById(v.ctx).dp;
  if (v.kind === "list") return fracDecimal(meanByTotal(v.xs, dp)) ?? "recurring";
  if (v.kind === "missing") return decText(v.mean * v.xs.length - v.xs.slice(0, -1).reduce((a, b) => a + b, 0));
  return decText(v.mean2 * (v.n + 1) - v.mean * v.n);
};
const meanCheck = (v: MeanValues): string => {
  const dp = contextById(v.ctx).dp;
  if (v.kind === "list") return fracDecimal(meanByDifferences(v.xs, dp)) ?? "recurring";
  // Each given value's difference from the mean must be balanced by the missing one.
  if (v.kind === "missing") return decText(v.mean - v.xs.slice(0, -1).reduce((a, x) => a + (x - v.mean), 0));
  // The new value is the new mean plus the rise shared by the old values: mean2 + n × (mean2 − mean).
  return decText(v.mean2 + v.n * (v.mean2 - v.mean));
};

export const sp104Mean: QuestionFamily<MeanValues> = {
  id: "sp1.04-mean", version: 1, objective: "SP1.04", title: "Calculate the mean of a set of data", levels: levelsOf(meanLevels),
  draw: (r, level) => fixMissing(meanLevels[level - 1].draw(r)!),
  problems(v, level) {
    const out: string[] = [];
    const c = contextById(v.ctx);
    if (v.kind === "list") {
      const m = meanByTotal(v.xs, c.dp), places = placesOf(m);
      if (new Set(v.xs).size < 3) out.push("The list has at least three different values.");
      if (level === 1 && m.d !== 1) out.push("Level 1 means are whole numbers.");
      if (level === 2 && (places === null || places === 0)) out.push("Level 2 means are exact decimals.");
      if (level === 3 && (places === null || places > 2)) out.push("Level 3 means have at most 2 decimal places.");
      if (level === 3 && v.xs.every((x) => x % 10 === 0)) out.push("Level 3 values are decimals.");
    }
    if (v.kind === "missing") {
      const total = v.xs.reduce((a, b) => a + b, 0);
      if (total % v.xs.length) out.push("The mean of the whole list is a whole number.");
      if (new Set(v.xs).size < 3) out.push("The list has at least three different values.");
      if (v.xs.slice(0, -1).includes(v.xs[v.xs.length - 1]) && level === 4) out.push("The missing value is not one of the others.");
    }
    if (v.kind === "added") {
      const x = v.mean2 * (v.n + 1) - v.mean * v.n;
      if (x < c.lo || x > c.hi) out.push("The new value is believable (inside the context's range).");
      if (x === v.mean || x === v.mean2) out.push("The new value is not either mean.");
    }
    return out;
  },
  answer: meanAnswer,
  check: meanCheck,
  key: (v) => (v.kind === "added" ? `added:${v.ctx}:${v.n}:${v.mean}:${v.mean2}` : `${v.kind}:${v.ctx}:${v.xs.join(",")}`),
  features: (v): Features => ({ kind: v.kind, ctx: v.ctx, n: v.kind === "added" ? v.n : v.xs.length }),
  starterForm: true,
  card(v, template) {
    const help = helpOf(template), starter = starterOf(template), c = contextById(v.ctx), unit = suffixOf(c.unit);
    const answer = meanAnswer(v);
    if (v.kind === "list") {
      const helpItems = help === "full" ? [answerRow(decText(v.xs.reduce((a, b) => a + b, 0), c.dp), "Total:"), text(`Mean = total ÷ ${v.xs.length}`)] : [];
      // A silent starter: the instruction and the list, a little working space (the context goes to fit the slot).
      if (starter) return card([text(`Work out the mean of these ${v.xs.length} values.`), text(listText(v.xs, c.dp)), working(8), answerLine(answer, unit)]);
      return card(listCard(c, v.xs, "Work out the mean.", answer, c.unit, helpItems, help === "full" ? 10 : 14, starter));
    }
    if (v.kind === "missing") {
      const n = v.xs.length, shown = v.xs.slice(0, -1);
      if (starter) return card([
        text(`The mean of ${n} values is ${v.mean}. Here are ${n - 1} of them: ${listText(shown, c.dp)}. Find the missing value.`),
        working(8), answerLine(answer, unit),
      ]);
      const items: Item[] = [
        text(`Here are ${wordsOf(c, n)}. One value is missing.`),
        text(`${listText(shown, c.dp)}${LIST_GAP}?`),
        text(`The mean of the ${n} values is ${v.mean}.`),
        text("Work out the missing value."),
      ];
      if (!starter) {
        if (help === "full") items.push(answerRow(String(v.mean * n), `Total of all ${n}:`), text("Missing value = total − the values given"));
        items.push(working(help === "full" ? 8 : 14));
      }
      items.push(answerLine(answer, unit));
      return card(items);
    }
    if (starter) return card([
      text(`The mean of ${v.n} values is ${v.mean}. One more value makes the mean of all ${v.n + 1} values ${v.mean2}. Find the value added.`),
      working(8), answerLine(answer, unit),
    ]);
    const items: Item[] = [
      text(`The mean of ${wordsOf(c, v.n)} is ${v.mean}.`),
      text(`One more value is added. The mean of the ${v.n + 1} values is ${v.mean2}.`),
      text("Work out the value that was added."),
    ];
    if (!starter) {
      if (help === "full") items.push(answerRow(String(v.mean * v.n), `Total of ${v.n}:`), answerRow(String(v.mean2 * (v.n + 1)), `Total of ${v.n + 1}:`));
      items.push(working(help === "full" ? 8 : 14));
    }
    items.push(answerLine(answer, unit));
    return card(items);
  },
  checkTemplate: checkSp1Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* SP1.05 Mode                                                                                                  */
/* ------------------------------------------------------------------------------------------------------------ */

type WordSet = { id: string; words: string; items: readonly string[] };
const WORDS: WordSet[] = [
  { id: "colours", words: "the colours of {n} cars in a car park", items: ["red", "blue", "black", "silver", "white", "grey"] },
  { id: "fruit", words: "the favourite fruits of {n} students", items: ["apple", "banana", "orange", "pear", "grape", "kiwi"] },
  { id: "pets", words: "the pets {n} students have", items: ["dog", "cat", "fish", "rabbit", "hamster", "bird"] },
  { id: "travel", words: "the ways {n} students travel to school", items: ["walk", "bus", "car", "bike", "train"] },
  { id: "letters", words: "the grades {n} students got", items: ["A", "B", "C", "D", "E"] },
  { id: "sports", words: "the favourite sports of {n} students", items: ["football", "netball", "hockey", "tennis", "rugby", "swimming"] },
];
export type ModeValues = { ctx: string; xs: (number | string)[] };
const isWords = (v: ModeValues) => WORDS.some((w) => w.id === v.ctx);
/** The modes by counting each value (answer's way), smallest first. */
function modesByCount(xs: readonly (number | string)[]): (number | string)[] {
  const t = tallyOf(xs), top = Math.max(...t.values());
  if (top === 1) return [];
  return [...t.entries()].filter(([, n]) => n === top).map(([x]) => x).sort((a, b) => (typeof a === "number" ? (a as number) - (b as number) : String(a).localeCompare(String(b))));
}
/** The modes by putting the list in order and finding the longest runs (the check's way). */
function modesByRuns(xs: readonly (number | string)[]): (number | string)[] {
  const s = [...xs].sort((a, b) => (typeof a === "number" ? (a as number) - (b as number) : String(a).localeCompare(String(b))));
  const runs: [number | string, number][] = [];
  for (const x of s) { const last = runs[runs.length - 1]; if (last && last[0] === x) last[1]++; else runs.push([x, 1]); }
  const top = Math.max(...runs.map((r) => r[1]));
  return top === 1 ? [] : runs.filter((r) => r[1] === top).map((r) => r[0]);
}
const modeText = (ms: (number | string)[], dp = 0) => (ms.length === 0 ? "No mode" : ms.map((m) => (typeof m === "number" ? decText(m, dp) : m)).join(" and "));
const modeDp = (v: ModeValues) => (isWords(v) ? 0 : contextById(v.ctx).dp);

const modeLevels: Level<ModeValues>[] = [
  { level: 1, name: "Numbers", adds: "Eight to twelve whole numbers, not in order, with one mode.",
    draw(r) { const c = r.pick(WHOLE.filter((x) => x.hi - x.lo <= 40 && x.hi - x.lo >= 6)); return drawList(r, c, r.int(8, 12)); } },
  { level: 2, name: "Words", adds: "Data that are words (colours, pets): the mode is the word that comes up most.",
    draw(r) { const w = r.pick(WORDS); const k = r.int(4, w.items.length); const pool = r.shuffle(w.items).slice(0, k); return { ctx: w.id, xs: Array.from({ length: r.int(9, 12) }, () => r.pick(pool)) }; } },
  { level: 3, name: "One mode, two modes or none", adds: "A list may have two modes, or no mode when every value comes up once.",
    draw(r) {
      const c = r.pick([...WHOLE.filter((x) => x.hi - x.lo >= 12), ...NEGATIVE]);
      const kind = r.pick(["one", "one", "one", "two", "two", "two", "two", "none"]);
      const n = r.int(7, 10);
      // Distinct values, then one or two of them repeated (twice or three times), so the case is the one drawn.
      const xs: number[] = [];
      while (xs.length < n) { const x = r.int(c.lo, c.hi); if (!xs.includes(x)) xs.push(x); }
      if (kind === "none") return { ctx: c.id, xs };
      const times = kind === "one" ? r.int(2, 3) : 2;
      const repeat = kind === "one" ? [xs[0]] : [xs[0], xs[1]];
      const base = xs.slice(repeat.length, n - repeat.length * (times - 1));
      return { ctx: c.id, xs: r.shuffle([...base, ...repeat.flatMap((x) => Array.from({ length: times }, () => x))]) };
    } },
];

export const sp105Mode: QuestionFamily<ModeValues> = {
  id: "sp1.05-mode", version: 1, objective: "SP1.05", title: "Find the mode of a set of data", levels: levelsOf(modeLevels),
  draw: (r, level) => modeLevels[level - 1].draw(r),
  problems(v, level) {
    const out: string[] = [];
    const ms = modesByCount(v.xs), t = tallyOf(v.xs), top = Math.max(...t.values());
    if (level < 3 && ms.length !== 1) out.push("Levels 1 and 2 have exactly one mode.");
    if (level < 3 && [...t.values()].filter((n) => n === top - 1).length > 2) out.push("The mode is not hidden among many near-ties.");
    if (level === 3) {
      if (ms.length > 2) out.push("At most two modes.");
      if (ms.length > 0 && top > 3) out.push("A mode comes up at most three times at level 3.");
    }
    if (new Set(v.xs).size < 3) out.push("The list has at least three different values.");
    if (top > Math.ceil(v.xs.length / 2)) out.push("The mode is not most of the list.");
    // Never already grouped in order: the mode must be found.
    const sorted = [...v.xs].sort();
    if (JSON.stringify(sorted) === JSON.stringify(v.xs)) out.push("The list is not in order.");
    if (ms.length === 1 && v.xs.slice(0, top).every((x) => x === ms[0])) out.push("The modes are not all at the start.");
    return out;
  },
  answer: (v) => modeText(modesByCount(v.xs), modeDp(v)),
  check: (v) => modeText(modesByRuns(v.xs), modeDp(v)),
  key: (v) => `${v.ctx}:${v.xs.join(",")}`,
  features: (v): Features => ({ ctx: v.ctx, modes: modesByCount(v.xs).length, n: v.xs.length }),
  starterForm: true,
  card(v, template, level) {
    const help = helpOf(template), starter = starterOf(template), answer = this.answer(v);
    const words = isWords(v) ? WORDS.find((w) => w.id === v.ctx)!.words.replace("{n}", String(v.xs.length)) : wordsOf(contextById(v.ctx), v.xs.length);
    const unit = isWords(v) ? "" : suffixOf(contextById(v.ctx).unit);
    const many = (level ?? 1) === 3 || modesByCount(v.xs).length !== 1;
    const listed = v.xs.map((x) => (typeof x === "number" ? decText(x, modeDp(v)) : x)).join(LIST_GAP);
    // A silent starter: the instruction first, then the list, nothing else (the context goes to fit the slot).
    if (starter) return card([text(many ? `Write down the mode of these ${v.xs.length} values. There may be two modes, or none.` : `Write down the mode of ${words}.`), text(listed), answerLine(answer, many && answer.includes(" and ") ? "" : answer === "No mode" ? "" : unit)]);
    const items: Item[] = [
      text(`Here are ${words}.`),
      text(v.xs.map((x) => (typeof x === "number" ? decText(x, modeDp(v)) : x)).join(LIST_GAP)),
      text(many ? "Write down the mode. There may be more than one mode, or no mode." : "Write down the mode."),
    ];
    if (!starter) {
      if (help === "full") items.push(text("Put the list in order, or count how many times each value comes up."));
      items.push(working(help === "full" ? 10 : 12));
    }
    items.push(answerLine(answer, many && answer.includes(" and ") ? "" : answer === "No mode" ? "" : unit));
    return card(items);
  },
  checkTemplate: checkSp1Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* SP1.06 Median                                                                                                */
/* ------------------------------------------------------------------------------------------------------------ */

export type MedianValues = ListValues;
/** The median by position: order the list, the ((n + 1) ÷ 2)th value, or the mean of the two middle ones. */
function medianByPosition(xs: readonly number[], dp: number): Fraction {
  const s = ascending(xs), n = s.length;
  return n % 2 ? decFrac(s[(n - 1) / 2], dp) : div(add(decFrac(s[n / 2 - 1], dp), decFrac(s[n / 2], dp)), frac(2));
}
/** The median by crossing off the largest and smallest in turn until one or two are left (the check's way). */
function medianByCrossing(xs: readonly number[], dp: number): Fraction {
  let s = ascending(xs);
  while (s.length > 2) s = s.slice(1, -1);
  return s.length === 1 ? decFrac(s[0], dp) : mul(add(decFrac(s[0], dp), decFrac(s[1], dp)), frac(1, 2));
}

const medianLevels: Level<MedianValues>[] = [
  { level: 1, name: "Odd number, in order", adds: "Five to nine values already in order: the middle one.",
    draw(r) { const v = drawList(r, r.pick(WHOLE), r.pick([5, 7, 7, 9])); return { ...v, xs: ascending(v.xs) }; } },
  { level: 2, name: "Odd number, not in order", adds: "Put the values in order first.",
    draw: (r) => drawList(r, r.pick(WHOLE), r.pick([5, 7, 7, 9])) },
  { level: 3, name: "Even number", adds: "An even number of values: the median is halfway between the two middle values (a whole number here).",
    draw: (r) => drawList(r, r.pick(WHOLE), r.pick([6, 6, 8, 10])) },
  { level: 4, name: "Even number, a half", adds: "The two middle values are an odd distance apart: the median ends in .5.",
    draw: (r) => drawList(r, r.pick(WHOLE), r.pick([6, 8, 8, 10])) },
  { level: 5, name: "Decimals and negatives", adds: "An even number of decimals or temperatures below zero: halfway between the middle two.",
    draw: (r) => drawList(r, r.pick([...DECIMAL, ...NEGATIVE]), r.pick([6, 8])) },
];

export const sp106Median: QuestionFamily<MedianValues> = {
  id: "sp1.06-median", version: 1, objective: "SP1.06", title: "Find the median of a set of data", levels: levelsOf(medianLevels),
  draw: (r, level) => medianLevels[level - 1].draw(r),
  problems(v, level) {
    const out: string[] = [];
    const dp = dpOf(v), n = v.xs.length, s = ascending(v.xs), m = medianByPosition(v.xs, dp);
    if (new Set(v.xs).size < Math.min(n, 4)) out.push("The list has at least four different values.");
    if (level >= 2 && (JSON.stringify(s) === JSON.stringify(v.xs) || JSON.stringify([...s].reverse()) === JSON.stringify(v.xs))) out.push("The list is not in order.");
    if (level >= 2) {
      // The middle of the list as printed is never the median (that would reward not ordering).
      const mid = n % 2 ? decFrac(v.xs[(n - 1) / 2], dp) : div(add(decFrac(v.xs[n / 2 - 1], dp), decFrac(v.xs[n / 2], dp)), frac(2));
      if (mid.n * m.d === m.n * mid.d) out.push("The middle of the unordered list is not the median.");
    }
    if (level === 3 && m.d !== 1) out.push("Level 3 medians are whole numbers.");
    if (level === 3 && s[n / 2 - 1] === s[n / 2]) out.push("Level 3 middle values differ.");
    if (level === 4 && placesOf(m) !== 1) out.push("Level 4 medians end in .5.");
    if (level === 5) {
      if (s[n / 2 - 1] === s[n / 2]) out.push("Level 5 middle values differ.");
      if (dp === 0 && !(s[0] < 0)) out.push("Temperature lists have values below zero.");
    }
    // Mean and median far apart is fine; the median is never the mode alone by luck at levels 3+.
    return out;
  },
  answer: (v) => fracDecimal(medianByPosition(v.xs, dpOf(v)))!,
  check: (v) => fracDecimal(medianByCrossing(v.xs, dpOf(v)))!,
  key: (v) => `${v.ctx}:${v.xs.join(",")}`,
  features: (v): Features => ({ ctx: v.ctx, n: v.xs.length, half: medianByPosition(v.xs, dpOf(v)).d === 1 ? "whole" : "part" }),
  starterForm: true,
  card(v, template) {
    const help = helpOf(template), starter = starterOf(template), c = contextById(v.ctx);
    const sorted = v.xs.every((x, i) => i === 0 || v.xs[i - 1] <= x);
    const step = sorted ? "The values are in order." : "Put the values in order.";
    const helpItems = help === "full" ? [text(v.xs.length % 2 ? `${step} The median is the middle value.` : `${step} The median is halfway between the two middle values.`)] : [];
    return card(listCard(c, v.xs, "Find the median.", this.answer(v), c.unit, helpItems, help === "full" ? 10 : 12, starter));
  },
  checkTemplate: checkSp1Template,
};

export const SP1_LISTS = [sp103Range, sp104Mean, sp105Mode, sp106Median] as unknown as QuestionFamily<never>[];
export const _test = { meanByTotal, meanByDifferences, medianByPosition, medianByCrossing, modesByCount, modesByRuns, rangeBySort, missingBySearch, sub };
