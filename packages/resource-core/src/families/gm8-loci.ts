/**
 * Question families for perpendiculars and loci (GM8.03, GM8.04, GM8.06, GM8.07). Every drawing is the construction
 * tool's, at true size; constructions and shading marked answer print only on the answers copy.
 *
 * gm8.03-perpendicular     1 from a point to a level line, 2 at a point on a line, 3 from a point to a slanted line;
 *                          P above or below; help "aided" prints the first arc and X, Y.
 * gm8.04-locus-distance    1 exactly from a point, 2 less or more than from a point (shade), 3 exactly from a level
 *                          segment, 4 less or more than from a slanted segment, 5 a real distance with a scale (GM8.06).
 * gm8.07-loci-regions      Inside a rectangle: 1 two conditions, 2 three conditions (shade the region).
 */
import type { QuestionFamily } from "../engine/family";
import { answerLine, card, diagram, num, text } from "./gm8-helpers";
import { create as createConstruction } from "../../../construction-core/src/interchange";
import { layout as constructionLayout } from "../../../construction-core/src/index";

const rad = (d: number) => (d * Math.PI) / 180;
const r2 = (x: number) => Math.round(x * 100) / 100;
type P = { x: number; y: number };

/** Moves points so the lowest x and y are `pad` cm in, and gives the drawing size that holds `extra` too. */
function place(points: Record<string, P>, extra: P[], pad: number) {
  const all = [...Object.values(points), ...extra];
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const dx = pad - Math.min(...xs), dy = pad - Math.min(...ys);
  const at = Object.fromEntries(Object.entries(points).map(([k, p]) => [k, { x: r2(p.x + dx), y: r2(p.y + dy) }]));
  return { at, widthCm: r2(Math.max(...xs) - Math.min(...xs) + 2 * pad), heightCm: r2(Math.max(...ys) - Math.min(...ys) + 2 * pad) };
}

/* ---------- GM8.03 Perpendicular from a point and at a point ---------- */

/** side: P above the line (left of A→B) or below it; for "at", the side the perpendicular goes. */
export type PerpValues = { kind: "from" | "at"; length: number; slope: number; along: number; off: number; side: "above" | "below" };

/**
 * The help a template asks for (`{ "title": "", "items": [], "help": "aided" }`): "aided" prints the construction's
 * first step (the arc from P and the crossings X and Y) on the pupil copy, as the booklets' first question of a stage
 * does. The values, key and answer of a seed never change with it.
 */
type PerpHelp = "none" | "aided";
function perpHelp(template?: unknown): PerpHelp {
  const help = (template as { help?: unknown } | undefined)?.help ?? "none";
  if (help !== "none" && help !== "aided") throw new Error(`help is "none" or "aided", not ${JSON.stringify(help)}.`);
  return help;
}
/** A booklet column is 89 mm; a drawing stays 3 mm inside it on both copies. */
export const COLUMN_DRAWING_MM = 86;

export const perpendicular: QuestionFamily<PerpValues> = {
  id: "gm8.03-perpendicular",
  // v2 (12 Dec 2026, GM8 gaps): 6 to 7.5 cm lines, 2 to 3.5 cm from P and a compass radius 8 mm more than that, so every drawing fits a booklet column
  // on both copies (v1 drew 9.2 cm or wider); P below the line as well as above; the "aided" help prints the first arc
  // and X, Y (construction tool's firstStep).
  version: 2,
  objective: "GM8.03",
  title: "Construct a perpendicular from or at a point",
  columns: 2,
  levels: [
    { level: 1, name: "From a point, level line", adds: "P is above or below a line that runs across the page; pupils construct the perpendicular from P and measure the shortest distance." },
    { level: 2, name: "At a point on a line", adds: "P is on the line: pupils construct the line at 90° to it through P." },
    { level: 3, name: "From a point, slanted line", adds: "The line slants, so the perpendicular is not simply up the page." },
  ],
  draw: (r, level) => {
    // 6 to 7 cm (level 3's slant leaves room for 7.5 cm), so the drawing fits a column with the arcs on both copies.
    const length = r.pick(level === 3 ? [6.5, 7, 7.5] : level === 2 ? [6.5, 7] : [6, 6.5, 7]);
    return {
      kind: level === 2 ? "at" : "from",
      length,
      slope: level === 1 ? 0 : level === 2 ? r.pick([0, 0, 1, -1]) * 5 * r.int(2, 6) : r.pick([-1, 1]) * 5 * r.int(3, 7),
      along: r.int(25, 10 * length - 25) / 10, // where the foot (or P) is: not measured, so any mm
      off: level === 2 ? 0 : r.int(20, 35) / 10, // to the mm: pupils measure it
      side: r.chance(level === 2 ? 0.25 : 0.35) ? "below" : "above",
    };
  },
  problems(v, level) {
    const out: string[] = [];
    if ((level === 2) !== (v.kind === "at")) out.push(level === 2 ? "Level 2 has P on the line." : "Levels 1 and 3 have P off the line.");
    if (level === 1 && v.slope !== 0) out.push("Level 1 lines are level.");
    if (level === 3 && v.slope === 0) out.push("Level 3 lines slant.");
    if (v.kind === "from" && Math.abs(v.along - v.length / 2) < 0.4) out.push("P is not over the middle (that is a perpendicular bisector).");
    // The first arc cuts the line at X and Y, half each side of the foot: both at least 6 mm inside A and B, so the
    // arcs land on the line and X and Y never sit on A or B.
    const half = v.kind === "at" ? MIN_RADIUS : Math.sqrt(fromRadius(v.off) ** 2 - v.off ** 2);
    if (v.along - half < 0.6 || v.along + half > v.length - 0.6) out.push("X and Y (where the first arc cuts the line) are at least 6 mm inside A and B.");
    const { width, radius } = printedSize(v);
    if (width > COLUMN_DRAWING_MM) out.push(`The drawing fits a booklet column on both copies (at most ${COLUMN_DRAWING_MM} mm wide).`);
    if (radius < MIN_RADIUS) out.push("Every compass arc is at least 2.5 cm.");
    return out;
  },
  answer: (v) => (v.kind === "from" ? `${num(v.off)} cm` : `the line at 90° to AB through P, ${num(v.along)} cm from A`),
  // A second way: from the drawing's own points, the distance from P to the line through A and B (cross product). For
  // "at", only a read-back of how far P is from A (the construction itself is the answer).
  check(v) {
    const spec = drawing(v, "none");
    const pt = (id: string) => spec.points.find((p) => p.id === id)!;
    const A = pt("A"), B = pt("B"), Pp = pt("P");
    const ab = { x: B.x - A.x, y: B.y - A.y }, ap = { x: Pp.x - A.x, y: Pp.y - A.y };
    const len = Math.hypot(ab.x, ab.y);
    if (v.kind === "from") return `${num(Math.round((Math.abs(ab.x * ap.y - ab.y * ap.x) / len) * 10) / 10)} cm`;
    return `the line at 90° to AB through P, ${num(Math.round(Math.hypot(ap.x, ap.y) * 10) / 10)} cm from A`;
  },
  key: (v) => `${v.kind}|${v.length}|${v.slope}|${v.along}|${v.off}|${v.side}`,
  features: (v) => ({ kind: v.kind, way: v.slope === 0 ? "level" : v.slope > 0 ? "up" : "down", off: v.off, side: v.side }),
  checkTemplate: (template) => void perpHelp(template),
  card(v, template) {
    const help = perpHelp(template);
    const ask =
      v.kind === "from"
        ? "Use a ruler and compasses to construct the perpendicular from *P* to the line *AB*."
        : "*P* is a point on the line *AB*. Use a ruler and compasses to construct the line through *P* that is perpendicular to *AB*.";
    const aided = help === "aided" ? [text(v.kind === "from" ? "The first arc and *X* and *Y* are drawn." : "The first arcs and *X* and *Y* are drawn.")] : [];
    return card([
      text(ask),
      ...aided,
      text("You must show all your construction lines."),
      diagram("construction", drawing(v, help)),
      ...(v.kind === "from" ? [text("Measure the shortest distance from *P* to the line *AB*."), answerLine(answerFor(v), " cm")] : []),
    ]);
  },
};
const answerFor = (v: PerpValues) => num(v.off);
/** The drawing's printed width in mm (the larger copy) and its smallest compass radius, from the construction tool. */
function printedSize(v: PerpValues) {
  const e = createConstruction({ spec: drawing(v, "none") });
  const radius = Math.min(...e.document.objects.filter((o) => o.type === "arc").map((o) => (o as { radius: number }).radius));
  return { width: Math.max(constructionLayout(e, "pupil").width, constructionLayout(e, "answer").width), radius };
}
/** The compass radius from P: 8 mm more than P's distance from the line (at least 2.5 cm), so X and Y sit close enough
 * to the foot for the drawing to fit a column, yet far enough apart for the arcs from them to cross cleanly. */
const fromRadius = (off: number) => Math.max(MIN_RADIUS, Math.round((off + 0.8) * 10) / 10);
function drawing(v: PerpValues, help: PerpHelp) {
  const u = { x: Math.cos(rad(v.slope)), y: Math.sin(rad(v.slope)) };
  // n points to P's side (left of A→B when P is above the line); for "at" it is the side the perpendicular goes.
  const s = v.side === "above" ? 1 : -1;
  const n = { x: -u.y * s, y: u.x * s };
  const B = { x: v.length * u.x, y: v.length * u.y };
  const foot = { x: v.along * u.x, y: v.along * u.y };
  const P = { x: foot.x + v.off * n.x, y: foot.y + v.off * n.y };
  // Room for the arcs: past the line for "from" (the second pair of arcs), and up to 3.2 cm on the perpendicular's
  // side for "at" (2.5 cm arcs from P, then 3.75 cm arcs from X and Y crossing 2.8 cm out).
  const rFrom = fromRadius(v.off);
  const half = Math.sqrt(rFrom * rFrom - v.off * v.off);
  const reach =
    v.kind === "from"
      ? [{ x: foot.x - (half + 0.4) * u.x, y: foot.y - (half + 0.4) * u.y }, { x: foot.x + (half + 0.4) * u.x, y: foot.y + (half + 0.4) * u.y }, { x: foot.x - (v.off + 0.9) * n.x, y: foot.y - (v.off + 0.9) * n.y }, { x: P.x + 0.5 * n.x, y: P.y + 0.5 * n.y }]
      : [{ x: foot.x + 3.2 * n.x, y: foot.y + 3.2 * n.y }, { x: foot.x - 0.8 * n.x, y: foot.y - 0.8 * n.y }];
  const { at, widthCm, heightCm } = place({ A: { x: 0, y: 0 }, B, P }, reach, 0.6);
  const pLabel = v.kind === "at" ? (v.side === "above" ? ("s" as const) : ("n" as const)) : v.side === "above" ? ("n" as const) : ("s" as const);
  return {
    widthCm, heightCm, grid: "none" as const, border: false,
    points: [{ id: "A", ...at.A }, { id: "B", ...at.B }, { id: "P", ...at.P, labelAt: pLabel }],
    objects: [{ type: "segment" as const, from: "A", to: "B" }],
    constructions: [
      v.kind === "from"
        ? { type: "perpendicular-from-point" as const, point: "P", a: "A", b: "B", radius: fromRadius(v.off), answer: true, ...(help === "aided" ? { firstStep: true } : {}) }
        : { type: "perpendicular-at-point" as const, point: "P", a: "A", b: "B", side: v.side === "above" ? ("left" as const) : ("right" as const), radius: MIN_RADIUS, answer: true, ...(help === "aided" ? { firstStep: true } : {}) },
    ],
  };
}

/** The smallest compass radius in any question or answer drawing (Tim, 10 Dec 2026; Edexcel's smallest is 2.5 cm). */
export const MIN_RADIUS = 2.5;

/* ---------- GM8.04 and GM8.06 Locus a fixed distance from a point or a line ---------- */

export type LocusValues = { from: "point" | "segment"; way: "exactly" | "within" | "beyond"; cm: number; length: number; slope: number; per: number };

const SCALES = [10, 20, 25, 50, 100] as const; // metres a centimetre represents (GM8.06)

export const locusDistance: QuestionFamily<LocusValues> = {
  id: "gm8.04-locus-distance",
  version: 2, // 10 Dec: compass radii at least 2.5 cm (Tim), so seeds make other distances
  objective: "GM8.04",
  title: "Draw a locus a fixed distance from a point or a line",
  columns: 1,
  levels: [
    { level: 1, name: "Exactly, from a point", adds: "The points exactly a distance from P: a circle." },
    { level: 2, name: "Less or more, from a point", adds: "Shade the points less than (or more than) a distance from P." },
    { level: 3, name: "Exactly, from a line", adds: "The points exactly a distance from a line segment across the page: two parallel lines joined by semicircles." },
    { level: 4, name: "Less or more, slanted line", adds: "Shade the points less than (or more than) a distance from a slanted line segment." },
    { level: 5, name: "With a scale", adds: "A real distance and a scale: pupils change metres to centimetres first, then draw and shade (GM8.06)." },
  ],
  draw: (r, level) => {
    const from = level <= 2 ? "point" : level <= 4 ? "segment" : r.pick(["point", "segment"] as const);
    const way = level === 1 || level === 3 ? "exactly" : r.pick(["within", "beyond"] as const);
    return {
      from, way,
      // Every compass radius at least 2.5 cm, Edexcel's smallest (June 2017 2F Q16; Tim, 10 Dec 2026): 2.5 to 5 cm from a
      // point, 2.5 to 3.5 cm from a segment (its end semicircles are compass arcs too).
      cm: from === "point" ? 0.5 * r.int(5, 10) : 0.5 * r.int(5, 7),
      length: from === "segment" ? r.pick([4, 4.5, 5, 5.5, 6]) : 0,
      slope: from === "segment" && level !== 3 ? r.pick([0, -1, 1]) * 5 * r.int(3, 8) : 0,
      per: level === 5 ? r.pick(SCALES) : 0,
    };
  },
  problems(v, level) {
    const out: string[] = [];
    if ((level === 5) !== v.per > 0) out.push(level === 5 ? "Level 5 gives a scale." : "Levels 1 to 4 are in centimetres.");
    if (level <= 2 && v.from !== "point") out.push("Levels 1 and 2 use a point.");
    if ((level === 3 || level === 4) && v.from !== "segment") out.push("Levels 3 and 4 use a line segment.");
    if ((level === 1 || level === 3) !== (v.way === "exactly")) out.push(level === 1 || level === 3 ? "Levels 1 and 3 ask for exactly." : "This level shades less than or more than.");
    if (level === 3 && v.slope !== 0) out.push("Level 3 segments are level.");
    if (level === 4 && v.slope === 0) out.push("Level 4 segments slant.");
    return out;
  },
  answer: (v) => locusWords(v.from, v.way, v.cm, v.length),
  // Mostly a read-back of the card's own drawing (distance, shading, segment length); with a scale, a real second step:
  // the real distance divided by the metres a centimetre stands for.
  check(v) {
    const spec = locusDrawing(v);
    const c = spec.constructions[0];
    const cm = v.per ? realOf(v) / v.per : c.distance;
    const shade = spec.objects.find((o) => o.type === "region") as { rules: { side: "within" | "beyond" }[] } | undefined;
    const pt = (id: string) => spec.points.find((p) => p.id === id);
    const A = pt("A"), B = pt("B");
    const length = A && B ? Math.round(Math.hypot(B.x - A.x, B.y - A.y) * 10) / 10 : 0;
    return locusWords(c.type === "locus-point" ? "point" : "segment", shade ? shade.rules[0].side : "exactly", cm, length);
  },
  key: (v) => `${v.from}|${v.way}|${v.cm}|${v.length}|${v.slope}|${v.per}`,
  features: (v) => ({ from: v.from, way: v.way, scaled: v.per ? "scale" : "cm" }),
  card(v) {
    const what = v.from === "point" ? "the point *P*" : "the line segment *AB*";
    const dist = v.per ? `${num(realOf(v))} m` : `${num(v.cm)} cm`;
    const ask =
      v.way === "exactly"
        ? `Draw the locus of all points that are exactly ${dist} from ${what}.`
        : `Shade the region of points that are ${v.way === "within" ? "less" : "more"} than ${dist} from ${what}.`;
    return card([
      ...(v.per ? [text(`Scale: 1 cm represents ${num(v.per)} m.`)] : []),
      text(ask),
      ...(v.way === "exactly" ? [] : [text("Use a ruler and compasses.")]),
      diagram("construction", locusDrawing(v)),
    ]);
  },
};
const realOf = (v: LocusValues) => Math.round(v.cm * v.per);
function locusWords(from: "point" | "segment", way: "exactly" | "within" | "beyond", cm: number, length: number) {
  const shape =
    from === "point"
      ? `a circle of radius ${num(cm)} cm about P`
      : `two lines ${num(length)} cm long, ${num(cm)} cm either side of AB, joined by semicircles of radius ${num(cm)} cm at A and B`;
  return way === "exactly" ? shape : `${shape}, shaded ${way === "within" ? "inside" : "outside"}`;
}
function locusDrawing(v: LocusValues) {
  const u = { x: Math.cos(rad(v.slope)), y: Math.sin(rad(v.slope)) };
  const pts: Record<string, P> = v.from === "point" ? { P: { x: 0, y: 0 } } : { A: { x: 0, y: 0 }, B: { x: v.length * u.x, y: v.length * u.y } };
  // Room for the locus and, for "more than", a band of shading outside it.
  const room = v.cm + (v.way === "beyond" ? 1.5 : 0.8);
  const extra = Object.values(pts).flatMap((p) => [{ x: p.x - room, y: p.y - room }, { x: p.x + room, y: p.y + room }]);
  const { at, widthCm, heightCm } = place(pts, extra, 0);
  const points = Object.entries(at).map(([id, p]) => ({ id, ...p }));
  const objects: Record<string, unknown>[] = v.from === "segment" ? [{ type: "segment", id: "s", from: "A", to: "B" }] : [];
  if (v.way !== "exactly") objects.push({ type: "region", rules: [{ kind: "distance", from: v.from === "point" ? "P" : "s", distance: v.cm, side: v.way }], pattern: "solid", answer: true });
  const locus = v.from === "point" ? { type: "locus-point" as const, point: "P", distance: v.cm, answer: true } : { type: "locus-segment" as const, a: "A", b: "B", distance: v.cm, answer: true };
  return { widthCm, heightCm, grid: "none" as const, border: true, points, objects, constructions: [locus] };
}

/* ---------- GM8.07 Regions from two or three loci ---------- */

type Condition =
  | { kind: "near"; corner: "A" | "B" | "C" | "D"; cm: number; side: "within" | "beyond" }
  | { kind: "closer"; to: "A" | "B" | "C" | "D"; than: "A" | "B" | "C" | "D" }
  | { kind: "side"; edge: "AB" | "BC" | "CD" | "DA"; cm: number; side: "within" | "beyond" };
export type RegionValues = { w: number; h: number; place: string; conditions: Condition[] };

const PLACES = ["garden", "field", "park", "playground", "yard"] as const;
const corner = (c: string, w: number, h: number): P => ({ A: { x: 0, y: h }, B: { x: w, y: h }, C: { x: w, y: 0 }, D: { x: 0, y: 0 } })[c as "A"]!;

export const lociRegions: QuestionFamily<RegionValues> = {
  id: "gm8.07-loci-regions",
  version: 1,
  objective: "GM8.07",
  title: "Shade a region from two or three loci",
  columns: 1,
  levels: [
    { level: 1, name: "Two conditions", adds: "A rectangle drawn to scale (1 cm to 1 m) and two conditions, such as within a distance of a corner and closer to one corner than another." },
    { level: 2, name: "Three conditions", adds: "Three conditions: a distance from a corner or a side, plus closer to one corner than another." },
  ],
  draw: (r, level) => {
    const w = r.pick([7, 7.5, 8, 8.5, 9]), h = r.pick([5, 5.5, 6]);
    const corners = r.shuffle(["A", "B", "C", "D"] as const);
    const edges = ["AB", "BC", "CD", "DA"] as const;
    const pool: Condition[] = [
      { kind: "near", corner: corners[0], cm: 0.5 * r.int(6, 10), side: r.chance(0.7) ? "within" : "beyond" },
      { kind: "closer", to: corners[1], than: r.pick(corners.filter((c) => c !== corners[1])) },
      { kind: "side", edge: r.pick(edges), cm: 0.5 * r.int(2, 5), side: r.chance(0.5) ? "within" : "beyond" },
    ];
    const conditions = level === 1 ? r.shuffle(pool).slice(0, 2) : pool;
    return { w, h, place: r.pick(PLACES), conditions };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.conditions.length !== level + 1) out.push(`Level ${level} has ${level + 1} conditions.`);
    const share = shadedShare(v);
    if (share < 0.06) out.push("The region is big enough to shade clearly (at least 6% of the rectangle).");
    if (share > 0.6) out.push("The region is at most 60% of the rectangle, so each condition matters.");
    // Every condition must cut something off: dropping it makes the region bigger.
    for (let i = 0; i < v.conditions.length; i++) {
      const without = { ...v, conditions: v.conditions.filter((_, k) => k !== i) };
      if (shadedShare(without) - share < 0.03) out.push("Each condition cuts off part of the region.");
    }
    return out;
  },
  answer: (v) => `shade the points inside the ${v.place} that are ${v.conditions.map(words).join(" and ")}`,
  // A second way: test the card's own region rules (in the drawing's coordinates) on a grid of points and compare the
  // share they shade with the share the conditions shade; then say the rules again.
  check(v) {
    const spec = regionDrawing(v);
    if (Math.abs(ruleShare(spec, v) - shadedShare(v)) > 0.02) return "the drawn region does not match the conditions";
    const region = spec.objects.find((o) => o.type === "region") as { rules: Record<string, unknown>[] };
    const said = region.rules.filter((rule) => rule.kind !== "inside").map((rule) => {
      if (rule.kind === "closer") return `closer to ${rule.to} than to ${rule.than}`;
      const from = String(rule.from);
      const near = rule.side === "within" ? "less than" : "more than";
      return from.length === 1 ? `${near} ${num(rule.distance as number)} m from ${from}` : `${near} ${num(rule.distance as number)} m from the side ${from}`;
    });
    return `shade the points inside the ${v.place} that are ${said.join(" and ")}`;
  },
  key: (v) => `${v.w}|${v.h}|${JSON.stringify(v.conditions)}`,
  features: (v) => ({ conditions: v.conditions.length, kinds: v.conditions.map((c) => c.kind).sort().join("+") }),
  card(v) {
    return card([
      text(`The rectangle *ABCD* is a plan of a ${v.place}. Scale: 1 cm represents 1 m.`),
      text(`Shade the region of points inside the ${v.place} that are ${v.conditions.map(words).join(" and ")}.`),
      text("Use a ruler and compasses. Show all your construction lines."),
      diagram("construction", regionDrawing(v)),
    ]);
  },
};
function words(c: Condition): string {
  if (c.kind === "closer") return `closer to ${c.to} than to ${c.than}`;
  const near = c.side === "within" ? "less than" : "more than";
  return c.kind === "near" ? `${near} ${num(c.cm)} m from ${c.corner}` : `${near} ${num(c.cm)} m from the side ${c.edge}`;
}
function regionDrawing(v: RegionValues) {
  const pad = 1;
  const at = Object.fromEntries((["A", "B", "C", "D"] as const).map((c) => [c, { x: r2(corner(c, v.w, v.h).x + pad), y: r2(corner(c, v.w, v.h).y + pad) }]));
  const rules: Record<string, unknown>[] = [{ kind: "inside", shape: "g", side: "within" }];
  for (const c of v.conditions) {
    if (c.kind === "closer") rules.push({ kind: "closer", to: c.to, than: c.than });
    else rules.push({ kind: "distance", from: c.kind === "near" ? c.corner : c.edge, distance: c.cm, side: c.side });
  }
  return {
    widthCm: r2(v.w + 2 * pad), heightCm: r2(v.h + 2 * pad), grid: "none" as const, border: false,
    points: (["A", "B", "C", "D"] as const).map((c) => ({ id: c, ...at[c], labelAt: (c === "A" ? "nw" : c === "B" ? "ne" : c === "C" ? "se" : "sw") as "nw" })),
    objects: [
      { type: "polygon", id: "g", points: ["A", "B", "C", "D"] },
      ...(["AB", "BC", "CD", "DA"] as const).map((e) => ({ type: "segment", id: e, from: e[0], to: e[1] })),
      { type: "region", rules, pattern: "solid", answer: true },
    ] as Record<string, unknown>[],
  };
}
/** The share of the rectangle a region covers, from a 2 mm grid of test points. */
function shadedShare(v: RegionValues): number {
  let hit = 0, all = 0;
  for (let x = 0.1; x < v.w; x += 0.2)
    for (let y = 0.1; y < v.h; y += 0.2) {
      all++;
      if (v.conditions.every((c) => holds(c, { x, y }, v))) hit++;
    }
  return hit / all;
}
function holds(c: Condition, p: P, v: RegionValues): boolean {
  const d = (q: P) => Math.hypot(p.x - q.x, p.y - q.y);
  if (c.kind === "closer") return d(corner(c.to, v.w, v.h)) < d(corner(c.than, v.w, v.h));
  if (c.kind === "near") return c.side === "within" ? d(corner(c.corner, v.w, v.h)) < c.cm : d(corner(c.corner, v.w, v.h)) > c.cm;
  const dist = { AB: v.h - p.y, BC: v.w - p.x, CD: p.y, DA: p.x }[c.edge];
  return c.side === "within" ? dist < c.cm : dist > c.cm;
}

/** The share of the rectangle that the drawing's region rules shade, from their own points and sides. */
function ruleShare(spec: ReturnType<typeof regionDrawing>, v: RegionValues): number {
  const pt = (id: string) => spec.points.find((p) => p.id === id)!;
  const region = spec.objects.find((o) => o.type === "region") as { rules: Record<string, unknown>[] };
  const A = pt("A"), C = pt("C");
  const segDist = (p: P, a: P, b: P) => {
    const ab = { x: b.x - a.x, y: b.y - a.y }, t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / (ab.x * ab.x + ab.y * ab.y)));
    return Math.hypot(p.x - a.x - t * ab.x, p.y - a.y - t * ab.y);
  };
  let hit = 0, all = 0;
  for (let x = A.x + 0.13; x < C.x; x += 0.2)
    for (let y = C.y + 0.13; y < A.y; y += 0.2) {
      all++;
      const p = { x, y };
      const ok = region.rules.every((rule) => {
        if (rule.kind === "inside") return true;
        if (rule.kind === "closer") {
          const a = pt(String(rule.to)), b = pt(String(rule.than));
          return Math.hypot(p.x - a.x, p.y - a.y) < Math.hypot(p.x - b.x, p.y - b.y);
        }
        const from = String(rule.from);
        const d = from.length === 1 ? Math.hypot(p.x - pt(from).x, p.y - pt(from).y) : segDist(p, pt(from[0]), pt(from[1]));
        return rule.side === "within" ? d < (rule.distance as number) : d > (rule.distance as number);
      });
      if (ok) hit++;
    }
  void v;
  return hit / all;
}
