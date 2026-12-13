import { z } from "zod";
import * as core from "./index";
import { examples } from "./examples";
import { guidance, renderedTextSizesPt } from "../../graph-core/src/print-guidance";
import { LINE_WEIGHTS } from "../../envelope-core/src/house-style";

/** Connector adapter: the same schema and renderer as the browser editor. Nothing is ever counted, simplified or shaded for the pupil. */
export const exampleIds = examples.map((x) => x.id) as [string, ...string[]];
const show = z.enum(["show", "hidden", "omit"]);
const text = z.string().max(core.MAX_TEXT);
export const outputViewSchema = z.enum(["pupil", "answer"]);
const label = z.union([text, z.object({ text, hidden: z.boolean().optional() }).strict()]);
const parts = z.array(z.number().int().min(0).max(core.MAX_PARTS - 1)).max(core.MAX_PARTS);
const common = { shaded: parts.optional(), answer: parts.optional().describe("Hidden shading: drawn only on the answers copy."), label: label.optional() };
const circleInput = z.object({ type: z.literal("circle"), parts: core.circleSchema.shape.parts, sizeMm: core.circleSchema.shape.sizeMm.optional(), ...common }).strict();
const polygonInput = z.object({ type: z.literal("polygon"), sides: core.polygonSchema.shape.sides, sizeMm: core.polygonSchema.shape.sizeMm.optional(), ...common }).strict();
const rectangleInput = z
  .object({ type: z.literal("rectangle"), columns: core.rectangleSchema.shape.columns, rows: core.rectangleSchema.shape.rows.optional(), cellMm: core.rectangleSchema.shape.cellMm.optional(), ...common })
  .strict();
const objectsInput = z
  .object({ type: z.literal("objects"), count: core.objectsSchema.shape.count, object: core.objectsSchema.shape.object.optional(), perRow: core.objectsSchema.shape.perRow.optional(), sizeMm: core.objectsSchema.shape.sizeMm.optional(), ...common })
  .strict();
export const itemInput = z.discriminatedUnion("type", [circleInput, polygonInput, rectangleInput, objectsInput]);
export const specSchema = z
  .object({
    example: z.enum(exampleIds).optional(),
    worked: z.boolean().optional(),
    items: z.array(itemInput).min(1).max(core.MAX_ITEMS).optional(),
    letters: z.boolean().optional(),
    perRow: z.number().int().min(1).max(8).optional(),
    lines: z.enum(LINE_WEIGHTS).optional(),
  })
  .strict();
export const createSchema = z.object({ envelope: core.envelopeSchema.optional(), spec: specSchema.optional(), outputView: outputViewSchema.optional() }).strict();
const itemRef = z.string().max(24).describe('An item ID such as "f1".');
const settingsInput = z.object({ letters: z.boolean(), perRow: z.number().int().min(1).max(8).nullable(), lines: z.enum(LINE_WEIGHTS) }).partial().strict();
export const operationSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("set_label"), itemId: itemRef, text: text.optional(), show: show.optional() }).strict(),
  z.object({ op: z.literal("set_parts"), itemId: itemRef, parts, state: z.enum(["white", "shaded", "answer"]) }).strict(),
  z.object({ op: z.literal("replace_item"), itemId: itemRef, item: itemInput }).strict(),
  z.object({ op: z.literal("add_item"), item: itemInput, after: itemRef.optional() }).strict(),
  z.object({ op: z.literal("remove_item"), itemId: itemRef }).strict(),
  z.object({ op: z.literal("move_item"), itemId: itemRef, by: z.union([z.literal(-1), z.literal(1)]) }).strict(),
  z.object({ op: z.literal("set_settings"), settings: settingsInput }).strict(),
]);
export const revisionSchema = z
  .object({ envelope: core.envelopeSchema, baseHash: z.string().regex(/^[a-f0-9]{64}$/), operations: z.array(operationSchema).max(40), outputView: outputViewSchema.optional() })
  .strict();

function toValue(input: z.infer<typeof label> | undefined): core.Value {
  if (input === undefined) return core.value("", "omit");
  const t = (typeof input === "string" ? input : input.text).trim(),
    hidden = typeof input === "object" && !!input.hidden;
  if (hidden && !t) throw Error("A blank cannot hold a hidden answer. Give its value, then hide it.");
  return core.value(t, hidden ? "hidden" : "show");
}
/** Builds an item from connector input, starting from the editor's defaults. */
export function buildItem(itemId: string, input: z.infer<typeof itemInput>): core.Item {
  let i: core.Item;
  if (input.type === "circle") i = { ...core.newCircle(itemId, input.parts), ...(input.sizeMm !== undefined ? { sizeMm: input.sizeMm } : {}) } as core.Item;
  else if (input.type === "polygon") i = { ...core.newPolygon(itemId, input.sides), ...(input.sizeMm !== undefined ? { sizeMm: input.sizeMm } : {}) } as core.Item;
  else if (input.type === "rectangle") i = { ...core.newRectangle(itemId, input.columns, input.rows ?? 1), ...(input.cellMm ? { cellMm: input.cellMm } : {}) } as core.Item;
  else
    i = {
      ...core.newObjects(itemId, input.count, input.object ?? "circle"),
      ...(input.perRow !== undefined ? { perRow: input.perRow } : {}),
      ...(input.sizeMm !== undefined ? { sizeMm: input.sizeMm } : {}),
    } as core.Item;
  return { ...i, shaded: input.shaded ?? [], answer: input.answer ?? [], label: toValue(input.label) } as core.Item;
}
function settings(e: core.Envelope, s: z.infer<typeof settingsInput>): core.Envelope {
  const n = structuredClone(e),
    d = n.document;
  if (s.letters !== undefined) d.letters = s.letters;
  if (s.perRow === null) delete d.perRow;
  else if (s.perRow !== undefined) d.perRow = s.perRow;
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
    const items = (s.items ?? [{ type: "circle", parts: 4, shaded: [0], label: "" }]).map((i, k) => buildItem(`f${k + 1}`, i));
    e = core.validate({ ...core.create(), document: core.documentOf(items) });
  }
  e = settings(e, { letters: s.letters, perRow: s.perRow, lines: s.lines });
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
        e = core.setLabel(e, op.itemId, { text: op.text, show: op.show });
        break;
      case "set_parts":
        e = core.setParts(e, op.itemId, op.parts, op.state);
        break;
      case "replace_item":
        e = core.replaceItem(e, op.itemId, buildItem(op.itemId, op.item));
        break;
      case "add_item":
        e = core.addItem(e, buildItem("f0", op.item), op.after);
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
  return guidance({ textSizesPt: renderedTextSizesPt(core.renderSvg(shown), 72 / 25.4), gridPitchMm: [], tableRowHeightsMm: [], answerLineLengthsMm: [] });
}
