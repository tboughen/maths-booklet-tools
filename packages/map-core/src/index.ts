import { z } from "zod";
import { aboutShape } from "../../envelope-core/src/about";
import { defineEnvelope } from "../../envelope-core/src/index";
import * as cn from "../../construction-core/src/index";

/** The drawing rules version this core writes and reads: the one source for schemas, guides and the connector (M19). */
export const RENDERER_VERSION = "map-1" as const;

/**
 * Exam-style maps (Hanley GM8.05 map scales, GM8.06-07 loci, GM8.10-13 bearings), drawn at true size.
 *
 * A map is a construction drawing (places, north lines, bearings, compass arcs, measured lengths and
 * shaded loci, all from construction-core, so they look and measure exactly as in the Constructions
 * tool) with map features round it: coastlines, islands, lakes, rivers, roads, paths and buildings, a
 * scale written the Edexcel way, an optional scale bar and "Diagram accurately drawn".
 *
 * Coordinates are centimetres with y upwards and the origin at the bottom-left of the map area, as in
 * construction-core. One centimetre in the document is one printed centimetre.
 *
 * A coastline, island, lake or river is drawn as a smooth curve through the teacher's control points
 * with a fixed hand-drawn wobble from its saved seed and roughness, so the same file always prints the
 * same coastline. Nothing is measured, filled or revealed except by the explicit construction helpers.
 *
 * Answers: anything with role "answer", and any hidden label, prints only on the answers copy, in the
 * house answer red. The pupil copy leaves it out; both copies share one size.
 */
export const MAX_FEATURES = 24;
export const MAX_FEATURE_POINTS = 24;
export const FEATURE_TYPES = ["coast", "island", "lake", "river", "road", "main-road", "path", "building"] as const;
export type FeatureType = (typeof FEATURE_TYPES)[number];
/** Closed outlines; the others are open lines. */
export const CLOSED: readonly FeatureType[] = ["island", "lake", "building"];
/** Hand-drawn lines with a wobble; the others are ruled or smooth. */
export const NATURAL: readonly FeatureType[] = ["coast", "island", "lake", "river"];
export const FEATURE_NAMES: Record<FeatureType, string> = {
  coast: "Coastline",
  island: "Island",
  lake: "Lake",
  river: "River",
  road: "Road",
  "main-road": "Main road",
  path: "Path",
  building: "Building",
};
/** Roughness of a hand-drawn line: smooth, gentle, exam wobble (default), very wobbly. */
export const ROUGHNESS = ["Smooth", "Gentle", "Exam wobble", "Very wobbly"] as const;

const plain = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => ![...s].some((c) => c.charCodeAt(0) < 32 || c === "<" || c === ">"), "Use ordinary text without markup.");
const show = z.enum(["show", "hidden", "omit"]);
export const labelSchema = z.object({ text: plain(40), show }).strict();
const id = z.string().regex(/^[A-Za-z][A-Za-z0-9_'-]{0,15}$/, "Use IDs such as coast, lake1 or A46.");
const coord = z.number().finite().min(-5).max(35);
const xy = z.tuple([coord, coord]);

export const featureSchema = z
  .object({
    id,
    type: z.enum(FEATURE_TYPES),
    /** Control points in centimetres. Open lines need 2, closed outlines 3. */
    points: z.array(xy).min(2).max(MAX_FEATURE_POINTS),
    /** Roads and paths: a smooth curve through the points (true) or straight lines between them. */
    smooth: z.boolean(),
    /** Coastlines, islands, lakes and rivers: 0 smooth to 3 very wobbly. */
    rough: z.number().int().min(0).max(3),
    /** Fixes the wobble, so the same file always prints the same coastline. */
    seed: z.number().int().min(1).max(99999),
    /** A name printed upright, as on exam maps: Sea, Lake Arden, A46. */
    label: labelSchema,
    /** Where the name is centred, in centimetres; null puts it in the middle of the feature. */
    labelAt: xy.nullable(),
    role: z.enum(["given", "answer"]),
  })
  .strict();
export const scaleSchema = z
  .object({
    /** "1 cm represents 150 metres", "1:30" or "1 to 25 000". */
    style: z.enum(["represents", "ratio", "to"]),
    /** Starts "Scale:" ("Scale" before a ratio). */
    prefix: z.boolean(),
    /** In a box, as some papers print it. */
    box: z.boolean(),
    /** What 1 cm stands for: "150 metres", "30" or "25 000". Hidden leaves a dotted gap for pupils. */
    value: z.object({ text: plain(24), show }).strict(),
    /** Under the map (default) or inside it at (x, y) centimetres, left-aligned. */
    place: z.enum(["below", "inside"]),
    at: xy,
    /** A scale bar under the wording: count centimetres, each labelled in steps of per unit. */
    bar: z
      .object({ per: z.number().finite().positive().max(100000), unit: plain(6), count: z.number().int().min(1).max(10) })
      .strict()
      .nullable(),
  })
  .strict();
export const documentSchema = z
  .object({
    /** The places, north lines, bearings, constructions and shaded regions: a construction drawing. */
    /** The map prints its own scale and accuracy note, so the drawing has no caption or note of its own. */
    drawing: cn.documentSchema.omit({ caption: true, notAccurate: true }),
    features: z.array(featureSchema).max(MAX_FEATURES),
    scale: scaleSchema.nullable(),
    /** "Diagram accurately drawn", "Diagram NOT accurately drawn" or nothing. */
    accuracy: z.enum(["none", "accurate", "not-accurate"]),
    /** Prints the accuracy note inside the map, left-aligned on its baseline at (x, y) cm, as N17 2F Q9 does.
     * Absent puts it under the map on the right. */
    accuracyAt: xy.optional(),
    /** Plain crosses (0.5 pt) or bold place crosses (1.25 pt), both as measured on Edexcel maps. */
    crosses: z.enum(["plain", "bold"]),
  })
  .strict();
export const envelopeSchema = z
  .object({
    tool: z.literal("map"),
    schemaVersion: z.literal(1),
    rendererVersion: z.literal(RENDERER_VERSION),
    document: documentSchema,
    ...aboutShape,
  })
  .strict();

export type Envelope = z.infer<typeof envelopeSchema>;
export type MapDocument = Envelope["document"];
export type Feature = z.infer<typeof featureSchema>;
export type Scale = z.infer<typeof scaleSchema>;
export type Label = z.infer<typeof labelSchema>;
export type View = "pupil" | "answer";
export type { Vec } from "../../construction-core/src/index";

export const label = (text = "", visibility: Label["show"] = "show"): Label => ({ text, show: visibility });

/* ---------- The construction drawing inside a map ---------- */

/** The map's places and constructions as a construction envelope, for construction-core's helpers. */
export function drawingEnvelope(e: Envelope): cn.Envelope {
  return { tool: "construction", schemaVersion: 1, rendererVersion: cn.RENDERER_VERSION, document: { ...e.document.drawing, caption: { text: "", show: "omit" } } };
}
/** A construction document without the caption and note a map never uses. */
function bare(doc: cn.Envelope["document"]): MapDocument["drawing"] {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { caption, notAccurate, ...drawing } = doc;
  return drawing;
}
/** Puts a construction envelope (from a construction-core helper) back into the map. */
export function withDrawing(e: Envelope, c: cn.Envelope): Envelope {
  return validate({ ...e, document: { ...e.document, drawing: bare(c.document) } });
}

/* ---------- Validation ---------- */

export function validate(input: unknown): Envelope {
  const parsed = envelopeSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path ?? [];
    if (path[1] === "features" && path.length === 2) throw Error(`Use at most ${MAX_FEATURES} map features.`);
    if (path.includes("points") && path[1] === "features") throw Error(`A feature needs 2 to ${MAX_FEATURE_POINTS} points (3 for an island, lake or building), each from -5 to 35 cm.`);
    if (path.includes("text")) throw Error("Use names of at most 40 characters (a scale value of at most 24), without markup.");
    const where = path.join(".");
    throw Error(where ? `${where}: ${issue.message}` : "This is not a supported map file (version 1 is supported).");
  }
  const e = parsed.data,
    d = e.document;
  cn.validate(drawingEnvelope(e));
  const ids = new Set([...d.drawing.points.map((p) => p.id), ...d.drawing.objects.map((o) => o.id)]);
  for (const f of d.features) {
    if (ids.has(f.id)) throw Error(`The ID ${f.id} is used twice.`);
    ids.add(f.id);
    if (CLOSED.includes(f.type) && f.points.length < 3) throw Error(`The ${FEATURE_NAMES[f.type].toLowerCase()} ${f.id} needs at least 3 points.`);
  }
  return e;
}
const envelope = defineEnvelope<Envelope>({ kind: "map", validate, canonical: "sorted" });
export const canonical = envelope.canonical;
export function parseFile(text: string) {
  if (text.length > 200_000) throw Error("This editable file is too large.");
  return validate(JSON.parse(text));
}

/* ---------- Building maps ---------- */

export function blank(width = 14, height = 10): Envelope {
  const drawing = bare(cn.blank(width, height).document);
  return validate({
    tool: "map",
    schemaVersion: 1,
    rendererVersion: RENDERER_VERSION,
    document: { drawing: { ...drawing, border: false }, features: [], scale: null, accuracy: "none", crosses: "plain" },
  });
}
const usedIds = (d: MapDocument) => new Set([...d.drawing.points.map((p) => p.id), ...d.drawing.objects.map((o) => o.id), ...d.features.map((f) => f.id)]);
export function freshId(d: MapDocument, prefix: string): string {
  const used = usedIds(d);
  for (let i = 1; ; i++) if (!used.has(`${prefix}${i}`)) return `${prefix}${i}`;
}
/** A new feature with the defaults its type prints best with. */
export function feature(fid: string, type: FeatureType, points: [number, number][], extra: Partial<Feature> = {}): Feature {
  return {
    id: fid,
    type,
    points,
    smooth: type !== "building",
    rough: NATURAL.includes(type) ? 2 : 0,
    seed: 1 + ((points.reduce((s, p) => s * 31 + Math.round(p[0] * 10) * 7 + Math.round(p[1] * 10), 17) >>> 0) % 99999),
    label: label("", "omit"),
    labelAt: null,
    role: "given",
    ...extra,
  };
}
export function scale(text: string, extra: Partial<Scale> = {}): Scale {
  return { style: "represents", prefix: true, box: false, value: { text, show: "show" }, place: "below", at: [0.5, 0.5], bar: null, ...extra };
}
export const featureById = (d: MapDocument, ref: string) => d.features.find((f) => f.id === ref);
/** The default control points for a new feature of a type, inside a map of width w and height h. */
export function startingPoints(type: FeatureType, w: number, h: number): [number, number][] {
  const r = (v: number) => Math.round(v * 10) / 10;
  switch (type) {
    case "coast":
      return [0, 0.2, 0.4, 0.6, 0.8, 1].map((t, i) => [r(t * w), r(h * 0.3 + (i % 2 ? 0.4 : -0.2))]);
    case "island":
      return Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * 2 * Math.PI;
        return [r(w / 2 + (w * 0.38 + (i % 3) * 0.3) * Math.cos(a)), r(h / 2 + (h * 0.36 - (i % 2) * 0.3) * Math.sin(a))];
      });
    case "lake":
      return Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * 2 * Math.PI;
        return [r(w * 0.7 + 1.6 * Math.cos(a)), r(h * 0.7 + 1.1 * Math.sin(a))];
      });
    case "river":
      return [[r(w * 0.6), r(h)], [r(w * 0.66), r(h * 0.66)], [r(w * 0.58), r(h * 0.33)], [r(w * 0.68), 0]];
    case "road":
    case "main-road":
      return [[0, r(h * 0.45)], [r(w * 0.5), r(h * 0.55)], [r(w), r(h * 0.45)]];
    case "path":
      return [[r(w * 0.2), r(h * 0.2)], [r(w * 0.45), r(h * 0.35)]];
    case "building":
      return [[r(w * 0.15), r(h * 0.7)], [r(w * 0.3), r(h * 0.7)], [r(w * 0.3), r(h * 0.85)], [r(w * 0.15), r(h * 0.85)]];
  }
}

/* ---------- Copies ---------- */

const open = (s: Label["show"]): Label["show"] => (s === "omit" ? "omit" : "show");
/** The answer copy prints every answer and hidden label; the pupil copy leaves them out. */
export function forView(e: Envelope, view: View): Envelope {
  if (view === "pupil") return e;
  const n = structuredClone(e),
    d = n.document;
  d.drawing = bare(cn.forView(drawingEnvelope(n), "answer").document);
  for (const f of d.features) {
    f.role = "given";
    f.label.show = open(f.label.show);
  }
  if (d.scale) d.scale.value.show = open(d.scale.value.show);
  return n;
}
export function hasHidden(e: Envelope): boolean {
  const d = e.document;
  return (
    cn.hasHidden(drawingEnvelope(e)) ||
    d.features.some((f) => f.role === "answer" || (f.label.show === "hidden" && !!f.label.text.trim())) ||
    (!!d.scale && d.scale.value.show === "hidden" && !!d.scale.value.text.trim())
  );
}

/* ---------- Hand-drawn lines ---------- */

type P2 = [number, number];
/** Seeded numbers, so a coastline is the same every time it is drawn. */
const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
/** A smooth (Catmull-Rom) curve through the points, sampled about every 0.6 mm. */
export function smoothCurve(pts: P2[], closed: boolean, step = 0.6): P2[] {
  const n = pts.length;
  if (n < 2) return pts.slice();
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out: P2[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1),
      p1 = at(i),
      p2 = at(i + 1),
      p3 = at(i + 2);
    const k = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k,
        t2 = t * t,
        t3 = t2 * t;
      const c = (d: 0 | 1) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3);
      out.push([c(0), c(1)]);
    }
  }
  out.push(closed ? out[0] : pts[n - 1]);
  return out;
}
/** Wobble amplitude in millimetres for each roughness. */
const AMPLITUDE = [0, 0.6, 1.3, 2.0];
/** A hand-drawn wobble: a few seeded waves along the line, pushed out along its normal. Open ends stay put. */
export function wobble(pts: P2[], seed: number, rough: number, closed: boolean): P2[] {
  const amp = AMPLITUDE[rough] ?? 0;
  if (!amp || pts.length < 3) return pts;
  const r = rng(seed);
  const waves = [
    [0.9, amp],
    [2.3, amp * 0.4],
    [5.5, amp * 0.14],
    [12, amp * 0.05],
  ].map(([f, a]) => [f * (0.8 + 0.4 * r()), a, r() * 2 * Math.PI]);
  const lengths = [0];
  for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = lengths[lengths.length - 1];
  // A closed outline's waves must meet themselves, so their frequencies are rounded to whole turns.
  if (closed) for (const w of waves) w[0] = (Math.max(1, Math.round((w[0] * total) / 4 / (2 * Math.PI))) * 2 * Math.PI * 4) / total;
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0],
      dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const s = lengths[i];
    // Open lines (a coast from edge to edge) fade in and out over 3 mm so their ends sit where the teacher put them.
    const fade = closed ? 1 : Math.min(1, s / 3, (total - s) / 3);
    const w = fade * waves.reduce((t, [f, amp2, ph]) => t + amp2 * Math.sin((s * f) / 4 + ph), 0);
    return [p[0] - dy * w, p[1] + dx * w];
  });
}
/** Two lines either side of a centre line, for a main road. */
function offset(pts: P2[], by: number): P2[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1;
    return [p[0] - (dy / l) * by, p[1] + (dx / l) * by];
  });
}

/* ---------- Layout ---------- */

export const FONT = cn.FONT;
const MARGIN = 1.5;
const LINE = 0.26; // 0.75 pt, the frame and north line weight on Edexcel maps
const COAST = 0.27;
export const ACCURATE = "Diagram accurately drawn";
export const NOT_ACCURATE = cn.NOT_ACCURATE;
/** Single letters (A, B2, P') print in italics as maths letters; place names print upright, as on exam maps. */
export const italicLabel = (t: string) => /^[A-Za-z][0-9']*$/.test(t.trim());
const typeset = (t: string) => t.trim().replace(/^-/, "−").replace(/(\s)-(\s)/g, "$1−$2");
export const textWidth = (t: string, italic = false) => cn.textWidth(typeset(t), italic);
const BLANK_MM = 18;

export type MapPath = { d: string; width: number; dash?: string; fill?: boolean; answer: boolean };
export type MapText = { text: string; x: number; y: number; italic: boolean; anchor: "start" | "middle"; answer: boolean; tail?: { text: string; answer: boolean } };

/** The page-millimetre outline of a feature (y down), before clipping to the map area. */
export function featurePoints(f: Feature, frame: { x: number; y: number; height: number }): P2[][] {
  const P = ([x, y]: P2): P2 => [frame.x + x * 10, frame.y + frame.height - y * 10];
  const closed = CLOSED.includes(f.type);
  const base = f.points.map(P);
  if (f.type === "building") return [[...base, base[0]]];
  const curve = f.smooth || NATURAL.includes(f.type) ? smoothCurve(base, closed) : closed ? [...base, base[0]] : base;
  const line = NATURAL.includes(f.type) ? wobble(curve, f.seed, f.rough, closed) : curve;
  if (f.type === "main-road") return [offset(line, 0.8), offset(line, -0.8)];
  return [line];
}
const f3 = (v: number) => String(Math.round(v * 100) / 100);
const pathOf = (pts: P2[], closed: boolean) => "M" + pts.map((p) => `${f3(p[0])} ${f3(p[1])}`).join("L") + (closed ? "Z" : "");

/**
 * Everything placed in millimetres on the page (y down) for one copy. Pass the SAVED envelope and the
 * view: both copies share the construction drawing's size and frame, and the map's own parts sit in
 * the same places on both.
 */
export function layout(e: Envelope, view: View = "pupil") {
  const d = e.document,
    shown = forView(e, view).document;
  const c = drawingEnvelope(e);
  const g = cn.layout(c, view);
  const issues = [...g.issues],
    notes = [...g.notes];
  const F = g.frame;
  // What only the answers copy draws, found by comparing the two copies of the drawing.
  const pupil = view === "answer" ? cn.layout(c, "pupil") : g;
  const pupilPaths = new Set(pupil.paths.map((p) => p.d)),
    // Keyed on place as well as words, so an answer "5 cm" is still red beside a given "5 cm".
    textKey = (t: { text: string; x: number; y: number }) => `${t.text}@${Math.round(t.x * 10)},${Math.round(t.y * 10)}`,
    pupilTexts = new Set(pupil.texts.map(textKey)),
    pupilMarks = new Set(pupil.marks.map((m) => `${Math.round(m.x * 10)},${Math.round(m.y * 10)}`));
  const paths: MapPath[] = g.paths.map((p) => ({ d: p.d, width: p.width, dash: p.dash ? "1.6 1.2" : undefined, fill: p.fill, answer: view === "answer" && !pupilPaths.has(p.d) }));
  const marks = g.marks.map((m) => ({ ...m, answer: view === "answer" && !pupilMarks.has(`${Math.round(m.x * 10)},${Math.round(m.y * 10)}`) }));
  const texts: MapText[] = g.texts.map((t) => ({
    text: t.text,
    x: t.x,
    y: t.y,
    italic: t.italic && italicLabel(t.text),
    anchor: "middle",
    answer: view === "answer" && !pupilTexts.has(textKey(t)),
  }));

  // Map features, in the drawing's frame (paths are shifted by the drawing's dx, dy like its own).
  const featurePaths: MapPath[] = [];
  const local = { x: F.x - g.dx, y: F.y - g.dy, height: F.height };
  for (const f of shown.features) {
    if (f.role !== "given") continue;
    const answer = view === "answer" && featureById(d, f.id)?.role === "answer";
    const closed = CLOSED.includes(f.type);
    for (const line of featurePoints(f, local))
      featurePaths.push({
        d: pathOf(line, closed && f.type !== "main-road"),
        width: f.type === "building" ? 0.3 : NATURAL.includes(f.type) ? COAST : LINE,
        dash: f.type === "path" ? "1.2 1" : undefined,
        answer,
      });
    const name = f.label;
    if (name.text.trim() && name.show === "show") {
      const at: P2 = f.labelAt ?? defaultLabelAt(f, d.drawing.width, d.drawing.height);
      if (at[0] < 0 || at[1] < 0 || at[0] > d.drawing.width || at[1] > d.drawing.height) issues.push(`The name "${name.text.trim()}" is outside the map. Move it inside.`);
      const saved = featureById(d, f.id)!;
      texts.push({ text: typeset(name.text), x: F.x + at[0] * 10, y: F.y + F.height - at[1] * 10 + FONT * 0.34, italic: false, anchor: "middle", answer: view === "answer" && (saved.label.show === "hidden" || saved.role === "answer") });
    }
  }

  // The scale and the accuracy note, under the map (or the scale inside it).
  let width = g.width,
    height = g.height;
  const below = g.height - MARGIN + 3;
  const y = below;
  const extras: { boxes: { x: number; y: number; width: number; height: number }[]; lines: MapPath[] } = { boxes: [], lines: [] };
  const scaleNow = shown.scale;
  let scaleBottom = below;
  // Leave out hides the wording (and its box); a scale bar still prints on its own.
  const wording = !!scaleNow && scaleNow.value.show !== "omit";
  if (scaleNow && (wording || scaleNow.bar)) {
    const saved = d.scale!;
    const words = scaleWords(scaleNow);
    const hiddenValue = saved.value.show === "hidden";
    const pupilBlank = hiddenValue && view === "pupil";
    const preW = textWidth(words.before),
      valW = pupilBlank ? BLANK_MM : textWidth(scaleNow.value.text),
      total = preW + (words.gap ? textWidth(" ") : 0) + valW;
    const inside = scaleNow.place === "inside";
    const pad = scaleNow.box ? 2.5 : 0;
    const left = inside ? F.x + scaleNow.at[0] * 10 : F.x;
    const base = inside ? F.y + F.height - scaleNow.at[1] * 10 : y + FONT * 0.8 + pad;
    if (inside && (scaleNow.at[0] < 0 || scaleNow.at[1] < 0 || scaleNow.at[0] > d.drawing.width || scaleNow.at[1] > d.drawing.height)) issues.push("The scale is placed outside the map. Move it inside, or put it under the map.");
    const vx = left + pad + preW + (words.gap ? textWidth(" ") : 0);
    const value = typeset(scaleNow.value.text);
    // One line of text, so the browser spaces "represents 150 metres" itself; a pupil gap is a dotted line after the words.
    if (wording) texts.push({ text: words.before, x: left + pad, y: base, italic: false, anchor: "start", answer: false, tail: !pupilBlank && value ? { text: (words.gap ? " " : "") + value, answer: view === "answer" && hiddenValue } : undefined });
    if (wording && pupilBlank) extras.lines.push({ d: `M${f3(vx + 0.6)} ${f3(base + 0.4)}H${f3(vx + 0.6 + BLANK_MM)}`, width: 0.25, dash: "0.3 0.9", answer: false });
    const blockW = Math.max(total, hiddenValue ? preW + textWidth(" ") + Math.max(BLANK_MM, textWidth(saved.value.text)) : total) + 2 * pad;
    if (wording && scaleNow.box) extras.boxes.push({ x: left, y: base - FONT * 0.8 - pad, width: blockW, height: FONT + 2 * pad - 0.2 });
    let bottom = wording ? base + FONT * 0.25 + pad : base - FONT;
    if (scaleNow.bar) {
      if (hiddenValue && wording) notes.push("The scale bar's numbers show the hidden scale value. Remove the bar if pupils must work the scale out.");
      const by = bottom + 3;
      const b = scaleNow.bar;
      let dpath = `M${f3(left)} ${f3(by)}H${f3(left + b.count * 10)}`;
      for (let i = 0; i <= b.count; i++) {
        dpath += `M${f3(left + i * 10)} ${f3(by - 1.6)}V${f3(by)}`;
        texts.push({ text: fmt(i * b.per), x: left + i * 10, y: by + FONT + 0.6, italic: false, anchor: "middle", answer: false });
      }
      extras.lines.push({ d: dpath, width: 0.3, answer: false });
      texts.push({ text: b.unit, x: left + b.count * 10 + 2 + textWidth(fmt(b.count * b.per)) / 2, y: by + FONT + 0.6, italic: false, anchor: "start", answer: false });
      bottom = by + FONT + 1.6;
      if (inside) issues.push(...(by + FONT + 1.6 > F.y + F.height ? ["The scale bar runs off the bottom of the map. Move the scale up, or put it under the map."] : []));
    }
    if (!inside) {
      scaleBottom = bottom;
      width = Math.max(width, wording ? left + blockW + MARGIN : 0, left + (scaleNow.bar ? scaleNow.bar.count * 10 + 14 : 0) + MARGIN);
    }
  }
  if (d.accuracy !== "none" && d.accuracyAt) {
    const t = d.accuracy === "accurate" ? ACCURATE : NOT_ACCURATE,
      [ax, ay] = d.accuracyAt;
    if (ax < 0 || ay < 0 || ax * 10 + textWidth(t) > F.width + 0.01 || ay > d.drawing.height) issues.push("The accuracy note runs outside the map. Move it inside, or put it under the map.");
    texts.push({ text: t, x: F.x + ax * 10, y: F.y + F.height - ay * 10, italic: false, anchor: "start", answer: false });
  } else if (d.accuracy !== "none") {
    const t = d.accuracy === "accurate" ? ACCURATE : NOT_ACCURATE,
      w = textWidth(t);
    const right = Math.max(F.x + F.width, F.x + w);
    // Beside a short scale; otherwise on its own line under it.
    const scaleRight = scaleNow && wording && scaleNow.place === "below" ? F.x + textWidth(scaleWords(scaleNow).before) + 30 : -Infinity;
    const lineY = scaleRight + 4 < right - w ? below : scaleBottom + 2;
    texts.push({ text: t, x: right - w, y: lineY + FONT * 0.8, italic: false, anchor: "start", answer: false });
    width = Math.max(width, right + MARGIN);
    scaleBottom = Math.max(scaleBottom, lineY + FONT * 1.05);
  }
  if (scaleBottom > below) height = Math.ceil((scaleBottom + MARGIN) * 10) / 10;
  width = Math.ceil(width * 10) / 10;
  if (width > 180) notes.push(`The map is ${Math.round(width) / 10} cm wide, wider than an A4 page's 18 cm. Make it narrower for a booklet.`);
  for (const f of d.features) if (f.label.show !== "omit" && !f.label.text.trim() && f.label.show === "hidden") notes.push(`Type a name for ${f.id} before making it a pupil space.`);
  return { width, height, dx: g.dx, dy: g.dy, frame: F, shades: g.shades, paths, featurePaths, marks, texts, boxes: extras.boxes, lines: extras.lines, issues, notes };
}
export type Layout = ReturnType<typeof layout>;
/** Where a feature's name prints until it is moved: the middle of an outline, or just above the middle of a line, kept inside the map. */
export function defaultLabelAt(f: Feature, width: number, height: number): P2 {
  const n = f.points.length;
  const keep = (v: number, hi: number) => Math.round(Math.min(hi - 0.4, Math.max(0.4, v)) * 100) / 100;
  if (CLOSED.includes(f.type)) return [keep(f.points.reduce((s, p) => s + p[0], 0) / n, width), keep(f.points.reduce((s, p) => s + p[1], 0) / n, height)];
  const m = f.points[Math.floor((n - 1) / 2)],
    q = f.points[Math.min(n - 1, Math.floor((n - 1) / 2) + 1)];
  return [keep((m[0] + q[0]) / 2, width), keep((m[1] + q[1]) / 2 + 0.6, height)];
}
const fmt = (v: number) => {
  const r = Math.round(v * 1000) / 1000;
  return Math.abs(r) >= 10000 ? r.toLocaleString("en-GB").replace(/,/g, " ") : String(r);
};
/** The words before the value: "Scale: 1 cm represents", "Scale 1:", "Scale: 1 to". */
export function scaleWords(s: Scale): { before: string; gap: boolean } {
  if (s.style === "represents") return { before: `${s.prefix ? "Scale: " : ""}1 cm represents`, gap: true };
  if (s.style === "ratio") return { before: `${s.prefix ? "Scale " : ""}1:`, gap: false };
  return { before: `${s.prefix ? "Scale: " : ""}1 to`, gap: true };
}
export const exportIssue = (e: Envelope, view: View = "pupil") => layout(e, view).issues.join(" ") || null;
export function warnings(e: Envelope, view: View = "pupil") {
  const g = layout(e, view);
  return [...new Set([...g.issues, ...g.notes])];
}

/* ---------- SVG ---------- */

const n = (v: number) => String(Math.round(v * 1000) / 1000);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** The house answer red. */
export const ANSWER = "#cc0000";
/** A short stable name for the clip path, so two maps on one page never share one. */
function clipName(e: Envelope) {
  let h = 2166136261;
  // The map's own document only: a title or worked note never changes the artwork.
  for (const ch of JSON.stringify(e.document)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return `map-${h.toString(36)}`;
}

/** One copy of a saved map as SVG (pass the saved envelope and the view; see layout). */
export function renderSvg(e: Envelope, view: View = "pupil"): string {
  const d = e.document,
    g = layout(e, view),
    out: string[] = [];
  const ink = (answer: boolean) => (answer ? ANSWER : "black");
  out.push(`<rect width="${n(g.width)}" height="${n(g.height)}" fill="white"/>`);
  const F = g.frame;
  // Shaded regions (Edexcel's light grey) sit under the grid, the map features, lines, crosses and labels.
  if (g.shades.length) out.push(`<g transform="translate(${n(g.dx)} ${n(g.dy)})">${g.shades.map((s) => `<path d="${s}" fill="${cn.SHADE}" stroke="none"/>`).join("")}</g>`);
  if (d.drawing.grid === "cm") {
    const lines: string[] = [];
    for (let x = 0; x <= F.width + 1e-6; x += 10) lines.push(`M${n(F.x + x)} ${n(F.y)}V${n(F.y + F.height)}`);
    for (let y = 0; y <= F.height + 1e-6; y += 10) lines.push(`M${n(F.x)} ${n(F.y + F.height - y)}H${n(F.x + F.width)}`);
    out.push(`<path d="${lines.join("")}" fill="none" stroke="#9a9a9a" stroke-width="0.2"/>`);
  }
  // A thin white edge keeps each cross readable on the grid. It goes under the map's lines, so a road or line that
  // ends at a place runs right into its cross, as on Edexcel maps (an edge drawn over them cut about 1.5 mm off a line
  // along a cross's arm). On grey shading Edexcel prints the cross plain (Jun 2025 2H Q4), so a shaded map has none.
  const bold = d.crosses === "bold";
  const crossPath = (m: { x: number; y: number }) => {
    const s = bold ? 1.35 : 1.1;
    return `M${n(m.x - s)} ${n(m.y - s)}L${n(m.x + s)} ${n(m.y + s)}M${n(m.x - s)} ${n(m.y + s)}L${n(m.x + s)} ${n(m.y - s)}`;
  };
  if (!g.shades.length && d.drawing.grid === "cm")
    for (const m of g.marks) if (m.mark !== "dot") out.push(`<path d="${crossPath(m)}" stroke="white" stroke-width="${bold ? 1.1 : 0.9}" stroke-linecap="round"/>`);
  const clip = clipName(e);
  out.push(`<defs><clipPath id="${clip}"><rect x="${n(F.x)}" y="${n(F.y)}" width="${n(F.width)}" height="${n(F.height)}"/></clipPath></defs>`);
  if (g.featurePaths.length) {
    out.push(`<g clip-path="url(#${clip})"><g transform="translate(${n(g.dx)} ${n(g.dy)})">`);
    for (const p of g.featurePaths)
      out.push(`<path d="${p.d}" fill="none" stroke="${ink(p.answer)}" stroke-width="${n(p.width)}" stroke-linecap="round" stroke-linejoin="round"${p.dash ? ` stroke-dasharray="${p.dash}"` : ""}/>`);
    out.push(`</g></g>`);
  }
  if (d.drawing.border) out.push(`<rect x="${n(F.x)}" y="${n(F.y)}" width="${n(F.width)}" height="${n(F.height)}" fill="none" stroke="black" stroke-width="${LINE}"/>`);
  out.push(`<g transform="translate(${n(g.dx)} ${n(g.dy)})">`);
  for (const p of g.paths)
    out.push(
      p.fill
        ? `<path d="${p.d}" fill="${ink(p.answer)}" stroke="${ink(p.answer)}" stroke-width="${n(p.width)}" stroke-linejoin="round"/>`
        : `<path d="${p.d}" fill="none" stroke="${ink(p.answer)}" stroke-width="${n(p.width)}" stroke-linecap="round" stroke-linejoin="round"${p.dash ? ` stroke-dasharray="${p.dash}"` : ""}/>`,
    );
  out.push(`</g>`);
  for (const p of g.lines) out.push(`<path d="${p.d}" fill="none" stroke="${ink(p.answer)}" stroke-width="${n(p.width)}"${p.dash ? ` stroke-dasharray="${p.dash}" stroke-linecap="round"` : ""}/>`);
  for (const b of g.boxes) out.push(`<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.width)}" height="${n(b.height)}" fill="none" stroke="black" stroke-width="0.25"/>`);
  for (const m of g.marks) {
    if (m.mark === "dot") out.push(`<circle cx="${n(m.x)}" cy="${n(m.y)}" r="0.6" fill="${ink(m.answer)}"/>`);
    else out.push(`<path d="${crossPath(m)}" stroke="${ink(m.answer)}" stroke-width="${bold ? 0.44 : 0.25}" stroke-linecap="round"/>`);
  }
  for (const t of g.texts)
    out.push(
      `<text x="${n(t.x)}" y="${n(t.y)}"${t.anchor === "middle" ? ' text-anchor="middle"' : ""} font-family="STIX Two Text,STIX Two Math,serif" font-size="${n(FONT)}"${t.italic ? ' font-style="italic"' : ""}${t.answer ? ` font-weight="bold" fill="${ANSWER}"` : ' fill="black"'}>${esc(t.text)}${t.tail ? (t.tail.answer ? `<tspan font-weight="bold" fill="${ANSWER}">${esc(t.tail.text)}</tspan>` : esc(t.tail.text)) : ""}</text>`,
    );
  const names = forView(e, view).document.drawing.points.filter((p) => p.role === "given" && p.label.text.trim() && p.label.show === "show").map((p) => p.label.text.trim());
  const kinds = [...new Set(d.features.filter((f) => f.role === "given").map((f) => FEATURE_NAMES[f.type].toLowerCase()))];
  const description = `Map ${d.drawing.width} by ${d.drawing.height} cm${kinds.length ? ` with ${kinds.join(", ")}` : ""}${names.length ? `; places ${names.join(", ")}` : ""}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(g.width)}mm" height="${n(g.height)}mm" viewBox="0 0 ${n(g.width)} ${n(g.height)}" role="img" aria-label="${esc(description)}">${out.join("")}</svg>`;
}

/* ---------- Hashes and editor links ---------- */

export const hash = envelope.contentHash;
export const MAX_LINK_LENGTH = 16_000;
export const LINK_PREFIX = "#map=";
export const linkHash = (e: Envelope): string => LINK_PREFIX + envelope.encodeLink(e);
/** The website editor link, or null when the map is too large for a link. */
export function editorLink(e: Envelope, base: string): string | null {
  const url = new URL(base);
  url.pathname = url.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/map";
  url.search = "";
  url.hash = linkHash(e);
  return url.href.length <= MAX_LINK_LENGTH ? url.href : null;
}
export function decodeLinkHash(hashText: string): Envelope {
  if (!/^#map=[A-Za-z0-9_-]+$/.test(hashText) || hashText.length > MAX_LINK_LENGTH) throw Error("This is not a supported map link. Open an editable file instead.");
  try {
    return envelope.decodeLink(hashText.slice(LINK_PREFIX.length), MAX_LINK_LENGTH);
  } catch {
    throw Error("This map link could not be read. Open an editable file instead.");
  }
}

/**
 * The starting map: the island example's outline with two villages, ready to edit. The north lines are 3 cm, the Exam
 * level minimum for measuring a bearing (NORTH_LINE_MIN_MM), so a bearing added from either village can be measured.
 */
export function create(): Envelope {
  const e = blank(14, 10);
  const d = e.document;
  d.features.push(
    feature("island", "island", [[1.5, 5], [3, 8.5], [6.5, 9.2], [10, 8.6], [12.4, 6.2], [12, 2.6], [8.5, 1.2], [4, 1.4]], { seed: 731 }),
  );
  d.drawing.points.push(cn.newPoint("A", 4.5, 6.5), cn.newPoint("B", 9, 3.5));
  d.drawing.objects.push({ id: "nA", type: "north", at: "A", length: 3, role: "given" }, { id: "nB", type: "north", at: "B", length: 3, role: "given" });
  d.scale = scale("1 km");
  d.crosses = "bold";
  return validate(e);
}
