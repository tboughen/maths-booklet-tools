/**
 * June 2026 1H Q2: a scatter graph of 20 days' sales of a cold food or drink in a cafe against the temperature.
 * (a) Describe the relationship (positive correlation, said in context). (b) Given a number sold on another day,
 * estimate the temperature from the graph (draw a line of best fit, read across from the y value: x from y).
 * Difficulty kept: always 20 points on whole-number values, on the exam's axes (10 to 35 °C across, 35 units up, both
 * numbered every 5, 1 unit = two 2 mm squares), with a strong straight positive trend as tight as the exam's
 * (correlation 0.98 to 0.996, no point more than 2.5 from the least-squares line, slope 1.3 to 1.75 a degree), the
 * points spread over 12 to 33 °C with a few repeated temperatures and no gap over 2 °C. The number in (b) is a whole number that no point
 * has, and its estimate lies near the middle of the data (within 1.5 °C of the mean temperature), never close to a
 * half-unit rounding boundary. The accepted range is the same width and placing as the official one: from 1 below to
 * 1.5 above the line's reading to the nearest 0.5 °C.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";

/** item: what is sold (plural); xs, ys: the 20 points; k: the number sold in (b); ylo: the y axis start. */
type V = { item: string; xs: number[]; ys: number[]; k: number; ylo: number };

const ITEMS = ["ice creams", "ice lollies", "cold drinks", "milkshakes", "smoothies", "iced coffees"];
const N = 20;
const XLO = 10, XHI = 35, YSPAN = 35;

const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
const num = (x: number) => String(Math.round(x * 1000) / 1000);
/** Least-squares line of y on x from the means: [slope, intercept]. */
function lsq(v: V): [number, number] {
  const mx = sum(v.xs) / N, my = sum(v.ys) / N;
  const m = sum(v.xs.map((x, i) => (x - mx) * (v.ys[i] - my))) / sum(v.xs.map((x) => (x - mx) ** 2));
  return [m, my - m * mx];
}
/** The same line from the normal equations by Cramer's rule (the check's own route). */
function normal(v: V): [number, number] {
  const sx = sum(v.xs), sy = sum(v.ys), sxx = sum(v.xs.map((x) => x * x)), sxy = sum(v.xs.map((x, i) => x * v.ys[i]));
  const det = N * sxx - sx * sx;
  return [(N * sxy - sx * sy) / det, (sxx * sy - sx * sxy) / det];
}
function corr(v: V): number {
  const mx = sum(v.xs) / N, my = sum(v.ys) / N;
  const sxy = sum(v.xs.map((x, i) => (x - mx) * (v.ys[i] - my)));
  return sxy / Math.sqrt(sum(v.xs.map((x) => (x - mx) ** 2)) * sum(v.ys.map((y) => (y - my) ** 2)));
}
/** The line's temperature for k sold. */
const reading = (v: V, [m, b]: [number, number]) => (v.k - b) / m;
const half = (x: number) => Math.round(x * 2) / 2;
const range = (x: number) => { const c = half(x); return `${num(c - 1)} to ${num(c + 1.5)}`; };
const describe = (item: string, sign: number) =>
  sign > 0 ? `Positive correlation: ${inWords(item)}` : sign < 0 ? `Negative correlation: as the temperature increases, fewer ${item} are sold` : "No correlation";
/** The relationship in words, as the answers copy's second line prints it. */
const inWords = (item: string) => `as the temperature increases, more ${item} are sold`;
/** The exam's own (b) answer, which a variant must not give. */
const EXAM_B = "22.5 to 25";

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q2",
  version: 1,
  title: "Describe correlation and estimate x from a line of best fit",
  draw(r) {
    const lo = r.int(12, 14), hi = r.int(31, 33);
    // 14 to 17 different temperatures (the ends always), the rest repeats of inner ones, none more than three times.
    const distinct = [lo, hi, ...r.shuffle(Array.from({ length: hi - lo - 1 }, (_, i) => lo + 1 + i)).slice(0, r.int(12, 15))];
    const sorted = [...distinct].sort((a, b) => a - b);
    if (sorted.some((x, i) => i > 0 && x - sorted[i - 1] > 2)) return null;
    const xs = [...distinct];
    while (xs.length < N) {
      const x = r.pick(distinct.slice(2));
      if (xs.filter((t) => t === x).length < 3) xs.push(x);
    }
    xs.sort((a, b) => a - b);
    const ylo = r.pick([30, 40, 50, 60]);
    const m = 1.3 + r.int(0, 8) * 0.05;
    const start = ylo + 3 + r.next() * 3;
    let ys: number[] = [];
    for (let t = 0; t < 30; t++) {
      ys = xs.map((x) => Math.round(start + m * (x - lo) + (r.next() * 2 - 1) * 2.2));
      if (new Set(xs.map((x, i) => `${x},${ys[i]}`)).size === N) break;
    }
    if (new Set(xs.map((x, i) => `${x},${ys[i]}`)).size < N) return null;
    const [mm, bb] = lsq({ item: "", xs, ys, k: 0, ylo });
    const k = Math.round(mm * (sum(xs) / N) + bb) + r.int(-2, 2);
    if (ys.includes(k)) return null;
    return { item: r.pick(ITEMS), xs, ys, k, ylo };
  },
  problems(v) {
    const out: string[] = [];
    if (!ITEMS.includes(v.item)) out.push("The item is not one of the list.");
    if (v.xs.length !== N || v.ys.length !== N) out.push("There are 20 points.");
    if ([...v.xs, ...v.ys, v.k].some((x) => !Number.isInteger(x))) out.push("Every value is a whole number.");
    if (v.xs.some((x, i) => i > 0 && x < v.xs[i - 1])) out.push("The points are listed by temperature.");
    if (Math.min(...v.xs) < 12 || Math.min(...v.xs) > 14 || Math.max(...v.xs) < 31 || Math.max(...v.xs) > 33) out.push("The temperatures run from 12–14 °C to 31–33 °C.");
    const counts = new Map<number, number>();
    v.xs.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1));
    if (Math.max(...counts.values()) > 3 || counts.size < 14 || counts.size > 17) out.push("14 to 17 different temperatures, none more than three times.");
    if (v.xs.some((x, i) => i > 0 && x - v.xs[i - 1] > 2)) out.push("The temperatures leave no gap of more than 2 °C, as the exam's.");
    if (new Set(v.xs.map((x, i) => `${x},${v.ys[i]}`)).size < N) out.push("No two points the same.");
    if (![30, 40, 50, 60].includes(v.ylo)) out.push("The y axis starts at 30, 40, 50 or 60.");
    const ymin = Math.min(...v.ys), ymax = Math.max(...v.ys);
    if (ymin - v.ylo < 3 || ymin - v.ylo > 7 || v.ylo + YSPAN - ymax < 2) out.push("The points fill the y axis as in the exam.");
    const line = lsq(v), [m, b] = line;
    if (m < 1.3 || m > 1.75) out.push("The trend rises 1.3 to 1.75 a degree.");
    const r = corr(v);
    if (r < 0.98 || r > 0.996) out.push("The correlation is as strong as the exam's.");
    if (v.xs.some((x, i) => Math.abs(v.ys[i] - (m * x + b)) > 2.5)) out.push("Every point is within 2.5 of the line.");
    if (v.ys.includes(v.k)) out.push("No point has the number sold in (b).");
    const x = reading(v, line), mx = sum(v.xs) / N;
    if (Math.abs(x - mx) > 1.5) out.push("The estimate is near the middle of the data.");
    if (Math.abs(((x * 2) % 1) - 0.5) < 0.16) out.push("The reading is not close to a half-unit rounding boundary.");
    if (range(x) === EXAM_B && !(v.k === 71 && v.ys.join() === "54,59,59,61,62,65,68,69,70,73,73,74,75,74,75,76,79,79,80,82")) out.push("A variant's answer is not the exam's own.");
    return out;
  },
  answers(v) {
    const [m] = lsq(v);
    return { "2a": describe(v.item, Math.sign(m)), "2b": range(reading(v, lsq(v))) };
  },
  // Second ways: the sign of the pairs' concordance (every pair of points rising or falling), and the line by Cramer's rule.
  checks(v) {
    let s = 0;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) s += Math.sign((v.xs[j] - v.xs[i]) * (v.ys[j] - v.ys[i]));
    return { "2a": describe(v.item, Math.sign(s)), "2b": range(reading(v, normal(v))) };
  },
  key: (v) => `${v.xs.join(",")}|${v.ys.join(",")}|${v.k}`,
  features: (v): Features => {
    const [m] = lsq(v);
    return {
      points: v.xs.length,
      correlation: m > 0 ? "strong positive" : "other",
      task: "estimate x from a given y inside the data, not a plotted y",
      answer: "a range 2.5 °C wide",
      axes: `${XHI - XLO} by ${YSPAN} units, numbered every 5`,
    };
  },
  slots(v) {
    const line = lsq(v), [m, b] = line, x = reading(v, line), c = half(x);
    const s: Record<string, string | number> = {
      item: v.item,
      ylo: String(v.ylo),
      yhi: String(v.ylo + YSPAN),
      k: String(v.k),
      ansA1: "Positive correlation:",
      ansA2: inWords(v.item),
      lo: num(c - 1),
      hi: num(c + 1.5),
      est: num(Math.round(x * 10) / 10),
      fitY1: num(Math.round((m * XLO + b) * 100) / 100),
      fitY2: num(Math.round((m * XHI + b) * 100) / 100),
    };
    v.xs.forEach((xx, i) => { s[`x${i}`] = String(xx); s[`y${i}`] = String(v.ys[i]); });
    return s;
  },
};
export default maker;
