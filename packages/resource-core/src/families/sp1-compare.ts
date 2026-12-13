/**
 * SP1 spread and comparing data (Year 7, Measuring data; engine-first SP1, 13 Dec 2026): SP1.10 the range as a measure
 * of spread (consistency), SP1.11 compare sets of data, and the limits of each average. Edexcel Foundation style
 * (June 2022 3F Q14 median and range then compare, November 2020 1F Q26 comparing heights, November 2017 1F Q10
 * comparing spread, June 2017 3F Q6). A comparison is asked as a choice of name, so it has one answer: "Who is more
 * consistent?", "Which class did better on average?". Shared pieces: ./sp1-helpers.ts.
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { add, div, frac, type Fraction } from "../engine/fraction";
import {
  LIST_GAP, NAMES, answerLine, answerRow, ascending, card, checkSp1Template, decFrac, decText, fracDecimal, given, helpOf, levelsOf, listText,
  placesOf, table, text, working, type Item, type Level,
} from "./sp1-helpers";

/* ------------------------------------------------------------------------------------------------------------ */
/* Two people's results                                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

/** What two people did several times: low: true when a smaller value is better (times). */
type PairCtx = { id: string; did: string; what: string; unit: string; lo: number; hi: number; dp: number; low?: true };
const PAIRS: PairCtx[] = [
  // Three-dart totals: every whole number from 20 to 140 can be scored with three darts (one dart cannot score 37).
  { id: "darts", did: "{a} and {b} each have {n} turns at darts, throwing three darts in each turn.", what: "Here are their scores for each turn.", unit: "", lo: 20, hi: 140, dp: 0 },
  { id: "tests", did: "{a} and {b} each take {n} spelling tests, marked out of 20.", what: "Here are their marks.", unit: "", lo: 4, hi: 20, dp: 0 },
  { id: "bowling", did: "{a} and {b} each play {n} games of bowling.", what: "Here are their scores.", unit: "", lo: 60, hi: 180, dp: 0 },
  { id: "golf", did: "{a} and {b} each hit {n} golf balls.", what: "Here are the distances, in metres.", unit: "m", lo: 80, hi: 190, dp: 0 },
  { id: "sprint", did: "{a} and {b} each run 100 m {n} times.", what: "Here are their times, in seconds.", unit: "seconds", lo: 128, hi: 175, dp: 1, low: true },
  { id: "jump", did: "{a} and {b} each do {n} long jumps.", what: "Here are the lengths, in metres.", unit: "m", lo: 28, hi: 55, dp: 1 },
  { id: "swim", did: "{a} and {b} each swim one length {n} times.", what: "Here are their times, in seconds.", unit: "seconds", lo: 205, hi: 290, dp: 1, low: true },
];
const pairById = (id: string) => PAIRS.find((p) => p.id === id)!;
const twoNames = (r: Random): [string, string] => { const a = r.pick(NAMES); let b = r.pick(NAMES); while (b === a) b = r.pick(NAMES); return [a, b]; };
const rangeOf = (xs: readonly number[]) => Math.max(...xs) - Math.min(...xs);
const rangeBySort = (xs: readonly number[]) => { const s = ascending(xs); return s[s.length - 1] - s[0]; };
/** Values that do not stray more than `spread` from a centre, inside the context's limits. */
function cluster(r: Random, c: PairCtx, n: number, spread: number): number[] {
  const centre = r.int(c.lo + spread, c.hi - spread);
  return Array.from({ length: n }, () => Math.max(c.lo, Math.min(c.hi, centre + r.int(-spread, spread))));
}

/* ------------------------------------------------------------------------------------------------------------ */
/* SP1.10 Range as a measure of spread                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

type TableRangeCtx = { id: string; ask: string; heading: string; values: number[]; of: string };
const RANGE_TABLES: TableRangeCtx[] = [
  { id: "goals", ask: "The table shows the numbers of goals a team scored in {n} matches.", heading: "Number of goals", values: [0, 1, 2, 3, 4, 5, 6], of: "numbers of goals" },
  { id: "pets", ask: "The table shows how many pets {n} students have.", heading: "Number of pets", values: [0, 1, 2, 3, 4, 5], of: "numbers of pets" },
  { id: "car", ask: "The table shows the number of people in each of {n} cars.", heading: "Number of people", values: [1, 2, 3, 4, 5, 6], of: "numbers of people" },
  { id: "eggs", ask: "The table shows the number of eggs in each of {n} nests.", heading: "Number of eggs", values: [1, 2, 3, 4, 5, 6, 7], of: "numbers of eggs" },
  { id: "sweets", ask: "The table shows the number of sweets in each of {n} bags.", heading: "Number of sweets", values: [18, 19, 20, 21, 22, 23, 24, 25], of: "numbers of sweets" },
  { id: "quiz", ask: "The table shows the scores of {n} students in a quiz marked out of 10.", heading: "Score", values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], of: "scores" },
  { id: "shoe", ask: "The table shows the shoe sizes of {n} students.", heading: "Shoe size", values: [2, 3, 4, 5, 6, 7, 8, 9], of: "shoe sizes" },
];

export type SpreadValues =
  | { kind: "pair"; ctx: string; names: [string, string]; a: number[]; b: number[] }
  | { kind: "table"; ctx: string; f: number[] };

const tableData = (v: Extract<SpreadValues, { kind: "table" }>) => RANGE_TABLES.find((t) => t.id === v.ctx)!.values.flatMap((x, i) => Array.from({ length: v.f[i] }, () => x));
const tableRange = (v: Extract<SpreadValues, { kind: "table" }>) => {
  const vals = RANGE_TABLES.find((t) => t.id === v.ctx)!.values;
  const used = vals.filter((_, i) => v.f[i] > 0);
  return used[used.length - 1] - used[0];
};
const consistent = (v: Extract<SpreadValues, { kind: "pair" }>, how: (xs: number[]) => number) => (how(v.a) < how(v.b) ? v.names[0] : v.names[1]);

function drawPair(r: Random, c: PairCtx, n: number): SpreadValues {
  const span = c.hi - c.lo;
  const s1 = Math.max(2, Math.round(span * r.pick([0.08, 0.12, 0.16]))), s2 = Math.max(s1 + 2, Math.round(span * r.pick([0.25, 0.3, 0.38])));
  const [x, y] = r.chance(0.5) ? [s1, s2] : [s2, s1];
  return { kind: "pair", ctx: c.id, names: twoNames(r), a: cluster(r, c, n, x), b: cluster(r, c, n, y) };
}

const spreadLevels: Level<SpreadValues>[] = [
  { level: 1, name: "Who is more consistent?", adds: "Work out two ranges; the smaller range is the more consistent.",
    draw: (r) => drawPair(r, r.pick(PAIRS.filter((c) => c.dp === 0)), r.int(5, 6)) },
  { level: 2, name: "Range from a frequency table", adds: "The range uses the values (not the frequencies); a value with frequency 0 does not count.",
    draw(r) {
      // The range is picked evenly (2 to 8), then a table that holds it; the rows outside it, up to three at each end,
      // have frequency 0. Tables are drawn until one keeps the level's rules, so the range stays evenly spread.
      const want = r.int(2, 8);
      const t = r.pick(RANGE_TABLES.filter((x) => x.values.length - 1 >= want && x.values.length - 1 - want <= 6));
      for (let i = 0; i < 100; i++) {
        const k = t.values.length, zeros = k - 1 - want, z0 = r.int(Math.max(0, zeros - 3), Math.min(3, zeros));
        const f = t.values.map((_, j) => (j < z0 || j > z0 + want ? 0 : r.int(1, Math.min(9, Math.floor(70 / (want + 1))))));
        const v: SpreadValues = { kind: "table", ctx: t.id, f };
        if (!sp110RangeSpread.problems(v, 2).length) return v;
      }
      return null;
    } },
  { level: 3, name: "Decimals and times", adds: "Measurements to 1 decimal place; for times the smaller range is still the more consistent.",
    draw: (r) => drawPair(r, r.pick(PAIRS.filter((c) => c.dp === 1)), r.int(5, 6)) },
];

export const sp110RangeSpread: QuestionFamily<SpreadValues> = {
  id: "sp1.10-range-spread", version: 1, objective: "SP1.10", title: "Use the range to compare spread (consistency)", levels: levelsOf(spreadLevels),
  draw: (r, level) => spreadLevels[level - 1].draw(r),
  problems(v) {
    const out: string[] = [];
    if (v.kind === "pair") {
      if (Math.abs(rangeOf(v.a) - rangeOf(v.b)) < (pairById(v.ctx).dp ? 10 : 3)) out.push("The two ranges are clearly different.");
      if (new Set(v.a).size < 4 || new Set(v.b).size < 4) out.push("Each list has at least four different values.");
      if (rangeOf(v.a) === 0 || rangeOf(v.b) === 0) out.push("No range is 0.");
    } else {
      const k = v.f.length, n = v.f.reduce((a, b) => a + b, 0);
      if (n < 15 || n > 40) out.push("Between 15 and 40 results.");
      const first = v.f.findIndex((x) => x > 0), last = v.f.length - 1 - [...v.f].reverse().findIndex((x) => x > 0);
      if (v.f.slice(first, last + 1).some((x) => x === 0)) out.push("Only rows at the ends may have frequency 0.");
      if (new Set(v.f.filter((x) => x > 0)).size < 3) out.push("At least three different frequencies.");
      // The range of the frequencies never equals the answer (a pupil who uses frequencies is caught).
      const pos = v.f.filter((x) => x > 0);
      if (Math.max(...v.f) - Math.min(...v.f) === tableRange(v) || Math.max(...pos) - Math.min(...pos) === tableRange(v)) out.push("The range of the frequencies is not the answer.");
      if (k < 3) out.push("At least three rows.");
    }
    return out;
  },
  answer(v) {
    if (v.kind === "table") return String(tableRange(v));
    const dp = pairById(v.ctx).dp;
    return [decText(rangeOf(v.a), dp), decText(rangeOf(v.b), dp), consistent(v, rangeOf)].join(LIST_GAP);
  },
  check(v) {
    if (v.kind === "table") { const d = tableData(v); return String(rangeBySort(d)); }
    const dp = pairById(v.ctx).dp;
    return [decText(rangeBySort(v.a), dp), decText(rangeBySort(v.b), dp), consistent(v, rangeBySort)].join(LIST_GAP);
  },
  key: (v) => (v.kind === "table" ? `t:${v.ctx}:${v.f.join(",")}` : `p:${v.ctx}:${v.names.join("")}:${v.a.join(",")}:${v.b.join(",")}`),
  features: (v): Features => (v.kind === "table" ? { kind: "table", ctx: v.ctx, zeros: v.f.filter((x) => x === 0).length } : { kind: "pair", ctx: v.ctx, first: consistent(v, rangeOf) === v.names[0] ? "a" : "b" }),
  card(v, template) {
    const help = helpOf(template);
    if (v.kind === "table") {
      const t = RANGE_TABLES.find((x) => x.id === v.ctx)!, n = v.f.reduce((a, b) => a + b, 0);
      const items: Item[] = [
        text(t.ask.replace("{n}", String(n))),
        table([t.heading, "Frequency"], t.values.map((x, i) => [given(String(x)), given(String(v.f[i]))])),
        text(`Work out the range of the ${t.of}.`),
      ];
      if (help === "full") items.push(text("Use the smallest and largest values that have a frequency of at least 1."));
      items.push(working(help === "full" ? 8 : 10), answerLine(this.answer(v)));
      return card(items);
    }
    const c = pairById(v.ctx), [a, b] = v.names, unit = c.unit === "seconds" ? "s" : c.unit;
    const items: Item[] = [
      text(`${c.did.replace("{a}", a).replace("{b}", b).replace("{n}", String(v.a.length))} ${c.what}`),
      text(`${a}:   ${listText(v.a, c.dp)}`), text(`${b}:   ${listText(v.b, c.dp)}`),
      text(`(a) Work out the range for ${a} and the range for ${b}.`),
    ];
    if (help !== "none") items.push(answerRow(decText(rangeOf(v.a), c.dp), `${a}:`, unit), answerRow(decText(rangeOf(v.b), c.dp), `${b}:`, unit));
    else items.push(working(10), answerRow(decText(rangeOf(v.a), c.dp), `${a}:`, unit), answerRow(decText(rangeOf(v.b), c.dp), `${b}:`, unit));
    items.push(text(`(b) Who is more consistent? Give a reason.`));
    if (help === "full") items.push(text("Compare your two ranges from part (a)."));
    items.push(answerLine(`${consistent(v, rangeOf)}, smaller range`));
    return card(items);
  },
  checkTemplate: checkSp1Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* SP1.11 Compare sets of data                                                                                  */
/* ------------------------------------------------------------------------------------------------------------ */

/** Two groups: who they are, what was measured, and whether lower is better (times). */
type GroupCtx = { id: string; groups: [string, string]; what: string; list: string; whose: string; better: string; lo: number; hi: number; low?: true; unit: string };
const GROUPS: GroupCtx[] = [
  { id: "classes", groups: ["Class 7A", "Class 7B"], what: "the marks of the students in two classes in a test", list: "the test marks of {n} students in {g}", whose: "class's marks", better: "Which class did better on average?", lo: 20, hi: 95, unit: "" },
  { id: "shops", groups: ["Shop A", "Shop B"], what: "the numbers of cakes two shops sold each day for a week", list: "the numbers of cakes {g} sold on each of {n} days", whose: "shop's sales", better: "Which shop sold more cakes on average?", lo: 15, hi: 80, unit: "" },
  { id: "teams", groups: ["Team A", "Team B"], what: "the points two basketball teams scored in their games", list: "the points {g} scored in {n} games", whose: "team's points", better: "Which team scored more points on average?", lo: 30, hi: 90, unit: "" },
  { id: "runners", groups: ["Year 7", "Year 8"], what: "the times, in seconds, students took to run 200 m", list: "the times, in seconds, {n} {g} students took to run 200 m", whose: "year group's times", better: "Which year group was faster on average?", lo: 28, hi: 60, low: true, unit: "seconds" },
  { id: "plants", groups: ["Plot A", "Plot B"], what: "the heights, in cm, of sunflowers grown in two plots", list: "the heights, in cm, of {n} sunflowers grown in {g}", whose: "plot's heights", better: "Which plot grew taller sunflowers on average?", lo: 90, hi: 210, unit: "cm" },
];
const groupById = (id: string) => GROUPS.find((g) => g.id === id)!;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export type CompareValues =
  | { kind: "summary"; ctx: string; avg: "mean" | "median"; stats: [[number, number], [number, number]] }
  | { kind: "data"; ctx: string; given: [number, number]; xs: number[] }
  | { kind: "outlier"; ctx: string; xs: number[] };

const OUTLIER_CTX = [
  { id: "texts", words: "the numbers of texts {n} friends sent yesterday", lo: 4, hi: 25, out: [70, 140] },
  { id: "travel", words: "the times, in minutes, {n} students take to get to school", lo: 5, hi: 25, out: [55, 90] },
  { id: "ages", words: "the ages, in years, of {n} people at a swimming lesson", lo: 7, hi: 12, out: [38, 45] },
  { id: "pay", words: "the hourly rates of pay, in pounds, of {n} people who work at a café, including the owner", lo: 11, hi: 15, out: [25, 35] },
  { id: "pocket", words: "the amounts of pocket money, in pounds, {n} students get each week", lo: 3, hi: 12, out: [30, 45] },
];
const outCtx = (id: string) => OUTLIER_CTX.find((c) => c.id === id)!;
/** Pounds keep two decimal places once they have any (£19.50, never £19.5). */
const money = (ctx: string, s: string) => ((ctx === "pay" || ctx === "pocket") && /\.\d$/.test(s) ? `${s}0` : s);

const better = (g: GroupCtx, x: number, y: number) => (g.low ? (x < y ? 0 : 1) : x > y ? 0 : 1);
const medianOf = (xs: readonly number[]): Fraction => {
  const s = ascending(xs), n = s.length;
  return n % 2 ? frac(s[(n - 1) / 2]) : div(frac(s[n / 2 - 1] + s[n / 2]), frac(2));
};
const medianByCrossing = (xs: readonly number[]): Fraction => {
  let s = ascending(xs);
  while (s.length > 2) s = s.slice(1, -1);
  return s.length === 1 ? frac(s[0]) : div(frac(s[0] + s[1]), frac(2));
};
const meanOf = (xs: readonly number[]) => frac(xs.reduce((a, b) => a + b, 0), xs.length);
const meanByDiff = (xs: readonly number[]) => add(frac(xs[0]), frac(xs.reduce((a, x) => a + x - xs[0], 0), xs.length));
const asNum = (f: Fraction) => f.n / f.d;

function compareAnswer(v: CompareValues, med: (xs: readonly number[]) => Fraction, mean: (xs: readonly number[]) => Fraction, range: (xs: readonly number[]) => number): string {
  if (v.kind === "outlier") return [money(v.ctx, fracDecimal(mean(v.xs)) ?? "recurring"), money(v.ctx, fracDecimal(med(v.xs))!), "Median"].join(LIST_GAP);
  const g = groupById(v.ctx);
  if (v.kind === "summary") {
    const [[a1, r1], [a2, r2]] = v.stats;
    return [g.groups[better(g, a1, a2)], g.groups[r1 < r2 ? 0 : 1]].map(cap).join(LIST_GAP);
  }
  const m = med(v.xs), r = range(v.xs);
  return [fracDecimal(m)!, String(r), cap(g.groups[better(g, v.given[0], asNum(m))]), cap(g.groups[v.given[1] < r ? 0 : 1])].join(LIST_GAP);
}

const compareLevels: Level<CompareValues>[] = [
  { level: 1, name: "Compare given averages and ranges", adds: "Two groups' average and range are given: the higher average did better (lower for times); the smaller range is more consistent.",
    draw(r) {
      const g = r.pick(GROUPS), span = g.hi - g.lo;
      const avg = () => r.int(g.lo + Math.round(span / 4), g.hi - Math.round(span / 4));
      const rng = () => r.int(Math.round(span / 8), Math.round(span / 2));
      return { kind: "summary", ctx: g.id, avg: r.pick(["mean", "median"] as const), stats: [[avg(), rng()], [avg(), rng()]] };
    } },
  { level: 2, name: "Work out, then compare", adds: "One group's median and range are given; work out the other group's from its data, then compare.",
    draw(r) {
      const g = r.pick(GROUPS), span = g.hi - g.lo, n = r.pick([7, 7, 9]);
      const centre = r.int(g.lo + Math.round(span / 4), g.hi - Math.round(span / 4)), spread = r.int(Math.round(span / 10), Math.round(span / 3));
      const xs = Array.from({ length: n }, () => Math.max(g.lo, Math.min(g.hi, centre + r.int(-spread, spread))));
      return { kind: "data", ctx: g.id, given: [r.int(g.lo + Math.round(span / 4), g.hi - Math.round(span / 4)), r.int(Math.round(span / 8), Math.round(span / 2))], xs };
    } },
  { level: 3, name: "Which average?", adds: "One value is far from the rest: work out the mean and the median, and choose the average that represents the data better.",
    draw(r) {
      const c = r.pick(OUTLIER_CTX), n = r.pick([5, 5, 6, 8]);
      const xs = Array.from({ length: n - 1 }, () => r.int(c.lo, c.hi));
      xs.splice(r.int(0, n - 1), 0, r.int(c.out[0], c.out[1]));
      return { kind: "outlier", ctx: c.id, xs };
    } },
];

export const sp111CompareData: QuestionFamily<CompareValues> = {
  id: "sp1.11-compare-data", version: 1, objective: "SP1.11", title: "Compare sets of data using an average and the range", levels: levelsOf(compareLevels),
  draw: (r, level) => compareLevels[level - 1].draw(r),
  problems(v) {
    const out: string[] = [];
    if (v.kind === "summary") {
      const [[a1, r1], [a2, r2]] = v.stats;
      if (Math.abs(a1 - a2) < 3) out.push("The averages are clearly different.");
      if (Math.abs(r1 - r2) < 3) out.push("The ranges are clearly different.");
    }
    if (v.kind === "data") {
      const m = asNum(medianOf(v.xs)), r = rangeOf(v.xs);
      if (Math.abs(m - v.given[0]) < 3) out.push("The medians are clearly different.");
      if (Math.abs(r - v.given[1]) < 3) out.push("The ranges are clearly different.");
      if (new Set(v.xs).size < 5) out.push("At least five different values.");
      if (medianOf(v.xs).d !== 1) out.push("The median is a whole number.");
    }
    if (v.kind === "outlier") {
      const c = outCtx(v.ctx), mean = meanOf(v.xs), places = placesOf(mean), others = v.xs.filter((x) => x <= c.hi);
      if (places === null || places > 2) out.push("The mean has at most 2 decimal places.");
      if (new Set(others).size < 3) out.push("At least three different ordinary values.");
      if (asNum(mean) - asNum(medianOf(v.xs)) < (c.hi - c.lo) / 2) out.push("The outlier pulls the mean well away from the median.");
      if (medianOf(v.xs).d !== 1 && placesOf(medianOf(v.xs)) !== 1) out.push("The median is exact.");
    }
    return out;
  },
  answer: (v) => compareAnswer(v, medianOf, meanOf, rangeOf),
  check: (v) => compareAnswer(v, medianByCrossing, meanByDiff, rangeBySort),
  key: (v) => (v.kind === "summary" ? `s:${v.ctx}:${v.avg}:${v.stats.flat().join(",")}` : v.kind === "data" ? `d:${v.ctx}:${v.given.join(",")}:${v.xs.join(",")}` : `o:${v.ctx}:${v.xs.join(",")}`),
  features: (v): Features => ({ kind: v.kind, ctx: v.ctx, ...(v.kind === "summary" ? { same: better(groupById(v.ctx), v.stats[0][0], v.stats[1][0]) === (v.stats[0][1] < v.stats[1][1] ? 0 : 1) ? "same" : "split" } : {}) }),
  card(v, template) {
    const help = helpOf(template), starter = false;
    if (v.kind === "outlier") {
      const c = outCtx(v.ctx), unit = c.id === "travel" ? "minutes" : c.id === "ages" ? "" : c.id === "texts" ? "" : "";
      const cash = c.id === "pay" || c.id === "pocket";
      const shown = v.xs.map((x) => (cash ? `£${x}` : String(x))).join(LIST_GAP);
      const items: Item[] = [
        text(`Here are ${c.words.replace("{n}", String(v.xs.length))}.`), text(shown),
        text("(a) Work out the mean."), ...(starter ? [] : [working(help === "none" ? 10 : 8)]), answerRow(money(v.ctx, fracDecimal(meanOf(v.xs)) ?? ""), cash ? "£" : "", unit),
        text("(b) Work out the median."), ...(starter ? [] : [working(8)]), answerRow(money(v.ctx, fracDecimal(medianOf(v.xs))!), cash ? "£" : "", unit),
        text("(c) Which average, the mean or the median, better represents the data? Give a reason."),
      ];
      if (help === "full" && !starter) items.push(text("Look for a value far from the rest."));
      // The model reason names this card's extreme value and what it does to the mean (an Edexcel mark scheme wants both).
      const big = Math.max(...v.xs), bigText = cash ? `£${big}` : c.id === "travel" ? `${big} minutes` : String(big);
      items.push(answerRow(`Median: ${bigText} pulls the mean up`));
      return card(items);
    }
    const g = groupById(v.ctx), unit = g.unit === "seconds" ? "s" : g.unit;
    if (v.kind === "summary") {
      const [[a1, r1], [a2, r2]] = v.stats, name = v.avg === "mean" ? "Mean" : "Median";
      const items: Item[] = [
        text(`The table shows information about ${g.what}.`),
        table(["", name + (unit ? ` (${unit})` : ""), "Range" + (unit ? ` (${unit})` : "")], [[given(cap(g.groups[0])), given(String(a1)), given(String(r1))], [given(cap(g.groups[1])), given(String(a2)), given(String(r2))]]),
        text(`(a) ${g.better} Give a reason.`),
      ];
      if (help === "full" && !starter) items.push(text(g.low ? `Compare the ${v.avg}s: a lower time is faster.` : `Compare the ${v.avg}s.`));
      items.push(answerLine(`${cap(g.groups[better(g, a1, a2)])}, ${g.low ? "lower" : "higher"} ${v.avg}`));
      items.push(text(`(b) Which ${g.whose} were more consistent? Give a reason.`));
      if (help === "full" && !starter) items.push(text("Compare the ranges."));
      items.push(answerLine(`${cap(g.groups[r1 < r2 ? 0 : 1])}, smaller range`));
      return card(items);
    }
    const m = medianOf(v.xs), r = rangeOf(v.xs);
    const items: Item[] = [
      text(`Here are ${g.list.replace("{n}", String(v.xs.length)).replace("{g}", g.groups[1])}.`),
      text(listText(v.xs)),
      text(`(a) Work out the median and the range for ${cap(g.groups[1])}.`),
    ];
    if (help !== "none") items.push(text("Put the values in order first."));
    items.push(working(help === "none" ? 10 : 8), answerRow(fracDecimal(m)!, "Median:", unit), answerRow(String(r), "Range:", unit));
    items.push(text(`${cap(g.groups[0])}: median ${v.given[0]}${unit ? ` ${unit}` : ""}, range ${v.given[1]}${unit ? ` ${unit}` : ""}.`));
    const win = better(g, v.given[0], asNum(m));
    items.push(text(`(b) ${g.better} Give a reason.`), answerLine(`${cap(g.groups[win])}, ${g.low ? "lower" : "higher"} median`));
    items.push(text(`(c) Which ${g.whose} were more consistent? Give a reason.`), answerLine(`${cap(g.groups[v.given[1] < r ? 0 : 1])}, smaller range`));
    return card(items);
  },
  checkTemplate: checkSp1Template,
};

export const SP1_COMPARE = [sp110RangeSpread, sp111CompareData] as unknown as QuestionFamily<never>[];
export const _test = { medianOf, medianByCrossing, meanOf, meanByDiff, decFrac };
