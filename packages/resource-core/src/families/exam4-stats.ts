/**
 * Exam-first statistics and probability families, batch 4 (20 Dec 2026; ./exam-helpers.ts). The exam parts each
 * family copies are named on it. Probabilities are never simplified (N15); listed answers use a comma and a wide gap
 * (N47).
 */
import { create as createChart, validate as validateChart, type Envelope as ChartEnvelope } from "../../../chart-core/src/index";
import type { Features } from "../engine/family";
import { frac } from "../engine/fraction";
import { examFamily, line, NAMES, NB, num, text, type Item, type Shown } from "./exam-helpers";
import { dec } from "./np17-review-helpers";

const join = (xs: readonly (number | string)[]) => xs.join(",   ");
const cellOf = (t: string) => ({ text: t, state: "supplied" as const });
const chartItem = (e: ChartEnvelope): Item => ({ type: "diagram", diagram: { tool: "charts", envelope: e } }) as unknown as Item;

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp7.05-at-least-one: SP7.05 Use a tree diagram to solve complex problems involving independent combined events
 * (Year 9). Exam parts: JUN 2019 2H Q10b (late on at least one day: 1 − not late twice), NOV 2020 1H Q14 (wins
 * exactly once: two paths added), MOCK SET 07 1H Q19 (at least one six).
 * Answer, two ways: 1 − P(neither) or the paths added, as exact decimals; and every outcome of the tree listed (in
 * hundredths or thousandths) and the wanted ones counted.
 */
type AtLeastValues = { level: number; p: number; q: number; ctx: number };
// [two people or things, the event, the question's event words]
const AL_CTX: readonly [string, string][] = [
  ["passes a driving test", "pass their driving test"],
  ["scores a goal in a penalty", "score their penalty"],
  ["hits the target with one arrow", "hit the target"],
];
const DAY_CTX: readonly [string, string][] = [
  ["the bus is late", "the bus is late on at least one of these {days} days"],
  ["it rains", "it rains on at least one of these {days} days"],
  ["the train is cancelled", "the train is cancelled on at least one of these {days} days"],
];
const DAYS = ["", "", "two", "three", "four"] as const;
const DAY_LISTS = ["", "", "Monday and Tuesday", "Monday, Tuesday and Wednesday", "Monday, Tuesday, Wednesday and Thursday"] as const;
const hundredths = (v: AtLeastValues) => {
  const notP = 10 - v.p, notQ = 10 - v.q;
  if (v.level === 1) return 100 - notP * notQ;
  return v.p * notQ + notP * v.q;
};
export const atLeastOne = examFamily<AtLeastValues>({
  id: "sp7.05-at-least-one",
  version: 2,
  objective: "SP7.05",
  title: "At least one, exactly one: independent events",
  levels: [
    { level: 1, name: "At least one", adds: "Two independent events: P(at least one) = 1 − P(neither happens)." },
    { level: 2, name: "Exactly one", adds: "Two independent events: add the two paths where only one happens." },
    { level: 3, name: "Over several days", adds: "The same event on two, three or four days: 1 − P(it never happens) = 1 − (1 − p)^n." },
  ],
  draw(r, level) {
    if (level === 3) return { level, p: r.int(1, 4), q: r.int(2, 4), ctx: r.int(0, DAY_CTX.length - 1) };
    return { level, p: r.int(2, 9), q: r.int(2, 9), ctx: r.int(0, AL_CTX.length - 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level < 3 && v.p === v.q) out.push("Two different probabilities.");
    if (level < 3 && (v.p === 5 || v.q === 5)) out.push("Neither is 0.5.");
    return out;
  },
  answer(v) {
    if (v.level === 3) return dec(frac(10 ** v.q - (10 - v.p) ** v.q, 10 ** v.q));
    return dec(frac(hundredths(v), 100));
  },
  check(v) {
    // Every outcome of the tree, counted in hundredths (thousandths over three days).
    if (v.level === 3) {
      // Every run of days (as bits), each day late or not.
      let total = 0;
      for (let mask = 1; mask < 2 ** v.q; mask++) { let w = 1; for (let d = 0; d < v.q; d++) w *= mask & (1 << d) ? v.p : 10 - v.p; total += w; }
      return dec(frac(total, 10 ** v.q));
    }
    let total = 0;
    for (const a of [true, false]) for (const b of [true, false]) {
      const want = v.level === 1 ? a || b : a !== b;
      if (want) total += (a ? v.p : 10 - v.p) * (b ? v.q : 10 - v.q);
    }
    return dec(frac(total, 100));
  },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const p = dec(frac(v.p, 10)), q = dec(frac(v.q, 10));
    if (v.level === 3) {
      const [ev, ask] = DAY_CTX[v.ctx];
      return { ask: `On any school day, the probability that ${ev} is ${p}. ${NAMES[(v.p + v.q + v.ctx) % NAMES.length]} goes to school on ${DAY_LISTS[v.q]} next week. The days are independent. Work out the probability that ${ask.replace("{days}", DAYS[v.q])}.`, full: [line(dec(frac((10 - v.p) ** v.q, 10 ** v.q)), "", "P(never) =")], answer: line(atLeastOne.answer(v)) };
    }
    const [does, both] = AL_CTX[v.ctx];
    const a = NAMES[(v.p + v.q + v.ctx) % NAMES.length], b = NAMES[(v.p * 3 + v.q + 5) % NAMES.length];
    const names = a === b ? [a, NAMES[(NAMES.indexOf(a) + 1) % NAMES.length]] : [a, b];
    const want = v.level === 1 ? `at least one of them will ${both}` : `exactly one of them will ${both}`;
    return {
      ask: `The probability that ${names[0]} ${does} is ${p}. The probability that ${names[1]} ${does} is ${q}. The two events are independent. Work out the probability that ${want}.`,
      full: v.level === 1 ? [line(dec(frac((10 - v.p) * (10 - v.q), 100)), "", "P(neither) =")] : [],
      answer: line(atLeastOne.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp9.04-two-way-table: SP9.04 Use a two-way table to sort information in a probability problem (Year 10). Exam parts:
 * JUN 2019 1F Q21 (gender and travel sorted into a table: the walkers), MOCK SET 02 2F Q22 / 2H Q1 (a missing entry),
 * NOV 2017 1F Q12a.
 * Answer, two ways: the missing cell worked back from the facts in order; and the whole table filled (rows, columns,
 * totals) and the cell read off.
 */
type TwoWayValues = { level: number; g: number[][]; ctx: number; ask: [number, number] };
// [rows' words, columns' words, sentence verbs]
const TW_CTX: readonly { rows: [string, string]; cols: string[]; colWords: string[]; who: string }[] = [
  { rows: ["boys", "girls"], cols: ["Walk", "Bus", "Car"], colWords: ["walk to school", "go to school by bus", "go to school by car"], who: "students" },
  { rows: ["adults", "children"], cols: ["Swim", "Gym", "Tennis"], colWords: ["choose swimming", "choose the gym", "choose tennis"], who: "people at a sports centre" },
  { rows: ["boys", "girls"], cols: ["Dinner", "Packed", "Home"], colWords: ["have a school dinner", "have a packed lunch", "go home for lunch"], who: "students" },
];
export const twoWayTable = examFamily<TwoWayValues>({
  id: "sp9.04-two-way-table",
  version: 3,
  objective: "SP9.04",
  title: "Two-way tables from information",
  columns: 1,
  levels: [
    { level: 1, name: "Two columns", adds: "Sort facts about two groups and two choices into a two-way table: find a missing number." },
    { level: 2, name: "Three columns", adds: "Sort facts about two groups and three choices: find a missing number in two steps." },
    { level: 3, name: "A probability", adds: "Complete a part-filled table (a row total, then a cell), then the probability of one person picked at random, not simplified." },
  ],
  draw(r, level) {
    const cols = level === 1 ? 2 : 3;
    const g = [0, 1].map(() => Array.from({ length: cols }, () => r.int(3, 24)));
    return { level, g, ctx: r.int(0, TW_CTX.length - 1), ask: [1, r.int(0, cols - 1)] };
  },
  problems(v) {
    const out: string[] = [];
    const total = v.g.flat().reduce((a, b) => a + b, 0);
    if (total < 30 || total > 100) out.push("30 to 100 people.");
    if (new Set(v.g.flat()).size < v.g.flat().length - 1) out.push("Mostly different numbers.");
    if (v.level === 2 && v.ask[1] !== 1) out.push("Level 2 asks the middle column (two steps).");
    if (v.level === 1 && v.ask[1] !== 0) out.push("Level 1 asks the first column.");
    return out;
  },
  answer(v) {
    if (v.level === 3) { const total = v.g.flat().reduce((a, b) => a + b, 0); return `{${v.g[v.ask[0]][v.ask[1]]}/${total}}`; }
    return String(v.g[v.ask[0]][v.ask[1]]);
  },
  check(v) {
    // The whole table from the facts as printed, then the cell.
    const f = facts(v);
    if (v.level === 3) {
      // Down the asked column instead of along the row: its total from the other column totals, less the top cell.
      const colTotals = v.g[0].map((x, i) => x + v.g[1][i]), grand = colTotals.reduce((a, b) => a + b, 0);
      const askTotal = grand - colTotals.filter((_, i) => i !== v.ask[1]).reduce((a, b) => a + b, 0);
      return `{${askTotal - v.g[0][v.ask[1]]}/${grand}}`;
    }
    if (v.level === 1) {
      const boysB = f.rowTotal0 - f.cell00, girls = f.total - f.rowTotal0, girlsB = f.colTotal1 - boysB;
      return String(girls - girlsB);
    }
    const girlsWalk = f.colTotal0 - f.cell00, boysTotal = f.total - f.rowTotal1;
    void boysTotal;
    return String(f.rowTotal1 - girlsWalk - f.cell12);
  },
  key: (v) => `${v.level}|${v.g.map((r) => r.join(",")).join("/")}|${v.ctx}|${v.ask}`,
  features: (v): Features => ({ ctx: String(v.ctx) }),
  show(v): Shown {
    const c = TW_CTX[v.ctx], f = facts(v);
    if (v.level === 3) {
      // Part filled (two steps before the probability): the second row's total, then its missing cell.
      const k = v.ask[1], colTotals = v.g[0].map((x, i) => x + v.g[1][i]), grand = colTotals.reduce((a, b) => a + b, 0);
      const row0 = [cellOf(cap(c.rows[0])), ...v.g[0].map((x) => cellOf(String(x))), cellOf(String(v.g[0].reduce((a, b) => a + b, 0)))];
      const row1 = [cellOf(cap(c.rows[1])), ...v.g[1].map((x, i) => cellOf(i === k ? "" : String(x))), cellOf("")];
      const totals = [cellOf("Total"), ...colTotals.map((x, i) => cellOf(i === k ? "" : String(x))), cellOf(String(grand))];
      const table = { type: "table", rows: [[cellOf(""), ...c.cols.map(cellOf), cellOf("Total")], row0, row1, totals] } as unknown as Item;
      return { before: [text(`The two-way table shows some information about ${grand} ${c.who}.`), table], ask: `One of these ${c.who.split(" ")[0]} is picked at random. Work out the probability that this person is one of the ${c.rows[1]} who ${c.colWords[k]}.`, answer: line(twoWayTable.answer(v)) };
    }
    if (v.level === 1) {
      const facts1 = [`There are ${f.total} ${c.who}.`, `${f.rowTotal0} of them are ${c.rows[0]}.`, `${f.cell00} of the ${c.rows[0]} ${c.colWords[0]}.`, `${f.colTotal1} of the ${c.who.split(" ")[0]} ${c.colWords[1]}.`, `The ${c.who} all ${c.colWords[0]} or ${c.colWords[1]}.`];
      return { before: [text(facts1.join(" "))], ask: `Work out how many of the ${c.rows[1]} ${c.colWords[0]}.`, answer: line(twoWayTable.answer(v)) };
    }
    const facts2 = [`There are ${f.total} ${c.who}.`, `${f.rowTotal1} of them are ${c.rows[1]}.`, `${f.cell00} of the ${c.rows[0]} ${c.colWords[0]}.`, `${f.cell01} of the ${c.rows[0]} ${c.colWords[1]}.`, `${f.cell12} of the ${c.rows[1]} ${c.colWords[2]}.`, `${f.colTotal0} of the ${c.who.split(" ")[0]} ${c.colWords[0]}.`];
    return { before: [text(facts2.join(" "))], ask: `Work out how many of the ${c.rows[1]} ${c.colWords[1]}.`, full: [line(String(v.g[1][0]), "", `${cap(c.rows[1])} who ${c.colWords[0]}:`)], answer: line(twoWayTable.answer(v)) };
  },
});
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
function facts(v: TwoWayValues) {
  const g = v.g, total = g.flat().reduce((a, b) => a + b, 0);
  return {
    total,
    rowTotal0: g[0].reduce((a, b) => a + b, 0),
    rowTotal1: g[1].reduce((a, b) => a + b, 0),
    colTotal0: g[0][0] + g[1][0],
    colTotal1: g[0][1] + g[1][1],
    cell00: g[0][0],
    cell01: g[0][1],
    cell12: g[1][2] ?? 0,
  };
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp10.01-capture-recapture: SP10.01 Use capture-recapture to estimate a population (Year 11). Exam parts: NOV 2020
 * 1H Q16a (90 marked, 20 of 120 marked), MOCK SET 03 3H Q16 (rounded to a whole number), MOCK SET 01 2H Q13.
 * Answer, two ways: N = M × n ÷ m; and a ratio table scaled from m marked out of n up to M marked.
 */
type CaptureValues = { level: number; M: number; n: number; m: number; ctx: number };
const CAP_CTX: readonly [string, string, string][] = [
  ["fish in a lake", "fish", "lake"],
  ["rabbits in a field", "rabbits", "field"],
  ["frogs in a pond", "frogs", "pond"],
  ["ladybirds in a garden", "ladybirds", "garden"],
];
export const captureRecapture = examFamily<CaptureValues>({
  id: "sp10.01-capture-recapture",
  version: 1,
  objective: "SP10.01",
  title: "Capture-recapture",
  levels: [
    { level: 1, name: "An exact estimate", adds: "M marked, then m of a sample of n are marked: the population is about M × n ÷ m." },
    { level: 2, name: "Round the estimate", adds: "The same, when the estimate is not a whole number: give it to the nearest whole number." },
    { level: 3, name: "Work backwards", adds: "From an estimate of the population, the number marked you would expect in a sample." },
  ],
  draw(r, level) {
    return { level, M: 10 * r.int(2, 12), n: 5 * r.int(4, 24), m: r.int(3, 30), ctx: r.int(0, CAP_CTX.length - 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    const N = (v.M * v.n) / v.m;
    if (v.m >= Math.min(v.M, v.n) / 2) out.push("Fewer than half the sample are marked.");
    if (level === 1 || level === 3) { if (!Number.isInteger(N)) out.push("A whole-number population."); }
    if (level === 2) { if (Number.isInteger(N)) out.push("Level 2 needs rounding."); if (Math.abs((N % 1) - 0.5) < 0.1) out.push("Not close to a half."); }
    if (N > 2000) out.push("A believable population (up to 2000).");
    return out;
  },
  answer(v) {
    if (v.level === 3) return String(v.m);
    return num(Math.round((v.M * v.n) / v.m));
  },
  check(v) {
    // Ratio table: m marked in n caught, scaled until the marked column reaches M.
    if (v.level === 3) { const N = (v.M * v.n) / v.m; let k = 0; while ((k + 1) * N <= v.M * v.n) k++; return String(k); }
    const scale = v.M / v.m;
    const est = v.n * scale;
    const whole = Math.floor(est), rest = est - whole;
    return num(rest >= 0.5 ? whole + 1 : whole);
  },
  key: (v) => `${v.level}|${v.M}|${v.n}|${v.m}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const [, things, place] = CAP_CTX[v.ctx];
    if (v.level === 3) {
      const N = (v.M * v.n) / v.m;
      return { ask: `Ellie estimates that there are ${num(N)} ${things} in a ${place}. She catches ${v.M} ${things}, marks them and lets them go. Later she catches ${v.n} ${things}. How many of these would she expect to be marked?`, answer: line(captureRecapture.answer(v)) };
    }
    const round = v.level === 2 ? " Give your answer to the nearest whole number." : "";
    return { ask: `Ellie wants to estimate the number of ${things} in a ${place}. On Monday she catches ${v.M} ${things}. She marks each one and lets them go. On Tuesday she catches ${v.n} ${things}. ${v.m} of these are marked. Work out an estimate for the number of ${things} in the ${place}.${round}`, answer: line(captureRecapture.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp10.06-compare-box-plots: SP10.06 Use box plots to compare distributions (Year 11). Exam parts: MOCK SET 04 2H Q11b
 * (medians and interquartile ranges), MOCK SET 05 1H Q10b, MOCK SET 06 3H Q12b. Two box plots on one scale, drawn by
 * the Charts tool.
 * Answer, two ways: the five values each plot was made from; and the plots' own rows read back from the chart.
 */
type CompareValues = { level: number; a: number[]; b: number[]; step: number; ctx: number };
// [axis title, two groups, what is measured, "higher" in words, "more consistent" in words, unit, lowest, highest]
const CMP_CTX: readonly [string, [string, string], string, string, string, string, number, number][] = [
  ["Time (minutes)", ["Boys", "Girls"], "times taken to run a race", "took longer", "times", "minutes", 10, 60],
  ["Mark", ["Class A", "Class B"], "marks in a test", "did better", "marks", "marks", 10, 100],
  ["Height (cm)", ["Sun", "Shade"], "heights of some plants grown in sun and in shade", "were taller", "heights", "cm", 10, 80],
];
function compareEnvelope(v: CompareValues): ChartEnvelope {
  const e = createChart();
  e.document.kind = "boxplot";
  const show = "show" as const;
  const row = (label: string, five: number[]) => { const [min, lq, median, uq, max] = five.map((x) => ({ value: String(x), show })); return { label, min, lq, median, uq, max }; };
  const [, [g1, g2]] = CMP_CTX[v.ctx];
  const lo = Math.floor(Math.min(v.a[0], v.b[0]) / (v.step * 2)) * v.step * 2, hi = Math.ceil(Math.max(v.a[4], v.b[4]) / (v.step * 2)) * v.step * 2;
  e.document.boxplot = { rows: [row(g1, v.a), row(g2, v.b)], axis: { min: String(lo), max: String(hi), step: String(v.step * 2), stepMm: 16, title: CMP_CTX[v.ctx][0] }, bandMm: 20, line: "none" };
  return validateChart(e);
}
const medianOf = (five: number[]) => five[2], iqrOf = (five: number[]) => five[3] - five[1];
/** A group inside a sentence: "boys", "Class A" (a name keeps its capitals), "the plants in sun". */
const groupWords = (ctx: number, g: string) => (ctx === 2 ? `the plants in ${g.toLowerCase()}` : g.startsWith("Class") ? g : g.toLowerCase());
/** The two sentences, from the group that is higher and the group that is more consistent, with their values. */
function phrases(ctx: number, hi: [string, number, number], con: [string, number, number]): [string, string] {
  const [, , , higher, things, unit] = CMP_CTX[ctx];
  const u = unit === "marks" ? " marks" : `${NB}${unit}`;
  return [`On average ${groupWords(ctx, hi[0])} ${higher}: median ${hi[1]}${u} against ${hi[2]}${u}`, `The ${things} for ${groupWords(ctx, con[0])} were more consistent: IQR ${con[1]}${u} against ${con[2]}${u}`];
}
function comparisons(v: CompareValues, med: [number, number], iqr: [number, number]): [string, string] {
  const [, [g1, g2]] = CMP_CTX[v.ctx];
  const hiGroup = med[0] > med[1] ? g1 : g2, [mh, ml] = med[0] > med[1] ? med : [med[1], med[0]];
  const conGroup = iqr[0] < iqr[1] ? g1 : g2, [ql, qh] = iqr[0] < iqr[1] ? iqr : [iqr[1], iqr[0]];
  return phrases(v.ctx, [hiGroup, mh, ml], [conGroup, ql, qh]);
}
export const compareBoxPlots = examFamily<CompareValues>({
  id: "sp10.06-compare-box-plots",
  version: 2,
  objective: "SP10.06",
  title: "Comparing distributions with box plots",
  columns: 1,
  levels: [
    { level: 1, name: "Compare the medians", adds: "Two box plots: which group is higher on average? Quote both medians, in context." },
    { level: 2, name: "Compare the spread", adds: "Two box plots: which group is more consistent? Quote both interquartile ranges." },
    { level: 3, name: "Two comparisons", adds: "Compare the distributions: one comparison of the medians and one of the interquartile ranges, in context." },
  ],
  draw(r, level) {
    const ctx = r.int(0, CMP_CTX.length - 1), [, , , , , , lo, hi] = CMP_CTX[ctx];
    const step = r.pick([1, 2, 5]);
    const five = () => { const base = r.int(Math.ceil(lo / step), Math.floor((lo + (hi - lo) / 2) / step)) * step; const gaps = Array.from({ length: 4 }, () => r.int(1, 5) * step); return gaps.reduce((acc, g) => [...acc, acc[acc.length - 1] + g], [base]); };
    return { level, a: five(), b: five(), step, ctx };
  },
  problems(v) {
    const out: string[] = [];
    const [, , , , , , lo, hi] = CMP_CTX[v.ctx];
    if (Math.abs(medianOf(v.a) - medianOf(v.b)) < 2 * v.step) out.push("The medians clearly differ.");
    if (Math.abs(iqrOf(v.a) - iqrOf(v.b)) < 2 * v.step) out.push("The interquartile ranges clearly differ.");
    if ([...v.a, ...v.b].some((x) => x < lo || x > hi)) out.push("Believable values for the context.");
    const min = Math.min(v.a[0], v.b[0]), max = Math.max(v.a[4], v.b[4]);
    const axisLo = Math.floor(min / (v.step * 2)) * v.step * 2, axisHi = Math.ceil(max / (v.step * 2)) * v.step * 2;
    if (((axisHi - axisLo) / (v.step * 2)) * 16 > 128) out.push("The axis fits the card (with the group labels).");
    if (max - min < v.step * 8) out.push("Wide enough to read.");
    return out;
  },
  answer(v) {
    const [m, s] = comparisons(v, [medianOf(v.a), medianOf(v.b)], [iqrOf(v.a), iqrOf(v.b)]);
    return v.level === 1 ? m : v.level === 2 ? s : `${m}. ${s}`;
  },
  check(v) {
    // The chart's own rows read back, sorted by median (highest first) and by IQR (smallest first).
    const read = compareEnvelope(v).document.boxplot!.rows.map((row) => ({ label: row.label, med: Number(row.median.value), iqr: Number(row.uq.value) - Number(row.lq.value) }));
    const byMed = [...read].sort((x, y) => y.med - x.med), byIqr = [...read].sort((x, y) => x.iqr - y.iqr);
    const [m, s] = phrases(v.ctx, [byMed[0].label, byMed[0].med, byMed[1].med], [byIqr[0].label, byIqr[0].iqr, byIqr[1].iqr]);
    return v.level === 1 ? m : v.level === 2 ? s : `${m}. ${s}`;
  },
  key: (v) => `${v.level}|${v.a.join(",")}|${v.b.join(",")}|${v.step}|${v.ctx}`,
  features: (v): Features => ({ ctx: String(v.ctx) }),
  show(v): Shown {
    const [, [g1, g2], what] = CMP_CTX[v.ctx];
    const ask = v.level === 1 ? `Compare the medians of the two distributions, in context.` : v.level === 2 ? `Compare the interquartile ranges of the two distributions, in context.` : `Compare the distributions of the ${what}. Write two comparisons.`;
    const intro = v.ctx === 2 ? `The box plots show information about the ${what}.` : `The box plots show information about the ${what} for ${groupWords(v.ctx, g1)} and ${groupWords(v.ctx, g2)}.`;
    if (v.level === 3) {
      const [m, sp] = comparisons(v, [medianOf(v.a), medianOf(v.b)], [iqrOf(v.a), iqrOf(v.b)]);
      return { before: [text(intro), chartItem(compareEnvelope(v))], ask, more: [line(m, "", "1")], answer: line(sp, "", "2") };
    }
    return { before: [text(intro), chartItem(compareEnvelope(v))], ask, answer: line(compareBoxPlots.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp5.03-venn-regions: SP5.03 Represent sets with set notation and Venn diagrams (Year 9). Exam parts: JUN 2017 3F
 * Q15a / 3H Q1a and JUN 2019 3F Q24a / 3H Q1a (the elements of ξ, A and B placed in a two-circle Venn diagram). The
 * card asks which numbers go in one region at a time.
 * Answer, two ways: each number of ξ tested against the two rules; and the sets listed by counting (multiples by
 * steps, squares by squaring) and compared.
 */
/** reg: the region asked (see REGIONS); levels 1 and 2 fix it, level 3 picks one in set notation. */
type VennValues = { level: number; n: number; a: number; b: number; reg: number };
// Rules: [name in the set's braces, test, list-maker]
const RULES: readonly [string, (x: number) => boolean, (n: number) => number[]][] = [
  ["even numbers", (x) => x % 2 === 0, (n) => steps(2, n)],
  ["odd numbers", (x) => x % 2 === 1, (n) => steps(2, n + 1).map((x) => x - 1)],
  ["multiples of 3", (x) => x % 3 === 0, (n) => steps(3, n)],
  ["multiples of 4", (x) => x % 4 === 0, (n) => steps(4, n)],
  ["multiples of 5", (x) => x % 5 === 0, (n) => steps(5, n)],
  ["square numbers", (x) => Number.isInteger(Math.sqrt(x)), (n) => Array.from({ length: 5 }, (_, i) => (i + 1) ** 2).filter((x) => x <= n)],
  ["factors of 24", (x) => 24 % x === 0, (n) => [1, 2, 3, 4, 6, 8, 12, 24].filter((x) => x <= n)],
  ["prime numbers", (x) => x > 1 && Array.from({ length: x - 2 }, (_, i) => i + 2).every((d) => x % d !== 0), (n) => [2, 3, 5, 7, 11, 13, 17, 19].filter((x) => x <= n)],
];
function steps(k: number, n: number) { const out: number[] = []; for (let x = k; x <= n; x += k) out.push(x); return out; }
// Regions: [in words, in set notation, membership test on (in A, in B)]
const REGIONS: readonly [string, string, (a: boolean, b: boolean) => boolean][] = [
  ["in *A* but not in *B*", "*A* ∩ *B*′", (a, b) => a && !b],
  ["in neither *A* nor *B*", "(*A* ∪ *B*)′", (a, b) => !a && !b],
  ["in both *A* and *B*", "*A* ∩ *B*", (a, b) => a && b],
  ["in *A* or *B* or both", "*A* ∪ *B*", (a, b) => a || b],
  ["in *B* but not in *A*", "*A*′ ∩ *B*", (a, b) => !a && b],
];
const regionOf = (v: VennValues, reg = v.reg) => Array.from({ length: v.n }, (_, i) => i + 1).filter((x) => REGIONS[reg][2](RULES[v.a][1](x), RULES[v.b][1](x)));
export const vennRegions = examFamily<VennValues>({
  id: "sp5.03-venn-regions",
  version: 2,
  objective: "SP5.03",
  title: "Sets in a Venn diagram",
  columns: 1,
  levels: [
    { level: 1, name: "A but not B", adds: "ξ is the numbers 1 to n, A and B are described: which numbers go in A only?" },
    { level: 2, name: "Neither", adds: "Which numbers of ξ go outside both circles?" },
    { level: 3, name: "Set notation", adds: "List the members of a set written in set notation: A ∩ B, A ∪ B, A ∩ B′, A′ ∩ B or (A ∪ B)′." },
  ],
  draw(r, level) {
    const [a, b] = r.shuffle(RULES.map((_, i) => i)).slice(0, 2);
    return { level, n: r.int(10, 20), a, b, reg: level === 3 ? r.int(0, REGIONS.length - 1) : level - 1 };
  },
  problems(v) {
    const out: string[] = [];
    const k = regionOf(v).length;
    if (k < 2 || k > 7) out.push("Two to seven numbers in the region.");
    if ((v.a === 0 && v.b === 1) || (v.a === 1 && v.b === 0)) out.push("Two rules that can overlap.");
    if (regionOf(v, 2).length === 0) out.push("A and B overlap (some numbers are in both).");
    if (v.level < 3 && v.reg !== v.level - 1) out.push("Levels 1 and 2 ask their own region.");
    return out;
  },
  answer: (v) => join(regionOf(v)),
  check(v) {
    const A = RULES[v.a][2](v.n), B = RULES[v.b][2](v.n);
    const all = Array.from({ length: v.n }, (_, i) => i + 1);
    const inA = (x: number) => A.includes(x), inB = (x: number) => B.includes(x);
    const out = [all.filter((x) => inA(x) && !inB(x)), all.filter((x) => !inA(x) && !inB(x)), A.filter(inB), [...new Set([...A, ...B])], B.filter((x) => !inA(x))][v.reg];
    return join(out.sort((x, y) => x - y));
  },
  key: (v) => `${v.level}|${v.n}|${v.a}|${v.b}|${v.reg}`,
  features: (v): Features => ({ region: String(v.reg) }),
  show(v): Shown {
    return {
      ask: v.level === 3
        ? `ξ = {whole numbers from 1 to ${v.n}}, *A* = {${RULES[v.a][0]}}, *B* = {${RULES[v.b][0]}}. List the members of the set ${REGIONS[v.reg][1]}.`
        : `ξ = {whole numbers from 1 to ${v.n}}, *A* = {${RULES[v.a][0]}}, *B* = {${RULES[v.b][0]}}. In a Venn diagram, which numbers of ξ go ${REGIONS[v.reg][0]}?`,
      answer: line(vennRegions.answer(v)),
    };
  },
});

export const EXAM4_STATS = [atLeastOne, twoWayTable, captureRecapture, compareBoxPlots, vennRegions] as const;
