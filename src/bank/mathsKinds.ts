import type { DiagramDocumentV1, GridSize } from "../../packages/graph-core/src/types";

/**
 * The kinds of maths object the rail's Maths button drops (Tim, 19-20 Dec 2026, docs/tools/PRESENT-MATHS-OBJECTS.md):
 * a coordinate grid, a number line, squared or dotty paper, a table, a bar model and a Venn diagram. Each is drawn by
 * the Diagram Builder's own renderer at printed size (paper is simple enough to draw here). Each kind has a few
 * presets, its own default (the teacher can keep their own), and More settings with the few choices that matter on
 * the board. Labels and answers are left blank: the teacher writes on the object with the pen.
 */
export type MathsCore = typeof import("./mathsCoreLazy");

/** An object's size and the point its writing is measured from (a grid's origin; else its top-left), in mm. */
export interface Geometry { w: number; h: number; ox: number; oy: number }

export type FieldValue = string | number | boolean;
export type Field =
  | { key: string; label: string; type: "number"; min: number; max: number; step?: number }
  | { key: string; label: string; type: "select"; options: readonly (readonly [FieldValue, string])[] };

export interface KindDef<S> {
  kind: string;
  /** The Maths menu's row and the card's name. */
  name: string;
  fallback: S;
  presets: { id: string; name: string; spec: S }[];
  /** A sound spec from anything (a saved default, a record from another computer), or undefined. */
  specFrom(value: unknown): S | undefined;
  /** The picture as SVG, or undefined if it cannot be drawn. */
  svg(core: MathsCore, spec: S): string | undefined;
  /** Its size; by default read from the SVG, measured from the top-left. */
  size?(core: MathsCore, spec: S): Geometry;
  /** The menu's line under the name. */
  describe(spec: S): string;
  fields?: readonly Field[];
  /** Straight lines snap to these points (mm from the object's measuring point), when within 2 mm. */
  snap?(spec: S, at: [number, number]): [number, number] | undefined;
}

const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : NaN;
const int = (v: unknown, lo: number, hi: number) => { const n = num(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : undefined; };
const clean = (n: number) => Math.round(n * 1e6) / 1e6 || 0;
const minus = (s: string) => s.replace(/-/g, "−");
/** The renderers paint a white page behind their picture; on the board the page shows through, as with ink. */
const clear = (svg: string) => svg.replace(/^<\?xml[^>]*>\s*/, "").replace(/<rect (?:x="0" y="0" )?width="[\d.]+" height="[\d.]+" fill="(?:white|#fff|#ffffff)"\s*\/>/, "");

// ---------------------------------------------------------------------------------------------- Coordinate grid

export interface GridSpec {
  /** Axis ends in axis units; each range contains 0, where the axes cross. */
  xMin: number; xMax: number; yMin: number; yMax: number;
  /** What each 1 cm square is worth on both axes. */
  step: number;
  grid: GridSize;
  /** False draws plain 1 cm squares with no axes or numbers. */
  axes: boolean;
  origin: "O" | "0";
}
export const GRID_STEPS = [0.5, 1, 2, 5, 10] as const;
/** graph-core's own limits: up to 18 squares across and 26 down. */
export const GRID_SQUARES = { x: 18, y: 26 } as const;
/** Tim, 19 Dec 2026: square, −5 to 5 on both axes, x and y labelled (graph-core's DEFAULT_DOCUMENT). */
export const DEFAULT_GRID: GridSpec = { xMin: -5, xMax: 5, yMin: -5, yMax: 5, step: 1, grid: "1cm", axes: true, origin: "O" };
export const GRID_PRESETS: { id: string; name: string; spec: GridSpec }[] = [
  { id: "four", name: "Four quadrants", spec: DEFAULT_GRID },
  { id: "first", name: "First quadrant", spec: { ...DEFAULT_GRID, xMin: 0, xMax: 10, yMin: 0, yMax: 10 } },
  { id: "tens", name: "−10 to 10", spec: { ...DEFAULT_GRID, xMin: -10, xMax: 10, yMin: -10, yMax: 10, step: 2 } },
  { id: "sketch", name: "Sketch axes", spec: { ...DEFAULT_GRID, grid: "none" } },
  { id: "plain", name: "Plain 1 cm squares", spec: { ...DEFAULT_GRID, axes: false } },
];
const GRIDS: readonly GridSize[] = ["1cm", "5mm", "2mm", "none"];
/** Ranges snap to whole squares and always contain 0. */
export function gridSpecFrom(value: unknown): GridSpec | undefined {
  const v = record(value);
  const step = num(v.step);
  if (!(GRID_STEPS as readonly number[]).includes(step) || !GRIDS.includes(v.grid as GridSize) || typeof v.axes !== "boolean" || (v.origin !== "O" && v.origin !== "0")) return undefined;
  const squares = (low: unknown, high: unknown, most: number): [number, number] | undefined => {
    const lo = num(low), hi = num(high);
    if (Number.isNaN(lo) || Number.isNaN(hi)) return undefined;
    let neg = Math.max(0, Math.round(-Math.min(0, lo) / step)), pos = Math.max(0, Math.round(Math.max(0, hi) / step));
    if (neg + pos < 2) pos = 2 - neg;
    if (neg + pos > most) { const k = most / (neg + pos); neg = Math.floor(neg * k); pos = most - neg; }
    return [neg, pos];
  };
  const x = squares(v.xMin, v.xMax, GRID_SQUARES.x), y = squares(v.yMin, v.yMax, GRID_SQUARES.y);
  if (!x || !y) return undefined;
  const c = (n: number) => Math.round(n * 1000) / 1000 || 0;
  // A plain grid has no axes, so sketch axes (no squares) would leave nothing at all.
  const grid = v.axes === false && v.grid === "none" ? "1cm" : v.grid as GridSize;
  return { xMin: c(-x[0] * step), xMax: c(x[1] * step), yMin: c(-y[0] * step), yMax: c(y[1] * step), step, grid, axes: v.axes, origin: v.origin };
}
/** The graph-core document a grid is drawn from: no plotted objects, only the grid, axes and numbers. */
export function gridDocument(spec: GridSpec): DiagramDocumentV1 {
  const axis = (lo: number, hi: number) => ({ negativeSquares: Math.round(-lo / spec.step), positiveSquares: Math.round(hi / spec.step), unitsPerSquare: spec.step });
  return { version: 1, axes: { x: axis(spec.xMin, spec.xMax), y: axis(spec.yMin, spec.yMax) }, ...(spec.grid === "1cm" ? {} : { grid: spec.grid }), ...(spec.axes ? {} : { axesHidden: true as const }), ...(spec.origin === "0" ? { originLabel: "0" as const } : {}), objects: [] };
}
/** Half squares (Tim, 19 Dec 2026): straight lines snap to the nearest crossing or midpoint. */
const lattice = (spacing: number) => ([x, y]: [number, number]): [number, number] => [Math.round(x / spacing) * spacing, Math.round(y / spacing) * spacing];
const grid: KindDef<GridSpec> = {
  kind: "grid", name: "Coordinate grid", fallback: DEFAULT_GRID, presets: GRID_PRESETS, specFrom: gridSpecFrom,
  svg: (core, spec) => clear(core.renderDiagramSvg(gridDocument(spec))),
  size(core, spec) {
    const m = core.getExportMetrics(gridDocument(spec)), o = core.coordinateToSvg({ x: 0, y: 0 }, m.layout), mm = 10 / (m.width / m.widthCm);
    return { w: m.widthCm * 10, h: m.heightCm * 10, ox: o.x * mm, oy: o.y * mm };
  },
  describe: (g) => !g.axes ? "plain 1 cm squares" : minus(`${g.grid === "none" ? "sketch axes, " : ""}x ${g.xMin} to ${g.xMax}, y ${g.yMin} to ${g.yMax}`),
  snap: (spec, at) => spec.grid === "none" ? undefined : lattice(5)(at),
};

// ---------------------------------------------------------------------------------------------- Number line

export interface LineSpec { from: number; to: number; step: number; every: number; numbers: boolean; widthCm: number }
const LINE_STEPS = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100] as const;
const DEFAULT_LINE: LineSpec = { from: -5, to: 5, step: 1, every: 1, numbers: true, widthCm: 14 };
const lineSpecFrom = (value: unknown): LineSpec | undefined => {
  const v = record(value), from = num(v.from), to = num(v.to), step = num(v.step), widthCm = num(v.widthCm), every = int(v.every, 1, 100);
  if (![from, to, step, widthCm].every(Number.isFinite) || !(LINE_STEPS as readonly number[]).includes(step) || !every || typeof v.numbers !== "boolean") return undefined;
  const steps = (to - from) / step;
  // Whole steps from a multiple of the step, 2 to 100 of them (number-line-core's own rules).
  if (Math.abs(steps - Math.round(steps)) > 1e-6 || Math.abs(from / step - Math.round(from / step)) > 1e-6 || Math.round(steps) < 2 || Math.round(steps) > 100) return undefined;
  return { from: clean(from), to: clean(to), step, every, numbers: v.numbers, widthCm: Math.min(18, Math.max(4, Math.round(widthCm))) };
};
const line: KindDef<LineSpec> = {
  kind: "line", name: "Number line", fallback: DEFAULT_LINE,
  presets: [
    { id: "five", name: "−5 to 5", spec: DEFAULT_LINE },
    { id: "ten", name: "0 to 10", spec: { ...DEFAULT_LINE, from: 0, to: 10 } },
    { id: "twenty", name: "0 to 20", spec: { ...DEFAULT_LINE, from: 0, to: 20, every: 2, widthCm: 18 } },
    { id: "tenths", name: "0 to 1 in tenths", spec: { ...DEFAULT_LINE, from: 0, to: 1, step: 0.1 } },
    { id: "hundred", name: "0 to 100 in tens", spec: { ...DEFAULT_LINE, from: 0, to: 100, step: 10 } },
    { id: "blank", name: "No numbers", spec: { ...DEFAULT_LINE, from: 0, to: 10, numbers: false } },
  ],
  specFrom: lineSpecFrom,
  svg(core, s) {
    const n = core.numberLine;
    try {
      const doc = { axis: { minimum: String(s.from), maximum: String(s.to), step: String(s.step), labelEvery: s.every, variable: "" }, widthCm: s.widthCm };
      let e = n.create(doc);
      if (!s.numbers) e = n.create({ ...doc, teaching: { labels: Object.fromEntries(n.ticks(e.document).map(v => [n.labelKey(v), "hidden"])) } });
      return clear(n.renderSvg(e));
    } catch { return undefined; }
  },
  describe: (s) => s.numbers ? minus(`${s.from} to ${s.to}${s.step === 1 ? "" : ` in steps of ${s.step}`}`) : `no numbers, ${Math.round((s.to - s.from) / s.step)} steps`,
  fields: [
    { key: "from", label: "From", type: "number", min: -1000, max: 1000 },
    { key: "to", label: "To", type: "number", min: -1000, max: 1000 },
    { key: "step", label: "Each step", type: "select", options: LINE_STEPS.map(n => [n, String(n)] as const) },
    { key: "every", label: "Number every", type: "number", min: 1, max: 20, step: 1 },
    { key: "numbers", label: "Numbers", type: "select", options: [[true, "Shown"], [false, "None"]] },
    { key: "widthCm", label: "Length (cm)", type: "number", min: 4, max: 18, step: 1 },
  ],
};

// ---------------------------------------------------------------------------------------------- Squared and dotty paper

export interface PaperSpec { style: "squares" | "dots" | "iso"; spacing: 5 | 10; cols: number; rows: number }
const DEFAULT_PAPER: PaperSpec = { style: "squares", spacing: 10, cols: 12, rows: 10 };
const ROW = Math.sqrt(3) / 2;
const paperSpecFrom = (value: unknown): PaperSpec | undefined => {
  const v = record(value), spacing = num(v.spacing);
  if (!["squares", "dots", "iso"].includes(v.style as string) || (spacing !== 5 && spacing !== 10)) return undefined;
  const style = v.style as PaperSpec["style"], pitch = style === "iso" ? spacing * ROW : spacing;
  // At most 18 cm across and 26 cm down, as a coordinate grid.
  const cols = int(v.cols, 1, Math.floor(180 / spacing)), rows = int(v.rows, 1, Math.floor(260 / pitch));
  return cols && rows ? { style, spacing, cols, rows } : undefined;
};
const f = (n: number) => String(Math.round(n * 100) / 100);
const paper: KindDef<PaperSpec> = {
  kind: "paper", name: "Squares and dots", fallback: DEFAULT_PAPER,
  presets: [
    { id: "cm", name: "1 cm squares", spec: DEFAULT_PAPER },
    { id: "mm5", name: "5 mm squares", spec: { style: "squares", spacing: 5, cols: 24, rows: 20 } },
    { id: "dots", name: "1 cm dots", spec: { style: "dots", spacing: 10, cols: 12, rows: 10 } },
    { id: "iso", name: "Isometric dots", spec: { style: "iso", spacing: 10, cols: 12, rows: 12 } },
  ],
  specFrom: paperSpecFrom,
  svg(_core, { style, spacing: s, cols, rows }) {
    const pitch = style === "iso" ? s * ROW : s, w = cols * s, h = rows * pitch, pad = 1, art: string[] = [];
    if (style === "squares") {
      for (let i = 0; i <= cols; i++) art.push(`M${f(pad + i * s)} ${pad}V${f(pad + h)}`);
      for (let j = 0; j <= rows; j++) art.push(`M${pad} ${f(pad + j * s)}H${f(pad + w)}`);
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w + 2 * pad)}mm" height="${f(h + 2 * pad)}mm" viewBox="0 0 ${f(w + 2 * pad)} ${f(h + 2 * pad)}"><path d="${art.join("")}" fill="none" stroke="#8a96a3" stroke-width="0.25" stroke-linecap="square"/></svg>`;
    }
    for (let j = 0; j <= rows; j++) {
      const shift = style === "iso" && j % 2 ? s / 2 : 0;
      for (let i = 0; i <= cols; i++) if (pad + i * s + shift <= pad + w + 0.01) art.push(`<circle cx="${f(pad + i * s + shift)}" cy="${f(pad + j * pitch)}" r="0.5"/>`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w + 2 * pad)}mm" height="${f(h + 2 * pad)}mm" viewBox="0 0 ${f(w + 2 * pad)} ${f(h + 2 * pad)}"><g fill="#333">${art.join("")}</g></svg>`;
  },
  // Measured from the first dot or crossing, 1 mm in from the corner.
  size: (_core, { style, spacing: s, cols, rows }) => ({ w: cols * s + 2, h: rows * (style === "iso" ? s * ROW : s) + 2, ox: 1, oy: 1 }),
  describe: (p) => `${p.style === "squares" ? `${p.spacing === 10 ? "1 cm" : "5 mm"} squares` : p.style === "dots" ? `${p.spacing === 10 ? "1 cm" : "5 mm"} dots` : "isometric dots"}, ${p.cols} by ${p.rows}`,
  fields: [
    { key: "style", label: "Paper", type: "select", options: [["squares", "Squares"], ["dots", "Dots"], ["iso", "Isometric dots"]] },
    { key: "spacing", label: "Spacing", type: "select", options: [[10, "1 cm"], [5, "5 mm"]] },
    { key: "cols", label: "Across", type: "number", min: 1, max: 36, step: 1 },
    { key: "rows", label: "Down", type: "number", min: 1, max: 52, step: 1 },
  ],
  // Straight lines snap to the crossings or dots.
  snap({ style, spacing: s }, [x, y]) {
    if (style !== "iso") return lattice(s)([x, y]);
    const j = Math.round(y / (s * ROW)), shift = j % 2 ? s / 2 : 0;
    return [Math.round((x - shift) / s) * s + shift, j * s * ROW];
  },
};

// ---------------------------------------------------------------------------------------------- Table

export interface TableSpec { cols: number; rows: number; totals: boolean }
const DEFAULT_TABLE: TableSpec = { cols: 2, rows: 2, totals: true };
const table: KindDef<TableSpec> = {
  kind: "table", name: "Table", fallback: DEFAULT_TABLE,
  presets: [
    { id: "two-way", name: "Two-way table", spec: DEFAULT_TABLE },
    { id: "two-way-3", name: "Two-way, 3 by 2", spec: { cols: 3, rows: 2, totals: true } },
    { id: "three", name: "3 by 3", spec: { cols: 3, rows: 3, totals: false } },
    { id: "values", name: "Table of values", spec: { cols: 5, rows: 1, totals: false } },
  ],
  specFrom(value) {
    const v = record(value), cols = int(v.cols, 1, 5), rows = int(v.rows, 1, 5);
    return cols && rows && typeof v.totals === "boolean" ? { cols, rows, totals: v.totals } : undefined;
  },
  svg(core, s) {
    try { return clear(core.twoWayTable.renderSvg(core.twoWayTable.create(Array(s.cols).fill(""), Array(s.rows).fill(""), s.totals))); } catch { return undefined; }
  },
  describe: (s) => `${s.cols} by ${s.rows}${s.totals ? ", with totals" : ""}`,
  fields: [
    { key: "cols", label: "Columns", type: "number", min: 1, max: 5, step: 1 },
    { key: "rows", label: "Rows", type: "number", min: 1, max: 5, step: 1 },
    { key: "totals", label: "Totals", type: "select", options: [[true, "Yes"], [false, "No"]] },
  ],
};

// ---------------------------------------------------------------------------------------------- Bar model

export interface BarSpec { style: "equal" | "comparison" | "ratio"; a: number; b: number }
const DEFAULT_BAR: BarSpec = { style: "equal", a: 5, b: 3 };
const bar: KindDef<BarSpec> = {
  kind: "bar", name: "Bar model", fallback: DEFAULT_BAR,
  presets: [
    { id: "five", name: "5 equal parts", spec: DEFAULT_BAR },
    { id: "ten", name: "10 equal parts", spec: { style: "equal", a: 10, b: 3 } },
    { id: "one", name: "One bar", spec: { style: "equal", a: 1, b: 3 } },
    { id: "compare", name: "Compare 5 and 3", spec: { style: "comparison", a: 5, b: 3 } },
    { id: "ratio", name: "Ratio 3 : 5", spec: { style: "ratio", a: 3, b: 5 } },
  ],
  specFrom(value) {
    const v = record(value), a = int(v.a, 1, 24), b = int(v.b, 1, 24);
    if (!a || !b || !["equal", "comparison", "ratio"].includes(v.style as string)) return undefined;
    const style = v.style as BarSpec["style"];
    // The comparison's longer bar first; a ratio of at most 24 parts (bar-model-core's own rules).
    if (style === "comparison" && a <= b) return undefined;
    if (style === "ratio" && a + b > 24) return undefined;
    return { style, a, b };
  },
  svg(core, s) {
    const m = core.barModel;
    try {
      const e = s.style === "comparison" ? m.fresh("comparison", 5, [3, 5], true, [s.a, s.b]) : s.style === "ratio" ? m.fresh("inline-ratio", 5, [s.a, s.b]) : m.fresh("equal-sections", s.a);
      // Parts as big as the board allows: about 15 cm in all, 4 to 16 mm a part.
      const parts = s.style === "ratio" ? s.a + s.b : s.a;
      e.document.presentation.unitMm = Math.min(16, Math.max(4, Math.floor(150 / parts)));
      e.document.presentation.barHeightMm = 16;
      return clear(m.renderSvg(m.validate(e)));
    } catch { return undefined; }
  },
  describe: (s) => s.style === "equal" ? `${s.a} equal part${s.a === 1 ? "" : "s"}` : s.style === "comparison" ? `compare ${s.a} and ${s.b}` : `ratio ${s.a} : ${s.b}`,
  fields: [
    { key: "style", label: "Bars", type: "select", options: [["equal", "Equal parts"], ["comparison", "Compare two"], ["ratio", "Ratio"]] },
    { key: "a", label: "Parts (first)", type: "number", min: 1, max: 24, step: 1 },
    { key: "b", label: "Second", type: "number", min: 1, max: 24, step: 1 },
  ],
};

// ---------------------------------------------------------------------------------------------- Venn diagram

export interface VennSpec { sets: 1 | 2 | 3 }
const venn: KindDef<VennSpec> = {
  kind: "venn", name: "Venn diagram", fallback: { sets: 2 },
  presets: [
    { id: "one", name: "One set", spec: { sets: 1 } },
    { id: "two", name: "Two sets", spec: { sets: 2 } },
    { id: "three", name: "Three sets", spec: { sets: 3 } },
  ],
  specFrom(value) { const sets = record(value).sets; return sets === 1 || sets === 2 || sets === 3 ? { sets } : undefined; },
  svg(core, s) { try { return clear(core.venn.renderSvg(core.venn.create(s.sets))); } catch { return undefined; } },
  describe: (s) => `${["one set", "two sets", "three sets"][s.sets - 1]}`,
  fields: [{ key: "sets", label: "Sets", type: "select", options: [[1, "One"], [2, "Two"], [3, "Three"]] }],
};

/** In the Maths menu's order. */
export const KINDS = { grid, line, paper, table, bar, venn } as const;
export type ObjectKind = keyof typeof KINDS;
export const KIND_ORDER = Object.keys(KINDS) as ObjectKind[];
type SpecOf<K extends ObjectKind> = (typeof KINDS)[K]["fallback"];
/** One maths object's kind and settings. */
export type Thing = { [K in ObjectKind]: { kind: K; spec: SpecOf<K> } }[ObjectKind];
export const kindDef = (kind: ObjectKind) => KINDS[kind] as unknown as KindDef<Thing["spec"]>;
export const isKind = (kind: unknown): kind is ObjectKind => typeof kind === "string" && Object.prototype.hasOwnProperty.call(KINDS, kind);
/** A sound kind and spec from anything, or undefined. */
export function thingFrom(kind: unknown, spec: unknown): Thing | undefined {
  if (!isKind(kind)) return undefined;
  const sound = kindDef(kind).specFrom(spec);
  return sound ? { kind, spec: sound } as Thing : undefined;
}
export const sameThing = (a: Thing, b: Thing) => a.kind === b.kind && JSON.stringify(thingFrom(a.kind, a.spec)) === JSON.stringify(thingFrom(b.kind, b.spec));
