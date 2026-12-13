import { z } from "zod";
import * as core from "./index";
import { examples } from "./examples";
import { guidance, renderedTextSizesPt } from "../../graph-core/src/print-guidance";
import { LINE_WEIGHTS } from "../../envelope-core/src/house-style";

/** Connector adapter: the same schema and renderer as the browser editor. Nothing is ever counted, added or filled in. */
export const exampleIds = examples.map((x) => x.id) as [string, ...string[]];
const show = z.enum(["show", "hidden", "omit"]);
const text = z.string().max(core.MAX_TEXT);
export const outputViewSchema = z.enum(["pupil", "answer"]);
const count = z.number().int().min(0).max(core.MAX_OBJECTS);
const trackNumber = z.number().int().min(0).max(core.MAX_TRACK);

/** A label or circle: text ("" is a pupil blank) or {text, hidden}. Leave a label out to print nothing. */
const label = z.union([text, z.object({ text, hidden: z.boolean().optional() }).strict()]);
const frameInput = z
  .object({
    type: z.literal("frame"),
    size: core.frameSchema.shape.size.optional(),
    cells: core.frameSchema.shape.cells.optional().describe('One character a cell, row by row: "." empty, "a" first colour, "b" second colour, "?" hidden answer counter.'),
    a: count.optional().describe("Instead of cells: counters in the first colour, filled in reading order."),
    b: count.optional().describe("Then counters in the second colour."),
    hidden: count.optional().describe("Then hidden answer counters (empty cells for pupils)."),
    label: label.optional(),
  })
  .strict();
const objectsInput = z
  .object({
    type: z.literal("objects"),
    object: z.enum(core.OBJECTS).optional(),
    count,
    second: count.optional(),
    answer: count.optional(),
    arrange: core.objectsSchema.shape.arrange.optional(),
    box: z.boolean().optional(),
    ring: count.optional(),
    seed: core.objectsSchema.shape.seed.optional(),
    label: label.optional(),
  })
  .strict();
const partWholeInput = z
  .object({ type: z.literal("part-whole"), whole: label.optional(), parts: z.array(label).min(2).max(3).optional(), label: label.optional() })
  .strict();
const trackInput = z
  .object({
    type: z.literal("track"),
    start: trackNumber.optional(),
    end: trackNumber.optional(),
    perLine: core.trackSchema.shape.perLine.optional(),
    blank: z.array(trackNumber).max(core.MAX_TRACK + 1).optional(),
    hidden: z.array(trackNumber).max(core.MAX_TRACK + 1).optional(),
    ringed: z.array(trackNumber).max(core.MAX_TRACK + 1).optional().describe("Numbers ringed in both copies, such as the start of one more."),
    label: label.optional(),
  })
  .strict();
const cardPart = z.enum(["show", "blank", "hidden", "omit"]);
const cardInput = z
  .object({ type: z.literal("card"), number: z.number().int().min(0).max(core.MAX_CARD), digit: cardPart.optional(), word: cardPart.optional(), label: label.optional() })
  .strict();
const sceneInput = z
  .object({
    type: z.literal("scene"),
    object: z.enum(core.SCENE_OBJECTS).optional(),
    place: z.enum(core.PLACES).optional(),
    position: z.enum(core.POSITIONS),
    second: z.enum(core.SCENE_OBJECTS).optional(),
    label: label.optional(),
  })
  .strict();
export const itemInput = z.discriminatedUnion("type", [frameInput, objectsInput, partWholeInput, trackInput, cardInput, sceneInput]);
export const specSchema = z
  .object({
    example: z.enum(exampleIds).optional(),
    worked: z.boolean().optional(),
    items: z.array(itemInput).min(1).max(core.MAX_ITEMS).optional(),
    print: core.documentSchema.shape.print.optional(),
    letters: z.boolean().optional(),
    perRow: z.number().int().min(1).max(6).optional(),
    align: z.enum(["centre", "left"]).optional().describe("left starts every row at the same place, for comparing rows one-to-one."),
    lines: z.enum(LINE_WEIGHTS).optional(),
  })
  .strict();
export const createSchema = z
  .object({ envelope: core.envelopeSchema.optional(), spec: specSchema.optional(), outputView: outputViewSchema.optional() })
  .strict();
const itemRef = z.string().max(24).describe('An item ID such as "n1".');
const slot = z.enum(["label", "whole", "part0", "part1", "part2"]);
const settingsInput = z
  .object({
    print: core.documentSchema.shape.print,
    letters: z.boolean(),
    perRow: z.number().int().min(1).max(6).nullable(),
    align: z.enum(["centre", "left"]),
    lines: z.enum(LINE_WEIGHTS),
  })
  .partial()
  .strict();
export const operationSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("set_label"), itemId: itemRef, slot: slot.optional().describe("label (default), or a part-whole circle: whole, part0, part1, part2."), text: text.optional(), show: show.optional() }).strict(),
  z.object({ op: z.literal("set_cell"), itemId: itemRef, index: z.number().int().min(0).max(19).describe("0-based, row by row."), cell: z.enum(core.CELL_CODES) }).strict(),
  z.object({ op: z.literal("fill_frame"), itemId: itemRef, a: count, b: count.optional(), hidden: count.optional() }).strict(),
  z.object({ op: z.literal("set_square"), itemId: itemRef, number: trackNumber, state: z.enum(["show", "blank", "hidden"]) }).strict(),
  z.object({ op: z.literal("replace_item"), itemId: itemRef, item: itemInput }).strict(),
  z.object({ op: z.literal("add_item"), item: itemInput, after: itemRef.optional() }).strict(),
  z.object({ op: z.literal("remove_item"), itemId: itemRef }).strict(),
  z.object({ op: z.literal("move_item"), itemId: itemRef, by: z.union([z.literal(-1), z.literal(1)]) }).strict(),
  z.object({ op: z.literal("set_settings"), settings: settingsInput }).strict(),
]);
export const revisionSchema = z
  .object({
    envelope: core.envelopeSchema,
    baseHash: z.string().regex(/^[a-f0-9]{64}$/),
    operations: z.array(operationSchema).max(40),
    outputView: outputViewSchema.optional(),
  })
  .strict();

function toValue(input: z.infer<typeof label> | undefined, absent: core.Value["show"] = "omit"): core.Value {
  if (input === undefined) return core.value("", absent);
  const t = (typeof input === "string" ? input : input.text).trim(),
    hidden = typeof input === "object" && !!input.hidden;
  if (hidden && !t) throw Error("A blank cannot hold a hidden answer. Give its value, then hide it.");
  return core.value(t, hidden ? "hidden" : "show");
}
/** Builds an item from connector input, starting from the editor's defaults. */
export function buildItem(itemId: string, input: z.infer<typeof itemInput>): core.Item {
  if (input.type === "frame") {
    const size = input.size ?? (input.cells ? (input.cells.length as core.Frame["size"]) : 10),
      a = input.a ?? 0,
      b = input.b ?? 0,
      h = input.hidden ?? 0;
    if (input.cells && (input.a !== undefined || input.b !== undefined || input.hidden !== undefined)) throw Error("Give a frame's cells, or its a, b and hidden counts, not both.");
    if (a + b + h > size) throw Error(`A ${size}-cell frame holds at most ${size} counters.`);
    const cells = input.cells ?? "a".repeat(a) + "b".repeat(b) + "?".repeat(h) + ".".repeat(size - a - b - h);
    return { ...core.newFrame(itemId, size), cells, label: toValue(input.label) };
  }
  if (input.type === "objects") {
    const base = core.newObjects(itemId, input.count, input.object ?? "counter");
    return {
      ...base,
      second: input.second ?? 0,
      answer: input.answer ?? 0,
      arrange: input.arrange ?? "row",
      box: input.box ?? input.arrange === "scatter",
      ring: input.ring ?? 0,
      seed: input.seed ?? 1,
      label: toValue(input.label),
    };
  }
  if (input.type === "part-whole")
    return {
      ...core.newPartWhole(itemId),
      whole: toValue(input.whole, "show"),
      parts: (input.parts ?? ["", ""]).map((p) => toValue(p, "show")),
      label: toValue(input.label),
    };
  if (input.type === "track") {
    const start = input.start ?? 0;
    return { ...core.newTrack(itemId, start, input.end ?? Math.min(core.MAX_TRACK, start + 10)), ...(input.perLine ? { perLine: input.perLine } : {}), blank: input.blank ?? [], hidden: input.hidden ?? [], ...(input.ringed?.length ? { ringed: input.ringed } : {}), label: toValue(input.label) };
  }
  if (input.type === "scene")
    return { ...core.newScene(itemId, input.position, input.place ?? "box", input.object ?? "ball"), ...(input.second ? { second: input.second } : {}), label: toValue(input.label, "show") };
  return { ...core.newCard(itemId, input.number), digit: input.digit ?? "show", word: input.word ?? "show", label: toValue(input.label) };
}
function settings(e: core.Envelope, s: z.infer<typeof settingsInput>): core.Envelope {
  const n = structuredClone(e),
    d = n.document;
  if (s.print) d.print = s.print;
  if (s.letters !== undefined) d.letters = s.letters;
  if (s.perRow === null) delete d.perRow;
  else if (s.perRow !== undefined) d.perRow = s.perRow;
  if (s.align === "left") d.align = "left";
  else if (s.align === "centre") delete d.align;
  if (s.lines === "bold") d.lines = "bold";
  else if (s.lines === "normal") delete d.lines;
  return core.validate(n);
}

export function create(input: unknown): core.Envelope {
  const v = createSchema.parse(input);
  if (v.envelope && v.spec) throw Error("Supply spec or envelope, not both.");
  if (v.envelope) return core.validate(v.envelope);
  const s = v.spec;
  if (!s) return core.create();
  if (s.example && s.items) throw Error("Examples already contain their items; revise the result instead.");
  let e: core.Envelope;
  if (s.example) e = examples.find((x) => x.id === s.example)!.make(false);
  else if (s.items) e = core.envelopeOf(core.documentOf(s.items.map((i, k) => buildItem(`n${k + 1}`, i))));
  else e = core.create();
  e = settings(e, { print: s.print, letters: s.letters, perRow: s.perRow, align: s.align, lines: s.lines });
  if (s.worked) e = core.workedVersion(e);
  return e;
}

export async function revise(input: unknown): Promise<core.Envelope> {
  const v = revisionSchema.parse(input);
  if ((await core.hash(v.envelope)) !== v.baseHash) throw Error("stale_hash: Use the exact returned envelope and contentHash.");
  let e = core.validate(structuredClone(v.envelope));
  for (const op of v.operations) {
    switch (op.op) {
      case "set_label":
        e = core.setValue(e, op.itemId, op.slot ?? "label", { text: op.text, show: op.show });
        break;
      case "set_cell":
        e = core.setCell(e, op.itemId, op.index, op.cell);
        break;
      case "fill_frame":
        e = core.fillFrame(e, op.itemId, op.a, op.b ?? 0, op.hidden ?? 0);
        break;
      case "set_square":
        e = core.setSquare(e, op.itemId, op.number, op.state);
        break;
      case "replace_item":
        e = core.replaceItem(e, op.itemId, buildItem(op.itemId, op.item));
        break;
      case "add_item":
        e = core.addItem(e, buildItem("n0", op.item), op.after);
        break;
      case "remove_item":
        e = core.removeItem(e, op.itemId);
        break;
      case "move_item":
        e = core.moveItem(e, op.itemId, op.by);
        break;
      case "set_settings":
        e = settings(e, op.settings);
        break;
    }
  }
  return e;
}

export function printFacts(e: core.Envelope, view: "pupil" | "answer" = "pupil") {
  const shown = core.forView(e, view);
  return guidance({
    textSizesPt: renderedTextSizesPt(core.renderSvg(shown), 72 / 25.4),
    gridPitchMm: [],
    tableRowHeightsMm: [],
    answerLineLengthsMm: [],
  });
}
