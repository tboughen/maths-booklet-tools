/**
 * Measures: reading lengths and scales for Entry Level Certificate Entry 1 (ELC spec 15.1 measure a line to the
 * whole centimetre, 16.1 read simple scales; compare lengths and heights; heavier and lighter) and the GCSE
 * Foundation measuring questions that grow from them.
 *
 * One picture per diagram:
 * - ruler: a TRUE-SIZE centimetre ruler (numbers 0 to n at each centimetre, half-centimetre ticks, optional
 *   millimetre ticks) under a line or a simple object (pencil, crayon, worm, ribbon) that starts at 0 or further
 *   along. The ruler can be left out so pupils measure the true-size line with their own ruler.
 * - compare: two or three objects of different lengths, or towers of unit cubes, lettered A, B, C.
 * - dial: a round weighing-scale dial (kg or g) with numbered major ticks, minor ticks and a pointer.
 * - balance: a two-pan balance with an object in each pan, the heavier side lower (or level).
 *
 * Answers follow the shared conventions: the reading is {text, show}; empty text is a pupil blank (a dotted answer
 * line), "hidden" keeps a saved answer for the answers copy only and "omit" prints nothing. Letters can be ringed on
 * both copies (ringed) or on the answers copy only (answer). The tool never measures, reads or rings for pupils.
 * Every size is a print size in millimetres: 1 cm on the ruler prints 10 mm, and nothing is ever shrunk.
 */
import { z } from "zod";
import { sha256Hex, toBase64Url } from "../../envelope-core/src/index";
import { aboutShape } from "../../envelope-core/src/about";
import { boldLines, LINE_WEIGHTS } from "../../envelope-core/src/house-style";
import { glyphAdvance } from "../../ratio-table-core/src/font-metrics";

/** The renderer version every new measures envelope carries. */
export const RENDERER_VERSION = "measures-1" as const;

export const ANSWER_COLOUR = "#cc0000";
export const SHADE = "#d9d9d9";
export const DARK = "#9a9a9a";
/** Sheet text size: 11 pt, in millimetres. */
export const FONT = (11 * 25.4) / 72;
/** Scale numbers: 10 pt, the house minimum. */
export const SMALL = (10 * 25.4) / 72;
export const FAMILY = "STIX Two Text,serif";
export const MAX_TEXT = 12;
/** An A4 page inside its margins, and the widest print a diagram may take. */
export const ROW_MM = 180;
export const PRINT_MM = 270;
/** One centimetre on the ruler, in millimetres. It is never scaled. */
export const CM = 10;

export const OBJECTS = ["line", "pencil", "crayon", "worm", "ribbon"] as const;
export type ObjectKind = (typeof OBJECTS)[number];
export const OBJECT_NAMES: Record<ObjectKind, string> = { line: "Line", pencil: "Pencil", crayon: "Crayon", worm: "Worm", ribbon: "Ribbon" };
export const LOADS = ["ball", "box", "tin", "cube"] as const;
export type LoadKind = (typeof LOADS)[number];
export const UNITS = ["kg", "g"] as const;
export const MINORS = [1, 2, 4, 5, 10] as const;
export const RULER_CM = { min: 3, max: 20, default: 10 } as const;
export const DIAL_MM = { min: 50, max: 100, default: 70 } as const;
export const CUBE_MM = { min: 6, max: 15, default: 10 } as const;
export const PICTURES = ["ruler", "compare", "dial", "balance"] as const;
export type PictureType = (typeof PICTURES)[number];
export const PICTURE_NAMES: Record<PictureType, string> = { ruler: "Ruler", compare: "Compare lengths", dial: "Scale dial", balance: "Balance" };

/** "omit" (Leave out) keeps the value but prints nothing in either copy, not even a blank. */
const show = z.enum(["show", "hidden", "omit"]);
export const valueSchema = z.object({ text: z.string().max(MAX_TEXT), show }).strict();
/** Lengths are whole or half centimetres. */
const halves = (min: number, max: number) => z.number().min(min).max(max).multipleOf(0.5);
const letters = z.array(z.number().int().min(0).max(2)).max(3);

export const rulerSchema = z
  .object({
    type: z.literal("ruler"),
    /** The ruler's length: it is numbered 0 to lengthCm. */
    lengthCm: z.number().int().min(RULER_CM.min).max(RULER_CM.max),
    /** Millimetre ticks between the centimetre and half-centimetre ticks. */
    mm: z.boolean(),
    /** false leaves the ruler out: pupils measure the true-size line with their own ruler. */
    ruler: z.boolean(),
    object: z.enum(OBJECTS),
    /** Where the object starts on the ruler, in centimetres (0 is the usual question). */
    startCm: halves(0, RULER_CM.max - 0.5),
    /** The object's drawn length in centimetres. */
    objectCm: halves(0.5, RULER_CM.max),
    reading: valueSchema,
  })
  .strict();
export const compareSchema = z
  .object({
    type: z.literal("compare"),
    /** objects: lengths side by side, one above another; towers: towers of unit cubes. */
    style: z.enum(["objects", "towers"]),
    object: z.enum(OBJECTS),
    /** Each item's length in centimetres (objects) or its height in cubes (towers), with an offset for objects. */
    items: z
      .array(z.object({ size: halves(0.5, 15), offsetCm: halves(0, 5) }).strict())
      .min(2)
      .max(3),
    cubeMm: z.number().min(CUBE_MM.min).max(CUBE_MM.max),
    ringed: letters,
    answer: letters,
  })
  .strict();
export const dialSchema = z
  .object({
    type: z.literal("dial"),
    unit: z.enum(UNITS),
    /** The last number on the dial. */
    max: z.number().int().min(2).max(5000),
    /** The gap between numbered ticks. */
    major: z.number().int().min(1).max(1000),
    /** Minor divisions in each numbered gap. */
    minor: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(5), z.literal(10)]),
    /** Where the pointer points. */
    value: z.number().min(0).max(5000),
    sizeMm: z.number().min(DIAL_MM.min).max(DIAL_MM.max),
    reading: valueSchema,
  })
  .strict();
export const balanceSchema = z
  .object({
    type: z.literal("balance"),
    /** The objects in the left (A) and right (B) pans. */
    loads: z.array(z.enum(LOADS)).length(2),
    /** Which pan is lower. The drawing is the question; it is not an answer. */
    heavier: z.enum(["left", "right", "level"]),
    ringed: z.array(z.number().int().min(0).max(1)).max(2),
    answer: z.array(z.number().int().min(0).max(1)).max(2),
  })
  .strict();
export const pictureSchema = z.discriminatedUnion("type", [rulerSchema, compareSchema, dialSchema, balanceSchema]);
export const documentSchema = z
  .object({
    picture: pictureSchema,
    /** Bold lines (U111). Normal lines are the default and are never saved. */
    lines: z
      .enum(LINE_WEIGHTS)
      .transform((v) => (v === "bold" ? v : undefined))
      .optional(),
  })
  .strict();
export const envelopeSchema = z
  .object({ kind: z.literal("measures"), schemaVersion: z.literal(1), rendererVersion: z.literal(RENDERER_VERSION), document: documentSchema, ...aboutShape })
  .strict();
export type Envelope = z.infer<typeof envelopeSchema>;
export type MeasuresDocument = Envelope["document"];
export type Picture = MeasuresDocument["picture"];
export type Ruler = Extract<Picture, { type: "ruler" }>;
export type Compare = Extract<Picture, { type: "compare" }>;
export type Dial = Extract<Picture, { type: "dial" }>;
export type Balance = Extract<Picture, { type: "balance" }>;
export type Value = Ruler["reading"];

export const value = (text = "", visibility: Value["show"] = "show"): Value => ({ text, show: visibility });
/** The picture's reading, where it has one. */
export const readingOf = (p: Picture): Value | null => (p.type === "ruler" || p.type === "dial" ? p.reading : null);
/** How many lettered items the picture has (compare and balance). */
export const letterCount = (p: Picture) => (p.type === "compare" ? p.items.length : p.type === "balance" ? 2 : 0);
/** The unit after the reading. */
export const unitOf = (p: Picture) => (p.type === "dial" ? p.unit : "cm");
/** The value of one small step on a dial. */
export const dialStep = (p: Dial) => p.major / p.minor;
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const isMultiple = (v: number, step: number) => near(Math.round(v / step) * step, v);

/* ---------- Validation ---------- */

const tidy = (t: string) => t.trim().replace(/\s+/g, " ");
export function validate(input: unknown): Envelope {
  const parsed = envelopeSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0],
      path = issue?.path ?? [];
    const leaf = path.at(-1);
    if (leaf === "text") throw Error(`Use at most ${MAX_TEXT} characters in the reading.`);
    if (leaf === "lengthCm") throw Error(`A ruler is ${RULER_CM.min} to ${RULER_CM.max} cm long.`);
    if (leaf === "startCm" || leaf === "objectCm" || leaf === "size" || leaf === "offsetCm") throw Error("Lengths are whole or half centimetres, within the ruler (objects up to 15 cm, 2 to 3 of them).");
    if (path.includes("items")) throw Error("Compare 2 or 3 items, each 0.5 to 15 long.");
    if (leaf === "max" || leaf === "major") throw Error("A dial goes up to a whole number, with numbers every whole step.");
    if (leaf === "minor") throw Error(`Minor divisions are one of ${MINORS.join(", ")}.`);
    if (leaf === "value") throw Error("The pointer points between 0 and the last number.");
    if (leaf === "sizeMm") throw Error(`A dial is ${DIAL_MM.min} to ${DIAL_MM.max} mm across.`);
    if (leaf === "cubeMm") throw Error(`A cube is ${CUBE_MM.min} to ${CUBE_MM.max} mm.`);
    if (path.includes("ringed") || path.includes("answer")) throw Error("Ringed letters are numbered from 0 (A), each once.");
    throw Error("This is not a supported measures file (version 1 is supported).");
  }
  const e = parsed.data,
    p = e.document.picture;
  if (p.type === "ruler") {
    if (p.ruler && p.startCm + p.objectCm > p.lengthCm) throw Error(`The ${p.object} runs past the end of the ${p.lengthCm} cm ruler. Make the ruler longer or the ${p.object} shorter.`);
    if (!p.ruler && p.startCm !== 0) p.startCm = 0;
  }
  if (p.type === "dial") {
    if (p.max % p.major !== 0) throw Error("The last number must be a whole number of numbered steps.");
    const n = p.max / p.major;
    if (n < 2 || n > 12) throw Error("A dial has 2 to 12 numbered steps.");
    if (p.value > p.max) throw Error("The pointer points between 0 and the last number.");
    if (!isMultiple(p.value, dialStep(p))) throw Error(`The pointer must sit on a tick: a multiple of ${num(dialStep(p))} ${p.unit}.`);
  }
  if (p.type === "compare" || p.type === "balance") {
    const n = letterCount(p);
    for (const list of [p.ringed, p.answer]) {
      if (new Set(list).size !== list.length) throw Error("Each letter is ringed once.");
      if (list.some((k) => k >= n)) throw Error(`This picture has letters A to ${"ABC"[n - 1]}.`);
    }
    if (p.ringed.some((k) => p.answer.includes(k))) throw Error("A letter is either ringed or ringed on the answers copy only, not both.");
    p.ringed.sort((a, b) => a - b);
    p.answer.sort((a, b) => a - b);
  }
  if (p.type === "compare" && p.style === "towers") {
    for (const i of p.items) if (!Number.isInteger(i.size) || i.size > 10) throw Error("A tower is 1 to 10 whole cubes.");
  }
  const r = readingOf(p);
  if (r) {
    r.text = tidy(r.text);
    if (!r.text && r.show === "hidden") throw Error("A blank cannot hold a hidden answer. Enter the answer, then hide it.");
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
export function hasHidden(e: Envelope) {
  const p = e.document.picture,
    r = readingOf(p);
  return (!!r && r.show === "hidden" && !!r.text) || ((p.type === "compare" || p.type === "balance") && p.answer.length > 0);
}

/* ---------- Building ---------- */

export const newRuler = (object: ObjectKind = "pencil", objectCm = 7, lengthCm: number = RULER_CM.default): Ruler => ({
  type: "ruler",
  lengthCm,
  mm: false,
  ruler: true,
  object,
  startCm: 0,
  objectCm,
  reading: value(),
});
export const newCompare = (style: Compare["style"] = "objects", sizes: number[] = [6, 9, 4]): Compare => ({
  type: "compare",
  style,
  object: "pencil",
  items: sizes.map((size) => ({ size, offsetCm: 0 })),
  cubeMm: CUBE_MM.default,
  ringed: [],
  answer: [],
});
export const newDial = (unit: Dial["unit"] = "kg", max = 10, major = 1, minor: Dial["minor"] = 2, v = 4): Dial => ({
  type: "dial",
  unit,
  max,
  major,
  minor,
  value: v,
  sizeMm: DIAL_MM.default,
  reading: value(),
});
export const newBalance = (loads: LoadKind[] = ["ball", "box"], heavier: Balance["heavier"] = "left"): Balance => ({ type: "balance", loads: [...loads], heavier, ringed: [], answer: [] });
export const newPicture = (type: PictureType): Picture => (type === "ruler" ? newRuler() : type === "compare" ? newCompare() : type === "dial" ? newDial() : newBalance());
export function documentOf(picture: Picture, extra: Partial<MeasuresDocument> = {}): MeasuresDocument {
  return { picture, ...extra };
}
export const envelopeOf = (picture: Picture, extra: Partial<MeasuresDocument> = {}): Envelope =>
  validate({ kind: "measures", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: documentOf(picture, extra) });
/** A 7 cm pencil on a 10 cm ruler, starting at 0, with a blank for pupils to write its length. */
export function create(): Envelope {
  return envelopeOf(newRuler());
}
const clone = (e: Envelope) => structuredClone(e);
/** Changes the picture's settings (not its type). */
export function updatePicture(e: Envelope, update: (p: Picture) => void): Envelope {
  const n = clone(e),
    type = n.document.picture.type;
  update(n.document.picture);
  if (n.document.picture.type !== type) throw Error("Change the picture type with Picture, not a setting.");
  return validate(n);
}
/** Replaces the picture; the line weight and the title and notes stay. */
export function setPicture(e: Envelope, picture: Picture): Envelope {
  const n = clone(e);
  n.document.picture = structuredClone(picture);
  return validate(n);
}
/** Sets the reading's text and visibility. Hiding an empty reading is refused. */
export function setReading(e: Envelope, change: { text?: string; show?: Value["show"] }): Envelope {
  const n = clone(e),
    v = readingOf(n.document.picture);
  if (!v) throw Error("This picture has no reading. Ring a letter instead.");
  if (change.text !== undefined) v.text = change.text.trim();
  if (!v.text && change.show === "hidden") throw Error("A blank cannot hold a hidden answer. Enter the answer, then hide it.");
  v.show = change.show ?? (!v.text && v.show === "hidden" ? "show" : v.show);
  return validate(n);
}
export type RingState = "none" | "ringed" | "answer";
export function ringState(p: Picture, k: number): RingState {
  if (p.type !== "compare" && p.type !== "balance") return "none";
  return p.ringed.includes(k) ? "ringed" : p.answer.includes(k) ? "answer" : "none";
}
/** Sets one letter's ring: none, ringed on both copies, or ringed on the answers copy only. */
export function setRing(e: Envelope, k: number, state: RingState): Envelope {
  const n = clone(e),
    p = n.document.picture;
  if (p.type !== "compare" && p.type !== "balance") throw Error("Only compare and balance pictures have letters to ring.");
  if (!Number.isInteger(k) || k < 0 || k >= letterCount(p)) throw Error(`This picture has letters A to ${"ABC"[letterCount(p) - 1]}.`);
  p.ringed = p.ringed.filter((x) => x !== k);
  p.answer = p.answer.filter((x) => x !== k);
  if (state === "ringed") p.ringed.push(k);
  if (state === "answer") p.answer.push(k);
  return validate(n);
}
/** The next state when a letter is clicked: none, then ringed (or answers copy only when `answer`), then none. */
export const nextRing = (s: RingState, answer: boolean): RingState => (s !== "none" ? "none" : answer ? "answer" : "ringed");
export function setLines(e: Envelope, lines: "normal" | "bold"): Envelope {
  const n = clone(e);
  if (lines === "bold") n.document.lines = "bold";
  else delete n.document.lines;
  return validate(n);
}
/**
 * The drawn length or pointer value written as a reading, e.g. "7" or "4.5". Used only by the explicit "Use the
 * drawn value" action; nothing is filled automatically.
 */
export function drawnValue(p: Picture): string | null {
  if (p.type === "ruler") return num(p.objectCm);
  if (p.type === "dial") return num(p.value);
  return null;
}

/* ---------- Views ---------- */

const REVEALED = new WeakSet<object>();
/**
 * The answers copy: a hidden reading prints and answers-only rings are drawn; with `mark` both print in the answer
 * colour. Without `mark` (a worked copy the teacher edits on) they become an ordinary reading and ordinary rings.
 */
export function forView(e: Envelope, view: "pupil" | "answer", mark = false): Envelope {
  if (view === "pupil") return e;
  const n = clone(e),
    p = n.document.picture,
    r = readingOf(p);
  if (r && r.show === "hidden" && r.text) {
    if (mark) REVEALED.add(r);
    r.show = "show";
  }
  if (p.type === "compare" || p.type === "balance") {
    if (mark) {
      if (p.answer.length) REVEALED.add(p);
    } else {
      p.ringed = [...p.ringed, ...p.answer].sort((a, b) => a - b);
      p.answer = [];
    }
  }
  return n;
}

/* ---------- Geometry ---------- */

function num(v: number) {
  return String(Math.round(v * 1000) / 1000);
}
const escText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Width of upright STIX Two text in millimetres. */
export const textWidth = (t: string, size = FONT) => [...t].reduce((a, c) => a + glyphAdvance(c), 0) * size;
type Pt = [number, number];
const MARGIN = 1;
const LINE = 0.35;
const TICK = 0.3;
/** Heights of each object, in millimetres; its length is exact. */
export const OBJECT_H: Record<ObjectKind, number> = { line: 4, pencil: 7, crayon: 8, worm: 5, ribbon: 7 };
/** The ruler's body: space before 0 and after the last number, and its height. */
export const RULER_PAD = 5;
export const RULER_H = 13;
export const TICK_MM = { cm: 5, half: 3.5, mm: 2.2 } as const;
const OBJECT_GAP = 1.5;
const BLANK_MM = 25;
const READ_GAP = 7;

export type Hit = { slot: "reading" | "letter"; index: number; x: number; y: number; width: number; height: number };
export type Text = { x: number; y: number; text: string; size: number; anchor: "start" | "middle" | "end"; italic?: boolean };
export type Geometry = {
  width: number;
  height: number;
  hits: Hit[];
  issues: string[];
  /** The x of each centimetre tick, for the true-size checks. */
  cmTicks: number[];
  /** Where the object is drawn: its left and right ends in millimetres. */
  object?: { x0: number; x1: number; y: number; h: number };
  /** Letter centres for rings. */
  letters: Pt[];
  /** The reading line: its centre x, baseline y. */
  reading?: { cx: number; y: number; unitX: number };
};

const readingWidth = (p: Picture) => {
  const r = readingOf(p);
  if (!r || r.show === "omit") return 0;
  return Math.max(BLANK_MM, textWidth(r.text) + 2) + 1.5 + textWidth(unitOf(p));
};
function placeReading(p: Picture, g: Geometry, right: number, y: number) {
  const r = readingOf(p);
  if (!r || r.show === "omit") return y;
  const w = readingWidth(p),
    x0 = right - w,
    box = Math.max(BLANK_MM, textWidth(r.text) + 2),
    cx = x0 + box / 2,
    base = y + READ_GAP;
  g.reading = { cx, y: base, unitX: x0 + box + 1.5 };
  g.hits.push({ slot: "reading", index: 0, x: x0, y: base - FONT * 1.1, width: box, height: FONT * 1.6 });
  return base + FONT * 0.5;
}

function rulerGeometry(p: Ruler): Geometry {
  const g: Geometry = { width: 0, height: 0, hits: [], issues: [], cmTicks: [], letters: [] };
  const h = OBJECT_H[p.object],
    zero = MARGIN + (p.ruler ? RULER_PAD : 0),
    y0 = MARGIN;
  g.object = { x0: zero + p.startCm * CM, x1: zero + (p.startCm + p.objectCm) * CM, y: y0, h };
  let right = MARGIN + p.objectCm * CM,
    bottom = y0 + h;
  if (p.ruler) {
    const top = y0 + h + OBJECT_GAP;
    for (let c = 0; c <= p.lengthCm; c++) g.cmTicks.push(zero + c * CM);
    right = MARGIN + RULER_PAD * 2 + p.lengthCm * CM;
    bottom = top + RULER_H;
  }
  const inner = Math.max(right, MARGIN + readingWidth(p));
  bottom = placeReading(p, g, inner, bottom);
  g.width = inner + MARGIN;
  g.height = bottom + MARGIN;
  return g;
}

/** Row height of an object in a comparison, and the column for its letter. */
const LETTER_COL = 8;
const ROW_GAP = 5;
const TOWER_GAP = 12;
const cubeDepth = (c: number) => c * 0.3;
function compareGeometry(p: Compare): Geometry {
  const g: Geometry = { width: 0, height: 0, hits: [], issues: [], cmTicks: [], letters: [] };
  if (p.style === "objects") {
    const h = OBJECT_H[p.object];
    let y = MARGIN,
      right = 0;
    p.items.forEach((i, k) => {
      const cy = y + h / 2;
      g.letters.push([MARGIN + 3, cy]);
      g.hits.push({ slot: "letter", index: k, x: MARGIN, y: cy - 3.5, width: 6, height: 7 });
      right = Math.max(right, MARGIN + LETTER_COL + (i.offsetCm + i.size) * CM);
      y += h + ROW_GAP + 2;
    });
    g.width = right + MARGIN;
    g.height = y - ROW_GAP - 2 + MARGIN;
    return g;
  }
  const c = p.cubeMm,
    d = cubeDepth(c),
    tallest = Math.max(...p.items.map((i) => i.size)),
    base = MARGIN + d + tallest * c;
  p.items.forEach((_, k) => {
    const x = MARGIN + 2 + k * (c + d + TOWER_GAP),
      cx = x + c / 2,
      cy = base + 5.5;
    g.letters.push([cx, cy]);
    g.hits.push({ slot: "letter", index: k, x: cx - 3.5, y: cy - 3.5, width: 7, height: 7 });
  });
  g.width = MARGIN + 2 + p.items.length * (c + d) + (p.items.length - 1) * TOWER_GAP + 2 + MARGIN;
  g.height = base + 10 + MARGIN;
  return g;
}

/** The dial sweeps 300 degrees: 0 at the lower left, the last number at the lower right. */
export const DIAL_SWEEP = 300;
/** A value's angle in degrees, clockwise from straight up. */
export const dialAngle = (p: Dial, v: number) => -DIAL_SWEEP / 2 + (DIAL_SWEEP * v) / p.max;
const onCircle = (cx: number, cy: number, r: number, deg: number): Pt => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)];
/** Digit height of the scale numbers, for placing them inside the rim. */
const DIGIT_H = SMALL * 0.68;
const RIM_GAP = 2.2;
/** How far a number reaches towards the centre at angle a: half its width across, half its height along. */
const radialHalf = (w: number, a: number) => Math.abs(Math.sin((a * Math.PI) / 180)) * (w / 2) + Math.abs(Math.cos((a * Math.PI) / 180)) * (DIGIT_H / 2);
/** The numbers sit just inside the rim; the ticks start inside the numbers, so the pointer never covers a number. */
function dialRings(p: Dial) {
  const r = p.sizeMm / 2;
  const numbers: { v: number; a: number; rn: number }[] = [];
  let deepest = 0;
  for (let v = 0; v <= p.max + 1e-9; v += p.major) {
    const a = dialAngle(p, v),
      half = radialHalf(textWidth(num(v), SMALL), a);
    numbers.push({ v, a, rn: r - RIM_GAP - half });
    deepest = Math.max(deepest, 2 * half);
  }
  return { r, numbers, ticks: r - RIM_GAP - deepest - 1 };
}
function dialGeometry(p: Dial): Geometry {
  const g: Geometry = { width: 0, height: 0, hits: [], issues: [], cmTicks: [], letters: [] };
  const w = Math.max(p.sizeMm, readingWidth(p));
  const bottom = placeReading(p, g, MARGIN + (w + readingWidth(p)) / 2, MARGIN + p.sizeMm);
  g.width = w + MARGIN * 2;
  g.height = bottom + MARGIN;
  return g;
}
/** The gap between neighbouring dial numbers, against the widest number, for the crowding note. */
export function dialCrowding(p: Dial) {
  const r = p.sizeMm / 2 - RIM_GAP - SMALL,
    step = (DIAL_SWEEP * p.major) / p.max;
  const chord = 2 * r * Math.sin((step * Math.PI) / 360);
  return { chord, widest: textWidth(num(p.max), SMALL) };
}

/** Balance: beam half-length, hanger height, pan width, tilt. */
const BEAM = 45;
const HANGER = 34;
const PAN_W = 36;
const TILT = 8;
const LOAD_SIZE: Record<LoadKind, { w: number; h: number }> = { ball: { w: 14, h: 14 }, box: { w: 18, h: 12 }, tin: { w: 12, h: 16 }, cube: { w: 15, h: 15 } };
function balanceFrame(p: Balance) {
  const cx = MARGIN + BEAM + PAN_W / 2,
    py = MARGIN + 2 + BEAM * Math.sin((TILT * Math.PI) / 180);
  const drop = BEAM * Math.sin((TILT * Math.PI) / 180) * (p.heavier === "left" ? 1 : p.heavier === "right" ? -1 : 0);
  const reach = BEAM * Math.cos(((p.heavier === "level" ? 0 : TILT) * Math.PI) / 180);
  const ends: [Pt, Pt] = [
    [cx - reach, py + drop],
    [cx + reach, py - drop],
  ];
  const pans = ends.map(([x, y]) => [x, y + HANGER] as Pt) as [Pt, Pt];
  const baseY = py + HANGER + 12;
  return { cx, py, ends, pans, baseY };
}
function balanceGeometry(p: Balance): Geometry {
  const g: Geometry = { width: 0, height: 0, hits: [], issues: [], cmTicks: [], letters: [] };
  const f = balanceFrame(p);
  f.pans.forEach(([x, y], k) => {
    const cy = y + 3 + 6;
    g.letters.push([x, cy]);
    g.hits.push({ slot: "letter", index: k, x: x - 3.5, y: cy - 3.5, width: 7, height: 7 });
  });
  const lowest = Math.max(...g.letters.map((l) => l[1]), f.baseY + 4);
  g.width = f.cx * 2;
  g.height = lowest + 4 + MARGIN;
  return g;
}

export function layout(e: Envelope): Geometry {
  const p = e.document.picture;
  const g = p.type === "ruler" ? rulerGeometry(p) : p.type === "compare" ? compareGeometry(p) : p.type === "dial" ? dialGeometry(p) : balanceGeometry(p);
  const inner = g.width - MARGIN * 2;
  if (inner > PRINT_MM) g.issues.push(`The picture is ${Math.round(inner)} mm wide, over the ${PRINT_MM} mm print width. Make it shorter.`);
  return g;
}
export const exportIssue = (e: Envelope) => layout(e).issues[0] ?? null;
/** Teacher notes that never print. */
export function warnings(e: Envelope): string[] {
  const out: string[] = [];
  const p = e.document.picture,
    g = layout(e);
  if (g.width - MARGIN * 2 > ROW_MM) out.push(`The picture is ${Math.round(g.width - 2)} mm wide, wider than an A4 page's ${ROW_MM} mm. Nothing is shrunk: a ${RULER_CM.max} cm ruler fits only on A4 landscape or A3.`);
  const r = readingOf(p),
    drawn = drawnValue(p);
  if (r && r.text && drawn !== null) {
    const typed = Number(r.text.replace(/\s*(cm|kg|g)$/i, ""));
    if (Number.isFinite(typed) && !near(typed, Number(drawn)))
      out.push(`The reading says ${r.text} but the picture shows ${drawn} ${unitOf(p)}. Kept as typed (it may be a deliberate mistake to spot).`);
  }
  if (p.type === "ruler" && !Number.isInteger(p.objectCm) && !p.mm) out.push("A half-centimetre length is easier to read with millimetre ticks on.");
  if (p.type === "dial") {
    const c = dialCrowding(p);
    if (c.chord < c.widest + 1.5) out.push("The dial's numbers are crowded. Make the dial larger or number fewer ticks.");
  }
  if (p.type === "compare" && new Set(p.items.map((i) => i.size)).size < p.items.length) out.push("Two items are the same length. Kept: it may be deliberate.");
  return out;
}

/* ---------- SVG ---------- */

const LETTERS = "ABC";
const text = (x: number, y: number, s: string, size = FONT, anchor = "middle", fill = "black", italic = false) =>
  `<text x="${num(x)}" y="${num(y)}" font-family="${FAMILY}"${italic ? ' font-style="italic"' : ""} font-size="${num(size)}" text-anchor="${anchor}" fill="${fill}">${escText(s)}</text>`;
const path = (pts: Pt[]) => `M${pts.map((p) => `${num(p[0])} ${num(p[1])}`).join("L")}Z`;
const dotted = (cx: number, y: number, w = BLANK_MM) =>
  `<line x1="${num(cx - w / 2)}" y1="${num(y)}" x2="${num(cx + w / 2)}" y2="${num(y)}" stroke="black" stroke-width="0.35" stroke-dasharray="0.1 0.9" stroke-linecap="round"/>`;
const stroke = (w = LINE) => `stroke="black" stroke-width="${w}" stroke-linejoin="round"`;

/** One object, its left end at x and its right end at x + w exactly, top at y. */
export function objectSvg(kind: ObjectKind, x: number, y: number, w: number): string {
  const h = OBJECT_H[kind],
    my = y + h / 2,
    r = x + w;
  if (kind === "line")
    return `<path d="M${num(x)} ${num(my)}H${num(r)}M${num(x)} ${num(my - 1.6)}V${num(my + 1.6)}M${num(r)} ${num(my - 1.6)}V${num(my + 1.6)}" fill="none" ${stroke(0.5)} stroke-linecap="butt"/>`;
  if (kind === "pencil") {
    const t = Math.min(9, w * 0.3),
      b = r - t,
      lead = t * 0.32;
    return [
      `<path d="${path([[x, y], [b, y], [b, y + h], [x, y + h]])}" fill="white" ${stroke()}/>`,
      `<path d="M${num(x)} ${num(y + h / 3)}H${num(b)}M${num(x)} ${num(y + (2 * h) / 3)}H${num(b)}M${num(x + Math.min(3, w * 0.12))} ${num(y)}V${num(y + h)}" fill="none" ${stroke(TICK)}/>`,
      `<path d="${path([[b, y], [r, my], [b, y + h]])}" fill="${SHADE}" ${stroke()}/>`,
      `<path d="${path([[r - lead, my - (h / 2) * (lead / t)], [r, my], [r - lead, my + (h / 2) * (lead / t)]])}" fill="black" ${stroke(TICK)}/>`,
    ].join("");
  }
  if (kind === "crayon") {
    const t = Math.min(6, w * 0.25),
      b = r - t,
      band = Math.min(4, w * 0.12);
    return [
      `<path d="${path([[b, y + 1.2], [r, my - 0.9], [r, my + 0.9], [b, y + h - 1.2]])}" fill="${DARK}" ${stroke()}/>`,
      `<path d="${path([[x, y], [b, y], [b, y + h], [x, y + h]])}" fill="${SHADE}" ${stroke()}/>`,
      `<path d="${path([[x + band, y], [b - band, y], [b - band, y + h], [x + band, y + h]])}" fill="white" ${stroke(TICK)}/>`,
    ].join("");
  }
  if (kind === "worm") {
    const rr = h / 2,
      rings: string[] = [];
    for (let k = x + rr + 2.5; k < r - rr - 1; k += 3) rings.push(`M${num(k)} ${num(y + 0.6)}V${num(y + h - 0.6)}`);
    return [
      `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="${num(rr)}" fill="${SHADE}" ${stroke()}/>`,
      rings.length ? `<path d="${rings.join("")}" fill="none" stroke="black" stroke-width="0.2"/>` : "",
    ].join("");
  }
  const notch = Math.min(2.5, w * 0.15);
  return `<path d="${path([[x, y], [r, y], [r - notch, my], [r, y + h], [x, y + h], [x + notch, my]])}" fill="${SHADE}" ${stroke()}/>`;
}

function rulerSvg(p: Ruler, g: Geometry): string[] {
  const o = g.object!,
    out: string[] = [objectSvg(p.object, o.x0, o.y, o.x1 - o.x0)];
  if (!p.ruler) return out;
  const top = o.y + o.h + OBJECT_GAP,
    left = MARGIN,
    width = RULER_PAD * 2 + p.lengthCm * CM,
    zero = g.cmTicks[0];
  out.push(`<rect x="${num(left)}" y="${num(top)}" width="${num(width)}" height="${RULER_H}" fill="white" ${stroke()}/>`);
  const ticks: string[] = [];
  const steps = p.lengthCm * (p.mm ? 10 : 2);
  for (let k = 0; k <= steps; k++) {
    const mmAt = (k * CM) / (p.mm ? 10 : 2),
      x = zero + mmAt,
      len = near(mmAt % CM, 0) ? TICK_MM.cm : near(mmAt % (CM / 2), 0) ? TICK_MM.half : TICK_MM.mm;
    ticks.push(`M${num(x)} ${num(top)}V${num(top + len)}`);
  }
  out.push(`<path d="${ticks.join("")}" fill="none" stroke="black" stroke-width="${TICK}"/>`);
  g.cmTicks.forEach((x, c) => out.push(text(x, top + TICK_MM.cm + 1 + SMALL * 0.75, String(c), SMALL)));
  out.push(text(left + width - 1.5, top + RULER_H - 1.3, "cm", SMALL, "end"));
  return out;
}

function ringSvg(p: Compare | Balance, g: Geometry): string[] {
  const revealed = REVEALED.has(p),
    out: string[] = [];
  g.letters.forEach(([x, y], k) => {
    const ring = p.ringed.includes(k) ? "black" : revealed && p.answer.includes(k) ? ANSWER_COLOUR : null;
    out.push(text(x, y + FONT * 0.35, LETTERS[k], FONT, "middle", "black", true));
    if (ring) out.push(`<circle cx="${num(x)}" cy="${num(y)}" r="3.2" fill="none" stroke="${ring}" stroke-width="0.4"/>`);
  });
  return out;
}

function compareSvg(p: Compare, g: Geometry): string[] {
  const out: string[] = [];
  if (p.style === "objects") {
    p.items.forEach((i, k) => {
      const [, cy] = g.letters[k],
        h = OBJECT_H[p.object];
      out.push(objectSvg(p.object, MARGIN + LETTER_COL + i.offsetCm * CM, cy - h / 2, i.size * CM));
    });
    return [...out, ...ringSvg(p, g)];
  }
  const c = p.cubeMm,
    d = cubeDepth(c),
    tallest = Math.max(...p.items.map((i) => i.size)),
    base = MARGIN + d + tallest * c;
  p.items.forEach((i, k) => {
    const x = MARGIN + 2 + k * (c + d + TOWER_GAP);
    for (let j = 0; j < i.size; j++) {
      const t = base - (j + 1) * c;
      out.push(`<path d="${path([[x + c, t], [x + c + d, t - d], [x + c + d, t - d + c], [x + c, t + c]])}" fill="${SHADE}" ${stroke()}/>`);
      out.push(`<rect x="${num(x)}" y="${num(t)}" width="${num(c)}" height="${num(c)}" fill="white" ${stroke()}/>`);
    }
    const t = base - i.size * c;
    out.push(`<path d="${path([[x, t], [x + d, t - d], [x + c + d, t - d], [x + c, t]])}" fill="#efefef" ${stroke()}/>`);
  });
  return [...out, ...ringSvg(p, g)];
}

function dialSvg(p: Dial, g: Geometry): string[] {
  const out: string[] = [];
  const w = g.width - MARGIN * 2,
    cx = MARGIN + w / 2,
    cy = MARGIN + p.sizeMm / 2,
    r = p.sizeMm / 2;
  out.push(`<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" fill="white" ${stroke(0.5)}/>`);
  out.push(`<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r - 1.2)}" fill="none" ${stroke(TICK)}/>`);
  const rings = dialRings(p),
    ticks: string[] = [],
    steps = (p.max / p.major) * p.minor;
  for (let k = 0; k <= steps; k++) {
    const v = (k * p.major) / p.minor,
      a = dialAngle(p, v),
      major = k % p.minor === 0,
      mid = !major && p.minor % 2 === 0 && k % (p.minor / 2) === 0,
      len = major ? TICK_MM.cm : mid ? TICK_MM.half : TICK_MM.mm,
      [x1, y1] = onCircle(cx, cy, rings.ticks, a),
      [x2, y2] = onCircle(cx, cy, rings.ticks - len, a);
    ticks.push(`M${num(x1)} ${num(y1)}L${num(x2)} ${num(y2)}`);
  }
  for (const n of rings.numbers) {
    const [tx, ty] = onCircle(cx, cy, n.rn, n.a);
    out.push(text(tx, ty + DIGIT_H / 2, num(n.v), SMALL));
  }
  out.push(`<path d="${ticks.join("")}" fill="none" stroke="black" stroke-width="${TICK}" stroke-linecap="round"/>`);
  out.push(text(cx, cy + r * 0.42, p.unit, FONT));
  // The pointer: a needle from a small hub to just inside the ticks.
  const a = dialAngle(p, p.value),
    tip = onCircle(cx, cy, rings.ticks - 0.2, a),
    tail = onCircle(cx, cy, 5, a + 180),
    s1 = onCircle(cx, cy, 1.1, a + 90),
    s2 = onCircle(cx, cy, 1.1, a - 90);
  out.push(`<path d="${path([tip, s1, tail, s2])}" fill="black" ${stroke(0.2)}/>`);
  out.push(`<circle cx="${num(cx)}" cy="${num(cy)}" r="1.8" fill="white" ${stroke(0.5)}/>`);
  return out;
}

function loadSvg(kind: LoadKind, cx: number, bottom: number): string {
  const { w, h } = LOAD_SIZE[kind],
    x = cx - w / 2,
    y = bottom - h;
  if (kind === "ball") return `<circle cx="${num(cx)}" cy="${num(bottom - h / 2)}" r="${num(h / 2)}" fill="${SHADE}" ${stroke()}/>`;
  if (kind === "box") return `<rect x="${num(x)}" y="${num(y)}" width="${w}" height="${h}" fill="${SHADE}" ${stroke()}/><path d="M${num(cx)} ${num(y)}V${num(bottom)}" ${stroke(TICK)}/>`;
  if (kind === "tin") {
    const e = 1.6;
    return `<path d="M${num(x)} ${num(y + e)}V${num(bottom - e)}A${num(w / 2)} ${e} 0 0 0 ${num(x + w)} ${num(bottom - e)}V${num(y + e)}Z" fill="${SHADE}" ${stroke()}/><ellipse cx="${num(cx)}" cy="${num(y + e)}" rx="${num(w / 2)}" ry="${e}" fill="#efefef" ${stroke()}/>`;
  }
  const d = 4,
    f = w - d;
  return [
    `<path d="${path([[x + f, bottom], [x + f, bottom - f], [x + w, bottom - f - d], [x + w, bottom - d]])}" fill="${SHADE}" ${stroke()}/>`,
    `<path d="${path([[x, bottom - f], [x + d, bottom - f - d], [x + w, bottom - f - d], [x + f, bottom - f]])}" fill="#efefef" ${stroke()}/>`,
    `<rect x="${num(x)}" y="${num(bottom - f)}" width="${num(f)}" height="${num(f)}" fill="white" ${stroke()}/>`,
  ].join("");
}

function balanceSvg(p: Balance, g: Geometry): string[] {
  const f = balanceFrame(p),
    out: string[] = [];
  // Stand: a base and a post up to the pivot.
  out.push(`<path d="${path([[f.cx - 15, f.baseY + 4], [f.cx - 10, f.baseY], [f.cx + 10, f.baseY], [f.cx + 15, f.baseY + 4]])}" fill="${SHADE}" ${stroke()}/>`);
  out.push(`<path d="${path([[f.cx - 1.5, f.baseY], [f.cx - 1.5, f.py + 2], [f.cx + 1.5, f.py + 2], [f.cx + 1.5, f.baseY]])}" fill="white" ${stroke()}/>`);
  f.ends.forEach(([x, y], k) => {
    const [px, py] = f.pans[k];
    out.push(`<path d="M${num(x)} ${num(y)}L${num(px - PAN_W / 2 + 2)} ${num(py)}M${num(x)} ${num(y)}L${num(px + PAN_W / 2 - 2)} ${num(py)}" fill="none" ${stroke(TICK)}/>`);
    out.push(loadSvg(p.loads[k], px, py));
    out.push(`<path d="M${num(px - PAN_W / 2)} ${num(py)}H${num(px + PAN_W / 2)}Q${num(px)} ${num(py + 6)} ${num(px - PAN_W / 2)} ${num(py)}Z" fill="white" ${stroke()}/>`);
  });
  out.push(`<path d="M${num(f.ends[0][0])} ${num(f.ends[0][1])}L${num(f.ends[1][0])} ${num(f.ends[1][1])}" fill="none" stroke="black" stroke-width="1.4" stroke-linecap="round"/>`);
  out.push(`<circle cx="${num(f.cx)}" cy="${num(f.py)}" r="1.6" fill="white" ${stroke(0.5)}/>`);
  return [...out, ...ringSvg(p, g)];
}

function readingSvg(p: Picture, g: Geometry): string[] {
  const r = readingOf(p);
  if (!r || r.show === "omit" || !g.reading) return [];
  const { cx, y, unitX } = g.reading,
    shownText = r.show === "show" ? r.text : "";
  const fill = REVEALED.has(r) ? ANSWER_COLOUR : "black";
  // A written reading sits just before its unit, as a pupil writes it on the dotted line.
  return [shownText ? text(unitX - 1.5, y, shownText, FONT, "end", fill) : dotted(cx, y), text(unitX, y, unitOf(p), FONT, "start")];
}

/**
 * The picture in words, for the SVG's label (screen readers, and Word's alt text after Copy for Word). It says
 * only what the pupil copy gives: a reading the pupil writes is never in it (review USE-01).
 */
function describe(p: Picture): string {
  const r = readingOf(p),
    given = !!r && r.show === "show" && !!r.text;
  if (p.type === "ruler")
    return !p.ruler
      ? `a ${p.object}, drawn true size, to measure`
      : given
        ? `a ${p.object} on a ${p.lengthCm} cm ruler, from ${num(p.startCm)} cm to ${num(p.startCm + p.objectCm)} cm`
        : `a ${p.object} on a ${p.lengthCm} cm ruler, from ${num(p.startCm)} cm, to measure`;
  if (p.type === "compare")
    return p.style === "towers" ? `towers of ${p.items.map((i) => i.size).join(", ")} cubes, lettered A to ${LETTERS[p.items.length - 1]}` : `${p.items.length} ${p.object}s lettered A to ${LETTERS[p.items.length - 1]}`;
  if (p.type === "dial") return `a scale dial from 0 to ${p.max} ${p.unit}${given ? ` with the pointer at ${num(p.value)} ${p.unit}` : ", to read"}`;
  return `a balance with a ${p.loads[0]} (A) and a ${p.loads[1]} (B), ${p.heavier === "level" ? "level" : `the ${p.heavier} pan lower`}`;
}

export function renderSvg(e: Envelope): string {
  const d = e.document,
    p = d.picture,
    g = layout(e);
  const body = p.type === "ruler" ? rulerSvg(p, g) : p.type === "compare" ? compareSvg(p, g) : p.type === "dial" ? dialSvg(p, g) : balanceSvg(p, g);
  const out = [`<rect width="${num(g.width)}" height="${num(g.height)}" fill="white"/>`, ...body, ...readingSvg(p, g)];
  return boldLines(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(g.width)}mm" height="${num(g.height)}mm" viewBox="0 0 ${num(g.width)} ${num(g.height)}" role="img" aria-label="${escText(`Measures: ${describe(p)}`)}">${out.join("")}</svg>`,
    d.lines,
  );
}

/* ---------- Editor links ---------- */

export const MAX_LINK_LENGTH = 16_000;
export const LINK_PREFIX = "#measures=";
export const linkHash = (e: Envelope) => LINK_PREFIX + toBase64Url(canonical(e));
export function editorLink(e: Envelope, baseUrl: string): string | null {
  const url = new URL(baseUrl);
  url.pathname = url.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/measures";
  url.search = "";
  url.hash = linkHash(e);
  return url.href.length <= MAX_LINK_LENGTH ? url.href : null;
}
export function decodeLinkHash(hashText: string): Envelope {
  if (!hashText.startsWith(LINK_PREFIX) || !/^[A-Za-z0-9_-]+$/.test(hashText.slice(LINK_PREFIX.length)) || hashText.length > MAX_LINK_LENGTH)
    throw Error("This is not a supported measures link. Open an editable file instead.");
  try {
    const binary = atob(hashText.slice(LINK_PREFIX.length).replaceAll("-", "+").replaceAll("_", "/"));
    return parseFile(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
  } catch {
    throw Error("This measures link could not be read. Open an editable file instead.");
  }
}
