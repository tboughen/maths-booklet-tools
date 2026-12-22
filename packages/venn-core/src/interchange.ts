import { z } from "zod";
import {
  activeMasks,
  arrangement,
  arrangements,
  canonical,
  changeArrangement,
  changeSets,
  create,
  emptyRegion,
  envelopeSchema,
  exportIssue,
  expressionMasks,
  forView,
  hasRegionData,
  labelSchema,
  lostPictures,
  MAX_PICTURES,
  OUTSIDE_PLACES,
  pictureSchema,
  regionSchema,
  renderSvg,
  validate,
  type Envelope,
} from "./index";
import { sha256Hex, toBase64Url } from "../../envelope-core/src/index";
import { LINE_WEIGHTS, MIN_TEXT_PT } from "../../envelope-core/src/house-style";
const set = z.enum(["universe", "A", "B", "C"]);
const mask = z.number().int().min(0).max(7);
const widthCm = z.number().min(8).max(16),
  fontPt = z.number().min(MIN_TEXT_PT).max(14),
  lines = z.enum(LINE_WEIGHTS);
const entry = z.object({ mask, region: regionSchema.partial() }).strict();
export const specSchema = z
  .object({
    sets: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
    shape: z.enum(["circles", "ovals"]).optional(),
    arrangement: z.enum(arrangements).optional(),
    caption: z.enum(["off", "relationship", "line"]).optional(),
    labels: z
      .array(z.object({ set, label: labelSchema.partial() }).strict())
      .max(4)
      .optional(),
    definitions: z
      .array(z.object({ set, text: z.string().max(120) }).strict())
      .max(4)
      .optional(),
    regions: z.array(entry).max(8).optional(),
    showDefinitions: z.boolean().optional(),
    widthCm: widthCm.optional(),
    fontPt: fontPt.optional(),
    lines: lines.optional(),
    pictures: z.array(pictureSchema).max(MAX_PICTURES).optional(),
    pictureColours: z.enum(["grey", "colour"]).optional(),
    boxAspect: z.number().min(1).max(2.5).optional(),
    outsidePlace: z.enum(OUTSIDE_PLACES).optional(),
    thirdLabel: z.enum(["side", "bottom"]).optional(),
    labelAngles: z.array(z.number().min(0).max(360).nullable()).length(3).optional(),
    memberStyle: z.enum(["commas", "spread"]).optional(),
  })
  .strict();
export const outputViewSchema = z.enum(["pupil", "answer"]);
export const createSchema = z
  .object({
    spec: specSchema.optional(),
    envelope: envelopeSchema.optional(),
    outputView: outputViewSchema.optional(),
  })
  .strict();
const index = (id: z.infer<typeof set>) =>
  ["universe", "A", "B", "C"].indexOf(id);
function unique<T>(values: T[], key: (v: T) => unknown) {
  if (new Set(values.map(key)).size !== values.length)
    throw Error("Use each region or set identifier once.");
}
export function createVenn(raw: unknown = {}): Envelope {
  const v = createSchema.parse(raw);
  if (v.envelope && v.spec) throw Error("Supply spec or envelope, not both.");
  if (v.envelope) {
    const e = validate(v.envelope);
    assertPrintable(e);
    return e;
  }
  const s = v.spec ?? {},
    e = create(s.sets ?? 2);
  const { labels, definitions, regions, ...settings } = s;
  Object.assign(e.document, settings);
  if (e.document.lines === "normal") delete e.document.lines;
  if ((e.document.memberStyle as string | undefined) === "commas") delete e.document.memberStyle;
  if (!e.document.pictures?.length) delete e.document.pictures;
  if (e.document.pictureColours === "grey" || !e.document.pictures) delete e.document.pictureColours;
  unique(labels ?? [], (v) => v.set);
  unique(definitions ?? [], (v) => v.set);
  unique(regions ?? [], (v) => v.mask);
  for (const l of labels ?? [])
    e.document.labels[index(l.set)] = {
      ...e.document.labels[index(l.set)],
      ...l.label,
    };
  for (const d of definitions ?? [])
    e.document.definitions[index(d.set)] = d.text;
  for (const r of regions ?? []) {
    if (!activeMasks(e).includes(r.mask))
      throw Error("This region does not exist in the selected layout.");
    e.document.regions[r.mask] = { ...emptyRegion(), ...r.region };
  }
  const n = validate(e);
  assertPrintable(n);
  return n;
}
export const operationSchema = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("set_region"),
      mask,
      region: regionSchema.partial(),
    })
    .strict(),
  z
    .object({ op: z.literal("set_label"), set, label: labelSchema.partial() })
    .strict(),
  z
    .object({ op: z.literal("set_definition"), set, text: z.string().max(120) })
    .strict(),
  z
    .object({ op: z.literal("set_definitions_visible"), visible: z.boolean() })
    .strict(),
  z
    .object({
      op: z.literal("set_layout"),
      sets: specSchema.shape.sets,
      shape: specSchema.shape.shape,
      arrangement: specSchema.shape.arrangement,
      caption: specSchema.shape.caption,
      /** null returns to the standard place. */
      outsidePlace: z.enum(OUTSIDE_PLACES).nullable().optional(),
      thirdLabel: z.enum(["side", "bottom"]).nullable().optional(),
      /** Degrees on each loop for A, B, C (null: standard place); null for the whole list returns all to standard. */
      labelAngles: z.array(z.number().min(0).max(360).nullable()).length(3).nullable().optional(),
      memberStyle: z.enum(["commas", "spread"]).optional(),
      discardIncompatible: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal("shade_regions"),
      masks: z.array(mask).max(8),
      style: z.enum(["none", "grey", "hatch"]),
      mode: z.enum(["replace", "add"]),
    })
    .strict(),
  z
    .object({
      op: z.literal("shade_expression"),
      expression: z.string().max(120),
      style: z.enum(["none", "grey", "hatch"]),
      mode: z.enum(["replace", "add"]),
    })
    .strict(),
  z.object({ op: z.literal("clear_shading") }).strict(),
  z
    .object({
      op: z.literal("set_pictures"),
      pictures: z.array(pictureSchema).max(MAX_PICTURES),
      pictureColours: specSchema.shape.pictureColours,
    })
    .strict(),
  z
    .object({
      op: z.literal("set_print"),
      widthCm: widthCm.optional(),
      /** null returns to the standard box. */
      boxAspect: z.number().min(1).max(2.5).nullable().optional(),
      fontPt: fontPt.optional(),
      lines: lines.optional(),
    })
    .strict(),
]);
export const revisionSchema = z
  .object({
    envelope: envelopeSchema,
    baseHash: z.string().regex(/^[a-f0-9]{64}$/),
    operations: z.array(operationSchema).max(30),
    outputView: outputViewSchema.optional(),
  })
  .strict();
export async function hash(e: Envelope): Promise<string> {
  return sha256Hex(canonical(e));
}
export function apply(raw: Envelope, operations: unknown): Envelope {
  let next = structuredClone(validate(raw));
  for (const o of z.array(operationSchema).max(30).parse(operations)) {
    if (o.op === "set_region") {
      if (!activeMasks(next).includes(o.mask))
        throw Error("This region does not exist in the current layout.");
      next.document.regions[o.mask] = {
        ...next.document.regions[o.mask],
        ...o.region,
      };
    }
    if (o.op === "set_label")
      next.document.labels[index(o.set)] = {
        ...next.document.labels[index(o.set)],
        ...o.label,
      };
    if (o.op === "set_definition")
      next.document.definitions[index(o.set)] = o.text;
    if (o.op === "set_definitions_visible")
      next.document.showDefinitions = o.visible;
    if (o.op === "set_layout") {
      const before = structuredClone(next);
      if (o.sets !== undefined && o.sets !== next.document.sets)
        next = changeSets(next, o.sets);
      if (o.arrangement !== undefined && o.arrangement !== arrangement(next))
        next = changeArrangement(next, o.arrangement);
      if (o.shape !== undefined) next.document.shape = o.shape;
      if (o.caption !== undefined) next.document.caption = o.caption;
      if (o.outsidePlace === null) delete next.document.outsidePlace;
      else if (o.outsidePlace) next.document.outsidePlace = o.outsidePlace;
      if (o.thirdLabel === null) delete next.document.thirdLabel;
      else if (o.thirdLabel) next.document.thirdLabel = o.thirdLabel;
      if (o.labelAngles === null || (o.labelAngles && o.labelAngles.every((a) => a === null))) delete next.document.labelAngles;
      else if (o.labelAngles) next.document.labelAngles = o.labelAngles;
      if (o.memberStyle === "spread") next.document.memberStyle = "spread";
      else if (o.memberStyle === "commas") delete next.document.memberStyle;
      const lost = before.document.regions.some(
        (r, i) =>
          hasRegionData(r) &&
          JSON.stringify(r) !== JSON.stringify(next.document.regions[i]),
      );
      const removedSets = ["A", "B", "C"]
        .slice(next.document.sets, before.document.sets)
        .some((s) => {
          const i = index(s as "A" | "B" | "C"),
            l = before.document.labels[i];
          return (
            before.document.definitions[i] ||
            l.text !== s ||
            l.visibility !== "show"
          );
        });
      const lostCaption =
        before.document.caption !== "off" &&
        before.document.caption !== next.document.caption &&
        o.caption === undefined;
      if ((lost || removedSets || lostCaption || lostPictures(before, next) > 0) && !o.discardIncompatible)
        throw Error(
          "This layout change would discard or deactivate saved contents, answers, shading or definitions. Retain the current layout, or explicitly request discardIncompatible=true.",
        );
    }
    if (o.op === "shade_regions" || o.op === "shade_expression") {
      const allowed = activeMasks(next),
        selected =
          o.op === "shade_regions"
            ? o.masks
            : expressionMasks(o.expression, next.document.sets, allowed);
      if (selected.some((m) => !allowed.includes(m)))
        throw Error("Shade only existing regions.");
      if (o.mode === "replace")
        for (const m of allowed) next.document.regions[m].shade = "none";
      for (const m of selected) next.document.regions[m].shade = o.style;
    }
    if (o.op === "set_pictures") {
      if (o.pictures.length) next.document.pictures = o.pictures;
      else delete next.document.pictures;
      if (o.pictureColours === "colour" && o.pictures.length) next.document.pictureColours = "colour";
      else if (o.pictureColours === "grey" || !o.pictures.length) delete next.document.pictureColours;
    }
    if (o.op === "clear_shading")
      next.document.regions.forEach((r) => (r.shade = "none"));
    if (o.op === "set_print") {
      if (o.widthCm !== undefined) next.document.widthCm = o.widthCm;
      if (o.boxAspect === null) delete next.document.boxAspect;
      else if (o.boxAspect !== undefined) next.document.boxAspect = o.boxAspect;
      if (o.fontPt !== undefined) next.document.fontPt = o.fontPt;
      if (o.lines === "bold") next.document.lines = "bold";
      else if (o.lines === "normal") delete next.document.lines;
    }
  }
  const e = validate(next);
  assertPrintable(e);
  return e;
}
export async function reviseVenn(raw: unknown) {
  const v = revisionSchema.parse(raw);
  if ((await hash(v.envelope)) !== v.baseHash)
    throw Error(
      "stale_hash: The baseHash does not match this definition. Use the last returned envelope and hash.",
    );
  return apply(v.envelope, v.operations);
}
export function editorLink(e: Envelope, base: string) {
  const text = canonical(e);
  if (new TextEncoder().encode(text).length > 40_000) return null;
  const u = new URL(base);
  // The editor's own page path, such as /tools/venn (old ?tool= links still redirect).
  u.pathname = u.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/venn";
  u.search = "";
  u.hash = `venn=${toBase64Url(text)}`;
  return u.href.length <= 16_000 ? u.href : null;
}
export function printFacts(raw: Envelope, view: "pupil" | "answer" = "pupil") {
  const e = forView(raw, view),
    svg = renderSvg(e);
  const distinct = (v: number[]) =>
    [...new Set(v.map((n) => Number(n.toFixed(6))))].sort((a, b) => a - b);
  const textSizesPt = distinct(
    [...svg.matchAll(/<text\b[^>]*font-size="([\d.]+)"/g)].map(
      (m) => (Number(m[1]) * 72) / 25.4,
    ),
  );
  const answerLineLengthsMm = distinct(
    [
      ...svg.matchAll(
        /<path\s+d="[^"]*h([\d.]+)"\s+stroke="black"\s+stroke-width="(?:\.22|0\.33)"/g,
      ),
    ].map((m) => Number(m[1])),
  );
  return {
    recommendedScale: 1 as const,
    preserveAspectRatio: true as const,
    referenceFeatures: {
      textSizesPt,
      gridPitchMm: [],
      answerLineLengthsMm,
      tableRowHeightsMm: [],
    },
  };
}
export function assertPrintable(e: Envelope) {
  const issue = exportIssue(e);
  if (issue) throw Error(issue);
}
