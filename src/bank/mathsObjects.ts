import type { DiagramDocumentV1, GridSize } from "../../packages/graph-core/src/types";
import type { Stroke } from "./annotations";

/** Page units (PDF points) in a millimetre, as annotations.ts has it (kept here so neither module needs the other first). */
const PT_PER_MM = 72 / 25.4;

/**
 * Maths objects on the board (Tim, 19 Dec 2026, docs/tools/PRESENT-MATHS-OBJECTS.md): a coordinate grid dropped from
 * the rail's Maths button is one object, drawn by graph-core exactly as the Diagram Builder draws it, at printed size.
 * It lives in the page's ink list as a stroke of kind "object", so undo, saving per class and Clear all work as for
 * ink, but the eraser never touches it. Its two points are its box's corners; `object.origin` is where its axes cross.
 *
 * Writing belongs to a grid when the stroke starts on it (`on` names the grid): it moves, copies and goes with the
 * grid. Changing a grid's settings keeps its origin where it is, so writing stays on its coordinates while the scale
 * is the same, and stays exactly as drawn when the scale changes. Nothing is ever recalculated.
 */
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
export interface MathsObject { kind: "grid"; spec: GridSpec; /** Where the axes cross, in page units. */ origin: [number, number] }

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
export const sameSpec = (a: GridSpec, b: GridSpec) => JSON.stringify(gridSpecFrom(a)) === JSON.stringify(gridSpecFrom(b));

const GRIDS: readonly GridSize[] = ["1cm", "5mm", "2mm", "none"];
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : NaN;
/** A sound spec from anything (a saved default, a record from another computer), or undefined. Ranges snap to whole squares. */
export function gridSpecFrom(value: unknown): GridSpec | undefined {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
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
  const clean = (n: number) => Math.round(n * 1000) / 1000 || 0;
  // A plain grid has no axes, so sketch axes (no squares) would leave nothing at all.
  const grid = v.axes === false && v.grid === "none" ? "1cm" : v.grid as GridSize;
  return { xMin: clean(-x[0] * step), xMax: clean(x[1] * step), yMin: clean(-y[0] * step), yMax: clean(y[1] * step), step, grid, axes: v.axes, origin: v.origin };
}

/** The graph-core document a grid is drawn from: no plotted objects, only the grid, axes and numbers. */
export function gridDocument(spec: GridSpec): DiagramDocumentV1 {
  const axis = (lo: number, hi: number) => ({ negativeSquares: Math.round(-lo / spec.step), positiveSquares: Math.round(hi / spec.step), unitsPerSquare: spec.step });
  return { version: 1, axes: { x: axis(spec.xMin, spec.xMax), y: axis(spec.yMin, spec.yMax) }, ...(spec.grid === "1cm" ? {} : { grid: spec.grid }), ...(spec.axes ? {} : { axesHidden: true as const }), ...(spec.origin === "0" ? { originLabel: "0" as const } : {}), objects: [] };
}

type GraphCore = typeof import("./graphCoreLazy");
let corePromise: Promise<GraphCore | undefined> | undefined, core: GraphCore | undefined;
/** graph-core is loaded the first time a grid is needed, so pages without grids stay light. A failed load (a network
 *  blip) is tried again next time, and grids show as frames meanwhile. */
export function loadGraphCore(): Promise<GraphCore | undefined> {
  corePromise ??= import("./graphCoreLazy").then(m => (core = m)).catch((error: unknown) => {
    corePromise = undefined;
    console.warn("Coordinate grids could not load", error);
    return undefined;
  });
  return corePromise;
}
export const graphCore = () => core;

/** A grid's size and where its axes cross, in millimetres from its top-left corner. */
export interface GridGeometry { w: number; h: number; ox: number; oy: number }
const sizes = new Map<string, GridGeometry>(), images = new Map<string, string>();
export function gridSize(c: GraphCore, spec: GridSpec): GridGeometry {
  const key = JSON.stringify(spec), known = sizes.get(key);
  if (known) return known;
  const m = c.getExportMetrics(gridDocument(spec)), o = c.coordinateToSvg({ x: 0, y: 0 }, m.layout), mm = 10 / (m.width / m.widthCm);
  const size = { w: m.widthCm * 10, h: m.heightCm * 10, ox: o.x * mm, oy: o.y * mm };
  sizes.set(key, size);
  return size;
}
/** The grid as graph-core draws it, as an image for the ink layer. */
export function gridImage(c: GraphCore, spec: GridSpec): string {
  const key = JSON.stringify(spec), known = images.get(key);
  if (known) return known;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(c.renderDiagramSvg(gridDocument(spec)).replace(/^<\?xml[^>]*>\s*/, ""))}`;
  images.set(key, url);
  return url;
}

const finitePair = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
/** A maths object with its box (two corners) and settings; anything else on the layer is writing. */
export const isObject = (s: Stroke) => s.kind === "object" && !!s.object && s.points.length === 2 && s.points.every(finitePair) && finitePair(s.object.origin);
/** The page ink without the objects, for everything that only deals with writing. */
export const inkOnly = (strokes: Stroke[]) => strokes.some(isObject) ? strokes.filter(s => !isObject(s)) : strokes;

let made = 0;
const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}-${made++}`;

/** A grid stroke placed so its axes cross at `origin` (page units). */
export function gridStroke(size: GridGeometry, spec: GridSpec, origin: [number, number], id = newId("o")): Stroke {
  const k = PT_PER_MM, x = origin[0] - size.ox * k, y = origin[1] - size.oy * k;
  return { id, kind: "object", colour: "#000000", size: 0, scale: 1, points: [[x, y], [x + size.w * k, y + size.h * k]], object: { kind: "grid", spec, origin } };
}
/** A new grid centred on a point, kept on the page where it fits. */
export function placeGrid(size: GridGeometry, spec: GridSpec, centre: [number, number], page: { width: number; height: number }): Stroke {
  const k = PT_PER_MM, w = size.w * k, h = size.h * k;
  const fit = (c: number, half: number, span: number) => span < 2 * half ? span / 2 : Math.max(half, Math.min(span - half, c));
  const cx = fit(centre[0], w / 2, page.width), cy = fit(centre[1], h / 2, page.height);
  return gridStroke(size, spec, [cx - w / 2 + size.ox * k, cy - h / 2 + size.oy * k]);
}
/** The grid with new settings, its axes still crossing at the same place, so its writing keeps its coordinates. */
export function respec(stroke: Stroke, size: GridGeometry, spec: GridSpec): Stroke {
  return stroke.object ? gridStroke(size, spec, stroke.object.origin, stroke.id) : stroke;
}

const inBox = (s: Stroke, [x, y]: [number, number]) => {
  const [[x0, y0], [x1, y1]] = s.points;
  return x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && y >= Math.min(y0, y1) && y <= Math.max(y0, y1);
};
/** The top object under a point (the last placed wins). */
export function objectAt(strokes: Stroke[], point: [number, number]): Stroke | undefined {
  for (let i = strokes.length - 1; i >= 0; i--) if (isObject(strokes[i]) && inBox(strokes[i], point)) return strokes[i];
  return undefined;
}
/** Writing that starts on a grid belongs to it (Tim, 19 Dec 2026). */
export function bind(strokes: Stroke[], stroke: Stroke): Stroke {
  if (isObject(stroke) || !stroke.points.length) return stroke;
  const on = objectAt(strokes, stroke.points[0])?.id;
  if (on === stroke.on) return stroke;
  if (on) return { ...stroke, on };
  const rest = { ...stroke };
  delete rest.on;
  return rest;
}
/** After ink is moved on its own, each stroke belongs to whatever grid it now starts on. */
export function rebind(strokes: Stroke[], ids: ReadonlySet<string>): Stroke[] {
  if (!strokes.some(isObject)) return strokes;
  let changed = false;
  const next = strokes.map(s => { if (!ids.has(s.id) || isObject(s)) return s; const b = bind(strokes.filter(o => o.id !== s.id), s); if (b !== s) changed = true; return b; });
  return changed ? next : strokes;
}
/** A chosen grid takes its writing with it. */
export function withBound(strokes: Stroke[], ids: Iterable<string>): Set<string> {
  const chosen = new Set(ids), grids = new Set(strokes.filter(s => isObject(s) && chosen.has(s.id)).map(s => s.id));
  if (grids.size) for (const s of strokes) if (s.on && grids.has(s.on)) chosen.add(s.id);
  return chosen;
}
/** Clear: the writing goes and the grids stay; with only grids left, Clear takes them too. */
export function cleared(strokes: Stroke[]): Stroke[] {
  const grids = strokes.filter(isObject);
  return grids.length === strokes.length ? [] : grids;
}
/** The grid's card: rub out everything written on it. */
export const clearWriting = (strokes: Stroke[], id: string) => strokes.filter(s => s.on !== id);
/** The grid's card: take it off the board with its writing. */
export const deleteObject = (strokes: Stroke[], id: string) => strokes.filter(s => s.id !== id && s.on !== id);

/** Copies of these strokes moved by (dx, dy), with new ids; a copied grid's writing belongs to the copy. */
export function copies(strokes: Stroke[], dx: number, dy: number): Stroke[] {
  const ids = new Map(strokes.map(s => [s.id, newId(isObject(s) ? "o" : "s")])), groups = new Map<string, string>();
  return strokes.map(s => {
    const move = ([x, y]: [number, number]): [number, number] => [x + dx, y + dy];
    const group = s.group ? (groups.get(s.group) ?? groups.set(s.group, newId("g")).get(s.group)) : undefined;
    const on = s.on && ids.get(s.on);
    const rest = { ...s };
    delete rest.on;
    return { ...rest, id: ids.get(s.id)!, points: s.points.map(move), ...(group ? { group } : {}), ...(on ? { on } : {}),
      ...(s.shape ? { shape: { ...s.shape, v: s.shape.v.map(move) } } : {}), ...(s.object ? { object: { ...s.object, origin: move(s.object.origin) } } : {}) };
  });
}
/** Copy on a grid's card: beside it if the page has room, else below, else a little down and across. */
export function besideOffset(grid: Stroke, page: { width: number; height: number }): [number, number] {
  const [[x0, y0], [x1, y1]] = grid.points, w = x1 - x0, h = y1 - y0, gap = 5 * PT_PER_MM;
  if (x1 + gap + w <= page.width) return [w + gap, 0];
  if (y1 + gap + h <= page.height) return [0, h + gap];
  return [10 * PT_PER_MM, 10 * PT_PER_MM];
}

/** The objects among these ids, with the writing that goes with them, moved back onto the page where they have run
 *  off it (a copy, a paste, a wider range). An object bigger than the page keeps its top-left corner on it. */
export function keepOnPage(strokes: Stroke[], ids: ReadonlySet<string>, page: { width: number; height: number }): Stroke[] {
  const boxes = strokes.filter(s => ids.has(s.id) && isObject(s)).map(s => s.points);
  if (!boxes.length) return strokes;
  const xs = boxes.flatMap(b => b.map(p => p[0])), ys = boxes.flatMap(b => b.map(p => p[1]));
  const shift = (lo: number, hi: number, span: number) => lo < 0 ? -lo : hi > span ? Math.max(span - hi, -lo) : 0;
  const dx = shift(Math.min(...xs), Math.max(...xs), page.width), dy = shift(Math.min(...ys), Math.max(...ys), page.height);
  if (!dx && !dy) return strokes;
  const moving = new Set([...ids, ...strokes.filter(s => s.on && ids.has(s.on)).map(s => s.id)]);
  const move = ([x, y]: [number, number]): [number, number] => [x + dx, y + dy];
  return strokes.map(s => !moving.has(s.id) ? s : { ...s, points: s.points.map(move),
    ...(s.shape ? { shape: { ...s.shape, v: s.shape.v.map(move) } } : {}), ...(s.object ? { object: { ...s.object, origin: move(s.object.origin) } } : {}) });
}

/** Half squares (Tim, 19 Dec 2026): straight lines on a grid snap to the nearest crossing or midpoint within 2 mm. */
const HALF = 5, SNAP_MM = 2;
export function gridSnap(strokes: Stroke[], point: [number, number]): [number, number] {
  const grid = objectAt(strokes, point);
  if (!grid?.object || grid.object.spec.grid === "none") return point;
  const k = PT_PER_MM, [ox, oy] = grid.object.origin, mx = (point[0] - ox) / k, my = (point[1] - oy) / k;
  const sx = Math.round(mx / HALF) * HALF, sy = Math.round(my / HALF) * HALF;
  return Math.hypot(mx - sx, my - sy) <= SNAP_MM ? [ox + sx * k, oy + sy * k] : point;
}

/** Sent by the rail's Maths button: the page in the middle of the view drops this grid there. */
export const MATHS_EVENT = "qb-maths-object";
export interface MathsDrop { spec: GridSpec; x: number; y: number }
/** Sent by a grid's card: "Use as my default" (the pen keeps it with the pens). */
export const GRID_DEFAULT_EVENT = "qb-grid-default";
