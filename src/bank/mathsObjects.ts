import type { Stroke } from "./annotations";
import { isKind, kindDef, thingFrom, type Geometry, type MathsCore, type Thing } from "./mathsKinds";

export { DEFAULT_GRID, GRID_PRESETS, GRID_SQUARES, GRID_STEPS, gridDocument, gridSpecFrom, KIND_ORDER, KINDS, isKind, kindDef, sameThing, thingFrom } from "./mathsKinds";
export type { Field, FieldValue, Geometry, GridSpec, KindDef, MathsCore, ObjectKind, Thing } from "./mathsKinds";

/** Page units (PDF points) in a millimetre, as annotations.ts has it (kept here so neither module needs the other first). */
const PT_PER_MM = 72 / 25.4;

/**
 * Maths objects on the board (Tim, 19-20 Dec 2026, docs/tools/PRESENT-MATHS-OBJECTS.md): a coordinate grid, number
 * line, squared or dotty paper, table, bar model or Venn diagram dropped from the rail's Maths button is one object,
 * drawn by the Diagram Builder's renderer at printed size (src/bank/mathsKinds.ts). It lives in the page's ink list as
 * a stroke of kind "object", so undo, saving per class and Clear all work as for ink, but the eraser never touches
 * it. Its two points are its box's corners; `object.origin` is the point its writing is measured from (a grid's
 * axes crossing; otherwise its top-left).
 *
 * Writing belongs to an object when the stroke starts on it (`on` names the object): it moves, copies and goes with
 * the object. Changing an object's settings keeps its origin where it is, so writing stays exactly as drawn.
 * Nothing is ever recalculated.
 */
export type MathsObject = Thing & { /** Where its writing is measured from, in page units. */ origin: [number, number] };

let corePromise: Promise<MathsCore | undefined> | undefined, core: MathsCore | undefined;
/** The renderers load the first time an object is needed, so pages without them stay light. A failed load (a
 *  network blip) is tried again next time, and objects show as frames meanwhile. */
export function loadMathsCore(): Promise<MathsCore | undefined> {
  corePromise ??= import("./mathsCoreLazy").then(m => (core = m)).catch((error: unknown) => {
    corePromise = undefined;
    console.warn("Maths objects could not load", error);
    return undefined;
  });
  return corePromise;
}
export const mathsCore = () => core;

const sizes = new Map<string, Geometry>(), images = new Map<string, string | undefined>();
const keyOf = (thing: Thing) => `${thing.kind}:${JSON.stringify(thing.spec)}`;
/** The object's picture as an image for the ink layer, or undefined if it cannot be drawn. */
export function objectImage(c: MathsCore, thing: Thing): string | undefined {
  const key = keyOf(thing);
  if (images.has(key)) return images.get(key);
  const svg = kindDef(thing.kind).svg(c, thing.spec), url = svg && `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  images.set(key, url);
  return url;
}
/** A sound object that its renderer can also draw (some checks, such as labels crowding at a print width, belong to
 * the renderer alone); before the renderers load, a sound spec is enough. */
export function drawable(kind: unknown, spec: unknown): Thing | undefined {
  const thing = thingFrom(kind, spec), c = core;
  return thing && (!c || objectImage(c, thing)) ? thing : undefined;
}
const LENGTH = /^([\d.]+)(mm|cm)$/;
const mm = (v: string | undefined) => { const m = v && LENGTH.exec(v); return m ? Number(m[1]) * (m[2] === "cm" ? 10 : 1) : 40; };
/** Its printed size and measuring point, in millimetres from its top-left corner. */
export function objectSize(c: MathsCore, thing: Thing): Geometry {
  const key = keyOf(thing), known = sizes.get(key);
  if (known) return known;
  const def = kindDef(thing.kind);
  let size: Geometry;
  if (def.size) size = def.size(c, thing.spec);
  else {
    const svg = def.svg(c, thing.spec) ?? "";
    size = { w: mm(/<svg[^>]* width="([^"]+)"/.exec(svg)?.[1]), h: mm(/<svg[^>]* height="([^"]+)"/.exec(svg)?.[1]), ox: 0, oy: 0 };
  }
  sizes.set(key, size);
  return size;
}
/** The object's kind and settings, if it is a sound object. */
export const thingOf = (stroke: Stroke): Thing | undefined => stroke.object && thingFrom(stroke.object.kind, stroke.object.spec);

const finitePair = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
/** A maths object with its box (two corners) and settings; anything else on the layer is writing. */
export const isObject = (s: Stroke) => s.kind === "object" && !!s.object && isKind(s.object.kind) && s.points.length === 2 && s.points.every(finitePair) && finitePair(s.object.origin);
/** The page ink without the objects, for everything that only deals with writing. */
export const inkOnly = (strokes: Stroke[]) => strokes.some(isObject) ? strokes.filter(s => !isObject(s)) : strokes;

let made = 0;
const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}-${made++}`;

/** An object stroke placed so its measuring point is at `origin` (page units). */
export function objectStroke(size: Geometry, thing: Thing, origin: [number, number], id = newId("o")): Stroke {
  const k = PT_PER_MM, x = origin[0] - size.ox * k, y = origin[1] - size.oy * k;
  return { id, kind: "object", colour: "#000000", size: 0, scale: 1, points: [[x, y], [x + size.w * k, y + size.h * k]], object: { ...thing, origin } as MathsObject };
}
/** A new object centred on a point, kept on the page where it fits. */
export function placeObject(size: Geometry, thing: Thing, centre: [number, number], page: { width: number; height: number }): Stroke {
  const k = PT_PER_MM, w = size.w * k, h = size.h * k;
  const fit = (c: number, half: number, span: number) => span < 2 * half ? span / 2 : Math.max(half, Math.min(span - half, c));
  const cx = fit(centre[0], w / 2, page.width), cy = fit(centre[1], h / 2, page.height);
  return objectStroke(size, thing, [cx - w / 2 + size.ox * k, cy - h / 2 + size.oy * k]);
}
/** The object with new settings, its measuring point where it was, so its writing stays as drawn. */
export function respec(stroke: Stroke, size: Geometry, thing: Thing): Stroke {
  return stroke.object ? objectStroke(size, thing, stroke.object.origin, stroke.id) : stroke;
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
/** A chosen object takes its writing with it. */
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

/** Straight lines snap to an object's points (a grid's half squares, paper's crossings and dots) within 2 mm. */
const SNAP_MM = 2;
export function objectSnap(strokes: Stroke[], point: [number, number]): [number, number] {
  const found = objectAt(strokes, point), thing = found && thingOf(found), snap = thing && kindDef(thing.kind).snap;
  if (!found?.object || !thing || !snap) return point;
  const k = PT_PER_MM, [ox, oy] = found.object.origin, mx = (point[0] - ox) / k, my = (point[1] - oy) / k;
  const to = snap(thing.spec, [mx, my]);
  return to && Math.hypot(mx - to[0], my - to[1]) <= SNAP_MM ? [ox + to[0] * k, oy + to[1] * k] : point;
}

/** Sent by the rail's Maths button: the page in the middle of the view drops this object there. */
export const MATHS_EVENT = "qb-maths-object";
export type MathsDrop = Thing & { x: number; y: number };
/** Sent by an object's card: "Use as my default" (the pen keeps it with the pens). */
export const MATHS_DEFAULT_EVENT = "qb-maths-default";
