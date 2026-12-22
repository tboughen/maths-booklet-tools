/**
 * June 2024 3H Q11: a table gives the lowest value, lower quartile, median, interquartile range and range of some car
 * speeds on one day. (a) Draw the box plot on a printed grid (10 to 70 mph, 1 mph per 2 mm): the upper quartile and
 * the highest value must first be worked out (LQ + IQR, lowest + range). (b) A second day's box plot is printed:
 * compare the two distributions (one comparison of the medians, one of the spread, in context).
 * Difficulty kept: the axis is the exam's; the three given positions are multiples of 5 (on bold lines) and the two
 * worked-out ones are not; the second plot's five values are whole numbers that are not multiples of 5 (read off the
 * fine grid); the medians differ by only 2 to 4 mph, the IQRs by 2 to 5 and the ranges by 4 to 10, with the IQR and
 * the range pointing the same way (so either spread measure gives the same comparison, as in the exam). The box and
 * whiskers keep the exam's shape: both IQRs 10 to 22, whiskers and box halves wide enough to read (halves at most 3:1),
 * nothing on the grid's edges.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";

/** f: the first day's table [lowest, LQ, median, IQR, range]; s: the second day's plot [min, LQ, median, UQ, max]. */
type V = { name: number; days: [string, string]; f: number[]; s: number[] };

const NB = "\u00a0";
/** [name, subject pronoun, possessive] */
const NAMES: readonly [string, string, string][] = [
  ["Mina", "She", "her"], ["Asha", "She", "her"], ["Lucy", "She", "her"], ["Priya", "She", "her"], ["Nadia", "She", "her"],
  ["Omar", "He", "his"], ["Tom", "He", "his"], ["Jamal", "He", "his"], ["Ben", "He", "his"], ["Ravi", "He", "his"],
];
const DAY_PAIRS: readonly [string, string][] = [
  ["Friday", "Sunday"], ["Monday", "Saturday"], ["Tuesday", "Sunday"], ["Wednesday", "Saturday"], ["Thursday", "Sunday"],
  ["Saturday", "Monday"], ["Sunday", "Wednesday"], ["Friday", "Saturday"],
];
const AXIS = [10, 70];
const m5 = (x: number) => x % 5 === 0;

/** The first day's five values from its table: UQ = LQ + IQR, highest = lowest + range. */
const fiveF = (v: V) => [v.f[0], v.f[1], v.f[2], v.f[1] + v.f[3], v.f[0] + v.f[4]];
/** The model comparison on four answer lines: the medians (two lines), then the spread (two lines). */
function comparison(low: string, lowMed: number, high: string, highMed: number, narrow: string, q1: number, q2: number, r1: number, r2: number): string[] {
  return [
    `${low}'s median speed (${lowMed}${NB}mph) was lower than ${high}'s (${highMed}${NB}mph),`,
    `so the speeds were generally lower on ${low}.`,
    `${narrow}'s speeds were less spread out: IQR ${q1}${NB}mph against ${q2}${NB}mph`,
    `(range ${r1}${NB}mph against ${r2}${NB}mph).`,
  ];
}
const stats = (five: number[]) => ({ med: five[2], iqr: five[3] - five[1], range: five[4] - five[0] });

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q11",
  version: 1,
  title: "Draw a box plot from a table and compare two days",
  draw(r) {
    const min = r.pick([15, 20, 25, 30]);
    const lq = min + r.pick([5, 10, 15]);
    const med = lq + r.pick([5, 10]);
    const uq = med + r.pick([4, 6, 7, 8, 9]);
    const max = uq + r.int(8, 18);
    const f = [min, lq, med, uq - lq, max - min];
    // The second day: median 2 to 4 away, IQR 2 to 5 away, range 4 to 10 away the same way as the IQR.
    const sMed = med + r.pick([-1, 1]) * r.int(2, 4);
    const way = r.pick([-1, 1]);
    const sIqr = uq - lq + way * r.int(2, 5);
    const sRange = max - min + way * r.int(4, 10);
    if (sIqr < 10) return null;
    const sLq = sMed - r.int(4, sIqr - 4);
    const sMin = sLq - r.int(5, 14);
    const s = [sMin, sLq, sMed, sLq + sIqr, sMin + sRange];
    return { name: r.int(0, NAMES.length - 1), days: r.pick(DAY_PAIRS), f, s };
  },
  problems(v) {
    const out: string[] = [];
    const F = fiveF(v), S = v.s;
    if (!NAMES[v.name]) out.push("The name is not one of the list.");
    if (!DAY_PAIRS.some(([a, b]) => a === v.days[0] && b === v.days[1])) out.push("The days are not one of the pairs.");
    if ([...F, ...S].some((x) => !Number.isInteger(x))) out.push("Every speed is a whole number.");
    for (const [five, day] of [[F, "first"], [S, "second"]] as const) {
      if (five.some((x, i) => i > 0 && x <= five[i - 1])) out.push(`The ${day} day's five values are in order, all different.`);
      if (five[0] < 12 || five[4] > 68) out.push(`The ${day} day's plot stays off the grid's edges (${AXIS[0]} and ${AXIS[1]}).`);
      if (five[1] - five[0] < 5 || five[4] - five[3] < 6) out.push(`The ${day} day's whiskers are long enough to read.`);
      const h1 = five[2] - five[1], h2 = five[3] - five[2];
      if (h1 < 4 || h2 < 4 || Math.max(h1, h2) > 3 * Math.min(h1, h2)) out.push(`The ${day} day's box halves are wide enough to read and not lopsided.`);
      if (five[3] - five[1] < 10 || five[3] - five[1] > 22) out.push(`The ${day} day's interquartile range is 10 to 22 mph.`);
    }
    if (!(m5(F[0]) && m5(F[1]) && m5(F[2]))) out.push("The table's lowest value, lower quartile and median are multiples of 5.");
    if (m5(F[3]) || m5(F[4])) out.push("The upper quartile and highest value (worked out) are not multiples of 5.");
    if (F[2] - F[1] > 10 || F[1] - F[0] > 15 || F[3] - F[2] > 9 || F[4] - F[3] > 18) out.push("The first day's plot keeps the exam's shape.");
    if (S.some(m5)) out.push("No value on the second day's plot is a multiple of 5.");
    if (S[1] - S[0] > 14 || S[4] - S[3] > 22) out.push("The second day's whiskers keep the exam's shape.");
    const a = stats(F), b = stats(S);
    const dm = Math.abs(a.med - b.med), di = b.iqr - a.iqr, dr = b.range - a.range;
    if (dm < 2 || dm > 4) out.push("The medians differ by 2 to 4 mph.");
    if (Math.abs(di) < 2 || Math.abs(di) > 5) out.push("The interquartile ranges differ by 2 to 5 mph.");
    if (Math.abs(dr) < 4 || Math.abs(dr) > 10) out.push("The ranges differ by 4 to 10 mph.");
    if (Math.sign(di) !== Math.sign(dr)) out.push("The IQR and the range point the same way.");
    return out;
  },
  answers(v) {
    const [mn, lq, md, uq, mx] = fiveF(v);
    const a = stats(fiveF(v)), b = stats(v.s), [d1, d2] = v.days;
    const lowDay = a.med < b.med ? d1 : d2, highDay = a.med < b.med ? d2 : d1;
    const narrowDay = a.iqr < b.iqr ? d1 : d2;
    const [qa, qb] = a.iqr < b.iqr ? [a.iqr, b.iqr] : [b.iqr, a.iqr];
    const [ra, rb] = a.iqr < b.iqr ? [a.range, b.range] : [b.range, a.range];
    return {
      "11a": `Box plot: lowest ${mn}, lower quartile ${lq}, median ${md}, upper quartile ${uq}, highest ${mx}`,
      "11b": comparison(lowDay, Math.min(a.med, b.med), highDay, Math.max(a.med, b.med), narrowDay, qa, qb, ra, rb).join(" "),
    };
  },
  checks(v) {
    // Second way: the upper quartile and highest value found by searching the axis for the speed that gives the
    // table's IQR and range; the comparison by sorting the two days on each measure.
    const onAxis = Array.from({ length: AXIS[1] - AXIS[0] + 1 }, (_, i) => AXIS[0] + i);
    const [mn, lq, md, iqr, range] = v.f;
    const uq = onAxis.find((x) => x - lq === iqr), mx = onAxis.find((x) => x - mn === range);
    const days = [
      { day: v.days[0], med: md, iqr, range },
      { day: v.days[1], med: v.s[2], iqr: v.s[3] - v.s[1], range: v.s[4] - v.s[0] },
    ];
    const byMed = [...days].sort((x, y) => x.med - y.med), byIqr = [...days].sort((x, y) => x.iqr - y.iqr);
    return {
      "11a": `Box plot: lowest ${mn}, lower quartile ${lq}, median ${md}, upper quartile ${uq}, highest ${mx}`,
      "11b": comparison(byMed[0].day, byMed[0].med, byMed[1].day, byMed[1].med, byIqr[0].day, byIqr[0].iqr, byIqr[1].iqr, byIqr[0].range, byIqr[1].range).join(" "),
    };
  },
  key: (v) => `${v.f.join(",")}|${v.s.join(",")}`,
  features(v): Features {
    const F = fiveF(v), a = stats(F), b = stats(v.s);
    return {
      given: m5(F[0]) && m5(F[1]) && m5(F[2]) ? "multiples of 5" : "other",
      workedOut: !m5(F[3]) && !m5(F[4]) ? "not multiples of 5" : "other",
      secondPlot: v.s.every((x) => Number.isInteger(x) && !m5(x)) ? "whole, not multiples of 5" : "other",
      medianGap: Math.abs(a.med - b.med) >= 2 && Math.abs(a.med - b.med) <= 4 ? "2 to 4" : "other",
      spread: Math.sign(b.iqr - a.iqr) === Math.sign(b.range - a.range) && b.iqr !== a.iqr ? "IQR and range agree" : "other",
    };
  },
  slots(v) {
    const F = fiveF(v), a = stats(F), b = stats(v.s), [d1, d2] = v.days, [name, She, her] = NAMES[v.name];
    const lines = comparison(a.med < b.med ? d1 : d2, Math.min(a.med, b.med), a.med < b.med ? d2 : d1, Math.max(a.med, b.med), a.iqr < b.iqr ? d1 : d2,
      Math.min(a.iqr, b.iqr), Math.max(a.iqr, b.iqr), a.iqr < b.iqr ? a.range : b.range, a.iqr < b.iqr ? b.range : a.range);
    return {
      name, She, her, d1, d2,
      fMin: F[0], fLq: F[1], fMed: F[2], fIqr: v.f[3], fRange: v.f[4], fUq: F[3], fMax: F[4],
      s0: v.s[0], s1: v.s[1], s2: v.s[2], s3: v.s[3], s4: v.s[4],
      sIqr: b.iqr, sRange: b.range,
      cmp1: lines[0], cmp2: lines[1], cmp3: lines[2], cmp4: lines[3],
      highDay: a.med > b.med ? d1 : d2, lowDay: a.med > b.med ? d2 : d1,
      wideDay: a.iqr > b.iqr ? d1 : d2, narrowDay: a.iqr > b.iqr ? d2 : d1,
    };
  },
};
export default maker;
