import { z } from "zod";
import * as core from "./index";
import { examples } from "./examples";
import { guidance, renderedTextSizesPt } from "../../graph-core/src/print-guidance";
import { LINE_WEIGHTS } from "../../envelope-core/src/house-style";

/** Connector adapter: the same schema and renderer as the browser editor. Nothing is ever measured, read or ringed for the pupil. */
export const exampleIds = examples.map((x) => x.id) as [string, ...string[]];
const show = z.enum(["show", "hidden", "omit"]);
const text = z.string().max(core.MAX_TEXT);
export const outputViewSchema = z.enum(["pupil", "answer"]);
const reading = z.union([text, z.object({ text, hidden: z.boolean().optional() }).strict()]).describe('The reading: "" is a pupil blank (dotted line), {text, hidden:true} a hidden answer; left out prints nothing.');
const r = core.rulerSchema.shape,
  c = core.compareSchema.shape,
  dl = core.dialSchema.shape,
  b = core.balanceSchema.shape;
const rulerInput = z
  .object({ type: z.literal("ruler"), objectCm: r.objectCm, lengthCm: r.lengthCm.optional(), object: r.object.optional(), startCm: r.startCm.optional(), mm: r.mm.optional(), ruler: r.ruler.optional(), reading: reading.optional() })
  .strict();
const compareInput = z
  .object({
    type: z.literal("compare"),
    sizes: z.array(z.number().min(0.5).max(15).multipleOf(0.5)).min(2).max(3).describe("Lengths in cm (objects) or heights in cubes (towers), A first."),
    style: c.style.optional(),
    object: c.object.optional(),
    offsetsCm: z.array(z.number().min(0).max(5).multipleOf(0.5)).max(3).optional(),
    cubeMm: c.cubeMm.optional(),
    ringed: c.ringed.optional(),
    answer: c.answer.optional().describe("Letters (0 = A) ringed only on the answers copy."),
  })
  .strict();
const dialInput = z
  .object({ type: z.literal("dial"), max: dl.max, major: dl.major, value: dl.value, unit: dl.unit.optional(), minor: dl.minor.optional(), sizeMm: dl.sizeMm.optional(), reading: reading.optional() })
  .strict();
const balanceInput = z
  .object({ type: z.literal("balance"), heavier: b.heavier, loads: b.loads.optional(), ringed: b.ringed.optional(), answer: b.answer.optional().describe("Letters (0 = A, 1 = B) ringed only on the answers copy.") })
  .strict();
export const pictureInput = z.discriminatedUnion("type", [rulerInput, compareInput, dialInput, balanceInput]);
export const specSchema = z
  .object({ example: z.enum(exampleIds).optional(), worked: z.boolean().optional(), picture: pictureInput.optional(), lines: z.enum(LINE_WEIGHTS).optional() })
  .strict();
export const createSchema = z.object({ envelope: core.envelopeSchema.optional(), spec: specSchema.optional(), outputView: outputViewSchema.optional() }).strict();
const letter = z.number().int().min(0).max(2).describe("0 = A, 1 = B, 2 = C.");
export const operationSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("set_picture"), picture: pictureInput }).strict(),
  z.object({ op: z.literal("set_reading"), text: text.optional(), show: show.optional() }).strict(),
  z.object({ op: z.literal("set_ring"), letter, state: z.enum(["none", "ringed", "answer"]) }).strict(),
  z.object({ op: z.literal("set_settings"), settings: z.object({ lines: z.enum(LINE_WEIGHTS) }).strict() }).strict(),
]);
export const revisionSchema = z
  .object({ envelope: core.envelopeSchema, baseHash: z.string().regex(/^[a-f0-9]{64}$/), operations: z.array(operationSchema).max(40), outputView: outputViewSchema.optional() })
  .strict();

function toValue(input: z.infer<typeof reading> | undefined): core.Value {
  if (input === undefined) return core.value("", "omit");
  const t = (typeof input === "string" ? input : input.text).trim(),
    hidden = typeof input === "object" && !!input.hidden;
  if (hidden && !t) throw Error("A blank cannot hold a hidden answer. Give its value, then hide it.");
  return core.value(t, hidden ? "hidden" : "show");
}
const given = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
/** Builds a picture from connector input, starting from the editor's defaults. */
export function buildPicture(input: z.infer<typeof pictureInput>): core.Picture {
  if (input.type === "ruler") {
    const { reading: rd, ...rest } = input;
    return { ...core.newRuler(), lengthCm: Math.max(core.RULER_CM.default, Math.ceil((input.startCm ?? 0) + input.objectCm)), ...given(rest), reading: toValue(rd) } as core.Picture;
  }
  if (input.type === "compare") {
    const p = core.newCompare(input.style ?? "objects", input.sizes);
    p.items.forEach((i, k) => (i.offsetCm = input.offsetsCm?.[k] ?? 0));
    return { ...p, ...given({ object: input.object, cubeMm: input.cubeMm, ringed: input.ringed, answer: input.answer }) };
  }
  if (input.type === "dial") {
    const { reading: rd, ...rest } = input;
    return { ...core.newDial(), ...given(rest), reading: toValue(rd) } as core.Picture;
  }
  return { ...core.newBalance(input.loads ?? ["ball", "box"], input.heavier), ...given({ ringed: input.ringed, answer: input.answer }) };
}

export function create(input: unknown): core.Envelope {
  const v = createSchema.parse(input);
  if (v.envelope && v.spec) throw Error("Supply spec or envelope, not both.");
  if (v.envelope) return core.validate(v.envelope);
  const s = v.spec;
  if (!s) return core.create();
  if (s.example && s.picture) throw Error("Examples already contain their picture; revise the result instead.");
  let e = s.example ? examples.find((x) => x.id === s.example)!.make(false) : s.picture ? core.envelopeOf(buildPicture(s.picture)) : core.create();
  if (s.lines) e = core.setLines(e, s.lines);
  if (s.worked) e = core.forView(e, "answer");
  return e;
}

export async function revise(input: unknown): Promise<core.Envelope> {
  const v = revisionSchema.parse(input);
  if ((await core.hash(v.envelope)) !== v.baseHash) throw Error("stale_hash: Use the exact returned envelope and contentHash.");
  let e = core.validate(structuredClone(v.envelope));
  for (const op of v.operations) {
    if (op.op === "set_picture") e = core.setPicture(e, buildPicture(op.picture));
    else if (op.op === "set_reading") e = core.setReading(e, { text: op.text, show: op.show });
    else if (op.op === "set_ring") e = core.setRing(e, op.letter, op.state);
    else e = core.setLines(e, op.settings.lines);
  }
  return e;
}

export function printFacts(e: core.Envelope, view: "pupil" | "answer" = "pupil") {
  const shown = core.forView(e, view);
  return guidance({ textSizesPt: renderedTextSizesPt(core.renderSvg(shown), 72 / 25.4), gridPitchMm: [], tableRowHeightsMm: [], answerLineLengthsMm: [] });
}
