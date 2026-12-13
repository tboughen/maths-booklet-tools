import { z } from "zod";
import * as core from "./index";
import { examples } from "./examples";
import { guidance, renderedTextSizesPt } from "../../graph-core/src/print-guidance";
import { LINE_WEIGHTS } from "../../envelope-core/src/house-style";

/** Connector adapter: the same schema and renderer as the browser editor. Nothing is ever counted or continued for the pupil. */
export const exampleIds = examples.map((x) => x.id) as [string, ...string[]];
export const outputViewSchema = z.enum(["pupil", "answer"]);
const patternInput = z.discriminatedUnion("mode", [core.growingSchema.partial({ cellMm: true, paper: true, caption: true }), core.repeatingSchema.partial({ sizeMm: true, gaps: true, next: true })]);
export const specSchema = z
  .object({
    example: z.enum(exampleIds).optional(),
    worked: z.boolean().optional(),
    pattern: patternInput.optional(),
    lines: z.enum(LINE_WEIGHTS).optional(),
  })
  .strict();
export const createSchema = z.object({ envelope: core.envelopeSchema.optional(), spec: specSchema.optional(), outputView: outputViewSchema.optional() }).strict();
export const operationSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("set_pattern"), pattern: patternInput }).strict(),
  z.object({ op: z.literal("set_steps"), steps: core.growingSchema.shape.steps }).strict(),
  z.object({ op: z.literal("set_gaps"), gaps: core.repeatingSchema.shape.gaps, next: core.repeatingSchema.shape.next.optional() }).strict(),
  z.object({ op: z.literal("set_settings"), settings: z.object({ lines: z.enum(LINE_WEIGHTS) }).partial().strict() }).strict(),
]);
export const revisionSchema = z
  .object({ envelope: core.envelopeSchema, baseHash: z.string().regex(/^[a-f0-9]{64}$/), operations: z.array(operationSchema).max(40), outputView: outputViewSchema.optional() })
  .strict();

function fill(p: z.infer<typeof patternInput>): core.PatternDocument["pattern"] {
  if (p.mode === "growing") return { ...core.newGrowing(), ...p } as core.Growing;
  return { ...core.newRepeating(), gaps: [], next: 0, ...p } as core.Repeating;
}

export function create(input: unknown): core.Envelope {
  const v = createSchema.parse(input);
  if (v.envelope && v.spec) throw Error("Supply spec or envelope, not both.");
  if (v.envelope) return core.validate(v.envelope);
  const s = v.spec;
  if (!s) return core.create();
  if (s.example && s.pattern) throw Error("Examples already contain their pattern; revise the result instead.");
  let e = s.example ? examples.find((x) => x.id === s.example)!.make(false) : s.pattern ? core.setPattern(core.create(), () => fill(s.pattern!)) : core.create();
  if (s.lines) e = core.setLines(e, s.lines);
  if (s.worked) e = core.forView(e, "answer");
  return e;
}

export async function revise(input: unknown): Promise<core.Envelope> {
  const v = revisionSchema.parse(input);
  if ((await core.hash(v.envelope)) !== v.baseHash) throw Error("stale_hash: Use the exact returned envelope and contentHash.");
  let e = core.validate(structuredClone(v.envelope));
  for (const op of v.operations) {
    if (op.op === "set_pattern") e = core.setPattern(e, () => fill(op.pattern));
    else if (op.op === "set_steps")
      e = core.setPattern(e, (p) => {
        if (p.mode !== "growing") throw Error("set_steps is for a growing pattern.");
        p.steps = op.steps;
      });
    else if (op.op === "set_gaps")
      e = core.setPattern(e, (p) => {
        if (p.mode !== "repeating") throw Error("set_gaps is for a repeating pattern.");
        p.gaps = op.gaps;
        if (op.next !== undefined) p.next = op.next;
      });
    else if (op.settings.lines) e = core.setLines(e, op.settings.lines);
  }
  return e;
}

export function printFacts(e: core.Envelope, view: "pupil" | "answer" = "pupil") {
  const shown = core.forView(e, view);
  return guidance({ textSizesPt: renderedTextSizesPt(core.renderSvg(shown), 72 / 25.4), gridPitchMm: [], tableRowHeightsMm: [], answerLineLengthsMm: [] });
}
