/**
 * Question families for perpendiculars and loci (GM8.03, GM8.04, GM8.06, GM8.07). Every drawing is the construction
 * tool's, at true size; constructions and shading marked answer print only on the answers copy.
 *
 * gm8.03-perpendicular     1 from a point to a level line, 2 at a point on a line, 3 from a point to a slanted line;
 *                          P above or below; help "aided" prints the first arc and X, Y.
 * gm8.04-locus-distance    1 exactly from a point, 2 less or more than from a point (shade), 3 exactly from a level
 *                          segment, 4 less or more than from a segment (level or slanted), 5 a real distance with a scale (GM8.06).
 * gm8.07-loci-regions      Inside a rectangle or triangle: 1 two conditions, 2 three conditions, 3 other scales.
 */
import type { Features, QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { answerLine, card, diagram, num, text, tidy, working } from "./gm8-helpers";
import { create as createConstruction } from "../../../construction-core/src/interchange";
import { layout as constructionLayout } from "../../../construction-core/src/index";

type Item = Card["items"][number];
const part = (t: string, items: Item[]): Item => ({ type: "part", text: tidy(t), items }) as unknown as Item;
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
    const aided = help === "aided" ? [text("The first arc and *X* and *Y* are drawn.")] : [];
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

/**
 * box (level 6 only): the rectangle the segment is drawn in, w by h cm, with A at (x, y) from its bottom left corner.
 * ask (level 6, some cards): a point N past one end of the segment, q cm from that end, at `turn` degrees from the
 * segment's direction carried on (positive turns to the left of A→B), asked "Is N in the region?".
 */
export type LocusValues = {
  from: "point" | "segment"; way: "exactly" | "within" | "beyond"; cm: number; length: number; slope: number; per: number;
  box?: { w: number; h: number; x: number; y: number };
  ask?: { end: "A" | "B"; q: number; turn: number };
};

const SCALES = [10, 20, 25, 50, 100] as const; // metres a centimetre represents (GM8.06)

export const locusDistance: QuestionFamily<LocusValues> = {
  id: "gm8.04-locus-distance",
  // v2 10 Dec: compass radii at least 2.5 cm (Tim), so seeds make other distances. v3 12 Dec (GM8 gaps): "more than"
  // leaves a 6 mm band of shading, not 1.5 cm, so more drawings fit a column; level 4 also makes level segments
  // (less than a level segment); feature `fit` says whether the drawing fits a booklet column. v4 13 Dec (GM8.04 hand
  // cards s6c2 to s6c4): level 6, a segment inside a drawn rectangle, shading inside the rectangle, and sometimes "Is N
  // in the region?" for a point past one end.
  version: 4,
  objective: "GM8.04",
  title: "Draw a locus a fixed distance from a point or a line",
  columns: 1,
  levels: [
    { level: 1, name: "Exactly, from a point", adds: "The points exactly a distance from P: a circle." },
    { level: 2, name: "Less or more, from a point", adds: "Shade the points less than (or more than) a distance from P." },
    { level: 3, name: "Exactly, from a line", adds: "The points exactly a distance from a line segment across the page: two parallel lines joined by semicircles." },
    { level: 4, name: "Less or more, from a line", adds: "Shade the points less than (or more than) a distance from a line segment, level or slanted." },
    { level: 5, name: "With a scale", adds: "A real distance and a scale: pupils change metres to centimetres first, then draw and shade (GM8.06)." },
    { level: 6, name: "Inside a rectangle", adds: "A segment inside a rectangle: shade the points in the rectangle less or more than a distance from it; sometimes, is a point past one end in the region?" },
  ],
  draw: (r, level) => {
    if (level === 6) return drawBoxed(r);
    const from = level <= 2 ? "point" : level <= 4 ? "segment" : r.pick(["point", "segment"] as const);
    const way = level === 1 || level === 3 ? "exactly" : r.pick(["within", "beyond"] as const);
    return {
      from, way,
      // Every compass radius at least 2.5 cm, Edexcel's smallest (June 2017 2F Q16; Tim, 10 Dec 2026): 2.5 to 5 cm from a
      // point, 2.5 to 3.5 cm from a segment (its end semicircles are compass arcs too).
      cm: from === "point" ? 0.5 * r.int(5, 10) : 0.5 * r.int(5, 7),
      length: from === "segment" ? r.pick([4, 4.5, 5, 5.5, 6]) : 0,
      slope: from === "segment" && level !== 3 ? r.pick([0, 0, -1, 1]) * 5 * r.int(3, 8) : 0,
      per: level === 5 ? r.pick(SCALES) : 0,
    };
  },
  problems(v, level) {
    const out: string[] = [];
    if ((level === 6) !== !!v.box) return [level === 6 ? "Level 6 draws a rectangle." : "Levels 1 to 5 have no rectangle."];
    if (level === 6) return boxedProblems(v);
    if ((level === 5) !== v.per > 0) out.push(level === 5 ? "Level 5 gives a scale." : "Levels 1 to 4 are in centimetres.");
    if (level <= 2 && v.from !== "point") out.push("Levels 1 and 2 use a point.");
    if ((level === 3 || level === 4) && v.from !== "segment") out.push("Levels 3 and 4 use a line segment.");
    if ((level === 1 || level === 3) !== (v.way === "exactly")) out.push(level === 1 || level === 3 ? "Levels 1 and 3 ask for exactly." : "This level shades less than or more than.");
    if (level === 3 && v.slope !== 0) out.push("Level 3 segments are level.");
    return out;
  },
  answer: (v) => (v.box ? boxedAnswer(v) : locusWords(v.from, v.way, v.cm, v.length)),
  // Mostly a read-back of the card's own drawing (distance, shading, segment length); with a scale, a real second step:
  // the real distance divided by the metres a centimetre stands for.
  check(v) {
    if (v.box) return boxedCheck(v);
    const spec = locusDrawing(v);
    const c = spec.constructions[0];
    const cm = v.per ? realOf(v) / v.per : c.distance;
    const shade = spec.objects.find((o) => o.type === "region") as { rules: { side: "within" | "beyond" }[] } | undefined;
    const pt = (id: string) => spec.points.find((p) => p.id === id);
    const A = pt("A"), B = pt("B");
    const length = A && B ? Math.round(Math.hypot(B.x - A.x, B.y - A.y) * 10) / 10 : 0;
    return locusWords(c.type === "locus-point" ? "point" : "segment", shade ? shade.rules[0].side : "exactly", cm, length);
  },
  key: (v) => `${v.from}|${v.way}|${v.cm}|${v.length}|${v.slope}|${v.per}` + (v.box ? `|${JSON.stringify(v.box)}|${JSON.stringify(v.ask ?? null)}` : ""),
  features: (v): Features =>
    v.box
      ? { from: v.from, way: v.way, scaled: "cm", tilt: v.slope === 0 ? "level" : "slanted", fit: boxedDrawing(v).widthCm * 10 <= COLUMN_DRAWING_MM ? "column" : "wide", ask: v.ask ? (boxedIn(v) ? "in" : "out") : "none" }
      : { from: v.from, way: v.way, scaled: v.per ? "scale" : "cm", tilt: v.slope === 0 ? "level" : "slanted", fit: locusDrawing(v).widthCm * 10 <= COLUMN_DRAWING_MM ? "column" : "wide" },
  card(v) {
    if (v.box) return boxedCard(v);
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
  // Room for the locus and, for "more than", a 6 mm band of shading outside it (v2 left 1.5 cm: too big for a column).
  const room = v.cm + (v.way === "beyond" ? 0.6 : 0.8);
  const extra = Object.values(pts).flatMap((p) => [{ x: p.x - room, y: p.y - room }, { x: p.x + room, y: p.y + room }]);
  const { at, widthCm, heightCm } = place(pts, extra, 0);
  const points = Object.entries(at).map(([id, p]) => ({ id, ...p }));
  const objects: Record<string, unknown>[] = v.from === "segment" ? [{ type: "segment", id: "s", from: "A", to: "B" }] : [];
  if (v.way !== "exactly") objects.push({ type: "region", rules: [{ kind: "distance", from: v.from === "point" ? "P" : "s", distance: v.cm, side: v.way }], pattern: "solid", answer: true });
  const locus = v.from === "point" ? { type: "locus-point" as const, point: "P", distance: v.cm, answer: true } : { type: "locus-segment" as const, a: "A", b: "B", distance: v.cm, answer: true };
  return { widthCm, heightCm, grid: "none" as const, border: true, points, objects, constructions: [locus] };
}

/* GM8.04 level 6: a segment inside a rectangle (hand cards s6c2 to s6c4; Edexcel June 2019 2F Q19 shades inside a
   rectangle, Mock Set 7 3F Q18 asks "less than ... from"). */

/** The gap (cm) every locus line keeps inside the rectangle, and N's from the rectangle's sides. */
const BOX_GAP = 0.25, N_GAP = 0.5;
/** A compass direction for a label, from a direction (y up). */
function compass(d: P) {
  const k = Math.round((Math.atan2(d.y, d.x) * 180) / Math.PI / 45);
  return (["e", "ne", "n", "nw", "w", "sw", "s", "se"] as const)[((k % 8) + 8) % 8];
}
/** A, B and (when asked) N, in the rectangle's own coordinates (its bottom left corner at 0, 0). */
function boxedPoints(v: LocusValues) {
  const box = v.box!;
  const u = { x: Math.cos(rad(v.slope)), y: Math.sin(rad(v.slope)) }, n = { x: -u.y, y: u.x };
  const A = { x: box.x, y: box.y }, B = { x: box.x + v.length * u.x, y: box.y + v.length * u.y };
  let N: P | undefined;
  if (v.ask) {
    const end = v.ask.end === "A" ? A : B, e = v.ask.end === "A" ? { x: -u.x, y: -u.y } : u;
    // Turning left of A→B is +n at both ends.
    const t = rad(Math.abs(v.ask.turn)), s = Math.sign(v.ask.turn);
    N = { x: end.x + v.ask.q * (Math.cos(t) * e.x + Math.sin(t) * s * n.x), y: end.y + v.ask.q * (Math.cos(t) * e.y + Math.sin(t) * s * n.y) };
  }
  return { A, B, N, u };
}
/** Whether N is in the region (from the values: N is q cm from the end, which is its nearest point on AB). */
const boxedIn = (v: LocusValues) => (v.way === "within") === v.ask!.q < v.cm;
const askAnswer = (v: LocusValues) => `${boxedIn(v) ? "Yes" : "No"}. N${v.ask!.end} is ${num(v.ask!.q)} cm.`;
function boxedAnswer(v: LocusValues) {
  return `${locusWords("segment", v.way, v.cm, v.length)}, inside the rectangle` + (v.ask ? `; N: ${askAnswer(v)}` : "");
}
function drawBoxed(r: Random): LocusValues | null {
  const way = r.pick(["within", "beyond"] as const);
  // 2.5 cm mostly, so the rectangle fits a booklet column; 3 cm needs a rectangle too wide for one (feature fit).
  const cm = r.chance(0.75) ? 2.5 : 3;
  const slope = r.pick([0, 0, -1, 1]) * 5 * r.int(3, 8);
  const w = cm === 2.5 ? r.pick([7.5, 8, 8.1]) : r.pick([8.5, 9, 9.5]);
  const h = r.pick([6.5, 7, 7.5, 8, 8.5, 9]);
  const c = Math.abs(Math.cos(rad(slope))), sn = Math.abs(Math.sin(rad(slope)));
  const room = 2 * (cm + BOX_GAP);
  const lengths = [2, 2.5, 3, 3.5, 4].filter((L) => L * c + room <= w + 1e-9 && L * sn + room <= h + 1e-9);
  if (!lengths.length) return null;
  const length = r.pick(lengths);
  const sx = length * c, sy = length * sn;
  // The segment's box, anywhere that keeps the locus inside the rectangle, to the mm.
  const x0 = r.int(Math.round((cm + BOX_GAP) * 10), Math.round((w - cm - BOX_GAP - sx) * 10)) / 10;
  const y0 = r.int(Math.round((cm + BOX_GAP) * 10), Math.round((h - cm - BOX_GAP - sy) * 10)) / 10;
  const box = { w, h, x: x0, y: r2(slope < 0 ? y0 + sy : y0) };
  const v: LocusValues = { from: "segment", way, cm, length, slope, per: 0, box };
  if (r.chance(0.7)) {
    // N past one end: a little nearer or farther than the distance, to the mm (Q12 b, Q14 b: "Is K in the region?").
    v.ask = { end: r.pick(["A", "B"] as const), q: r2(cm + r.pick([-0.6, -0.5, -0.4, 0.4, 0.5, 0.6])), turn: r.pick([-1, 1]) * 5 * r.int(5, 14) };
  }
  return v;
}
function boxedProblems(v: LocusValues): string[] {
  const out: string[] = [];
  const box = v.box!;
  if (v.from !== "segment" || v.way === "exactly" || v.per) out.push("Level 6 shades less or more than a distance (in cm) from a segment.");
  if (v.cm < MIN_RADIUS) out.push("Every compass arc is at least 2.5 cm.");
  const { A, B, N } = boxedPoints(v);
  // The locus (the segment's box grown by the distance) stays inside the rectangle.
  for (const p of [A, B])
    if (p.x - v.cm < BOX_GAP - 1e-9 || p.y - v.cm < BOX_GAP - 1e-9 || p.x + v.cm > box.w - BOX_GAP + 1e-9 || p.y + v.cm > box.h - BOX_GAP + 1e-9) out.push("The locus stays inside the rectangle.");
  // More than: a quarter of the rectangle or more is shaded, so the region is clear.
  const track = 2 * v.cm * v.length + Math.PI * v.cm * v.cm;
  if (v.way === "beyond" && 1 - track / (box.w * box.h) < 0.25) out.push("At least a quarter of the rectangle is more than the distance from the segment.");
  if (N && v.ask) {
    if (N.x < N_GAP || N.y < N_GAP || N.x > box.w - N_GAP || N.y > box.h - N_GAP) out.push("N is inside the rectangle, at least 5 mm from its sides.");
    if (Math.abs(v.ask.q - v.cm) < 0.4 - 1e-9) out.push("N is at least 4 mm from the locus, so it is clearly in or out.");
    // Past the end: farther than the distance from the end, yet nearer than it to the segment's line carried on, so
    // measuring square to the line (not to the end) gives the wrong answer (the hand cards' trap).
    if (v.ask.q > v.cm && v.ask.q * Math.sin(rad(Math.abs(v.ask.turn))) > v.cm - 0.3) out.push("N, farther than the distance from the end, is nearer than it to the line carried on.");
    // N's label clear of the segment: N at least 1.5 cm from both ends.
    if (Math.min(Math.hypot(N.x - A.x, N.y - A.y), Math.hypot(N.x - B.x, N.y - B.y)) < 1.5) out.push("N is at least 1.5 cm from A and B.");
  }
  return out;
}
const BOX_PAD = 0.25;
function boxedDrawing(v: LocusValues) {
  const box = v.box!;
  const { A, B, N, u } = boxedPoints(v);
  const at = (p: P) => ({ x: r2(p.x + BOX_PAD), y: r2(p.y + BOX_PAD) });
  const corners = [{ x: 0, y: 0 }, { x: box.w, y: 0 }, { x: box.w, y: box.h }, { x: 0, y: box.h }];
  const end = v.ask?.end === "A" ? A : B;
  const points: Record<string, unknown>[] = [
    { id: "A", ...at(A), labelAt: compass({ x: -u.x, y: -u.y }) },
    { id: "B", ...at(B), labelAt: compass(u) },
    ...corners.map((p, i) => ({ id: `f${i}`, ...at(p), label: "", mark: "none" })),
    // N's label away from the locus: outward when N is outside it, towards the segment's end when inside.
    ...(N ? [{ id: "N", ...at(N), labelAt: compass({ x: (N.x - end.x) * (v.ask!.q > v.cm ? 1 : -1), y: (N.y - end.y) * (v.ask!.q > v.cm ? 1 : -1) }) }] : []),
  ];
  return {
    widthCm: r2(box.w + 2 * BOX_PAD), heightCm: r2(box.h + 2 * BOX_PAD), grid: "none" as const, border: false,
    points,
    objects: [
      { type: "segment", id: "s", from: "A", to: "B" },
      { type: "polygon", id: "frame", points: ["f0", "f1", "f2", "f3"] },
      { type: "region", rules: [{ kind: "distance", from: "s", distance: v.cm, side: v.way as "within" | "beyond" }, { kind: "inside", shape: "frame", side: "within" }], pattern: "solid", answer: true },
    ] as Record<string, unknown>[],
    constructions: [{ type: "locus-segment" as const, a: "A", b: "B", distance: v.cm, answer: true }],
  };
}
/**
 * A second way, from the drawing: the segment's length and the distance and side its region rule shades; for N, its
 * distance from the drawn segment AB (nearest point, not the end the values chose), tested against the rules.
 */
function boxedCheck(v: LocusValues) {
  const spec = boxedDrawing(v);
  const pt = (id: string) => spec.points.find((p) => p.id === id) as unknown as P | undefined;
  const A = pt("A")!, B = pt("B")!, N = pt("N");
  const region = spec.objects.find((o) => o.type === "region") as { rules: { kind: string; distance?: number; side: "within" | "beyond" }[] };
  const rule = region.rules.find((x) => x.kind === "distance")!;
  const length = Math.round(Math.hypot(B.x - A.x, B.y - A.y) * 10) / 10;
  let said = `${locusWords("segment", rule.side, rule.distance!, length)}, inside the rectangle`;
  if (N) {
    const d = segDist(N, A, B);
    const frame = ["f0", "f1", "f2", "f3"].map((id) => pt(id)!);
    const inside = insidePolygon(N, frame) && (rule.side === "within" ? d < rule.distance! : d > rule.distance!);
    const near = Math.hypot(N.x - A.x, N.y - A.y) < Math.hypot(N.x - B.x, N.y - B.y) ? "A" : "B";
    said += `; N: ${inside ? "Yes" : "No"}. N${near} is ${num(Math.round(d * 10) / 10)} cm.`;
  }
  return said;
}
function boxedCard(v: LocusValues) {
  const shade = `the region inside the rectangle of points ${v.way === "within" ? "less" : "more"} than ${num(v.cm)} cm from the line segment *AB*`;
  if (!v.ask)
    return card([text(`Show, by shading, ${shade}.`), text("Use a ruler and compasses."), diagram("construction", boxedDrawing(v))]);
  return card([
    text("Here is a line segment *AB* and a point *N* inside a rectangle."),
    diagram("construction", boxedDrawing(v)),
    part(`Use a ruler and compasses to show, by shading, ${shade}.`, []),
    part("Is *N* in the region? Give a reason for your answer.", [working(8), { ...answerLine(askAnswer(v)), inline: false } as Item]),
  ]);
}

/* ---------- GM8.07 Regions from two or three loci ---------- */

type Corner = "A" | "B" | "C" | "D";
type Condition =
  | { kind: "near"; corner: Corner; cm: number; side: "within" | "beyond" }
  | { kind: "closer"; to: Corner; than: Corner }
  | { kind: "side"; edge: string; cm: number; side: "within" | "beyond" }
  | { kind: "walls"; to: string; than: string };
/**
 * shape: a rectangle ABCD (A top left, clockwise) or a triangle ABC (A bottom left, B bottom right, C the top); w, h
 * and apex (C's distance from A across) in cm on the plan; per: metres a centimetre represents.
 * Level 4, shape "points": two points A and B, w cm apart, the line AB at `tilt` degrees (h, apex 0; per 1; no plot).
 */
export type RegionValues = { shape: "rectangle" | "triangle" | "points"; w: number; h: number; apex: number; per: number; place: number; conditions: Condition[]; tilt?: number };

/** The plot, what its sides are, and the word for them ("the fence AB"). */
const PLACES = [
  ["garden", "fence"],
  ["field", "hedge"],
  ["park", "fence"],
  ["playground", "wall"],
  ["yard", "wall"],
] as const;
const REGION_SCALES = [2, 4, 5, 10] as const; // level 3: metres a centimetre represents

function cornersOf(v: Pick<RegionValues, "shape" | "w" | "h" | "apex">): Record<string, P> {
  return v.shape === "rectangle"
    ? { A: { x: 0, y: v.h }, B: { x: v.w, y: v.h }, C: { x: v.w, y: 0 }, D: { x: 0, y: 0 } }
    : { A: { x: 0, y: 0 }, B: { x: v.w, y: 0 }, C: { x: v.apex, y: v.h } };
}
const namesOf = (v: Pick<RegionValues, "shape">) => (v.shape === "rectangle" ? (["A", "B", "C", "D"] as Corner[]) : (["A", "B", "C"] as Corner[]));
const edgesOf = (v: Pick<RegionValues, "shape">) => {
  const n = namesOf(v);
  // Named in letter order, as exam papers do ("AD", not "DA").
  return n.map((c, i) => [c, n[(i + 1) % n.length]].sort().join(""));
};
type Walls = Extract<Condition, { kind: "walls" }>;
type Closer = Extract<Condition, { kind: "closer" }>;
/** How far p is from a condition's locus line or arc (lines taken as unending: a safe overestimate of crowding). */
function locusGap(v: RegionValues, c: Condition, p: P): number {
  const at = cornersOf(v);
  const lineGap = (a: P, d: P) => Math.abs((p.x - a.x) * d.y - (p.y - a.y) * d.x) / Math.hypot(d.x, d.y);
  if (c.kind === "near") return Math.abs(Math.hypot(p.x - at[c.corner].x, p.y - at[c.corner].y) - c.cm);
  if (c.kind === "side") {
    const a = at[c.edge[0]], b = at[c.edge[1]];
    return Math.abs(lineGap(a, { x: b.x - a.x, y: b.y - a.y }) - c.cm);
  }
  if (c.kind === "closer") {
    const a = at[c.to], b = at[c.than];
    return lineGap({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, { x: -(b.y - a.y), y: b.x - a.x });
  }
  const { V, bu } = wallsFrame(v, c);
  return lineGap(at[V], bu);
}
function wallsFrame(v: RegionValues, c: Walls) {
  const at = cornersOf(v), V = sharedCorner(c.to, c.than)!;
  const unitTo = (e: string) => { const o = at[[...e].find((x) => x !== V)!], d = Math.hypot(o.x - at[V].x, o.y - at[V].y); return { x: (o.x - at[V].x) / d, y: (o.y - at[V].y) / d, d }; };
  const ua = unitTo(c.to), ub = unitTo(c.than), bl = Math.hypot(ua.x + ub.x, ua.y + ub.y);
  return { at, V, ua, ub, arm: Math.min(ua.d, ub.d), bu: { x: (ua.x + ub.x) / bl, y: (ua.y + ub.y) / bl } };
}
/** The angle bisector's three crossing marks for compass radius r, as the construction tool places them. */
function wallsMarks(v: RegionValues, c: Walls, r: number): P[] {
  const { at, V, ua, ub, bu } = wallsFrame(v, c);
  const X = { x: at[V].x + r * ua.x, y: at[V].y + r * ua.y }, Y = { x: at[V].x + r * ub.x, y: at[V].y + r * ub.y };
  const xy = Math.hypot(X.x - Y.x, X.y - Y.y), r2 = Math.round(Math.max(xy * 0.75, r * 0.8, xy / 2 + 0.5) * 10) / 10;
  const h = Math.sqrt(Math.max(0, r2 * r2 - (xy / 2) ** 2));
  return [X, Y, { x: (X.x + Y.x) / 2 + h * bu.x, y: (X.y + Y.y) / 2 + h * bu.y }];
}
/** The angle bisector's marks at least 6 mm from the plot's sides: X and Y sit on their own walls, so not those. */
function marksOffSides(v: RegionValues, w: Walls, [X, Y, Z]: P[]): boolean {
  const at = cornersOf(v), edges = edgesOf(v);
  const off = (q: P, own?: string) => edges.every((e) => e === own || segDist(q, at[e[0]], at[e[1]]) >= 0.6);
  return off(X, w.to) && off(Y, w.than) && off(Z);
}
/** Each mark at least 6 mm from every other condition's locus, so no crossing lands on a region's edge or corner. */
const marksClear = (v: RegionValues, own: Condition, marks: P[]) => v.conditions.every((k) => k === own || marks.every((q) => locusGap(v, k, q) >= 0.6));
/**
 * The compass radius for a walls rule's angle bisector (sign-off reviews): at least 3.2 cm (its crossing arcs are 0.8
 * of it, so 2.5 cm or more), shorter than both walls, 1 cm or more from a distance arc about the same corner, and
 * with all three crossing marks clear of every other locus and of the plot's sides. Null: none fits.
 */
function bisectorRadius(v: RegionValues, c: { to: string; than: string }): number | null {
  const w = v.conditions.find((k): k is Walls => k.kind === "walls" && k.to === c.to && k.than === c.than);
  if (!w || !sharedCorner(c.to, c.than)) return null;
  const { V, arm } = wallsFrame(v, w);
  const arcs = v.conditions.filter((k): k is Extract<Condition, { kind: "near" }> => k.kind === "near" && k.corner === V).map((k) => k.cm);
  for (const r of [3.2, 4.2, 3.6, 4.6, 5, 3.4, 3.8, 4.4, 4.8])
    if (r <= arm - 0.5 && arcs.every((a) => Math.abs(a - r) >= 1) && marksClear(v, w, wallsMarks(v, w, r)) && marksOffSides(v, w, wallsMarks(v, w, r))) return r;
  return null;
}
/**
 * The compass radius for a closer rule's perpendicular bisector (sign-off reviews): both crossing marks at least 6 mm
 * from every other locus, the plot's sides and an angle bisector's compass arcs, and 1 cm from its marks, so the answers copy never crowds two constructions
 * on one spot or puts a mark on a region's corner. Null: none fits.
 */
function crossingRadius(v: RegionValues, c: { to: string; than: string }): number | null {
  const own = v.conditions.find((k): k is Closer => k.kind === "closer" && k.to === c.to && k.than === c.than)!;
  const walls = v.conditions.find((k): k is Walls => k.kind === "walls");
  const rb = walls ? bisectorRadius(v, walls) : null;
  const marks = walls && rb ? wallsMarks(v, walls, rb) : [];
  const at = cornersOf(v), A = at[c.to], B = at[c.than], ab = Math.hypot(B.x - A.x, B.y - A.y);
  const m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, nrm = { x: -(B.y - A.y) / ab, y: (B.x - A.x) / ab };
  const first = Math.round(Math.max(ab * 0.7, ab / 2 + 0.8) * 10) / 10;
  // Clear of the plot's sides (a mark on a side is a region's corner) and of the angle bisector's compass arcs.
  const names = namesOf(v);
  const clearOfShape = (q: P) => names.every((n, i) => segDist(q, at[n], at[names[(i + 1) % names.length]]) >= 0.6);
  const arcs: [P, number][] = walls && rb ? (() => {
    const [X, Y] = marks, xy = Math.hypot(X.x - Y.x, X.y - Y.y), r2 = Math.round(Math.max(xy * 0.75, rb * 0.8, xy / 2 + 0.5) * 10) / 10;
    return [[at[sharedCorner(walls.to, walls.than)!], rb], [X, r2], [Y, r2]];
  })() : [];
  const clearOfArcs = (q: P) => arcs.every(([o, rr]) => Math.abs(Math.hypot(q.x - o.x, q.y - o.y) - rr) >= 0.6);
  for (let k = 0; k <= 24; k++) {
    for (const r of k ? [first + 0.2 * k, first - 0.2 * k] : [first]) {
      if (r < Math.max(MIN_RADIUS, ab / 2 + 0.5) || r > ab / 2 + 6) continue;
      const d = Math.sqrt(r * r - (ab / 2) ** 2);
      const cross = [1, -1].map((sgn) => ({ x: m.x + sgn * d * nrm.x, y: m.y + sgn * d * nrm.y }));
      if (marksClear(v, own, cross) && cross.every((q) => marks.every((mk) => Math.hypot(q.x - mk.x, q.y - mk.y) >= 1) && clearOfShape(q) && clearOfArcs(q))) return Math.round(r * 10) / 10;
    }
  }
  return null;
}
/** Two sides that meet at a corner (the walls rule bisects the angle there): the corner. */
const sharedCorner = (e1: string, e2: string) => [...e1].find((c) => e2.includes(c));
function segDist(p: P, a: P, b: P) {
  const ab = { x: b.x - a.x, y: b.y - a.y }, t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / (ab.x * ab.x + ab.y * ab.y)));
  return Math.hypot(p.x - a.x - t * ab.x, p.y - a.y - t * ab.y);
}
function insidePolygon(p: P, poly: P[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
/** The interior angle at a corner, in degrees. */
function cornerAngle(v: RegionValues, c: string) {
  const at = cornersOf(v), n = namesOf(v), i = n.indexOf(c as Corner);
  const p = at[c], a = at[n[(i + n.length - 1) % n.length]], b = at[n[(i + 1) % n.length]];
  const u = { x: a.x - p.x, y: a.y - p.y }, w = { x: b.x - p.x, y: b.y - p.y };
  return (Math.acos((u.x * w.x + u.y * w.y) / (Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y))) * 180) / Math.PI;
}

export const lociRegions: QuestionFamily<RegionValues> = {
  id: "gm8.07-loci-regions",
  // v2 (12 Dec 2026, GM8 gaps): triangular plots as well as rectangles; "closer to one side than another" (the angle
  // bisector where they meet); a level with other scales (1 cm to 2, 4, 5 or 10 m), so pupils change metres to cm
  // first; the answers copy draws every locus (arcs, bisectors with their construction arcs, lines parallel to a
  // side), not only the shading. v3 (13 Dec 2026, GM8.07 hand cards s2c0, s2c1, s2c4): level 4, two points A and B
  // with no plot round them; template help "loci drawn" (any level) prints the loci on both copies.
  version: 3,
  objective: "GM8.07",
  title: "Shade a region from two or three loci",
  columns: 1,
  levels: [
    { level: 1, name: "Two conditions", adds: "A rectangle or triangle drawn to scale (1 cm to 1 m) and two conditions, such as within a distance of a corner and closer to one corner than another." },
    { level: 2, name: "Three conditions", adds: "Three conditions from: a distance from a corner or a side, closer to one corner than another, closer to one side than another." },
    { level: 3, name: "Other scales", adds: "Two or three conditions on a plan at 1 cm to 2, 4, 5 or 10 m: pupils change each distance to centimetres first." },
    { level: 4, name: "Two points", adds: "Two points A and B and no plot: two or three conditions, less or more than a distance from A or B, closer to A or to B." },
  ],
  draw: (r, level) => {
    if (level === 4) return drawPoints(r);
    const shape = r.chance(0.35) ? "triangle" : "rectangle";
    const w = shape === "rectangle" ? r.pick([7, 7.5, 8, 8.5, 9]) : r.pick([8, 8.5, 9]);
    const h = shape === "rectangle" ? r.pick([5, 5.5, 6]) : r.pick([5.5, 6, 6.5]);
    const v = { shape, w, h, apex: shape === "triangle" ? 0.5 * r.int(Math.round(w * 0.6), Math.round(w * 1.4)) : 0 } as RegionValues;
    const names = namesOf(v), edges = edgesOf(v);
    const corners = r.shuffle([...names]);
    const pick2 = r.shuffle([...edges]);
    const wallPair = edges.map((e, i) => [e, edges[(i + 1) % edges.length]] as const)[r.int(0, edges.length - 1)];
    const per = level === 3 ? r.pick(REGION_SCALES) : 1;
    const pool: Condition[] = [
      { kind: "near", corner: corners[0], cm: 0.5 * r.int(5, 9), side: r.chance(0.7) ? "within" : "beyond" },
      { kind: "closer", to: corners[1], than: r.pick(corners.filter((c) => c !== corners[1])) },
      { kind: "side", edge: pick2[0], cm: 0.5 * r.int(2, 5), side: r.chance(0.5) ? "within" : "beyond" },
      { kind: "walls", ...(r.chance(0.5) ? { to: wallPair[0], than: wallPair[1] } : { to: wallPair[1], than: wallPair[0] }) },
    ];
    const count = level === 1 ? 2 : level === 2 ? 3 : r.pick([2, 3]);
    // Level 3 always has a distance (a corner or a side), so the scale is used.
    const mixed = r.shuffle(pool);
    if (level === 3) {
      const d = mixed.findIndex((c) => c.kind === "near" || c.kind === "side");
      if (d >= count) [mixed[0], mixed[d]] = [mixed[d], mixed[0]];
    }
    // A field or park only on a big plot (problems() says why); smaller plots pick a garden, yard or playground.
    const big = Math.max(w, h) * per >= 25;
    const places = PLACES.map((_, i) => i).filter((i) => big || (PLACES[i][0] !== "field" && PLACES[i][0] !== "park"));
    return { ...v, per, place: r.pick(places), conditions: r.shuffle(mixed.slice(0, count)) };
  },
  problems(v, level) {
    if ((level === 4) !== (v.shape === "points")) return [level === 4 ? "Level 4 uses two points." : "Levels 1 to 3 use a plot."];
    if (level === 4) return pointsProblems(v);
    const out: string[] = [];
    if (level <= 2 && v.conditions.length !== level + 1) out.push(`Level ${level} has ${level + 1} conditions.`);
    if ((level === 3) !== (v.per > 1)) out.push(level === 3 ? "Level 3 uses another scale." : "Levels 1 and 2 use 1 cm to 1 m.");
    if (level === 3 && !v.conditions.some((c) => c.kind === "near" || c.kind === "side")) out.push("Level 3 has a distance, so pupils use the scale.");
    for (const c of v.conditions) if (c.kind === "closer" && crossingRadius(v, c) === null) out.push("The perpendicular bisector's crossing marks are clear of every other locus and of the angle bisector's marks.");
    // A field or park is believable only when the plan is at least about 25 m across (sign-off review).
    if (PLACES[v.place][0] === "field" || PLACES[v.place][0] === "park") {
      const at = cornersOf(v), xs = Object.values(at).map((p) => p.x), ys = Object.values(at).map((p) => p.y);
      if (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * v.per < 25) out.push("A field or park is at least 25 m across; smaller plots are gardens, yards or playgrounds.");
    }
    for (const c of v.conditions) if (c.kind === "walls" && bisectorRadius(v, c) === null) out.push("The angle bisector's arcs and crossing marks are clear of the distance arc at that corner and of every other locus.");
    if (v.shape === "triangle") {
      for (const c of namesOf(v)) if (cornerAngle(v, c) < 40) out.push("Every corner of the triangle is at least 40°, so its loci are easy to draw.");
    }
    // A side condition's line parallel to the side stays inside the plot for most of its length.
    for (const c of v.conditions) {
      if (c.kind === "near" && c.cm < MIN_RADIUS) out.push("Every compass arc is at least 2.5 cm.");
      if (c.kind === "side" && !parallelInside(v, c.edge, c.cm)) out.push("A line a set distance from a side crosses the plot.");
    }
    const { all: share, without } = shares(v);
    if (share < 0.06) out.push("The region is big enough to shade clearly (at least 6% of the plot).");
    if (share > 0.6) out.push("The region is at most 60% of the plot, so each condition matters.");
    // Every condition must cut something off: dropping it makes the region bigger.
    if (without.some((w) => w - share < 0.03)) out.push("Each condition cuts off part of the region.");
    // Last, as it is the slow check: the construction tool lays out every locus.
    if (out.length === 0) {
      const { widthCm, heightCm } = regionDrawing(v);
      if (widthCm > 16 || heightCm > 12) out.push("The drawing, with every construction arc, fits one card across (16 by 12 cm).");
    }
    return [...new Set(out)];
  },
  answer: (v) => (v.shape === "points" ? pointsAnswer(v) : `shade the points inside the ${PLACES[v.place][0]} that are ${v.conditions.map((c) => words(v, c)).join(" and ")}`),
  // A second way: test the card's own region rules (in the drawing's coordinates) on a grid of points and compare the
  // share they shade with the share the conditions shade; then say the rules again, from the drawing.
  check(v) {
    if (v.shape === "points") return pointsCheck(v);
    const spec = makeRegionDrawing(v, false); // the rules and points only: the share does not need the fitted frame
    if (Math.abs(ruleShare(spec) - shadedShare(v)) > 0.02) return "the drawn region does not match the conditions";
    const region = spec.objects.find((o) => o.type === "region") as { rules: Record<string, unknown>[] };
    const word = PLACES[v.place][1];
    const said = region.rules.filter((rule) => rule.kind !== "inside").map((rule) => {
      const m = (cm: number) => `${num(Math.round(cm * v.per * 100) / 100)} m`;
      if (rule.kind === "closer") {
        const to = String(rule.to), than = String(rule.than);
        return to.length === 1 ? `closer to ${to} than to ${than}` : `closer to the ${word} ${to} than to the ${word} ${than}`;
      }
      const from = String(rule.from);
      const near = rule.side === "within" ? "less than" : "more than";
      return from.length === 1 ? `${near} ${m(rule.distance as number)} from ${from}` : `${near} ${m(rule.distance as number)} from the ${word} ${from}`;
    });
    return `shade the points inside the ${PLACES[v.place][0]} that are ${said.join(" and ")}`;
  },
  key: (v) => `${v.shape}|${v.w}|${v.h}|${v.apex}|${v.per}|${JSON.stringify(v.conditions)}` + (v.tilt === undefined ? "" : `|${v.tilt}`),
  features: (v) => ({ shape: v.shape, conditions: v.conditions.length, kinds: v.conditions.map((c) => c.kind).sort().join("+"), per: v.per }),
  checkTemplate: (template) => void regionHelp(template),
  card(v, template) {
    const help = regionHelp(template);
    if (v.shape === "points") return pointsCard(v, help);
    const [place] = PLACES[v.place];
    const what = v.shape === "rectangle" ? `The rectangle *ABCD* is a plan of a ${place}.` : `The triangle *ABC* is a plan of a ${place}.`;
    return card([
      text(`${what} Scale: 1 cm represents ${num(v.per)} m.`),
      text(`Shade the region of points inside the ${place} that are ${v.conditions.map((c) => words(v, c)).join(" and ")}.`),
      text(help === "loci drawn" ? "The loci are drawn." : "Use a ruler and compasses. Show all your construction lines."),
      diagram("construction", giveLoci(regionDrawing(v), help)),
    ]);
  },
};
function words(v: RegionValues, c: Condition): string {
  const word = PLACES[v.place][1];
  const m = (cm: number) => `${num(Math.round(cm * v.per * 100) / 100)} m`;
  if (c.kind === "closer") return `closer to ${c.to} than to ${c.than}`;
  if (c.kind === "walls") return `closer to the ${word} ${c.to} than to the ${word} ${c.than}`;
  const near = c.side === "within" ? "less than" : "more than";
  return c.kind === "near" ? `${near} ${m(c.cm)} from ${c.corner}` : `${near} ${m(c.cm)} from the ${word} ${c.edge}`;
}
/** The two ends, inside the plot, of the line `cm` from side `edge` (on the plot's side of it), or null. */
function parallelEnds(v: RegionValues, edge: string, cm: number): [P, P] | null {
  const at = cornersOf(v), poly = namesOf(v).map((c) => at[c]);
  const a = at[edge[0]], b = at[edge[1]];
  const u = { x: (b.x - a.x) / Math.hypot(b.x - a.x, b.y - a.y), y: (b.y - a.y) / Math.hypot(b.x - a.x, b.y - a.y) };
  // Corners go round clockwise for the rectangle and anticlockwise for the triangle: inward is the side the plot is on.
  const cen = { x: poly.reduce((s, p) => s + p.x, 0) / poly.length, y: poly.reduce((s, p) => s + p.y, 0) / poly.length };
  let n = { x: -u.y, y: u.x };
  if ((cen.x - a.x) * n.x + (cen.y - a.y) * n.y < 0) n = { x: u.y, y: -u.x };
  const o = { x: a.x + cm * n.x, y: a.y + cm * n.y };
  // Where the line o + t·u meets the plot's other sides.
  const ts: number[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], d = { x: q.x - p.x, y: q.y - p.y };
    const den = u.x * d.y - u.y * d.x;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((p.x - o.x) * d.y - (p.y - o.y) * d.x) / den, s2 = ((p.x - o.x) * u.y - (p.y - o.y) * u.x) / den;
    if (s2 >= -1e-9 && s2 <= 1 + 1e-9) ts.push(t);
  }
  if (ts.length < 2) return null;
  const t1 = Math.min(...ts), t2 = Math.max(...ts);
  if (t2 - t1 < 1) return null;
  return [{ x: o.x + t1 * u.x, y: o.y + t1 * u.y }, { x: o.x + t2 * u.x, y: o.y + t2 * u.y }];
}
const parallelInside = (v: RegionValues, edge: string, cm: number) => {
  const ends = parallelEnds(v, edge, cm);
  return !!ends && Math.hypot(ends[1].x - ends[0].x, ends[1].y - ends[0].y) >= 2;
};
/** The drawing for these values, kept for the last few values (problems, check and card each ask for it). */
const drawn = new Map<string, ReturnType<typeof makeRegionDrawing>>();
function regionDrawing(v: RegionValues) {
  const k = lociRegions.key(v) + `|${v.place}`;
  let d = drawn.get(k);
  if (!d) {
    if (drawn.size > 200) drawn.clear();
    d = makeRegionDrawing(v);
    drawn.set(k, d);
  }
  return structuredClone(d);
}
function makeRegionDrawing(v: RegionValues, fit = true) {
  const pad = 1;
  const at0 = cornersOf(v), names = namesOf(v), edges = edgesOf(v);
  const shift = (p: P) => ({ x: r2(p.x + pad), y: r2(p.y + pad) });
  const at = Object.fromEntries(names.map((c) => [c, shift(at0[c])]));
  const labelAt = (c: string) => {
    const cen = { x: names.reduce((s, k) => s + at0[k].x, 0) / names.length, y: names.reduce((s, k) => s + at0[k].y, 0) / names.length };
    const d = { x: at0[c].x - cen.x, y: at0[c].y - cen.y };
    return ((d.y >= 0 ? "n" : "s") + (Math.abs(d.x) < 0.5 ? "" : d.x > 0 ? "e" : "w")) as "nw";
  };
  const rules: Record<string, unknown>[] = [{ kind: "inside", shape: "g", side: "within" }];
  const points: Record<string, unknown>[] = names.map((c) => ({ id: c, ...at[c], labelAt: labelAt(c) }));
  const loci: Record<string, unknown>[] = [];
  const constructions: Record<string, unknown>[] = [];
  v.conditions.forEach((c, k) => {
    if (c.kind === "closer") {
      rules.push({ kind: "closer", to: c.to, than: c.than });
      // Right across the plot, so the region's edge is drawn in full even when a crossing falls inside it.
      constructions.push({ type: "perpendicular-bisector", a: c.to, b: c.than, answer: true, extend: 0.3, across: "g", radius: crossingRadius(v, c) ?? undefined });
    } else if (c.kind === "walls") {
      rules.push({ kind: "closer", to: c.to, than: c.than });
      const V = sharedCorner(c.to, c.than)!;
      const other = (e: string) => [...e].find((x) => x !== V)!;
      // Run the bisector on to the side it meets first (the plot's far side).
      const bis = (() => {
        const p = at0[V], a = at0[other(c.to)], b = at0[other(c.than)];
        const ua = { x: (a.x - p.x) / Math.hypot(a.x - p.x, a.y - p.y), y: (a.y - p.y) / Math.hypot(a.x - p.x, a.y - p.y) };
        const ub = { x: (b.x - p.x) / Math.hypot(b.x - p.x, b.y - p.y), y: (b.y - p.y) / Math.hypot(b.x - p.x, b.y - p.y) };
        return { p, d: { x: ua.x + ub.x, y: ua.y + ub.y } };
      })();
      const hit = (e: string) => {
        const q = at0[e[0]], dq = { x: at0[e[1]].x - q.x, y: at0[e[1]].y - q.y };
        const den = bis.d.x * dq.y - bis.d.y * dq.x;
        if (Math.abs(den) < 1e-9) return Infinity;
        const t = ((q.x - bis.p.x) * dq.y - (q.y - bis.p.y) * dq.x) / den, s2 = ((q.x - bis.p.x) * bis.d.y - (q.y - bis.p.y) * bis.d.x) / den;
        return t > 1e-6 && s2 >= -1e-6 && s2 <= 1 + 1e-6 ? t : Infinity;
      };
      const far = edges.filter((e) => !e.includes(V)).sort((e1, e2) => hit(e1) - hit(e2))[0];
      constructions.push({ type: "angle-bisector", at: V, from: other(c.to), to: other(c.than), radius: bisectorRadius(v, c) ?? 3.2, answer: true, reach: far });
    } else if (c.kind === "near") {
      rules.push({ kind: "distance", from: c.corner, distance: c.cm, side: c.side });
      // The arc inside the plot's corner, a little past each side (as a compass arc is drawn).
      const i = names.indexOf(c.corner), p = at0[c.corner];
      const a = at0[names[(i + names.length - 1) % names.length]], b = at0[names[(i + 1) % names.length]];
      const ang = (q: P) => (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
      const s1 = ang(a);
      let sweep = ang(b) - s1;
      while (sweep > 180) sweep -= 360;
      while (sweep < -180) sweep += 360;
      const pad2 = Math.sign(sweep) * 8;
      loci.push({ type: "arc", id: `L${k}`, center: c.corner, radius: c.cm, start: r2(s1 - pad2), sweep: r2(sweep + 2 * pad2), answer: true });
    } else {
      rules.push({ kind: "distance", from: c.edge, distance: c.cm, side: c.side });
      const ends = parallelEnds(v, c.edge, c.cm)!;
      points.push({ id: `p${k}a`, ...shift(ends[0]), label: "", mark: "none", answer: true }, { id: `p${k}b`, ...shift(ends[1]), label: "", mark: "none", answer: true });
      loci.push({ type: "segment", id: `L${k}`, from: `p${k}a`, to: `p${k}b`, answer: true });
    }
  });
  return (fit ? fitToConstructions : <S,>(x: S) => x)({
    widthCm: r2(Math.max(...names.map((c) => at0[c].x)) + 2 * pad), heightCm: r2(Math.max(...names.map((c) => at0[c].y)) + 2 * pad), grid: "none" as const, border: false,
    points,
    objects: [
      { type: "polygon", id: "g", points: names },
      ...edges.map((e) => ({ type: "segment", id: e, from: e[0], to: e[1] })),
      ...loci,
      { type: "region", rules, pattern: "solid", answer: true },
    ] as Record<string, unknown>[],
    constructions,
  });
}
/**
 * Grows the drawing (and moves its points) so every construction's own points, such as where a bisector's arcs cross
 * outside the plot, sit inside it with `pad` cm to spare: the construction tool refuses a point outside the drawing.
 */
function fitToConstructions<S extends { widthCm: number; heightCm: number; points: Record<string, unknown>[] }>(spec: S, pad = 0.5): S {
  const far = 7; // the tool's drawings are at most 26 cm
  const moved = (dx: number, dy: number) => spec.points.map((p) => ({ ...p, x: r2((p.x as number) + dx), y: r2((p.y as number) + dy) }));
  const e = createConstruction({ spec: { ...spec, widthCm: spec.widthCm + 2 * far, heightCm: spec.heightCm + 2 * far, points: moved(far, far) } });
  const xs = e.document.points.map((p) => p.x - far), ys = e.document.points.map((p) => p.y - far);
  const x1 = Math.min(0, ...xs.map((x) => x - pad)), y1 = Math.min(0, ...ys.map((y) => y - pad));
  const x2 = Math.max(spec.widthCm, ...xs.map((x) => x + pad)), y2 = Math.max(spec.heightCm, ...ys.map((y) => y + pad));
  return { ...spec, widthCm: r2(x2 - x1), heightCm: r2(y2 - y1), points: moved(-x1, -y1) };
}
/** The share of the plot a region covers, from a 2 mm grid of test points. Plain loops: it runs thousands of times. */
const shadedShare = (v: RegionValues) => shares(v).all;
/**
 * In one pass over the grid: the share the region covers (`all`), and for each condition the share covered without it
 * (`without[i]`), so problems() can tell that every condition cuts something off.
 */
function shares(v: RegionValues): { all: number; without: number[] } {
  const at = cornersOf(v), poly = namesOf(v).map((c) => at[c]);
  let W = 0, H = 0;
  for (const p of poly) {
    W = Math.max(W, p.x);
    H = Math.max(H, p.y);
  }
  const conds = v.conditions, n = conds.length;
  const without = new Array<number>(n).fill(0);
  let hit = 0, inside = 0;
  for (let x = 0.1; x < W; x += 0.2)
    for (let y = 0.1; y < H; y += 0.2) {
      const p = { x, y };
      if (!insidePolygon(p, poly)) continue;
      inside++;
      let fails = 0, failed = -1;
      for (let i = 0; i < n && fails < 2; i++)
        if (!holds(conds[i], p, at)) {
          fails++;
          failed = i;
        }
      if (fails === 0) {
        hit++;
        for (let i = 0; i < n; i++) without[i]++;
      } else if (fails === 1) without[failed]++;
    }
  return { all: hit / inside, without: without.map((k) => k / inside) };
}
function holds(c: Condition, p: P, at: Record<string, P>): boolean {
  if (c.kind === "closer") return Math.hypot(p.x - at[c.to].x, p.y - at[c.to].y) < Math.hypot(p.x - at[c.than].x, p.y - at[c.than].y);
  if (c.kind === "walls") return segDist(p, at[c.to[0]], at[c.to[1]]) < segDist(p, at[c.than[0]], at[c.than[1]]);
  if (c.kind === "near") {
    const d = Math.hypot(p.x - at[c.corner].x, p.y - at[c.corner].y);
    return c.side === "within" ? d < c.cm : d > c.cm;
  }
  const d = segDist(p, at[c.edge[0]], at[c.edge[1]]);
  return c.side === "within" ? d < c.cm : d > c.cm;
}

/** The share of the plot that the drawing's region rules shade, from their own points and sides (plain loops: fast). */
function ruleShare(spec: ReturnType<typeof makeRegionDrawing>): number {
  const byId = new Map(spec.points.map((p) => [p.id as string, p as unknown as P]));
  const region = spec.objects.find((o) => o.type === "region") as { rules: Record<string, unknown>[] };
  const poly = (spec.objects.find((o) => o.type === "polygon") as { points: string[] }).points.map((id) => byId.get(id)!);
  // Each rule as [point or segment A, its B or null, compare-to A, its B or null, distance or -1, within?].
  type Ref = [P, P | null];
  const ref = (id: string): Ref => (id.length === 1 ? [byId.get(id)!, null] : [byId.get(id[0])!, byId.get(id[1])!]);
  const dist = (r: Ref, p: P) => (r[1] ? segDist(p, r[0], r[1]) : Math.hypot(p.x - r[0].x, p.y - r[0].y));
  const rules = region.rules.filter((r) => r.kind !== "inside").map((r) =>
    r.kind === "closer" ? { a: ref(String(r.to)), b: ref(String(r.than)), d: -1, within: true } : { a: ref(String(r.from)), b: null, d: r.distance as number, within: r.side === "within" },
  );
  let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
  for (const p of poly) {
    x1 = Math.min(x1, p.x);
    x2 = Math.max(x2, p.x);
    y1 = Math.min(y1, p.y);
    y2 = Math.max(y2, p.y);
  }
  let hit = 0, all = 0;
  for (let x = x1 + 0.13; x < x2; x += 0.2)
    for (let y = y1 + 0.13; y < y2; y += 0.2) {
      const p = { x, y };
      if (!insidePolygon(p, poly)) continue;
      all++;
      let ok = true;
      for (let i = 0; i < rules.length && ok; i++) {
        const r = rules[i];
        if (r.b) ok = dist(r.a, p) < dist(r.b, p);
        else {
          const dd = dist(r.a, p);
          ok = r.within ? dd < r.d : dd > r.d;
        }
      }
      if (ok) hit++;
    }
  return hit / all;
}

/* GM8.07 level 4: two points A and B, no plot round them (hand cards s2c0, s2c1, s2c4; Edexcel Mock Set 7 3F Q18
   "less than 4 cm from A and closer to B than to A", Mock Set 4 1H Q5). */

type Near = Extract<Condition, { kind: "near" }>;
/** A and B, AB = w cm apart at `tilt` degrees (y up). */
const pointsAt = (v: RegionValues): Record<"A" | "B", P> => ({ A: { x: 0, y: 0 }, B: { x: r2(v.w * Math.cos(rad(v.tilt ?? 0))), y: r2(v.w * Math.sin(rad(v.tilt ?? 0))) } });
function drawPoints(r: Random): RegionValues {
  const w = r.pick([3, 3.5, 4, 4.5, 5]);
  const tilt = r.pick([0, 0, 1, -1]) * 5 * r.int(2, 10);
  const near = (corner: Corner): Near => ({ kind: "near", corner, cm: 0.5 * r.int(5, 8), side: r.chance(0.7) ? "within" : "beyond" });
  const closer: Closer = r.chance(0.5) ? { kind: "closer", to: "A", than: "B" } : { kind: "closer", to: "B", than: "A" };
  const count = r.pick([2, 3]);
  // With three, the circle about the point the region is farther from is "less than" and reaches past the bisector,
  // so it bounds the region and each condition can cut something off (Mock Set 4 1H Q5's shape).
  // The other circle is smaller, so it cuts the region too (with "less than") or leaves some (with "more than").
  let nears: Near[];
  if (count === 3) {
    const far = 0.5 * r.int(Math.max(6, Math.ceil(w + 2)), 9);
    nears = r.shuffle([{ kind: "near", corner: closer.to, cm: 0.5 * r.int(5, 2 * far - 1), side: r.chance(0.6) ? "within" : "beyond" }, { kind: "near", corner: closer.than, cm: far, side: "within" }]);
  } else nears = r.shuffle([near("A"), near("B")]);
  // Distances first, then "closer to", as exam papers list them.
  const conditions: Condition[] = count === 3 ? [...nears, closer] : r.pick([[...nears], [nears[0], closer], [nears[1], closer]]);
  return { shape: "points", w, h: 0, apex: 0, per: 1, place: 0, tilt, conditions };
}
/** The perpendicular bisector's compass radius: its two crossing marks at least 6 mm from every circle. Null: none fits. */
function pointsCrossRadius(v: RegionValues): number | null {
  const at = pointsAt(v), half = v.w / 2;
  const m = { x: at.B.x / 2, y: at.B.y / 2 }, nrm = { x: -at.B.y / v.w, y: at.B.x / v.w };
  const circles = v.conditions.filter((c): c is Near => c.kind === "near");
  const first = Math.round(Math.max(v.w * 0.7, half + 0.8) * 10) / 10;
  for (let k = 0; k <= 20; k++)
    for (const rr of k ? [first + 0.2 * k, first - 0.2 * k] : [first]) {
      if (rr < Math.max(MIN_RADIUS, half + 0.5)) continue;
      const d = Math.sqrt(rr * rr - half * half);
      const marks = [1, -1].map((s) => ({ x: m.x + s * d * nrm.x, y: m.y + s * d * nrm.y }));
      if (marks.every((q) => circles.every((c) => Math.abs(Math.hypot(q.x - at[c.corner as "A" | "B"].x, q.y - at[c.corner as "A" | "B"].y) - c.cm) >= 0.6))) return Math.round(rr * 10) / 10;
    }
  return null;
}
/**
 * The geometry of a two-point drawing, before it is moved into the frame: the bisector's compass radius and how far
 * its line runs past the crossing marks (it crosses every circle that bounds the region, with 5 mm to spare), and the
 * box that holds every circle, the marks and the line.
 */
function pointsFrame(v: RegionValues) {
  const at = pointsAt(v), half = v.w / 2;
  const circles = v.conditions.filter((c): c is Near => c.kind === "near");
  const closer = v.conditions.find((c): c is Closer => c.kind === "closer");
  const extra: P[] = [];
  for (const c of circles) { const o = at[c.corner as "A" | "B"]; extra.push({ x: o.x - c.cm, y: o.y - c.cm }, { x: o.x + c.cm, y: o.y + c.cm }); }
  for (const o of [at.A, at.B]) extra.push({ x: o.x - 0.8, y: o.y - 0.8 }, { x: o.x + 0.8, y: o.y + 0.8 });
  let radius: number | null = null, ext = 0;
  if (closer) {
    radius = pointsCrossRadius(v);
    if (radius !== null) {
      const d = Math.sqrt(radius * radius - half * half);
      const need = Math.max(0, ...circles.filter((c) => c.cm > half).map((c) => Math.sqrt(c.cm * c.cm - half * half))) + 0.5;
      ext = r2(Math.max(0.8, need - d));
      const m = { x: at.B.x / 2, y: at.B.y / 2 }, nrm = { x: -at.B.y / v.w, y: at.B.x / v.w };
      for (const s of [1, -1]) extra.push({ x: m.x + s * (d + ext) * nrm.x, y: m.y + s * (d + ext) * nrm.y });
    }
  }
  return { radius, ext, ...place(at, extra, 0.3) };
}
/** The area (cm²) a point test covers in the frame, on a 1 mm grid: the region, and the region with each condition dropped. */
function pointsAreas(v: RegionValues) {
  const { at } = pointsFrame(v);
  const all = v.conditions, n = all.length;
  const xs = [at.A.x, at.B.x], ys = [at.A.y, at.B.y];
  const R = Math.max(...all.map((c) => (c.kind === "near" ? c.cm : 0))) + 0.5;
  let hit = 0;
  const without = new Array<number>(n).fill(0);
  const x0 = Math.min(...xs) - R, y0 = Math.min(...ys) - R;
  const cols = Math.ceil((Math.max(...xs) + R - x0) / 0.1), rows = Math.ceil((Math.max(...ys) + R - y0) / 0.1);
  const inR = new Uint8Array(cols * rows);
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const p = { x: x0 + 0.05 + 0.1 * i, y: y0 + 0.05 + 0.1 * j };
      let fails = 0, failed = -1;
      for (let k = 0; k < n && fails < 2; k++) if (!holds(all[k], p, at)) { fails++; failed = k; }
      if (fails === 0) { hit++; inR[i * rows + j] = 1; for (let k = 0; k < n; k++) without[k]++; } else if (fails === 1) without[failed]++;
    }
  // How many separate pieces the region is in (pieces of 10 cells or more, 0.1 cm²).
  let pieces = 0;
  for (let c = 0; c < inR.length; c++) {
    if (inR[c] !== 1) continue;
    let size = 0;
    const stack = [c];
    inR[c] = 2;
    while (stack.length) {
      const q = stack.pop()!, i = Math.floor(q / rows), j = q % rows;
      size++;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj;
        if (a >= 0 && b >= 0 && a < cols && b < rows && inR[a * rows + b] === 1) { inR[a * rows + b] = 2; stack.push(a * rows + b); }
      }
    }
    if (size >= 10) pieces++;
  }
  return { area: hit / 100, without: without.map((k) => k / 100), pieces };
}
function pointsProblems(v: RegionValues): string[] {
  const out: string[] = [];
  if (v.shape !== "points" || v.per !== 1) out.push("Level 4 uses two points, in centimetres.");
  if (v.conditions.length < 2 || v.conditions.length > 3) out.push("Level 4 has two or three conditions.");
  // A region inside a circle is bounded: the drawing holds all of it.
  if (!v.conditions.some((c) => c.kind === "near" && c.side === "within")) out.push("One condition is less than a distance from a point, so the region is bounded.");
  for (const c of v.conditions) if (c.kind === "near" && c.cm < MIN_RADIUS) out.push("Every compass arc is at least 2.5 cm.");
  if (v.conditions.some((c) => c.kind === "closer") && pointsCrossRadius(v) === null) out.push("The perpendicular bisector's crossing marks are clear of every circle.");
  // Two circles about A and B: their edges at least 6 mm apart where they would touch, so the region never pinches.
  const cs = v.conditions.filter((c): c is Near => c.kind === "near");
  if (cs.length === 2 && Math.abs(cs[0].cm + cs[1].cm - v.w) < 0.6) out.push("The two circles cross clearly or stay clearly apart.");
  // Neither point sits within 8 mm of the other point's circle, so its cross and label stay clear of the locus.
  for (const c of cs) if (Math.abs(c.cm - v.w) < 0.8) out.push("A and B are each at least 8 mm from the other's circle.");
  const { area, without, pieces } = pointsAreas(v);
  if (pieces > 1) out.push("The region is one piece.");
  if (area < 2.5) out.push("The region is big enough to shade clearly (at least 2.5 cm²).");
  if (without.some((w) => w - area < Math.max(0.5, 0.1 * area))) out.push("Each condition cuts off part of the region.");
  if (out.length === 0) {
    const { widthCm, heightCm } = pointsDrawing(v);
    if (widthCm > 16 || heightCm > 12) out.push("The drawing, with every construction arc, fits one card across (16 by 12 cm).");
  }
  return [...new Set(out)];
}
const pointWords = (c: Condition) =>
  c.kind === "closer" ? `closer to ${c.to} than to ${c.than}` : c.kind === "near" ? `${c.side === "within" ? "less" : "more"} than ${num(c.cm)} cm from ${c.corner}` : "";
const pointsAnswer = (v: RegionValues) => `shade the points that are ${v.conditions.map(pointWords).join(" and ")}`;
function pointsDrawing(v: RegionValues) {
  const { at, radius, ext, widthCm, heightCm } = pointsFrame(v);
  const u = { x: at.B.x - at.A.x, y: at.B.y - at.A.y };
  const objects: Record<string, unknown>[] = [];
  const rules: Record<string, unknown>[] = [];
  const constructions: Record<string, unknown>[] = [];
  for (const c of v.conditions) {
    if (c.kind === "near") {
      objects.push({ type: "arc", center: c.corner, radius: c.cm, start: 90, sweep: 360, answer: true });
      rules.push({ kind: "distance", from: c.corner, distance: c.cm, side: c.side });
    } else if (c.kind === "closer") {
      constructions.push({ type: "perpendicular-bisector", a: "A", b: "B", radius: radius ?? undefined, extend: ext, answer: true });
      rules.push({ kind: "closer", to: c.to, than: c.than });
    }
  }
  objects.push({ type: "region", rules, pattern: "solid", answer: true });
  return {
    widthCm, heightCm, grid: "none" as const, border: false,
    points: [{ id: "A", ...at.A, labelAt: compass({ x: -u.x, y: -u.y }) }, { id: "B", ...at.B, labelAt: compass(u) }] as Record<string, unknown>[],
    objects,
    constructions,
  };
}
/**
 * A second way, from the drawing: the region's area from its own rules and points, against the area the conditions
 * cover (pointsAreas); then the rules said again from the drawing.
 */
function pointsCheck(v: RegionValues) {
  const spec = pointsDrawing(v);
  const byId = new Map(spec.points.map((p) => [p.id as string, p as unknown as P]));
  const region = spec.objects.find((o) => o.type === "region") as { rules: Record<string, unknown>[] };
  const dist = (id: unknown, p: P) => { const o = byId.get(String(id))!; return Math.hypot(p.x - o.x, p.y - o.y); };
  let hit = 0;
  for (let x = 0.07; x < spec.widthCm; x += 0.1)
    for (let y = 0.07; y < spec.heightCm; y += 0.1) {
      const p = { x, y };
      if (region.rules.every((r) => (r.kind === "closer" ? dist(r.to, p) < dist(r.than, p) : r.side === "within" ? dist(r.from, p) < (r.distance as number) : dist(r.from, p) > (r.distance as number)))) hit++;
    }
  const area = pointsAreas(v).area;
  if (Math.abs(hit / 100 - area) > Math.max(0.3, 0.05 * area)) return "the drawn region does not match the conditions";
  const said = region.rules.map((r) => (r.kind === "closer" ? `closer to ${r.to} than to ${r.than}` : `${r.side === "within" ? "less" : "more"} than ${num(r.distance as number)} cm from ${r.from}`));
  return `shade the points that are ${said.join(" and ")}`;
}
function pointsCard(v: RegionValues, help: RegionHelp) {
  const lines = v.conditions.map((c, i) => `${i ? "**and** " : ""}${pointWords(c).replace(/\b([AB])\b/g, "*$1*")}${i === v.conditions.length - 1 ? "." : ""}`);
  return card([
    text("The diagram shows two points *A* and *B*."),
    ...(help === "loci drawn" ? [text("The loci are drawn.")] : []),
    diagram("construction", giveLoci(pointsDrawing(v), help)),
    text("Show, by shading, the region that contains all the points that are"),
    { type: "bullets", items: lines } as unknown as Item,
    ...(help === "loci drawn" ? [] : [text("Use a ruler and compasses. Show all your construction lines.")]),
  ]);
}

/**
 * The help a template asks for (`{ "title": "", "items": [], "help": "loci drawn" }`, any level): every locus (arcs,
 * bisectors with their construction arcs, lines parallel to a side) prints on both copies, so pupils only shade; the
 * shading stays on the answers copy. The values, key and answer of a seed never change with it.
 */
type RegionHelp = "none" | "loci drawn";
function regionHelp(template?: unknown): RegionHelp {
  const help = (template as { help?: unknown } | undefined)?.help ?? "none";
  if (help !== "none" && help !== "loci drawn") throw new Error(`help is "none" or "loci drawn", not ${JSON.stringify(help)}.`);
  return help;
}
/** The drawing with its loci given (printed on both copies) for "loci drawn"; only the shading stays an answer. */
function giveLoci<S extends { points: Record<string, unknown>[]; objects: Record<string, unknown>[]; constructions: Record<string, unknown>[] }>(spec: S, help: RegionHelp): S {
  if (help === "none") return spec;
  const give = (o: Record<string, unknown>) => (o.type === "region" ? o : { ...o, answer: false });
  return { ...spec, points: spec.points.map(give), objects: spec.objects.map(give), constructions: spec.constructions.map(give) };
}
