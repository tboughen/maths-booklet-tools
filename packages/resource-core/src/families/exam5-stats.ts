/**
 * Exam-first statistics and probability families, batch 5 (20 Dec 2026; ./exam-helpers.ts): the probability scale,
 * bar charts, comparative bar charts, frequency polygons, the class containing the median, and probability from a
 * Venn diagram. Charts come from the Charts tool, number lines from the number line tool and Venn diagrams from the
 * Venn tool. Probabilities are never simplified (N15); listed answers use a comma and a wide gap (N47).
 */
import { create as createChart, validate as validateChart, type Envelope as ChartEnvelope } from "../../../chart-core/src/index";
import { GROUPED_DEFAULTS } from "../../../chart-core/src/shared";
import type { Features } from "../engine/family";
import { examFamily, line, sum, text, type Item, type Shown } from "./exam-helpers";
import { diagram } from "./gm8-helpers";

const chartItem = (e: ChartEnvelope): Item => ({ type: "diagram", diagram: { tool: "charts", envelope: e } }) as unknown as Item;
const cellOf = (t: string) => ({ text: t, state: "supplied" as const });
const tableItem = (columns: string[], rows: string[][]): Item => ({ type: "table", columns, rows: rows.map((r) => r.map(cellOf)) }) as unknown as Item;
const LETTERS = ["A", "B", "C", "D", "E"] as const;

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp3.02-probability-scale: SP3.02 Understand the use of the 0–1 scale to measure probability (Year 8). Exam parts:
 * JUN 2018 1F Q7a/b (which event is certain / unlikely on a 0 to 1 scale), JUN 2017 1F Q6 (a fair spinner's
 * probability marked on the scale), MOCK SET 03 2F Q3 (about one half read from the scale).
 * Answer, two ways: the arrows' values compared with the word's interval (or the spinner's fraction); and each arrow's
 * value written in tenths and compared as whole numbers.
 */
type ScaleValues = { level: number; marks: number[]; word: number; k: number; n: number; ctx: number };
// The words in order along the scale; each arrow of level 1 sits in one word's part of the scale.
const WORDS = ["impossible", "unlikely", "evens", "likely", "certain"] as const;
const SPIN_CTX = ["red", "blue", "green", "yellow"] as const;
function scaleLine(marks: readonly number[]): Item {
  return diagram("number-line", {
    axis: { minimum: "0", maximum: "1", step: "0.5", labelEvery: 1, variable: "", numberFormat: "fraction", ends: "plain" },
    widthCm: 8.5,
    markers: marks.map((m, i) => ({ id: `m${i}`, value: String(m), label: LETTERS[i] })),
  });
}
/** The word for a probability, from its value. */
const wordOf = (p: number) => (p === 0 ? 0 : p === 1 ? 4 : p === 0.5 ? 2 : p < 0.5 ? 1 : 3);
const tenths = (p: number) => Math.round(p * 1000) / 1000;
export const probabilityScale = examFamily<ScaleValues>({
  id: "sp3.02-probability-scale",
  version: 1,
  objective: "SP3.02",
  title: "The probability scale",
  levels: [
    { level: 1, name: "Words on the scale", adds: "Five arrows on a 0 to 1 scale: which shows an event that is impossible, unlikely, evens, likely or certain?" },
    { level: 2, name: "A spinner", adds: "Work out a fair spinner's probability, then pick the arrow on the scale that shows it." },
    { level: 3, name: "Which word?", adds: "A probability given as a fraction, decimal or percentage: say which word describes it." },
  ],
  draw(r, level) {
    const ctx = r.int(0, SPIN_CTX.length - 1);
    if (level === 1) {
      const vals = [0, r.pick([0.1, 0.2, 0.3]), 0.5, r.pick([0.7, 0.8, 0.9]), 1];
      return { level, marks: r.shuffle(vals), word: r.int(0, 4), k: 0, n: 0, ctx };
    }
    if (level === 2) {
      const n = r.pick([4, 5, 8, 10]), k = r.int(1, n - 1);
      const others = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => t / 10).filter((t) => Math.abs(t - k / n) > 0.12)).slice(0, 3);
      return { level, marks: r.shuffle([k / n, ...others]), word: 0, k, n, ctx };
    }
    // The word first (so the five answers come up evenly), then a probability it describes, as a fraction, decimal or percentage.
    // Impossible and certain (0 and 1) only now and then: about one card in ten each.
    const word = r.pick([0, 1, 1, 1, 2, 2, 3, 3, 3, 4]), n = r.pick([4, 5, 8, 10, 20, 100]);
    const k = word === 0 ? 0 : word === 4 ? n : word === 2 ? n / 2 : word === 1 ? r.int(1, Math.ceil(n / 2) - 1) : r.int(Math.floor(n / 2) + 1, n - 1);
    return { level, marks: [], word, k, n, ctx };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 2) {
      const sorted = [...v.marks].sort((a, b) => a - b);
      if (sorted.some((m, i) => i > 0 && m - sorted[i - 1] < 0.12)) out.push("Arrows at least 0.12 apart.");
      if (v.k / v.n === 0.5) out.push("Not one half (level 1 asks evens).");
    }
    if (v.level === 3) {
      if (v.n === 100 && v.k % 5) out.push("A percentage in fives.");
      if (!Number.isInteger(v.k) || wordOf(v.k / v.n) !== v.word) out.push("The probability fits its word.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 1) return LETTERS[v.marks.findIndex((m) => wordOf(m) === v.word)];
    if (v.level === 2) return LETTERS[v.marks.findIndex((m) => Math.abs(m - v.k / v.n) < 1e-9)];
    return WORDS[wordOf(v.k / v.n)];
  },
  check(v) {
    // In whole tenths (thousandths for the spinner) compared with 0, 5 and 10.
    if (v.level === 1) {
      const t = v.marks.map((m) => Math.round(m * 10));
      const want = [(x: number) => x === 0, (x: number) => x > 0 && x < 5, (x: number) => x === 5, (x: number) => x > 5 && x < 10, (x: number) => x === 10][v.word];
      return LETTERS[t.findIndex(want)];
    }
    if (v.level === 2) {
      const target = Math.round((1000 * v.k) / v.n);
      return LETTERS[v.marks.findIndex((m) => Math.round(m * 1000) === target)];
    }
    const twice = 2 * v.k;
    return v.k === 0 ? "impossible" : v.k === v.n ? "certain" : twice === v.n ? "evens" : twice < v.n ? "unlikely" : "likely";
  },
  key: (v) => `${v.level}|${v.marks.map(tenths).join(",")}|${v.word}|${v.k}/${v.n}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) {
      return { before: [text("Five arrows are marked on the probability scale."), scaleLine(v.marks)], ask: `Which letter shows the probability of an event that is ${WORDS[v.word]}?`, answer: line(probabilityScale.answer(v)) };
    }
    if (v.level === 2) {
      const colour = SPIN_CTX[v.ctx];
      return { before: [text(`A fair spinner has ${v.n} equal sections. ${v.k === 1 ? `1 of the sections is` : `${v.k} of the sections are`} ${colour}. The arrows show some probabilities on a probability scale.`), scaleLine(v.marks)], ask: `The spinner is spun once. Which letter shows the probability that it lands on ${colour}?`, answer: line(probabilityScale.answer(v)) };
    }
    // 0 and 1 print as numbers; tenths and hundredths of 10 and 20 print as decimals, of 100 as a percentage.
    const forms = v.k === 0 ? "0" : v.k === v.n ? "1" : v.n === 100 ? `${v.k}%` : v.n === 10 || v.n === 20 ? String(v.k / v.n) : `{${v.k}/${v.n}}`;
    return { ask: `The probability of an event is ${forms}. Which word describes this probability: impossible, unlikely, evens, likely or certain?`, answer: line(probabilityScale.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp2.02-bar-chart: SP2.02 Construct and interpret bar charts (Year 7). Exam parts: MOCK SET 02 3F Q6c (frequencies
 * read and totalled from a bar chart), MOCK SET 05 3F Q11 (a bar chart of four values on a scale of 2), MOCK SET 01
 * 1F Q7. Drawn by the Charts tool, the scale going up in 2s so odd values sit between the numbered lines.
 * Answer, two ways: the values the chart was drawn from; and the chart's own series read back.
 */
type BarValues = { level: number; vals: number[]; ctx: number; ask: [number, number] };
// [title of the categories, the categories, what is counted, the question's words]
const BAR_CTX: readonly [string, string[], string, string][] = [
  ["Favourite fruit", ["Apple", "Banana", "Orange", "Pear", "Grape"], "students", "chose"],
  ["Pet", ["Dog", "Cat", "Fish", "Rabbit", "Bird"], "students", "have a"],
  ["Day", ["Mon", "Tue", "Wed", "Thu", "Fri"], "books borrowed from a library", "on"],
];
function barEnvelope(v: BarValues): ChartEnvelope {
  const e = createChart();
  const [title, cats] = BAR_CTX[v.ctx];
  e.document.kind = "bar";
  e.document.categories = cats.slice(0, v.vals.length);
  e.document.series = [{ name: BAR_CTX[v.ctx][2].slice(0, 24), fill: "grey", values: v.vals.map((x) => ({ value: String(x), show: "show" as const })) }];
  const top = Math.ceil((Math.max(...v.vals) + 1) / 2) * 2;
  e.document.axis = { min: "0", max: String(top), step: "2", minor: 2 };
  e.document.xTitle = title;
  e.document.yTitle = "Frequency";
  e.document.grid = "fine";
  e.document.key = false;
  e.document.heightMm = Math.min(80, Math.max(50, top * 4));
  e.document.barMm = 10;
  return validateChart(e);
}
const barSentence = (v: BarValues, i: number) => {
  const [, cats, what, verb] = BAR_CTX[v.ctx];
  if (v.ctx === 0) return `${what} ${verb} ${cats[i].toLowerCase()}`;
  if (v.ctx === 1) return `${what} ${verb} ${cats[i].toLowerCase()}`;
  return `books were borrowed on ${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][i]}`;
};
export const barChart = examFamily<BarValues>({
  id: "sp2.02-bar-chart",
  version: 1,
  objective: "SP2.02",
  title: "Reading bar charts",
  columns: 1,
  levels: [
    { level: 1, name: "Read a bar", adds: "Read one bar's height on a scale going up in 2s (it may sit between the numbered lines)." },
    { level: 2, name: "How many more?", adds: "The difference between two bars." },
    { level: 3, name: "The total", adds: "Add every bar to find the total frequency." },
  ],
  draw(r, level) {
    const n = r.int(4, 5);
    const vals = Array.from({ length: n }, () => r.int(2, 18));
    const [a, b] = r.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, 2);
    return { level, vals, ctx: r.int(0, BAR_CTX.length - 1), ask: [a, b] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (new Set(v.vals).size < v.vals.length - 1) out.push("Mostly different heights.");
    if (level === 1 && v.vals[v.ask[0]] % 2 === 0) out.push("Level 1 reads an odd bar (between the numbered lines).");
    if (level === 2 && v.vals[v.ask[0]] === v.vals[v.ask[1]]) out.push("Two different bars.");
    if (!v.vals.some((x) => x % 2)) out.push("Some odd heights.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return String(v.vals[v.ask[0]]);
    if (v.level === 2) return String(Math.abs(v.vals[v.ask[0]] - v.vals[v.ask[1]]));
    return String(sum(v.vals));
  },
  check(v) {
    const read = barEnvelope(v).document.series[0].values.map((x) => Number(x.value));
    if (v.level === 1) return String(read[v.ask[0]]);
    if (v.level === 2) { const [a, b] = [read[v.ask[0]], read[v.ask[1]]]; return String(a > b ? a - b : b - a); }
    let t = 0; for (const x of read) t += x; return String(t);
  },
  key: (v) => `${v.level}|${v.vals.join(",")}|${v.ctx}|${v.ask.join(",")}`,
  features: (v): Features => ({ ctx: String(v.ctx) }),
  show(v): Shown {
    const [, , what] = BAR_CTX[v.ctx];
    const intro = v.ctx === 0 ? "The bar chart shows the favourite fruit of some students." : v.ctx === 1 ? "The bar chart shows the pets some students have." : "The bar chart shows the number of books borrowed from a library each day.";
    const before = [text(intro), chartItem(barEnvelope(v))];
    if (v.level === 1) return { before, ask: `How many ${barSentence(v, v.ask[0])}?`, answer: line(barChart.answer(v)) };
    if (v.level === 2) {
      const [hi, lo] = v.vals[v.ask[0]] > v.vals[v.ask[1]] ? v.ask : [v.ask[1], v.ask[0]];
      const cats = BAR_CTX[v.ctx][1];
      const name = (i: number) => (v.ctx === 2 ? ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][i] : cats[i].toLowerCase());
      const ask = v.ctx === 2 ? `How many more books were borrowed on ${name(hi)} than on ${name(lo)}?` : v.ctx === 0 ? `How many more students chose ${name(hi)} than chose ${name(lo)}?` : `How many more students have a ${name(hi)} than have a ${name(lo)}?`;
      return { before, ask, answer: line(barChart.answer(v)) };
    }
    const totalAsk = v.ctx === 2 ? `Work out the total number of books borrowed on these ${["", "", "", "", "four", "five"][v.vals.length]} days.` : v.ctx === 1 ? "Each student has one pet. Work out the total number of students." : `Work out the total number of ${what} in the bar chart.`;
    return { before, ask: totalAsk, answer: line(barChart.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp2.06-comparative-bar-chart: SP2.06 Construct and interpret comparative bar charts (Year 7). Exam parts: JUN 2017
 * 2F Q3a (the tallest boys' bar), Q3c (car and bus totals compared), Q3d (every bar added). Drawn by the Charts tool
 * as a dual bar chart with a key.
 * Answer, two ways: the values the chart was drawn from; and the chart's two series read back.
 */
type DualValues = { level: number; g: number[][]; ctx: number; ask: [number, number] };
const DUAL_CTX: readonly [string, string[], [string, string]][] = [
  ["How they travel", ["Car", "Bus", "Walk", "Cycle"], ["boys", "girls"]],
  ["Favourite sport", ["Football", "Tennis", "Swim", "Hockey"], ["Year 7", "Year 8"]],
  ["Drink", ["Tea", "Coffee", "Juice", "Water"], ["adults", "children"]],
];
function dualEnvelope(v: DualValues): ChartEnvelope {
  const e = createChart();
  const [title, cats, names] = DUAL_CTX[v.ctx];
  e.document.kind = "dual";
  e.document.categories = [...cats];
  e.document.series = [0, 1].map((s) => ({ name: names[s], fill: s === 0 ? ("grey" as const) : ("hatch" as const), values: v.g[s].map((x) => ({ value: String(x), show: "show" as const })) }));
  const top = Math.ceil((Math.max(...v.g.flat()) + 1) / 2) * 2;
  e.document.axis = { min: "0", max: String(top), step: "2", minor: 2 };
  e.document.xTitle = title;
  e.document.yTitle = "Frequency";
  e.document.grid = "fine";
  e.document.key = true;
  e.document.heightMm = Math.min(80, Math.max(50, top * 5));
  e.document.barMm = 7;
  return validateChart(e);
}
/** Two categories joined by "or", the shared start said once ("chose tea or juice", "travel to school by bus or by car"). */
const both = (ctx: number, a: string, b: string) => {
  const pa = act(ctx, a), pb = act(ctx, b);
  for (const start of ["travel to school ", "chose "]) if (pa.startsWith(start) && pb.startsWith(start)) return `${pa} or ${pb.slice(start.length)}`;
  return `${pa} or ${pb}`;
};
/** What the people in a category did, as a phrase after "how many boys …". */
const act = (ctx: number, c: string) => {
  if (ctx === 0) return { Car: "travel to school by car", Bus: "travel to school by bus", Walk: "walk to school", Cycle: "cycle to school" }[c] ?? c;
  return `chose ${ctx === 1 && c === "Swim" ? "swimming" : c.toLowerCase()}`;
};
export const comparativeBarChart = examFamily<DualValues>({
  id: "sp2.06-comparative-bar-chart",
  version: 1,
  objective: "SP2.06",
  title: "Comparative bar charts",
  columns: 1,
  levels: [
    { level: 1, name: "Read one bar", adds: "Read one group's bar from a dual bar chart, using the key." },
    { level: 2, name: "Compare two groups", adds: "How many more in one group than the other, for one category." },
    { level: 3, name: "Two categories together", adds: "Add two categories for each group, then the difference between the groups." },
  ],
  draw(r, level) {
    const g = [0, 1].map(() => Array.from({ length: 4 }, () => r.int(1, 12)));
    const [a, b] = r.shuffle([0, 1, 2, 3]).slice(0, 2);
    return { level, g, ctx: r.int(0, DUAL_CTX.length - 1), ask: [a, b] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && v.g[v.ask[1] % 2][v.ask[0]] % 2 === 0) out.push("Level 1 reads an odd bar.");
    if (level === 2 && v.g[0][v.ask[0]] === v.g[1][v.ask[0]]) out.push("The two bars differ.");
    if (level === 3 && v.g[0][v.ask[0]] + v.g[0][v.ask[1]] === v.g[1][v.ask[0]] + v.g[1][v.ask[1]]) out.push("The totals differ.");
    if (new Set(v.g.flat()).size < 5) out.push("Varied bars.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return String(v.g[v.ask[1] % 2][v.ask[0]]);
    if (v.level === 2) return String(Math.abs(v.g[0][v.ask[0]] - v.g[1][v.ask[0]]));
    return String(Math.abs(v.g[0][v.ask[0]] + v.g[0][v.ask[1]] - v.g[1][v.ask[0]] - v.g[1][v.ask[1]]));
  },
  check(v) {
    const read = dualEnvelope(v).document.series.map((s) => s.values.map((x) => Number(x.value)));
    if (v.level === 1) return String(read[v.ask[1] % 2][v.ask[0]]);
    if (v.level === 2) { const [a, b] = [read[0][v.ask[0]], read[1][v.ask[0]]]; return String(a > b ? a - b : b - a); }
    // Category by category: the differences of each category added, with their signs.
    const d = read[0][v.ask[0]] - read[1][v.ask[0]] + (read[0][v.ask[1]] - read[1][v.ask[1]]);
    return String(d < 0 ? -d : d);
  },
  key: (v) => `${v.level}|${v.g.map((x) => x.join(",")).join("/")}|${v.ctx}|${v.ask.join(",")}`,
  features: (v): Features => ({ ctx: String(v.ctx) }),
  show(v): Shown {
    const [, cats, names] = DUAL_CTX[v.ctx];
    const intro = v.ctx === 0 ? "The dual bar chart shows how some boys and girls travel to school." : v.ctx === 1 ? "The dual bar chart shows the favourite sport of some students in Year 7 and Year 8." : "The dual bar chart shows the drinks chosen by some adults and children at a café.";
    const before = [text(intro), chartItem(dualEnvelope(v))];
    const who = (s: number) => (v.ctx === 1 ? `students in ${names[s]}` : names[s]);
    if (v.level === 1) { const s = v.ask[1] % 2; return { before, ask: `How many ${who(s)} ${act(v.ctx, cats[v.ask[0]])}?`, answer: line(comparativeBarChart.answer(v)) }; }
    if (v.level === 2) {
      const c = v.ask[0], [hi, lo] = v.g[0][c] > v.g[1][c] ? [0, 1] : [1, 0];
      return { before, ask: `How many more ${who(hi)} than ${who(lo)} ${act(v.ctx, cats[c])}?`, answer: line(comparativeBarChart.answer(v)) };
    }
    const [a, b] = v.ask, ta = v.g[0][a] + v.g[0][b], tb = v.g[1][a] + v.g[1][b], [hi, lo] = ta > tb ? [0, 1] : [1, 0];
    return { before, ask: `Altogether, how many more ${who(hi)} than ${who(lo)} ${both(v.ctx, cats[a], cats[b])}?`, full: [line(String(ta), "", `Total for ${who(0)}:`), line(String(tb), "", `Total for ${who(1)}:`)], answer: line(comparativeBarChart.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp8.04-frequency-polygon: SP8.04 Construct and interpret frequency polygons (Year 10). Exam parts: JUN 2019 3F Q26b
 * and 3H Q3b (a frequency polygon of plants' heights, points at the class midpoints), MOCK SET 01 3F Q21 / 3H Q4.
 * Drawn by the Charts tool; the card reads it back (drawing is done on the Model board).
 * Answer, two ways: the classes the polygon was drawn from; and the chart's own classes read back.
 */
type PolyValues = { level: number; width: number; start: number; f: number[]; ctx: number; ask: number };
// [axis title, variable letter, what it shows, unit in classes]
const POLY_CTX: readonly [string, string, string, string][] = [
  ["Height (h cm)", "h", "heights of some plants", "plants"],
  ["Time (t minutes)", "t", "times some students took to walk to school", "students"],
  ["Mass (m grams)", "m", "masses of some apples", "apples"],
];
const POLY_RANGE: readonly [number, number][] = [[0, 70], [0, 60], [80, 180]];
function polyEnvelope(v: PolyValues): ChartEnvelope {
  const e = createChart();
  e.document.kind = "polygon";
  // 2 mm a frequency (5 a centimetre), so every point sits on a line of the 2 mm grid.
  const top = Math.max(...v.f), ystep = 5;
  const end = v.start + v.width * v.f.length;
  e.document.grouped = {
    ...structuredClone(GROUPED_DEFAULTS),
    variable: POLY_CTX[v.ctx][1],
    xAxis: { min: String(v.start), max: String(end), step: String(v.width), stepMm: 20, title: POLY_CTX[v.ctx][0] },
    table: "none",
    polygon: { ...GROUPED_DEFAULTS.polygon, yAxis: { min: "0", max: String(Math.ceil(top / ystep) * ystep + (top % ystep === 0 ? ystep : 0)), step: String(ystep), stepMm: 10, title: "Frequency" } },
    classes: v.f.map((f, i) => ({ lower: String(v.start + i * v.width), upper: String(v.start + (i + 1) * v.width), frequency: String(f), table: "show" as const, graph: "show" as const, frequency2: "", graph2: "show" as const })),
  };
  return validateChart(e);
}
const classText = (lo: number, hi: number, letter: string) => `${lo} < *${letter}* ≤ ${hi}`;
export const frequencyPolygon = examFamily<PolyValues>({
  id: "sp8.04-frequency-polygon",
  version: 1,
  objective: "SP8.04",
  title: "Reading frequency polygons",
  columns: 1,
  levels: [
    { level: 1, name: "One class", adds: "Each point sits at a class midpoint: read the frequency of one class." },
    { level: 2, name: "The modal class", adds: "The class with the highest point." },
    { level: 3, name: "The total", adds: "Add every point's frequency to find how many there are." },
  ],
  draw(r, level) {
    const ctx = r.int(0, POLY_CTX.length - 1), [lo] = POLY_RANGE[ctx];
    const width = ctx === 2 ? 20 : 10, k = r.int(4, 6);
    const f = Array.from({ length: k }, () => r.int(2, 20));
    return { level, width, start: lo + (ctx === 2 ? 20 * r.int(0, 1) : 0), f, ctx, ask: r.int(0, k - 1) };
  },
  problems(v, level) {
    const out: string[] = [];
    const [, hi] = POLY_RANGE[v.ctx];
    if (v.start + v.width * v.f.length > hi) out.push("Believable values for the context.");
    const top = Math.max(...v.f);
    if (v.f.filter((x) => x === top).length > 1) out.push("One modal class.");
    if (new Set(v.f).size < v.f.length - 1) out.push("Varied frequencies.");
    if (level === 1 && v.f[v.ask] === top) out.push("Level 1 does not read the highest point (that is level 2).");
    return out;
  },
  answer(v) {
    const letter = POLY_CTX[v.ctx][1];
    if (v.level === 1) return String(v.f[v.ask]);
    if (v.level === 2) { const i = v.f.indexOf(Math.max(...v.f)); return classText(v.start + i * v.width, v.start + (i + 1) * v.width, letter); }
    return String(sum(v.f));
  },
  check(v) {
    const classes = polyEnvelope(v).document.grouped!.classes.map((c) => ({ lo: Number(c.lower), hi: Number(c.upper), f: Number(c.frequency) }));
    if (v.level === 1) return String(classes[v.ask].f);
    if (v.level === 2) { const best = [...classes].sort((a, b) => b.f - a.f)[0]; return classText(best.lo, best.hi, POLY_CTX[v.ctx][1]); }
    return String(classes.reduce((s, c) => s + c.f, 0));
  },
  key: (v) => `${v.level}|${v.start}|${v.width}|${v.f.join(",")}|${v.ctx}|${v.ask}`,
  features: (v): Features => ({ ctx: String(v.ctx) }),
  show(v): Shown {
    const [, letter, about, things] = POLY_CTX[v.ctx];
    const before = [text(`The frequency polygon shows information about the ${about}.`), chartItem(polyEnvelope(v))];
    if (v.level === 1) {
      const lo = v.start + v.ask * v.width, hi = lo + v.width;
      return { before, ask: `How many ${things} are in the class ${classText(lo, hi, letter)}?`, answer: line(frequencyPolygon.answer(v)) };
    }
    if (v.level === 2) return { before, ask: "Write down the modal class.", answer: line(frequencyPolygon.answer(v)) };
    return { before, ask: `Work out the total number of ${things}.`, answer: line(frequencyPolygon.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp4.04-median-class: SP4.04 Find the class containing the median of a set of data (Year 8). Exam parts: JUN 2019
 * 3F Q26a and 3H Q3a (heights of plants), MOCK SET 04 3F Q22a / 3H Q3a.
 * Answer, two ways: the (n + 1)/2th value found by running totals; and counting down from the top of the table.
 */
type MedianValues = { level: number; width: number; start: number; f: number[]; ctx: number };
const MED_CTX: readonly [string, string, string, number, number][] = [
  ["Height (*h* cm)", "h", "heights of some plants", 0, 70],
  ["Time (*t* minutes)", "t", "times some people took to finish a puzzle", 0, 60],
  ["Mass (*m* kg)", "m", "masses of some parcels", 0, 25],
];
const classOf = (v: MedianValues, i: number) => classText(v.start + i * v.width, v.start + (i + 1) * v.width, MED_CTX[v.ctx][1]);
export const medianClass = examFamily<MedianValues>({
  id: "sp4.04-median-class",
  version: 1,
  objective: "SP4.04",
  title: "The class containing the median",
  levels: [
    { level: 1, name: "An odd total", adds: "The median is the (n + 1) ÷ 2th value: find its class with running totals." },
    { level: 2, name: "An even total", adds: "An even total: the two middle values are in the same class." },
  ],
  draw(r, level) {
    const ctx = r.int(0, MED_CTX.length - 1);
    const width = ctx === 2 ? r.pick([2, 5]) : r.pick([5, 10]), k = r.int(4, 6);
    return { level, width, start: MED_CTX[ctx][3] + width * r.int(0, 2), f: Array.from({ length: k }, () => r.int(1, 25)), ctx };
  },
  problems(v, level) {
    const out: string[] = [];
    const n = sum(v.f);
    if (level === 1 && n % 2 === 0) out.push("Level 1 has an odd total.");
    if (level === 2 && n % 2 === 1) out.push("Level 2 has an even total.");
    if (v.start + v.width * v.f.length > MED_CTX[v.ctx][4]) out.push("Believable values for the context.");
    if (n < 30 || n > 100) out.push("30 to 100 values.");
    // The two middle values (even total) in one class; and the median not in the modal class every time.
    const run = v.f.map((_, i) => sum(v.f.slice(0, i + 1)));
    const at = (pos: number) => run.findIndex((c) => c >= pos);
    if (at(Math.floor((n + 1) / 2)) !== at(Math.ceil((n + 1) / 2))) out.push("The middle values share a class.");
    if (at(Math.ceil(n / 2)) === v.f.indexOf(Math.max(...v.f))) out.push("The median class is not the modal class.");
    if (run.some((c) => Math.abs(c - (n + 1) / 2) < 2) ) out.push("The median is not right at a class edge.");
    return out;
  },
  answer(v) {
    const n = sum(v.f);
    let run = 0;
    for (let i = 0; i < v.f.length; i++) { run += v.f[i]; if (run >= (n + 1) / 2) return classOf(v, i); }
    return "";
  },
  check(v) {
    // From the top: the class where the count from the largest values passes half way.
    const n = sum(v.f);
    let fromTop = 0;
    for (let i = v.f.length - 1; i >= 0; i--) { fromTop += v.f[i]; if (fromTop >= (n + 1) / 2) return classOf(v, i); }
    return "";
  },
  key: (v) => `${v.level}|${v.start}|${v.width}|${v.f.join(",")}|${v.ctx}`,
  features: (v): Features => ({ ctx: String(v.ctx) }),
  show(v): Shown {
    const [title, , about] = MED_CTX[v.ctx];
    const rows = v.f.map((f, i) => [classOf(v, i), String(f)]);
    return {
      before: [text(`The table gives information about the ${about}.`), tableItem([title, "Frequency"], rows)],
      ask: "Write down the class interval that contains the median.",
      full: [line(String((sum(v.f) + 1) / 2), "th value", "The median is the")],
      answer: line(medianClass.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp5.05-venn-probability: SP5.05 Solve probability problems using sets (Year 9). Exam parts: JUN 2017 3F Q15b / 3H
 * Q1b (P(A ∪ B) from a completed Venn diagram of ξ = 1 to 15), JUN 2019 3F Q24b / 3H Q1b (P(A ∩ B)). Level 3 uses a
 * frequency Venn diagram (MOCK SET papers). Drawn by the Venn tool.
 * Answer, two ways: the members of the asked region counted from the sets; and each number of ξ tested against the
 * two rules.
 */
type VennPValues = { level: number; n: number; a: number; b: number; reg: number; freq: number[]; ctx: number };
const RULES: readonly [string, (x: number) => boolean][] = [
  ["even numbers", (x) => x % 2 === 0],
  ["odd numbers", (x) => x % 2 === 1],
  ["multiples of 3", (x) => x % 3 === 0],
  ["multiples of 4", (x) => x % 4 === 0],
  ["multiples of 5", (x) => x % 5 === 0],
  ["square numbers", (x) => Number.isInteger(Math.sqrt(x))],
  ["factors of 24", (x) => 24 % x === 0],
  ["prime numbers", (x) => x > 1 && [2, 3, 5, 7, 11, 13, 17, 19].includes(x)],
];
// [set notation, membership test]
const VREG: readonly [string, (a: boolean, b: boolean) => boolean][] = [
  ["*A* ∩ *B*", (a, b) => a && b],
  ["*A* ∪ *B*", (a, b) => a || b],
  ["*A*′", (a) => !a],
  ["*A* ∩ *B*′", (a, b) => a && !b],
  ["(*A* ∪ *B*)′", (a, b) => !a && !b],
];
// Level 3: [the two sets, the people]
const VFREQ: readonly [[string, string], string][] = [
  [["Dog", "Cat"], "people were asked if they have a dog (D) or a cat (C)"],
  [["French", "Spanish"], "students were asked if they study French (F) or Spanish (S)"],
  [["Tea", "Juice"], "people were asked if they drink tea (T) or juice (J)"],
];
const numbers = (v: VennPValues) => Array.from({ length: v.n }, (_, i) => i + 1);
const inside = (v: VennPValues, mask: number) => numbers(v).filter((x) => (RULES[v.a][1](x) ? 1 : 0) + (RULES[v.b][1](x) ? 2 : 0) === mask);
function vennNumbers(v: VennPValues): Item {
  return diagram("venn", {
    sets: 2,
    labels: [{ set: "universe", label: { text: "ξ" } }, { set: "A", label: { text: "A" } }, { set: "B", label: { text: "B" } }],
    regions: [0, 1, 2, 3].map((mask) => ({ mask, region: { kind: "members" as const, text: inside(v, mask).join(", "), visibility: "show" as const, shade: "none" as const } })),
    widthCm: 12,
  });
}
function vennFreq(v: VennPValues): Item {
  const [[s1, s2]] = VFREQ[v.ctx];
  return diagram("venn", {
    sets: 2,
    labels: [{ set: "universe", label: { text: "ξ" } }, { set: "A", label: { text: s1[0] } }, { set: "B", label: { text: s2[0] } }],
    regions: [0, 1, 2, 3].map((mask) => ({ mask, region: { kind: "frequency" as const, text: String(v.freq[mask]), visibility: "show" as const, shade: "none" as const } })),
    widthCm: 10,
  });
}
export const vennProbability = examFamily<VennPValues>({
  id: "sp5.05-venn-probability",
  version: 1,
  objective: "SP5.05",
  title: "Probability from a Venn diagram",
  columns: 1,
  levels: [
    { level: 1, name: "A ∩ B", adds: "A completed Venn diagram of ξ: P(A ∩ B) as a fraction of everything in ξ." },
    { level: 2, name: "Other sets", adds: "P(A ∪ B), P(A′), P(A ∩ B′) or P((A ∪ B)′) from the same kind of diagram." },
    { level: 3, name: "Frequencies", adds: "A frequency Venn diagram: the probability that a person picked at random is in one region (or not)." },
  ],
  draw(r, level) {
    const [a, b] = r.shuffle(RULES.map((_, i) => i)).slice(0, 2);
    const reg = level === 1 ? 0 : level === 2 ? r.int(1, VREG.length - 1) : r.int(0, VREG.length - 1);
    const freq = [r.int(2, 15), r.int(3, 20), r.int(3, 20), r.int(2, 15)];
    return { level, n: level === 3 ? 0 : r.int(10, 20), a, b, reg, freq, ctx: r.int(0, VFREQ.length - 1) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level < 3) {
      if ((v.a === 0 && v.b === 1) || (v.a === 1 && v.b === 0)) out.push("Two rules that can overlap.");
      if (inside(v, 3).length === 0) out.push("A and B overlap.");
      if ([1, 2, 3].some((m) => inside(v, m).length > 5) || inside(v, 0).length > 9) out.push("Each region fits its space.");
      const k = numbers(v).filter((x) => VREG[v.reg][1](RULES[v.a][1](x), RULES[v.b][1](x))).length;
      if (k === 0 || k === v.n) out.push("The probability is not 0 or 1.");
    } else {
      const t = sum(v.freq);
      if (t < 30 || t > 60) out.push("30 to 60 people.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 3) {
      const k = [0, 1, 2, 3].filter((m) => VREG[v.reg][1]((m & 1) === 1, (m & 2) === 2)).reduce((s, m) => s + v.freq[m], 0);
      return `{${k}/${sum(v.freq)}}`;
    }
    const k = [0, 1, 2, 3].filter((m) => VREG[v.reg][1]((m & 1) === 1, (m & 2) === 2)).reduce((s, m) => s + inside(v, m).length, 0);
    return `{${k}/${v.n}}`;
  },
  check(v) {
    if (v.level === 3) {
      // Whole minus the regions not wanted.
      const not = [0, 1, 2, 3].filter((m) => !VREG[v.reg][1]((m & 1) === 1, (m & 2) === 2)).reduce((s, m) => s + v.freq[m], 0);
      const t = v.freq[0] + v.freq[1] + v.freq[2] + v.freq[3];
      return `{${t - not}/${t}}`;
    }
    let k = 0;
    for (let x = 1; x <= v.n; x++) if (VREG[v.reg][1](RULES[v.a][1](x), RULES[v.b][1](x))) k++;
    return `{${k}/${v.n}}`;
  },
  key: (v) => `${v.level}|${v.n}|${v.a}|${v.b}|${v.reg}|${v.level === 3 ? `${v.freq.join(",")}|${v.ctx}` : ""}`,
  features: (v): Features => ({ region: String(v.reg) }),
  show(v): Shown {
    if (v.level === 3) {
      const [[s1, s2], who] = VFREQ[v.ctx];
      const l1 = s1[0], l2 = s2[0];
      const reg = VREG[v.reg][0].replaceAll("*A*", `*${l1}*`).replaceAll("*B*", `*${l2}*`);
      return { before: [text(`${sum(v.freq)} ${who}. The Venn diagram shows the results.`), vennFreq(v)], ask: `One of these people is picked at random. Find P(${reg}).`, answer: line(vennProbability.answer(v)) };
    }
    return {
      before: [text(`ξ = {whole numbers from 1 to ${v.n}}, *A* = {${RULES[v.a][0]}}, *B* = {${RULES[v.b][0]}}. The Venn diagram shows this information.`), vennNumbers(v)],
      ask: `A number is chosen at random from ξ. Find P(${VREG[v.reg][0]}).`,
      answer: line(vennProbability.answer(v)),
    };
  },
});

export const EXAM5_STATS = [probabilityScale, barChart, comparativeBarChart, frequencyPolygon, medianClass, vennProbability] as const;
