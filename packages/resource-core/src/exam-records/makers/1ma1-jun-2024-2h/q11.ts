/**
 * June 2024 2H Q11: a grouped frequency table of the weights of 60 items in five classes of 2 kg (0 to 10 kg).
 * (a) Complete the cumulative frequency table (running totals). (b) Draw the cumulative frequency graph on a given grid
 * (0 to 10 kg across, 0 to 60 up). (c) Estimate the interquartile range from the graph. (d) Estimate how many items
 * weigh more than a given weight (one decimal place) from the graph: 60 less the reading.
 * Difficulty kept: the total is always 60 (quartiles at 15 and 45, the grid the exam's), the classes are the exam's;
 * the frequencies keep the exam's shape (a single peak in the second class, then falling every class; the first class
 * between the last two in size) and stay near the exam's sizes; the lower quartile falls inside the second class and
 * the upper quartile inside the fourth, neither on a 2 mm line; the interquartile range is 3.2 to 4.2 kg; the weight in
 * (d) is on a 2 mm line (a multiple of 0.2 kg) inside the fourth class (6.8 to 7.6, not 7), and the count above it is not a whole number on
 * the joined-points graph, so it is read and rounded as in the exam. No reading is near a rounding boundary.
 * Fair marking ranges: the accepted quartile range is the 2 mm cell holding the straight-line reading, and the (d)
 * reading range runs from its whole part to +3; that only matches the exam's tolerance (a smooth curve reads a little
 * lower) when, as in the exam, each straight-line quartile is in the upper half of its 2 mm cell (exam 0.81, 0.82 of
 * the way up) and the (d) reading's fractional part is 0.5 or more (exam 50.7).
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { add, compare, div, frac, mul, sub, type Fraction } from "../../../engine/fraction";
import { readAt } from "../../../families/sp-grouped-cumulative";

/** item: what is weighed (plural); f: the five frequencies; x10: the weight in (d), in tenths of a kg. */
type V = { item: string; f: number[]; x10: number };

const ITEMS = ["parcels", "packages", "boxes"];
const N = 60;
const WIDTH = 2;
const X10S = [68, 72, 74, 76];
const RANGES: [number, number][] = [[5, 9], [18, 24], [13, 17], [9, 13], [4, 8]];
const NB = "\u00a0";

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const running = (f: number[]) => f.map((_, i) => sum(f.slice(0, i + 1)));

/** First way: the class the target running total falls in, then the straight line across that class. */
function quartileAt(f: number[], target: number): Fraction {
  const cf = running(f);
  const i = cf.findIndex((c) => c >= target);
  const below = i === 0 ? 0 : cf[i - 1];
  return add(frac(i * WIDTH), mul(frac(WIDTH), frac(target - below, f[i])));
}
/** First way for (d): the reading at x on the joined points, taken from 60. */
function aboveByReading(v: V): Fraction {
  const cf = running(v.f), x = frac(v.x10, 10);
  const i = Math.floor(v.x10 / (10 * WIDTH));
  const below = i === 0 ? 0 : cf[i - 1];
  const reading = add(frac(below), mul(frac(v.f[i]), div(sub(x, frac(i * WIDTH)), frac(WIDTH))));
  return sub(frac(N), reading);
}
/** Second way for (d): the part of x's class above x, plus every class above it. */
function aboveByClasses(v: V): Fraction {
  const x = frac(v.x10, 10);
  return v.f.reduce((s, fi, i) => {
    const lo = frac(i * WIDTH), hi = frac((i + 1) * WIDTH);
    if (compare(lo, x) >= 0) return add(s, frac(fi));
    if (compare(hi, x) <= 0) return s;
    return add(s, mul(frac(fi), div(sub(hi, x), frac(WIDTH))));
  }, frac(0));
}
const cfAt = (v: V) => sub(frac(N), aboveByReading(v));

/** Tenths of a value, rounded (exact ties never happen: the rules keep values off boundaries). */
const tenths = (x: Fraction) => Math.round((x.n * 10) / x.d);
/** Distance of 10x from the nearest half-way point (x.x5), as a number. */
const offHalf = (x: Fraction, scale: number) => { const y = (x.n * scale) / x.d; return Math.abs(y - Math.floor(y) - 0.5); };
const t1 = (t: number) => (t % 10 === 0 ? String(t / 10) : (t / 10).toFixed(1));
const t2 = (x: Fraction) => ((Math.round((x.n * 100) / x.d)) / 100).toFixed(2);
/** The 2 mm lines (multiples of 0.2 kg) either side of a reading, in tenths. */
const gridBelow = (x: Fraction) => 2 * Math.floor((x.n * 5) / x.d);
const onGrid = (x: Fraction) => (x.n * 5) % x.d === 0;
/** How far up its 2 mm cell (0 to 1) a reading sits. */
const cellPos = (x: Fraction) => { const y = (x.n * 5) / x.d; return y - Math.floor(y); };

const iqrOf = (f: number[]) => sub(quartileAt(f, 45), quartileAt(f, 15));
const iqrByFamily = (f: number[]) => {
  const w = { level: 1, start: 0, width: WIDTH, f };
  return sub(readAt(w, frac(45)), readAt(w, frac(15)));
};

const pt = (x: number | string, y: number | string) => `(${x},${NB}${y})`;

const EXAM_F = "7,21,15,11,6";
let POOL: { f: number[]; x10: number }[] | undefined;
/** Every frequency set and weight within the draw limits that keeps all the rules (built once). */
function validPool() {
  if (POOL) return POOL;
  const out: { f: number[]; x10: number }[] = [];
  const walk = (f: number[]) => {
    if (f.length === 4) {
      const g = [...f, N - sum(f)];
      if (g.join(",") === EXAM_F) return; // never the exam's own frequencies, whatever the weight
      for (const x10 of X10S) if (maker.problems({ item: ITEMS[0], f: g, x10 }).length === 0) out.push({ f: g, x10 });
      return;
    }
    const [lo, hi] = RANGES[f.length];
    for (let x = lo; x <= hi; x++) walk([...f, x]);
  };
  walk([]);
  POOL = out;
  return out;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q11",
  version: 2,
  title: "Cumulative frequency table, graph, interquartile range and a count above a weight",
  draw(r) {
    // Few frequency sets keep every rule (about 70), so pick from the full list of them rather than draw blind.
    const pool = validPool();
    const { f, x10 } = r.pick(pool);
    return { item: r.pick(ITEMS), f: [...f], x10 };
  },
  problems(v) {
    const out: string[] = [];
    if (!ITEMS.includes(v.item)) out.push("The items are one of the list.");
    if (v.f.length !== 5 || v.f.some((x) => !Number.isInteger(x))) { out.push("Five whole frequencies."); return out; }
    if (sum(v.f) !== N) out.push("The frequencies add up to 60.");
    if (v.f.some((x, i) => x < RANGES[i][0] || x > RANGES[i][1])) out.push("Each frequency stays near the exam's (7, 21, 15, 11, 6 give or take a few).");
    if (!(v.f[1] > v.f[2] && v.f[2] > v.f[3] && v.f[3] > v.f[4] && v.f[0] < v.f[1])) out.push("A single peak in the second class, falling every class after it.");
    if (!(v.f[4] < v.f[0] && v.f[0] < v.f[3])) out.push("The first class is bigger than the last but smaller than the fourth, as in the exam.");
    if (sum(v.f) !== N) return out;
    const cf = running(v.f);
    if (!(cf[0] < 15 && cf[1] > 15)) out.push("The lower quartile is inside the second class.");
    if (!(cf[2] < 45 && cf[3] > 45)) out.push("The upper quartile is inside the fourth class.");
    if (out.length) return out;
    const lq = quartileAt(v.f, 15), uq = quartileAt(v.f, 45), iqr = iqrOf(v.f);
    if (onGrid(lq) || onGrid(uq)) out.push("Neither quartile is on a 2 mm line.");
    if (cellPos(lq) <= 0.5 || cellPos(uq) <= 0.5) out.push("Each straight-line quartile is in the upper half of its 2 mm cell, as in the exam, so the cell range is fair.");
    if (compare(iqr, frac(32, 10)) < 0 || compare(iqr, frac(42, 10)) > 0) out.push("The interquartile range is 3.2 to 4.2 kg.");
    if (offHalf(iqr, 10) < 0.1) out.push("The interquartile range is not near a rounding boundary (1 d.p.).");
    if (!X10S.includes(v.x10)) out.push("The weight in (d) is on a 2 mm line inside the fourth class, not its middle.");
    const above = aboveByReading(v);
    if (above.d === 1) out.push("The count above the weight is not a whole number on the joined points (it is read, then rounded).");
    if (offHalf(above, 1) < 0.1) out.push("The count above the weight is not near a rounding boundary.");
    const rd = cfAt(v);
    if (rd.n / rd.d - Math.floor(rd.n / rd.d) < 0.5) out.push("The (d) reading's fractional part is 0.5 or more, as in the exam, so the reading range is fair.");
    return out;
  },
  answers(v) {
    const cf = running(v.f);
    return {
      "11a": cf.join(", "),
      "11b": `Graph through ${[pt(0, 0), ...cf.map((c, i) => pt((i + 1) * WIDTH, c))].join(", ")}`,
      "11c": t1(tenths(iqrOf(v.f))),
      "11d": String(Math.round((aboveByReading(v).n) / aboveByReading(v).d)),
    };
  },
  checks(v) {
    // Running totals as 60 less every later class; quartiles by the shared family's walk along the points; the count
    // above x as the classes above x plus the part of x's class above it.
    const cf = v.f.map((_, i) => N - sum(v.f.slice(i + 1)));
    const above = aboveByClasses(v);
    return {
      "11a": cf.join(", "),
      "11b": `Graph through ${pt(0, 0)}, ${v.f.map((_, i) => pt(WIDTH * (i + 1), cf[i])).join(", ")}`,
      "11c": t1(tenths(iqrByFamily(v.f))),
      "11d": String(Math.round(above.n / above.d)),
    };
  },
  key: (v) => `${v.f.join(",")}|${v.x10}`,
  features(v): Features {
    const cf = running(v.f);
    const lqClass = cf.findIndex((c) => c >= 15) + 1, uqClass = cf.findIndex((c) => c >= 45) + 1;
    const iqr = iqrOf(v.f), above = aboveByReading(v);
    return {
      total: sum(v.f),
      classes: v.f.length,
      shape: v.f[1] > v.f[2] && v.f[2] > v.f[3] && v.f[3] > v.f[4] && v.f[0] < v.f[1] ? "peak 2, falling" : "other",
      quartileClasses: `${lqClass},${uqClass}`,
      quartilesOnGrid: onGrid(quartileAt(v.f, 15)) || onGrid(quartileAt(v.f, 45)) ? "yes" : "no",
      iqrBand: compare(iqr, frac(32, 10)) >= 0 && compare(iqr, frac(42, 10)) <= 0 ? "3.2 to 4.2" : "other",
      weightClass: Math.floor(v.x10 / 20) + 1,
      weightOnGrid: v.x10 % 2 === 0 ? "yes" : "no",
      countWhole: above.d === 1 ? "yes" : "no",
      quartilesUpperHalf: cellPos(quartileAt(v.f, 15)) > 0.5 && cellPos(quartileAt(v.f, 45)) > 0.5 ? "yes" : "no",
      readingUpperHalf: (() => { const rd = cfAt(v); return rd.n / rd.d - Math.floor(rd.n / rd.d) >= 0.5 ? "yes" : "no"; })(),
    };
  },
  slots(v) {
    const cf = running(v.f);
    const lq = quartileAt(v.f, 15), uq = quartileAt(v.f, 45), iqr = iqrOf(v.f);
    const lqLo = gridBelow(lq), uqLo = gridBelow(uq);
    const reading = cfAt(v), above = aboveByReading(v);
    const rLo = Math.floor(reading.n / reading.d);
    const s: Record<string, string | number> = {
      item: v.item,
      N,
      x: t1(v.x10),
      points: [pt(0, 0), ...cf.map((c, i) => pt((i + 1) * WIDTH, c))].join(", "),
      cfList: cf.join(", "),
      lq: t2(lq), uq: t2(uq),
      lqLo: t1(lqLo), lqHi: t1(lqLo + 2), uqLo: t1(uqLo), uqHi: t1(uqLo + 2),
      iqr: t1(tenths(iqr)), iqrLo: t1(uqLo - lqLo - 2), iqrHi: t1(uqLo + 2 - lqLo + 2),
      reading: t1(tenths(reading)), readLo: rLo, readHi: rLo + 3,
      above: t1(tenths(above)), count: Math.round(above.n / above.d), countLo: N - rLo - 3, countHi: N - rLo,
    };
    v.f.forEach((x, i) => { s[`f${i + 1}`] = x; s[`c${i + 1}`] = cf[i]; });
    return s;
  },
};
export default maker;
