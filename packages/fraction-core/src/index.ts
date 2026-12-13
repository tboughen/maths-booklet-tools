/**
 * Fraction shapes: shapes cut into equal parts with some parts shaded, for "what fraction is shaded?", "shade 3/5 of
 * the shape", "what percentage is shaded?" and "half of a set" questions (Entry Level fractions, Y7 NP4-NP6).
 * Edexcel draws them in grey on white: a regular decagon cut into 10 triangles from its centre (June 2023 1F Q2),
 * a 4 by 5 grid of squares to shade 1/5 of (Mock Set 6 2F Q3), a rectangle of squares (Nov 2023 3F Q4), a hundred
 * square for percentages.
 *
 * - An item is a shape (a circle cut into sectors, a regular polygon cut into triangles from its centre, or a
 *   rectangle cut into rows and columns of equal parts: a bar, a strip or a grid) or a group of objects.
 * - Each part (sector, triangle, cell, object) is shaded grey, left white, or holds hidden shading: the answer, drawn
 *   only on the answers copy (in the answer colour). Nothing is ever counted, simplified or shaded by the tool.
 * - Each item has a label under it: {text, show}. Empty text is a pupil blank (a dotted line); hidden keeps a saved
 *   answer for the answers copy; "omit" prints nothing.
 * - Sizes are print sizes in millimetres and are never shrunk.
 */
import { z } from "zod";
import { sha256Hex, toBase64Url } from "../../envelope-core/src/index";
import { aboutShape } from "../../envelope-core/src/about";
import { boldLines, LINE_WEIGHTS } from "../../envelope-core/src/house-style";
import { glyphAdvance } from "../../ratio-table-core/src/font-metrics";

/** The renderer version every new fraction shapes envelope carries. */
export const RENDERER_VERSION = "fraction-shapes-1" as const;

export const MAX_ITEMS = 8;
export const MAX_TEXT = 16;
export const ANSWER_COLOUR = "#cc0000";
export const SHADE = "#bdbdbd";
export const FONT = (11 * 25.4) / 72;
export const FAMILY = "STIX Two Text,serif";
/** The widest row before the next item starts a new row: an A4 page inside its margins. */
export const ROW_MM = 180;
export const PRINT_MM = 270;
/** A circle's or polygon's width, in millimetres. */
export const ROUND_MM = { min: 20, max: 80, default: 40 } as const;
/** One cell of a rectangle, in millimetres. */
export const CELL_MM = { min: 4, max: 30, default: 10 } as const;
/** One object, in millimetres. */
export const OBJECT_MM = { min: 6, max: 20, default: 10 } as const;
export const MAX_PARTS = 144;
export const OBJECTS = ["circle", "square", "triangle", "star"] as const;
export type ObjectKind = (typeof OBJECTS)[number];

/** "omit" (Leave out) keeps the value but prints nothing in either copy, not even a blank. */
const show = z.enum(["show", "hidden", "omit"]);
export const valueSchema = z.object({ text: z.string().max(MAX_TEXT), show }).strict();
const id = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
/** Part numbers, from 0: sectors and triangles clockwise from the top, cells and objects along each row from the top left. */
const parts = z.array(z.number().int().min(0).max(MAX_PARTS - 1)).max(MAX_PARTS);

export const circleSchema = z
  .object({ id, type: z.literal("circle"), parts: z.number().int().min(2).max(24), sizeMm: z.number().min(ROUND_MM.min).max(ROUND_MM.max), shaded: parts, answer: parts, label: valueSchema })
  .strict();
export const polygonSchema = z
  .object({
    id,
    type: z.literal("polygon"),
    /** Sides; the polygon is cut into this many equal triangles from its centre. */
    sides: z.number().int().min(3).max(12),
    sizeMm: z.number().min(ROUND_MM.min).max(ROUND_MM.max),
    shaded: parts,
    answer: parts,
    label: valueSchema,
  })
  .strict();
export const rectangleSchema = z
  .object({
    id,
    type: z.literal("rectangle"),
    columns: z.number().int().min(1).max(12),
    rows: z.number().int().min(1).max(12),
    /** One cell's width and height in millimetres (a bar's cells can be long and thin). */
    cellMm: z.object({ w: z.number().min(CELL_MM.min).max(CELL_MM.max), h: z.number().min(CELL_MM.min).max(CELL_MM.max) }).strict(),
    shaded: parts,
    answer: parts,
    label: valueSchema,
  })
  .strict();
export const objectsSchema = z
  .object({
    id,
    type: z.literal("objects"),
    object: z.enum(OBJECTS),
    count: z.number().int().min(1).max(30),
    /** Objects in each row of the group (1-10). */
    perRow: z.number().int().min(1).max(10),
    sizeMm: z.number().min(OBJECT_MM.min).max(OBJECT_MM.max),
    shaded: parts,
    answer: parts,
    label: valueSchema,
  })
  .strict();
export const itemSchema = z.discriminatedUnion("type", [circleSchema, polygonSchema, rectangleSchema, objectsSchema]);
export const documentSchema = z
  .object({
    items: z.array(itemSchema).min(1).max(MAX_ITEMS),
    /** A, B, C ... under each item. */
    letters: z.boolean(),
    /** Items in each row, 1-8. Left out, a row fills the page width. */
    perRow: z.number().int().min(1).max(8).optional(),
    /** Bold lines (U111). Normal lines are the default and are never saved. */
    lines: z
      .enum(LINE_WEIGHTS)
      .transform((v) => (v === "bold" ? v : undefined))
      .optional(),
  })
  .strict();
export const envelopeSchema = z
  .object({
    kind: z.literal("fraction-shapes"),
    schemaVersion: z.literal(1),
    rendererVersion: z.literal(RENDERER_VERSION),
    document: documentSchema,
    ...aboutShape,
  })
  .strict();
export type Envelope = z.infer<typeof envelopeSchema>;
export type FractionDocument = Envelope["document"];
export type Item = FractionDocument["items"][number];
export type Value = Item["label"];
export type PartState = "white" | "shaded" | "answer";

export const value = (text = "", visibility: Value["show"] = "show"): Value => ({ text, show: visibility });
/** How many equal parts an item has. */
export const partCount = (i: Item) => (i.type === "circle" ? i.parts : i.type === "polygon" ? i.sides : i.type === "rectangle" ? i.columns * i.rows : i.count);
export const ITEM_NAMES: Record<Item["type"], string> = { circle: "Circle", polygon: "Polygon", rectangle: "Rectangle or grid", objects: "Group of objects" };
const POLYGON_NAMES: Record<number, string> = {
  3: "triangle",
  4: "square",
  5: "pentagon",
  6: "hexagon",
  7: "heptagon",
  8: "octagon",
  9: "nonagon",
  10: "decagon",
  11: "hendecagon",
  12: "dodecagon",
};
export const polygonName = (sides: number) => POLYGON_NAMES[sides] ?? `${sides}-sided polygon`;

/* ---------- Validation ---------- */

const tidy = (t: string) => t.trim().replace(/\s+/g, " ");
export function validate(input: unknown): Envelope {
  const parsed = envelopeSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0],
      path = issue?.path ?? [];
    const leaf = path.at(-1),
      size = issue?.code === "too_small" || issue?.code === "too_big";
    if (leaf === "text") throw Error(`Use at most ${MAX_TEXT} characters in each label.`);
    if (leaf === "id") throw Error("Item IDs are short lower-case names such as f1.");
    if (leaf === "parts" && size) throw Error("A circle has 2 to 24 equal parts.");
    if (leaf === "sides") throw Error("A polygon has 3 to 12 sides.");
    if (leaf === "columns" || leaf === "rows") throw Error("A rectangle has 1 to 12 columns and 1 to 12 rows.");
    if (leaf === "w" || leaf === "h") throw Error(`A cell is ${CELL_MM.min} to ${CELL_MM.max} mm wide and tall.`);
    if (leaf === "count") throw Error("A group has 1 to 30 objects.");
    if (leaf === "object") throw Error(`An object is one of ${OBJECTS.join(", ")}.`);
    if (leaf === "sizeMm") throw Error(`A circle or polygon is ${ROUND_MM.min} to ${ROUND_MM.max} mm across; an object ${OBJECT_MM.min} to ${OBJECT_MM.max} mm.`);
    if (leaf === "perRow") throw Error("A row holds 1 to 8 items, and a group 1 to 10 objects.");
    if (leaf === "items" && size) throw Error(`Use 1 to ${MAX_ITEMS} shapes.`);
    if (path.includes("shaded") || path.includes("answer")) throw Error("Shaded parts are numbered from 0, each part once.");
    throw Error("This is not a supported fraction shapes file (version 1 is supported).");
  }
  const e = parsed.data;
  const ids = new Set<string>();
  for (const i of e.document.items) {
    if (ids.has(i.id)) throw Error(`The item ID ${i.id} appears twice.`);
    ids.add(i.id);
    const n = partCount(i);
    if (n > MAX_PARTS) throw Error(`A shape has at most ${MAX_PARTS} parts.`);
    if (i.type === "objects" && i.perRow > i.count) i.perRow = i.count;
    for (const list of [i.shaded, i.answer]) {
      if (new Set(list).size !== list.length) throw Error("Each part is shaded once.");
      if (list.some((p) => p >= n)) throw Error(`This shape has parts 0 to ${n - 1}; a shaded part is outside it.`);
    }
    if (i.shaded.some((p) => i.answer.includes(p))) throw Error("A part is either shaded or hidden shading (an answer), not both.");
    i.shaded.sort((a, b) => a - b);
    i.answer.sort((a, b) => a - b);
    i.label.text = tidy(i.label.text);
    if (!i.label.text && i.label.show === "hidden") throw Error("A blank cannot hold a hidden answer. Enter the answer, then hide it.");
  }
  return e;
}
export const canonical = (e: Envelope) => JSON.stringify(validate(e));
export function parseFile(text: string) {
  if (text.length > 60000) throw Error("This editable file is too large.");
  return validate(JSON.parse(text));
}
export async function hash(e: Envelope) {
  return sha256Hex(canonical(e));
}
export const hasHidden = (e: Envelope) => e.document.items.some((i) => i.answer.length > 0 || (i.label.show === "hidden" && !!i.label.text));

/* ---------- Building ---------- */

const base = { shaded: [] as number[], answer: [] as number[], label: value("", "omit") };
export const newCircle = (itemId: string, n = 4): Item => ({ id: itemId, type: "circle", parts: n, sizeMm: ROUND_MM.default, ...structuredClone(base) });
export const newPolygon = (itemId: string, sides = 6): Item => ({ id: itemId, type: "polygon", sides, sizeMm: ROUND_MM.default, ...structuredClone(base) });
export const newRectangle = (itemId: string, columns = 4, rows = 1): Item => ({
  id: itemId,
  type: "rectangle",
  columns,
  rows,
  cellMm: rows === 1 && columns <= 8 ? { w: 16, h: 12 } : { w: CELL_MM.default, h: CELL_MM.default },
  ...structuredClone(base),
});
export const newObjects = (itemId: string, count = 6, object: ObjectKind = "circle"): Item => ({
  id: itemId,
  type: "objects",
  object,
  count,
  perRow: Math.min(count, 6),
  sizeMm: OBJECT_MM.default,
  ...structuredClone(base),
});
export function documentOf(items: Item[], extra: Partial<FractionDocument> = {}): FractionDocument {
  return { items, letters: false, ...extra };
}
/** A circle in quarters with one shaded, and a blank for pupils to write the fraction. */
export function create(): Envelope {
  const c = { ...newCircle("f1", 4), shaded: [0], label: value() };
  return validate({ kind: "fraction-shapes", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: documentOf([c]) });
}
const clone = (e: Envelope) => structuredClone(e);
export function itemOf(d: FractionDocument, itemId: string): Item {
  const i = d.items.find((x) => x.id === itemId);
  if (!i) throw Error(`There is no item ${itemId}.`);
  return i;
}
export function freshItemId(d: FractionDocument) {
  let k = 1;
  while (d.items.some((i) => i.id === `f${k}`)) k++;
  return `f${k}`;
}
/** Sets a label's text and visibility. Hiding an empty label is refused. */
export function setLabel(e: Envelope, itemId: string, change: { text?: string; show?: Value["show"] }): Envelope {
  const n = clone(e),
    v = itemOf(n.document, itemId).label;
  if (change.text !== undefined) v.text = change.text.trim();
  if (!v.text && change.show === "hidden") throw Error("A blank cannot hold a hidden answer. Enter the answer, then hide it.");
  v.show = change.show ?? (!v.text && v.show === "hidden" ? "show" : v.show);
  return validate(n);
}
/** The state of one part: shaded, white or hidden shading. */
export const partState = (i: Item, part: number): PartState => (i.shaded.includes(part) ? "shaded" : i.answer.includes(part) ? "answer" : "white");
/** Sets the state of some parts of one item. */
export function setParts(e: Envelope, itemId: string, partNumbers: number[], state: PartState): Envelope {
  const n = clone(e),
    i = itemOf(n.document, itemId),
    count = partCount(i);
  for (const p of partNumbers) if (!Number.isInteger(p) || p < 0 || p >= count) throw Error(`This shape has parts 0 to ${count - 1}.`);
  i.shaded = i.shaded.filter((p) => !partNumbers.includes(p));
  i.answer = i.answer.filter((p) => !partNumbers.includes(p));
  if (state === "shaded") i.shaded.push(...partNumbers);
  if (state === "answer") i.answer.push(...partNumbers);
  return validate(n);
}
/** The next state when a part is clicked: white, then shaded (or hidden shading when `answer`), then white. */
export const nextState = (s: PartState, answer: boolean): PartState => (s !== "white" ? "white" : answer ? "answer" : "shaded");
/** Changes one item's settings (not its ID or type); shading outside a smaller shape is dropped. */
export function updateItem(e: Envelope, itemId: string, update: (i: Item) => void): Envelope {
  const n = clone(e),
    i = itemOf(n.document, itemId),
    { id: keep, type } = i;
  update(i);
  if (i.id !== keep || i.type !== type) throw Error("An item keeps its ID and type.");
  const count = partCount(i);
  i.shaded = i.shaded.filter((p) => p < count);
  i.answer = i.answer.filter((p) => p < count);
  return validate(n);
}
export function replaceItem(e: Envelope, itemId: string, next: Item): Envelope {
  const n = clone(e),
    at = n.document.items.findIndex((i) => i.id === itemId);
  if (at < 0) throw Error(`There is no item ${itemId}.`);
  n.document.items[at] = { ...structuredClone(next), id: itemId } as Item;
  return validate(n);
}
/** Adds an item at the end, or after `after`. */
export function addItem(e: Envelope, next: Item, after?: string): Envelope {
  const n = clone(e),
    d = n.document;
  if (d.items.length >= MAX_ITEMS) throw Error(`Use at most ${MAX_ITEMS} shapes.`);
  if (after !== undefined) itemOf(d, after);
  const at = after === undefined ? d.items.length : d.items.findIndex((i) => i.id === after) + 1;
  d.items.splice(at, 0, { ...structuredClone(next), id: freshItemId(d) } as Item);
  return validate(n);
}
export function removeItem(e: Envelope, itemId: string): Envelope {
  const n = clone(e),
    d = n.document;
  if (d.items.length <= 1) throw Error("A diagram needs at least one shape.");
  itemOf(d, itemId);
  d.items = d.items.filter((i) => i.id !== itemId);
  return validate(n);
}
export function moveItem(e: Envelope, itemId: string, by: -1 | 1): Envelope {
  const n = clone(e),
    d = n.document,
    at = d.items.findIndex((i) => i.id === itemId);
  if (at < 0) throw Error(`There is no item ${itemId}.`);
  const to = at + by;
  if (to < 0 || to >= d.items.length) return e;
  [d.items[at], d.items[to]] = [d.items[to], d.items[at]];
  return validate(n);
}
export function setDocument(e: Envelope, change: Partial<Omit<FractionDocument, "items">>): Envelope {
  const n = clone(e);
  Object.assign(n.document, change);
  for (const k of ["perRow", "lines"] as const) if (k in change && change[k] === undefined) delete n.document[k];
  return validate(n);
}

/* ---------- Views ---------- */

const REVEALED = new WeakSet<object>();
/**
 * The answers copy: hidden labels print, and hidden shading is drawn; with `mark` both print in the answer colour.
 * Without `mark` (a worked copy the teacher edits on) hidden shading becomes ordinary shading.
 */
export function forView(e: Envelope, view: "pupil" | "answer", mark = false): Envelope {
  if (view === "pupil") return e;
  const n = clone(e);
  for (const i of n.document.items) {
    if (i.label.show === "hidden" && i.label.text) {
      if (mark) REVEALED.add(i.label);
      i.label.show = "show";
    }
    if (mark) {
      if (i.answer.length) REVEALED.add(i);
    } else {
      i.shaded = [...i.shaded, ...i.answer].sort((a, b) => a - b);
      i.answer = [];
    }
  }
  return n;
}
const printed = (v: Value) => (v.show === "show" ? v.text : "");
const labelInk = (v: Value) => (REVEALED.has(v) ? ANSWER_COLOUR : "black");

/* ---------- Geometry ---------- */

const num = (v: number) => String(Math.round(v * 1000) / 1000);
const escText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const EXTRA: Record<string, number> = { "%": 0.83, "/": 0.28 };
/** Width of upright STIX Two text in millimetres. */
export const textWidth = (t: string, size = FONT) => [...t].reduce((a, c) => a + (EXTRA[c] ?? glyphAdvance(c)), 0) * size;
type Pt = [number, number];
/** A part's outline (in millimetres from the item's top left), for drawing and for clicking. */
export type PartShape = { part: number; d: string; centre: Pt };

const polar = (cx: number, cy: number, r: number, deg: number): Pt => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
/** A regular polygon's corners, a flat bottom edge (corner at the top when the sides are odd), clockwise. */
function polygonCorners(sides: number, r: number, cx: number, cy: number): Pt[] {
  const start = -90 + (sides % 2 === 0 ? 180 / sides : 0);
  return Array.from({ length: sides }, (_, k) => polar(cx, cy, r, start + (360 * k) / sides));
}
/** A regular polygon's height when its width is `w` (polygons are sized by width). */
function polygonBox(sides: number, w: number) {
  const unit = polygonCorners(sides, 1, 0, 0),
    xs = unit.map((p) => p[0]),
    ys = unit.map((p) => p[1]);
  const r = w / (Math.max(...xs) - Math.min(...xs));
  return { r, h: (Math.max(...ys) - Math.min(...ys)) * r, cx: -Math.min(...xs) * r, cy: -Math.min(...ys) * r };
}
const path = (pts: Pt[]) => `M${pts.map((p) => `${num(p[0])} ${num(p[1])}`).join("L")}Z`;
const objectGap = (i: Extract<Item, { type: "objects" }>) => Math.max(2, i.sizeMm * 0.35);

/** The item's drawn size in millimetres. */
export function itemSize(i: Item): { w: number; h: number } {
  if (i.type === "circle") return { w: i.sizeMm, h: i.sizeMm };
  if (i.type === "polygon") return { w: i.sizeMm, h: polygonBox(i.sides, i.sizeMm).h };
  if (i.type === "rectangle") return { w: i.columns * i.cellMm.w, h: i.rows * i.cellMm.h };
  const rows = Math.ceil(i.count / i.perRow),
    g = objectGap(i);
  return { w: i.perRow * i.sizeMm + (i.perRow - 1) * g, h: rows * i.sizeMm + (rows - 1) * g };
}

function objectPath(kind: ObjectKind, x: number, y: number, s: number): string {
  const cx = x + s / 2,
    cy = y + s / 2;
  if (kind === "square") return path([[x, y], [x + s, y], [x + s, y + s], [x, y + s]]);
  if (kind === "triangle") return path([[cx, y], [x + s, y + s * 0.93], [x, y + s * 0.93]]);
  if (kind === "star") return path(Array.from({ length: 10 }, (_, k) => polar(cx, cy + s * 0.05, k % 2 ? s * 0.22 : s * 0.52, -90 + 36 * k)));
  const r = s / 2;
  return `M${num(cx - r)} ${num(cy)}A${num(r)} ${num(r)} 0 1 0 ${num(cx + r)} ${num(cy)}A${num(r)} ${num(r)} 0 1 0 ${num(cx - r)} ${num(cy)}Z`;
}

/** Every part's outline, numbered as the saved file numbers them. */
export function partShapes(i: Item): PartShape[] {
  if (i.type === "circle") {
    const r = i.sizeMm / 2;
    return Array.from({ length: i.parts }, (_, k) => {
      const a0 = -90 + (360 * k) / i.parts,
        a1 = -90 + (360 * (k + 1)) / i.parts,
        p0 = polar(r, r, r, a0),
        p1 = polar(r, r, r, a1);
      const large = a1 - a0 > 180 ? 1 : 0;
      return { part: k, d: `M${num(r)} ${num(r)}L${num(p0[0])} ${num(p0[1])}A${num(r)} ${num(r)} 0 ${large} 1 ${num(p1[0])} ${num(p1[1])}Z`, centre: polar(r, r, r * 0.6, (a0 + a1) / 2) };
    });
  }
  if (i.type === "polygon") {
    const b = polygonBox(i.sides, i.sizeMm),
      pts = polygonCorners(i.sides, b.r, b.cx, b.cy);
    return pts.map((p, k) => {
      const q = pts[(k + 1) % pts.length];
      return { part: k, d: path([[b.cx, b.cy], p, q]), centre: [(b.cx + p[0] + q[0]) / 3, (b.cy + p[1] + q[1]) / 3] as Pt };
    });
  }
  if (i.type === "rectangle") {
    const out: PartShape[] = [];
    for (let r = 0; r < i.rows; r++)
      for (let c = 0; c < i.columns; c++) {
        const x = c * i.cellMm.w,
          y = r * i.cellMm.h;
        out.push({ part: r * i.columns + c, d: path([[x, y], [x + i.cellMm.w, y], [x + i.cellMm.w, y + i.cellMm.h], [x, y + i.cellMm.h]]), centre: [x + i.cellMm.w / 2, y + i.cellMm.h / 2] });
      }
    return out;
  }
  const g = objectGap(i);
  return Array.from({ length: i.count }, (_, k) => {
    const x = (k % i.perRow) * (i.sizeMm + g),
      y = Math.floor(k / i.perRow) * (i.sizeMm + g);
    return { part: k, d: objectPath(i.object, x, y, i.sizeMm), centre: [x + i.sizeMm / 2, y + i.sizeMm / 2] as Pt };
  });
}

/* ---------- Layout ---------- */

const GAP = 10;
const MARGIN = 1;
const LETTER_ROW = FONT * 1.5;
const LABEL_ROW = FONT * 1.8;
const ROW_GAP = 6;
const BLANK_MM = 18;
export type Hit = { itemId: string; slot: "item" | "label"; x: number; y: number; width: number; height: number };
export type Placed = { item: Item; index: number; x: number; y: number; w: number; h: number; labelY: number; letterY: number };

/** A label "3/10" prints as a stacked fraction (house style: fractions always stacked). */
export const stacked = (t: string) => /^\d{1,4}\/\d{1,4}$/.test(t.trim());
const FRACTION_ROW = FONT * 2.9;
const labelText = (t: string) => (stacked(t) ? t.split("/").reduce((a, b) => (a.length > b.length ? a : b)) : t);
const labelWidth = (v: Value) => Math.max(BLANK_MM, v.text ? textWidth(labelText(v.text)) + 2 : 0);
const cellWidth = (i: Item) => Math.max(itemSize(i).w, i.label.show === "omit" ? 0 : labelWidth(i.label));
function rows(d: FractionDocument): Item[][] {
  const out: Item[][] = [];
  let row: Item[] = [],
    w = 0;
  for (const i of d.items) {
    const s = cellWidth(i);
    const full = d.perRow ? row.length >= d.perRow : row.length > 0 && w + GAP + s > ROW_MM;
    if (full) {
      out.push(row);
      row = [];
      w = 0;
    }
    w += (row.length ? GAP : 0) + s;
    row.push(i);
  }
  if (row.length) out.push(row);
  return out;
}

export function layout(e: Envelope) {
  const d = e.document,
    placed: Placed[] = [],
    hits: Hit[] = [],
    issues: string[] = [];
  const grouped = rows(d);
  const rowWidths = grouped.map((row) => row.reduce((a, i, k) => a + cellWidth(i) + (k ? GAP : 0), 0));
  const inner = Math.max(...rowWidths);
  let y = MARGIN,
    index = 0;
  grouped.forEach((row, r) => {
    const tall = Math.max(...row.map((i) => itemSize(i).h));
    const labelled = row.some((i) => i.label.show !== "omit");
    // A stacked fraction label (shown or hidden: both copies keep one size) makes its row's label line taller.
    const fraction = row.some((i) => i.label.show !== "omit" && stacked(i.label.text));
    const labelRow = fraction ? FRACTION_ROW : LABEL_ROW;
    let x = MARGIN + (inner - rowWidths[r]) / 2;
    for (const i of row) {
      const s = itemSize(i),
        cell = cellWidth(i),
        ix = x + (cell - s.w) / 2,
        iy = y + (tall - s.h) / 2,
        letterY = y + tall + LETTER_ROW * 0.8,
        labelY = y + tall + (d.letters ? LETTER_ROW : 0) + (fraction ? FONT * 1.75 : LABEL_ROW * 0.75);
      placed.push({ item: i, index: index++, x: ix, y: iy, w: s.w, h: s.h, labelY, letterY });
      hits.push({ itemId: i.id, slot: "item", x: ix, y: iy, width: s.w, height: s.h });
      if (labelled || i.label.show !== "omit") hits.push({ itemId: i.id, slot: "label", x: x + cell / 2 - labelWidth(i.label) / 2, y: labelY - labelRow * 0.7, width: labelWidth(i.label), height: labelRow });
      x += cell + GAP;
    }
    y += tall + (d.letters ? LETTER_ROW : 0) + (labelled ? labelRow : 0) + (r < grouped.length - 1 ? ROW_GAP : 0);
  });
  const width = inner + MARGIN * 2,
    height = y + MARGIN;
  if (inner > PRINT_MM) issues.push(`The shapes are ${Math.round(inner)} mm wide, over the ${PRINT_MM} mm print width. Put fewer shapes in each row or make them smaller.`);
  return { width, height, inner, placed, hits, issues };
}
export const exportIssue = (e: Envelope) => layout(e).issues[0] ?? null;
/** Teacher notes that never print. */
export function warnings(e: Envelope): string[] {
  const out: string[] = [];
  const g = layout(e);
  if (g.inner > ROW_MM) out.push(`A row is ${Math.round(g.inner)} mm wide, wider than an A4 page's ${ROW_MM} mm. Nothing is shrunk: put fewer shapes in each row.`);
  for (const i of e.document.items)
    if (i.type === "rectangle" && Math.min(i.cellMm.w, i.cellMm.h) < 5) out.push(`Cells under 5 mm (${ITEM_NAMES.rectangle.toLowerCase()} ${i.id}) are hard for pupils to shade neatly.`);
  return out;
}

/* ---------- SVG ---------- */

const LETTERS = "ABCDEFGH";
const LINE = 0.35;
const dotted = (cx: number, y: number, w = BLANK_MM) =>
  `<line x1="${num(cx - w / 2)}" y1="${num(y)}" x2="${num(cx + w / 2)}" y2="${num(y)}" stroke="black" stroke-width="0.35" stroke-dasharray="0.1 0.9" stroke-linecap="round"/>`;
function describe(i: Item): string {
  const n = partCount(i),
    sh = i.shaded.length;
  const what =
    i.type === "circle" ? `a circle in ${n} equal parts` : i.type === "polygon" ? `a regular ${polygonName(i.sides)} in ${n} equal triangles` : i.type === "rectangle" ? `a rectangle of ${i.rows} by ${i.columns} equal parts` : `${n} ${i.object}s`;
  return `${what}, ${sh} shaded`;
}
function itemSvg(i: Item): string {
  const shapes = partShapes(i),
    revealed = REVEALED.has(i);
  const fill = (p: number) => (i.shaded.includes(p) ? SHADE : revealed && i.answer.includes(p) ? ANSWER_COLOUR : "white");
  const opacity = (p: number) => (revealed && i.answer.includes(p) ? ' fill-opacity="0.45"' : "");
  const out = shapes.map((s) => `<path d="${s.d}" fill="${fill(s.part)}"${opacity(s.part)} stroke="black" stroke-width="${LINE}" stroke-linejoin="round"/>`);
  // A rectangle's outer edge and a circle's rim are drawn once more on top, so the outline is even.
  const sz = itemSize(i);
  if (i.type === "rectangle") out.push(`<rect width="${num(sz.w)}" height="${num(sz.h)}" fill="none" stroke="black" stroke-width="${LINE}"/>`);
  if (i.type === "circle") out.push(`<circle cx="${num(sz.w / 2)}" cy="${num(sz.w / 2)}" r="${num(sz.w / 2)}" fill="none" stroke="black" stroke-width="${LINE}"/>`);
  return out.join("");
}
export function renderSvg(e: Envelope): string {
  const d = e.document,
    g = layout(e),
    out: string[] = [`<rect width="${num(g.width)}" height="${num(g.height)}" fill="white"/>`];
  for (const p of g.placed) {
    const i = p.item,
      cx = p.x + p.w / 2;
    out.push(`<g transform="translate(${num(p.x)} ${num(p.y)})">${itemSvg(i)}</g>`);
    if (d.letters) out.push(`<text x="${num(cx)}" y="${num(p.letterY)}" font-family="${FAMILY}" font-style="italic" font-size="${num(FONT)}" text-anchor="middle" fill="black">${LETTERS[p.index]}</text>`);
    if (i.label.show !== "omit") {
      const t = printed(i.label);
      const fill = labelInk(i.label),
        at = (s: string, yy: number) => `<text x="${num(cx)}" y="${num(yy)}" font-family="${FAMILY}" font-size="${num(FONT)}" text-anchor="middle" fill="${fill}">${escText(s)}</text>`;
      if (t && stacked(t)) {
        const [a, b] = t.split("/"),
          w = textWidth(labelText(t)) + 1,
          bar = p.labelY - FONT * 0.32;
        out.push(at(a, bar - FONT * 0.22), `<line x1="${num(cx - w / 2)}" y1="${num(bar)}" x2="${num(cx + w / 2)}" y2="${num(bar)}" stroke="${fill}" stroke-width="0.3"/>`, at(b, bar + FONT * 0.78));
      } else out.push(t ? at(t, p.labelY) : dotted(cx, p.labelY));
    }
  }
  const label = `Fraction shapes: ${d.items.map(describe).join("; ")}`;
  return boldLines(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(g.width)}mm" height="${num(g.height)}mm" viewBox="0 0 ${num(g.width)} ${num(g.height)}" role="img" aria-label="${escText(label)}">${out.join("")}</svg>`,
    d.lines,
  );
}

/* ---------- Editor links ---------- */

export const MAX_LINK_LENGTH = 16_000;
export const LINK_PREFIX = "#fractions=";
export const linkHash = (e: Envelope) => LINK_PREFIX + toBase64Url(canonical(e));
export function editorLink(e: Envelope, baseUrl: string): string | null {
  const url = new URL(baseUrl);
  url.pathname = url.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/fraction-shapes";
  url.search = "";
  url.hash = linkHash(e);
  return url.href.length <= MAX_LINK_LENGTH ? url.href : null;
}
export function decodeLinkHash(hashText: string): Envelope {
  if (!hashText.startsWith(LINK_PREFIX) || !/^[A-Za-z0-9_-]+$/.test(hashText.slice(LINK_PREFIX.length)) || hashText.length > MAX_LINK_LENGTH)
    throw Error("This is not a supported fraction shapes link. Open an editable file instead.");
  try {
    const binary = atob(hashText.slice(LINK_PREFIX.length).replaceAll("-", "+").replaceAll("_", "/"));
    return parseFile(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
  } catch {
    throw Error("This fraction shapes link could not be read. Open an editable file instead.");
  }
}
