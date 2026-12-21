/**
 * Grouped data and cumulative frequency, as Edexcel Higher asks them (June 2026 3H Q4 and Q10):
 *
 * - sp4.05-grouped-mean: SP4.05 Calculate an estimate of the mean from a grouped frequency table (Year 8). Five equal
 *   classes; midpoint × frequency, add, ÷ the total. Levels: 1 Classes of 10 from 0 · 2 Classes of 5, 20 or 25 from a
 *   start that is not 0.
 * - sp10.08-cf-between: SP10.08 Understand the meaning of cumulative frequency (Year 11). A cumulative frequency
 *   table: how many are more than one value, or between two. Levels: 1 More than · 2 Between two values (a difference
 *   of two running totals, never their sum).
 * - sp10.11-cf-iqr: SP10.11 Use a cumulative frequency curve to estimate the quartiles (Year 11). The curve (drawn by
 *   the Charts tool, true size) and "find an estimate for the interquartile range". The quartiles' running totals
 *   (n/4 and 3n/4) land on class ends, so the reading is a plotted point and the answer is exact on any curve.
 *   Levels: 1 Read both quartiles (one level).
 *
 * Exact fractions throughout.
 */
import { create as createChart, validate as validateChart, type Envelope as ChartEnvelope } from "../../../chart-core/src/index";
import { GROUPED_DEFAULTS } from "../../../chart-core/src/shared";
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { add, div, frac, mul, type Fraction } from "../engine/fraction";
import type { Card } from "../schema";
import { dec, isShort } from "./np17-review-helpers";
import { checkA4Template, line, oneQuestion, text } from "./retrieval-helpers";

type Item = Card["items"][number];
type Cell = { text: string; state: "supplied" };
const F = (n: number, d = 1) => frac(n, d);
const cell = (s: string): Cell => ({ text: s, state: "supplied" });
const table = (columns: string[], rows: string[][]): Item => ({ type: "table", columns, rows: rows.map((r) => r.map(cell)) }) as unknown as Item;
const classText = (lo: Fraction, hi: Fraction, letter = "t") => `${dec(lo)} < *${letter}* ≤ ${dec(hi)}`;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
/** A random split of `total` into `parts` whole numbers, each at least `min`. */
export function split(r: Random, total: number, parts: number, min: number): number[] | null {
  if (total < parts * min) return null;
  const cuts = Array.from({ length: parts - 1 }, () => r.int(0, total - parts * min)).sort((a, b) => a - b);
  const out: number[] = [];
  let last = 0;
  for (const c of cuts) { out.push(c - last + min); last = c; }
  out.push(total - parts * min - last + min);
  return out;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* sp4.05-grouped-mean                                                                                          */
/* ------------------------------------------------------------------------------------------------------------ */

export type GroupedMeanValues = { level: number; start: number; width: number; f: number[] };
const TOTALS = [20, 25, 30, 40, 50, 60];
const mid = (v: GroupedMeanValues, i: number) => F(2 * v.start + (2 * i + 1) * v.width, 2);
/** Method 1: Σ midpoint × frequency ÷ Σ frequency. */
export const groupedMean = (v: GroupedMeanValues) => div(v.f.reduce((s, f, i) => add(s, mul(mid(v, i), F(f))), F(0)), F(sum(v.f)));

export const groupedMeanFamily: QuestionFamily<GroupedMeanValues> = {
  id: "sp4.05-grouped-mean",
  version: 1,
  objective: "SP4.05",
  title: "Estimate the mean from a grouped frequency table",
  levels: [
    { level: 1, name: "Classes of 10", adds: "Five classes of 10 from 0: midpoints 5, 15, 25 … times the frequencies, add, ÷ the total frequency." },
    { level: 2, name: "Other classes", adds: "Classes of 5, 20 or 25 starting above 0: find each midpoint first." },
  ],
  draw(r, level) {
    const width = level === 1 ? 10 : r.pick([5, 20, 25]);
    const start = level === 1 ? 0 : width * r.int(1, 6);
    const f = split(r, r.pick(TOTALS), 5, 2);
    return f ? { level, start, width, f } : null;
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.f.length !== 5) out.push("Five classes.");
    if (v.f.some((x) => x < 2 || x > 25)) out.push("Frequencies from 2 to 25.");
    if (!TOTALS.includes(sum(v.f))) out.push("A friendly total.");
    if (!isShort(groupedMean(v), 2)) out.push("The mean has at most 2 decimal places.");
    if (new Set(v.f).size < 4) out.push("The frequencies vary.");
    return out;
  },
  answer: (v) => dec(groupedMean(v)),
  // A second way: the mean class position (0 to 5) from Σ f × (i + ½), then start + width × that.
  check(v) {
    const pos = div(v.f.reduce((s, f, i) => add(s, mul(F(2 * i + 1, 2), F(f))), F(0)), F(sum(v.f)));
    return dec(add(F(v.start), mul(F(v.width), pos)));
  },
  key: (v) => `${v.level}|${v.start}|${v.width}|${v.f.join(",")}`,
  features: (v): Features => ({ level: v.level, total: sum(v.f) }),
  card(v, template) {
    const rows = v.f.map((f, i) => [classText(F(v.start + i * v.width), F(v.start + (i + 1) * v.width)), String(f)]);
    const items = [text(`The table gives information about the times, *t* minutes, ${sum(v.f)} people took to finish a puzzle.`), table(["Time (*t* minutes)", "Frequency"], rows)];
    const made = oneQuestion(template, { ask: "Work out an estimate for the mean time.", full: [line(String(sum(v.f)), "", "Total frequency =")], answer: line(dec(groupedMean(v)), "minutes") });
    return { ...made, items: [...items, ...made.items] };
  },
  checkTemplate: checkA4Template,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* Cumulative frequency                                                                                         */
/* ------------------------------------------------------------------------------------------------------------ */

/** Classes start, start + w, ... with frequencies f; cf[i] is the running total to the end of class i. */
export type CumulativeValues = { level: number; start: number; width: number; f: number[]; lo: number; hi: number };
export const running = (f: number[]) => f.map((_, i) => sum(f.slice(0, i + 1)));
const end = (v: CumulativeValues, i: number) => F(v.start + (i + 1) * v.width);

export const cfBetween: QuestionFamily<CumulativeValues> = {
  id: "sp10.08-cf-between",
  version: 1,
  objective: "SP10.08",
  title: "Read a cumulative frequency table",
  levels: [
    { level: 1, name: "More than", adds: "The running total is how many are at most that value: take it from the total for how many are more." },
    { level: 2, name: "Between two values", adds: "More than one end and at most another: the difference of two running totals, never their sum." },
  ],
  draw(r, level) {
    const n = r.pick([40, 50, 60, 80, 100, 120]);
    const f = split(r, n, 5, 3);
    if (!f) return null;
    const lo = r.int(0, 2), hi = level === 1 ? 4 : r.int(lo + 1, 3);
    return { level, start: r.pick([0, 10, 20]), width: r.pick([2, 5, 10]), f, lo, hi };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.f.length !== 5 || v.f.some((x) => x < 3)) out.push("Five classes, each at least 3.");
    if (level === 1 && v.hi !== 4) out.push("Level 1 counts to the end.");
    if (level === 2 && !(v.lo < v.hi && v.hi <= 3)) out.push("Two different class ends, before the last.");
    const cf = running(v.f);
    if (level === 2 && cf[v.hi] - cf[v.lo] === sum(cf.slice(v.lo, v.hi + 1))) out.push("The sum of running totals gives a different answer.");
    return out;
  },
  answer: (v) => String(running(v.f)[v.hi] - running(v.f)[v.lo]),
  check: (v) => String(sum(v.f.slice(v.lo + 1, v.hi + 1))),
  key: (v) => `${v.level}|${v.start}|${v.width}|${v.f.join(",")}|${v.lo}|${v.hi}`,
  features: (v): Features => ({ level: v.level, lo: v.lo, hi: v.hi }),
  card(v, template) {
    const cf = running(v.f);
    const rows = cf.map((c, i) => [classText(F(v.start), end(v, i)), String(c)]);
    const ask = v.level === 1
      ? `How many people took more than ${dec(end(v, v.lo))} minutes?`
      : `How many people took more than ${dec(end(v, v.lo))} minutes and at most ${dec(end(v, v.hi))} minutes?`;
    const made = oneQuestion(template, { ask, answer: line(cfBetween.answer(v)) });
    return { ...made, items: [text(`The cumulative frequency table shows the times, *t* minutes, ${sum(v.f)} people took to finish a puzzle.`), table(["Time (*t* minutes)", "Cumulative frequency"], rows), ...made.items] };
  },
  checkTemplate: checkA4Template,
};

export type IqrValues = { level: number; start: number; width: number; f: number[] };
/** The class ends where the running total is n/4 and 3n/4 (always class ends, by the family's rules), or −1. */
export function quartileEnds(v: IqrValues): [number, number] {
  const n = sum(v.f), cf = running(v.f);
  return [cf.indexOf(n / 4), cf.indexOf((3 * n) / 4)];
}
/** Method 2: walk along the plotted points (start, 0), (end of class i, cf[i]) to the running total wanted. */
export function readAt(v: IqrValues, target: Fraction): Fraction {
  let x0 = F(v.start), y0 = F(0);
  for (let i = 0; i < v.f.length; i++) {
    const x1 = add(x0, F(v.width)), y1 = add(y0, F(v.f[i]));
    if (y1.n * target.d >= target.n * y1.d) return add(x0, mul(F(v.width), div(add(target, mul(y0, F(-1))), F(v.f[i]))));
    x0 = x1; y0 = y1;
  }
  throw new Error("Past the end of the graph.");
}
export const iqrOf = (v: IqrValues) => {
  const [i, j] = quartileEnds(v);
  return F((j - i) * v.width);
};
// n/4 and 3n/4 must land on a whole small square: 100 (25, 75) needs squares of 5 or 1, which no readable scale gives.
const IQR_N = [40, 60, 80, 120];

/** The cumulative frequency graph, true size, as the Charts tool draws it (no table; the curve through every point). */
/** 20 mm a class, or 10 mm for seven classes (the graph stays under 18 cm) and for classes 25 wide. */
const iqrXStepMm = (v: IqrValues) => (v.f.length > 6 || v.width === 25 ? 10 : 20);
export function iqrEnvelope(v: IqrValues, xTitle = "Time (t minutes)", yTitle = "Cumulative frequency"): ChartEnvelope {
  const e = createChart();
  e.document.kind = "cumulative";
  const n = sum(v.f);
  // Labels 10 or 20 mm apart, so the 10 mm major lines sit on labels and a 2 mm square is 1, 2 or 5 × 10^k.
  const yStep = n <= 60 ? 10 : 20;
  e.document.grouped = {
    ...structuredClone(GROUPED_DEFAULTS),
    variable: "t",
    classes: v.f.map((f, i) => ({ lower: String(v.start + i * v.width), upper: String(v.start + (i + 1) * v.width), frequency: String(f), table: "show", graph: "show", frequency2: "", graph2: "show" })),
    xAxis: { min: String(v.start), max: String(v.start + v.f.length * v.width), step: String(v.width), stepMm: iqrXStepMm(v), title: xTitle },
    table: "none",
    cumulative: { yAxis: { min: "0", max: String(n), step: String(yStep), stepMm: 20, title: yTitle }, curve: "smooth", fromZero: true, crosses: true, readings: [] },
  };
  return validateChart(e);
}

export const cfIqr: QuestionFamily<IqrValues> = {
  id: "sp10.11-cf-iqr",
  version: 3,
  objective: "SP10.11",
  title: "Interquartile range from a cumulative frequency graph",
  columns: 1,
  levels: [{ level: 1, name: "Read both quartiles", adds: "Read across at n/4 and 3n/4, down to the axis; the interquartile range is upper quartile − lower quartile." }],
  draw(r, level) {
    const n = r.pick(IQR_N), K = r.int(5, 7);
    const i = r.int(1, K - 3), j = r.int(i + 1, Math.min(K - 1, i + 4));
    const a = split(r, n / 4, i, 1), b = split(r, n / 2, j - i, 2), c = split(r, n / 4, K - j, 1);
    if (!a || !b || !c) return null;
    return { level, start: r.pick([0, 10, 20, 40]), width: r.pick([1, 2, 5, 10, 20, 25]), f: [...a, ...b, ...c] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const n = sum(v.f);
    if (!IQR_N.includes(n)) out.push("n is 40, 60, 80 or 120.");
    if (v.f.length < 5 || v.f.length > 7) out.push("Five to seven classes.");
    // A small square is width × 2 ÷ the class's mm: 1, 2 or 5 × 10^k only.
    if (![1, 2, 5, 10, 20, 50].includes((v.width * 2 * 10) / iqrXStepMm(v))) out.push("Each small square across is a readable amount.");
    if (v.f.some((x) => x < 1)) out.push("Every class has someone in it.");
    const [i, j] = quartileEnds(v);
    if (i < 0 || j < 0) out.push("Both quartiles land on a class end.");
    if (Math.max(...v.f) > n / 2) out.push("No class holds more than half.");
    // A curve shaped like Edexcel's: no inner class under half the smaller of its neighbours (no flat step mid-curve).
    if (v.f.some((x, i) => i > 0 && i < v.f.length - 1 && 2 * x < Math.min(v.f[i - 1], v.f[i + 1]))) out.push("No flat step between two steep parts.");
    return out;
  },
  answer: (v) => dec(iqrOf(v)),
  check: (v) => {
    const n = sum(v.f);
    return dec(add(readAt(v, F(3 * n, 4)), mul(readAt(v, F(n, 4)), F(-1))));
  },
  key: (v) => `${v.start}|${v.width}|${v.f.join(",")}`,
  features: (v): Features => ({ n: sum(v.f), classes: v.f.length }),
  card(v, template) {
    const d: Item = { type: "diagram", diagram: { tool: "charts", envelope: iqrEnvelope(v) } } as unknown as Item;
    const made = oneQuestion(template, { ask: "Use the graph to find an estimate for the interquartile range.", answer: line(dec(iqrOf(v)), "minutes") });
    return { ...made, items: [text(`The cumulative frequency graph shows the times, *t* minutes, ${sum(v.f)} people took to finish a puzzle.`), d, ...made.items] };
  },
  checkTemplate: checkA4Template,
};

export const SP_GROUPED_CUMULATIVE = [groupedMeanFamily, cfBetween, cfIqr] as unknown as QuestionFamily<never>[];
