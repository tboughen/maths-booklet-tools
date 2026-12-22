import { z } from "zod";
import * as core from "./index";
import * as cn from "../../construction-core/src/index";
import * as cio from "../../construction-core/src/interchange";
import { examples } from "./examples";
import { guidance, renderedTextSizesPt } from "../../graph-core/src/print-guidance";

/**
 * Connector adapter: the same schema, geometry and renderer as the browser editor. Places, lines,
 * north lines, bearings, constructions and shaded regions use the Constructions tool's own inputs and
 * operations; the map adds features, its scale and its accuracy note. Nothing is measured, filled or
 * revealed except by the explicit measure operation and construction helpers.
 */
export const exampleIds = examples.map((x) => x.id) as [string, ...string[]];
const id = z.string().regex(/^[A-Za-z][A-Za-z0-9_'-]{0,15}$/);
const num = z.number().finite();
/** [x, y] in centimetres (an array of two numbers, not a tuple, so every client reads it). */
const xy = z.array(num).length(2);
export const outputViewSchema = z.enum(["pupil", "answer"]);

export const featureInput = z
  .object({
    id: id.optional(),
    type: z.enum(core.FEATURE_TYPES),
    points: z.array(xy).min(2).max(core.MAX_FEATURE_POINTS),
    smooth: z.boolean().optional(),
    rough: z.number().int().min(0).max(3).optional(),
    seed: z.number().int().min(1).max(99999).optional(),
    name: z.string().max(40).optional(),
    nameHidden: z.boolean().optional(),
    nameAt: xy.optional(),
    answer: z.boolean().optional(),
  })
  .strict();
export const scaleInput = z
  .object({
    style: core.scaleSchema.shape.style.optional(),
    value: z.string().max(24),
    valueHidden: z.boolean().optional(),
    prefix: z.boolean().optional(),
    box: z.boolean().optional(),
    inside: xy.optional(),
    bar: core.scaleSchema.shape.bar.optional(),
  })
  .strict();
const mapSettings = {
  widthCm: num.optional(),
  heightCm: num.optional(),
  grid: z.enum(["none", "cm"]).optional(),
  frame: z.boolean().optional(),
  accuracy: core.documentSchema.shape.accuracy.optional(),
  /** [x, y] cm: prints the accuracy note inside the map, left-aligned there; null puts it back under the map. */
  accuracyAt: xy.nullable().optional(),
  crosses: core.documentSchema.shape.crosses.optional(),
};
export const specSchema = z
  .object({
    example: z.enum(exampleIds).optional(),
    worked: z.boolean().optional(),
    ...mapSettings,
    scale: scaleInput.nullable().optional(),
    features: z.array(featureInput).max(core.MAX_FEATURES).optional(),
    points: z.array(cio.pointInput).max(cn.MAX_POINTS).optional(),
    objects: z.array(cio.objectInput).max(cn.MAX_OBJECTS).optional(),
    constructions: z.array(cio.constructionInput).max(20).optional(),
  })
  .strict();
export const createSchema = z
  .object({ envelope: core.envelopeSchema.optional(), spec: specSchema.optional(), outputView: outputViewSchema.optional() })
  .strict();

const featureFields = featureInput.omit({ id: true, type: true }).partial().strict();
/** The construction operations that work on a map unchanged (its drawing settings and show_all are the map's own). */
const drawingOps = cio.operationSchema.options.filter((o) => !["set_drawing", "show_all"].includes(o.shape.op.value));
const DRAWING_OPS = new Set(drawingOps.map((o) => o.shape.op.value as string));
const mapOps = [
  z.object({ op: z.literal("set_map"), ...mapSettings }).strict(),
  z.object({ op: z.literal("set_scale"), scale: scaleInput.nullable() }).strict(),
  z.object({ op: z.literal("add_feature"), feature: featureInput }).strict(),
  z.object({ op: z.literal("set_feature"), id, fields: featureFields }).strict(),
  z.object({ op: z.literal("remove_feature"), ids: z.array(id).min(1).max(24) }).strict(),
  z.object({ op: z.literal("show_all") }).strict(),
] as const;
export const operationSchema = z.discriminatedUnion("op", [...drawingOps, ...mapOps] as unknown as [typeof mapOps[0], ...(typeof mapOps)[number][]]);
export const revisionSchema = z
  .object({
    envelope: core.envelopeSchema,
    baseHash: z.string().regex(/^[a-f0-9]{64}$/),
    operations: z.array(operationSchema).max(30),
    outputView: outputViewSchema.optional(),
  })
  .strict();

type FeatureInput = z.infer<typeof featureInput>;
type ScaleInput = z.infer<typeof scaleInput>;

function makeFeature(d: core.MapDocument, f: FeatureInput): core.Feature {
  const made = core.feature(f.id ?? core.freshId(d, f.type === "main-road" ? "road" : f.type), f.type, f.points as [number, number][]);
  return applyFeature(made, f);
}
function applyFeature(t: core.Feature, f: Partial<FeatureInput>): core.Feature {
  if (f.points) t.points = f.points as [number, number][];
  if (f.smooth !== undefined) t.smooth = f.smooth;
  if (f.rough !== undefined) t.rough = f.rough;
  if (f.seed !== undefined) t.seed = f.seed;
  // A new name keeps the old name's state (a pupil space stays one); nameHidden changes it explicitly.
  if (f.name !== undefined) {
    const was = t.label.text.trim() ? t.label.show : "show";
    t.label = { text: f.name, show: !f.name.trim() ? "omit" : f.nameHidden !== undefined ? (f.nameHidden ? "hidden" : "show") : was === "omit" ? "show" : was };
  } else if (f.nameHidden !== undefined && t.label.text.trim()) t.label.show = f.nameHidden ? "hidden" : "show";
  if (f.nameAt) t.labelAt = f.nameAt as [number, number];
  if (f.answer !== undefined) t.role = f.answer ? "answer" : "given";
  return t;
}
/** A new scale, or the old one with only the given fields changed (a hidden value stays hidden unless valueHidden says otherwise). */
function makeScale(s: ScaleInput | null, old: core.Scale | null = null): core.Scale | null {
  if (!s) return null;
  const was = old?.value.show ?? "show";
  return core.scale(s.value, {
    style: s.style ?? old?.style ?? "represents",
    prefix: s.prefix ?? old?.prefix ?? true,
    box: s.box ?? old?.box ?? false,
    value: { text: s.value, show: s.valueHidden !== undefined ? (s.valueHidden ? "hidden" : "show") : was },
    place: s.inside ? "inside" : (old?.place ?? "below"),
    at: (s.inside as [number, number]) ?? old?.at ?? [0.5, 0.5],
    bar: s.bar !== undefined ? s.bar : (old?.bar ?? null),
  });
}
function setMap(e: core.Envelope, s: Partial<Record<keyof typeof mapSettings, unknown>>) {
  const n = structuredClone(e),
    d = n.document;
  if (s.widthCm !== undefined) d.drawing.width = s.widthCm as number;
  if (s.heightCm !== undefined) d.drawing.height = s.heightCm as number;
  if (s.grid !== undefined) d.drawing.grid = s.grid as "none" | "cm";
  if (s.frame !== undefined) d.drawing.border = s.frame as boolean;
  if (s.accuracy !== undefined) d.accuracy = s.accuracy as core.MapDocument["accuracy"];
  if (s.crosses !== undefined) d.crosses = s.crosses as core.MapDocument["crosses"];
  if (s.accuracyAt === null) delete d.accuracyAt;
  else if (s.accuracyAt !== undefined) d.accuracyAt = s.accuracyAt as [number, number];
  return core.validate(n);
}

export function create(input: unknown): core.Envelope {
  const v = createSchema.parse(input);
  if (v.envelope && v.spec) throw Error("Supply spec or envelope, not both.");
  if (v.envelope) return core.validate(v.envelope);
  const s = v.spec;
  if (!s) return core.create();
  if (s.example && (s.points || s.objects || s.constructions || s.features))
    throw Error("Examples already contain their places and features; revise the result instead.");
  let e: core.Envelope;
  if (s.example) e = examples.find((x) => x.id === s.example)!.make(false);
  else {
    const c = cio.create({ spec: { widthCm: s.widthCm ?? 14, heightCm: s.heightCm ?? 10, points: s.points, objects: s.objects, constructions: s.constructions } });
    e = core.withDrawing(core.blank(c.document.width, c.document.height), c);
  }
  e = setMap(e, s);
  const n = structuredClone(e);
  for (const f of s.features ?? []) n.document.features.push(makeFeature(n.document, f));
  if (s.scale !== undefined) n.document.scale = makeScale(s.scale);
  e = core.validate(n);
  if (s.worked) e = core.forView(e, "answer");
  return e;
}

export async function revise(input: unknown): Promise<core.Envelope> {
  const v = revisionSchema.parse(input);
  if ((await core.hash(v.envelope)) !== v.baseHash) throw Error("stale_hash: Use the exact returned envelope and contentHash.");
  let e = core.validate(structuredClone(v.envelope));
  for (const op of v.operations as { op: string }[]) {
    if (DRAWING_OPS.has(op.op)) {
      const c = core.drawingEnvelope(e);
      // A feature's ID is not a place: say so instead of "unknown ID".
      if (op.op === "remove" && (op as unknown as { ids: string[] }).ids.some((x) => core.featureById(e.document, x))) throw Error("Use remove_feature for map features.");
      // A construction operation naming a map feature: point to the map's own operation instead of "unknown ID".
      const named = [(op as { id?: unknown }).id, ...(((op as { ids?: unknown }).ids as unknown[]) ?? [])].filter((x): x is string => typeof x === "string");
      const feat = named.find((x) => core.featureById(e.document, x));
      if (feat && op.op !== "remove") throw Error(`${feat} is a map feature. Use set_feature (answer, name, nameHidden) or remove_feature for it.`);
      e = core.withDrawing(e, await cio.revise({ envelope: c, baseHash: await cn.hash(c), operations: [op] }));
      continue;
    }
    const o = op as unknown as z.infer<(typeof mapOps)[number]>;
    switch (o.op) {
      case "set_map":
        e = setMap(e, o);
        break;
      case "set_scale": {
        const n = structuredClone(e);
        n.document.scale = makeScale(o.scale, e.document.scale);
        e = core.validate(n);
        break;
      }
      case "add_feature": {
        const n = structuredClone(e);
        n.document.features.push(makeFeature(n.document, o.feature));
        e = core.validate(n);
        break;
      }
      case "set_feature": {
        const n = structuredClone(e);
        const f = core.featureById(n.document, o.id);
        if (!f) throw Error(`Unknown feature ${o.id}. Use feature IDs from the returned envelope.`);
        applyFeature(f, o.fields);
        e = core.validate(n);
        break;
      }
      case "remove_feature": {
        const missing = o.ids.filter((x) => !core.featureById(e.document, x));
        if (missing.length) throw Error(`Unknown features ${missing.join(", ")}.`);
        const n = structuredClone(e);
        n.document.features = n.document.features.filter((f) => !o.ids.includes(f.id));
        e = core.validate(n);
        break;
      }
      case "show_all":
        e = core.forView(e, "answer");
        break;
    }
  }
  return e;
}

export function printFacts(e: core.Envelope, view: "pupil" | "answer" = "pupil") {
  return guidance({
    textSizesPt: renderedTextSizesPt(core.renderSvg(e, view), 72 / 25.4),
    gridPitchMm: e.document.drawing.grid === "cm" ? [10] : [],
    tableRowHeightsMm: [],
    answerLineLengthsMm: [],
  });
}
