import { aboutShape } from "../../envelope-core/src/about";
import { z } from "zod";
import { glyphAdvance } from "../../ratio-table-core/src/font-metrics";
import { defineEnvelope } from "../../envelope-core/src/index";
import { armRule, easiestLevel, NORTH_LINE_MIN_MM } from "../../envelope-core/src/measure-lines";

/** The drawing rules version this core writes and reads: the one source for schemas, guides and the connector (M19). */
export const RENDERER_VERSION = "construction-1" as const;

/**
 * Constructions, loci, scale drawings and bearings (Hanley GM8), drawn at true size on plain or
 * centimetre-squared paper so pupils can construct on the printed sheet with a ruler, compasses
 * and a protractor.
 *
 * Coordinates are centimetres with y upwards and the origin at the bottom-left of the drawing
 * area (the frame). One centimetre in the document is one printed centimetre: preview zoom and
 * worksheet placement never change it.
 *
 * Every point and object has a role. "given" is printed on both copies. "answer" is a saved answer:
 * it is left out of the pupil copy and printed on the answer copy. A label also has its own
 * visibility, so a segment can be given while its length is a hidden answer. An empty shown label
 * prints nothing. Nothing is constructed, measured or shaded except by the explicit helpers below.
 */
export const MAX_POINTS = 40;
export const MAX_OBJECTS = 120;
export const MAX_RULES = 6;
export const WIDTH = { minimum: 2, maximum: 26 } as const;
export const HEIGHT = { minimum: 2, maximum: 30 } as const;

const plain = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => ![...s].some((c) => c.charCodeAt(0) < 32 || c === "<" || c === ">"), "Use ordinary text without markup.");
/** "omit" (Leave out) keeps a label but prints it on neither copy. */
const show = z.enum(["show", "hidden", "omit"]);
export const labelSchema = z.object({ text: plain(40), show }).strict();
const role = z.enum(["given", "answer"]);
const id = z.string().regex(/^[A-Za-z][A-Za-z0-9_'-]{0,15}$/, "Use IDs such as A, B2 or pb1-arc1.");
const cm = (min: number, max: number) => z.number().finite().min(min).max(max);
const coord = cm(-5, 35);
const group = id.optional();
const compass = z.enum(["auto", "n", "ne", "e", "se", "s", "sw", "w", "nw"]);

export const pointSchema = z
  .object({
    id,
    x: coord,
    y: coord,
    /** Printed beside the point in italics, as on exam papers. */
    label: labelSchema,
    labelAt: compass,
    /** true prints the label upright (roman), for a word such as "Port" beside italic letters (J19 3H Q22). Absent means italic. */
    upright: z.literal(true).optional(),
    mark: z.enum(["cross", "dot", "none"]),
    role,
    group,
  })
  .strict();

const base = { id, role, group };
export const segmentSchema = z
  .object({
    ...base,
    type: z.literal("segment"),
    from: id,
    to: id,
    /** Centimetres drawn beyond each end: [beyond from, beyond to]. Use it for lines and rays. */
    extend: z.tuple([cm(0, 30), cm(0, 30)]),
    dash: z.boolean(),
    /** Printed beside the middle of the segment, for example "7 cm" or "40 m". */
    label: labelSchema,
    /** Filled arrowheads at the drawn ends (after any extension): a ray or a direction. Absent means none. */
    arrow: z.enum(["start", "end", "both"]).optional(),
  })
  .strict();
export const arcSchema = z
  .object({
    ...base,
    type: z.literal("arc"),
    center: id,
    radius: cm(0.1, 30),
    /** Degrees anticlockwise from east (the positive x direction). */
    start: z.number().finite().min(-720).max(720),
    /** Degrees turned from start: positive anticlockwise, negative clockwise; 360 draws a circle. */
    sweep: z.number().finite().min(-360).max(360).refine((v) => Math.abs(v) >= 0.5, "An arc needs a sweep of at least 0.5 degrees."),
    dash: z.boolean(),
  })
  .strict();
export const angleSchema = z
  .object({
    ...base,
    type: z.literal("angle"),
    at: id,
    from: id,
    to: id,
    /** "arc" marks the angle with an arc; "right" draws the small square. */
    style: z.enum(["arc", "right"]),
    reflex: z.boolean(),
    label: labelSchema,
  })
  .strict();
export const northSchema = z
  .object({
    ...base,
    type: z.literal("north"),
    at: id,
    length: cm(0.8, 12),
    /** Where the letter N sits: beside the arrow's tip on the left or right (J22), or above it when absent. */
    letterAt: z.enum(["left", "right"]).optional(),
  })
  .strict();
export const bearingSchema = z
  .object({
    ...base,
    type: z.literal("bearing"),
    from: id,
    to: id,
    /** Also draw a north line at `from` (leave false when a separate north object is there). */
    northLine: z.boolean(),
    /** For example "065°". The bearing is only measured by the explicit measure helper. */
    label: labelSchema,
  })
  .strict();
export const polygonSchema = z
  .object({
    ...base,
    type: z.literal("polygon"),
    points: z.array(id).min(3).max(12),
    dash: z.boolean(),
    /** true fills the shape 25% grey (#bfbfbf) under its outline, as papers shade a shape. Absent means unfilled. */
    fill: z.literal(true).optional(),
  })
  .strict();
export const textSchema = z
  .object({ ...base, type: z.literal("text"), x: coord, y: coord, label: labelSchema, italic: z.boolean() })
  .strict();
/** Within (or beyond) a distance of a point, a segment or a polygon's edge (the whole outline). */
const distanceRule = z.object({ kind: z.literal("distance"), from: id, distance: cm(0.05, 40), side: z.enum(["within", "beyond"]) }).strict();
/** Closer to one point (or segment) than to another: one side of a perpendicular or angle bisector. */
const closerRule = z.object({ kind: z.literal("closer"), to: id, than: id }).strict();
/** Inside (or outside) a polygon object. */
const insideRule = z.object({ kind: z.literal("inside"), shape: id, side: z.enum(["within", "beyond"]) }).strict();
export const simpleRuleSchema = z.discriminatedUnion("kind", [distanceRule, closerRule, insideRule]);
export const MAX_EITHER = 4;
/** One condition a shaded point satisfies; a region shades the points that satisfy all of them. */
export const ruleSchema = z.discriminatedUnion("kind", [
  distanceRule,
  closerRule,
  insideRule,
  /** Any one of 2 to 4 simple conditions: "within 2 cm of A or within 3 cm of B". */
  z.object({ kind: z.literal("either"), rules: z.array(simpleRuleSchema).min(2).max(MAX_EITHER) }).strict(),
]);
export const regionSchema = z
  .object({
    ...base,
    type: z.literal("region"),
    rules: z.array(ruleSchema).min(1).max(MAX_RULES),
    /**
     * "solid" is plain light grey, as Edexcel papers shade a region (25% black, no outline; Jun 2025 2H Q4, Nov 2022 2H
     * Q16). "hatch" (diagonal lines) and "cross" (both ways) are kept for drawings that ask for them.
     */
    pattern: z.enum(["solid", "hatch", "cross"]),
  })
  .strict();
export const objectSchema = z.discriminatedUnion("type", [
  segmentSchema,
  arcSchema,
  angleSchema,
  northSchema,
  bearingSchema,
  polygonSchema,
  textSchema,
  regionSchema,
]);
export const documentSchema = z
  .object({
    /** The drawing area in centimetres; it is always printed at this size, with room to construct. */
    width: cm(WIDTH.minimum, WIDTH.maximum),
    height: cm(HEIGHT.minimum, HEIGHT.maximum),
    grid: z.enum(["none", "cm"]),
    border: z.boolean(),
    /** Printed in a box under the drawing, for example "Scale: 1 cm represents 4 km". */
    caption: labelSchema,
    /** Prints "Diagram NOT accurately drawn" under the drawing (bearings and angle questions). Only true is saved. */
    notAccurate: z
      .boolean()
      .transform((v) => (v ? true : undefined))
      .optional(),
    points: z.array(pointSchema).max(MAX_POINTS),
    objects: z.array(objectSchema).max(MAX_OBJECTS),
  })
  .strict();
export const envelopeSchema = z
  .object({
    tool: z.literal("construction"),
    schemaVersion: z.literal(1),
    rendererVersion: z.literal(RENDERER_VERSION),
    document: documentSchema,
    ...aboutShape,
  })
  .strict();

export type Envelope = z.infer<typeof envelopeSchema>;
export type ConstructionDocument = Envelope["document"];
export type Point = z.infer<typeof pointSchema>;
export type Obj = z.infer<typeof objectSchema>;
export type Rule = z.infer<typeof ruleSchema>;
export type SimpleRule = z.infer<typeof simpleRuleSchema>;
export type Label = z.infer<typeof labelSchema>;
export type Role = Point["role"];
export type View = "pupil" | "answer";
type Of<T extends Obj["type"]> = Extract<Obj, { type: T }>;

export const label = (text = "", visibility: Label["show"] = "show"): Label => ({ text, show: visibility });

/* ---------- Validation ---------- */

const refsOf = (o: Obj): string[] => {
  switch (o.type) {
    case "segment":
      return [o.from, o.to];
    case "arc":
      return [o.center];
    case "angle":
      return [o.at, o.from, o.to];
    case "north":
      return [o.at];
    case "bearing":
      return [o.from, o.to];
    case "polygon":
      return o.points;
    case "text":
      return [];
    case "region":
      return o.rules.flatMap(ruleRefs);
  }
};
/** Point and object IDs a shading rule measures from. */
export const ruleRefs = (r: Rule): string[] =>
  r.kind === "distance" ? [r.from] : r.kind === "closer" ? [r.to, r.than] : r.kind === "inside" ? [r.shape] : r.rules.flatMap(ruleRefs);
/** Point and object IDs that this object depends on. */
export const references = refsOf;

export function validate(input: unknown): Envelope {
  const parsed = envelopeSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path ?? [];
    const where = path.join(".");
    if (path.includes("width")) throw Error(`Choose a drawing width from ${WIDTH.minimum} to ${WIDTH.maximum} cm.`);
    if (path.includes("height")) throw Error(`Choose a drawing height from ${HEIGHT.minimum} to ${HEIGHT.maximum} cm.`);
    if (path[1] === "points" && path.length === 2) throw Error(`Use at most ${MAX_POINTS} points.`);
    if (path[1] === "objects" && path.length === 2) throw Error(`Use at most ${MAX_OBJECTS} objects.`);
    if (path.includes("text")) throw Error("Use labels of at most 40 characters, without markup.");
    throw Error(where ? `${where}: ${issue.message}` : "This is not a supported construction file (version 1 is supported).");
  }
  const e = parsed.data,
    d = e.document;
  const points = new Set<string>(),
    objects = new Map<string, Obj>();
  for (const p of d.points) {
    if (points.has(p.id)) throw Error(`Point ${p.id} appears twice.`);
    points.add(p.id);
  }
  for (const o of d.objects) {
    if (points.has(o.id) || objects.has(o.id)) throw Error(`The ID ${o.id} is used twice.`);
    objects.set(o.id, o);
  }
  const point = (ref: string, what: string) => {
    if (!points.has(ref)) throw Error(`${what} names point ${ref}, which is not in the drawing.`);
  };
  for (const o of d.objects) {
    const what = `${o.type} ${o.id}`;
    if (o.type === "region") {
      const check = (r: SimpleRule) => {
        for (const ref of ruleRefs(r)) {
          const target = objects.get(ref);
          if (r.kind === "inside") {
            if (target?.type !== "polygon") throw Error(`${what} needs a polygon for "inside"; ${ref} is not one.`);
          } else if (r.kind === "distance") {
            if (!points.has(ref) && target?.type !== "segment" && target?.type !== "polygon")
              throw Error(`${what} measures from ${ref}; use a point, a segment or a polygon.`);
          } else if (!points.has(ref) && target?.type !== "segment") throw Error(`${what} measures from ${ref}; use a point or a segment.`);
        }
        if (r.kind === "closer") {
          const kinds = [r.to, r.than].map((x) => (points.has(x) ? "point" : "segment"));
          if (r.to === r.than) throw Error(`${what}: "closer" needs two different points or segments.`);
          if (kinds[0] !== kinds[1]) throw Error(`${what}: "closer" compares two points or two segments.`);
        }
      };
      for (const r of o.rules) if (r.kind === "either") r.rules.forEach(check);
      else check(r);
      continue;
    }
    if (o.type === "angle") {
      // An arm can be a north line at the vertex instead of a point: the angle from north at B in a bearings question.
      point(o.at, what);
      for (const arm of [o.from, o.to]) {
        const north = objects.get(arm);
        if (north?.type === "north") {
          if (north.at !== o.at) throw Error(`${what} uses the north line ${arm}, which is at ${north.at}, not at the vertex ${o.at}.`);
        } else point(arm, what);
      }
      const norths = [o.from, o.to].filter((x) => objects.get(x)?.type === "north");
      if (norths.length === 2) throw Error(`${what} needs at least one arm through a point.`);
    } else for (const ref of refsOf(o)) point(ref, what);
    if (o.type === "segment" && o.from === o.to) throw Error(`${what} needs two different points.`);
    if (o.type === "bearing" && o.from === o.to) throw Error(`${what} needs two different points.`);
    if (o.type === "angle" && (o.at === o.from || o.at === o.to || o.from === o.to))
      throw Error(`${what} needs a vertex and two other points.`);
  }
  // Something on the pupil copy must not be drawn from an answer, or the pupil copy shows it.
  const roleOf = new Map<string, Role>([...d.points.map((p) => [p.id, p.role] as const), ...d.objects.map((o) => [o.id, o.role] as const)]);
  for (const o of d.objects)
    if (o.role === "given")
      for (const ref of refsOf(o))
        if (roleOf.get(ref) === "answer")
          throw Error(`${o.type} ${o.id} is on the pupil copy but is drawn from ${ref}, which is an answer. Make ${o.id} an answer too, or make ${ref} given.`);
  const byId = new Map(d.points.map((p) => [p.id, p]));
  for (const o of d.objects) {
    if (o.type === "segment" || o.type === "bearing") {
      const a = byId.get(o.from)!,
        b = byId.get(o.to)!;
      if (Math.hypot(a.x - b.x, a.y - b.y) < 0.01) throw Error(`${o.type} ${o.id} joins two points in the same place.`);
    }
    if (o.type === "angle") {
      const v = byId.get(o.at)!;
      for (const p of [byId.get(o.from), byId.get(o.to)])
        if (p && Math.hypot(p.x - v.x, p.y - v.y) < 0.01) throw Error(`angle ${o.id} has a ray of zero length.`);
    }
  }
  return e;
}
/** Shared envelope helpers: sorted canonical JSON, as envelope-core asks of new families. */
const envelope = defineEnvelope<Envelope>({ kind: "construction", validate, canonical: "sorted" });
export const canonical = envelope.canonical;
export function parseFile(text: string) {
  if (text.length > 120_000) throw Error("This editable file is too large.");
  return validate(JSON.parse(text));
}

/** A left-out label stays out of the answers copy too. */
const open = (s: Label["show"]): Label["show"] => (s === "omit" ? "omit" : "show");
/** The answer copy prints every answer object and hidden label; the pupil copy leaves them out. */
export function forView(e: Envelope, view: View): Envelope {
  if (view === "pupil") return e;
  const n = structuredClone(e),
    d = n.document;
  for (const p of d.points) {
    p.role = "given";
    p.label.show = open(p.label.show);
  }
  for (const o of d.objects) {
    o.role = "given";
    if ("label" in o) o.label.show = open(o.label.show);
  }
  d.caption.show = open(d.caption.show);
  return n;
}
export const hasHidden = (e: Envelope) => {
  const d = e.document;
  return (
    d.points.some((p) => p.role === "answer" || (p.label.show === "hidden" && p.label.text.trim())) ||
    d.objects.some((o) => o.role === "answer" || ("label" in o && o.label.show === "hidden" && o.label.text.trim())) ||
    (d.caption.show === "hidden" && !!d.caption.text.trim())
  );
};

/* ---------- Geometry ---------- */

export type Vec = { x: number; y: number };
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
const len = (a: Vec) => Math.hypot(a.x, a.y);
const dist = (a: Vec, b: Vec) => len(sub(a, b));
const unit = (a: Vec) => mul(a, 1 / len(a));
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;
const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const dir = (deg: number): Vec => ({ x: Math.cos(rad(deg)), y: Math.sin(rad(deg)) });
/** Direction of b from a in degrees anticlockwise from east. */
export const angleOf = (a: Vec, b: Vec) => deg(Math.atan2(b.y - a.y, b.x - a.x));
const norm360 = (v: number) => ((v % 360) + 360) % 360;
// "+ 0" turns -0 into 0, so saved files compare equal after a round trip.
const round = (v: number, places = 3) => Math.round(v * 10 ** places) / 10 ** places + 0;

export function distanceToSegment(p: Vec, a: Vec, b: Vec): number {
  const ab = sub(b, a),
    l2 = dot(ab, ab);
  const t = l2 ? Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2)) : 0;
  return dist(p, add(a, mul(ab, t)));
}
/** Distance from p to the nearest point of a closed polygon's outline. */
export function distanceToOutline(p: Vec, poly: Vec[]): number {
  return Math.min(...poly.map((a, i) => distanceToSegment(p, a, poly[(i + 1) % poly.length])));
}
export function insidePolygon(p: Vec, poly: Vec[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
/** The two intersections of circles (c1, r1) and (c2, r2), or null. */
export function circleIntersections(c1: Vec, r1: number, c2: Vec, r2: number): [Vec, Vec] | null {
  const d = dist(c1, c2);
  if (d < 1e-9 || d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9) return null;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const u = unit(sub(c2, c1)),
    m = add(c1, mul(u, a));
  return [add(m, { x: -u.y * h, y: u.x * h }), add(m, { x: u.y * h, y: -u.x * h })];
}
/** The bearing of b from a: degrees clockwise from north, 0 to 360. */
export const bearingOf = (a: Vec, b: Vec) => norm360(deg(Math.atan2(b.x - a.x, b.y - a.y)));
export const formatBearing = (b: number) => `${String(Math.round(b) % 360).padStart(3, "0")}°`;

/* ---------- Lookups ---------- */

export const pointById = (d: ConstructionDocument, ref: string) => d.points.find((p) => p.id === ref);
export const objectById = (d: ConstructionDocument, ref: string) => d.objects.find((o) => o.id === ref);
function requirePoint(d: ConstructionDocument, ref: string): Point {
  const p = pointById(d, ref);
  if (!p) throw Error(`Point ${ref} is not in the drawing.`);
  return p;
}
function requireSegment(d: ConstructionDocument, ref: string): Of<"segment"> {
  const o = objectById(d, ref);
  if (o?.type !== "segment") throw Error(`Segment ${ref} is not in the drawing.`);
  return o;
}
const usedIds = (d: ConstructionDocument) => new Set([...d.points.map((p) => p.id), ...d.objects.map((o) => o.id)]);
/** A new ID with this prefix: prefix1, prefix2, ... */
export function freshId(d: ConstructionDocument, prefix: string): string {
  const used = usedIds(d);
  for (let k = 1; ; k++) if (!used.has(`${prefix}${k}`)) return `${prefix}${k}`;
}

/* ---------- Building blocks ---------- */

export function newPoint(pid: string, x: number, y: number, text = pid, extra: Partial<Point> = {}): Point {
  return { id: pid, x: round(x), y: round(y), label: label(text), labelAt: "auto", mark: "cross", role: "given", ...extra };
}
export function segment(sid: string, from: string, to: string, extra: Partial<Of<"segment">> = {}): Of<"segment"> {
  return { id: sid, type: "segment", from, to, extend: [0, 0], dash: false, label: label(), role: "given", ...extra };
}
export function arc(aid: string, center: string, radius: number, start: number, sweep: number, extra: Partial<Of<"arc">> = {}): Of<"arc"> {
  return { id: aid, type: "arc", center, radius: round(radius), start: round(start, 2), sweep: round(sweep, 2), dash: false, role: "given", ...extra };
}

export function blank(width = 12, height = 8): Envelope {
  return {
    tool: "construction",
    schemaVersion: 1,
    rendererVersion: RENDERER_VERSION,
    document: { width, height, grid: "none", border: false, caption: label(), points: [], objects: [] },
  };
}
/** The starting drawing: AB = 7 cm with its perpendicular bisector saved as the hidden answer. */
export function create(): Envelope {
  const e = blank(12, 9);
  e.document.points.push(newPoint("A", 2.5, 4.5), newPoint("B", 9.5, 4.5));
  e.document.objects.push(segment("AB", "A", "B"));
  return perpendicularBisector(e, { a: "A", b: "B" });
}

/* ---------- Explicit construction helpers (never automatic) ---------- */

export type HelperOptions = { role?: Role; group?: string };
/**
 * The aided form of a construction (GM8.03): its first step printed on both copies, the rest still the answer. For a
 * perpendicular from or at a point, step 1 is the compass arc (or arcs) from P that cut the line, and the two crossings
 * print as dots labelled X and Y, as in the booklets' "The first arc and X and Y are drawn" questions.
 */
export type FirstStepOption = { firstStep?: boolean };
const ARC_MM = 14; // printed length of each short compass arc
const arcHalf = (radiusCm: number) => deg(ARC_MM / 2 / (radiusCm * 10));

type Draft = { e: Envelope; d: ConstructionDocument; group: string; role: Role };
function draft(e: Envelope, prefix: string, o: HelperOptions): Draft {
  const n = structuredClone(e);
  const groups = new Set([...n.document.points, ...n.document.objects].map((x) => x.group).filter(Boolean));
  let g = o.group;
  for (let k = 1; !g; k++) if (!groups.has(`${prefix}${k}`) && !usedIds(n.document).has(`${prefix}${k}`)) g = `${prefix}${k}`;
  if (usedIds(n.document).has(g) || n.document.objects.some((x) => x.group === g) || n.document.points.some((x) => x.group === g))
    throw Error(`The group ${g} is already in the drawing.`);
  // Its parts are named group-part (pb1-arc1, up to ls1-circle), and every ID has at most 16 characters.
  if (!/^[A-Za-z][A-Za-z0-9_']{0,8}$/.test(g)) throw Error(`Use a group name of 1 to 9 letters or digits (such as pb1), not ${g}.`);
  return { e: n, d: n.document, group: g, role: o.role ?? "answer" };
}
const hiddenPoint = (dr: Draft, name: string, at: Vec) => {
  const p = newPoint(`${dr.group}-${name}`, at.x, at.y, "", { mark: "none", role: dr.role, group: dr.group });
  dr.d.points.push(p);
  return p.id;
};
const addArc = (dr: Draft, name: string, center: string, radius: number, start: number, sweep: number) =>
  dr.d.objects.push(arc(`${dr.group}-${name}`, center, radius, start, sweep, { role: dr.role, group: dr.group }));
/** A short compass arc from `center` crossing the point `at`. */
const crossingArc = (dr: Draft, name: string, center: Point | Vec & { id: string }, radius: number, at: Vec) => {
  const h = arcHalf(radius);
  addArc(dr, name, center.id, radius, angleOf(center, at) - h, 2 * h);
};
/** The compass point (n, ne, ...) nearest a direction, for a label. */
function compassOf(v: Vec): Exclude<Point["labelAt"], "auto"> {
  const a = norm360(deg(Math.atan2(v.y, v.x)));
  const names = ["e", "ne", "n", "nw", "w", "sw", "s", "se"] as const;
  return names[Math.round(a / 45) % 8];
}
/**
 * Prints a construction's first step: `parts` (its arcs) and its crossing points become given, the points shown as
 * dots labelled X and Y, each label pushed away from P (`away`) and outwards along the line.
 */
/** `labelDirs`, when given, places X's and Y's labels in those directions instead (off their own lines). */
function giveFirstStep(dr: Draft, parts: string[], crossings: [string, string], away: Vec, along: Vec, labelDirs?: [Vec, Vec]) {
  for (const o of dr.d.objects) if (parts.includes(o.id)) o.role = "given";
  crossings.forEach((pid, k) => {
    const p = dr.d.points.find((q) => q.id === pid)!;
    const out = k === 0 ? mul(along, -1) : along;
    Object.assign(p, { role: "given", label: label(k === 0 ? "X" : "Y"), mark: "dot", labelAt: compassOf(labelDirs ? labelDirs[k] : add(unit(away), out)) });
  });
}
const finish = (dr: Draft) => {
  if (dr.d.points.length > MAX_POINTS || dr.d.objects.length > MAX_OBJECTS)
    throw Error(`This construction would pass ${MAX_POINTS} points or ${MAX_OBJECTS} objects. Remove something first.`);
  return validate(dr.e);
};

/** Ruler-and-compasses perpendicular bisector of AB: four arcs and the bisector line. */
/** Extra length (cm) that takes a line from `from` through `through` on to meet segment `reach`'s line, if that is ahead. */
function reachExtend(d: ConstructionDocument, from: Vec, through: Vec, reach: string | undefined): number | undefined {
  if (!reach) return undefined;
  const s = requireSegment(d, reach);
  const a = requirePoint(d, s.from),
    b = requirePoint(d, s.to);
  const u = sub(through, from),
    v = sub(b, a);
  const den = u.x * v.y - u.y * v.x;
  if (Math.abs(den) < 1e-9) throw Error(`The line never meets ${reach}; it is parallel.`);
  const t = ((a.x - from.x) * v.y - (a.y - from.y) * v.x) / den;
  if (t <= 1) throw Error(`The line already reaches ${reach} before its arcs; leave out reach.`);
  return round((t - 1) * len(u), 3);
}

/**
 * How far a line through `from` and `through` must run past each of them (before `from`, after `through`) to cross
 * the whole of a polygon: its two furthest meetings with the outline. Undefined when the line misses the polygon.
 */
function acrossExtend(d: ConstructionDocument, from: Vec, through: Vec, shape: string): [number, number] | undefined {
  const g = d.objects.find((o) => o.id === shape);
  if (g?.type !== "polygon") throw Error(`across needs a polygon; ${shape} is not one.`);
  const pts = g.points.map((id) => requirePoint(d, id));
  const u = sub(through, from);
  const ts: number[] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], v = sub(b, a);
    const den = u.x * v.y - u.y * v.x;
    if (Math.abs(den) < 1e-9) return;
    const t = ((a.x - from.x) * v.y - (a.y - from.y) * v.x) / den,
      s = ((a.x - from.x) * u.y - (a.y - from.y) * u.x) / den;
    if (s >= -1e-9 && s <= 1 + 1e-9) ts.push(t);
  });
  if (ts.length < 2) return undefined;
  const L = len(u);
  return [round(Math.max(0, -Math.min(...ts)) * L, 3), round(Math.max(0, Math.max(...ts) - 1) * L, 3)];
}

/**
 * `extend` is how far (cm) the bisector runs past each pair of crossing arcs (default 0.8); `reach` runs it on to meet
 * a segment's line; `across` (a polygon) runs it both ways to the polygon's outline, so a region's edge is drawn in
 * full even when a crossing falls inside the shape (never shorter than `extend` past the crossings).
 */
export function perpendicularBisector(e: Envelope, o: HelperOptions & FirstStepOption & { a: string; b: string; radius?: number; extend?: number; reach?: string; across?: string }): Envelope {
  const dr = draft(e, "pb", o);
  const A = requirePoint(dr.d, o.a),
    B = requirePoint(dr.d, o.b);
  const ab = dist(A, B);
  if (ab < 1) throw Error("The two points must be at least 1 cm apart.");
  // Default radius: about 0.7 AB, shortened (never below half AB plus 0.4 cm) so the crossings stay in the drawing.
  const inFrame = (v: Vec) => v.x >= 0 && v.y >= 0 && v.x <= dr.d.width && v.y <= dr.d.height;
  let r = o.radius ?? round(Math.min(Math.max(ab * 0.7, ab / 2 + 0.8), ab / 2 + 6), 1);
  if (o.radius === undefined)
    while (r > ab / 2 + 0.45 && !circleIntersections(A, r, B, r)!.every(inFrame)) r = round(Math.max(ab / 2 + 0.4, r - 0.1), 2);
  if (r <= ab / 2 + 0.2) throw Error(`Use a compass radius of more than half of AB (${round(ab / 2, 2)} cm).`);
  const [p, q] = circleIntersections(A, r, B, r)!;
  for (const [i, X] of [p, q].entries()) {
    crossingArc(dr, `arc${2 * i + 1}`, A, r, X);
    crossingArc(dr, `arc${2 * i + 2}`, B, r, X);
  }
  const P = hiddenPoint(dr, "p", p),
    Q = hiddenPoint(dr, "q", q);
  const ext = o.extend ?? 0.8;
  let ends: [number, number] = [ext, ext];
  if (o.reach) {
    // Run on through whichever crossing faces the segment.
    const tryReach = (from: Vec, through: Vec) => {
      try {
        return reachExtend(dr.d, from, through, o.reach);
      } catch {
        return undefined;
      }
    };
    const pastQ = tryReach(p, q),
      pastP = tryReach(q, p);
    if (pastQ === undefined && pastP === undefined) reachExtend(dr.d, p, q, o.reach); // throws the reason
    ends = [pastP ?? ext, pastQ ?? ext];
  }
  if (o.across) {
    const across = acrossExtend(dr.d, p, q, o.across);
    if (across) ends = [Math.max(ends[0], across[0]), Math.max(ends[1], across[1])];
  }
  dr.d.objects.push(segment(`${dr.group}-line`, P, Q, { extend: ends, role: dr.role, group: dr.group }));
  // The first step given: the two arcs from A (above and below AB) print on both copies (GM8.01 aided questions).
  if (o.firstStep) for (const ob of dr.d.objects) if (ob.id === `${dr.group}-arc1` || ob.id === `${dr.group}-arc3`) ob.role = "given";
  return finish(dr);
}

/** Ruler-and-compasses bisector of angle PVQ: an arc across both arms, two crossing arcs and the bisector. */
/** `extend` is how far (cm) the bisector runs past its crossing arcs (default: to the shorter arm's length). */
export function angleBisector(e: Envelope, o: HelperOptions & FirstStepOption & { at: string; from: string; to: string; radius?: number; extend?: number; reach?: string }): Envelope {
  const dr = draft(e, "ab", o);
  const V = requirePoint(dr.d, o.at),
    P = requirePoint(dr.d, o.from),
    Q = requirePoint(dr.d, o.to);
  const a1 = angleOf(V, P),
    a2 = angleOf(V, Q);
  let sweep = norm360(a2 - a1);
  if (sweep > 180) sweep -= 360;
  if (Math.abs(sweep) < 5 || Math.abs(sweep) > 175) throw Error("The angle must be between 5° and 175°.");
  const arm = Math.min(dist(V, P), dist(V, Q));
  const r = o.radius ?? round(Math.max(1.5, Math.min(4, arm * 0.5)), 1);
  const X = add(V, mul(dir(a1), r)),
    Y = add(V, mul(dir(a2), r));
  // A given first arc (firstStep) stops at the arms, so it never runs through the X and Y labels beside them.
  const pad = o.firstStep ? 0 : Math.sign(sweep) * 8;
  addArc(dr, "arc1", V.id, r, a1 - pad, sweep + 2 * pad);
  const xy = dist(X, Y);
  const r2 = round(Math.max(xy * 0.75, r * 0.8, xy / 2 + 0.5), 1);
  const both = circleIntersections(X, r2, Y, r2)!;
  const Z = dist(both[0], V) > dist(both[1], V) ? both[0] : both[1];
  const Xp = hiddenPoint(dr, "x", X),
    Yp = hiddenPoint(dr, "y", Y);
  crossingArc(dr, "arc2", { ...X, id: Xp }, r2, Z);
  crossingArc(dr, "arc3", { ...Y, id: Yp }, r2, Z);
  const Zp = hiddenPoint(dr, "z", Z);
  dr.d.objects.push(segment(`${dr.group}-line`, V.id, Zp, { extend: [0, reachExtend(dr.d, V, Z, o.reach) ?? o.extend ?? Math.max(1, arm - dist(V, Z) + 0.5)], role: dr.role, group: dr.group }));
  // The first step given: the arc from the vertex and its crossings X and Y print on both copies (GM8.02 aided
  // questions); X and Y are labelled away from the vertex and from each other.
  if (o.firstStep) {
    // Each label goes outside the angle, square to its own arm and away from the other arm, so no line runs through it.
    const off = (a: number, other: number) => {
      const n = dir(a + 90);
      return dot(n, dir(other)) > 0 ? mul(n, -1) : n;
    };
    giveFirstStep(dr, [`${dr.group}-arc1`], [Xp, Yp], dir(a1 + sweep / 2), unit(sub(Y, X)), [off(a1, a2), off(a2, a1)]);
  }
  return finish(dr);
}

/** Perpendicular from point P to the line through A and B (P not on the line). */
export function perpendicularFromPoint(e: Envelope, o: HelperOptions & FirstStepOption & { point: string; a: string; b: string; radius?: number }): Envelope {
  const dr = draft(e, "pf", o);
  const P = requirePoint(dr.d, o.point),
    A = requirePoint(dr.d, o.a),
    B = requirePoint(dr.d, o.b);
  const u = unit(sub(B, A));
  const foot = add(A, mul(u, dot(sub(P, A), u)));
  const h = dist(P, foot);
  if (h < 0.5) throw Error("The point must be at least 0.5 cm from the line. For a point on the line use perpendicular-at-point.");
  const r = o.radius ?? round(Math.max(h * 1.4, h + 1), 1);
  if (r <= h + 0.1) throw Error(`Use a compass radius of more than the distance to the line (${round(h, 2)} cm).`);
  const half = Math.sqrt(r * r - h * h);
  const X = add(foot, mul(u, -half)),
    Y = add(foot, mul(u, half));
  const ax = angleOf(P, X);
  let sweep = norm360(angleOf(P, Y) - ax);
  if (sweep > 180) sweep -= 360;
  const pad = Math.sign(sweep) * 6;
  addArc(dr, "arc1", P.id, r, ax - pad, sweep + 2 * pad);
  const Pp = add(foot, sub(foot, P)); // the second crossing of the arcs from X and Y
  const Xp = hiddenPoint(dr, "x", X),
    Yp = hiddenPoint(dr, "y", Y);
  crossingArc(dr, "arc2", { ...X, id: Xp }, r, Pp);
  crossingArc(dr, "arc3", { ...Y, id: Yp }, r, Pp);
  const Zp = hiddenPoint(dr, "z", Pp);
  dr.d.objects.push(segment(`${dr.group}-line`, P.id, Zp, { extend: [0, 0.6], role: dr.role, group: dr.group }));
  if (o.firstStep) giveFirstStep(dr, [`${dr.group}-arc1`], [Xp, Yp], sub(foot, P), u);
  return finish(dr);
}

/** Perpendicular to the line AB at the point P on it, on the left of A→B (side "left") or the right. */
export function perpendicularAtPoint(
  e: Envelope,
  o: HelperOptions & FirstStepOption & { point: string; a: string; b: string; radius?: number; side?: "left" | "right"; firstArc?: "one" | "two" },
): Envelope {
  const dr = draft(e, "pa", o);
  const P = requirePoint(dr.d, o.point),
    A = requirePoint(dr.d, o.a),
    B = requirePoint(dr.d, o.b);
  const u = unit(sub(B, A));
  const off = Math.abs(dot(sub(P, A), { x: -u.y, y: u.x }));
  if (off > 0.05) throw Error(`Point ${P.id} is ${round(off, 2)} cm from the line; use perpendicular-from-point.`);
  const r = o.radius ?? 2;
  const X = add(P, mul(u, -r)),
    Y = add(P, mul(u, r));
  const Xp = hiddenPoint(dr, "x", X),
    Yp = hiddenPoint(dr, "y", Y);
  const n = o.side === "right" ? { x: u.y, y: -u.x } : { x: -u.y, y: u.x };
  // The first step: one long arc from X round through the perpendicular's side to Y (Tim, 12 Dec 2026, the default),
  // or two short arcs that only cut the line ("two").
  if ((o.firstArc ?? "one") === "one") {
    const s = o.side === "right" ? 1 : -1;
    addArc(dr, "arc1", P.id, r, angleOf(P, X) - s * 8, s * 196);
  } else {
    crossingArc(dr, "arc1", P, r, X);
    crossingArc(dr, "arc2", P, r, Y);
  }
  const r2 = round(r * 1.5, 1);
  const Z = add(P, mul(n, Math.sqrt(r2 * r2 - r * r)));
  crossingArc(dr, "arc3", { ...X, id: Xp }, r2, Z);
  crossingArc(dr, "arc4", { ...Y, id: Yp }, r2, Z);
  const Zp = hiddenPoint(dr, "z", Z);
  dr.d.objects.push(segment(`${dr.group}-line`, P.id, Zp, { extend: [0, 1], role: dr.role, group: dr.group }));
  if (o.firstStep) giveFirstStep(dr, [`${dr.group}-arc1`, `${dr.group}-arc2`], [Xp, Yp], mul(n, -1), u);
  return finish(dr);
}

/** The locus of points a fixed distance from a point: a circle. */
export function locusFromPoint(e: Envelope, o: HelperOptions & { point: string; distance: number; dash?: boolean }): Envelope {
  const dr = draft(e, "lp", o);
  const P = requirePoint(dr.d, o.point);
  addArc(dr, "circle", P.id, o.distance, 90, 360);
  if (o.dash) (dr.d.objects[dr.d.objects.length - 1] as Of<"arc">).dash = true;
  return finish(dr);
}

/** The locus of points a fixed distance from the segment AB: two parallel lines and two semicircles. */
export function locusFromSegment(e: Envelope, o: HelperOptions & { a: string; b: string; distance: number; dash?: boolean }): Envelope {
  const dr = draft(e, "ls", o);
  const A = requirePoint(dr.d, o.a),
    B = requirePoint(dr.d, o.b);
  if (dist(A, B) < 0.1) throw Error("The segment needs two different points.");
  const k = o.distance,
    u = unit(sub(B, A)),
    n = { x: -u.y, y: u.x };
  const ids = [
    hiddenPoint(dr, "a1", add(A, mul(n, k))),
    hiddenPoint(dr, "b1", add(B, mul(n, k))),
    hiddenPoint(dr, "a2", add(A, mul(n, -k))),
    hiddenPoint(dr, "b2", add(B, mul(n, -k))),
  ];
  const dash = !!o.dash;
  dr.d.objects.push(
    segment(`${dr.group}-side1`, ids[0], ids[1], { role: dr.role, group: dr.group, dash }),
    segment(`${dr.group}-side2`, ids[2], ids[3], { role: dr.role, group: dr.group, dash }),
  );
  const na = deg(Math.atan2(n.y, n.x));
  // At A the semicircle turns from +n through -u to -n (anticlockwise); at B from -n through +u to +n.
  addArc(dr, "end1", A.id, k, na, 180);
  addArc(dr, "end2", B.id, k, na + 180, 180);
  if (dash) for (const ob of dr.d.objects) if (ob.group === dr.group && ob.type === "arc") ob.dash = true;
  return finish(dr);
}

/**
 * The locus of points a fixed distance from a polygon's outline ("2 m from the fence round the garden"):
 * outside, a line parallel to each side joined by arcs round the corners; inside, parallel lines meeting
 * at the corners (arcs round any reflex corner). "both" draws the two. Pieces stay exact: lines and
 * compass arcs centred on the polygon's corners.
 */
export function locusFromPolygon(e: Envelope, o: HelperOptions & { shape: string; distance: number; side?: "outside" | "inside" | "both"; dash?: boolean }): Envelope {
  const dr = draft(e, "lg", o);
  const poly = objectById(dr.d, o.shape);
  if (poly?.type !== "polygon") throw Error(`Polygon ${o.shape} is not in the drawing.`);
  const pts = poly.points.map((x) => requirePoint(dr.d, x));
  const k = o.distance,
    count = pts.length;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % count];
    if (dist(p, q) < 0.01) throw Error(`Polygon ${o.shape} has two corners in the same place (${p.id} and ${q.id}).`);
  });
  for (let i = 0; i < count; i++)
    for (let j = i + 2; j < count; j++) {
      if (i === 0 && j === count - 1) continue;
      const [a, b, c, e2] = [pts[i], pts[i + 1], pts[j], pts[(j + 1) % count]];
      const side = (p: Vec, q: Vec, r: Vec) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
      if (side(a, b, c) * side(a, b, e2) < 0 && side(c, e2, a) * side(c, e2, b) < 0)
        throw Error(`The sides of polygon ${o.shape} cross. List its corners in order round the shape.`);
    }
  let area = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % count];
    area += p.x * q.y - q.x * p.y;
  });
  if (Math.abs(area) < 1e-6) throw Error(`Polygon ${o.shape} has no area.`);
  const turn = area > 0 ? 1 : -1; // anticlockwise outline: +1
  const u = pts.map((p, i) => unit(sub(pts[(i + 1) % count], p)));
  // Outward normal of side i (from corner i to corner i+1).
  const out = u.map((v) => mul({ x: v.y, y: -v.x }, turn));
  const sides = o.side === "both" ? (["outside", "inside"] as const) : ([o.side ?? "outside"] as const);
  const pieces: { a: Vec; b: Vec }[] = [];
  const arcs: { c: Point; start: number; sweep: number }[] = [];
  for (const side of sides) {
    const s = side === "outside" ? 1 : -1;
    const tag = side === "outside" ? "o" : "i";
    // Each side's offset line, trimmed or joined at its two corners.
    const starts: (Vec | null)[] = Array(count).fill(null),
      ends: (Vec | null)[] = Array(count).fill(null);
    const ids: { start?: string; end?: string }[] = Array.from({ length: count }, () => ({}));
    for (let i = 0; i < count; i++) {
      const prev = (i + count - 1) % count;
      const V = pts[i];
      const n1 = mul(out[prev], s),
        n2 = mul(out[i], s);
      const cross = u[prev].x * u[i].y - u[prev].y * u[i].x;
      if (Math.abs(cross) < 1e-9 && dot(u[prev], u[i]) > 0) {
        // A straight-through corner: the two lines meet end to end.
        const X = add(V, mul(n2, k));
        ends[prev] = X;
        starts[i] = X;
        const id = hiddenPoint(dr, `${tag}p${i + 1}`, X);
        ids[prev].end = id;
        ids[i].start = id;
        continue;
      }
      const convex = cross * turn > 0;
      // A turn of under half a degree is drawn as a sharp meeting: an arc that small could not be drawn.
      const tiny = Math.abs(deg(Math.atan2(cross, dot(u[prev], u[i])))) < 0.5;
      if (!tiny && convex === (s === 1)) {
        // The lines leave a gap here: a compass arc round the corner joins them.
        const a1 = add(V, mul(n1, k)),
          a2 = add(V, mul(n2, k));
        ends[prev] = a1;
        starts[i] = a2;
        ids[prev].end = hiddenPoint(dr, `${tag}p${i + 1}a`, a1);
        ids[i].start = hiddenPoint(dr, `${tag}p${i + 1}b`, a2);
        const start = deg(Math.atan2(n1.y, n1.x));
        const sweep = deg(Math.atan2(n1.x * n2.y - n1.y * n2.x, dot(n1, n2)));
        addArc(dr, `${tag}c${i + 1}`, V.id, k, start, sweep);
        arcs.push({ c: V, start, sweep });
      } else {
        // The lines cross here: each stops where they meet.
        const p1 = add(V, mul(n1, k)),
          p2 = add(V, mul(n2, k));
        const den = u[prev].x * u[i].y - u[prev].y * u[i].x;
        if (Math.abs(den) < 1e-9) throw Error(`Polygon ${o.shape} doubles back on itself at ${V.id}.`);
        const t = ((p2.x - p1.x) * u[i].y - (p2.y - p1.y) * u[i].x) / den;
        const X = add(p1, mul(u[prev], t));
        ends[prev] = X;
        starts[i] = X;
        const id = hiddenPoint(dr, `${tag}p${i + 1}`, X);
        ids[prev].end = id;
        ids[i].start = id;
      }
    }
    for (let i = 0; i < count; i++) {
      const a = starts[i]!,
        b = ends[i]!;
      // A side whose two ends cross over is shorter than the distance allows.
      if (dot(sub(b, a), u[i]) <= 0.05) throw Error(`A distance of ${k} cm is too large for the ${side} of polygon ${o.shape}: side ${poly.points[i]}${poly.points[(i + 1) % count]} disappears. Use a smaller distance.`);
      dr.d.objects.push(segment(`${dr.group}-${tag}s${i + 1}`, ids[i].start!, ids[i].end!, { role: dr.role, group: dr.group, dash: !!o.dash }));
      pieces.push({ a, b });
    }
  }
  // Every piece must be exactly the distance from the outline; a narrow part of the shape can break that.
  const outline = pts as Vec[];
  const samples = [
    ...pieces.flatMap(({ a, b }) => Array.from({ length: 21 }, (_, j) => add(a, mul(sub(b, a), j / 20)))),
    ...arcs.flatMap(({ c, start, sweep }) => Array.from({ length: 9 }, (_, j) => add(c, mul(dir(start + (sweep * j) / 8), k)))),
  ];
  if (samples.some((v) => distanceToOutline(v, outline) < k - 0.01))
    throw Error(`A distance of ${k} cm is too large for polygon ${o.shape}: part of the locus comes closer than ${k} cm to another side. Use a smaller distance.`);
  if (o.dash) for (const ob of dr.d.objects) if (ob.group === dr.group && ob.type === "arc") ob.dash = true;
  return finish(dr);
}

/** Adds a point at a bearing and distance (in drawing centimetres) from another point. */
export function pointByBearing(
  e: Envelope,
  o: { id: string; from: string; bearing: number; distance: number; label?: string; role?: Role; mark?: Point["mark"] },
): Envelope {
  const n = structuredClone(e),
    d = n.document;
  const F = requirePoint(d, o.from);
  if (usedIds(d).has(o.id)) throw Error(`The ID ${o.id} is already used.`);
  const b = rad(o.bearing);
  d.points.push(newPoint(o.id, F.x + o.distance * Math.sin(b), F.y + o.distance * Math.cos(b), o.label ?? o.id, { role: o.role ?? "given", mark: o.mark ?? "cross" }));
  return validate(n);
}

/**
 * Adds the bearing of `to` from `from` as one well-formed unit (audit GEO-23): it reuses a north line already at `from`
 * (a north line object, or another bearing's own) instead of drawing a second one over it, and it joins `from` to `to`
 * with a line unless one is already there. The joining line takes the bearing's role, so an answer bearing adds
 * nothing to the pupil copy. Nothing is measured: the label stays empty until Measure is pressed.
 */
export function addBearing(e: Envelope, o: { from: string; to: string; role?: Role; label?: Label }): Envelope {
  const n = structuredClone(e),
    d = n.document;
  requirePoint(d, o.from);
  requirePoint(d, o.to);
  if (o.from === o.to) throw Error("Choose two different points for a bearing.");
  const role = o.role ?? "given";
  const pointRole = (ref: string) => pointById(d, ref)!.role;
  // A given bearing cannot reuse a north line that only the answers copy shows.
  const usable = (x: Obj) => role === "answer" || x.role === "given";
  const hasNorth = d.objects.some((x) => usable(x) && ((x.type === "north" && x.at === o.from) || (x.type === "bearing" && x.northLine && x.from === o.from)));
  const joined = d.objects.some((x) => x.type === "segment" && !x.group && ((x.from === o.from && x.to === o.to) || (x.from === o.to && x.to === o.from)));
  const lineRole: Role = role === "answer" || pointRole(o.from) === "answer" || pointRole(o.to) === "answer" ? "answer" : "given";
  if (!joined) d.objects.push(segment(freshId(d, "s"), o.from, o.to, { role: lineRole }));
  d.objects.push({ id: freshId(d, "bearing"), type: "bearing", from: o.from, to: o.to, northLine: !hasNorth, label: o.label ?? label(""), role: role === "given" && lineRole === "answer" ? "answer" : role });
  return validate(n);
}

/** Writes the measured length of a segment (in a scale's units) into its label. */
export function measureSegment(e: Envelope, sid: string, scale: { cm: number; per: number; unit: string } = { cm: 1, per: 1, unit: "cm" }): Envelope {
  const n = structuredClone(e),
    d = n.document,
    s = requireSegment(d, sid);
  const l = dist(requirePoint(d, s.from), requirePoint(d, s.to));
  const v = round((l / scale.cm) * scale.per, 2);
  s.label.text = `${Number.isInteger(v) ? v : v.toFixed(v * 10 === Math.round(v * 10) ? 1 : 2)} ${scale.unit}`.trim();
  return validate(n);
}
/** Writes the measured bearing into a bearing object's label, as a three-figure bearing. */
export function measureBearing(e: Envelope, bid: string): Envelope {
  const n = structuredClone(e),
    d = n.document;
  const b = objectById(d, bid);
  if (b?.type !== "bearing") throw Error(`Bearing ${bid} is not in the drawing.`);
  b.label.text = formatBearing(bearingOf(requirePoint(d, b.from), requirePoint(d, b.to)));
  return validate(n);
}
/** Writes the measured size of an angle into its label, to the nearest degree. */
export function measureAngle(e: Envelope, aid: string): Envelope {
  const n = structuredClone(e),
    d = n.document;
  const a = objectById(d, aid);
  if (a?.type !== "angle") throw Error(`Angle ${aid} is not in the drawing.`);
  a.label.text = `${Math.round(angleSpan(d, a).size)}°`;
  return validate(n);
}

/** Removes points and objects, and everything that depends on them. */
export function remove(e: Envelope, ids: string[]): Envelope {
  const n = structuredClone(e),
    d = n.document;
  const gone = new Set(ids);
  let changed = true;
  while (changed) {
    changed = false;
    for (const o of d.objects)
      if (!gone.has(o.id) && refsOf(o).some((r) => gone.has(r))) {
        gone.add(o.id);
        changed = true;
      }
  }
  d.points = d.points.filter((p) => !gone.has(p.id));
  d.objects = d.objects.filter((o) => !gone.has(o.id));
  return validate(n);
}
export function removeGroup(e: Envelope, g: string): Envelope {
  const d = e.document;
  const ids = [...d.points.filter((p) => p.group === g).map((p) => p.id), ...d.objects.filter((o) => o.group === g).map((o) => o.id)];
  if (!ids.length) throw Error(`There is no group ${g} in the drawing.`);
  return remove(e, ids);
}
/** Sets the role of points, objects or whole groups. */
export function setRole(e: Envelope, ids: string[], r: Role): Envelope {
  const n = structuredClone(e),
    d = n.document,
    want = new Set(ids);
  let hit = 0;
  for (const x of [...d.points, ...d.objects])
    if (want.has(x.id) || (x.group && want.has(x.group))) {
      x.role = r;
      hit++;
    }
  if (!hit) throw Error(`None of ${ids.join(", ")} is in the drawing.`);
  // Keep the pupil copy honest: hiding something hides what is drawn from it; showing something
  // shows what it is drawn from.
  for (let changed = true; changed; ) {
    changed = false;
    const roleOf = new Map<string, Role>([...d.points.map((p) => [p.id, p.role] as const), ...d.objects.map((o) => [o.id, o.role] as const)]);
    for (const o of d.objects)
      for (const ref of refsOf(o)) {
        if (r === "answer" && o.role === "given" && roleOf.get(ref) === "answer") {
          o.role = "answer";
          changed = true;
        }
        if (r === "given" && o.role === "given" && roleOf.get(ref) === "answer") {
          const t = d.points.find((p) => p.id === ref) ?? d.objects.find((x) => x.id === ref)!;
          t.role = "given";
          changed = true;
        }
      }
  }
  return validate(n);
}

/* ---------- Layout ---------- */

export const FONT = (11 * 25.4) / 72; // 11 pt in millimetres
// The same 11 pt as every other label: type is never shrunk below the tool's baseline.
const NOTE_FONT = FONT;
export const NOT_ACCURATE = "Diagram NOT accurately drawn";
const MARGIN = 1.5;
const STROKE = 0.3;
const THIN = 0.25;
export const textWidth = (t: string, italic = false, font = FONT) => [...t].reduce((s, c) => s + glyphAdvance(c, italic), 0) * font;
const typeset = (t: string) => t.trim().replace(/^-/, "−").replace(/(\s)-(\s)/g, "$1−$2");

type Box = { x1: number; y1: number; x2: number; y2: number };
export type Placed = { text: string; x: number; y: number; italic: boolean; hidden: boolean; width: number; part?: string };
type Path = { d: string; width: number; dash: boolean; fill?: boolean; /** The point or object it draws (marked on screen copies only). */ part?: string };
/** The grey of a shaded region: Edexcel's 25% black (CMYK 0 0 0 25), the same grey as bar charts. */
export const SHADE = "#bfbfbf";

const COMPASS: Record<Exclude<Point["labelAt"], "auto">, number> = { e: 0, ne: 45, n: 90, nw: 135, w: 180, sw: 225, s: 270, se: 315 };

/** Direction (degrees anticlockwise from east) of an angle's arm: towards a point, or up a north line. */
function armAngle(d: ConstructionDocument, V: Vec, arm: string) {
  return objectById(d, arm)?.type === "north" ? 90 : angleOf(V, pointById(d, arm)!);
}
function angleSpan(d: ConstructionDocument, a: Of<"angle">) {
  const V = pointById(d, a.at)!,
    a1 = armAngle(d, V, a.from),
    a2 = armAngle(d, V, a.to);
  let start = a1,
    sweep = norm360(a2 - a1);
  if (sweep > 180 !== a.reflex) {
    start = a2;
    sweep = 360 - sweep;
  }
  return { V, start, sweep, size: sweep };
}

/** Everything placed in millimetres on the page (y downwards), with teacher-facing issues and notes. */
/**
 * The layout of one copy of a saved drawing. Both copies share one size and frame position: each
 * reserves the room the other takes (answer constructions, revealed labels, labels that move when
 * lines appear), so the answers sheet lines up with the pupil sheet. Pass the SAVED envelope and
 * the view, not forView(e, "answer"), which has lost what was hidden.
 */
export function layout(e: Envelope, view: View = "pupil") {
  if (!hasHidden(e)) return draw(e);
  const shown = forView(e, "answer");
  const pb = draw(e).bounds,
    ab = draw(shown).bounds;
  const both: Box = { x1: Math.min(pb.x1, ab.x1), y1: Math.min(pb.y1, ab.y1), x2: Math.max(pb.x2, ab.x2), y2: Math.max(pb.y2, ab.y2) };
  const pupil = draw(e, both),
    answer = draw(shown, both);
  // A hidden caption still takes its place under the drawing, so both copies are the same height.
  return { ...(view === "answer" ? answer : pupil), height: Math.max(pupil.height, answer.height), width: Math.max(pupil.width, answer.width) };
}
function draw(e: Envelope, reserve?: Box) {
  const d = e.document,
    issues: string[] = [],
    notes: string[] = [];
  const Wmm = d.width * 10,
    Hmm = d.height * 10;
  // Page coordinates before the final shift: x right, y down, frame from (0,0) to (Wmm,Hmm).
  const P = (v: Vec) => ({ x: v.x * 10, y: Hmm - v.y * 10 });
  const byId = new Map(d.points.map((p) => [p.id, p]));
  const visible = (r: Role) => r === "given";
  const paths: Path[] = [];
  const texts: Placed[] = [];
  const boxes: Box[] = [{ x1: 0, y1: 0, x2: Wmm, y2: Hmm }, ...(reserve ? [reserve] : [])];
  const textBoxes: Box[] = [];
  const f = (v: number) => String(Math.round(v * 1000) / 1000);
  const extendBox = (x: number, y: number, pad = 0) => boxes.push({ x1: x - pad, y1: y - pad, x2: x + pad, y2: y + pad });
  /** Which point or object each shade, path and text draws, so a screen copy can mark them (the Model board steps them). */
  const shadeParts: (string | undefined)[] = [];
  const as = (part: string, draw: () => void) => {
    const p = paths.length, t = texts.length, sh = shadesLength();
    draw();
    for (let i = p; i < paths.length; i++) paths[i].part ??= part;
    for (let i = t; i < texts.length; i++) texts[i].part ??= part;
    for (let i = sh; i < shadesLength(); i++) shadeParts[i] ??= part;
  };
  let shadesLength = () => 0;

  const line = (a: Vec, b: Vec, w = STROKE, dash = false) => {
    paths.push({ d: `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}`, width: w, dash });
    extendBox(a.x, a.y, w);
    extendBox(b.x, b.y, w);
  };
  const arcPath = (c: Vec, rmm: number, start: number, sweep: number, w = THIN, dash = false) => {
    if (Math.abs(sweep) >= 359.99) {
      paths.push({ d: `M${f(c.x + rmm)} ${f(c.y)}A${f(rmm)} ${f(rmm)} 0 1 0 ${f(c.x - rmm)} ${f(c.y)}A${f(rmm)} ${f(rmm)} 0 1 0 ${f(c.x + rmm)} ${f(c.y)}Z`, width: w, dash });
      extendBox(c.x, c.y, rmm + w);
      return;
    }
    const at = (t: number) => ({ x: c.x + rmm * Math.cos(rad(t)), y: c.y - rmm * Math.sin(rad(t)) });
    const s = at(start),
      t = at(start + sweep);
    // Page y runs downwards, so an anticlockwise turn has SVG sweep-flag 0.
    paths.push({ d: `M${f(s.x)} ${f(s.y)}A${f(rmm)} ${f(rmm)} 0 ${Math.abs(sweep) > 180 ? 1 : 0} ${sweep > 0 ? 0 : 1} ${f(t.x)} ${f(t.y)}`, width: w, dash });
    for (let k = 0; k <= 16; k++) {
      const q = at(start + (sweep * k) / 16);
      extendBox(q.x, q.y, w);
    }
  };
  /** Places a label centred at (x, y) on the page. */
  const placeText = (text: string, x: number, y: number, italic: boolean, hidden: boolean) => {
    const t = typeset(text);
    if (!t || hidden) return;
    const w = textWidth(t, italic);
    texts.push({ text: t, x, y, italic, hidden, width: w });
    const b = { x1: x - w / 2, y1: y - FONT * 0.42, x2: x + w / 2, y2: y + FONT * 0.42 };
    boxes.push(b);
    textBoxes.push(b);
  };
  /** Moves a label of width w out along a direction until its box clears a point by `gap`. */
  const offsetFor = (w: number, ang: number, gap: number) => {
    const u = dir(ang);
    const reach = (w / 2) * Math.abs(u.x) + FONT * 0.42 * Math.abs(u.y) + gap;
    return { dx: u.x * reach, dy: -u.y * reach };
  };

  // 1. Regions (drawn first, under everything).
  const objects = d.objects.filter((o) => visible(o.role));
  const shades: string[] = [];
  shadesLength = () => shades.length;
  for (const o of objects) {
    if (o.type !== "region") continue;
    as(o.id, () => { if (o.pattern === "solid") shade(d, o, Wmm, Hmm, shades); else hatch(d, o, Wmm, Hmm, paths); });
  }
  // Filled shapes, in the same grey and also under everything.
  for (const o of objects)
    if (o.type === "polygon" && o.fill)
      as(o.id, () => shades.push(o.points.map((k, i) => { const q = P(byId.get(k)!); return `${i ? "L" : "M"}${f(q.x)} ${f(q.y)}`; }).join("") + "Z"));

  // 2. Lines, arcs and shapes.
  const incident = new Map<string, number[]>();
  const touch = (pid: string, toward: Vec) => {
    const p = byId.get(pid)!;
    if (dist(p, toward) < 1e-6) return;
    incident.set(pid, [...(incident.get(pid) ?? []), angleOf(p, toward)]);
  };
  const centroid = d.points.length
    ? { x: d.points.reduce((s, p) => s + p.x, 0) / d.points.length, y: d.points.reduce((s, p) => s + p.y, 0) / d.points.length }
    : { x: d.width / 2, y: d.height / 2 };
  for (const o of objects) as(o.id, () => {
    switch (o.type) {
      case "segment": {
        const a = byId.get(o.from)!,
          b = byId.get(o.to)!,
          u = unit(sub(b, a));
        const s = sub(a, mul(u, o.extend[0])),
          t = add(b, mul(u, o.extend[1]));
        if (o.arrow) {
          // The line runs a little way into each arrowhead, not to its tip (as on a north line).
          const ps = P(s), pt = P(t), v = unit(sub(pt, ps)), into = 1.8 * 1.6 - 0.6;
          const head = o.arrow === "both" || o.arrow === "start", tail = o.arrow === "both" || o.arrow === "end";
          line(head ? add(ps, mul(v, into)) : ps, tail ? sub(pt, mul(v, into)) : pt, STROKE, o.dash);
          if (head) arrowhead(ps, mul(v, -1), 1.8);
          if (tail) arrowhead(pt, v, 1.8);
        } else line(P(s), P(t), STROKE, o.dash);
        touch(o.from, b);
        touch(o.to, a);
        if (o.extend[0] > 0) touch(o.from, s);
        if (o.extend[1] > 0) touch(o.to, t);
        if (o.label.text.trim() && o.label.show === "show") {
          const m = mul(add(a, b), 0.5);
          let nrm = { x: -u.y, y: u.x };
          if (dot(nrm, sub(m, centroid)) < 0 || (Math.abs(dot(nrm, sub(m, centroid))) < 1e-6 && nrm.y < 0)) nrm = mul(nrm, -1);
          const w = textWidth(typeset(o.label.text));
          const off = offsetFor(w, deg(Math.atan2(nrm.y, nrm.x)), 1.2);
          const pm = P(m);
          placeText(o.label.text, pm.x + off.dx, pm.y + off.dy + FONT * 0.34, false, false);
        }
        break;
      }
      case "arc": {
        const c = byId.get(o.center)!;
        arcPath(P(c), o.radius * 10, o.start, o.sweep, THIN, o.dash);
        break;
      }
      case "polygon": {
        const pts = o.points.map((x) => byId.get(x)!);
        pts.forEach((p, i) => {
          const q = pts[(i + 1) % pts.length];
          line(P(p), P(q), STROKE, o.dash);
          touch(p.id, q);
          touch(q.id, p);
        });
        break;
      }
      case "angle": {
        const { V, start, sweep } = angleSpan(d, o);
        const c = P(V);
        if (o.style === "right") {
          const s = 3,
            u1 = dir(start),
            u2 = dir(start + sweep);
          const p1 = { x: c.x + u1.x * s, y: c.y - u1.y * s },
            p2 = { x: c.x + (u1.x + u2.x) * s, y: c.y - (u1.y + u2.y) * s },
            p3 = { x: c.x + u2.x * s, y: c.y - u2.y * s };
          paths.push({ d: `M${f(p1.x)} ${f(p1.y)}L${f(p2.x)} ${f(p2.y)}L${f(p3.x)} ${f(p3.y)}`, width: THIN, dash: false });
        } else {
          const r = Math.min(14, Math.max(5, 3 / Math.sin(rad(Math.min(sweep, 120) / 2))));
          arcPath(c, r, start, sweep, THIN);
          if (o.label.text.trim() && o.label.show === "show") {
            const mid = start + sweep / 2,
              w = textWidth(typeset(o.label.text));
            // A letter for an unknown angle (x, y, or x°) prints in italic, as all maths letters do.
            const letter = /^[A-Za-z]°?$/.test(o.label.text.trim());
            const off = offsetFor(letter ? textWidth(typeset(o.label.text), true) : w, mid, r + 0.8);
            placeText(o.label.text, c.x + off.dx, c.y + off.dy + FONT * 0.34, letter, false);
          }
        }
        break;
      }
      case "north":
        north(P(byId.get(o.at)!), o.length * 10, o.letterAt);
        touch(o.at, add(byId.get(o.at)!, { x: 0, y: 1 }));
        break;
      case "bearing": {
        const a = byId.get(o.from)!,
          b = byId.get(o.to)!;
        const bearing = bearingOf(a, b);
        const r = Math.min(12, Math.max(6, 4 / Math.sin(rad(Math.min(Math.max(bearing, 30), 120) / 2))));
        if (o.northLine) {
          north(P(a), Math.max(15, r * 2));
          touch(o.from, add(a, { x: 0, y: 1 }));
        }
        const c = P(a);
        // The arc stops short so a small arrowhead's flat base sits on its end and the tip touches the
        // line to the other point, showing the clockwise turn.
        const head = 2.4,
          endAng = 90 - bearing,
          stop = Math.min(bearing / 2, deg(head / r));
        // A bearing of 000° has no turn to show: the line to the other point runs along north.
        if (bearing > 1e-6) {
          arcPath(c, r, 90, -(bearing - stop), THIN);
          const at = (t: number) => ({ x: c.x + r * Math.cos(rad(t)), y: c.y - r * Math.sin(rad(t)) });
          const tip = at(endAng),
            base = at(endAng + stop);
          arrowhead(tip, unit(sub(tip, base)), dist(tip, base) / 1.6);
        }
        if (o.label.text.trim() && o.label.show === "show") {
          const mid = 90 - bearing / 2,
            w = textWidth(typeset(o.label.text));
          const off = offsetFor(w, mid, r + 0.9);
          placeText(o.label.text, c.x + off.dx, c.y + off.dy + FONT * 0.34, false, false);
        }
        break;
      }
      case "text": {
        const p = P(o);
        if (o.label.show === "show") placeText(o.label.text, p.x, p.y + FONT * 0.34, o.italic, false);
        break;
      }
      case "region":
        break;
    }
  });
  function arrowhead(tip: Vec, u: Vec, size: number) {
    const back = sub(tip, mul(u, size * 1.6)),
      side = { x: -u.y * size * 0.55, y: u.x * size * 0.55 };
    const p1 = add(back, side),
      p2 = sub(back, side);
    paths.push({ d: `M${f(tip.x)} ${f(tip.y)}L${f(p1.x)} ${f(p1.y)}L${f(p2.x)} ${f(p2.y)}Z`, width: 0.1, dash: false, fill: true });
  }
  function north(c: Vec, lmm: number, letterAt?: "left" | "right") {
    const top = { x: c.x, y: c.y - lmm };
    // The line runs a little way into the arrowhead, not to its tip.
    line(c, { x: top.x, y: top.y + 1.8 * 1.6 - 0.6 }, STROKE);
    arrowhead(top, { x: 0, y: -1 }, 1.8);
    if (!letterAt) placeText("N", top.x, top.y - 2.2, false, false);
    // Beside the tip: clear of the arrowhead's half-width, level with its middle.
    else placeText("N", top.x + (letterAt === "right" ? 1 : -1) * (1.9 + textWidth("N") / 2), top.y + 1.6 + FONT * 0.34, false, false);
  }

  // 3. Points and their labels.
  const marks: { x: number; y: number; mark: Point["mark"]; part: string }[] = [];
  for (const p of d.points) {
    if (!visible(p.role)) continue;
    const c = P(p);
    if (p.mark !== "none") {
      marks.push({ ...c, mark: p.mark, part: p.id });
      extendBox(c.x, c.y, 1.2);
    }
    if (!p.label.text.trim() || p.label.show !== "show") continue;
    let ang: number;
    if (p.labelAt !== "auto") ang = COMPASS[p.labelAt];
    else {
      const used = incident.get(p.id) ?? [];
      const choices = [135, 45, 90, 225, 315, 180, 0, 270];
      ang = choices.reduce(
        (best, a) => {
          const gap = Math.min(180, ...used.map((u) => Math.abs(((a - u + 540) % 360) - 180)));
          return gap > best.gap + 1e-6 ? { a, gap } : best;
        },
        { a: choices[0], gap: -1 },
      ).a;
    }
    const italic = !p.upright;
    const w = textWidth(typeset(p.label.text), italic);
    const off = offsetFor(w, ang, p.mark === "cross" ? 2.1 : p.mark === "dot" ? 1.6 : 1.2);
    placeText(p.label.text, c.x + off.dx, c.y + off.dy + FONT * 0.34, italic, false);
    texts[texts.length - 1].italic = italic;
    texts[texts.length - 1].part = p.id;
  }

  // 4. Issues and notes.
  for (const p of d.points) {
    if (p.x < -1e-6 || p.y < -1e-6 || p.x > d.width + 1e-6 || p.y > d.height + 1e-6)
      issues.push(
        p.group
          ? `The ${p.group} construction reaches (${round(p.x, 2)}, ${round(p.y, 2)}), outside the ${d.width} × ${d.height} cm drawing. Enlarge the drawing, move its points or use a smaller radius.`
          : `Point ${p.id} (${round(p.x, 2)}, ${round(p.y, 2)}) is outside the ${d.width} × ${d.height} cm drawing. Move it or enlarge the drawing.`,
      );
  }
  for (const o of d.objects)
    if ("label" in o && o.label.show === "show" && !o.label.text.trim() && o.type === "text") notes.push(`Text ${o.id} is empty.`);
  const overlapping = textBoxes.some((a, i) => textBoxes.slice(i + 1).some((b) => a.x1 < b.x2 - 0.2 && b.x1 < a.x2 - 0.2 && a.y1 < b.y2 - 0.2 && b.y1 < a.y2 - 0.2));
  if (overlapping) notes.push("Two labels overlap. Move a point, set a label position (labelAt) or shorten a label.");
  notes.push(...measureNotes(e));

  // 5. Caption below the drawing, in a box as on exam papers.
  let captionBox: Box | null = null;
  const cap = d.caption;
  // What the pupil copy must reserve for the answers copy: everything but the caption, which is placed after.
  const body: Box = { x1: Math.min(...boxes.map((b) => b.x1)), y1: Math.min(...boxes.map((b) => b.y1)), x2: Math.max(...boxes.map((b) => b.x2)), y2: Math.max(...boxes.map((b) => b.y2)) };
  const under = Math.max(...boxes.map((b) => b.y2));
  if (cap.text.trim() && cap.show === "show") {
    const w = textWidth(typeset(cap.text)) + 8;
    captionBox = { x1: 0, y1: under + 3, x2: w, y2: under + 3 + FONT + 4 };
    boxes.push(captionBox);
  }
  // "Diagram NOT accurately drawn" sits under the drawing on the right, as on Edexcel papers.
  let noteText: Placed | null = null;
  if (d.notAccurate) {
    const w = textWidth(NOT_ACCURATE, false, NOTE_FONT);
    const right = Math.max(Wmm, w);
    let y1 = under + 3;
    // Decided from the saved caption, shown or hidden, so the note sits in the same place on both copies.
    const capWidth = cap.text.trim() && cap.show !== "omit" ? textWidth(typeset(cap.text)) + 8 : 0;
    if (capWidth && capWidth + 4 > right - w) y1 = under + 3 + FONT + 4 + 2;
    const y2 = y1 + NOTE_FONT + 2;
    boxes.push({ x1: right - w, y1, x2: right, y2 });
    noteText = { text: NOT_ACCURATE, x: right - w / 2, y: y1 + NOTE_FONT * 0.95, italic: false, hidden: false, width: w };
  }

  const left = Math.min(...boxes.map((b) => b.x1)),
    top = Math.min(...boxes.map((b) => b.y1)),
    right = Math.max(...boxes.map((b) => b.x2)),
    bottom = Math.max(...boxes.map((b) => b.y2));
  const dx = MARGIN - left,
    dy = MARGIN - top;
  const width = Math.ceil((right - left + 2 * MARGIN) * 10) / 10,
    height = Math.ceil((bottom - top + 2 * MARGIN) * 10) / 10;
  if (width > 280) issues.push("The drawing is wider than 28 cm. Make it narrower.");
  if (height > 320) issues.push("The drawing is taller than 32 cm. Make it shorter.");
  return {
    width,
    height,
    dx,
    dy,
    frame: { x: dx, y: dy, width: Wmm, height: Hmm },
    /** Grey region fills (in the same frame as paths): drawn first, under the grid, lines, crosses and labels. */
    shades,
    shadeParts,
    paths,
    texts: texts.map((t) => ({ ...t, x: t.x + dx, y: t.y + dy })),
    marks: marks.map((m) => ({ ...m, x: m.x + dx, y: m.y + dy })),
    note: noteText && { ...noteText, x: noteText.x + dx, y: noteText.y + dy },
    caption: captionBox && { text: typeset(cap.text), x: captionBox.x1 + dx, y: captionBox.y1 + dy, width: captionBox.x2 - captionBox.x1, height: captionBox.y2 - captionBox.y1 },
    issues,
    notes,
    bounds: body,
  };
}
export type Layout = ReturnType<typeof layout>;
export const exportIssue = (e: Envelope, view: View = "pupil") => layout(e, view).issues.join(" ") || null;
export function warnings(e: Envelope, view: View = "pupil") {
  const g = layout(e, view);
  return [...g.issues, ...g.notes];
}

/* ---------- Line lengths for measuring (rule N43) ---------- */

/**
 * For an accurate drawing, each given angle or bearing pupils measure with a protractor, with its two
 * arm lengths in mm: how far the printed lines run from the vertex towards each arm, and at least to
 * the arm's point (pupils join the points of a bearing themselves). A bearing's north line is its
 * own, or the longest north object at its first point.
 */
export function measureArms(d: ConstructionDocument): { id: string; what: string; arms: [number, number]; ownNorth?: boolean; north?: boolean }[] {
  if (d.notAccurate) return [];
  const mm = (p: Vec): Vec => ({ x: p.x * 10, y: p.y * 10 });
  const lines: [Vec, Vec][] = [];
  for (const o of d.objects)
    if (o.role === "given" && o.type === "segment") {
      const a = mm(requirePoint(d, o.from)),
        b = mm(requirePoint(d, o.to)),
        u = unit(sub(b, a));
      lines.push([sub(a, mul(u, o.extend[0] * 10)), add(b, mul(u, o.extend[1] * 10))]);
    } else if (o.role === "given" && o.type === "polygon")
      o.points.forEach((p, k) => lines.push([mm(requirePoint(d, p)), mm(requirePoint(d, o.points[(k + 1) % o.points.length]))]));
  // How far the given segments run from v through the point p, and at least to p.
  const reachTo = (v: Vec, p: Vec) => {
    const u = unit(sub(p, v));
    let best = dist(v, p);
    for (const [a, b] of lines) {
      const ab = sub(b, a),
        l = Math.hypot(ab.x, ab.y);
      if (l < 1e-6) continue;
      const t = ((v.x - a.x) * ab.x + (v.y - a.y) * ab.y) / (l * l);
      if (t < -1e-6 || t > 1 + 1e-6 || dist(add(a, mul(ab, t)), v) > 0.05) continue;
      for (const end of [a, b]) {
        const w = sub(end, v),
          d2 = Math.hypot(w.x, w.y);
        if (d2 > 0.05 && Math.abs((w.x * u.x + w.y * u.y) / d2 - 1) < 4e-5) best = Math.max(best, d2);
      }
    }
    return best;
  };
  // The bearing's own north line as layout() draws it: 15 to 24 mm, longer for small bearings.
  const ownNorth = (o: { from: string; to: string }) => {
    const bearing = bearingOf(requirePoint(d, o.from), requirePoint(d, o.to));
    return Math.max(15, 2 * Math.min(12, Math.max(6, 4 / Math.sin(rad(Math.min(Math.max(bearing, 30), 120) / 2)))));
  };
  // The longest printed north line at a point: north objects and bearings' own north lines.
  const northAt = (at: string) =>
    Math.max(
      0,
      ...d.objects.flatMap((o) =>
        o.role !== "given" ? [] : o.type === "north" && o.at === at ? [o.length * 10] : o.type === "bearing" && o.northLine && o.from === at ? [ownNorth(o)] : [],
      ),
    );
  // Only a point name pupils see is quoted: a name left as a pupil space is never shown in a note.
  const named = (ref: string) => {
    const l = pointById(d, ref)?.label;
    return (l?.show === "show" && l.text.trim()) || "a point";
  };
  const out: { id: string; what: string; arms: [number, number]; ownNorth?: boolean; north?: boolean }[] = [];
  // A size printed beside the angle ("64°", "070°") is given, not measured.
  const sized = (l: { text: string; show: string }) => l.show === "show" && /\d/.test(l.text);
  for (const o of d.objects) {
    if (o.role !== "given") continue;
    if (o.type === "angle" && o.style !== "right" && !sized(o.label)) {
      const v = mm(requirePoint(d, o.at));
      const arm = (ref: string) => (objectById(d, ref)?.type === "north" ? northAt(o.at) : reachTo(v, mm(requirePoint(d, ref))));
      out.push({ id: o.id, what: `The angle at ${named(o.at)}`, arms: [arm(o.from), arm(o.to)] });
    }
    if (o.type === "bearing" && !sized(o.label)) {
      const a = requirePoint(d, o.from),
        b = requirePoint(d, o.to);
      const north = northAt(o.from);
      // ownNorth: the north arm is the bearing's own north line, drawn 15 to 24 mm long with no length setting.
      const own = o.northLine && ownNorth(o) >= north;
      out.push({ id: o.id, what: `The bearing of ${named(o.to)} from ${named(o.from)}`, arms: [north, reachTo(mm(a), mm(b))], ownNorth: own || undefined, north: true });
    }
  }
  return out.map((t) => ({ ...t, arms: t.arms.map((v) => Math.round(v * 10) / 10) as [number, number] }));
}

/**
 * Teacher words for lines too short to measure (audit GEO-24): what to do first, the levels after, and no rule codes or
 * fractions of a millimetre.
 */
function shortLinesNote(what: string, arms: readonly [number, number], north = false): string | null {
  const best = easiestLevel(arms, north);
  if (best === "supported") return null;
  const lengthen = north ? "Lengthen the north line or the line to the point" : "Lengthen its lines";
  if (!best) return `${what}: the lines are too short to measure with a protractor. ${lengthen}: Exam level needs ${armRule("exam", north)}, Supported level ${armRule("supported", north)}.`;
  if (best === "exam")
    return `${what}: the lines are long enough for Exam level (Years 10 and 11), but short for Standard and Supported level. ${lengthen} to ${armRule("standard", north)} for Years 8 and 9, or ${armRule("supported", north)} for Year 7.`;
  return `${what}: the lines are long enough for Exam and Standard level, but short for Supported level (Year 7). ${lengthen} to ${armRule("supported", north)} for Year 7.`;
}
/** Notes for given angles and bearings on an accurate drawing whose lines are too short to measure. */
export const measureNotes = (e: Envelope): string[] =>
  measureArms(e.document).flatMap(({ id, what, arms, ownNorth, north }) => {
    const note = shortLinesNote(what, arms, north),
      o = objectById(e.document, id);
    // A bearing's own north line is drawn 15 to 24 mm long; a north line object sets its own length.
    const shortNorth = ownNorth && o?.type === "bearing" && arms[0] < NORTH_LINE_MIN_MM.supported && arms[0] <= arms[1];
    const at = o?.type === "bearing" ? pointById(e.document, o.from)?.label.text.trim() || o.from : "";
    return !note ? [] : shortNorth ? `${note} The bearing's own north line is short: add a north line at ${at} (5.5 cm for Supported, 4 cm for Standard, 3 cm for Exam level).` : note;
  });

/**
 * Where a printed length or angle disagrees with the true-size drawing (audit GEO-27): Edexcel prints "Diagram NOT
 * accurately drawn" under such a diagram. Only labels pupils see are checked (a pupil space is never measured here, so
 * no answer is shown), and only plain "7 cm", "7.5cm" or "64°" text. The editor offers the note; nothing changes until
 * the teacher presses it.
 */
export function drawnMismatches(e: Envelope): string[] {
  const d = e.document;
  if (d.notAccurate) return [];
  const out: string[] = [];
  // Only a point name pupils see is quoted (a name left as a pupil space is never shown).
  const name = (ref: string) => {
    const l = pointById(d, ref)?.label;
    return l?.show === "show" ? l.text.trim() : "";
  };
  for (const o of d.objects) {
    if (o.role !== "given" || !("label" in o) || o.label.show !== "show") continue;
    const t = o.label.text.trim();
    if (o.type === "segment" && !o.group) {
      const m = /^(\d+(?:\.\d+)?)\s*cm$/i.exec(t);
      if (!m) continue;
      const drawn = dist(requirePoint(d, o.from), requirePoint(d, o.to));
      if (Math.abs(drawn - Number(m[1])) > 0.05) out.push(`${name(o.from) && name(o.to) ? `${name(o.from)}${name(o.to)}` : "A line"} is labelled ${t} but drawn ${round(drawn, 1)} cm long.`);
    }
    if (o.type === "angle" && o.style === "arc") {
      const m = /^(\d+(?:\.\d+)?)\s*°$/.exec(t);
      if (!m) continue;
      const drawn = angleSpan(d, o).size;
      if (Math.abs(drawn - Number(m[1])) > 0.5) out.push(`The angle at ${name(o.at) || "its vertex"} is labelled ${t} but drawn ${Math.round(drawn)}°.`);
    }
  }
  return out;
}

/** Tests whether a point (in cm, y up) meets every rule of a region. */
function regionTest(d: ConstructionDocument, o: Of<"region">) {
  const byId = new Map(d.points.map((p) => [p.id, p]));
  const segs = new Map(d.objects.filter((x): x is Of<"segment"> => x.type === "segment").map((s) => [s.id, s]));
  const polys = new Map(d.objects.filter((x): x is Of<"polygon"> => x.type === "polygon").map((s) => [s.id, s.points.map((q) => byId.get(q)!)]));
  const distTo = (ref: string, v: Vec) => {
    const p = byId.get(ref);
    if (p) return dist(v, p);
    const poly = polys.get(ref);
    if (poly) return distanceToOutline(v, poly);
    const s = segs.get(ref)!;
    return distanceToSegment(v, byId.get(s.from)!, byId.get(s.to)!);
  };
  const one = (r: SimpleRule, v: Vec) => {
    if (r.kind === "distance") {
      const k = distTo(r.from, v);
      return r.side === "within" ? k <= r.distance : k >= r.distance;
    }
    if (r.kind === "closer") return distTo(r.to, v) < distTo(r.than, v);
    const inside = insidePolygon(v, polys.get(r.shape)!);
    return r.side === "within" ? inside : !inside;
  };
  return (v: Vec) => o.rules.every((r) => (r.kind === "either" ? r.rules.some((x) => one(x, v)) : one(r, v)));
}

/**
 * Solid grey shading for a region, as one filled path. Each row 1 mm apart finds where the region starts and stops
 * along it (to 0.001 mm), and neighbouring rows join into thin trapezoids that all wind the same way, so the one path
 * fills without seams and its edges follow circles and slanted lines closely.
 */
function shade(d: ConstructionDocument, o: Of<"region">, Wmm: number, Hmm: number, shades: string[]) {
  const holds = regionTest(d, o);
  const ROW = 1,
    STEP = 1;
  const at = (x: number, y: number) => ({ x: x / 10, y: (Hmm - y) / 10 });
  const runsAt = (y: number): [number, number][] => {
    const runs: [number, number][] = [];
    const edge = (a: number, b: number, inside: boolean) => {
      for (let k = 0; k < 10; k++) {
        const m = (a + b) / 2;
        if (holds(at(m, y)) === inside) a = m;
        else b = m;
      }
      return (a + b) / 2;
    };
    const n = Math.ceil(Wmm / STEP);
    let prev = holds(at(0, y)),
      start = prev ? 0 : NaN;
    for (let k = 1; k <= n; k++) {
      const x = Math.min(Wmm, k * STEP),
        now = holds(at(x, y));
      if (now !== prev) {
        const xb = edge(x - STEP, x, prev);
        if (now) start = xb;
        else runs.push([start, xb]);
        prev = now;
      }
    }
    if (prev) runs.push([start, Wmm]);
    return runs;
  };
  const f = (v: number) => String(Math.round(v * 1000) / 1000);
  const parts: string[] = [];
  const overlaps = (r: [number, number], s: [number, number]) => s[0] <= r[1] && r[0] <= s[1];
  // Where the runs of two rows do not pair off one to one, halve the gap until it is under 0.01 mm, so flat and
  // curved tops and bottoms (and a hole's) are shaded right up to the line and no further.
  const join = (y0: number, above: [number, number][], y1: number, below: [number, number][]) => {
    // A run meeting no run, or more than one, in the other row: the region starts, stops, splits or joins here.
    const odd = (xs: [number, number][], ys: [number, number][]) => xs.some((r) => ys.filter((s) => overlaps(r, s)).length !== 1);
    const lone = odd(above, below) || odd(below, above);
    if (lone && y1 - y0 > 0.01) {
      const ym = (y0 + y1) / 2,
        mid = runsAt(ym);
      join(y0, above, ym, mid);
      join(ym, mid, y1, below);
      return;
    }
    for (const [a0, b0] of above)
      for (const [a1, b1] of below)
        if (overlaps([a0, b0], [a1, b1])) parts.push(`M${f(a0)} ${f(y0)}L${f(b0)} ${f(y0)}L${f(b1)} ${f(y1)}L${f(a1)} ${f(y1)}Z`);
  };
  const rows = Math.ceil(Hmm / ROW);
  let y0 = 0,
    above = runsAt(0);
  for (let k = 1; k <= rows; k++) {
    const y1 = Math.min(Hmm, k * ROW),
      below = runsAt(y1);
    join(y0, above, y1, below);
    above = below;
    y0 = y1;
  }
  if (parts.length) shades.push(parts.join(""));
}

/** Hatching for a region: diagonal lines at 2.5 mm spacing, kept only where every rule holds. */
function hatch(d: ConstructionDocument, o: Of<"region">, Wmm: number, Hmm: number, paths: Path[]) {
  const holds = regionTest(d, o);
  const SPACING = 2.5,
    STEP = 0.25;
  const parts: string[] = [];
  const f = (v: number) => String(Math.round(v * 100) / 100);
  const directions = o.pattern === "cross" ? [1, -1] : [1];
  for (const s of directions) {
    // Lines x - s*y = c (in page millimetres, y down) crossing the frame.
    const cs = s === 1 ? [-Hmm, Wmm] : [0, Wmm + Hmm];
    for (let c = Math.ceil(cs[0] / SPACING) * SPACING; c <= cs[1]; c += SPACING) {
      // Parametrise by page y; x = c + s*y. Clip to the frame.
      let y0 = 0,
        y1 = Hmm;
      const ylo = s === 1 ? -c : c - Wmm,
        yhi = s === 1 ? Wmm - c : c;
      y0 = Math.max(y0, Math.min(ylo, yhi));
      y1 = Math.min(y1, Math.max(ylo, yhi));
      if (y1 - y0 < 0.1) continue;
      const at = (y: number) => {
        const x = c + s * y;
        return { x: x / 10, y: (Hmm - y) / 10 };
      };
      const n = Math.ceil((y1 - y0) / STEP);
      let prev = holds(at(y0)),
        runStart = prev ? y0 : NaN;
      const edge = (a: number, b: number, inside: boolean) => {
        for (let k = 0; k < 14; k++) {
          const m = (a + b) / 2;
          if (holds(at(m)) === inside) a = m;
          else b = m;
        }
        return (a + b) / 2;
      };
      for (let k = 1; k <= n; k++) {
        const y = Math.min(y1, y0 + k * STEP),
          now = holds(at(y));
        if (now !== prev) {
          const yb = edge(y - STEP, y, prev);
          if (now) runStart = yb;
          else if (yb - runStart > 0.2) parts.push(`M${f(c + s * runStart)} ${f(runStart)}L${f(c + s * yb)} ${f(yb)}`);
          prev = now;
        }
      }
      if (prev && y1 - runStart > 0.2) parts.push(`M${f(c + s * runStart)} ${f(runStart)}L${f(c + s * y1)} ${f(y1)}`);
    }
  }
  if (parts.length) paths.push({ d: parts.join(""), width: 0.2, dash: false });
}

/* ---------- SVG ---------- */

const n = (v: number) => String(Math.round(v * 1000) / 1000);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** One copy of a saved drawing as SVG (pass the saved envelope and the view; see layout). */
/**
 * `marks` (on-screen copies only, never exports): each point's and object's marks carry data-part="its id", and an empty
 * <g data-cframe="x y height"> says where the drawing's centimetres are (x right and y up from the frame's bottom left),
 * so the Model board can step a construction part by part and lay the maths tools on it.
 */
export function renderSvg(e: Envelope, view: View = "pupil", opts: { marks?: boolean } = {}): string {
  const d = forView(e, view).document,
    g = layout(e, view),
    out: string[] = [];
  out.push(`<rect width="${n(g.width)}" height="${n(g.height)}" fill="white"/>`);
  const F = g.frame;
  const part = (id?: string) => (opts.marks && id ? ` data-part="${esc(id)}"` : "");
  // Shaded regions sit under the grid, as on Edexcel's grids, and under every line, cross and label.
  if (g.shades.length) out.push(`<g transform="translate(${n(g.dx)} ${n(g.dy)})">${g.shades.map((s, i) => `<path${part(g.shadeParts[i])} d="${s}" fill="${SHADE}" stroke="none"/>`).join("")}</g>`);
  if (d.grid === "cm") {
    const lines: string[] = [];
    for (let x = 0; x <= F.width + 1e-6; x += 10) lines.push(`M${n(F.x + x)} ${n(F.y)}V${n(F.y + F.height)}`);
    for (let y = 0; y <= F.height + 1e-6; y += 10) lines.push(`M${n(F.x)} ${n(F.y + F.height - y)}H${n(F.x + F.width)}`);
    out.push(`<path d="${lines.join("")}" fill="none" stroke="#9a9a9a" stroke-width="0.2"/>`);
  }
  if (d.border) out.push(`<rect x="${n(F.x)}" y="${n(F.y)}" width="${n(F.width)}" height="${n(F.height)}" fill="none" stroke="black" stroke-width="${STROKE}"/>`);
  out.push(`<g transform="translate(${n(g.dx)} ${n(g.dy)})">`);
  for (const p of g.paths)
    out.push(
      p.fill
        ? `<path${part(p.part)} d="${p.d}" fill="black" stroke="black" stroke-width="${n(p.width)}" stroke-linejoin="round"/>`
        : `<path${part(p.part)} d="${p.d}" fill="none" stroke="black" stroke-width="${n(p.width)}" stroke-linecap="round" stroke-linejoin="round"${p.dash ? ' stroke-dasharray="1.6 1.2"' : ""}/>`,
    );
  out.push(`</g>`);
  for (const m of g.marks) {
    if (m.mark === "dot") out.push(`<circle${part(m.part)} cx="${n(m.x)}" cy="${n(m.y)}" r="0.6" fill="black"/>`);
    else {
      const s = 1.1;
      const d = `M${n(m.x - s)} ${n(m.y - s)}L${n(m.x + s)} ${n(m.y + s)}M${n(m.x - s)} ${n(m.y + s)}L${n(m.x + s)} ${n(m.y - s)}`;
      // A thin white edge keeps the cross readable on hatching or a grid. On grey shading Edexcel prints the cross
      // plain (Jun 2025 2H Q4), so a drawing with a shaded region leaves the edge off.
      out.push(`${g.shades.length ? "" : `<path${part(m.part)} d="${d}" stroke="white" stroke-width="0.9" stroke-linecap="round"/>`}<path${part(m.part)} d="${d}" stroke="black" stroke-width="${THIN}" stroke-linecap="round"/>`);
    }
  }
  for (const t of g.texts)
    out.push(
      `<text${part(t.part)} x="${n(t.x)}" y="${n(t.y)}" text-anchor="middle" font-family="STIX Two Text,STIX Two Math,serif" font-size="${n(FONT)}"${t.italic ? ' font-style="italic"' : ""} fill="black">${esc(t.text)}</text>`,
    );
  if (g.caption) {
    const c = g.caption;
    out.push(`<rect x="${n(c.x)}" y="${n(c.y)}" width="${n(c.width)}" height="${n(c.height)}" fill="none" stroke="black" stroke-width="${THIN}"/>`);
    out.push(`<text x="${n(c.x + 4)}" y="${n(c.y + c.height / 2 + FONT * 0.34)}" font-family="STIX Two Text,STIX Two Math,serif" font-size="${n(FONT)}" fill="black">${esc(c.text)}</text>`);
  }
  if (g.note)
    out.push(`<text x="${n(g.note.x)}" y="${n(g.note.y)}" text-anchor="middle" font-family="STIX Two Text,STIX Two Math,serif" font-size="${n(NOTE_FONT)}" fill="black">${esc(g.note.text)}</text>`);
  if (opts.marks) out.push(`<g data-cframe="${n(F.x)} ${n(F.y)} ${n(F.height)}"></g>`);
  const shown = d.points.filter((p) => p.role === "given" && p.label.text.trim() && p.label.show === "show").map((p) => p.label.text.trim());
  const description = `Construction drawing ${d.width} by ${d.height} cm${shown.length ? ` with points ${shown.join(", ")}` : ""}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(g.width)}mm" height="${n(g.height)}mm" viewBox="0 0 ${n(g.width)} ${n(g.height)}" role="img" aria-label="${esc(description)}">${out.join("")}</svg>`;
}

/* ---------- Hashes and editor links ---------- */

export const hash = envelope.contentHash;
export const MAX_LINK_LENGTH = 16_000;
export const LINK_PREFIX = "#construction=";
export const linkHash = (e: Envelope): string => LINK_PREFIX + envelope.encodeLink(e);
/** The website editor link, or null when the drawing is too large for a link. */
export function editorLink(e: Envelope, base: string): string | null {
  const url = new URL(base);
  url.pathname = url.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/construction";
  url.search = "";
  url.hash = linkHash(e);
  return url.href.length <= MAX_LINK_LENGTH ? url.href : null;
}
export function decodeLinkHash(hashText: string): Envelope {
  if (!/^#construction=[A-Za-z0-9_-]+$/.test(hashText) || hashText.length > MAX_LINK_LENGTH)
    throw Error("This is not a supported construction link. Open an editable file instead.");
  try {
    return envelope.decodeLink(hashText.slice(LINK_PREFIX.length), MAX_LINK_LENGTH);
  } catch {
    throw Error("This construction link could not be read. Open an editable file instead.");
  }
}
