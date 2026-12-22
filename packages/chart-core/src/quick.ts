/**
 * The quick paths into a chart (campaign changes 3-5, 22 Dec 2026): a nice exam axis fitted to the data, a table
 * typed or pasted as text, and a plain example for a chart type that has no data yet. Nothing here calculates an
 * answer: the axis is layout, and the data is what the teacher typed.
 */
import { addSeries, defaultFill, drawnSeries, formatNumber, groupedKind, readNumber, singleSet, validate, MAX_CATEGORIES, MAX_SERIES, type Envelope, type Kind } from "./index";
import { MAX_CLASSES } from "./shared";
import { plainShapes } from "./examples";

/** The steps an exam axis uses: 1, 2 and 5 times a power of ten. */
function stepsFrom(top: number) {
  const out: number[] = [];
  for (let p = -2; p <= 8; p++) for (const m of [1, 2, 5]) out.push(m * 10 ** p);
  return out.filter((s) => s >= (top < 2 ? 0.1 : 1));
}
const tidy = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * The exam scale for data reaching `top`: starts at 0, at most 10 steps of 1, 2 or 5 (times a power of ten), an even
 * end at or above the top (an even end for steps of 1). 9 gives 0-10 by 1; 11 gives 0-12 by 2; 23 gives 0-25 by 5.
 */
export function niceAxis(top: number): { max: number; step: number } {
  if (!(top > 0)) return { max: 10, step: 1 };
  const step = stepsFrom(top).find((s) => Math.ceil(tidy(top / s)) <= 10)!;
  let count = Math.max(1, Math.ceil(tidy(top / step)));
  // Steps of 1 end on an even number (0-10 rather than 0-9), as exam charts do.
  if (step === 1 && count % 2 === 1 && count < 10) count++;
  return { max: tidy(count * step), step };
}

/** The highest value the bar-family axis has to reach (stacked totals for a composite bar chart), or null. */
export function dataTop(e: Envelope): number | null {
  const d = e.document,
    series = drawnSeries(e);
  const values = series.map((s) => s.values.map((c) => readNumber(c.value)));
  if (d.kind === "composite")
    return Math.max(0, ...d.categories.map((_, ci) => values.reduce((n, row) => n + Math.max(0, row[ci] ?? 0), 0))) || null;
  const all = values.flat().filter((v): v is number => v !== null);
  return all.length ? Math.max(...all) : null;
}

/** The axis end the data needs, as text, when the data reaches above the axis end; otherwise null. */
export function axisNeeds(e: Envelope): { max: string; step: string } | null {
  const top = dataTop(e),
    end = readNumber(e.document.axis.max),
    step = readNumber(e.document.axis.step);
  if (top === null || end === null || top <= end + 1e-9) return null;
  // Keep the teacher's step when a whole number of steps still fits in 12; otherwise the exam scale.
  if (step && step > 0 && Math.ceil(tidy(top / step)) <= 12) return { max: formatNumber(Math.ceil(tidy(top / step)) * step).replace("−", "-"), step: formatNumber(step) };
  const nice = niceAxis(top);
  return { max: String(nice.max), step: String(nice.step) };
}

/** The axis fitted to the data from scratch: 0 to the exam scale's end. */
export function fittedAxis(e: Envelope): Envelope["document"]["axis"] {
  const nice = niceAxis(dataTop(e) ?? 0);
  return { ...e.document.axis, min: "0", max: String(nice.max), step: String(nice.step) };
}

export type ReadTable = {
  categories: string[];
  /** One column of values per data set, each value as typed. */
  columns: string[][];
  /** Headings from a first row that is not numbers: the category heading and a name per data set. */
  header: string[] | null;
  /** Rows or columns past the chart's limits, left out. */
  dropped: string[];
};

const isNumber = (s: string) => readNumber(s.replace(/,/g, "")) !== null;
const numberText = (s: string) => s.trim().replace(/,(?=\d{3}\b)/g, "");

/**
 * Reads a table typed or pasted as text: spreadsheet rows (tabs, or commas with a line each), or one line such as
 * "Apple 12, Banana 7, Orange 9" (also "Apple: 12; Banana = 7"). The first column is the category; the other columns
 * are data sets. A first row whose values are not numbers is the heading row. Returns null when nothing reads.
 */
export function readTable(text: string): ReadTable | null {
  const t = text.replace(/\r/g, "").trim();
  if (!t) return null;
  let rows: string[][];
  if (t.includes("\t")) rows = t.split("\n").map((r) => r.split("\t").map((c) => c.trim()));
  else if (t.includes("\n"))
    rows = t.split("\n").map((r) => {
      const cells = r.split(/\s*[,;]\s*/);
      if (cells.length > 1) return cells.map((c) => c.trim());
      const m = /^(.*?)[\s:=]+(-?[\d.,]+)$/.exec(r.trim());
      return m ? [m[1].trim(), m[2]] : [r.trim()];
    });
  else
    rows = t.split(/\s*[,;]\s*(?=[^\d\s])/).map((item) => {
      const m = /^(.*?)[\s:=]+(-?[\d.]+(?:\s+-?[\d.]+)*)$/.exec(item.trim());
      return m ? [m[1].trim(), ...m[2].trim().split(/\s+/)] : [item.trim()];
    });
  rows = rows.filter((r) => r.some((c) => c));
  if (!rows.length) return null;
  const width = Math.max(...rows.map((r) => r.length));
  if (width < 2) return null;
  let header: string[] | null = null;
  if (rows.length > 1 && rows[0].slice(1).some((c) => c && !isNumber(c)) && rows.slice(1).some((r) => r.slice(1).some(isNumber))) header = rows.shift()!;
  const dropped: string[] = [];
  if (rows.length > MAX_CATEGORIES) dropped.push(`${rows.length - MAX_CATEGORIES} rows after the first ${MAX_CATEGORIES}`);
  if (width - 1 > MAX_SERIES) dropped.push(`${width - 1 - MAX_SERIES} columns after the first ${MAX_SERIES} data sets`);
  rows = rows.slice(0, MAX_CATEGORIES);
  const sets = Math.min(MAX_SERIES, width - 1);
  return {
    categories: rows.map((r) => (r[0] ?? "").replace(/[<>]/g, "").slice(0, 16)),
    columns: Array.from({ length: sets }, (_, si) => rows.map((r) => numberText(r[si + 1] ?? "").slice(0, 12))),
    header,
    dropped,
  };
}

/**
 * The chart with this table as its data: categories, one data set per column (named from the heading row, else
 * kept), every value shown, and the axis fitted to the data. One data set on a dual or composite chart becomes a bar
 * chart; two or more on a one-set chart becomes a dual bar chart (said in the chips, one undo step).
 */
export function withTable(e: Envelope, table: ReadTable): Envelope {
  const n = structuredClone(e),
    d = n.document;
  d.categories = table.categories;
  d.series = table.columns.map((col, si) => ({
    // New data gets a heading's name, else "Frequency" (one data set) or "data set 2" (STA-13), not the old names.
    name: (table.header?.[si + 1] || (table.columns.length === 1 ? "Frequency" : `data set ${si + 1}`)).replace(/[<>]/g, "").slice(0, 24),
    fill: d.series[si]?.fill ?? defaultFill(si),
    values: col.map((value) => ({ value, show: "show" as const })),
  }));
  if (table.header?.[0]) d.xTitle = table.header[0].replace(/[<>]/g, "").slice(0, 40);
  if (table.header && table.columns.length === 1 && table.header[1]) d.yTitle = table.header[1].replace(/[<>]/g, "").slice(0, 40);
  if (table.columns.length === 1 && !singleSet(d.kind)) d.kind = "bar";
  if (table.columns.length > 1 && singleSet(d.kind)) d.kind = "dual";
  delete d.wrongScale;
  d.key = table.columns.length > 1;
  d.axis = fittedAxis(n);
  return validate(n);
}

/** The settings block a chart type keeps its own data in, if it has one. */
const dataOf = (kind: Kind) =>
  kind === "scatter" ? "scatter" : groupedKind(kind) ? "grouped" : kind === "boxplot" ? "boxplot" : kind === "stemleaf" ? "stemleaf" : kind === "timeseries" ? "timeseries" : null;

/** True when this chart type has no data of its own yet (every value blank). */
export function kindEmpty(e: Envelope, kind: Kind): boolean {
  const d = e.document,
    block = dataOf(kind);
  if (!block) return !d.series.some((s) => s.values.some((c) => c.value.trim()));
  const v = d[block];
  if (!v) return true;
  const filled = (o: unknown): boolean =>
    typeof o === "string" ? o.trim() !== "" && !["show", "hidden", "omit"].includes(o) : Array.isArray(o) ? o.some(filled) : !!o && typeof o === "object" ? Object.values(o).some(filled) : false;
  if (block === "scatter") return !d.scatter!.points.some((p) => p.x.trim() || p.y.trim());
  if (block === "grouped") return !d.grouped!.classes.some((c) => c.frequency.trim() || c.upper.trim());
  if (block === "boxplot") return !d.boxplot!.rows.some((r) => filled([r.min, r.lq, r.median, r.uq, r.max]));
  if (block === "stemleaf") return !d.stemleaf!.rows.some((r) => r.stem.trim() || r.leaves.trim());
  return !d.timeseries!.points.some((p) => p.value.trim());
}

/**
 * Change the chart type, keeping every data set. A type with no data of its own opens on its plain example's data
 * (STA-09), so it is never empty or in an error. Bar-family charts with one data set get a second for dual and
 * composite charts.
 */
export function changeKind(e: Envelope, kind: Kind): Envelope {
  let n = structuredClone(e);
  const d = n.document;
  d.kind = kind;
  if (kind === "pie" || kind === "pictogram" || dataOf(kind)) delete d.wrongScale;
  const plain = plainShapes.find((p) => p.id === kind)?.make().document;
  const block = dataOf(kind);
  if (plain && block && kindEmpty(e, kind)) (d as Record<string, unknown>)[block] = structuredClone(plain[block]);
  if (plain && !block && kindEmpty(e, kind)) {
    d.categories = plain.categories;
    d.series = plain.series;
    d.axis = plain.axis;
    d.xTitle = plain.xTitle;
    d.yTitle = plain.yTitle;
  }
  if (plain && kind === "pictogram" && !d.pictogram) {
    // A key that suits this data: at most 8 symbols in the longest row.
    const top = dataTop(n) ?? 0,
      key = [1, 2, 4, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find((k) => top / k <= 8) ?? 1000;
    d.pictogram = { ...structuredClone(plain.pictogram!), key: { value: String(key), show: "show" }, unit: "" };
  }
  if (!singleSet(kind) && d.series.length < 2) n = addSeries(n);
  // Stacked totals can reach above the axis: the axis grows to fit them (layout, never an answer).
  const need = axisNeeds(n);
  if (need && !n.document.wrongScale) n.document.axis = { ...n.document.axis, ...need };
  return validate(n);
}

/** Grouped classes typed or pasted as text, for a histogram, frequency polygon or cumulative frequency graph. */
export type ReadClasses = { classes: { lower: string; upper: string; frequency: string }[]; dropped: string[] };

/**
 * Reads classes as a teacher types them from a question: "0 < t ≤ 10: 8, 10 < t ≤ 15: 12", "0-10 8", "0 to 10, 8"
 * on a line each, or spreadsheet rows (lower, upper, frequency, or a class such as "0-10" and its frequency). Each
 * class needs its two boundaries and a frequency; a row that is not three numbers (a heading) is left out and said.
 */
export function readClasses(text: string): ReadClasses | null {
  const t = text.replace(/\r/g, "").trim();
  if (!t) return null;
  const lines = t.split("\n").map((x) => x.trim()).filter(Boolean);
  // One line of several classes: commas or semicolons separate them.
  const items = lines.length === 1 ? t.split(/[;,]/).flatMap((x) => (x.trim() ? [x.trim()] : [])) : lines;
  const classes: ReadClasses["classes"] = [],
    dropped: string[] = [];
  for (const item of joinPairs(items)) {
    // "0-10" is a range, not a negative number: a minus straight after a digit separates.
    const numbers = item.replace(/(\d)\s*[-–—]\s*(?=\d)/g, "$1 ").match(/-?\d+(?:\.\d+)?/g) ?? [];
    if (numbers.length !== 3) {
      dropped.push(item);
      continue;
    }
    if (classes.length >= MAX_CLASSES) {
      dropped.push(item);
      continue;
    }
    const [lower, upper, frequency] = numbers;
    classes.push({ lower, upper, frequency });
  }
  return classes.length ? { classes, dropped } : null;
}
/** "0-10, 8, 10-15, 12" on one line reads as pairs: a class and its frequency. */
function joinPairs(items: string[]): string[] {
  const count = (s: string) => (s.replace(/(\d)\s*[-–—]\s*(?=\d)/g, "$1 ").match(/-?\d+(?:\.\d+)?/g) ?? []).length;
  if (items.every((x) => count(x) === 3)) return items;
  const out: string[] = [];
  for (let i = 0; i < items.length; i++) {
    if (count(items[i]) === 2 && count(items[i + 1] ?? "") === 1) {
      out.push(`${items[i]} ${items[i + 1]}`);
      i++;
    } else out.push(items[i]);
  }
  return out;
}

/**
 * The typed classes in the chart: each class keeps what pupils see of the class in the same place (its table cell
 * and its bar or point), so a pupil space stays one. The horizontal axis and the vertical axis grow to a nice exam
 * scale when the classes reach past them; they never shrink. Nothing is worked out for pupils: frequency density
 * is the axis's reach only, and the chart draws it as it always does.
 */
export function withClasses(e: Envelope, read: ReadClasses): Envelope {
  const n = structuredClone(e),
    g = n.document.grouped;
  if (!g) return n;
  const old = g.classes;
  g.classes = read.classes.map((c, i) => ({
    ...c,
    table: old[i]?.table ?? "show",
    graph: old[i]?.graph ?? "show",
    frequency2: old[i]?.frequency2 ?? "",
    graph2: old[i]?.graph2 ?? "show",
  }));
  const num = (s: string) => readNumber(s) ?? 0;
  const lows = g.classes.map((c) => num(c.lower)),
    highs = g.classes.map((c) => num(c.upper)),
    freqs = g.classes.map((c) => num(c.frequency));
  // A grown axis keeps its printed length within `room` mm: its steps get shorter on paper (never its type).
  const grow = (axis: { min: string; max: string; step: string; stepMm: number }, top: number, room: number, bottom = 0) => {
    const max = readNumber(axis.max),
      min = readNumber(axis.min);
    if (min !== null && bottom < min) axis.min = formatNumber(Math.min(0, bottom));
    if (max === null || top > max) {
      const from = readNumber(axis.min) ?? 0,
        nice = niceAxis(top - from);
      axis.max = formatNumber(from + nice.max);
      axis.step = formatNumber(nice.step);
      const steps = Math.round(nice.max / nice.step);
      axis.stepMm = Math.max(4, Math.min(axis.stepMm, Math.floor(room / steps / 2) * 2));
    }
  };
  grow(g.xAxis, Math.max(...highs), 120, Math.min(...lows));
  const kind = n.document.kind;
  if (kind === "histogram") grow(g.histogram.yAxis, Math.max(...g.classes.map((_, i) => freqs[i] / Math.max(highs[i] - lows[i], 1e-9))), 100);
  if (kind === "polygon") grow(g.polygon.yAxis, Math.max(...freqs), 100);
  if (kind === "cumulative") grow(g.cumulative.yAxis, freqs.reduce((a, b) => a + b, 0), 100);
  return validate(n);
}
