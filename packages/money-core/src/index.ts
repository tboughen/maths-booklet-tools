/**
 * Coins and notes: UK money drawn for counting, recognising and paying questions (Entry Level and
 * KS3 money work). Coins print at their true size, so pupils can lay real coins on them; 20p and
 * 50p have seven curved sides, the £1 twelve sides and a silver centre, the £2 a gold ring. Notes
 * are our own plain design (no portrait, window, foil or Bank wording), at actual size or smaller
 * with "Not actual size" printed under them.
 *
 * - Coins show their value side (a large number, the value in words round the rim, a beaded border)
 *   or their heads side (our own plain profile and the year). Heads carries no value.
 * - Black and white print (bronze darker grey, silver pale grey, gold dotted grey) or colour.
 * - Each item has a label under it: {text, show}. Empty text is a pupil blank (a dotted line);
 *   hidden keeps a saved answer for the answers copy; "omit" prints nothing. A coin space is a dashed
 *   outline for pupils to draw a coin in, with an optional hidden answer. The total line is typed by
 *   the teacher. Nothing is ever added up, filled in or revealed by the tool.
 */
import { z } from "zod";
import { sha256Hex, toBase64Url } from "../../envelope-core/src/index";
import { aboutShape } from "../../envelope-core/src/about";
import { boldLines, LINE_WEIGHTS } from "../../envelope-core/src/house-style";
import { glyphAdvance } from "../../ratio-table-core/src/font-metrics";

/** The renderer version every new money envelope carries. */
export const RENDERER_VERSION = "money-1" as const;

export const MAX_ITEMS = 12;
export const MAX_TEXT = 12;
export const MAX_TOTAL_WORD = 24;
export const ANSWER_COLOUR = "#cc0000";
export const FONT = (11 * 25.4) / 72;
export const FAMILY = "STIX Two Text,serif";
/** The widest row before the next item starts a new row: an A4 page inside its margins. */
export const ROW_MM = 180;
export const SPACE_MM = { min: 16, max: 32, default: 24 } as const;
export const SMALL_NOTE = 0.6;

/** UK coins in circulation, with their true diameters in millimetres (Royal Mint specifications). */
export const COINS = {
  "1p": { mm: 20.3, shape: "round", metal: "bronze", number: "1", words: "ONE PENNY" },
  "2p": { mm: 25.9, shape: "round", metal: "bronze", number: "2", words: "TWO PENCE" },
  "5p": { mm: 18.0, shape: "round", metal: "silver", number: "5", words: "FIVE PENCE" },
  "10p": { mm: 24.5, shape: "round", metal: "silver", number: "10", words: "TEN PENCE" },
  "20p": { mm: 21.4, shape: "heptagon", metal: "silver", number: "20", words: "TWENTY PENCE" },
  "50p": { mm: 27.3, shape: "heptagon", metal: "silver", number: "50", words: "FIFTY PENCE" },
  "£1": { mm: 23.43, shape: "dodecagon", metal: "pound", number: "£1", words: "ONE POUND" },
  "£2": { mm: 28.4, shape: "round", metal: "twoPound", number: "£2", words: "TWO POUNDS" },
} as const;
export type CoinName = keyof typeof COINS;
export const COIN_NAMES = Object.keys(COINS) as CoinName[];
/** Bank of England note sizes in millimetres; drawn here as our own plain design. */
export const NOTES = {
  "£5": { w: 125, h: 65, number: "5", words: "FIVE POUNDS" },
  "£10": { w: 132, h: 69, number: "10", words: "TEN POUNDS" },
  "£20": { w: 139, h: 73, number: "20", words: "TWENTY POUNDS" },
  "£50": { w: 146, h: 77, number: "50", words: "FIFTY POUNDS" },
} as const;
export type NoteName = keyof typeof NOTES;
export const NOTE_NAMES = Object.keys(NOTES) as NoteName[];

/** "omit" (Leave out) keeps the value but prints nothing in either copy, not even a blank. */
const show = z.enum(["show", "hidden", "omit"]);
export const valueSchema = z.object({ text: z.string().max(MAX_TEXT), show }).strict();
const id = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);

export const coinSchema = z
  .object({
    id,
    type: z.literal("coin"),
    coin: z.enum(COIN_NAMES as [CoinName, ...CoinName[]]),
    /** The value side (number and words) or the heads side (a profile and the year, no value). */
    face: z.enum(["value", "heads"]),
    /** Printed under the coin. */
    label: valueSchema,
  })
  .strict();
export const noteSchema = z
  .object({
    id,
    type: z.literal("note"),
    note: z.enum(NOTE_NAMES as [NoteName, ...NoteName[]]),
    label: valueSchema,
  })
  .strict();
export const spaceSchema = z
  .object({
    id,
    type: z.literal("space"),
    /** A dashed circle this many millimetres across, for pupils to draw a coin in. */
    sizeMm: z.number().min(SPACE_MM.min).max(SPACE_MM.max),
    /** Written inside the space: usually a hidden answer such as "5p"; "" leaves it empty. */
    answer: valueSchema,
  })
  .strict();
export const itemSchema = z.discriminatedUnion("type", [coinSchema, noteSchema, spaceSchema]);
export const documentSchema = z
  .object({
    items: z.array(itemSchema).min(1).max(MAX_ITEMS),
    /** Black and white print (the default) or colour, for the board. */
    print: z.enum(["grey", "colour"]),
    /** Notes at actual size, or 60% marked "Not actual size". Coins are always actual size. */
    notes: z.enum(["actual", "small"]),
    /** A, B, C ... under each item. */
    letters: z.boolean(),
    /** Items in each row, 1-8. Left out, a row fills the page width. */
    perRow: z.number().int().min(1).max(8).optional(),
    /** A line under the items: the word ("Total") and its value, blank or a hidden answer. */
    total: z.object({ word: z.string().min(1).max(MAX_TOTAL_WORD), value: valueSchema }).strict().optional(),
    /** Bold lines (U111). Normal lines are the default and are never saved. */
    lines: z
      .enum(LINE_WEIGHTS)
      .transform((v) => (v === "bold" ? v : undefined))
      .optional(),
  })
  .strict();
export const envelopeSchema = z
  .object({
    kind: z.literal("money"),
    schemaVersion: z.literal(1),
    rendererVersion: z.literal(RENDERER_VERSION),
    document: documentSchema,
    ...aboutShape,
  })
  .strict();
export type Envelope = z.infer<typeof envelopeSchema>;
export type MoneyDocument = Envelope["document"];
export type Item = MoneyDocument["items"][number];
export type Coin = Extract<Item, { type: "coin" }>;
export type Note = Extract<Item, { type: "note" }>;
export type Space = Extract<Item, { type: "space" }>;
export type Value = Coin["label"];
/** A printed slot: an item's label (or a space's answer), or the total. */
export type Slot = "label" | "total";

export const value = (text = "", visibility: Value["show"] = "show"): Value => ({ text, show: visibility });
/** The value a coin or note stands for, as a label prints it ("10p", "£5"). */
export const itemName = (i: Item) => (i.type === "coin" ? i.coin : i.type === "note" ? i.note : "space");

/* ---------- Validation ---------- */

const tidy = (t: string) => t.trim().replace(/\s+/g, " ");
const slotOf = (i: Item): Value => (i.type === "space" ? i.answer : i.label);
export function validate(input: unknown): Envelope {
  const parsed = envelopeSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0],
      path = issue?.path ?? [];
    const leaf = path.at(-1),
      size = issue?.code === "too_small" || issue?.code === "too_big";
    if (leaf === "text") throw Error(`Use at most ${MAX_TEXT} characters in each label.`);
    if (leaf === "coin") throw Error(`A coin is one of ${COIN_NAMES.join(", ")}.`);
    if (leaf === "note") throw Error(`A note is one of ${NOTE_NAMES.join(", ")}.`);
    if (leaf === "face") throw Error('A coin shows its "value" side or its "heads" side.');
    if (leaf === "id") throw Error("Item IDs are short lower-case names such as m1.");
    if (leaf === "sizeMm") throw Error(`A coin space is ${SPACE_MM.min} to ${SPACE_MM.max} mm across.`);
    if (leaf === "perRow") throw Error("A row holds 1 to 8 items.");
    if (leaf === "word") throw Error(`The total line's word has 1 to ${MAX_TOTAL_WORD} characters.`);
    if (leaf === "items" && size) throw Error(`Use 1 to ${MAX_ITEMS} coins, notes and spaces.`);
    throw Error("This is not a supported coins and notes file (version 1 is supported).");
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
    check(slotOf(i));
  }
  if (e.document.total) {
    e.document.total.word = tidy(e.document.total.word);
    if (!e.document.total.word) throw Error("The total line needs a word, such as Total.");
    check(e.document.total.value);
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
/** Every printed value, in order: each item's label or answer, then the total. */
export function values(d: MoneyDocument): Value[] {
  return [...d.items.map(slotOf), ...(d.total ? [d.total.value] : [])];
}
export const hasHidden = (e: Envelope) => values(e.document).some((v) => v.show === "hidden" && !!v.text);

/* ---------- Building ---------- */

/** A new coin, value side up, with nothing printed under it. */
export const newCoin = (itemId: string, coin: CoinName = "10p", face: Coin["face"] = "value"): Coin => ({ id: itemId, type: "coin", coin, face, label: value("", "omit") });
export const newNote = (itemId: string, note: NoteName = "£5"): Note => ({ id: itemId, type: "note", note, label: value("", "omit") });
export const newSpace = (itemId: string): Space => ({ id: itemId, type: "space", sizeMm: SPACE_MM.default, answer: value() });

export function documentOf(items: Item[], extra: Partial<MoneyDocument> = {}): MoneyDocument {
  return { items, print: "grey", notes: "actual", letters: true, ...extra };
}
/** 1p, 2p, 5p and 10p, value side up, each with a blank for pupils to write its value. */
export function create(): Envelope {
  const items = (["1p", "2p", "5p", "10p"] as CoinName[]).map((c, k) => ({ ...newCoin(`m${k + 1}`, c), label: value() }));
  return validate({ kind: "money", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: documentOf(items) });
}
const clone = (e: Envelope) => structuredClone(e);
export function itemOf(d: MoneyDocument, itemId: string): Item {
  const i = d.items.find((x) => x.id === itemId);
  if (!i) throw Error(`There is no item ${itemId}.`);
  return i;
}
export function freshItemId(d: MoneyDocument) {
  let k = 1;
  while (d.items.some((i) => i.id === `m${k}`)) k++;
  return `m${k}`;
}
/** Sets a label's (or a space's answer's) text and visibility, or the total's. Hiding an empty label is refused. */
export function setValue(e: Envelope, target: { itemId: string } | "total", change: { text?: string; show?: Value["show"] }): Envelope {
  const n = clone(e);
  let v: Value;
  if (target === "total") {
    if (!n.document.total) throw Error("There is no total line. Add it first.");
    v = n.document.total.value;
  } else v = slotOf(itemOf(n.document, target.itemId));
  if (change.text !== undefined) v.text = change.text.trim();
  if (!v.text && change.show === "hidden") throw Error("A blank cannot hold a hidden answer. Enter the answer, then hide it.");
  // A blank keeps a chosen state (show or left out); an emptied hidden label becomes a plain blank.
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
  if (d.items.length >= MAX_ITEMS) throw Error(`Use at most ${MAX_ITEMS} coins, notes and spaces.`);
  if (after !== undefined) itemOf(d, after);
  const at = after === undefined ? d.items.length : d.items.findIndex((i) => i.id === after) + 1;
  d.items.splice(at, 0, { ...structuredClone(next), id: freshItemId(d) });
  return validate(n);
}
export function removeItem(e: Envelope, itemId: string): Envelope {
  const n = clone(e),
    d = n.document;
  if (d.items.length <= 1) throw Error("A diagram needs at least one coin, note or space.");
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
/** Turns every coin to one face, or to the faces given in order (for a mixed handful). */
export function setFaces(e: Envelope, faces: Coin["face"] | Coin["face"][]): Envelope {
  const n = clone(e);
  let k = 0;
  for (const i of n.document.items) if (i.type === "coin") i.face = typeof faces === "string" ? faces : (faces[k++ % faces.length] ?? "value");
  return validate(n);
}
export function setDocument(e: Envelope, change: Partial<Omit<MoneyDocument, "items">>): Envelope {
  const n = clone(e);
  Object.assign(n.document, change);
  for (const k of ["perRow", "total", "lines"] as const) if (k in change && change[k] === undefined) delete n.document[k];
  return validate(n);
}

/* ---------- Views ---------- */

const REVEALED = new WeakSet<Value>();
/** The answers copy prints hidden answers; with `mark` they print in the answer colour. */
export function forView(e: Envelope, view: "pupil" | "answer", mark = false): Envelope {
  if (view === "pupil") return e;
  const n = clone(e);
  for (const v of values(n.document)) {
    // A left-out label stays out of the teacher copy too.
    if (v.show === "omit") continue;
    if (mark && v.show === "hidden" && v.text) REVEALED.add(v);
    v.show = "show";
  }
  return n;
}
const printed = (v: Value) => (v.show === "show" ? v.text : "");
const ink = (v: Value) => (REVEALED.has(v) ? ANSWER_COLOUR : "black");

/* ---------- Drawing helpers ---------- */

const num = (v: number) => String(Math.round(v * 1000) / 1000);
const escText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const EXTRA: Record<string, number> = { "£": 0.5, ".": 0.25 };
/** Width of upright STIX Two text in millimetres; bold runs about 5% wider. */
export const textWidth = (t: string, size = FONT, bold = false) => [...t].reduce((a, c) => a + (EXTRA[c] ?? glyphAdvance(c)), 0) * size * (bold ? 1.05 : 1);
const text = (t: string, x: number, y: number, size: number, fill: string, extra = "") =>
  `<text x="${num(x)}" y="${num(y)}" font-family="${FAMILY}" font-size="${num(size)}" text-anchor="middle" fill="${fill}"${extra}>${escText(t)}</text>`;
const LINE = 0.3;
const BLANK_MM = 18;
const dotted = (cx: number, y: number, w = BLANK_MM) =>
  `<line x1="${num(cx - w / 2)}" y1="${num(y)}" x2="${num(cx + w / 2)}" y2="${num(y)}" stroke="black" stroke-width="0.35" stroke-dasharray="0.1 0.9" stroke-linecap="round"/>`;

type Tones = { bronze: string; silver: string; gold: string; ink: string };
const TONES: Record<MoneyDocument["print"], Tones> = {
  grey: { bronze: "#b9b9b9", silver: "#f1f1f1", gold: "url(#money-gold)", ink: "#1a1a1a" },
  colour: { bronze: "#c27a4a", silver: "#dcdfe3", gold: "#e2c25c", ink: "#2b2b2b" },
};
const NOTE_TONES: Record<MoneyDocument["print"], Record<NoteName, string>> = {
  grey: { "£5": "#ededed", "£10": "#e0e0e0", "£20": "#d4d4d4", "£50": "#c8c8c8" },
  colour: { "£5": "#9fd6d2", "£10": "#efb98f", "£20": "#c4a9d6", "£50": "#e79a9f" },
};
const NOTE_LINES: Record<MoneyDocument["print"], string> = { grey: "#666", colour: "#ffffff" };
function patterns(d: MoneyDocument): string {
  const out: string[] = [];
  if (d.print === "grey" && d.items.some((i) => i.type === "coin" && COINS[i.coin].metal !== "bronze" && COINS[i.coin].metal !== "silver"))
    out.push(`<pattern id="money-gold" patternUnits="userSpaceOnUse" width="1.1" height="1.1"><rect width="1.1" height="1.1" fill="#d6d6d6"/><circle cx="0.55" cy="0.55" r="0.2" fill="#777"/></pattern>`);
  if (d.items.some((i) => i.type === "note"))
    out.push(`<pattern id="money-wave-${d.print}" patternUnits="userSpaceOnUse" width="2.2" height="2.2" patternTransform="rotate(30)"><path d="M0 1.1q0.55-0.7 1.1 0t1.1 0" fill="none" stroke="${NOTE_LINES[d.print]}" stroke-width="0.12" opacity="0.7"/></pattern>`);
  return out.length ? `<defs>${out.join("")}</defs>` : "";
}

/* ---------- Coin shapes (centred on 0, 0, in mm) ---------- */

/** A Reuleaux heptagon of constant width w: each side is an arc centred on the opposite corner, as the real 20p and 50p. */
function heptagon(w: number): string {
  const R = w / (2 * Math.cos(Math.PI / 14)),
    p = (k: number) => {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / 7;
      return `${num(R * Math.cos(a))} ${num(R * Math.sin(a))}`;
    };
  let d = `M${p(0)}`;
  for (let k = 1; k <= 7; k++) d += `A${num(w)} ${num(w)} 0 0 1 ${p(k % 7)}`;
  return d + "Z";
}
function polygon(n: number, R: number, rot: number): string {
  let d = "";
  for (let k = 0; k < n; k++) {
    const a = rot + (k * 2 * Math.PI) / n;
    d += (k ? "L" : "M") + num(R * Math.cos(a)) + " " + num(R * Math.sin(a));
  }
  return d + "Z";
}
const circle = (r: number) => `M${num(-r)} 0A${num(r)} ${num(r)} 0 1 0 ${num(r)} 0A${num(r)} ${num(r)} 0 1 0 ${num(-r)} 0Z`;
function outline(c: (typeof COINS)[CoinName], k = 1): string {
  if (c.shape === "heptagon") return heptagon(c.mm * k);
  if (c.shape === "dodecagon") return polygon(12, (c.mm / 2) * k, Math.PI / 12);
  return circle((c.mm / 2) * k);
}
/** Letters set one by one round an arc: over the top (outward) or under the bottom (upright, reading left to right). */
function arcText(t: string, radius: number, size: number, fill: string, bottom = false): string {
  const spacing = size * 0.06,
    chars = [...t],
    widths = chars.map((c) => textWidth(c, size, true)),
    total = widths.reduce((a, w) => a + w, 0) + spacing * (chars.length - 1);
  let s = -total / 2;
  return chars
    .map((c, k) => {
      const mid = s + widths[k] / 2;
      s += widths[k] + spacing;
      if (c === " ") return "";
      const a = bottom ? Math.PI - mid / radius : mid / radius,
        x = radius * Math.sin(a),
        y = -radius * Math.cos(a),
        deg = (a * 180) / Math.PI - (bottom ? 180 : 0);
      return `<text x="0" y="0" transform="translate(${num(x)} ${num(y)}) rotate(${num(deg)})" font-family="${FAMILY}" font-weight="700" font-size="${num(size)}" text-anchor="middle" fill="${fill}">${escText(c)}</text>`;
    })
    .join("");
}
// Our own plain profile, facing left: no real person. Drawn in a box about 20 units across.
const HEAD =
  "M2 -11C6 -11 9.5 -8 9 -4C8.8 -1 7.5 1 7 3C6.6 5 6.2 7.5 6.5 10Q1.5 12.4 -3 10C-3 8 -3.2 6.5 -3.6 5C-4.6 4.6 -5.6 4 -6 3.2C-6.3 2.6 -6.2 2 -6.4 1.6L-6 1.2L-6.6 0.4C-6.4 0 -6.3 -0.4 -6.2 -0.6L-8.2 -1.6C-7.6 -2.8 -6.8 -4 -6.4 -5C-6.6 -5.6 -6.6 -6 -6.6 -6.4C-6.4 -8 -5.5 -9.5 -4 -10.3C-2 -11.2 0 -11 2 -11Z";
const HAIR = "M-4 -9.4C0 -10 5 -8.8 8 -5.3M-2 -8C2 -8.2 5.5 -6.8 7.6 -3.2M1 -6.4C3.5 -6 5.6 -4.4 6.6 -2";
export const HEADS_YEAR = "2026";

function coinSvg(i: Coin, print: MoneyDocument["print"]): string {
  const c = COINS[i.coin],
    T = TONES[print],
    r = c.mm / 2,
    bimetal = c.metal === "pound" || c.metal === "twoPound",
    inner = r * (c.metal === "twoPound" ? 0.71 : 0.66),
    main = c.metal === "bronze" ? T.bronze : c.metal === "silver" ? T.silver : T.gold;
  const out: string[] = [`<path d="${outline(c)}" fill="${main}" stroke="${T.ink}" stroke-width="${LINE}" stroke-linejoin="round"/>`];
  if (bimetal) out.push(`<circle cx="0" cy="0" r="${num(inner)}" fill="${T.silver}" stroke="${T.ink}" stroke-width="0.22"/>`);
  out.push(`<path d="${outline(c, 0.9)}" fill="none" stroke="${T.ink}" stroke-width="0.15" stroke-opacity="0.8"/>`);
  // The beaded border.
  const br = r * 0.84,
    beads = Math.round((2 * Math.PI * br) / 0.9);
  const dots: string[] = [];
  for (let k = 0; k < beads; k++) {
    const a = (k * 2 * Math.PI) / beads;
    dots.push(`<circle cx="${num(br * Math.cos(a))}" cy="${num(br * Math.sin(a))}" r="0.17"/>`);
  }
  out.push(`<g fill="${T.ink}" fill-opacity="0.55">${dots.join("")}</g>`);
  const face = bimetal ? inner : r;
  if (i.face === "heads") {
    const s = face * 0.052;
    out.push(
      `<g transform="translate(0 ${num(-face * 0.08)}) scale(${num(s)})" fill="none" stroke="${T.ink}" stroke-linejoin="round" stroke-linecap="round"><path d="${HEAD}" stroke-width="${num(0.3 / s)}"/><path d="${HAIR}" stroke-width="${num(0.2 / s)}"/><ellipse cx="3.2" cy="-1.6" rx="1.3" ry="1.9" stroke-width="${num(0.22 / s)}"/></g>`,
    );
    out.push(arcText(HEADS_YEAR, face * 0.72, Math.max(1.7, face * 0.2), T.ink, true));
  } else {
    const size = bimetal ? inner * 0.95 : c.number.length > 1 ? r * 0.72 : r * 0.9;
    out.push(text(c.number, 0, size * 0.35, size, T.ink, ` font-weight="700"`));
    out.push(arcText(c.words, bimetal ? inner * 0.7 : r * 0.6, bimetal ? Math.max(1.5, inner * 0.22) : Math.max(1.7, r * 0.18), T.ink));
  }
  return `<g transform="translate(${num(r)} ${num(r)})">${out.join("")}</g>`;
}

/* ---------- Notes ---------- */

/** A spirograph rosette: fine-line pattern work, our own. */
function rosette(cx: number, cy: number, R: number, r: number, d: number, turns: number, steps: number): string {
  let p = "";
  for (let k = 0; k <= steps; k++) {
    const t = (k / steps) * 2 * Math.PI * turns,
      x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t),
      y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
    p += (k ? "L" : "M") + num(cx + x) + " " + num(cy + y);
  }
  return p;
}
export const noteSize = (n: NoteName, notes: MoneyDocument["notes"]) => {
  const k = notes === "small" ? SMALL_NOTE : 1;
  return { w: NOTES[n].w * k, h: NOTES[n].h * k };
};
function noteSvg(i: Note, d: MoneyDocument): string {
  const n = NOTES[i.note],
    k = d.notes === "small" ? SMALL_NOTE : 1,
    w = n.w * k,
    h = n.h * k,
    T = TONES[d.print],
    fill = NOTE_TONES[d.print][i.note],
    deep = d.print === "grey" ? "#777" : "#555";
  const out: string[] = [
    `<rect x="0" y="0" width="${num(w)}" height="${num(h)}" rx="${num(2.5 * k)}" fill="${fill}" stroke="${T.ink}" stroke-width="${LINE}"/>`,
    `<rect x="${num(3 * k)}" y="${num(3 * k)}" width="${num(w - 6 * k)}" height="${num(h - 6 * k)}" rx="${num(1.5 * k)}" fill="url(#money-wave-${d.print})" stroke="${T.ink}" stroke-width="0.18"/>`,
  ];
  // A rosette with the number in a plain disc, right of centre.
  const rx = w * 0.7,
    ry = h * 0.47;
  out.push(`<path d="${rosette(rx, ry, 15 * k, 4 * k, 6.5 * k, 4, 1200)}" fill="none" stroke="${deep}" stroke-width="0.14"/>`);
  out.push(`<path d="${rosette(rx, ry, 10 * k, 3 * k, 4.6 * k, 3, 900)}" fill="none" stroke="${deep}" stroke-width="0.14"/>`);
  out.push(`<circle cx="${num(rx)}" cy="${num(ry)}" r="${num(7 * k)}" fill="white" stroke="${T.ink}" stroke-width="0.25"/>`);
  out.push(text(n.number, rx, ry + 3.6 * k, 10.5 * k, T.ink, ` font-weight="700"`));
  // The value, large at the top left and in words below; the number again bottom right.
  const big = 19 * k,
    bigText = `£${n.number}`,
    bw = textWidth(bigText, big, true);
  out.push(`<rect x="${num(7 * k)}" y="${num(7 * k)}" width="${num(bw + 3 * k)}" height="${num(big * 0.95)}" rx="${num(1.5 * k)}" fill="${fill}"/>`);
  out.push(text(bigText, 8.5 * k + bw / 2, 7 * k + big * 0.78, big, T.ink, ` font-weight="700"`));
  const ws = 6 * k,
    ww = textWidth(n.words, ws, true) * 1.08;
  out.push(`<rect x="${num(7 * k)}" y="${num(h / 2 - 1 * k)}" width="${num(ww + 3 * k)}" height="${num(ws * 1.4)}" rx="${num(1.5 * k)}" fill="${fill}"/>`);
  out.push(text(n.words, 8.5 * k + ww / 2, h / 2 + ws, ws, T.ink, ` font-weight="700" letter-spacing="${num(0.4 * k)}"`));
  const sm = 12 * k,
    sw = textWidth(n.number, sm, true);
  out.push(`<rect x="${num(w - 9 * k - sw)}" y="${num(h - 9 * k - sm * 0.8)}" width="${num(sw + 2 * k)}" height="${num(sm * 0.95)}" fill="${fill}"/>`);
  out.push(text(n.number, w - 8 * k - sw / 2, h - 9 * k, sm, T.ink, ` font-weight="700"`));
  return out.join("");
}

/* ---------- Spaces ---------- */

function spaceSvg(i: Space): string {
  const r = i.sizeMm / 2,
    p = printed(i.answer);
  return (
    `<circle cx="${num(r)}" cy="${num(r)}" r="${num(r - 0.2)}" fill="none" stroke="black" stroke-width="${LINE}" stroke-dasharray="1.2 1"/>` +
    (p ? text(p, r, r + FONT * 0.35, FONT * 1.2, ink(i.answer), ` font-weight="700"`) : "")
  );
}

/* ---------- Layout ---------- */

export const itemSize = (i: Item, d: MoneyDocument) =>
  i.type === "coin" ? { w: COINS[i.coin].mm, h: COINS[i.coin].mm } : i.type === "note" ? noteSize(i.note, d.notes) : { w: i.sizeMm, h: i.sizeMm };
const GAP = 8;
const MARGIN = 1;
const LETTER_ROW = FONT * 1.5;
const LABEL_ROW = FONT * 1.8;
const ROW_GAP = 6;
export type Hit = { itemId: string | null; slot: Slot | "item"; x: number; y: number; width: number; height: number };
export type Placed = { item: Item; index: number; x: number; y: number; w: number; h: number; labelY: number; letterY: number };

/** The room a label takes: an answer takes the room of its text on both copies. */
const labelWidth = (v: Value) => Math.max(BLANK_MM, v.text ? textWidth(v.text) + 2 : 0);
/** The width an item takes in its row: the item, or its label when that is wider. A left-out label takes no room. */
const cellWidth = (i: Item, d: MoneyDocument) => Math.max(itemSize(i, d).w, i.type === "space" || i.label.show === "omit" ? 0 : labelWidth(i.label));
const totalWidth = (d: MoneyDocument) => (d.total ? textWidth(d.total.word) + 3 + labelWidth(d.total.value) * 2 : 0);
function rows(d: MoneyDocument): Item[][] {
  const out: Item[][] = [];
  let row: Item[] = [],
    w = 0;
  for (const i of d.items) {
    const s = cellWidth(i, d);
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
  const rowWidths = grouped.map((row) => row.reduce((a, i, k) => a + cellWidth(i, d) + (k ? GAP : 0), 0));
  const inner = Math.max(...rowWidths);
  // Everything is centred on the widest part: a row of items, or the total line when it is wider.
  const content = Math.max(inner, totalWidth(d));
  let y = MARGIN,
    index = 0;
  grouped.forEach((row, r) => {
    const tall = Math.max(...row.map((i) => itemSize(i, d).h));
    const labelled = row.some((i) => i.type !== "space" && i.label.show !== "omit");
    let x = MARGIN + (content - rowWidths[r]) / 2;
    for (const i of row) {
      const s = itemSize(i, d),
        cell = cellWidth(i, d),
        ix = x + (cell - s.w) / 2,
        iy = y + (tall - s.h) / 2,
        letterY = y + tall + LETTER_ROW * 0.8,
        labelY = y + tall + (d.letters ? LETTER_ROW : 0) + LABEL_ROW * 0.75;
      placed.push({ item: i, index: index++, x: ix, y: iy, w: s.w, h: s.h, labelY, letterY });
      hits.push({ itemId: i.id, slot: "item", x: ix, y: iy, width: s.w, height: s.h });
      // A left-out label in a row with no label row has nowhere to be clicked: the item's own box changes it.
      if (i.type === "space") hits.push({ itemId: i.id, slot: "label", x: ix, y: iy, width: s.w, height: s.h });
      else if (labelled || i.label.show !== "omit") hits.push({ itemId: i.id, slot: "label", x: x + cell / 2 - labelWidth(i.label) / 2, y: labelY - LABEL_ROW * 0.7, width: labelWidth(i.label), height: LABEL_ROW });
      x += cell + GAP;
    }
    y += tall + (d.letters ? LETTER_ROW : 0) + (labelled ? LABEL_ROW : 0) + (r < grouped.length - 1 ? ROW_GAP : 0);
  });
  let notNoteY: number | null = null;
  if (d.notes === "small" && d.items.some((i) => i.type === "note")) {
    notNoteY = y + FONT * 0.9;
    y += FONT * 1.4;
  }
  let totalY: number | null = null;
  if (d.total) {
    y += 4;
    totalY = y + FONT;
    const w = totalWidth(d);
    hits.push({ itemId: null, slot: "total", x: MARGIN + content / 2 - w / 2, y, width: w, height: FONT * 1.6 });
    y += FONT * 1.6;
  }
  const width = content + MARGIN * 2,
    height = y + MARGIN;
  if (inner > 270) issues.push(`The money is ${Math.round(inner)} mm wide, over the 270 mm print width. Put fewer items in each row.`);
  return { width, height, inner, content, placed, hits, issues, notNoteY, totalY };
}
export const exportIssue = (e: Envelope) => layout(e).issues[0] ?? null;
/** Teacher notes that never print. */
export function warnings(e: Envelope): string[] {
  const out: string[] = [];
  const g = layout(e);
  if (g.inner > ROW_MM) out.push(`A row is ${Math.round(g.inner)} mm wide, wider than an A4 page's ${ROW_MM} mm. Nothing is shrunk: put fewer items in each row.`);
  if (e.document.print === "colour") out.push("Colour print is for the board. Booklets print in black and white: switch Print to black and white for printed copies.");
  return out;
}

/* ---------- SVG ---------- */

const LETTERS = "ABCDEFGHIJKL";
/**
 * An item in words, for the SVG's label (screen readers, and Word's alt text after Copy for Word). A coin or note
 * the pupil names on its line is not named here (review USE-01).
 */
function describe(i: Item): string {
  const toName = i.type !== "space" && (i.label.show === "hidden" || (i.label.show === "show" && !i.label.text));
  if (i.type === "coin" && toName) return `${COINS[i.coin].shape === "round" ? "a round" : `a ${COINS[i.coin].shape === "heptagon" ? "seven" : "twelve"}-sided`} coin to name`;
  if (i.type === "note" && toName) return "a note to name";
  if (i.type === "coin") return i.face === "heads" ? `${COINS[i.coin].shape === "round" ? "a" : `a ${COINS[i.coin].shape === "heptagon" ? "seven" : "twelve"}-sided`} coin, heads up` : `${i.coin} coin`;
  if (i.type === "note") return `${i.note} note`;
  return "a space to draw a coin";
}
export function renderSvg(e: Envelope): string {
  const d = e.document,
    g = layout(e),
    out: string[] = [patterns(d), `<rect width="${num(g.width)}" height="${num(g.height)}" fill="white"/>`];
  for (const p of g.placed) {
    const i = p.item,
      cx = p.x + p.w / 2;
    out.push(`<g transform="translate(${num(p.x)} ${num(p.y)})">${i.type === "coin" ? coinSvg(i, d.print) : i.type === "note" ? noteSvg(i, d) : spaceSvg(i)}</g>`);
    if (d.letters) out.push(`<text x="${num(cx)}" y="${num(p.letterY)}" font-family="${FAMILY}" font-style="italic" font-size="${num(FONT)}" text-anchor="middle" fill="black">${LETTERS[p.index]}</text>`);
    if (i.type !== "space" && i.label.show !== "omit") {
      const t = printed(i.label);
      out.push(t ? text(t, cx, p.labelY, FONT, ink(i.label)) : dotted(cx, p.labelY));
    }
  }
  if (g.notNoteY !== null) out.push(text("Not actual size", MARGIN + g.content / 2, g.notNoteY, FONT * 0.85, "black"));
  if (d.total && g.totalY !== null) {
    const v = d.total.value,
      ww = textWidth(d.total.word),
      lw = labelWidth(v) * 2,
      left = MARGIN + g.content / 2 - (ww + 3 + lw) / 2,
      t = printed(v);
    out.push(`<text x="${num(left)}" y="${num(g.totalY)}" font-family="${FAMILY}" font-size="${num(FONT)}" fill="black">${escText(d.total.word)}</text>`);
    if (v.show !== "omit") out.push(t ? text(t, left + ww + 3 + lw / 2, g.totalY, FONT, ink(v)) : dotted(left + ww + 3 + lw / 2, g.totalY + 0.6, lw));
  }
  const label = `Money: ${d.items.map(describe).join(", ")}`;
  return boldLines(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(g.width)}mm" height="${num(g.height)}mm" viewBox="0 0 ${num(g.width)} ${num(g.height)}" role="img" aria-label="${escText(label)}">${out.join("")}</svg>`,
    d.lines,
  );
}

/* ---------- Editor links ---------- */

export const MAX_LINK_LENGTH = 16_000;
export const LINK_PREFIX = "#money=";
export const linkHash = (e: Envelope) => LINK_PREFIX + toBase64Url(canonical(e));
export function editorLink(e: Envelope, base: string): string | null {
  const url = new URL(base);
  url.pathname = url.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/money";
  url.search = "";
  url.hash = linkHash(e);
  return url.href.length <= MAX_LINK_LENGTH ? url.href : null;
}
export function decodeLinkHash(hashText: string): Envelope {
  if (!hashText.startsWith(LINK_PREFIX) || !/^[A-Za-z0-9_-]+$/.test(hashText.slice(LINK_PREFIX.length)) || hashText.length > MAX_LINK_LENGTH)
    throw Error("This is not a supported coins and notes link. Open an editable file instead.");
  try {
    const binary = atob(hashText.slice(LINK_PREFIX.length).replaceAll("-", "+").replaceAll("_", "/"));
    return parseFile(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
  } catch {
    throw Error("This coins and notes link could not be read. Open an editable file instead.");
  }
}
