import { z } from "zod";
import * as core from "./index";
import { examples } from "./examples";
import { guidance, renderedTextSizesPt } from "../../graph-core/src/print-guidance";

/** Connector adapter: the same schema and renderer as the browser editor. */
export const exampleIds = examples.map((x) => x.id) as [string, ...string[]];
const id = z.string().max(8);
const labelInput = z
  .object({
    /** Defaults: text with a digit is a given value, letters alone a symbol, no text a blank. */
    state: z.enum(core.STATES).optional(),
    text: z.string().max(core.MAX_LABEL).optional(),
    answer: z.string().max(core.MAX_LABEL).optional(),
  })
  .strict();
const pointInput = z
  .object({
    id,
    /** Where the point goes (see placeTypes in diagram_capabilities). */
    place: core.placeSchema.optional(),
    name: z.string().max(3).optional(),
    show: z.enum(core.SHOWS).optional(),
    /** The side for the name: n, ne, e, se, s, sw, w, nw (n is up) or degrees anticlockwise from the right; auto clears it. */
    labelAt: z.union([z.enum([...core.LABEL_AT, "auto"]), z.number().finite().min(0).max(360)]).optional(),
  })
  .strict();
const circleInput = z.object({ id, centre: id.optional(), r: z.number().finite().min(5).max(90).optional(), style: z.enum(core.STYLES).optional() }).strict();
const segmentInput = z
  .object({
    id,
    a: id.optional(),
    b: id.optional(),
    style: z.enum(core.STYLES).optional(),
    extend: z.array(z.number().finite().min(0).max(80)).length(2).optional(),
    ticks: z.number().int().min(0).max(3).optional(),
    arrows: z.number().int().min(0).max(3).optional(),
    label: labelInput.optional(),
    side: z.enum(core.SIDES).optional(),
    direction: z.enum(core.DIRECTIONS).optional(),
    vector: z.boolean().optional(),
    heads: z.enum([...core.HEADS, "none"]).optional(),
    weight: z.enum(core.WEIGHTS).optional(),
    tickAt: z.number().finite().min(0).max(1).optional(),
  })
  .strict();
const angleInput = z
  .object({
    id,
    at: id.optional(),
    from: id.optional(),
    to: id.optional(),
    label: labelInput.optional(),
    mark: z.enum(core.MARKS).optional(),
    shade: z.boolean().optional(),
    /** Arc radius in mm (3-40); "auto" clears it. */
    radius: z.union([z.number().finite().min(3).max(40), z.literal("auto")]).optional(),
    inside: z.boolean().optional(),
    degree: z.boolean().optional(),
    /** A fixed label place: {deg?, mm} from the vertex (deg left out: the middle of the angle); "auto" clears it. */
    labelAt: z.union([z.object({ deg: z.number().finite().min(0).max(360).optional(), mm: z.number().finite().min(0).max(60) }).strict(), z.literal("auto")]).optional(),
  })
  .strict();
const fillInput = core.fillSchema;
// Lean connector shapes for the exam features: short ids, no defaults; the core schema checks the result.
const dimensionInput = z
  .object({ id, a: id, b: id, label: labelInput.optional(), heads: z.enum(core.HEADS).optional(), offset: z.number().optional(), inline: z.boolean().optional(), side: z.enum(core.SIDES).optional() })
  .strict();
const lineLook = { style: z.enum(core.STYLES).optional(), weight: z.enum(core.WEIGHTS).optional() };
const arcInput = z.object({ id, centre: id, from: id, to: id, r: z.number().optional(), ...lineLook }).strict();
const regionInput = z
  .object({ id, boundary: z.array(z.union([id, z.object({ arc: id, cw: z.boolean().optional() }).strict()])).optional(), circle: id.optional(), holes: z.array(id).optional() })
  .strict();
const curveInput = z.object({ id, points: z.array(id), closed: z.boolean().optional(), ...lineLook }).strict();
/** A regular polygon helper: it adds free points id1..idN at the corners and the sides as segments ide1..ideN. */
const regularInput = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9]{0,4}$/),
    centre: z.object({ x: z.number().finite(), y: z.number().finite() }).strict(),
    sides: z.number().int().min(3).max(20),
    r: z.number().finite().min(3).max(140).optional(),
    side: z.number().finite().min(3).max(200).optional(),
    rotate: z.number().finite().min(-360).max(360).optional(),
    names: z.array(z.string().max(3)).max(20).optional(),
    style: z.enum(core.STYLES).optional(),
  })
  .strict();
const captionInput = core.captionSchema.partial({ bold: true });
const settings = z
  .object({
    notToScale: z.boolean(),
    fontPt: z.number().int().min(10).max(14),
    lines: z.enum(["normal", "bold"]),
  })
  .partial()
  .strict();
export const outputViewSchema = z.enum(["pupil", "answer"]);
export const specSchema = z
  .object({
    example: z.enum(exampleIds).optional().describe("A starting figure redrawn from a Question Bank question; revise the result to change it."),
    worked: z.boolean().optional().describe("With example: also save the mark scheme's answers, printed only on the answers copy."),
    points: z.array(pointInput).max(core.LIMITS.points).optional().describe("The points: each {id, place, name?, show?, labelAt?}. labelAt fixes the side the name prints on (n, ne, e, se, s, sw, w, nw, or degrees anticlockwise from the right); left out, it goes in the widest gap. Every other object refers to points by id."),
    circles: z.array(circleInput).max(core.LIMITS.circles).optional().describe("Circles: {id, centre (a point id), r in mm, style?}."),
    segments: z.array(segmentInput).max(core.LIMITS.segments).optional().describe("Straight lines between two points, with optional extension, ticks, parallel arrows, a vector arrow and a length or vector label."),
    angles: z.array(angleInput).max(core.LIMITS.angles).optional().describe("Marked angles: vertex at, sweeping anticlockwise from the arm to from to the arm to to."),
    fills: z.array(fillInput).max(core.LIMITS.fills).optional().describe("Grey regions: {id, points: [point ids in order]}."),
    captions: z.array(captionInput).max(core.LIMITS.captions).optional().describe("Free text such as \"Triangle A\": {id, x, y, text, bold?}."),
    dimensions: z.array(dimensionInput).max(core.LIMITS.dimensions).optional().describe("Dimension lines: {id, a, b, label, heads?, offset? mm (left of a to b), inline?, side?}."),
    arcs: z.array(arcInput).max(core.LIMITS.arcs).optional().describe("Arcs: {id, centre, from, to, r?, style?, weight?}, anticlockwise from from to to."),
    regions: z.array(regionInput).max(core.LIMITS.regions).optional().describe("Grey regions: {id, boundary: [point, {arc: centre, cw?}, point ...] | circle, holes?: [circle ids]}."),
    curves: z.array(curveInput).max(core.LIMITS.curves).optional().describe("Smooth curves: {id, points, closed?, style?, weight?}."),
    regular: z.array(regularInput).max(10).optional().describe("Regular polygons: {id, centre:{x,y}, sides, r|side, rotate?, names?}; adds points id1.. and sides ide1.."),
    settings: settings.optional().describe("notToScale, fontPt (10-14) and lines (normal or bold)."),
  })
  .strict();
export const createSchema = z.object({ envelope: core.envelopeSchema.optional(), spec: specSchema.optional(), outputView: outputViewSchema.optional() }).strict();
export const operationSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("set_point"), point: pointInput }).strict(),
  z.object({ op: z.literal("set_circle"), circle: circleInput }).strict(),
  z.object({ op: z.literal("set_segment"), segment: segmentInput }).strict(),
  z.object({ op: z.literal("set_angle"), angle: angleInput }).strict(),
  z.object({ op: z.literal("set_fill"), fill: fillInput }).strict(),
  z.object({ op: z.literal("set_caption"), caption: captionInput }).strict(),
  z.object({ op: z.literal("set_dimension"), dimension: dimensionInput }).strict(),
  z.object({ op: z.literal("set_arc"), arc: arcInput }).strict(),
  z.object({ op: z.literal("set_region"), region: regionInput }).strict(),
  z.object({ op: z.literal("set_curve"), curve: curveInput }).strict(),
  z.object({ op: z.literal("add_regular"), regular: regularInput }).strict(),
  z.object({ op: z.literal("remove"), what: z.enum(["point", "circle", "segment", "angle", "fill", "caption", "dimension", "arc", "region", "curve"]), id }).strict(),
  z.object({ op: z.literal("set_settings"), settings }).strict(),
]);
export const revisionSchema = z
  .object({ envelope: core.envelopeSchema, baseHash: z.string().regex(/^[a-f0-9]{64}$/), operations: z.array(operationSchema).max(40), outputView: outputViewSchema.optional() })
  .strict();

type LabelInput = z.infer<typeof labelInput>;
function defaultState(text: string, answer: string): core.LabelState {
  if (!text.trim()) return "blank";
  // A given length or size never holds an answer, so text with a saved answer is something to find (as in the editor).
  return /\d/.test(text) && !answer.trim() ? "value" : "symbol";
}
function toLabel(input: LabelInput | undefined, base: core.Label): core.Label {
  const out = structuredClone(base);
  if (!input) return out;
  if (input.text !== undefined) out.text = input.text;
  if (input.answer !== undefined) out.answer = input.answer;
  if (input.state) out.state = input.state;
  else if (input.text !== undefined) out.state = defaultState(input.text, out.answer);
  return out;
}
const need = <T>(v: T | undefined, what: string): T => {
  if (v === undefined) throw Error(`A new ${what} needs every field marked required in the schema.`);
  return v;
};
function upsert<T extends { id: string }>(list: T[], item: { id: string }, make: (base: T | undefined) => T) {
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = make(list[i]);
  else list.push(make(undefined));
}
function setPoint(d: core.FigureDocument, p: z.infer<typeof pointInput>) {
  upsert(d.points, p, (b) => {
    const out: core.Point = { id: p.id, place: p.place ?? need(b?.place, `point (${p.id}: place)`), name: p.name ?? b?.name ?? "", show: p.show ?? b?.show ?? "none" };
    const at = p.labelAt === undefined ? b?.labelAt : p.labelAt === "auto" ? undefined : typeof p.labelAt === "number" ? p.labelAt % 360 : p.labelAt;
    if (at !== undefined) out.labelAt = at;
    return out;
  });
}
function setCircle(d: core.FigureDocument, c: z.infer<typeof circleInput>) {
  upsert(d.circles, c, (b) => ({ id: c.id, centre: c.centre ?? need(b?.centre, `circle (${c.id}: centre)`), r: c.r ?? need(b?.r, `circle (${c.id}: r)`), style: c.style ?? b?.style ?? "solid" }));
}
function setSegment(d: core.FigureDocument, s: z.infer<typeof segmentInput>) {
  upsert(d.segments, s, (b) => {
    const base = b ?? core.segment(s.id, need(s.a, `segment (${s.id}: a)`), need(s.b, `segment (${s.id}: b)`));
    return {
      ...base,
      a: s.a ?? base.a,
      b: s.b ?? base.b,
      style: s.style ?? base.style,
      extend: s.extend ?? base.extend,
      ticks: s.ticks ?? base.ticks,
      arrows: s.arrows ?? base.arrows,
      side: s.side ?? base.side,
      direction: s.direction === undefined ? base.direction : s.direction === "none" ? undefined : s.direction,
      vector: s.vector === undefined ? base.vector : s.vector || undefined,
      heads: s.heads === undefined ? base.heads : s.heads === "none" ? undefined : s.heads,
      weight: s.weight === undefined ? base.weight : s.weight === "bold" ? "bold" : undefined,
      tickAt: s.tickAt === undefined ? base.tickAt : s.tickAt === 0.5 ? undefined : s.tickAt,
      label: toLabel(s.label, base.label),
    };
  });
}
function setDimension(d: core.FigureDocument, x: z.infer<typeof dimensionInput>) {
  d.dimensions ??= [];
  upsert(d.dimensions, x, (b) => ({ ...x, label: toLabel(x.label, b?.label ?? core.label()) }) as core.Dimension);
}
/** Adds a regular polygon as ordinary free points and sides, so it edits and prints like any other polygon. */
function addRegular(d: core.FigureDocument, x: z.infer<typeof regularInput>) {
  if ((x.r === undefined) === (x.side === undefined)) throw Error(`Regular polygon ${x.id} needs r (centre to corner) or side, not ${x.r === undefined ? "neither" : "both"}.`);
  const corners = core.regularCorners(x.centre, x.sides, { r: x.r, side: x.side }, x.rotate ?? 0);
  const ids = corners.flatMap((_, k) => [`${x.id}${k + 1}`, `${x.id}e${k + 1}`]);
  const used = new Set(Object.values(d).flatMap((v) => (Array.isArray(v) ? v.map((o: { id?: unknown }) => o?.id).filter((i) => typeof i === "string") : [])));
  const clash = ids.filter((i) => used.has(i));
  if (clash.length) throw Error(`Regular polygon ${x.id} would replace ${clash.join(", ")}: choose another id.`);
  corners.forEach((c, k) => setPoint(d, { id: `${x.id}${k + 1}`, place: core.free(c.x, c.y), name: x.names?.[k] ?? "" }));
  corners.forEach((_, k) => setSegment(d, { id: `${x.id}e${k + 1}`, a: `${x.id}${k + 1}`, b: `${x.id}${((k + 1) % x.sides) + 1}`, style: x.style }));
}
function setAngle(d: core.FigureDocument, a: z.infer<typeof angleInput>) {
  upsert(d.angles, a, (b) => {
    const base = b ?? core.angle(a.id, need(a.at, `angle (${a.id}: at)`), need(a.from, `angle (${a.id}: from)`), need(a.to, `angle (${a.id}: to)`));
    const out: core.Angle = { ...base, at: a.at ?? base.at, from: a.from ?? base.from, to: a.to ?? base.to, mark: a.mark ?? base.mark, shade: a.shade ?? base.shade, label: toLabel(a.label, base.label) };
    if (a.radius !== undefined) out.radius = a.radius === "auto" ? undefined : a.radius;
    if (a.inside !== undefined) out.inside = a.inside || undefined;
    if (a.degree !== undefined) out.degree = a.degree ? undefined : false;
    if (a.labelAt !== undefined) out.labelAt = a.labelAt === "auto" ? undefined : a.labelAt;
    for (const k of ["radius", "inside", "degree", "labelAt"] as const) if (out[k] === undefined) delete out[k];
    return out;
  });
}
function applySettings(d: core.FigureDocument, s: z.infer<typeof settings>) {
  if (s.notToScale !== undefined) d.notToScale = s.notToScale;
  if (s.fontPt !== undefined) d.fontPt = s.fontPt === 11 ? undefined : s.fontPt;
  if (s.lines !== undefined) d.lines = s.lines === "bold" ? "bold" : undefined;
}
/** Removing a point or circle that anything still uses is refused, naming the users, so nothing goes unseen. */
function remove(d: core.FigureDocument, what: string, rid: string) {
  const lists: Record<string, { id: string }[] | undefined> = {
    point: d.points,
    circle: d.circles,
    segment: d.segments,
    angle: d.angles,
    fill: d.fills,
    caption: d.captions,
    dimension: d.dimensions,
    arc: d.arcs,
    region: d.regions,
    curve: d.curves,
  };
  const list = lists[what] ?? [];
  if (!list.some((x) => x.id === rid)) throw Error(`There is no ${what} ${rid} to remove.`);
  if (what === "point" || what === "circle") {
    const u = core.dependents(d, what, rid, true);
    const users = [
      ...u.points.map((x) => `point ${x}`),
      ...u.circles.map((x) => `circle ${x}`),
      ...u.segments.map((x) => `segment ${x}`),
      ...u.angles.map((x) => `angle ${x}`),
      ...u.fills.map((x) => `fill ${x}`),
      ...(u.dimensions ?? []).map((x) => `dimension line ${x}`),
      ...(u.arcs ?? []).map((x) => `arc ${x}`),
      ...(u.regions ?? []).map((x) => `region ${x}`),
      ...(u.curves ?? []).map((x) => `curve ${x}`),
    ];
    if (users.length) throw Error(`${what === "point" ? "Point" : "Circle"} ${rid} is used by ${users.join(", ")}. Remove or change those first.`);
  }
  const i = list.findIndex((x) => x.id === rid);
  list.splice(i, 1);
}
const withDoc = (e: core.Envelope, f: (d: core.FigureDocument) => void) => {
  const n = structuredClone(e);
  f(n.document);
  return core.validate(n);
};

export function create(input: unknown): core.Envelope {
  const v = createSchema.parse(input);
  if (v.envelope && v.spec) throw Error("Supply spec or envelope, not both.");
  if (v.envelope) return core.validate(v.envelope);
  const s = v.spec;
  if (!s) return core.create();
  if (s.example && (s.points || s.segments || s.circles || s.angles || s.fills || s.captions || s.dimensions || s.arcs || s.regions || s.curves || s.regular)) throw Error("Examples already contain their figure; revise the result instead.");
  const base = s.example ? examples.find((x) => x.id === s.example)!.make(!!s.worked) : core.blank();
  return withDoc(base, (d) => {
    if (!s.example && s.points) d.points = [];
    for (const p of s.points ?? []) setPoint(d, p);
    for (const c of s.circles ?? []) setCircle(d, c);
    for (const x of s.segments ?? []) setSegment(d, x);
    for (const r of s.regular ?? []) addRegular(d, r);
    for (const a of s.angles ?? []) setAngle(d, a);
    if (s.fills) d.fills = s.fills;
    for (const x of s.dimensions ?? []) setDimension(d, x);
    if (s.arcs) d.arcs = s.arcs as core.Arc[];
    if (s.regions) d.regions = s.regions as core.Region[];
    if (s.curves) d.curves = s.curves as core.Curve[];
    if (s.captions) d.captions = s.captions.map((c) => ({ ...c, bold: c.bold ?? false }));
    if (s.settings) applySettings(d, s.settings);
  });
}

export async function revise(input: unknown): Promise<core.Envelope> {
  const v = revisionSchema.parse(input);
  if ((await core.hash(v.envelope)) !== v.baseHash) throw Error("stale_hash: Use the exact returned envelope and contentHash.");
  // Every set operation applies first, in order, then every remove, and the result is checked once. So a point and the
  // objects using it can arrive in any order, and a remove sees the figure after the changes that free the object.
  const ordered = v.operations.filter((op) => op.op !== "remove");
  const removes = v.operations.flatMap((op) => (op.op === "remove" ? [op] : []));
  return withDoc(core.validate(structuredClone(v.envelope)), (d) => {
    for (const op of ordered) {
      if (op.op === "set_point") setPoint(d, op.point);
      if (op.op === "set_circle") setCircle(d, op.circle);
      if (op.op === "set_segment") setSegment(d, op.segment);
      if (op.op === "set_angle") setAngle(d, op.angle);
      if (op.op === "set_fill") upsert(d.fills, op.fill, () => op.fill);
      if (op.op === "set_caption") upsert(d.captions, op.caption, (b) => ({ ...op.caption, bold: op.caption.bold ?? b?.bold ?? false }));
      if (op.op === "set_settings") applySettings(d, op.settings);
      if (op.op === "set_dimension") setDimension(d, op.dimension);
      if (op.op === "set_arc") upsert((d.arcs ??= []), op.arc, () => op.arc as core.Arc);
      if (op.op === "set_region") upsert((d.regions ??= []), op.region, () => op.region as core.Region);
      if (op.op === "set_curve") upsert((d.curves ??= []), op.curve, () => op.curve as core.Curve);
      if (op.op === "add_regular") addRegular(d, op.regular);
    }
    // Removes go in whatever order works: one refused because something still uses it is tried again after the rest.
    let left = removes;
    while (left.length) {
      const refused: typeof left = [];
      let first: unknown = null;
      for (const op of left)
        try {
          remove(d, op.what, op.id);
        } catch (err) {
          refused.push(op);
          first ??= err;
        }
      if (refused.length === left.length) throw first;
      left = refused;
    }
  });
}

export function printFacts(e: core.Envelope, view: "pupil" | "answer" = "pupil") {
  return guidance({
    textSizesPt: renderedTextSizesPt(core.renderSvg(e, view), 72 / 25.4),
    gridPitchMm: [],
    tableRowHeightsMm: [],
    answerLineLengthsMm: [],
  });
}
