/**
 * Question family: constructions on a map or plan (GM8.06, stage 2 of the GM8.06 booklet). The drawing is the
 * construction tool's, at true size; the construction, the point it finds and the answers print only on the answers copy.
 *
 * gm8.06-map-constructions
 *   1 Equidistant from two points: two places and a straight fence, road or railway on an accurate map, with a
 *     "1 cm represents" scale. Pupils construct the perpendicular bisector of the two places, mark where it meets the
 *     line, measure from there to one place and use the scale.
 *   2 Equidistant from two sides: a field or garden corner with sides AB and AD and fence BD. Pupils bisect angle A to
 *     meet BD at P, measure AP (or BP) and use the scale.
 *   3 Ratio scale: either job with a 1 : n scale, so pupils change cm to m or km themselves.
 *
 * Edexcel basis (bank, cuts-2026-11): 1MA1_JUN_2017_2F_Q16 (points on a map, "1 cm represents 100 metres", T
 * equidistant from B and C), 1MA1_JUN_2019_2F_Q19 (loci on a 1 : 30 scale plan), 1MA1_JUN_2024_2F_Q17 (equidistant
 * inside a triangle), 1MA1_NOV_2024_3F_Q19 / 3H_Q3 (bisect an angle), 1MA1_MOCK_SET_02_2F_Q24 (perpendicular bisector).
 * The hand-written booklet cards these replace are the GM8.06 booklet's stage 2 (Your turn s6c0 to s6c3).
 *
 * Template option `help: "aided"` (a booklet's first question): the first step is printed on both copies: the arcs
 * from the first place (level 1 job) or the first arc from A with X and Y (level 2 job). It changes no values.
 */
import type { QuestionFamily } from "../engine/family";
import type { Card } from "../schema";
import { div, frac, mul, type Fraction } from "../engine/fraction";
import { answerLine, card, diagram, num, text, working } from "./gm8-helpers";
import { create as createConstruction } from "../../../construction-core/src/interchange";
import { layout as constructionLayout } from "../../../construction-core/src/index";

const ID = "gm8.06-map-constructions";
const rad = (d: number) => (d * Math.PI) / 180;
const r2 = (x: number) => Math.round(x * 100) / 100;
const mm = (x: number) => Math.round(x * 10) / 10;
type P = { x: number; y: number };

/** The smallest compass radius anywhere (Tim, 10 Dec 2026). */
const MIN_RADIUS = 2.5;
/** A booklet column is 89 mm; a drawing stays 3 mm inside it on both copies. */
const COLUMN_DRAWING_MM = 86;
const NB = " ";

export type MapConstructionValues = {
  /** "points": equidistant from two places (perpendicular bisector); "corner": from two sides (angle bisector). */
  job: "points" | "corner";
  /** The story, an index into POINT_STORIES or CORNER_STORIES. */
  story: number;
  /** Real cm that 1 cm on the drawing stands for (50 m = 5000). */
  per: number;
  /** The scale is a ratio 1 : per (level 3), not "1 cm represents". */
  ratio: boolean;
  /** The unit of the real answer. */
  unit: "m" | "km";
  /** Points: the distance from the found point G to each place (cm, to the mm); 0 for a corner. */
  len: number;
  /** Points: the directions of the two places seen from G, degrees anticlockwise from along the line (alpha > beta). */
  alpha: number;
  beta: number;
  /** Corner: sides AB (along the bottom) and AD, cm, and angle BAD in degrees; 0 for points. */
  ab: number;
  ad: number;
  angle: number;
  /** Corner: the length asked for, AP (the path) or BP. */
  ask: "AP" | "BP";
  /** Corner: A at the bottom right (mirrored), as the booklet's s6c3. */
  mirror: boolean;
};

type Help = "none" | "aided";
function helpOf(template?: Card): Help {
  const h = (template as { help?: unknown } | undefined)?.help ?? "none";
  if (h !== "none" && h !== "aided") throw new Error(`${ID}: help is "none" or "aided", not ${JSON.stringify(h)}.`);
  return h;
}

/* ---------- Stories and scales ---------- */

type Size = "small" | "mid" | "big";
const POINT_STORIES: readonly { size: Size; places: string; p: [string, string]; line: string; what: string; q: string }[] = [
  { size: "small", places: "trees", p: ["A", "B"], line: "fence", what: "Gate", q: "G" },
  { size: "small", places: "benches", p: ["P", "Q"], line: "path", what: "Lamp post", q: "L" },
  { size: "mid", places: "houses", p: ["H", "K"], line: "river", what: "Footbridge", q: "F" },
  { size: "mid", places: "villages", p: ["P", "Q"], line: "road", what: "Bus stop", q: "T" },
  { size: "big", places: "towns", p: ["C", "D"], line: "railway", what: "Station", q: "S" },
  { size: "big", places: "cities", p: ["E", "F"], line: "motorway", what: "Service station", q: "S" },
];
// Real cm per drawing cm for each size: "1 cm represents" (level 1) and 1 : n (level 3).
const POINT_PER: Record<Size, { stated: number[]; ratio: number[] }> = {
  small: { stated: [500, 1000, 2000, 2500], ratio: [200, 500, 1000, 2500] }, // 5 to 25 m
  mid: { stated: [10_000, 20_000, 25_000, 50_000], ratio: [5000, 10_000, 20_000, 25_000] }, // 50 to 500 m
  big: { stated: [200_000, 400_000, 500_000, 1_000_000], ratio: [100_000, 200_000, 250_000, 500_000] }, // 1 to 10 km
};
const CORNER_STORIES: readonly { size: "garden" | "field"; sides: string; line: string; path: string }[] = [
  { size: "garden", sides: "walls", line: "fence", path: "A path" },
  { size: "field", sides: "hedges", line: "fence", path: "A path" },
  { size: "garden", sides: "fences", line: "wall", path: "A drain" },
  { size: "field", sides: "hedges", line: "stream", path: "A track" },
];
const CORNER_PER = {
  garden: { stated: [200, 400, 500], ratio: [100, 200, 250, 500] }, // 1 to 5 m
  field: { stated: [1000, 2000, 2500, 5000], ratio: [1000, 2000, 2500, 5000] }, // 10 to 50 m
} as const;

const unitFor = (job: "points" | "corner", story: number): "m" | "km" => (job === "points" && POINT_STORIES[story].size === "big" ? "km" : "m");
const CM_PER = { m: 100, km: 100_000 } as const;

/** The real length for a measured drawing length (cm, to the mm), in the answer's unit. */
function realOf(cm: number, v: MapConstructionValues): number {
  const realCm = (Math.round(cm * 10) * v.per) / 10;
  return Math.round((realCm / CM_PER[v.unit]) * 1000) / 1000;
}
/** An exact fraction as the booklet writes a decimal, or "not exact". */
function decimal(f: Fraction): string {
  for (const dp of [0, 1, 2, 3]) {
    const x = (f.n * 10 ** dp) / f.d;
    if (Number.isInteger(x)) return num(x / 10 ** dp);
  }
  return "not exact";
}
const scaleText = (v: MapConstructionValues) => {
  if (v.ratio) return `Scale 1${NB}:${NB}${num(v.per)}.`;
  return v.unit === "km" ? `1 cm represents ${num(v.per / 100_000)} km.` : `1 cm represents ${num(v.per / 100)} m.`;
};

/* ---------- Geometry ---------- */

const sub = (a: P, b: P) => ({ x: a.x - b.x, y: a.y - b.y });
const len = (a: P) => Math.hypot(a.x, a.y);
/** Points job: the compass radius, half AB plus at least 6 mm to the half cm, and never under 2.5 cm. */
const pointRadius = (ab: number) => Math.max(MIN_RADIUS, Math.ceil((ab / 2 + 0.6) * 2) / 2);
/** Corner job: the first arc from A (3.2 cm, so the tool's crossing arcs, 0.8 of it at least, stay over 2.5 cm). */
const CORNER_RADIUS = 3.2;

/** Points job, with G at the origin and the line along y = 0. */
/** Which end of the line carries its name: from the values, independent of which side G is on. */
const nameAtLeft = (v: MapConstructionValues) => (Math.round(v.len * 10) + v.story) % 2 === 0;

function pointsRaw(v: MapConstructionValues) {
  const A = { x: v.len * Math.cos(rad(v.alpha)), y: v.len * Math.sin(rad(v.alpha)) };
  const B = { x: v.len * Math.cos(rad(v.beta)), y: v.len * Math.sin(rad(v.beta)) };
  const ab = len(sub(B, A)), r = pointRadius(ab);
  const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const h = Math.sqrt(Math.max(0, r * r - (ab / 2) ** 2));
  const n = { x: -(B.y - A.y) / ab, y: (B.x - A.x) / ab }; // AB turned a quarter anticlockwise: away from the line
  const up = n.y >= 0 ? n : { x: -n.x, y: -n.y };
  const high = { x: M.x + h * up.x, y: M.y + h * up.y }, low = { x: M.x - h * up.x, y: M.y - h * up.y };
  return { A, B, ab, r, high, low };
}

/** The tool's own numbers for the corner job's arcs: where the crossing arcs meet (Z) and their radius. */
function cornerArcs(v: MapConstructionValues) {
  const h = rad(v.angle / 2), r = CORNER_RADIUS, xy = 2 * r * Math.sin(h);
  const rc = Math.round(Math.max(xy * 0.75, r * 0.8, xy / 2 + 0.5) * 10) / 10;
  const az = r * Math.cos(h) + Math.sqrt(rc * rc - (xy / 2) ** 2);
  return { rc, az };
}
/** Corner job, by the angle bisector theorem: AP, BP and BD. */
function cornerLengths(v: MapConstructionValues) {
  const bd = Math.sqrt(v.ab * v.ab + v.ad * v.ad - 2 * v.ab * v.ad * Math.cos(rad(v.angle)));
  return { ap: (2 * v.ab * v.ad * Math.cos(rad(v.angle / 2))) / (v.ab + v.ad), bp: (bd * v.ab) / (v.ab + v.ad), bd };
}

type Spec = {
  widthCm: number; heightCm: number; grid: "none"; border: true;
  points: { id: string; x: number; y: number; label?: string; labelAt?: string; mark?: string; answer?: boolean }[];
  objects: unknown[];
  constructions: unknown[];
};

function pointsSpec(v: MapConstructionValues, help: Help): Spec {
  const s = POINT_STORIES[v.story];
  const { A, B, r, high, low } = pointsRaw(v);
  const arcRoom = 0.8;
  const xs = [A.x, B.x, high.x - arcRoom, high.x + arcRoom, low.x - arcRoom, low.x + arcRoom, -1, 1];
  // The line runs at least 7 cm, so it reads as a fence or road across the map, not a stub under the places.
  const spare = Math.max(0, 7 - (Math.max(...xs) - Math.min(...xs) + 0.8)) / 2;
  const lineL = Math.min(...xs) - 0.4 - spare, lineR = Math.max(...xs) + 0.4 + spare;
  const lineY = 0.8, dx = 0.3 - lineL;
  const top = Math.max(A.y, B.y, high.y + arcRoom);
  const at = (p: P) => ({ x: r2(p.x + dx), y: r2(p.y + lineY) });
  // The line's name sits under it at an end the values pick, not the end away from G, so it gives no hint where G
  // is (sign-off review); G's label goes on the other side of G from the name.
  const leftRoom = 0 - lineL, rightRoom = lineR;
  const wordX = nameAtLeft(v) ? lineL + 0.8 : lineR - 0.8;
  void leftRoom; void rightRoom;
  return {
    widthCm: r2(lineR - lineL + 0.6), heightCm: r2(top + lineY + 0.5), grid: "none", border: true,
    points: [
      { id: s.p[0], ...at(A), labelAt: A.x < B.x ? "nw" : "ne" },
      { id: s.p[1], ...at(B), labelAt: B.x <= A.x ? "nw" : "ne" },
      { id: "l1", ...at({ x: lineL, y: 0 }), label: "", mark: "none" },
      { id: "l2", ...at({ x: lineR, y: 0 }), label: "", mark: "none" },
      { id: "G", ...at({ x: 0, y: 0 }), label: s.q, labelAt: nameAtLeft(v) ? "se" : "sw", mark: "cross", answer: true },
    ],
    objects: [{ type: "segment", id: "line", from: "l1", to: "l2" }, { type: "text", x: r2(wordX + dx), y: 0.35, text: s.line }],
    constructions: [{ type: "perpendicular-bisector", a: s.p[0], b: s.p[1], radius: r, reach: "line", extend: 0.3, answer: true, ...(help === "aided" ? { firstStep: true } : {}) }],
  };
}

function cornerSpec(v: MapConstructionValues, help: Help): Spec {
  const sx = v.mirror ? -1 : 1;
  const A0 = { x: 0, y: 0 }, B0 = { x: sx * v.ab, y: 0 }, D0 = { x: sx * v.ad * Math.cos(rad(v.angle)), y: v.ad * Math.sin(rad(v.angle)) };
  const { ap } = cornerLengths(v);
  const { az } = cornerArcs(v);
  const u = { x: sx * Math.cos(rad(v.angle / 2)), y: Math.sin(rad(v.angle / 2)) };
  const P0 = { x: ap * u.x, y: ap * u.y };
  const Z0 = { x: az * u.x, y: az * u.y };
  const pad = 0.6;
  const xs = [A0.x, B0.x, D0.x, Z0.x - 0.8, Z0.x + 0.8], ys = [0, D0.y, Z0.y + 0.8];
  const dx = pad - Math.min(...xs), dy = pad - Math.min(...ys);
  const at = (p: P) => ({ x: r2(p.x + dx), y: r2(p.y + dy) });
  const reach = az < ap; // the crossing arcs meet inside the corner: run the line on to the fence
  return {
    widthCm: r2(Math.max(...xs) - Math.min(...xs) + 2 * pad), heightCm: r2(Math.max(...ys) - Math.min(...ys) + 2 * pad), grid: "none", border: true,
    points: [
      { id: "A", ...at(A0), labelAt: v.mirror ? "se" : "sw" },
      { id: "B", ...at(B0), labelAt: v.mirror ? "sw" : "se" },
      { id: "D", ...at(D0), labelAt: "n" },
      { id: "P", ...at(P0), labelAt: v.mirror ? "sw" : "se", mark: "cross", answer: true }, // in the gap between the bisector and BD on the B side, clear of the line (sign-off review)
    ],
    objects: [{ type: "segment", from: "A", to: "B" }, { type: "segment", from: "A", to: "D" }, { type: "segment", id: "fence", from: "B", to: "D" }],
    constructions: [{ type: "angle-bisector", at: "A", from: "B", to: "D", radius: CORNER_RADIUS, ...(reach ? { reach: "fence" } : { extend: 0.3 }), answer: true, ...(help === "aided" ? { firstStep: true } : {}) }],
  };
}

const specOf = (v: MapConstructionValues, help: Help = "none") => (v.job === "points" ? pointsSpec(v, help) : cornerSpec(v, help));

/** The drawing's printed width in mm (the wider copy, with and without the first step) and its shortest arc, by the tool. */
function printed(v: MapConstructionValues) {
  let width = 0, radius = Infinity;
  for (const help of ["none", "aided"] as const) {
    const e = createConstruction({ spec: specOf(v, help) });
    for (const o of e.document.objects) if (o.type === "arc") radius = Math.min(radius, (o as { radius: number }).radius);
    width = Math.max(width, constructionLayout(e, "pupil").width, constructionLayout(e, "answer").width);
  }
  return { width, radius };
}

/** The length the question asks pupils to measure, cm, from the values (not rounded). */
function measured(v: MapConstructionValues): number {
  if (v.job === "points") return v.len;
  const { ap, bp } = cornerLengths(v);
  return v.ask === "AP" ? ap : bp;
}

/* ---------- The family ---------- */

export const mapConstructions: QuestionFamily<MapConstructionValues> = {
  id: ID,
  // 13 Dec 2026 (GM8 audit): GM8.06 stage 2, a bisector on a map or plan, then a real distance from a measurement.
  version: 1,
  objective: "GM8.06",
  title: "Constructions on a map or plan",
  columns: 2,
  levels: [
    { level: 1, name: "Equidistant from two points", adds: "Construct the perpendicular bisector of two places on a map, mark where it meets a fence, road or railway, and work out a real distance." },
    { level: 2, name: "Equidistant from two sides", adds: "Bisect the angle at a field corner to meet the fence at P, then work out the real length AP or BP." },
    { level: 3, name: "Ratio scale", adds: "Either job with a scale 1 : n, so pupils change cm to m or km themselves." },
  ],

  draw(r, level) {
    // Level 3: points draws keep the rules less often than corner draws, so they are drawn more often, for about half each.
    const job = level === 1 ? "points" : level === 2 ? "corner" : r.chance(0.65) ? "points" : "corner";
    const ratio = level === 3;
    if (job === "points") {
      const story = r.int(0, POINT_STORIES.length - 1);
      const pers = POINT_PER[POINT_STORIES[story].size];
      // The bisector meets the line at angle `meet`; the places sit `spread` either side of it, seen from G.
      const meet = 5 * r.int(11, 25), spread = 5 * r.int(5, 10);
      const alpha = meet + spread, beta = meet - spread;
      return {
        job, story, per: r.pick(ratio ? pers.ratio : pers.stated), ratio, unit: unitFor(job, story),
        len: r.int(30, 55) / 10, alpha, beta, ab: 0, ad: 0, angle: 0, ask: "AP", mirror: false,
      };
    }
    const story = r.int(0, CORNER_STORIES.length - 1);
    const pers = CORNER_PER[CORNER_STORIES[story].size];
    return {
      job, story, per: r.pick(ratio ? pers.ratio : pers.stated), ratio, unit: "m",
      len: 0, alpha: 0, beta: 0, ab: r.int(55, 70) / 10, ad: r.int(40, 60) / 10, angle: 2 * r.int(20, 55),
      ask: r.chance(0.7) ? "AP" : "BP", mirror: r.chance(0.35),
    };
  },

  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && (v.job !== "points" || v.ratio)) out.push("Level 1 is two places with a \"1 cm represents\" scale.");
    if (level === 2 && (v.job !== "corner" || v.ratio)) out.push("Level 2 is a corner with a \"1 cm represents\" scale.");
    if (level === 3 && !v.ratio) out.push("Level 3 uses a ratio scale.");
    if (v.unit !== unitFor(v.job, v.story)) out.push("The unit belongs to the story.");
    if (v.job === "points") {
      if (v.alpha <= v.beta) out.push("The first place is left of the second.");
      const { A, B, ab, r, low, high } = pointsRaw(v);
      {
        // The line's name stays clear of G and its label (G's label sits on the side away from the name).
        const sp = pointsSpec(v, "none") as unknown as { points: { id: string; x: number }[]; objects: { type: string; x?: number }[] };
        const g = sp.points.find((q) => q.id === "G")!.x, word = sp.objects.find((o) => o.type === "text")!.x!;
        if (Math.abs(g - word) < 2) out.push("The line's name is at least 2 cm from G, clear of G's label.");
      }
      if (ab < 4 || ab > 7) out.push("The two places are 4 to 7 cm apart (N43: at least 40 mm).");
      // The bisector meets the line at (alpha + beta) / 2: not so slanted that the crossing is hard to see.
      const meet = (v.alpha + v.beta) / 2;
      if (meet < 55 || meet > 125) out.push("The bisector meets the line at 55° to 125°, so the crossing is clear.");
      if (Math.min(A.y, B.y) < 1.5) out.push("Both places are at least 1.5 cm from the line.");
      if (low.y < 0.5) out.push("The lower arcs cross at least 5 mm short of the line.");
      if (Math.max(A.y, B.y, high.y + 0.8) > 5.6) out.push("The drawing is at most 6.9 cm tall, so the card fits beside another.");
      if (r <= ab / 2 + 0.4) out.push("The compass radius is well over half AB, so the arcs cross cleanly.");
    } else {
      if (v.ab < 5.5 || v.ab > 7 || v.ad < 4 || v.ad > 6) out.push("AB is 5.5 to 7 cm and AD 4 to 6 cm (N43: 55 mm and 40 mm).");
      if (v.angle < 40 || v.angle > 110 || v.angle % 2) out.push("Angle BAD is an even 40° to 110°.");
      const { ap, bp, bd } = cornerLengths(v);
      const sideB = (Math.acos((v.ab * v.ab + bd * bd - v.ad * v.ad) / (2 * v.ab * bd)) * 180) / Math.PI;
      if (sideB < 30 || 180 - v.angle - sideB < 30) out.push("Angles B and D are at least 30°, so P sits clear of both corners.");
      if (ap < 3 || bp < 2 || bd - bp < 2) out.push("AP is at least 3 cm and P is at least 2 cm from B and D.");
      if (Math.abs(CORNER_RADIUS - ap) < 0.4) out.push("The first arc from A passes at least 4 mm from P, clear of P's label.");
      if (Math.abs(cornerArcs(v).az - ap) < 0.9) out.push("The crossing arcs meet at least 9 mm from the fence, so they do not hide P or its label.");
      if (cornerSpec(v, "none").heightCm > 6.6) out.push("The drawing is at most 6.6 cm tall, so the card fits beside another.");
      if (v.ad < CORNER_RADIUS + 0.6) out.push("The first arc crosses AD at least 6 mm before D.");
    }
    const m = measured(v);
    if (Math.abs(mm(m) - m) > 0.03) out.push("The length measured is within 0.3 mm of a whole mm, so a ruler reads it cleanly.");
    const real = realOf(m, v);
    if (v.unit === "m" && (real < 5 || real > 1500 || !Number.isInteger(real * 10))) out.push("The real length is 5 m to 1500 m, to at most 0.1 m.");
    if (v.unit === "km" && (real < 1 || real > 60 || !Number.isInteger(Math.round(real * 1000) / 10))) out.push("The real length is 1 to 60 km, to at most 0.01 km.");
    if (!out.length) {
      const { width, radius } = printed(v);
      if (width > COLUMN_DRAWING_MM) out.push(`The drawing fits a booklet column on both copies (at most ${COLUMN_DRAWING_MM} mm wide).`);
      if (radius < MIN_RADIUS) out.push("Every compass arc is at least 2.5 cm.");
    }
    return out;
  },

  // The length on the drawing (from the values: G is len from both places; AP or BP by the angle bisector theorem),
  // then the real length with the scale.
  answer(v) {
    const m = mm(measured(v));
    return `${m.toFixed(1)} cm on the drawing; ${num(realOf(m, v))} ${v.unit}`;
  },

  // A second way, from the drawing's own (rounded) coordinates: G solved as the point of the line equally far from the
  // two places; P as where the line from A along the sum of unit vectors AB and AD crosses BD. The real length in exact
  // fractions: cm on the drawing times the scale, then 100 cm to a metre and 1000 m to a kilometre.
  check(v) {
    const spec = specOf(v);
    const pt = (id: string) => spec.points.find((p) => p.id === id)!;
    let cm: number;
    if (v.job === "points") {
      const s = POINT_STORIES[v.story];
      const A = pt(s.p[0]), B = pt(s.p[1]), y0 = pt("l1").y;
      // |G - A|² = |G - B|² with G = (x, y0): linear in x.
      const x = (B.x * B.x + B.y * B.y - A.x * A.x - A.y * A.y - 2 * y0 * (B.y - A.y)) / (2 * (B.x - A.x));
      cm = Math.hypot(x - A.x, y0 - A.y);
    } else {
      const A = pt("A"), B = pt("B"), D = pt("D");
      const ub = sub(B, A), ud = sub(D, A);
      const w = { x: ub.x / len(ub) + ud.x / len(ud), y: ub.y / len(ub) + ud.y / len(ud) };
      const bd = sub(D, B);
      // A + t w = B + s (D - B): solve by cross products.
      const den = w.x * bd.y - w.y * bd.x;
      const s = ((A.x - B.x) * w.y - (A.y - B.y) * w.x) / -den;
      const Pp = { x: B.x + s * bd.x, y: B.y + s * bd.y };
      cm = v.ask === "AP" ? len(sub(Pp, A)) : len(sub(Pp, B));
    }
    const m = mm(cm);
    const drawn = frac(Math.round(m * 10), 10);
    const metres = div(mul(drawn, frac(v.per)), frac(100));
    const real = v.unit === "m" ? metres : div(metres, frac(1000));
    return `${m.toFixed(1)} cm on the drawing; ${decimal(real)} ${v.unit}`;
  },

  key: (v) => [v.job, v.story, v.per, v.ratio ? "r" : "s", v.len, v.alpha, v.beta, v.ab, v.ad, v.angle, v.ask, v.mirror ? "m" : ""].join("|"),
  features: (v) => ({ job: v.job, unit: v.unit, scale: v.ratio ? "ratio" : "stated", story: v.story, ask: v.job === "corner" ? v.ask : "PG", side: v.mirror ? "right" : "left" }),
  checkTemplate: (template) => void helpOf(template),

  card(v, template) {
    const help = helpOf(template);
    const aided = help === "aided";
    const m = mm(measured(v));
    const real = realOf(m, v);
    const inUnit = v.ratio ? [text(`Give your answer in ${v.unit === "m" ? "metres" : "kilometres"}.`)] : [];
    const lines = [
      ...(v.ratio ? [working(8)] : []),
      answerLine(m.toFixed(1), "cm", "On the drawing:"),
      answerLine(num(real), v.unit, "In real life:"),
    ];
    const part = (t: string, items: unknown[]) => ({ type: "part", text: t, items }) as unknown as ReturnType<typeof text>;
    if (v.job === "points") {
      const s = POINT_STORIES[v.story];
      const radius = pointRadius(pointsRaw(v).ab);
      return card([
        text(`${scaleText(v)} ${s.what} *${s.q}* is on the ${s.line}, equidistant from ${s.places} *${s.p[0]}*${NB}and${NB}*${s.p[1]}*.${aided ? ` The arcs from *${s.p[0]}* are drawn with radius ${num(radius)} cm.` : ""}`),
        diagram("construction", specOf(v, help)),
        part(`Use a ruler and compasses to construct the perpendicular bisector of *${s.p[0]}${s.p[1]}*. Mark *${s.q}* on the ${s.line}.`, []),
        part(`Work out the real distance from *${s.q}* to *${s.p[0]}*.`, [...inUnit, ...lines]),
      ]);
    }
    const s = CORNER_STORIES[v.story];
    const ask = v.ask === "AP" ? `Work out the real length of the ${s.path.slice(2).toLowerCase()}.` : "Work out the real distance from *B* to *P*.";
    return card([
      text(`${scaleText(v)} ${s.path} goes from *A* to the ${s.line} *BD*. It is equidistant from the ${s.sides} *AB*${NB}and${NB}*AD*.${aided ? " The first arc from *A* is drawn: it crosses the sides at *X* and *Y*." : ""}`),
      diagram("construction", specOf(v, help)),
      part(`Use a ruler and compasses to construct the bisector of angle *A*. Mark *P*, where it meets the ${s.line}.`, []),
      part(ask, [...inUnit, ...lines]),
    ]);
  },
};
