/**
 * SP1 frequency tables (Year 7, Measuring data; engine-first SP1, 13 Dec 2026): SP1.07 construct and interpret
 * frequency tables, SP1.08 the mean from a frequency table, SP1.09 the mode from a frequency table, SP1.12 the median
 * from a frequency table. Edexcel Foundation style (June 2018 2F Q16 missing frequency, June 2019 3F Q18 mode and total,
 * June 2022 2F Q15 total and median, June 2025 3F Q19 median and mean, November 2024 3F Q15 mean). Tables are card
 * tables (tally cells print as five-bar gates); no chart (SP2 comes later). Shared pieces: ./sp1-helpers.ts.
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { add, div, frac, mul, type Fraction } from "../engine/fraction";
import {
  LIST_GAP, NAMES, answerLine, answerRow, card, checkSp1Template, fracDecimal, given, helpOf, hidden, levelsOf, ordinal, placesOf, starterOf,
  table, tallyCell, text, working, type Cell, type Item, type Level,
} from "./sp1-helpers";

/* ------------------------------------------------------------------------------------------------------------ */
/* Contexts                                                                                                     */
/* ------------------------------------------------------------------------------------------------------------ */

/**
 * A frequency table's context: the survey sentence (who asked how many; `some` without the number, for a question
 * that asks how many altogether), the first column's heading, its values (in table order), and for numbers a short
 * name for the product column and a total's words ("the total number of pets").
 */
type TableCtx = {
  id: string; ask: string; some: string; heading: string; values: readonly (number | string)[]; numeric: boolean;
  short?: string; totalWords?: string; who: string; more?: string;
};
const NUMERIC: TableCtx[] = [
  { id: "pets", ask: "{name} asked {n} students how many pets they have.", some: "{name} asked some students how many pets they have.", heading: "Number of pets", values: [0, 1, 2, 3, 4], numeric: true, short: "pets", totalWords: "the total number of pets", who: "students" },
  { id: "goals", ask: "{name} recorded the number of goals a team scored in each of {n} matches.", some: "{name} recorded the number of goals a team scored in each of its matches last season.", heading: "Number of goals", values: [0, 1, 2, 3, 4, 5], numeric: true, short: "goals", totalWords: "the total number of goals scored", who: "matches" },
  { id: "siblings", ask: "{name} asked {n} students how many brothers and sisters (siblings) they have.", some: "{name} asked some students how many brothers and sisters (siblings) they have.", heading: "Number of siblings", values: [0, 1, 2, 3, 4], numeric: true, short: "siblings", totalWords: "the total number of siblings", who: "students" },
  { id: "car", ask: "{name} counted the number of people in each of {n} cars.", some: "{name} counted the number of people in each car that drove past the school gate.", heading: "Number of people", values: [1, 2, 3, 4, 5], numeric: true, short: "people", totalWords: "the total number of people in the cars", who: "cars" },
  { id: "dice", ask: "{name} rolled a dice {n} times.", some: "{name} rolled a dice lots of times.", heading: "Score", values: [1, 2, 3, 4, 5, 6], numeric: true, short: "score", totalWords: "the total of all the scores", who: "rolls" },
  { id: "books", ask: "{name} asked {n} students how many books they read in the holiday.", some: "{name} asked some students how many books they read in the holiday.", heading: "Number of books", values: [0, 1, 2, 3, 4, 5], numeric: true, short: "books", totalWords: "the total number of books read", who: "students" },
  { id: "shoe", ask: "{name} recorded the shoe sizes of {n} students.", some: "{name} recorded the shoe sizes of some students.", heading: "Shoe size", values: [3, 4, 5, 6, 7, 8], numeric: true, short: "shoe size", who: "students" },
  { id: "sweets", ask: "{name} counted the sweets in each of {n} bags.", some: "{name} counted the sweets in some bags.", heading: "Number of sweets", values: [20, 21, 22, 23, 24], numeric: true, short: "sweets", totalWords: "the total number of sweets", who: "bags" },
  { id: "quiz", ask: "{name} recorded the scores of {n} students in a quiz marked out of 10.", some: "{name} recorded the scores of some students in a quiz marked out of 10.", heading: "Score", values: [5, 6, 7, 8, 9, 10], numeric: true, short: "score", totalWords: "the total of all the scores", who: "students" },
  { id: "age", ask: "{name} recorded the ages of the {n} children in a club.", some: "{name} recorded the ages of the children in a club.", heading: "Age (years)", values: [11, 12, 13, 14, 15], numeric: true, short: "age", who: "children" },
  { id: "sleep", ask: "{name} asked {n} students how many hours they slept last night.", some: "{name} asked some students how many hours they slept last night.", heading: "Hours of sleep", values: [6, 7, 8, 9, 10], numeric: true, short: "hours of sleep", totalWords: "the total number of hours slept", who: "students" },
];
const WORDY: TableCtx[] = [
  { id: "fruit", ask: "{name} asked {n} students to choose their favourite fruit.", some: "{name} asked some students to choose their favourite fruit.", heading: "Fruit", values: ["Apple", "Banana", "Orange", "Pear", "Grape"], numeric: false, who: "students" },
  { id: "travel", ask: "{name} asked {n} students how they travel to school.", some: "{name} asked some students how they travel to school.", heading: "Way to school", values: ["Walk", "Bus", "Car", "Bike"], numeric: false, who: "students" },
  { id: "colour", ask: "{name} recorded the colour of {n} cars in a car park.", some: "{name} recorded the colours of some cars in a car park.", heading: "Colour", values: ["Red", "Blue", "Black", "Silver", "White"], numeric: false, who: "cars" },
  { id: "pet", ask: "{name} asked {n} students which pet they would most like.", some: "{name} asked some students which pet they would most like.", heading: "Pet", values: ["Dog", "Cat", "Rabbit", "Fish", "Horse"], numeric: false, who: "students" },
  { id: "sport", ask: "{name} asked {n} students to choose their favourite sport.", some: "{name} asked some students to choose their favourite sport.", heading: "Sport", values: ["Football", "Netball", "Hockey", "Tennis", "Rugby"], numeric: false, who: "students" },
];
const ALL_CTX = [...NUMERIC, ...WORDY];
const ctxOf = (id: string) => ALL_CTX.find((c) => c.id === id)!;
const askOf = (c: TableCtx, name: string, n: number) => c.ask.replace("{name}", name).replace("{n}", String(n));
const vText = (x: number | string) => String(x);
/** "the mean number of pets", "the mean score", "the median shoe size". */
const statWords = (c: TableCtx, stat: "mean" | "median") => (["dice", "shoe", "quiz", "age"].includes(c.id) ? `the ${stat} ${c.short}` : `the ${stat} number of ${c.short}`);
/** The product column's short name ("Pets × frequency"). */
const COL: Record<string, string> = { siblings: "Siblings", car: "People", dice: "Score", shoe: "Size", sleep: "Hours", quiz: "Score", age: "Age" };
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const VERB: Record<string, string> = { pets: "have", siblings: "have", books: "read" };
const ONE: Record<string, string> = { pets: "pet", siblings: "sibling", books: "book", goals: "goal", people: "person" };
/** "2 pets", "1 pet": the context's short name after a number. */
const countOf = (n: number, short: string) => `${n} ${n === 1 ? (ONE[short] ?? short) : short}`;

/** A frequency table's values: the context, the frequencies (one a row, in table order) and a name. */
type Freq = { ctx: string; f: number[]; name: string };
const total = (f: readonly number[]) => f.reduce((a, b) => a + b, 0);
/**
 * How common each row is, for contexts where an even spread is not believable: a team scores 0 to 2 goals in most
 * matches and 5 goals rarely; most cars carry 1 or 2 people. Such a table takes one size from lo to hi, then each row
 * is the size times its weight, give or take a quarter (never below lo), so the mode is always a common value.
 */
const SHAPE: Record<string, readonly number[]> = { goals: [0.75, 1, 0.8, 0.45, 0.25, 0.12], car: [1, 0.85, 0.5, 0.4, 0.15] };
function drawFreq(r: Random, c: TableCtx, lo: number, hi: number): Freq {
  const w = SHAPE[c.id];
  if (!w) return { ctx: c.id, f: c.values.map(() => r.int(lo, hi)), name: r.pick(NAMES) };
  const size = r.int(Math.max(lo, 4), hi + 2);
  return { ctx: c.id, f: w.map((x) => { const s = Math.max(1, Math.round((x * size) / 4)); return Math.max(lo, Math.round(x * size) + r.int(-s, s)); }), name: r.pick(NAMES) };
}
/** The data a table counts, as a list (row by row): for the checks that work from the list. */
const expand = (v: Freq) => ctxOf(v.ctx).values.flatMap((x, i) => Array.from({ length: v.f[i] }, () => x));
const freqTable = (c: TableCtx, cells: (i: number) => Cell[], extra: string[] = []): Item =>
  table([c.heading, ...extra], c.values.map((x, i) => [given(vText(x)), ...cells(i)]));
/** The unique largest frequency's row, or −1 when there is a tie. */
function topRow(f: readonly number[]): number {
  const top = Math.max(...f);
  return f.filter((x) => x === top).length === 1 ? f.indexOf(top) : -1;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* SP1.07 Construct and interpret frequency tables                                                              */
/* ------------------------------------------------------------------------------------------------------------ */

/**
 * kind "tally": complete the frequency column from the tallies. "list": the raw data (in `order`), tally and
 * frequency to fill. "read": a question on a complete table. "missing": one frequency from the total.
 */
export type FtValues = Freq & (
  | { kind: "tally" }
  | { kind: "list"; order: number[] }
  | { kind: "read"; q: "total" | "more" | "atLeast" | "fewer" | "diff"; a: number; b: number }
  | { kind: "missing"; gap: number }
);

const readAnswer = (v: Extract<FtValues, { kind: "read" }>): number => {
  const vals = ctxOf(v.ctx).values;
  if (v.q === "total") return total(v.f);
  if (v.q === "diff") return v.f[v.a] - v.f[v.b];
  if (v.q === "more") return v.f.filter((_, i) => (vals[i] as number) > (vals[v.a] as number)).reduce((s, x) => s + x, 0);
  if (v.q === "atLeast") return v.f.filter((_, i) => (vals[i] as number) >= (vals[v.a] as number)).reduce((s, x) => s + x, 0);
  return v.f.filter((_, i) => (vals[i] as number) < (vals[v.a] as number)).reduce((s, x) => s + x, 0);
};
/** The same answers from the list of data (the check's way). */
const readCheck = (v: Extract<FtValues, { kind: "read" }>): number => {
  const data = expand(v), vals = ctxOf(v.ctx).values;
  if (v.q === "total") return data.length;
  if (v.q === "diff") return data.filter((x) => x === vals[v.a]).length - data.filter((x) => x === vals[v.b]).length;
  const t = vals[v.a] as number;
  return data.filter((x) => (v.q === "more" ? (x as number) > t : v.q === "atLeast" ? (x as number) >= t : (x as number) < t)).length;
};
const readQuestion = (v: Extract<FtValues, { kind: "read" }>): string => {
  const c = ctxOf(v.ctx), vals = c.values;
  if (v.q === "total") return c.id === "dice" ? `How many times did ${v.name} roll the dice?` : c.id === "goals" ? "How many matches did the team play?" : `How many ${c.who} are in the table altogether?`;
  const thing = c.short!;
  if (v.q === "diff") return diffQuestion(c, vals[v.a], vals[v.b]);
  const val = vals[v.a] as number;
  if (c.id === "goals") return v.q === "more" ? `In how many matches did the team score more than ${countOf(val, "goals")}?` : v.q === "atLeast" ? `In how many matches did the team score at least ${val} goals?` : `In how many matches did the team score fewer than ${val} goals?`;
  if (c.id === "dice") return v.q === "more" ? `How many times was the score more than ${val}?` : v.q === "atLeast" ? `How many times was the score ${val} or more?` : `How many times was the score less than ${val}?`;
  if (c.id === "shoe") return v.q === "more" ? `How many students have a shoe size bigger than ${val}?` : v.q === "atLeast" ? `How many students have a shoe size of ${val} or more?` : `How many students have a shoe size smaller than ${val}?`;
  if (c.id === "quiz") return v.q === "more" ? `How many students scored more than ${val}?` : v.q === "atLeast" ? `How many students scored ${val} or more?` : `How many students scored less than ${val}?`;
  if (c.id === "age") return v.q === "more" ? `How many children are older than ${val}?` : v.q === "atLeast" ? `How many children are ${val} or older?` : `How many children are younger than ${val}?`;
  if (c.id === "sweets") return v.q === "more" ? `How many bags had more than ${val} sweets?` : v.q === "atLeast" ? `How many bags had ${val} or more sweets?` : `How many bags had fewer than ${val} sweets?`;
  if (c.id === "sleep") return v.q === "more" ? `How many students slept for more than ${val} hours?` : v.q === "atLeast" ? `How many students slept for ${val} hours or more?` : `How many students slept for fewer than ${val} hours?`;
  if (c.id === "car") return v.q === "more" ? `How many cars had more than ${countOf(val, "people")} in them?` : v.q === "atLeast" ? `How many cars had ${val} or more people in them?` : `How many cars had fewer than ${val} people in them?`;
  const verb = VERB[c.id];
  return v.q === "more" ? `How many ${c.who} ${verb} more than ${countOf(val, thing)}?` : v.q === "atLeast" ? `How many ${c.who} ${verb} ${val} or more ${thing}?` : `How many ${c.who} ${verb} fewer than ${val} ${thing}?`;
};

/** "How many more ... than ...?" in each context's own words ("chose" only where people chose). */
function diffQuestion(c: TableCtx, a: number | string, b: number | string): string {
  const x = String(a).toLowerCase(), y = String(b).toLowerCase();
  const go = (w: string) => (w === "walk" ? "walk" : `come by ${w}`);
  switch (c.id) {
    case "goals": return `In how many more matches did the team score ${countOf(a as number, "goals")} than ${countOf(b as number, "goals")}?`;
    case "dice": return `How many more times was the score ${a} than ${b}?`;
    case "shoe": return `How many more students have shoe size ${a} than shoe size ${b}?`;
    case "quiz": return `How many more students scored ${a} than ${b}?`;
    case "age": return `How many more children are aged ${a} than aged ${b}?`;
    case "sweets": return `How many more bags had ${a} sweets than ${b} sweets?`;
    case "sleep": return `How many more students slept for ${a} hours than for ${b} hours?`;
    case "car": return `How many more cars had ${countOf(a as number, "people")} in them than ${countOf(b as number, "people")}?`;
    case "pets": case "siblings": case "books": return `How many more students ${VERB[c.id]} ${countOf(a as number, c.short!)} than ${countOf(b as number, c.short!)}?`;
    case "colour": return `How many more cars were ${x} than ${y}?`;
    case "travel": return `How many more students ${go(x)} than ${go(y)}?`;
    default: return `How many more students chose ${x} than ${y}?`;
  }
}

const ftLevels: Level<FtValues>[] = [
  { level: 1, name: "Tally to frequency", adds: "Count the tally marks in each row and write the frequency.",
    draw: (r) => ({ kind: "tally", ...drawFreq(r, r.pick(ALL_CTX), 1, 12) }) },
  { level: 2, name: "From a list of data", adds: "Sort a list of data into the table: tally each value, then write the frequencies.",
    draw(r) {
      const c = r.pick([...NUMERIC.filter((x) => x.values.length <= 5), ...WORDY.filter((x) => x.values.length <= 4)]);
      const v = drawFreq(r, c, 1, 6);
      const order = r.shuffle(expand(v).map((x) => c.values.indexOf(x)));
      return { kind: "list", ...v, order };
    } },
  { level: 3, name: "Read the table", adds: "Use a complete table: how many altogether, how many more, how many more than or fewer than a value.",
    draw(r) {
      const c = r.pick(ALL_CTX);
      const v = drawFreq(r, c, 1, 15);
      const q = c.numeric ? r.pick(["total", "more", "more", "atLeast", "fewer", "diff"] as const) : r.pick(["total", "diff", "diff"] as const);
      const k = c.values.length;
      const a = q === "diff" ? r.int(0, k - 1) : q === "more" ? r.int(0, k - 3) : r.int(2, k - 1);
      let b = r.int(0, k - 1);
      if (q === "diff") while (b === a) b = r.int(0, k - 1);
      return { kind: "read", ...v, q, a, b };
    } },
  { level: 4, name: "A missing frequency", adds: "Work backwards: the total is given and one frequency is missing.",
    draw(r) { const c = r.pick(ALL_CTX); const v = drawFreq(r, c, 2, 16); return { kind: "missing", ...v, gap: r.int(0, c.values.length - 1) }; } },
];

export const sp107FrequencyTable: QuestionFamily<FtValues> = {
  id: "sp1.07-frequency-table", version: 1, objective: "SP1.07", title: "Construct and interpret frequency tables", levels: levelsOf(ftLevels),
  draw: (r, level) => ftLevels[level - 1].draw(r),
  problems(v) {
    const out: string[] = [];
    if (new Set(v.f).size < 3) out.push("At least three different frequencies.");
    if (v.kind === "list" && total(v.f) > 22) out.push("A list to sort has at most 22 values.");
    if (v.kind === "list" && total(v.f) < 12) out.push("A list to sort has at least 12 values.");
    if (v.kind === "read") {
      const ans = readAnswer(v);
      if (ans <= 0) out.push("The answer is a positive number.");
      if (v.q !== "total" && v.q !== "diff" && v.f.filter((_, i) => i !== v.a).length < 2) out.push("The question uses more than one row.");
      if ((v.q === "more" || v.q === "fewer" || v.q === "atLeast") && [ans].some((x) => v.f.includes(x))) out.push("The answer is not one frequency read off (it adds rows).");
    }
    if (v.kind === "missing" && v.f[v.gap] < 3) out.push("The missing frequency is at least 3.");
    return out;
  },
  answer(v) {
    if (v.kind === "tally" || v.kind === "list") return v.f.join(LIST_GAP);
    if (v.kind === "read") return String(readAnswer(v));
    return String(total(v.f) - v.f.reduce((s, x, i) => (i === v.gap ? s : s + x), 0));
  },
  check(v) {
    const c = ctxOf(v.ctx);
    if (v.kind === "tally") return c.values.map((x) => expand(v).filter((y) => y === x).length).join(LIST_GAP);
    if (v.kind === "list") return c.values.map((_, i) => v.order.filter((j) => j === i).length).join(LIST_GAP);
    if (v.kind === "read") return String(readCheck(v));
    // Count up from the given frequencies to the total.
    let n = 0, sum = v.f.reduce((s, x, i) => (i === v.gap ? s : s + x), 0);
    while (sum < total(v.f)) { sum++; n++; }
    return String(n);
  },
  key: (v) => `${v.kind}:${v.ctx}:${v.f.join(",")}${v.kind === "read" ? `:${v.q}${v.a}${v.b}` : v.kind === "missing" ? `:${v.gap}` : v.kind === "list" ? `:${v.order.join("")}` : ""}`,
  features: (v): Features => ({ kind: v.kind, ctx: v.ctx, ...(v.kind === "read" ? { q: v.q } : {}) }),
  card(v, template) {
    const help = helpOf(template), starter = starterOf(template), c = ctxOf(v.ctx), n = total(v.f);
    // A question on how many altogether leaves the number out of the survey sentence, which would give it away.
    const items: Item[] = [text(v.kind === "read" && v.q === "total" ? c.some.replace("{name}", v.name) : askOf(c, v.name, n))];
    if (v.kind === "tally") {
      items.push(text("The tally chart shows the results."), freqTable(c, (i) => [tallyCell(v.f[i], "supplied"), hidden(String(v.f[i]))], ["Tally", "Frequency"]), text("Complete the frequency column."));
      return card(items);
    }
    if (v.kind === "list") {
      items.splice(0, 1, text(askOf(c, v.name, n).replace(/\.$/, ". Here are the results.")));
      items.push(text(v.order.map((i) => vText(c.values[i]).toLowerCase()).join(LIST_GAP)));
      items.push(text("Complete the frequency table."));
      items.push(freqTable(c, (i) => (help === "none" ? [{ text: "", state: "blank" }, hidden(String(v.f[i]))] : [tallyCell(v.f[i], "hidden"), hidden(String(v.f[i]))]), ["Tally", "Frequency"]));
      // Pupils draw the tallies: the tally column keeps room for 25 strokes, so the card prints full width.
      return help === "none" ? card(items) : { ...card(items), wide: true };
    }
    items.push(text("The table shows the results."), freqTable(c, (i) => (v.kind === "missing" && i === v.gap ? [hidden(String(v.f[i]))] : [given(String(v.f[i]))]), ["Frequency"]));
    if (v.kind === "read") {
      items.push(text(readQuestion(v)));
      if (!starter) items.push(working(help === "full" ? 8 : 10));
      items.push(answerLine(this.answer(v)));
      return card(items);
    }
    items.push(text("Work out the missing frequency."));
    if (!starter) {
      if (help === "full") items.push(text(`The frequencies add up to ${n}.`));
      items.push(working(10));
    }
    items.push(answerLine(this.answer(v)));
    return card(items);
  },
  checkTemplate: checkSp1Template,
};
/* The total is printed at level 4: the survey sentence names it. */

/* ------------------------------------------------------------------------------------------------------------ */
/* SP1.08 Mean from a frequency table                                                                           */
/* ------------------------------------------------------------------------------------------------------------ */

export type MeanFtValues = Freq & { ask: "total" | "mean" };
const fxTotal = (v: Freq) => ctxOf(v.ctx).values.reduce((s: number, x, i) => s + (x as number) * v.f[i], 0);
const meanFt = (v: Freq): Fraction => frac(fxTotal(v), total(v.f));
/** The mean from the data written out one by one (the check's way). */
const meanFromList = (v: Freq): Fraction => {
  const data = expand(v) as number[];
  return data.reduce((s, x) => add(s, frac(x, data.length)), frac(0));
};

const meanFtLevels: Level<MeanFtValues>[] = [
  { level: 1, name: "The total", adds: "Multiply each value by its frequency and add: the total the mean needs.",
    draw: (r) => ({ ask: "total", ...drawFreq(r, r.pick(NUMERIC.filter((c) => c.totalWords)), 1, 9) }) },
  { level: 2, name: "Whole-number mean", adds: "Divide the total by the total frequency (not by the number of rows); the mean is whole.",
    draw(r) {
      // The mean is aimed at one of the inner values, picked evenly, so no mean comes up far more often than the others.
      const pairs = NUMERIC.filter((x) => !["goals", "siblings", "books"].includes(x.id)).flatMap((x) => { const k = x.values.length; return (x.values as number[]).slice(Math.floor((k - 1) / 3), Math.ceil((2 * (k - 1)) / 3) + 1).map((w) => [x, w] as const); });
      const [c, want] = r.pick(pairs);
      for (let i = 0; i < 300; i++) { const v = drawFreq(r, c, 1, 9); const m = meanFt(v); if (m.d === 1 && m.n === want) return { ask: "mean", ...v }; }
      return null;
    } },
  { level: 3, name: "Decimal mean", adds: "The mean is a decimal (no rounding), and a value of 0 adds nothing to the total but counts in the frequency.",
    draw: (r) => ({ ask: "mean", ...drawFreq(r, r.pick(NUMERIC.filter((c) => c.values[0] === 0 || c.id === "car" || c.id === "dice")), 1, 9) }) },
];

export const sp108MeanFrequency: QuestionFamily<MeanFtValues> = {
  id: "sp1.08-mean-frequency", version: 1, objective: "SP1.08", title: "Calculate the mean from a frequency table", levels: levelsOf(meanFtLevels),
  draw: (r, level) => meanFtLevels[level - 1].draw(r),
  problems(v, level) {
    const out: string[] = [];
    const m = meanFt(v), n = total(v.f), places = placesOf(m);
    if (new Set(v.f).size < 3) out.push("At least three different frequencies.");
    if (n < 15 || n > 40) out.push("Between 15 and 40 in the survey.");
    if (level === 2 && m.d !== 1) out.push("Level 2 means are whole numbers.");
    if (level === 3 && (places === null || places === 0 || places > 2)) out.push("Level 3 means are decimals with at most 2 places.");
    if (level === 3 && ctxOf(v.ctx).values[0] === 0 && v.f[0] < 2) out.push("The 0 row has a frequency of at least 2.");
    return out;
  },
  answer: (v) => (v.ask === "total" ? String(fxTotal(v)) : fracDecimal(meanFt(v)) ?? "recurring"),
  check: (v) => (v.ask === "total" ? String((expand(v) as number[]).reduce((a, b) => a + b, 0)) : fracDecimal(meanFromList(v)) ?? "recurring"),
  key: (v) => `${v.ask}:${v.ctx}:${v.f.join(",")}`,
  features: (v): Features => ({ ask: v.ask, ctx: v.ctx }),
  card(v, template) {
    const help = helpOf(template), c = ctxOf(v.ctx), n = total(v.f);
    const product = `${COL[c.id] ?? cap(c.short!)} × frequency`;
    const extra = help === "none" ? [] : [product];
    const rows = c.values.map((x, i) => [given(vText(x)), given(String(v.f[i])), ...(help === "none" ? [] : [hidden(String((x as number) * v.f[i]))])]);
    if (help === "full") rows.push([given("Total"), hidden(String(n)), hidden(String(fxTotal(v)))]);
    const items: Item[] = [
      text(askOf(c, v.name, n)), text("The table shows the results."),
      table([c.heading, "Frequency", ...extra], rows),
      text(v.ask === "total" ? `Work out ${c.totalWords}.` : `Work out ${statWords(c, "mean")}.`),
    ];
    if (v.ask === "mean" && help === "full") items.push(text(`Mean = total of the last column ÷ total frequency`));
    items.push(working(help === "none" ? 14 : 8), answerLine(this.answer(v)));
    // A third column for the pupil's products does not fit half a page: those cards print full width.
    return help === "none" ? card(items) : { ...card(items), wide: true };
  },
  checkTemplate: checkSp1Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* SP1.09 Mode from a frequency table                                                                           */
/* ------------------------------------------------------------------------------------------------------------ */

export type ModeFtValues = Freq & { form: "numbers" | "tally" | "more"; extra?: { row: number; k: number } };
const modeRow = (v: ModeFtValues) => {
  const f = v.extra ? v.f.map((x, i) => (i === v.extra!.row ? x + v.extra!.k : x)) : v.f;
  return topRow(f);
};
/** The mode from the list of data (the check's way): the value that comes up most. */
const modeFromList = (v: ModeFtValues) => {
  const data = [...expand(v), ...(v.extra ? Array.from({ length: v.extra.k }, () => ctxOf(v.ctx).values[v.extra!.row]) : [])];
  const counts = new Map<number | string, number>();
  for (const x of data) counts.set(x, (counts.get(x) ?? 0) + 1);
  const top = Math.max(...counts.values());
  const tops = [...counts.entries()].filter(([, k]) => k === top);
  return tops.length === 1 ? vText(tops[0][0]) : "tie";
};

const modeFtLevels: Level<ModeFtValues>[] = [
  { level: 1, name: "Numbers", adds: "The mode is the value with the highest frequency (the value, not the frequency).",
    draw: (r) => ({ form: "numbers", ...drawFreq(r, r.pick(NUMERIC), 1, 12) }) },
  { level: 2, name: "Tally marks and words", adds: "The frequencies are tally marks to count; the values may be words.",
    draw: (r) => ({ form: "tally", ...drawFreq(r, r.pick(ALL_CTX), 1, 13) }) },
  { level: 3, name: "After more results", adds: "More results are added to one row: work out the new frequencies, then the mode (it may change, or stay the same).",
    draw(r) {
      // About half the cards: the new results overtake the old mode; the rest: they add to another row but stay below
      // it, so the mode does not change. Either way the added row is never the old mode's row, so the answer cannot be
      // copied from the sentence. Contexts with a believable shape (goals, people in a car) add only to common rows.
      const c = r.pick(ALL_CTX), v = drawFreq(r, c, 2, 12), top = topRow(v.f);
      if (top < 0) return null;
      const rows = c.values.map((_, i) => i).filter((i) => i !== top && (SHAPE[c.id]?.[i] ?? 1) >= 0.75);
      if (!rows.length) return null;
      const row = r.pick(rows), gapTo = v.f[top] - v.f[row];
      const overtake = r.chance(0.5);
      if (!overtake && gapTo < 3) return null;
      const k = overtake ? gapTo + r.int(1, 3) : r.int(2, gapTo - 1);
      if (k < 2 || k > 8) return null;
      return { form: "more", ...v, extra: { row, k } };
    } },
];

export const sp109ModeFrequency: QuestionFamily<ModeFtValues> = {
  id: "sp1.09-mode-frequency", version: 1, objective: "SP1.09", title: "Find the mode from a frequency table", levels: levelsOf(modeFtLevels),
  draw: (r, level) => modeFtLevels[level - 1].draw(r),
  problems(v) {
    const out: string[] = [];
    if (topRow(v.f) < 0) out.push("One value has the highest frequency.");
    if (new Set(v.f).size < 3) out.push("At least three different frequencies.");
    const c = ctxOf(v.ctx);
    if (c.numeric && v.f.includes(c.values[topRow(v.f)] as number)) out.push("The mode's value is not also a frequency in the table (no muddle between them).");
    if (v.form === "more") {
      if (modeRow(v) < 0) out.push("One value has the highest frequency after the new results.");
      if (v.extra!.row === topRow(v.f)) out.push("The new results go to a row that is not the old mode.");
      const after = v.f.map((x, i) => (i === v.extra!.row ? x + v.extra!.k : x));
      if (c.numeric && after.includes(c.values[modeRow(v)] as number)) out.push("The new mode is not also a frequency.");
    }
    return out;
  },
  answer: (v) => vText(ctxOf(v.ctx).values[modeRow(v)]),
  check: modeFromList,
  key: (v) => `${v.form}:${v.ctx}:${v.f.join(",")}${v.extra ? `:${v.extra.row}+${v.extra.k}` : ""}`,
  features: (v): Features => ({ form: v.form, ctx: v.ctx, row: modeRow(v), ...(v.extra ? { changes: modeRow(v) === v.extra.row ? "yes" : "no" } : {}) }),
  card(v, template) {
    const help = helpOf(template), starter = starterOf(template), c = ctxOf(v.ctx), n = total(v.f);
    const cells = (i: number): Cell[] => [v.form === "tally" ? tallyCell(v.f[i], "supplied") : given(String(v.f[i]))];
    const items: Item[] = [text(askOf(c, v.name, n)), text(v.form === "tally" ? "The tally chart shows the results." : "The table shows the results."), freqTable(c, cells, [v.form === "tally" ? "Tally" : "Frequency"])];
    if (v.form === "more") {
      const x = c.values[v.extra!.row];
      const k = v.extra!.k, lower = String(x).toLowerCase();
      const who = c.id === "dice" ? `${v.name} rolls the dice ${k} more times and gets ${x} every time.`
        : c.id === "goals" ? `The team plays ${k} more matches and scores ${countOf(x as number, "goals")} in each.`
        : c.id === "car" ? `${k} more cars are counted. Each has ${countOf(x as number, "people")} in it.`
        : c.id === "shoe" ? `${k} more students are added. They all have shoe size ${x}.`
        : c.id === "quiz" ? `${k} more students take the quiz. They all score ${x}.`
        : c.id === "age" ? `${k} more children join the club. They are all ${x}.`
        : c.id === "sweets" ? `${k} more bags are counted. Each has ${x} sweets.`
        : c.id === "sleep" ? `${k} more students are asked. They each slept for ${x} hours.`
        : c.numeric ? `${k} more students are asked. They each ${VERB[c.id] === "read" ? "read" : "have"} ${countOf(x as number, c.short!)}.`
        : c.id === "colour" ? `${k} more cars park. They are all ${lower}.`
        : c.id === "travel" ? `${k} more students are asked. They all ${x === "Walk" ? "walk" : `come by ${lower}`}.`
        : `${k} more students are asked. They all choose ${lower}.`;
      items.push(text(who), text("Write down the mode now."));
    } else items.push(text(c.id === "dice" ? "Write down the modal score." : "Write down the mode."));
    if (!starter && help === "full") items.push(text(v.form === "more" ? "Add the new results to their row first." : "The mode is the value with the highest frequency."));
    if (!starter && help !== "full") items.push(working(8));
    items.push(answerLine(vText(c.values[modeRow(v)])));
    return card(items);
  },
  checkTemplate: checkSp1Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* SP1.12 Median from a frequency table                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

export type MedianFtValues = Freq;
/** The median by running totals: the ((n + 1) ÷ 2)th value, or halfway between the (n ÷ 2)th and next. */
function medianByRunning(v: Freq): Fraction {
  const vals = ctxOf(v.ctx).values as readonly number[], n = total(v.f);
  const at = (k: number) => { let run = 0; for (let i = 0; i < vals.length; i++) { run += v.f[i]; if (run >= k) return vals[i]; } throw new Error("past the end"); };
  return n % 2 ? frac(at((n + 1) / 2)) : mul(frac(at(n / 2) + at(n / 2 + 1)), frac(1, 2));
}
/** The median from the list written out, crossing off from both ends (the check's way). */
function medianByList(v: Freq): Fraction {
  let s = expand(v) as number[];
  while (s.length > 2) s = s.slice(1, -1);
  return s.length === 1 ? frac(s[0]) : div(frac(s[0] + s[1]), frac(2));
}
const positionText = (n: number) => (n % 2 ? `${ordinal((n + 1) / 2)} value` : `${ordinal(n / 2)} and ${ordinal(n / 2 + 1)}`);

/** A table whose median is at (or, with `half`, just above) a value picked evenly, so medians do not cluster. */
function drawMedianFt(r: Random, odd: boolean, half: boolean): Freq | null {
  // The (context, median) pair is picked evenly from all of them, so no median value comes up far more often than the
  // others; siblings and books share pets' small values, so they are left out.
  const [c, want] = r.pick(NUMERIC.filter((x) => x.id !== "siblings" && x.id !== "books").flatMap((x) => (x.values as number[]).slice(0, -1).map((w) => [x, w] as const)));
  for (let i = 0; i < 80; i++) {
    const v = drawFreq(r, c, 1, 9), n = total(v.f);
    if (n % 2 === (odd ? 0 : 1)) continue;
    const m = medianByRunning(v);
    if (half ? m.d === 2 && (m.n - 1) / 2 === want : m.d === 1 && m.n === want) return v;
  }
  return null;
}
const medianFtLevels: Level<MedianFtValues>[] = [
  { level: 1, name: "An odd total", adds: "An odd number of results: the median is the ((n + 1) ÷ 2)th value, found by adding down the frequencies.",
    draw: (r) => drawMedianFt(r, true, false) },
  { level: 2, name: "An even total", adds: "An even number of results: the two middle values are in the same row.",
    draw: (r) => drawMedianFt(r, false, false) },
  { level: 3, name: "Middle values in two rows", adds: "The two middle values are in different rows: the median is halfway between them (it ends in .5).",
    draw: (r) => drawMedianFt(r, false, true) },
];

export const sp112MedianFrequency: QuestionFamily<MedianFtValues> = {
  id: "sp1.12-median-frequency", version: 1, objective: "SP1.12", title: "Find the median from a frequency table", levels: levelsOf(medianFtLevels),
  draw: (r, level) => medianFtLevels[level - 1].draw(r),
  problems(v, level) {
    const out: string[] = [];
    const n = total(v.f), m = medianByRunning(v), vals = ctxOf(v.ctx).values as readonly number[];
    if (new Set(v.f).size < 3) out.push("At least three different frequencies.");
    if (n < 11 || n > 39) out.push("Between 11 and 39 results.");
    if (level === 1 && n % 2 === 0) out.push("Level 1 totals are odd.");
    if (level >= 2 && n % 2) out.push("Levels 2 and 3 totals are even.");
    if (level === 2 && m.d !== 1) out.push("Level 2 middle values are in the same row.");
    if (level === 3 && m.d === 1) out.push("Level 3 middle values are in different rows.");
    // The median is never the middle row's value by luck alone, nor the value with the highest frequency.
    const mid = vals[Math.floor(vals.length / 2)];
    if (m.d === 1 && m.n === mid && level < 3) out.push("The median is not the middle row's value (that rewards a wrong method).");
    if (m.d === 1 && m.n === vals[topRow(v.f)]) out.push("The median is not also the mode.");
    return out;
  },
  answer: (v) => fracDecimal(medianByRunning(v))!,
  check: (v) => fracDecimal(medianByList(v))!,
  key: (v) => `${v.ctx}:${v.f.join(",")}`,
  features: (v): Features => ({ ctx: v.ctx, odd: total(v.f) % 2 }),
  card(v, template) {
    const help = helpOf(template), c = ctxOf(v.ctx), n = total(v.f);
    let run = 0;
    const running = v.f.map((x) => (run += x));
    const items: Item[] = [
      text(askOf(c, v.name, n)), text("The table shows the results."),
      table([c.heading, "Frequency", ...(help === "frame" ? ["Running total"] : [])], c.values.map((x, i) => [given(vText(x)), given(String(v.f[i])), ...(help === "frame" ? [hidden(String(running[i]))] : [])])),
      text(`Find ${statWords(c, "median")}.`),
    ];
    if (help === "full") items.push(text(`There are ${n} results.`), answerRow(positionText(n), "Median position:"));
    items.push(working(help === "none" ? 14 : 8), answerLine(this.answer(v)));
    // The running-total column does not fit half a page: those cards print full width.
    return help === "frame" ? { ...card(items), wide: true } : card(items);
  },
  checkTemplate: checkSp1Template,
};

export const SP1_TABLES = [sp107FrequencyTable, sp108MeanFrequency, sp109ModeFrequency, sp112MedianFrequency] as unknown as QuestionFamily<never>[];
export const _test = { meanFt, meanFromList, medianByRunning, medianByList, readAnswer, readCheck };
