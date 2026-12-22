/**
 * June 2026 2H Q9: an ordered stem-and-leaf diagram (stems 0 to 3, leaves tenths of an hour) gives 15 times spent
 * walking by some children. (a) Draw their box plot on a printed grid (0 to 4 hours, 0.1 hour per 2 mm): the median and
 * quartiles are the 8th, 4th and 12th values, so no averaging of two values. (b) A second group's box plot is printed:
 * compare the two distributions (medians, then spread, in context).
 * Difficulty kept: always 15 different values over all four stems, each row 2 to 6 leaves, lowest in the 0 stem and
 * highest in the 3 stem; the five box-plot values are never whole hours (read on the fine grid) and keep the exam's
 * shape (whiskers 0.4 to 1.2 h, box halves 0.4 to 1.1 h, IQR 1.2 to 2.2 h, off the grid's edges). The second plot's five
 * values are tenths, never whole hours; its median is 0.2 to 0.5 h from the first's (either way), its IQR 0.3 to 0.6 h
 * different, and its range only 0.1 to 0.3 h different the same way as the IQR (as the exam: the ranges are close, the
 * IQRs clearly differ). Values are worked in whole tenths of an hour.
 */
import type { Features } from "../../../engine/family";
import type { ExamMaker } from "../../maker";

/** kids: the 15 values in tenths of an hour, in order; adults: the printed plot [min, LQ, median, UQ, max] in tenths. */
type V = { kids: number[]; adults: number[] };

/** Tenths of an hour as printed: 21 → "2.1", 30 → "3". */
const h = (t: number) => (t % 10 === 0 ? String(t / 10) : (t / 10).toFixed(1));
const five = (d: number[]) => [d[0], d[3], d[7], d[11], d[14]];
const stats = (f: number[]) => ({ med: f[2], iqr: f[3] - f[1], range: f[4] - f[0] });
const hrs = (t: number) => (t === 10 ? "1\u00a0hour" : `${h(t)}\u00a0hours`);
const GROUPS = [["children", "children's"], ["adults", "adults'"]] as const;

/** The stem-and-leaf rows: stem s, its leaves as printed ("5 8"). */
const rows = (kids: number[]) => [0, 1, 2, 3].map((s) => kids.filter((t) => Math.floor(t / 10) === s).map((t) => t % 10).join(" "));

/** The model comparison on four answer lines: medians (two lines), then the spread (two lines). g = 0 children, 1 adults. */
function comparison(lowG: number, lowMed: number, highMed: number, wideG: number, wideIqr: number, narrowIqr: number): string[] {
  const [low, high] = [GROUPS[lowG], GROUPS[1 - lowG]], [wide, narrow] = [GROUPS[wideG], GROUPS[1 - wideG]];
  return [
    `The ${low[1]} median (${hrs(lowMed)}) is lower than the ${high[1]} median (${hrs(highMed)}),`,
    `so on average the ${high[0]} spent more time walking.`,
    `The ${wide[1]} IQR (${hrs(wideIqr)}) is greater than the ${narrow[1]} IQR (${hrs(narrowIqr)}),`,
    `so the ${narrow[1]} times were more consistent.`,
  ];
}
const boxAnswer = (f: number[]) =>
  `Box plot: lowest ${h(f[0])}, lower quartile ${h(f[1])}, median ${h(f[2])}, upper quartile ${h(f[3])}, highest ${h(f[4])}`;

/** n distinct whole numbers strictly between a and b, or null. */
function between(r: { int(a: number, b: number): number; shuffle<T>(l: readonly T[]): T[] }, a: number, b: number, n: number): number[] | null {
  const pool = Array.from({ length: b - a - 1 }, (_, i) => a + 1 + i);
  if (pool.length < n) return null;
  return r.shuffle(pool).slice(0, n);
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q9",
  version: 1,
  title: "Box plot from a stem-and-leaf diagram and compare two groups",
  draw(r) {
    const min = r.int(2, 9), lq = min + r.int(4, 12), med = lq + r.int(4, 11), uq = med + r.int(4, 11), max = uq + r.int(4, 12);
    if (max > 38 || max < 31) return null;
    const a = between(r, min, lq, 2), b = between(r, lq, med, 3), c = between(r, med, uq, 3), d = between(r, uq, max, 2);
    if (!a || !b || !c || !d) return null;
    const kids = [min, lq, med, uq, max, ...a, ...b, ...c, ...d].sort((x, y) => x - y);
    const k = stats([min, lq, med, uq, max]);
    // Wider adult boxes are rejected more often (whiskers, edges), so they are drawn more often to keep the verdict mixed.
    const way = r.pick([-1, 1, 1]);
    const aMed = med + r.pick([-1, 1]) * r.int(2, 5);
    const aIqr = k.iqr + way * r.int(3, 6);
    const aRange = k.range + way * r.int(1, 3);
    const aLq = aMed - r.int(2, aIqr - 2), aUq = aLq + aIqr;
    if (aRange - aIqr < 6) return null;
    const aMin = aLq - r.int(3, Math.min(12, aRange - aIqr - 3)), aMax = aMin + aRange;
    return { kids, adults: [aMin, aLq, aMed, aUq, aMax] };
  },
  problems(v) {
    const out: string[] = [];
    const K = v.kids, A = v.adults;
    if (K.length !== 15) out.push("There are 15 children's times.");
    if (K.some((t, i) => !Number.isInteger(t) || (i > 0 && t <= K[i - 1]))) out.push("The times are whole tenths, all different, in order.");
    if (K[0] < 2 || K[0] > 9 || K[14] < 31 || K[14] > 38) out.push("The lowest time is in the 0 stem and the highest in the 3 stem, off the grid's edges.");
    const counts = rows(K).map((l) => (l ? l.split(" ").length : 0));
    if (counts.some((c) => c < 2 || c > 6)) out.push("Each stem has 2 to 6 leaves.");
    if (A.length !== 5 || A.some((t, i) => !Number.isInteger(t) || (i > 0 && t <= A[i - 1]))) out.push("The adults' five values are whole tenths, in order, all different.");
    const F = five(K);
    for (const [f, who] of [[F, "children's"], [A, "adults'"]] as const) {
      if (f.some((t) => t % 10 === 0)) out.push(`No value of the ${who} box plot is a whole number of hours.`);
      if (f[0] < 2 || f[4] > 38) out.push(`The ${who} plot stays off the grid's edges.`);
    }
    if (F[1] - F[0] < 4 || F[1] - F[0] > 12 || F[4] - F[3] < 4 || F[4] - F[3] > 12) out.push("The children's whiskers are 0.4 to 1.2 hours.");
    if (F[2] - F[1] < 4 || F[2] - F[1] > 11 || F[3] - F[2] < 4 || F[3] - F[2] > 11) out.push("The children's box halves are 0.4 to 1.1 hours.");
    if (F[3] - F[1] < 12 || F[3] - F[1] > 22) out.push("The children's IQR is 1.2 to 2.2 hours.");
    if (A[1] - A[0] < 3 || A[1] - A[0] > 12 || A[4] - A[3] < 3) out.push("The adults' whiskers are long enough to read.");
    if (A[2] - A[1] < 2 || A[3] - A[2] < 2) out.push("The adults' box halves are at least 0.2 hours.");
    const c = stats(F), a = stats(A);
    const dm = Math.abs(c.med - a.med), di = a.iqr - c.iqr, dr = a.range - c.range;
    if (dm < 2 || dm > 5) out.push("The medians differ by 0.2 to 0.5 hours.");
    if (Math.abs(di) < 3 || Math.abs(di) > 6) out.push("The IQRs differ by 0.3 to 0.6 hours.");
    if (Math.abs(dr) < 1 || Math.abs(dr) > 3 || Math.sign(dr) !== Math.sign(di)) out.push("The ranges differ by only 0.1 to 0.3 hours, the same way as the IQRs.");
    return out;
  },
  answers(v) {
    const F = five(v.kids), c = stats(F), a = stats(v.adults);
    const lowG = c.med < a.med ? 0 : 1, wideG = c.iqr > a.iqr ? 0 : 1;
    return {
      "9a": boxAnswer(F),
      "9b": comparison(lowG, Math.min(c.med, a.med), Math.max(c.med, a.med), wideG, Math.max(c.iqr, a.iqr), Math.min(c.iqr, a.iqr)).join(" "),
    };
  },
  checks(v) {
    // Second way: count down the printed rows (stem and leaf strings) to the 1st, 4th, 8th, 12th and 15th leaves; the
    // comparison by sorting the two groups on each measure.
    const printed = rows(v.kids);
    const nth = (n: number) => {
      let seen = 0;
      for (let s = 0; s < printed.length; s++) {
        const leaves = printed[s] ? printed[s].split(" ") : [];
        if (seen + leaves.length >= n) return Number(`${s}.${leaves[n - seen - 1]}`);
        seen += leaves.length;
      }
      return NaN;
    };
    const F = [1, 4, 8, 12, 15].map((n) => Math.round(nth(n) * 10));
    const groups = [
      { g: 0, med: F[2], iqr: F[3] - F[1] },
      { g: 1, med: v.adults[2], iqr: v.adults[3] - v.adults[1] },
    ];
    const byMed = [...groups].sort((x, y) => x.med - y.med), byIqr = [...groups].sort((x, y) => y.iqr - x.iqr);
    return {
      "9a": boxAnswer(F),
      "9b": comparison(byMed[0].g, byMed[0].med, byMed[1].med, byIqr[0].g, byIqr[0].iqr, byIqr[1].iqr).join(" "),
    };
  },
  key: (v) => `${v.kids.join(",")}|${v.adults.join(",")}`,
  features(v): Features {
    const F = five(v.kids), c = stats(F), a = stats(v.adults);
    const dm = Math.abs(c.med - a.med), di = a.iqr - c.iqr, dr = a.range - c.range;
    return {
      values: v.kids.length,
      stems: new Set(v.kids.map((t) => Math.floor(t / 10))).size,
      boxValues: [...F, ...v.adults].every((t) => t % 10 !== 0) ? "tenths, not whole hours" : "other",
      medianGap: dm >= 2 && dm <= 5 ? "0.2 to 0.5" : "other",
      iqrGap: Math.abs(di) >= 3 && Math.abs(di) <= 6 ? "0.3 to 0.6" : "other",
      rangeGap: Math.abs(dr) >= 1 && Math.abs(dr) <= 3 && Math.sign(dr) === Math.sign(di) ? "close, same way as IQR" : "other",
    };
  },
  slots(v) {
    const F = five(v.kids), c = stats(F), a = stats(v.adults);
    const lines = comparison(c.med < a.med ? 0 : 1, Math.min(c.med, a.med), Math.max(c.med, a.med), c.iqr > a.iqr ? 0 : 1, Math.max(c.iqr, a.iqr), Math.min(c.iqr, a.iqr));
    const [r0, r1, r2, r3] = rows(v.kids);
    return {
      r0, r1, r2, r3,
      kMin: h(F[0]), kLq: h(F[1]), kMed: h(F[2]), kUq: h(F[3]), kMax: h(F[4]), kIqr: h(c.iqr), kRange: h(c.range),
      aMin: h(v.adults[0]), aLq: h(v.adults[1]), aMed: h(v.adults[2]), aUq: h(v.adults[3]), aMax: h(v.adults[4]), aIqr: h(a.iqr), aRange: h(a.range),
      cmp1: lines[0], cmp2: lines[1], cmp3: lines[2], cmp4: lines[3],
      highG: c.med > a.med ? "children" : "adults", lowG: c.med > a.med ? "adults" : "children",
      wideG: c.iqr > a.iqr ? "children" : "adults", narrowG: c.iqr > a.iqr ? "adults" : "children",
      narrowPoss: c.iqr > a.iqr ? "adults'" : "children's",
    };
  },
};
export default maker;
