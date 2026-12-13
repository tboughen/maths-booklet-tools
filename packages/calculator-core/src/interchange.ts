import { z } from "zod";
import * as core from "./index";
import { examples } from "./examples";
import { guidance, renderedTextSizesPt } from "../../graph-core/src/print-guidance";
import { LINE_WEIGHTS } from "../../envelope-core/src/house-style";

/** Connector adapter: the same schema and renderer as the browser editor. Nothing is ever calculated for the pupil. */
export const exampleIds = examples.map((x) => x.id) as [string, ...string[]];
export const outputViewSchema = z.enum(["pupil", "answer"]);
/** A part as text (shown) or {text, state}; a blank is {text: "", state: "blank"}. */
const partInput = z.union([z.string().max(60), core.partSchema]);
const resultInput = z.discriminatedUnion("format", [
  z.object({ format: z.literal("standard"), mantissa: partInput, exponent: partInput }).strict(),
  z.object({ format: z.literal("e"), mantissa: partInput, exponent: partInput, pad: z.boolean().optional() }).strict(),
  z.object({ format: z.literal("decimal"), value: partInput }).strict(),
]);
const displayInput = z
  .object({ input: partInput.nullable().optional(), result: resultInput.nullable().optional(), indicators: z.boolean().optional(), widthMm: core.displaySchema.shape.widthMm.optional() })
  .strict();
const keyInput = z.object({ key: core.keySchema.shape.key, state: z.enum(core.STATES).optional() }).strict();
export const specSchema = z
  .object({
    example: z.enum(exampleIds).optional(),
    worked: z.boolean().optional(),
    display: displayInput.nullable().optional(),
    /** Keys as objects, or `sequence`: "3.2 ×10^x 5 =" (numbers split into digit keys, all shown). */
    keys: z.array(keyInput).max(core.MAX_KEYS).optional(),
    sequence: z.string().max(120).optional(),
    keysPerRow: z.number().int().min(1).max(core.MAX_PER_ROW).optional(),
    lines: z.enum(LINE_WEIGHTS).optional(),
  })
  .strict();
export const createSchema = z.object({ envelope: core.envelopeSchema.optional(), spec: specSchema.optional(), outputView: outputViewSchema.optional() }).strict();
export const operationSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("set_display"), display: displayInput.nullable() }).strict(),
  z.object({ op: z.literal("set_keys"), keys: z.array(keyInput).max(core.MAX_KEYS) }).strict(),
  z.object({ op: z.literal("set_sequence"), sequence: z.string().max(120) }).strict(),
  z.object({ op: z.literal("set_state"), part: z.string().regex(/^(input|mantissa|exponent|value|key\d{1,2})$/), state: z.enum(core.STATES) }).strict(),
  z.object({ op: z.literal("set_settings"), settings: z.object({ lines: z.enum(LINE_WEIGHTS), keysPerRow: z.number().int().min(1).max(core.MAX_PER_ROW).nullable() }).partial().strict() }).strict(),
]);
export const revisionSchema = z
  .object({ envelope: core.envelopeSchema, baseHash: z.string().regex(/^[a-f0-9]{64}$/), operations: z.array(operationSchema).max(40), outputView: outputViewSchema.optional() })
  .strict();

const toPart = (p: z.infer<typeof partInput>): core.Part => (typeof p === "string" ? core.part(p) : p);
function toDisplay(d: z.infer<typeof displayInput>): core.Display {
  const r = d.result;
  const result: core.Result | null = !r
    ? null
    : r.format === "decimal"
    ? { format: "decimal", value: toPart(r.value) }
    : r.format === "e"
    ? { format: "e", mantissa: toPart(r.mantissa), exponent: toPart(r.exponent), pad: r.pad ?? false }
    : { format: "standard", mantissa: toPart(r.mantissa), exponent: toPart(r.exponent) };
  return { input: d.input == null ? null : toPart(d.input), result, indicators: d.indicators ?? false, widthMm: d.widthMm ?? core.WIDTH_MM.default };
}
const toKeys = (keys: z.infer<typeof keyInput>[]): core.Key[] => keys.map((k) => ({ key: k.key, state: k.state ?? (k.key === "" ? "blank" : "shown") }));

export function create(input: unknown): core.Envelope {
  const v = createSchema.parse(input);
  if (v.envelope && v.spec) throw Error("Supply spec or envelope, not both.");
  if (v.envelope) return core.validate(v.envelope);
  const s = v.spec;
  if (!s) return core.create();
  if (s.example && (s.display !== undefined || s.keys || s.sequence)) throw Error("Examples already contain their display and keys; revise the result instead.");
  if (s.keys && s.sequence) throw Error("Give keys or sequence, not both.");
  let e = s.example
    ? examples.find((x) => x.id === s.example)!.make(false)
    : core.setDocument(core.create(), (d) => {
        d.display = s.display === undefined ? (s.keys || s.sequence ? null : core.newDisplay()) : s.display === null ? null : toDisplay(s.display);
        d.keys = s.sequence ? core.keysFromSequence(s.sequence) : s.keys ? toKeys(s.keys) : [];
        if (s.keysPerRow) d.keysPerRow = s.keysPerRow;
      });
  if (s.lines) e = core.setLines(e, s.lines);
  if (s.worked) e = core.forView(e, "answer");
  return e;
}

export async function revise(input: unknown): Promise<core.Envelope> {
  const v = revisionSchema.parse(input);
  if ((await core.hash(v.envelope)) !== v.baseHash) throw Error("stale_hash: Use the exact returned envelope and contentHash.");
  let e = core.validate(structuredClone(v.envelope));
  for (const op of v.operations) {
    if (op.op === "set_display") e = core.setDocument(e, (d) => void (d.display = op.display === null ? null : toDisplay(op.display)));
    else if (op.op === "set_keys") e = core.setDocument(e, (d) => void (d.keys = toKeys(op.keys)));
    else if (op.op === "set_sequence") e = core.setDocument(e, (d) => void (d.keys = core.keysFromSequence(op.sequence)));
    else if (op.op === "set_state")
      e = core.setDocument(e, (d) => {
        const r = d.display?.result;
        const target =
          op.part === "input" ? d.display?.input : op.part === "value" ? (r?.format === "decimal" ? r.value : null) : op.part === "mantissa" || op.part === "exponent" ? (r && r.format !== "decimal" ? r[op.part] : null) : null;
        if (op.part.startsWith("key")) {
          const k = d.keys[Number(op.part.slice(3))];
          if (!k) throw Error(`There is no ${op.part}: keys are key0 to key${d.keys.length - 1}.`);
          if (op.state === "blank") k.key = "";
          if (op.state !== "blank" && k.key === "") throw Error(`${op.part} is blank; set_keys to give it a key first.`);
          k.state = op.state;
          return;
        }
        if (!target) throw Error(`This display has no ${op.part}.`);
        if (op.state !== "blank" && target.text === "") throw Error(`${op.part} is blank; set_display to give it text first.`);
        Object.assign(target, core.withState(target, op.state));
      });
    else {
      if (op.settings.lines) e = core.setLines(e, op.settings.lines);
      const per = op.settings.keysPerRow;
      if (per !== undefined)
        e = core.setDocument(e, (d) => {
          if (per === null) delete d.keysPerRow;
          else d.keysPerRow = per;
        });
    }
  }
  return e;
}

export function printFacts(e: core.Envelope, view: "pupil" | "answer" = "pupil") {
  const shown = core.forView(e, view, true);
  return guidance({ textSizesPt: renderedTextSizesPt(core.renderSvg(shown), 72 / 25.4), gridPitchMm: [], tableRowHeightsMm: [], answerLineLengthsMm: [] });
}
