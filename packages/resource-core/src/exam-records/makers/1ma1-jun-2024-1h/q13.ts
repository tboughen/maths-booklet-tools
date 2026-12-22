/**
 * June 2024 1H Q13: a grouped table of times (five classes of unequal width, 0 to 60 minutes) for N people. (a) Draw
 * the histogram on a blank grid, choosing the scales (frequency densities). (b) Estimate the fraction of the N people
 * whose time lies between two given times that cut through two classes (a half of one, a third or two thirds of
 * another) with one whole class between them.
 * Difficulty kept: the class widths are the exam's five (5, 10, 10, 15, 20, in any order) from 0 to 60, so the same
 * x scale works; every density has one decimal place at most, exactly two whole and three not, exactly one below 1,
 * the largest from 3.5 to 4.8 (so 2 cm per 1 unit fits the 10 cm grid as in the exam, every bar on a 2 mm line); for
 * (b) the interval is partial-whole-partial, the partial fractions are a half and a third (or two thirds), each part
 * a whole number of people, and the fraction of N is already in its lowest terms; N is 120 to 180, no class below 5.
 * The densities make one hump (single peak in a middle class), as the exam's do, so the contexts stay believable.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { add, answerText, frac, mul, sub, type Fraction } from "../../../engine/fraction";
import { decimalOf, longDivide } from "../../../families/exam-helpers";

/** widths: the five class widths in table order (from 0); freq: the frequencies; a, b: the interval for (b). */
type V = { place: string; widths: number[]; freq: number[]; a: number; b: number };

/** Places where a stay of up to an hour is normal (each takes "a", as the stem does). */
const PLACES = ["shop", "supermarket", "library", "museum", "garden centre", "shopping centre", "gym", "café"];
const WIDTHS = [10, 20, 5, 15, 10];
const NB = "\u00a0";

const edgesOf = (v: V) => v.widths.reduce((acc, w) => [...acc, acc[acc.length - 1] + w], [0]);
/** Densities in tenths (frequency × 10 ÷ width), or NaN when not a whole number of tenths. */
const fd10 = (v: V) => v.freq.map((f, i) => ((f * 10) % v.widths[i] === 0 ? (f * 10) / v.widths[i] : NaN));
const gcd = (x: number, y: number): number => (y === 0 ? Math.abs(x) : gcd(y, x % y));
/** One hump, as the exam's: densities rise (or stay) to a peak in a middle class, then fall (or stay). */
function oneHump(fd: number[]): boolean {
  const top = Math.max(...fd), p = fd.indexOf(top);
  if (p === 0 || p === fd.length - 1 || fd.lastIndexOf(top) !== p) return false;
  return fd.every((x, i) => (i === 0 ? true : i <= p ? x >= fd[i - 1] : x <= fd[i - 1]));
}

/** The share of each class inside a < t ≤ b, as a fraction of the class (0 outside, 1 whole). */
function shares(widths: number[], a: number, b: number): Fraction[] {
  const e = widths.reduce((acc, w) => [...acc, acc[acc.length - 1] + w], [0]);
  return widths.map((w, i) => frac(Math.max(0, Math.min(b, e[i + 1]) - Math.max(a, e[i])), w));
}
/** The pattern the interval makes: "partial-whole-partial" and the partial fractions' denominators, sorted. */
function pattern(widths: number[], a: number, b: number): { shape: string; dens: string } {
  const s = shares(widths, a, b).filter((x) => x.n !== 0);
  return { shape: s.map((x) => (x.n === x.d ? "whole" : "partial")).join("-"), dens: s.filter((x) => x.n !== x.d).map((x) => x.d).sort().join(",") };
}
const goodInterval = (widths: number[], a: number, b: number) => {
  const p = pattern(widths, a, b);
  return p.shape === "partial-whole-partial" && p.dens === "2,3";
};

/** First way: each class's share of its frequency, added. */
function countInside(v: V): Fraction {
  return shares(v.widths, v.a, v.b).reduce((s, x, i) => add(s, mul(x, frac(v.freq[i]))), frac(0));
}
/** Second way: everyone, less the people outside the interval (class by class from the density and the length outside). */
function countOutside(v: V): Fraction {
  const e = edgesOf(v);
  let out = frac(0);
  v.widths.forEach((w, i) => {
    const below = Math.max(0, Math.min(v.a, e[i + 1]) - e[i]);
    const above = Math.max(0, e[i + 1] - Math.max(v.b, e[i]));
    out = add(out, mul(frac(v.freq[i], w), frac(below + above)));
  });
  return sub(frac(v.freq.reduce((s, f) => s + f, 0)), out);
}

const total = (v: V) => v.freq.reduce((s, f) => s + f, 0);
const fdTexts = (v: V) => fd10(v).map((x) => decimalOf(x, 1));
const fracText = (x: Fraction) => (x.n === x.d ? "" : `{${x.n}/${x.d}}${NB}×${NB}`);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q13",
  version: 2,
  title: "Draw a histogram, then estimate a fraction from it",
  draw(r) {
    const widths = r.shuffle(WIDTHS);
    const intervals: [number, number][] = [];
    for (let a = 5; a < 60; a += 5) for (let b = a + 5; b < 60; b += 5) if (goodInterval(widths, a, b)) intervals.push([a, b]);
    if (intervals.length === 0) return null;
    const [a, b] = r.pick(intervals);
    // Two whole densities, three in tenths; one of the tenths below 1, at an end (one hump needs it there).
    const small = r.pick([0, 4]);
    const order = r.shuffle([0, 1, 2, 3, 4].filter((i) => i !== small));
    const kinds: string[] = [];
    kinds[small] = "small"; kinds[order[0]] = "whole"; kinds[order[1]] = "whole"; kinds[order[2]] = "tenths"; kinds[order[3]] = "tenths";
    const densities = () => widths.map((w, i) => {
      // Tenths that keep the frequency whole (and halves/thirds whole): even tenths for widths 5, 10 and 15.
      const even = w !== 20;
      const pickT = (lo: number, hi: number) => { const t = r.int(lo, hi); return even && t % 2 ? t + 1 : t; };
      let t: number;
      if (kinds[i] === "whole") t = 10 * r.int(1, 4);
      else if (kinds[i] === "small") t = pickT(2, 8);
      else { do t = pickT(11, 48); while (t % 10 === 0); }
      return (t * w) / 10;
    });
    let freq = densities();
    for (let tries = 0; tries < 300 && !oneHump(fd10({ place: "", widths, freq, a, b })); tries++) freq = densities();
    return { place: r.pick(PLACES), widths, freq, a, b };
  },
  problems(v) {
    const out: string[] = [];
    if (!PLACES.includes(v.place)) out.push("The place is not one of the list.");
    if (v.widths.length !== 5 || [...v.widths].sort((x, y) => x - y).join(",") !== "5,10,10,15,20") out.push("The class widths are the exam's five (5, 10, 10, 15, 20), 0 to 60 minutes.");
    if (v.freq.length !== 5 || v.freq.some((f) => !Number.isInteger(f) || f < 5)) out.push("Five whole frequencies, each at least 5.");
    const fd = fd10(v);
    if (fd.some((x) => !Number.isInteger(x))) out.push("Every density has at most one decimal place (on a 2 mm line at 2 cm per 1).");
    if (fd.every((x) => Number.isInteger(x)) && !oneHump(fd)) out.push("The densities make one hump (rising to a single peak in a middle class, then falling), as the exam's do.");
    const N = total(v);
    if (N < 120 || N > 180) out.push("The total is 120 to 180 people.");
    if (!goodInterval(v.widths, v.a, v.b) || v.a % 5 || v.b % 5) out.push("The interval cuts a half of one class and a third (or two thirds) of another, with one whole class between.");
    const parts = shares(v.widths, v.a, v.b).map((x, i) => mul(x, frac(v.freq[i])));
    if (parts.some((p) => p.d !== 1)) out.push("Each part of a class inside the interval is a whole number of people.");
    if (parts.every((p) => p.d === 1)) {
      const c = countInside(v).n;
      if (gcd(c, N) !== 1) out.push("The fraction is already in its lowest terms, as the exam's is.");
      if (c <= 0 || c >= N) out.push("Some but not all people are inside the interval.");
    }
    return out;
  },
  answers: (v) => ({
    "13a": `Histogram: frequency densities ${fdTexts(v).join(", ")}`,
    "13b": answerText(frac(countInside(v).n, total(v))),
  }),
  checks(v) {
    // Densities by long division in tenths; the count as everyone less those outside.
    const fd = v.freq.map((f, i) => { const { q, r } = longDivide(f * 10, v.widths[i]); return r === 0 ? decimalOf(q, 1) : "?"; });
    const c = countOutside(v);
    const N = v.freq[0] + v.freq[1] + v.freq[2] + v.freq[3] + v.freq[4];
    return { "13a": `Histogram: frequency densities ${fd.join(", ")}`, "13b": c.d === 1 ? answerText(frac(c.n, N)) : "?" };
  },
  key: (v) => `${v.widths.join(",")}|${v.freq.join(",")}|${v.a},${v.b}`,
  features(v): Features {
    const fd = fd10(v);
    const N = total(v), c = countInside(v);
    return {
      classes: v.widths.length,
      widths: [...v.widths].sort((x, y) => x - y).join(","),
      wholeDensities: fd.filter((x) => x % 10 === 0).length,
      tenthDensities: fd.filter((x) => Number.isInteger(x) && x % 10 !== 0).length,
      belowOne: fd.filter((x) => x < 10).length,
      top: Math.max(...fd) >= 35 && Math.max(...fd) <= 48 ? "3.5 to 4.8" : "other",
      interval: `${pattern(v.widths, v.a, v.b).shape} ${pattern(v.widths, v.a, v.b).dens}`,
      lowest: c.d === 1 && gcd(c.n, N) === 1 ? "yes" : "no",
    };
  },
  slots(v) {
    const e = edgesOf(v), fd = fdTexts(v), N = total(v);
    const sh = shares(v.widths, v.a, v.b);
    const c = countInside(v).n;
    const inside = sh.flatMap((x, i) => (x.n === 0 ? [] : [`${fracText(x)}${v.freq[i]}`])).join(` + `);
    const outsideTerms: string[] = [];
    sh.forEach((x, i) => {
      if (x.n === 0) outsideTerms.push(String(v.freq[i]));
      else if (x.n !== x.d) outsideTerms.push(`${fracText(frac(x.d - x.n, x.d))}${v.freq[i]}`);
    });
    const byDensity = sh.flatMap((x, i) => (x.n === 0 ? [] : [`${(x.n * v.widths[i]) / x.d}${NB}×${NB}${fd[i]}`])).join(" + ");
    const s: Record<string, string | number> = {
      place: v.place, N, a: v.a, b: v.b,
      fdList: fd.join(", "),
      count: c, answer: answerText(frac(c, N)),
      inside,
      outside: `${N} − ${outsideTerms.join(" − ")}`,
      byDensity,
      fdAnswer: `Histogram: frequency densities ${fd.join(", ")}`,
    };
    e.forEach((x, i) => (s[`e${i}`] = x));
    v.freq.forEach((f, i) => (s[`f${i + 1}`] = f));
    fd.forEach((x, i) => (s[`fd${i + 1}`] = x));
    return s;
  },
};
export default maker;
