/**
 * Early number: the counting pictures of Entry Level and primary number work, drawn at a fixed print size.
 * Built for the ELC Entry 1 booklets (ELC1 Numbers to 20, ELC2 Bonds and adding; Tim, 9 Dec 2026).
 *
 * - Ten frames: a five frame, a ten frame or a double ten frame, each cell empty, a counter in the first
 *   colour, a counter in the second colour (for bonds) or a hidden answer counter (an empty cell for pupils).
 * - Counters and objects: up to 20 counters, cubes, stars, balls or pencils, in a row, in rows of ten in
 *   groups of five, or scattered; in a box or not; a ring round the first few. Hidden answer objects leave
 *   room for pupils to draw them and print only on the answers copy.
 * - Part-whole models: the whole on top and two or three parts below, each a number, a blank or a hidden answer.
 * - Number tracks: squares from one number to another, each number shown, blank or hidden.
 * - Number cards: the digit, the word or both; either can be blank, hidden or left out.
 * - Position scenes (ELC5.04): one object on, in, above, under, behind, in front of, next to or between a box,
 *   table, chair or shelf. The position word is the label: blank, shown or hidden like any label.
 *
 * Every item has a label under it ({text, show}). Nothing is ever counted, added, filled in or revealed:
 * the teacher types every answer, and hidden answers print only on the answers copy, in the answer colour.
 */
import { z } from "zod";
import { sha256Hex, toBase64Url } from "../../envelope-core/src/index";
import { aboutShape } from "../../envelope-core/src/about";
import { boldLines, LINE_WEIGHTS } from "../../envelope-core/src/house-style";
import { glyphAdvance } from "../../ratio-table-core/src/font-metrics";
import { SCENE_OBJECTS, POSITION_WORDS, positionOfWord, sceneArt, sceneFields, sceneProblem, sceneWords, OBJECT_NAMES as SCENE_OBJECT_NAMES } from "./scene";
export * from "./scene";

/** The renderer version every new early number envelope carries. */
export const RENDERER_VERSION = "early-number-1" as const;
export const KIND = "early-number" as const;

export const MAX_ITEMS = 8;
export const MAX_TEXT = 16;
/** Text inside a part-whole circle. */
export const MAX_CIRCLE_TEXT = 6;
export const MAX_OBJECTS = 20;
/** The tallest diagram a page holds inside its margins (A3 landscape, which also takes the widest), in mm. */
export const MAX_HEIGHT_MM = 267;
export const MAX_TRACK = 30;
export const ANSWER_COLOUR = "#cc0000";
export const FONT = (11 * 25.4) / 72;
export const FAMILY = "STIX Two Text,serif";
/** The widest row before the next item starts a new row: an A4 page inside its margins. */
export const ROW_MM = 180;
/** Rows wider than this block export: an A3 page inside its margins. */
export const MAX_WIDTH_MM = 270;

/* ---------- Sizes (mm) ---------- */

export const FRAME_CELL = 15;
export const COUNTER_MM = 11.2;
export const OBJECT_MM = 7.6;
export const OBJECT_PITCH = 8.6;
export const TRACK_SQUARE = 12;
export const CARD = { w: 36, h: 46 } as const;
export const WHOLE_MM = 22;
export const PART_MM = 20;

export const OBJECTS = ["counter", "cube", "star", "ball", "pencil"] as const;
export type ObjectName = (typeof OBJECTS)[number];
export const OBJECT_WORDS: Record<ObjectName, [string, string]> = {
  counter: ["counter", "counters"],
  cube: ["cube", "cubes"],
  star: ["star", "stars"],
  ball: ["ball", "balls"],
  pencil: ["pencil", "pencils"],
};
export const NUMBER_WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
] as const;
export const MAX_CARD = NUMBER_WORDS.length - 1;

/** "omit" (Leave out) keeps the text but prints nothing in either copy, not even a blank. */
const show = z.enum(["show", "hidden", "omit"]);
export const valueSchema = z.object({ text: z.string().max(MAX_TEXT), show }).strict();
const id = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
/** One cell of a ten frame: "." empty, "a" a counter in the first colour, "b" in the second, "?" a hidden answer counter. */
export const CELL_CODES = [".", "a", "b", "?"] as const;
export type CellCode = (typeof CELL_CODES)[number];
/** What a number card prints for its digit or its word. */
const part = z.enum(["show", "blank", "hidden", "omit"]);
const whole = (max: number) => z.number().int().min(0).max(max);

export const frameSchema = z
  .object({
    id,
    type: z.literal("frame"),
    /** A five frame (5), a ten frame (10) or a double ten frame (20). */
    size: z.union([z.literal(5), z.literal(10), z.literal(20)]),
    /** One character a cell, row by row: "." empty, "a" first colour, "b" second colour, "?" hidden answer. */
    cells: z.string().regex(/^[.ab?]{5,20}$/),
    label: valueSchema,
  })
  .strict();
export const objectsSchema = z
  .object({
    id,
    type: z.literal("objects"),
    object: z.enum(OBJECTS),
    /** How many are drawn, 0-20. */
    count: whole(MAX_OBJECTS),
    /** How many of them, at the end, are in the second colour. */
    second: whole(MAX_OBJECTS),
    /** Hidden answer objects after the drawn ones: room for pupils to draw, printed on the answers copy only. */
    answer: whole(MAX_OBJECTS),
    /** One row, rows of ten in groups of five, or scattered in a box. */
    arrange: z.enum(["row", "fives", "scatter"]),
    /** A box round all of them (always on when scattered). */
    box: z.boolean(),
    /** A ring round the first few (0 for none); not with scatter. */
    ring: whole(MAX_OBJECTS),
    /** Which scatter: change it for another arrangement of the same objects. */
    seed: z.number().int().min(1).max(9999),
    label: valueSchema,
  })
  .strict();
export const partWholeSchema = z
  .object({
    id,
    type: z.literal("part-whole"),
    /** The whole, in the top circle: a number, an empty circle ("" shown) or a hidden answer. */
    whole: valueSchema,
    /** Two or three parts, left to right. */
    parts: z.array(valueSchema).min(2).max(3),
    label: valueSchema,
  })
  .strict();
export const trackSchema = z
  .object({
    id,
    type: z.literal("track"),
    start: whole(MAX_TRACK),
    end: whole(MAX_TRACK),
    /** Squares on each line before the track carries on underneath. */
    perLine: z.number().int().min(5).max(15),
    /** Numbers left as empty squares in both copies. */
    blank: z.array(whole(MAX_TRACK)).max(MAX_TRACK + 1),
    /** Numbers left as empty squares for pupils, printed on the answers copy. */
    hidden: z.array(whole(MAX_TRACK)).max(MAX_TRACK + 1),
    /** Numbers ringed on the track, such as the start number for "one more than 6". Left out when none. */
    ringed: z.array(whole(MAX_TRACK)).max(MAX_TRACK + 1).optional(),
    label: valueSchema,
  })
  .strict();
export const cardSchema = z
  .object({
    id,
    type: z.literal("card"),
    number: whole(MAX_CARD),
    /** The digits ("7"): shown, a blank box, a hidden answer or left out. */
    digit: part,
    /** The word ("seven"): shown, a blank line, a hidden answer or left out. */
    word: part,
    label: valueSchema,
  })
  .strict();
/** A position scene: one object placed by a box, table, chair or shelf. Its label is the position word (ELC5.04). */
export const sceneSchema = z.object({ id, ...sceneFields, label: valueSchema }).strict();
export const itemSchema = z.discriminatedUnion("type", [frameSchema, objectsSchema, partWholeSchema, trackSchema, cardSchema, sceneSchema]);
export const documentSchema = z
  .object({
    items: z.array(itemSchema).min(1).max(MAX_ITEMS),
    /** Black and white print (the default) or colour (ELC booklets and the board). */
    print: z.enum(["grey", "colour"]),
    /** A, B, C ... under each item. */
    letters: z.boolean(),
    /** Items in each row, 1-6. Left out, a row fills the page width. */
    perRow: z.number().int().min(1).max(6).optional(),
    /** "left" starts every row at the same place, so rows of objects line up one-to-one for comparing. Rows are centred when left out. */
    align: z.literal("left").optional(),
    /** Bold lines (U111). Normal lines are the default and are never saved. */
    lines: z
      .enum(LINE_WEIGHTS)
      .transform((v) => (v === "bold" ? v : undefined))
      .optional(),
  })
  .strict();
export const envelopeSchema = z
  .object({
    kind: z.literal(KIND),
    schemaVersion: z.literal(1),
    rendererVersion: z.literal(RENDERER_VERSION),
    document: documentSchema,
    ...aboutShape,
  })
  .strict();
export type Envelope = z.infer<typeof envelopeSchema>;
export type EarlyDocument = Envelope["document"];
export type Item = EarlyDocument["items"][number];
export type Frame = Extract<Item, { type: "frame" }>;
export type Objects = Extract<Item, { type: "objects" }>;
export type PartWhole = Extract<Item, { type: "part-whole" }>;
export type Track = Extract<Item, { type: "track" }>;
export type Card = Extract<Item, { type: "card" }>;
export type Scene = Extract<Item, { type: "scene" }>;
export type Value = Frame["label"];
export type CardPart = Card["digit"];
export type ItemType = Item["type"];
/** A printed text slot of an item: its label, a part-whole circle ("whole", "part0" ...). */
export type Slot = "label" | "whole" | "part0" | "part1" | "part2";

export const value = (text = "", visibility: Value["show"] = "show"): Value => ({ text, show: visibility });
export const ITEM_NAMES: Record<ItemType, string> = {
  frame: "ten frame",
  objects: "counters and objects",
  "part-whole": "part-whole model",
  track: "number track",
  card: "number card",
  scene: "position scene",
};

/* ---------- Validation ---------- */

const tidy = (t: string) => t.trim().replace(/\s+/g, " ");
/** Every {text, show} value of an item, in print order: part-whole circles, then the label. */
export function itemValues(i: Item): Value[] {
  return i.type === "part-whole" ? [i.whole, ...i.parts, i.label] : [i.label];
}
export function validate(input: unknown): Envelope {
  const parsed = envelopeSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0],
      path = issue?.path ?? [];
    const leaf = path.at(-1),
      size = issue?.code === "too_small" || issue?.code === "too_big";
    const scene = path[1] === "items" && (input as { document?: { items?: { type?: unknown }[] } })?.document?.items?.[Number(path[2])]?.type === "scene";
    if (scene && (leaf === "object" || leaf === "second")) throw Error(`A scene's objects are ${SCENE_OBJECTS.join(", ")}.`);
    if (leaf === "text") throw Error(`Use at most ${MAX_TEXT} characters in each label.`);
    if (leaf === "cells") throw Error('Ten frame cells are 5 to 20 of ".", "a", "b" and "?".');
    if (leaf === "size") throw Error("A frame is a five frame (5), a ten frame (10) or a double ten frame (20).");
    if (leaf === "object") throw Error(`Objects are ${OBJECTS.join(", ")}.`);
    if (leaf === "count" || leaf === "answer" || leaf === "second" || leaf === "ring") throw Error(`Use 0 to ${MAX_OBJECTS} objects.`);
    if (leaf === "parts" && size) throw Error("A part-whole model has two or three parts.");
    if (leaf === "number") throw Error(`A number card shows 0 to ${MAX_CARD}.`);
    if (leaf === "start" || leaf === "end" || path.includes("blank") || path.includes("hidden")) throw Error(`A number track runs between 0 and ${MAX_TRACK}.`);
    if (leaf === "perLine") throw Error("A number track has 5 to 15 squares on each line.");
    if (leaf === "id") throw Error("Item IDs are short lower-case names such as n1.");
    if (leaf === "perRow") throw Error("A row holds 1 to 6 items.");
    if (leaf === "place") throw Error("A scene's place is a box, table, chair or shelf.");
    if (leaf === "position") throw Error("A scene's position is on, in, above, under, behind, in-front, next-to or between.");

    if (leaf === "items" && size) throw Error(`Use 1 to ${MAX_ITEMS} items.`);
    throw Error("This is not a supported early number file (version 1 is supported).");
  }
  const e = parsed.data;
  const ids = new Set<string>();
  const check = (v: Value) => {
    v.text = tidy(v.text);
    if (!v.text && v.show === "hidden") throw Error("A blank cannot hold a hidden answer. Enter the answer, then hide it.");
  };
  for (const i of e.document.items) {
    if (ids.has(i.id)) throw Error(`The item ID ${i.id} appears twice.`);
    ids.add(i.id);
    for (const v of itemValues(i)) check(v);
    if (i.type === "frame" && i.cells.length !== i.size) throw Error(`A ${i.size === 20 ? "double ten" : i.size === 10 ? "ten" : "five"} frame has ${i.size} cells.`);
    if (i.type === "objects") {
      if (i.count + i.answer < 1) throw Error("Draw at least one object, or leave room for one hidden answer.");
      if (i.count + i.answer > MAX_OBJECTS) throw Error(`Use at most ${MAX_OBJECTS} objects, counting the hidden answers.`);
      if (i.second > i.count) throw Error("The second colour can't have more objects than are drawn.");
      if (i.ring > i.count) throw Error("The ring can't go round more objects than are drawn.");
      if (i.ring && i.arrange === "scatter") throw Error("Scattered objects can't have a ring. Put them in a row or in fives.");
      if (i.ring && i.arrange === "fives" && i.ring > 10 && i.ring % 10 !== 0) throw Error("In fives, a ring goes round objects in one row of ten, or round whole rows (10 or 20).");
    }
    if (i.type === "part-whole")
      for (const v of [i.whole, ...i.parts]) {
        if (v.show === "omit") throw Error("A part-whole circle is always drawn: leave it empty for pupils to fill in.");
        if (v.text.length > MAX_CIRCLE_TEXT) throw Error(`Use at most ${MAX_CIRCLE_TEXT} characters in a circle.`);
      }
    if (i.type === "track") {
      if (i.end <= i.start) throw Error("A number track runs from a smaller number to a larger one.");
      const seen = new Set<number>();
      for (const n of [...i.blank, ...i.hidden]) {
        if (n < i.start || n > i.end) throw Error(`${n} is not on the track from ${i.start} to ${i.end}.`);
        if (seen.has(n)) throw Error(`${n} is listed twice: a square is either blank or hidden.`);
        seen.add(n);
      }
      if (i.ringed) {
        const rings = new Set<number>();
        for (const n of i.ringed) {
          if (n < i.start || n > i.end) throw Error(`${n} is not on the track from ${i.start} to ${i.end}, so it can't be ringed.`);
          if (rings.has(n)) throw Error(`${n} is ringed twice.`);
          rings.add(n);
        }
        if (!i.ringed.length) delete i.ringed;
        else i.ringed.sort((a, b) => a - b);
      }
      i.blank.sort((a, b) => a - b);
      i.hidden.sort((a, b) => a - b);
    }
    if (i.type === "card" && i.digit === "omit" && i.word === "omit") throw Error("A number card shows its digit, its word or both.");
    if (i.type === "scene") {
      if (i.second === undefined) delete i.second;
      const problem = sceneProblem(i);
      if (problem) throw Error(problem);
    }
  }
  return e;
}
export const canonical = (e: Envelope) => JSON.stringify(validate(e));
export function parseFile(text: string) {
  if (text.length > 40000) throw Error("This editable file is too large.");
  return validate(JSON.parse(text));
}
export async function hash(e: Envelope) {
  return sha256Hex(canonical(e));
}
/** Every {text, show} value, in order. */
export function values(d: EarlyDocument): Value[] {
  return d.items.flatMap(itemValues);
}
/** How many hidden answers an item holds: hidden values, answer counters, hidden squares, card parts and objects. */
export function hiddenCount(i: Item): number {
  let n = itemValues(i).filter((v) => v.show === "hidden" && !!v.text).length;
  if (i.type === "frame") n += [...i.cells].filter((c) => c === "?").length;
  if (i.type === "objects") n += i.answer ? 1 : 0;
  if (i.type === "track") n += i.hidden.length;
  if (i.type === "card") n += (i.digit === "hidden" ? 1 : 0) + (i.word === "hidden" ? 1 : 0);
  return n;
}
export const hasHidden = (e: Envelope) => e.document.items.some((i) => hiddenCount(i) > 0);

/* ---------- Building ---------- */

const omitted = () => value("", "omit");
export const newFrame = (itemId: string, size: Frame["size"] = 10, filled = 0): Frame => ({
  id: itemId,
  type: "frame",
  size,
  cells: "a".repeat(Math.min(filled, size)) + ".".repeat(size - Math.min(filled, size)),
  label: omitted(),
});
export const newObjects = (itemId: string, count = 5, object: ObjectName = "counter"): Objects => ({
  id: itemId,
  type: "objects",
  object,
  count,
  second: 0,
  answer: 0,
  arrange: "row",
  box: false,
  ring: 0,
  seed: 1,
  label: omitted(),
});
export const newPartWhole = (itemId: string): PartWhole => ({ id: itemId, type: "part-whole", whole: value("10"), parts: [value("6"), value()], label: omitted() });
export const newTrack = (itemId: string, start = 0, end = 10): Track => ({ id: itemId, type: "track", start, end, perLine: 11, blank: [], hidden: [], label: omitted() });
export const newCard = (itemId: string, number = 1): Card => ({ id: itemId, type: "card", number, digit: "show", word: "show", label: omitted() });
/** A ball on a box with a blank under it for the position word. The teacher types (or hides) the answer. */
export const newScene = (itemId: string, position: Scene["position"] = "on", place: Scene["place"] = "box", object: Scene["object"] = "ball"): Scene => ({
  id: itemId,
  type: "scene",
  object,
  place,
  position,
  label: value(),
});
export function newItem(type: ItemType, itemId: string): Item {
  return type === "frame"
    ? newFrame(itemId)
    : type === "objects"
      ? newObjects(itemId)
      : type === "part-whole"
        ? newPartWhole(itemId)
        : type === "track"
          ? newTrack(itemId)
          : type === "scene"
            ? newScene(itemId)
            : newCard(itemId);
}

export function documentOf(items: Item[], extra: Partial<EarlyDocument> = {}): EarlyDocument {
  return { items, print: "grey", letters: false, ...extra };
}
export const envelopeOf = (d: EarlyDocument): Envelope => validate({ kind: KIND, schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: d });
/** A ten frame with seven counters and a blank under it for "How many?". */
export function create(): Envelope {
  return envelopeOf(documentOf([{ ...newFrame("n1", 10, 7), label: value() }]));
}
const clone = (e: Envelope) => structuredClone(e);
export function itemOf(d: EarlyDocument, itemId: string): Item {
  const i = d.items.find((x) => x.id === itemId);
  if (!i) throw Error(`There is no item ${itemId}.`);
  return i;
}
export function freshItemId(d: EarlyDocument) {
  let k = 1;
  while (d.items.some((i) => i.id === `n${k}`)) k++;
  return `n${k}`;
}
export function slotValue(i: Item, slot: Slot): Value {
  if (slot === "label") return i.label;
  if (i.type !== "part-whole") throw Error("Only a part-whole model has circles.");
  if (slot === "whole") return i.whole;
  const v = i.parts[Number(slot.slice(4))];
  if (!v) throw Error("This part-whole model has no such part.");
  return v;
}
/** Sets one printed value's text and visibility. Hiding an empty value is refused. */
export function setValue(e: Envelope, itemId: string, slot: Slot, change: { text?: string; show?: Value["show"] }): Envelope {
  const n = clone(e),
    v = slotValue(itemOf(n.document, itemId), slot);
  if (change.text !== undefined) v.text = change.text.trim();
  if (!v.text && change.show === "hidden") throw Error("A blank cannot hold a hidden answer. Enter the answer, then hide it.");
  // A blank keeps a chosen state (shown or left out); an emptied hidden value becomes a plain blank.
  v.show = change.show ?? (!v.text && v.show === "hidden" ? "show" : v.show);
  return validate(n);
}
/** Changes one item's settings (not its ID or type); the result must still be valid. */
export function updateItem(e: Envelope, itemId: string, update: (i: Item) => void): Envelope {
  const n = clone(e),
    i = itemOf(n.document, itemId),
    { id: keep, type } = i;
  update(i);
  if (i.id !== keep || i.type !== type) throw Error("An item keeps its ID and type.");
  return validate(n);
}
export function replaceItem(e: Envelope, itemId: string, next: Item): Envelope {
  const n = clone(e),
    at = n.document.items.findIndex((i) => i.id === itemId);
  if (at < 0) throw Error(`There is no item ${itemId}.`);
  n.document.items[at] = { ...structuredClone(next), id: itemId };
  return validate(n);
}
/** Adds an item at the end, or after `after`. */
export function addItem(e: Envelope, next: Item, after?: string): Envelope {
  const n = clone(e),
    d = n.document;
  if (d.items.length >= MAX_ITEMS) throw Error(`Use at most ${MAX_ITEMS} items.`);
  if (after !== undefined) itemOf(d, after);
  const at = after === undefined ? d.items.length : d.items.findIndex((i) => i.id === after) + 1;
  d.items.splice(at, 0, { ...structuredClone(next), id: freshItemId(d) });
  return validate(n);
}
export function removeItem(e: Envelope, itemId: string): Envelope {
  const n = clone(e),
    d = n.document;
  if (d.items.length <= 1) throw Error("A diagram needs at least one item.");
  itemOf(d, itemId);
  d.items = d.items.filter((i) => i.id !== itemId);
  return validate(n);
}
/** Moves an item one place left (-1) or right (+1). */
export function moveItem(e: Envelope, itemId: string, by: -1 | 1): Envelope {
  const n = clone(e),
    d = n.document,
    at = d.items.findIndex((i) => i.id === itemId),
    to = at + by;
  if (at < 0) throw Error(`There is no item ${itemId}.`);
  if (to < 0 || to >= d.items.length) return e;
  [d.items[at], d.items[to]] = [d.items[to], d.items[at]];
  return validate(n);
}
/** The next state of a ten frame cell when it is clicked: empty, first colour, second colour, hidden answer. */
export const nextCell = (c: CellCode): CellCode => CELL_CODES[(CELL_CODES.indexOf(c) + 1) % CELL_CODES.length];
/** Sets one ten frame cell (0-based, row by row). */
export function setCell(e: Envelope, itemId: string, cell: number, code: CellCode): Envelope {
  return updateItem(e, itemId, (i) => {
    if (i.type !== "frame") throw Error("Only a ten frame has cells.");
    if (cell < 0 || cell >= i.size) throw Error(`A ${i.size}-cell frame has cells 1 to ${i.size}.`);
    i.cells = i.cells.slice(0, cell) + code + i.cells.slice(cell + 1);
  });
}
/** Fills a frame in reading order: `a` counters in the first colour, then `b` in the second, then `hidden` answer counters. */
export function fillFrame(e: Envelope, itemId: string, a: number, b = 0, hidden = 0): Envelope {
  return updateItem(e, itemId, (i) => {
    if (i.type !== "frame") throw Error("Only a ten frame has cells.");
    if (a < 0 || b < 0 || hidden < 0 || a + b + hidden > i.size) throw Error(`A ${i.size}-cell frame holds at most ${i.size} counters.`);
    i.cells = "a".repeat(a) + "b".repeat(b) + "?".repeat(hidden) + ".".repeat(i.size - a - b - hidden);
  });
}
/** Changes a frame's size, keeping the cells that still fit. */
export function resizeFrame(e: Envelope, itemId: string, size: Frame["size"]): Envelope {
  return updateItem(e, itemId, (i) => {
    if (i.type !== "frame") throw Error("Only a ten frame has a size.");
    i.cells = (i.cells + ".".repeat(20)).slice(0, size);
    i.size = size;
  });
}
export type SquareState = "show" | "blank" | "hidden";
export const squareState = (t: Track, n: number): SquareState => (t.blank.includes(n) ? "blank" : t.hidden.includes(n) ? "hidden" : "show");
/** Sets what one square of a number track prints. */
export function setSquare(e: Envelope, itemId: string, n: number, state: SquareState): Envelope {
  return updateItem(e, itemId, (i) => {
    if (i.type !== "track") throw Error("Only a number track has squares.");
    if (n < i.start || n > i.end) throw Error(`${n} is not on the track from ${i.start} to ${i.end}.`);
    i.blank = i.blank.filter((x) => x !== n);
    i.hidden = i.hidden.filter((x) => x !== n);
    if (state === "blank") i.blank.push(n);
    if (state === "hidden") i.hidden.push(n);
  });
}
/** Changes a track's first and last numbers; blank and hidden squares that fall off it are dropped. */
export function setTrackRange(e: Envelope, itemId: string, start: number, end: number): Envelope {
  return updateItem(e, itemId, (i) => {
    if (i.type !== "track") throw Error("Only a number track has a range.");
    i.start = start;
    i.end = end;
    const on = (n: number) => n >= start && n <= end;
    i.blank = i.blank.filter(on);
    i.hidden = i.hidden.filter(on);
  });
}
export function setDocument(e: Envelope, change: Partial<Omit<EarlyDocument, "items">>): Envelope {
  const n = clone(e);
  Object.assign(n.document, change);
  for (const k of ["perRow", "align", "lines"] as const) if (k in change && change[k] === undefined) delete n.document[k];
  return validate(n);
}

/* ---------- Views ---------- */

/** Values and items whose hidden answers print on this copy, and whether they print in the answer colour. */
const REVEALED = new WeakSet<object>();
const MARKED = new WeakSet<object>();
/** The answers copy prints hidden answers; with `mark` they print in the answer colour. Nothing is worked out. */
export function forView(e: Envelope, view: "pupil" | "answer", mark = false): Envelope {
  if (view === "pupil") return e;
  const n = clone(e);
  for (const i of n.document.items) {
    REVEALED.add(i);
    if (mark) MARKED.add(i);
    for (const v of itemValues(i)) {
      // A left-out label stays out of the teacher copy too.
      if (v.show === "omit") continue;
      if (mark && v.show === "hidden" && v.text) MARKED.add(v);
      v.show = "show";
    }
  }
  return n;
}
/**
 * The worked version, saved as its own file: every hidden answer becomes part of the drawing. Hidden labels and
 * circles show, hidden counters and hidden objects are drawn in the second colour, hidden squares and
 * card parts show. Blanks with no answer stay blank. It uses only what the teacher saved.
 */
export function workedVersion(e: Envelope): Envelope {
  const n = clone(e);
  for (const i of n.document.items) {
    for (const v of itemValues(i)) if (v.show === "hidden") v.show = "show";
    if (i.type === "frame") i.cells = i.cells.replaceAll("?", "b");
    if (i.type === "objects" && i.answer) {
      i.count += i.answer;
      i.second += i.answer;
      i.answer = 0;
    }
    if (i.type === "track") i.hidden = [];
    if (i.type === "card") {
      if (i.digit === "hidden") i.digit = "show";
      if (i.word === "hidden") i.word = "show";
    }
  }
  return validate(n);
}
const printed = (v: Value) => (v.show === "show" ? v.text : "");
const ink = (v: Value) => (MARKED.has(v) ? ANSWER_COLOUR : "black");
const answerInk = (i: Item) => (MARKED.has(i) ? ANSWER_COLOUR : "black");

/* ---------- Drawing helpers ---------- */

const num = (v: number) => String(Math.round(v * 1000) / 1000);
const escText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Width of upright STIX Two text in millimetres; bold runs about 5% wider. */
export const textWidth = (t: string, size = FONT, bold = false) => [...t].reduce((a, c) => a + glyphAdvance(c), 0) * size * (bold ? 1.05 : 1);
const text = (t: string, x: number, y: number, size: number, fill: string, extra = "") =>
  `<text x="${num(x)}" y="${num(y)}" font-family="${FAMILY}" font-size="${num(size)}" text-anchor="middle" fill="${fill}"${extra}>${escText(t)}</text>`;
const LINE = 0.3;
const OUTLINE = 0.45;
const BLANK_MM = 18;
const dotted = (cx: number, y: number, w = BLANK_MM) =>
  `<line x1="${num(cx - w / 2)}" y1="${num(y)}" x2="${num(cx + w / 2)}" y2="${num(y)}" stroke="black" stroke-width="0.35" stroke-dasharray="0.1 0.9" stroke-linecap="round"/>`;

type Tones = { a: string; b: string; edge: string; light: string };
/** Two-colour counters: dark blue and amber (colour-blind safe) on the board and in colour booklets; dark grey and white in black and white. */
export const TONES: Record<EarlyDocument["print"], Tones> = {
  grey: { a: "#3d3d3d", b: "#ffffff", edge: "#1a1a1a", light: "#9a9a9a" },
  colour: { a: "#004c8c", b: "#f5b400", edge: "#2b2b2b", light: "#7a7a7a" },
};

/* ---------- Objects (each centred on 0, 0, about `s` mm across) ---------- */

function star(R: number, r: number): string {
  let d = "";
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5,
      q = k % 2 ? r : R;
    d += (k ? "L" : "M") + num(q * Math.cos(a)) + " " + num(q * Math.sin(a));
  }
  return d + "Z";
}
/** One object: `fill` for drawn ones; an answer object is an outline in the answer ink with no fill. */
function objectSvg(o: ObjectName, x: number, y: number, fill: string, edge: string, answer = false): string {
  const s = OBJECT_MM,
    h = s / 2,
    w = answer ? 0.35 : 0.25,
    dash = answer ? ` stroke-dasharray="0.8 0.5"` : "",
    f = answer ? "none" : fill,
    at = `transform="translate(${num(x)} ${num(y)})"`;
  if (o === "counter")
    return `<g ${at}><circle r="${num(h)}" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/>${answer ? "" : `<circle r="${num(h * 0.68)}" fill="none" stroke="${edge}" stroke-width="0.15" stroke-opacity="0.7"/>`}</g>`;
  if (o === "cube") {
    const c = s * 0.8;
    return `<g ${at}><rect x="${num(-1.2)}" y="${num(-h)}" width="2.4" height="1" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/><rect x="${num(-c / 2)}" y="${num(-h + 0.9)}" width="${num(c)}" height="${num(c)}" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/>${answer ? "" : `<rect x="${num(-c / 2 + 1.1)}" y="${num(-h + 2)}" width="${num(c - 2.2)}" height="${num(c - 2.2)}" fill="none" stroke="${edge}" stroke-width="0.15" stroke-opacity="0.7"/>`}</g>`;
  }
  if (o === "star") return `<g ${at}><path d="${star(h * 1.05, h * 0.45)}" fill="${f}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round"${dash}/></g>`;
  if (o === "ball")
    return `<g ${at}><circle r="${num(h)}" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/>${answer ? "" : `<path d="M${num(-h * 0.72)} ${num(-h * 0.7)}Q0 0 ${num(-h * 0.72)} ${num(h * 0.7)}M${num(h * 0.72)} ${num(-h * 0.7)}Q0 0 ${num(h * 0.72)} ${num(h * 0.7)}" fill="none" stroke="${edge}" stroke-width="0.2"/>`}</g>`;
  // A pencil, point down: rubber, body, a bare wood cone and its lead.
  const pw = 2.8,
    top = -h,
    bodyEnd = h - 2.6;
  return `<g ${at}><rect x="${num(-pw / 2)}" y="${num(top)}" width="${num(pw)}" height="1.3" fill="${answer ? "none" : "#ffffff"}" stroke="${edge}" stroke-width="${w}"${dash}/><rect x="${num(-pw / 2)}" y="${num(top + 1.3)}" width="${num(pw)}" height="${num(bodyEnd - top - 1.3)}" fill="${f}" stroke="${edge}" stroke-width="${w}"${dash}/><path d="M${num(-pw / 2)} ${num(bodyEnd)}L0 ${num(h)}L${num(pw / 2)} ${num(bodyEnd)}Z" fill="${answer ? "none" : "#ffffff"}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round"${dash}/>${answer ? "" : `<path d="M${num(-0.45)} ${num(h - 0.9)}L0 ${num(h)}L${num(0.45)} ${num(h - 0.9)}Z" fill="${edge}"/>`}</g>`;
}

/** A seeded random number generator (mulberry32), so a scatter is the same every time it is drawn. */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const BOX_PAD = 2.6;
const FIVES_GAP = 3.4;
/** In fives the objects sit a little closer (the gap between fives keeps the groups apart), so ten fit a half-width A4 card (89 mm). */
export const FIVES_PITCH = 8.2;
const SCATTER_CELL = 10.6;
const RING_GAP = 3;
/** Centres of every object (drawn ones, then hidden answers), relative to the item's top left, and its size. */
export function objectPlaces(i: Objects): { places: { x: number; y: number }[]; w: number; h: number } {
  const n = i.count + i.answer,
    pad = i.box || i.arrange === "scatter" ? BOX_PAD : 0.3,
    places: { x: number; y: number }[] = [];
  if (i.arrange === "scatter") {
    const cols = Math.max(3, Math.ceil(Math.sqrt(n * 1.7))),
      rows = Math.max(2, Math.ceil((n * 1.5) / cols)),
      rand = random(i.seed),
      cells = Array.from({ length: cols * rows }, (_, k) => k);
    for (let k = cells.length - 1; k > 0; k--) {
      const j = Math.floor(rand() * (k + 1));
      [cells[k], cells[j]] = [cells[j], cells[k]];
    }
    const jitter = (SCATTER_CELL - OBJECT_MM) / 2 - 0.2;
    for (let k = 0; k < n; k++) {
      const c = cells[k];
      places.push({ x: pad + (c % cols) * SCATTER_CELL + SCATTER_CELL / 2 + (rand() * 2 - 1) * jitter, y: pad + Math.floor(c / cols) * SCATTER_CELL + SCATTER_CELL / 2 + (rand() * 2 - 1) * jitter });
    }
    return { places, w: cols * SCATTER_CELL + pad * 2, h: rows * SCATTER_CELL + pad * 2 };
  }
  const ringRoom = i.ring ? 1.6 : 0;
  if (i.arrange === "row") {
    // The objects after a ring move along, so the ring never touches them.
    const gap = i.ring && i.ring < n ? RING_GAP : 0;
    for (let k = 0; k < n; k++) places.push({ x: pad + ringRoom + OBJECT_PITCH * (k + 0.5) + (k >= i.ring ? gap : 0), y: pad + ringRoom + OBJECT_PITCH / 2 });
    return { places, w: n * OBJECT_PITCH + gap + (pad + ringRoom) * 2, h: OBJECT_PITCH + (pad + ringRoom) * 2 };
  }
  const perRow = Math.min(10, n),
    // In fives, a ring inside the first row that ends part way through a group of five moves the rest of that row along.
    gap = i.ring && i.ring < perRow && i.ring % 5 ? RING_GAP : 0;
  for (let k = 0; k < n; k++) {
    const c = k % 10,
      r = Math.floor(k / 10);
    places.push({ x: pad + ringRoom + FIVES_PITCH * (c + 0.5) + (c >= 5 ? FIVES_GAP : 0) + (r === 0 && k >= i.ring ? gap : 0), y: pad + ringRoom + OBJECT_PITCH * (r + 0.5) + r * 1.6 });
  }
  const rows = Math.ceil(n / 10);
  return { places, w: perRow * FIVES_PITCH + (perRow > 5 ? FIVES_GAP : 0) + gap + (pad + ringRoom) * 2, h: rows * OBJECT_PITCH + (rows - 1) * 1.6 + (pad + ringRoom) * 2 };
}
function objectsSvg(i: Objects, d: EarlyDocument): string {
  const T = TONES[d.print],
    g = objectPlaces(i),
    out: string[] = [];
  if (i.box || i.arrange === "scatter") out.push(`<rect x="0.3" y="0.3" width="${num(g.w - 0.6)}" height="${num(g.h - 0.6)}" rx="1.5" fill="none" stroke="black" stroke-width="${OUTLINE}"/>`);
  g.places.forEach((p, k) => {
    if (k < i.count) out.push(objectSvg(i.object, p.x, p.y, k >= i.count - i.second ? T.b : T.a, T.edge));
    else if (REVEALED.has(i)) out.push(objectSvg(i.object, p.x, p.y, "none", answerInk(i), true));
  });
  if (i.ring) {
    const ringed = g.places.slice(0, i.ring),
      x0 = Math.min(...ringed.map((p) => p.x)) - OBJECT_PITCH / 2 - 0.6,
      x1 = Math.max(...ringed.map((p) => p.x)) + OBJECT_PITCH / 2 + 0.6,
      y0 = Math.min(...ringed.map((p) => p.y)) - OBJECT_PITCH / 2 - 0.6,
      y1 = Math.max(...ringed.map((p) => p.y)) + OBJECT_PITCH / 2 + 0.6;
    out.push(`<rect x="${num(x0)}" y="${num(y0)}" width="${num(x1 - x0)}" height="${num(y1 - y0)}" rx="${num((y1 - y0) / 2)}" fill="none" stroke="black" stroke-width="${OUTLINE}"/>`);
  }
  return out.join("");
}

/* ---------- Ten frames ---------- */

const FRAME_GAP = 4;
export function frameSize(i: Frame) {
  const rows = i.size === 5 ? 1 : 2;
  return { w: 5 * FRAME_CELL, h: rows * FRAME_CELL * (i.size === 20 ? 2 : 1) + (i.size === 20 ? FRAME_GAP : 0) };
}
/** Top-left corner of each cell, row by row; a double ten frame is two ten frames, one above the other. */
export function cellBoxes(i: Frame): { x: number; y: number }[] {
  return Array.from({ length: i.size }, (_, k) => {
    const frame = Math.floor(k / 10),
      r = Math.floor((k % 10) / 5),
      c = k % 5;
    return { x: c * FRAME_CELL, y: frame * (2 * FRAME_CELL + FRAME_GAP) + r * FRAME_CELL };
  });
}
function frameSvg(i: Frame, d: EarlyDocument): string {
  const T = TONES[d.print],
    out: string[] = [],
    frames = i.size === 20 ? 2 : 1,
    rows = i.size === 5 ? 1 : 2;
  for (let f = 0; f < frames; f++) {
    const y = f * (2 * FRAME_CELL + FRAME_GAP),
      w = 5 * FRAME_CELL,
      h = rows * FRAME_CELL;
    out.push(`<rect x="0" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="white" stroke="black" stroke-width="${OUTLINE}"/>`);
    let grid = "";
    for (let c = 1; c < 5; c++) grid += `M${num(c * FRAME_CELL)} ${num(y)}V${num(y + h)}`;
    if (rows === 2) grid += `M0 ${num(y + FRAME_CELL)}H${num(w)}`;
    out.push(`<path d="${grid}" fill="none" stroke="black" stroke-width="${LINE}"/>`);
  }
  const r = COUNTER_MM / 2;
  cellBoxes(i).forEach((b, k) => {
    const c = i.cells[k] as CellCode,
      cx = b.x + FRAME_CELL / 2,
      cy = b.y + FRAME_CELL / 2;
    if (c === "a" || c === "b")
      out.push(
        `<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" fill="${c === "a" ? T.a : T.b}" stroke="${T.edge}" stroke-width="0.3"/><circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r * 0.7)}" fill="none" stroke="${T.edge}" stroke-width="0.15" stroke-opacity="0.7"/>`,
      );
    if (c === "?" && REVEALED.has(i)) out.push(`<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" fill="none" stroke="${answerInk(i)}" stroke-width="0.45" stroke-dasharray="1.1 0.7"/>`);
  });
  return out.join("");
}

/* ---------- Part-whole models ---------- */

const CIRCLE_FONT = (18 * 25.4) / 72;
const PW_DROP = 10;
export function partWholeSize(i: PartWhole) {
  const spacing = i.parts.length === 2 ? 30 : 25;
  return { w: spacing * (i.parts.length - 1) + PART_MM, h: WHOLE_MM + PW_DROP + PART_MM, spacing };
}
/** Centres and diameters of the whole (first) and the parts. */
export function circles(i: PartWhole): { x: number; y: number; d: number }[] {
  const s = partWholeSize(i);
  return [{ x: s.w / 2, y: WHOLE_MM / 2, d: WHOLE_MM }, ...i.parts.map((_, k) => ({ x: PART_MM / 2 + k * s.spacing, y: WHOLE_MM + PW_DROP + PART_MM / 2, d: PART_MM }))];
}
function partWholeSvg(i: PartWhole): string {
  const c = circles(i),
    out: string[] = [];
  const top = c[0];
  for (const p of c.slice(1)) {
    const dx = p.x - top.x,
      dy = p.y - top.y,
      len = Math.hypot(dx, dy),
      ux = dx / len,
      uy = dy / len;
    out.push(`<line x1="${num(top.x + (ux * top.d) / 2)}" y1="${num(top.y + (uy * top.d) / 2)}" x2="${num(p.x - (ux * p.d) / 2)}" y2="${num(p.y - (uy * p.d) / 2)}" stroke="black" stroke-width="${OUTLINE}"/>`);
  }
  [i.whole, ...i.parts].forEach((v, k) => {
    const o = c[k];
    out.push(`<circle cx="${num(o.x)}" cy="${num(o.y)}" r="${num(o.d / 2)}" fill="white" stroke="black" stroke-width="${OUTLINE}"/>`);
    const t = printed(v);
    if (t) out.push(text(t, o.x, o.y + CIRCLE_FONT * 0.35, CIRCLE_FONT, ink(v)));
  });
  return out.join("");
}

/* ---------- Number tracks ---------- */

const TRACK_FONT = (16 * 25.4) / 72;
const TRACK_ROW_GAP = 4;
export function trackSquares(i: Track): { n: number; x: number; y: number }[] {
  return Array.from({ length: i.end - i.start + 1 }, (_, k) => ({
    n: i.start + k,
    x: (k % i.perLine) * TRACK_SQUARE,
    y: Math.floor(k / i.perLine) * (TRACK_SQUARE + TRACK_ROW_GAP),
  }));
}
export function trackSize(i: Track) {
  const n = i.end - i.start + 1,
    lines = Math.ceil(n / i.perLine);
  return { w: Math.min(n, i.perLine) * TRACK_SQUARE, h: lines * TRACK_SQUARE + (lines - 1) * TRACK_ROW_GAP };
}
function trackSvg(i: Track): string {
  const out: string[] = [];
  for (const s of trackSquares(i)) {
    out.push(`<rect x="${num(s.x)}" y="${num(s.y)}" width="${TRACK_SQUARE}" height="${TRACK_SQUARE}" fill="white" stroke="black" stroke-width="${OUTLINE}"/>`);
    const state = squareState(i, s.n);
    if (state === "show" || (state === "hidden" && REVEALED.has(i)))
      out.push(text(String(s.n), s.x + TRACK_SQUARE / 2, s.y + TRACK_SQUARE / 2 + TRACK_FONT * 0.35, TRACK_FONT, state === "hidden" ? answerInk(i) : "black"));
    // A ring is part of the question (a start number), so it prints in both copies.
    if (i.ringed?.includes(s.n)) out.push(`<circle cx="${num(s.x + TRACK_SQUARE / 2)}" cy="${num(s.y + TRACK_SQUARE / 2)}" r="4.9" fill="none" stroke="black" stroke-width="0.6"/>`);
  }
  return out.join("");
}

/* ---------- Number cards ---------- */

const DIGIT_FONT = 20;
const WORD_FONT = (15 * 25.4) / 72;
const WORD_ALONE = (22 * 25.4) / 72;
export const cardWord = (n: number) => NUMBER_WORDS[n] ?? String(n);
function cardSvg(i: Card): string {
  const out: string[] = [`<rect x="0" y="0" width="${CARD.w}" height="${CARD.h}" rx="2.5" fill="white" stroke="black" stroke-width="${OUTLINE}"/>`],
    cx = CARD.w / 2,
    both = i.digit !== "omit" && i.word !== "omit",
    digitY = both ? 24 : CARD.h / 2 + DIGIT_FONT * 0.34,
    wordSize = both ? WORD_FONT : WORD_ALONE,
    wordY = both ? 38.5 : CARD.h / 2 + wordSize * 0.33;
  const shows = (p: CardPart) => p === "show" || (p === "hidden" && REVEALED.has(i));
  const colour = (p: CardPart) => (p === "hidden" ? answerInk(i) : "black");
  if (shows(i.digit)) out.push(text(String(i.number), cx, digitY, DIGIT_FONT, colour(i.digit)));
  else if (i.digit !== "omit") {
    const s = 20,
      top = digitY - DIGIT_FONT * 0.68 - 1.5;
    out.push(`<rect x="${num(cx - s / 2)}" y="${num(top)}" width="${s}" height="${s}" rx="1" fill="none" stroke="black" stroke-width="0.35" stroke-dasharray="0.1 0.9" stroke-linecap="round"/>`);
  }
  if (shows(i.word)) out.push(text(cardWord(i.number), cx, wordY, wordSize, colour(i.word)));
  else if (i.word !== "omit") out.push(dotted(cx, wordY + 0.6, CARD.w - 8));
  return out.join("");
}

/* ---------- Layout ---------- */

export function itemSize(i: Item): { w: number; h: number } {
  if (i.type === "frame") return frameSize(i);
  if (i.type === "objects") {
    const g = objectPlaces(i);
    return { w: g.w, h: g.h };
  }
  if (i.type === "part-whole") {
    const s = partWholeSize(i);
    return { w: s.w, h: s.h };
  }
  if (i.type === "track") return trackSize(i);
  if (i.type === "scene") {
    const a = sceneArt(i, "grey");
    return { w: a.w, h: a.h };
  }
  return { w: CARD.w, h: CARD.h };
}
const GAP = 8;
const MARGIN = 1;
const LETTER_ROW = FONT * 1.5;
const LABEL_ROW = FONT * 1.8;
const ROW_GAP = 6;
export type HitPart = "item" | "label" | "whole" | "part0" | "part1" | "part2" | "cell" | "square" | "digit" | "word";
export type Hit = { itemId: string; part: HitPart; index?: number; x: number; y: number; width: number; height: number };
export type Placed = { item: Item; index: number; x: number; y: number; w: number; h: number; labelY: number; letterY: number };

/** The room a label takes: an answer takes the room of its text on both copies. */
const labelWidth = (v: Value) => Math.max(BLANK_MM, v.text ? textWidth(v.text) + 2 : 0);
const cellWidth = (i: Item) => Math.max(itemSize(i).w, i.label.show === "omit" ? 0 : labelWidth(i.label));
function rows(d: EarlyDocument): Item[][] {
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
  const content = Math.max(...rowWidths);
  let y = MARGIN,
    index = 0;
  grouped.forEach((row, r) => {
    const tall = Math.max(...row.map((i) => itemSize(i).h));
    const labelled = row.some((i) => i.label.show !== "omit");
    let x = MARGIN + (d.align === "left" ? 0 : (content - rowWidths[r]) / 2);
    for (const i of row) {
      const s = itemSize(i),
        cell = cellWidth(i),
        // Aligned left, each item starts at its cell's left edge (a wider label sits past it), so rows line up object by object.
        ix = x + (d.align === "left" ? 0 : (cell - s.w) / 2),
        iy = y + (tall - s.h) / 2,
        letterY = y + tall + LETTER_ROW * 0.8,
        labelY = y + tall + (d.letters ? LETTER_ROW : 0) + LABEL_ROW * 0.75;
      placed.push({ item: i, index: index++, x: ix, y: iy, w: s.w, h: s.h, labelY, letterY });
      hits.push({ itemId: i.id, part: "item", x: ix, y: iy, width: s.w, height: s.h });
      if (i.type === "frame") cellBoxes(i).forEach((b, k) => hits.push({ itemId: i.id, part: "cell", index: k, x: ix + b.x, y: iy + b.y, width: FRAME_CELL, height: FRAME_CELL }));
      if (i.type === "track") trackSquares(i).forEach((q) => hits.push({ itemId: i.id, part: "square", index: q.n, x: ix + q.x, y: iy + q.y, width: TRACK_SQUARE, height: TRACK_SQUARE }));
      if (i.type === "part-whole")
        circles(i).forEach((c, k) => hits.push({ itemId: i.id, part: k === 0 ? "whole" : (`part${k - 1}` as HitPart), x: ix + c.x - c.d / 2, y: iy + c.y - c.d / 2, width: c.d, height: c.d }));
      if (i.type === "card") {
        if (i.digit !== "omit") hits.push({ itemId: i.id, part: "digit", x: ix + 4, y: iy + 3, width: CARD.w - 8, height: i.word === "omit" ? CARD.h - 6 : 26 });
        if (i.word !== "omit") hits.push({ itemId: i.id, part: "word", x: ix + 3, y: iy + (i.digit === "omit" ? 3 : 31), width: CARD.w - 6, height: i.digit === "omit" ? CARD.h - 6 : 12 });
      }
      // A left-out label in a row with no label row has nowhere to be clicked: the item's own settings change it.
      if (labelled || i.label.show !== "omit") hits.push({ itemId: i.id, part: "label", x: (d.align === "left" ? ix + Math.max(s.w, labelWidth(i.label)) / 2 : x + cell / 2) - labelWidth(i.label) / 2, y: labelY - LABEL_ROW * 0.7, width: labelWidth(i.label), height: LABEL_ROW });
      x += cell + GAP;
    }
    y += tall + (d.letters ? LETTER_ROW : 0) + (labelled ? LABEL_ROW : 0) + (r < grouped.length - 1 ? ROW_GAP : 0);
  });
  const width = content + MARGIN * 2,
    height = y + MARGIN;
  if (height > MAX_HEIGHT_MM) issues.push(`The diagram is ${Math.round(height)} mm tall, over the ${MAX_HEIGHT_MM} mm a printed page holds. Use fewer items or more in each row.`);
  if (content > MAX_WIDTH_MM) issues.push(`The diagram is ${Math.round(content)} mm wide, over the ${MAX_WIDTH_MM} mm print width. Put fewer items in each row.`);
  for (const i of d.items) {
    if (i.type === "part-whole")
      [i.whole, ...i.parts].forEach((v, k) => {
        if (textWidth(v.text, CIRCLE_FONT) > (k ? PART_MM : WHOLE_MM) - 3) issues.push(`"${v.text}" is too wide for its circle. Use a shorter number.`);
      });
  }
  return { width, height, content, placed, hits, issues };
}
export const exportIssue = (e: Envelope) => layout(e).issues[0] ?? null;
/** Teacher notes that never print. */
export function warnings(e: Envelope): string[] {
  const out: string[] = [];
  const g = layout(e);
  if (g.content > ROW_MM && g.content <= MAX_WIDTH_MM) out.push(`A row is ${Math.round(g.content)} mm wide, wider than an A4 page's ${ROW_MM} mm. Nothing is shrunk: put fewer items in each row.`);
  for (const i of e.document.items) {
    if (i.type === "objects" && i.second && e.document.print === "grey") out.push("In black and white the second colour prints white with a dark edge.");
    if (i.type === "frame" && i.cells.includes("b") && e.document.print === "grey") out.push("In black and white the second colour of counters prints white with a dark edge.");
    if (i.type === "scene" && i.label.text) {
      const named = positionOfWord(i.label.text);
      if (named && named !== i.position)
        out.push(`The label says "${i.label.text}", but the picture shows the ${SCENE_OBJECT_NAMES[i.object]} ${POSITION_WORDS[i.position]} ${i.position === "next-to" && i.second ? `the ${SCENE_OBJECT_NAMES[i.second]}` : `the ${i.place}`}. Nothing is changed for you.`);
    }
  }
  return [...new Set(out)];
}

/* ---------- SVG ---------- */

const LETTERS = "ABCDEFGH";
function describe(i: Item): string {
  if (i.type === "frame") {
    const a = [...i.cells].filter((c) => c === "a").length,
      b = [...i.cells].filter((c) => c === "b").length;
    return `a ${i.size === 20 ? "double ten" : i.size === 10 ? "ten" : "five"} frame${a || b ? ` with ${a + b} counter${a + b === 1 ? "" : "s"}` : ""}`;
  }
  if (i.type === "objects") return `${i.count} ${OBJECT_WORDS[i.object][i.count === 1 ? 0 : 1]}`;
  if (i.type === "part-whole") return `a part-whole model with ${i.parts.length} parts`;
  if (i.type === "track") return `a number track from ${i.start} to ${i.end}`;
  // Never the position word: it is the answer.
  if (i.type === "scene") return sceneWords(i);
  return "a number card";
}
export function renderSvg(e: Envelope): string {
  const d = e.document,
    g = layout(e),
    out: string[] = [`<rect width="${num(g.width)}" height="${num(g.height)}" fill="white"/>`];
  for (const p of g.placed) {
    const i = p.item,
      cx = p.x + p.w / 2,
      art = i.type === "frame" ? frameSvg(i, d) : i.type === "objects" ? objectsSvg(i, d) : i.type === "part-whole" ? partWholeSvg(i) : i.type === "track" ? trackSvg(i) : i.type === "scene" ? sceneArt(i, d.print).svg : cardSvg(i);
    out.push(`<g data-item="${i.id}" transform="translate(${num(p.x)} ${num(p.y)})">${art}</g>`);
    if (d.letters) out.push(`<text x="${num(cx)}" y="${num(p.letterY)}" font-family="${FAMILY}" font-style="italic" font-size="${num(FONT)}" text-anchor="middle" fill="black">${LETTERS[p.index]}</text>`);
    if (i.label.show !== "omit") {
      const t = printed(i.label);
      // Aligned left, a label wider than its item starts at the item's left edge instead of hanging past it.
      const lx = d.align === "left" ? p.x + Math.max(p.w, labelWidth(i.label)) / 2 : cx;
      out.push(t ? text(t, lx, p.labelY, FONT, ink(i.label)) : dotted(lx, p.labelY));
    }
  }
  const label = `Early number: ${d.items.map(describe).join(", ")}`;
  return boldLines(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(g.width)}mm" height="${num(g.height)}mm" viewBox="0 0 ${num(g.width)} ${num(g.height)}" role="img" aria-label="${escText(label)}">${out.join("")}</svg>`,
    d.lines,
  );
}

/* ---------- Editor links ---------- */

export const MAX_LINK_LENGTH = 16_000;
export const LINK_PREFIX = "#early-number=";
export const linkHash = (e: Envelope) => LINK_PREFIX + toBase64Url(canonical(e));
export function editorLink(e: Envelope, base: string): string | null {
  const url = new URL(base);
  url.pathname = url.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/early-number";
  url.search = "";
  url.hash = linkHash(e);
  return url.href.length <= MAX_LINK_LENGTH ? url.href : null;
}
export function decodeLinkHash(hashText: string): Envelope {
  if (!hashText.startsWith(LINK_PREFIX) || !/^[A-Za-z0-9_-]+$/.test(hashText.slice(LINK_PREFIX.length)) || hashText.length > MAX_LINK_LENGTH)
    throw Error("This is not a supported early number link. Open an editable file instead.");
  try {
    const binary = atob(hashText.slice(LINK_PREFIX.length).replaceAll("-", "+").replaceAll("_", "/"));
    return parseFile(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
  } catch {
    throw Error("This early number link could not be read. Open an editable file instead.");
  }
}
