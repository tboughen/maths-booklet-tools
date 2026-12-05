import { z } from "zod";
import * as core from "./index";
import { examples } from "./examples";
import { guidance, renderedTextSizesPt } from "../../graph-core/src/print-guidance";
import { LINE_WEIGHTS } from "../../envelope-core/src/house-style";

/** Connector adapter: the same schema and renderer as the browser editor. Nothing is ever added up or filled in. */
export const exampleIds = examples.map((x) => x.id) as [string, ...string[]];
const show = z.enum(["show", "hidden", "omit"]);
const text = z.string().max(core.MAX_TEXT);
export const outputViewSchema = z.enum(["pupil", "answer"]);

/** A label: text ("" is a pupil blank) or {text, hidden}. Leave it out to print nothing. */
const item = z.union([text, z.object({ text, hidden: z.boolean().optional() }).strict()]);
const coinInput = z
  .object({
    type: z.literal("coin"),
    coin: core.coinSchema.shape.coin,
    face: core.coinSchema.shape.face.optional(),
    label: item.optional(),
  })
  .strict();
const noteInput = z.object({ type: z.literal("note"), note: core.noteSchema.shape.note, label: item.optional() }).strict();
const spaceInput = z
  .object({ type: z.literal("space"), sizeMm: core.spaceSchema.shape.sizeMm.optional(), answer: item.optional() })
  .strict();
export const itemInput = z.discriminatedUnion("type", [coinInput, noteInput, spaceInput]);
const totalInput = z.object({ word: z.string().min(1).max(core.MAX_TOTAL_WORD).optional(), value: item.optional() }).strict();
export const specSchema = z
  .object({
    example: z.enum(exampleIds).optional(),
    worked: z.boolean().optional(),
    items: z.array(itemInput).min(1).max(core.MAX_ITEMS).optional(),
    print: core.documentSchema.shape.print.optional(),
    notes: core.documentSchema.shape.notes.optional(),
    letters: z.boolean().optional(),
    perRow: z.number().int().min(1).max(8).optional(),
    total: totalInput.optional(),
    lines: z.enum(LINE_WEIGHTS).optional(),
  })
  .strict();
export const createSchema = z
  .object({ envelope: core.envelopeSchema.optional(), spec: specSchema.optional(), outputView: outputViewSchema.optional() })
  .strict();
const itemRef = z.string().max(24).describe('An item ID such as "m1".');
const settingsInput = z
  .object({
    print: core.documentSchema.shape.print,
    notes: core.documentSchema.shape.notes,
    letters: z.boolean(),
    perRow: z.number().int().min(1).max(8).nullable(),
    total: totalInput.nullable(),
    lines: z.enum(LINE_WEIGHTS),
  })
  .partial()
  .strict();
export const operationSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("set_label"), itemId: itemRef, text: text.optional(), show: show.optional() }).strict(),
  z.object({ op: z.literal("set_total"), text: text.optional(), show: show.optional() }).strict(),
  z.object({ op: z.literal("replace_item"), itemId: itemRef, item: itemInput }).strict(),
  z.object({ op: z.literal("add_item"), item: itemInput, after: itemRef.optional() }).strict(),
  z.object({ op: z.literal("remove_item"), itemId: itemRef }).strict(),
  z.object({ op: z.literal("move_item"), itemId: itemRef, by: z.union([z.literal(-1), z.literal(1)]) }).strict(),
  z
    .object({
      op: z.literal("set_faces"),
      faces: z.union([core.coinSchema.shape.face, z.array(core.coinSchema.shape.face).min(1).max(core.MAX_ITEMS)]).describe('"value", "heads", or one face per coin in order.'),
    })
    .strict(),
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

function toValue(input: z.infer<typeof item> | undefined, absent: core.Value["show"] = "omit"): core.Value {
  if (input === undefined) return core.value("", absent);
  const t = (typeof input === "string" ? input : input.text).trim(),
    hidden = typeof input === "object" && !!input.hidden;
  if (hidden && !t) throw Error("A blank cannot hold a hidden answer. Give its value, then hide it.");
  return core.value(t, hidden ? "hidden" : "show");
}
/** Builds an item from connector input, starting from the editor's defaults. */
export function buildItem(itemId: string, input: z.infer<typeof itemInput>): core.Item {
  if (input.type === "coin") return { ...core.newCoin(itemId, input.coin, input.face ?? "value"), label: toValue(input.label) };
  if (input.type === "note") return { ...core.newNote(itemId, input.note), label: toValue(input.label) };
  return { ...core.newSpace(itemId), ...(input.sizeMm !== undefined ? { sizeMm: input.sizeMm } : {}), answer: toValue(input.answer, "show") };
}
/** A total line from its input, keeping the word and answer already saved when the input leaves them out. */
const buildTotal = (t: z.infer<typeof totalInput>, was?: core.MoneyDocument["total"]) => ({
  word: t.word ?? was?.word ?? "Total",
  value: t.value === undefined && was ? was.value : toValue(t.value, "show"),
});
function settings(e: core.Envelope, s: z.infer<typeof settingsInput>): core.Envelope {
  const n = structuredClone(e),
    d = n.document;
  if (s.print) d.print = s.print;
  if (s.notes) d.notes = s.notes;
  if (s.letters !== undefined) d.letters = s.letters;
  if (s.perRow === null) delete d.perRow;
  else if (s.perRow !== undefined) d.perRow = s.perRow;
  if (s.total === null) delete d.total;
  else if (s.total) d.total = buildTotal(s.total, d.total);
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
  else {
    const items = (s.items ?? [{ type: "coin", coin: "10p", label: "" }]).map((i, k) => buildItem(`m${k + 1}`, i));
    e = core.validate({ ...core.create(), document: core.documentOf(items) });
  }
  e = settings(e, { print: s.print, notes: s.notes, letters: s.letters, perRow: s.perRow, total: s.total, lines: s.lines });
  if (s.worked) e = core.forView(e, "answer");
  return e;
}

export async function revise(input: unknown): Promise<core.Envelope> {
  const v = revisionSchema.parse(input);
  if ((await core.hash(v.envelope)) !== v.baseHash) throw Error("stale_hash: Use the exact returned envelope and contentHash.");
  let e = core.validate(structuredClone(v.envelope));
  for (const op of v.operations) {
    switch (op.op) {
      case "set_label":
        e = core.setValue(e, { itemId: op.itemId }, { text: op.text, show: op.show });
        break;
      case "set_total":
        e = core.setValue(e, "total", { text: op.text, show: op.show });
        break;
      case "replace_item":
        e = core.replaceItem(e, op.itemId, buildItem(op.itemId, op.item));
        break;
      case "add_item":
        e = core.addItem(e, buildItem("m0", op.item), op.after);
        break;
      case "remove_item":
        e = core.removeItem(e, op.itemId);
        break;
      case "move_item":
        e = core.moveItem(e, op.itemId, op.by);
        break;
      case "set_faces":
        e = core.setFaces(e, op.faces);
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
