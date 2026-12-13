/**
 * Question families for bearings (GM8.10 to GM8.12). Drawings use the construction tool's spec form, at true size,
 * so a pupil's protractor reads the bearing; answers sit only on the answers copy.
 *
 * gm8.10-measure-bearing  Measure the bearing of B from A. Levels: 1 east of north-south (under 180°), 2 west of it
 *                         (over 180°), 3 the bearing of A from B with north lines at both points.
 * gm8.11-back-bearing     The bearing of B from A is 070°: work out the bearing of A from B. Levels: 1 under 180°,
 *                         2 over 180°.
 * gm8.10-draw-bearing     Draw a line from A on a given bearing (no distance, no scale). Levels: 1 under 180°
 *                         (measure clockwise), 2 over 180° (take from 360° and measure anticlockwise, or past 180°).
 * gm8.12-bearing-drawing  Scale drawing: mark B a given distance away on a given bearing. Levels: 1 a 1 cm to 1 km
 *                         scale, 2 a scale such as 1 cm to 2 km.
 */
import type { QuestionFamily } from "../engine/family";
import { bearingOf } from "../../../construction-core/src/index";
import { answerLine, card, diagram, num, text, threeFigure, working } from "./gm8-helpers";

const rad = (d: number) => (d * Math.PI) / 180;
const r2 = (x: number) => Math.round(x * 100) / 100;
const toward = (b: number, d: number) => ({ x: d * Math.sin(rad(b)), y: d * Math.cos(rad(b)) });
/** The bearing measured back from coordinates, as a second way to the answer. */
const measured = (from: { x: number; y: number }, to: { x: number; y: number }) => threeFigure(bearingOf(from, to));

const NORTH = 4; // cm, each north line: the shorter arm, at least 40 mm for Years 8 and 9 (N43)
const MARGIN = 1.1; // cm round the drawing, room for labels

/** Places points (and north lines above `norths`) in a drawing just big enough, with a margin. */
function frame(points: Record<string, { x: number; y: number }>, norths: string[]) {
  const xs = Object.values(points).map((p) => p.x), ys = [...Object.values(points).map((p) => p.y), ...norths.map((n) => points[n].y + NORTH)];
  const dx = MARGIN - Math.min(...xs), dy = MARGIN - Math.min(...ys);
  const at = Object.fromEntries(Object.entries(points).map(([k, p]) => [k, { x: r2(p.x + dx), y: r2(p.y + dy) }]));
  return { at, widthCm: r2(Math.max(...xs) - Math.min(...xs) + 2 * MARGIN), heightCm: r2(Math.max(...ys) - Math.min(...ys) + 2 * MARGIN) };
}

/* ---------- GM8.10 Measure a bearing ---------- */

export type MeasureValues = { bearing: number; length: number; from: "A" | "B" };

export const measureBearing: QuestionFamily<MeasureValues> = {
  id: "gm8.10-measure-bearing",
  version: 2, // 9 Dec: values a seed makes changed (N43 lengths 5.5-6 cm, no bearings within 15° of north)
  objective: "GM8.10",
  title: "Measure a bearing",
  levels: [
    { level: 1, name: "Under 180°", adds: "B is east of the north line at A, so the protractor reads the bearing straight off." },
    { level: 2, name: "Over 180°", adds: "B is west of the north line: pupils measure the angle anticlockwise from north and take it from 360°, or measure from south and add 180°." },
    { level: 3, name: "From the other end", adds: "The bearing of A from B, measured at B with its own north line." },
  ],

  draw: (r, level) => ({ bearing: 5 * r.int(1, 71), length: r.pick([5.5, 6]), from: level === 3 ? "B" : "A" }),

  problems(v, level) {
    const out: string[] = [];
    if (v.bearing % 90 === 0) out.push("A bearing on a compass point (north, east, south, west) needs no protractor.");
    if (v.bearing % 45 === 0) out.push("NE, SE, SW and NW bearings are too easy to guess.");
    if (level === 1 && v.bearing > 180) out.push("Level 1 bearings are under 180°.");
    if (level === 2 && v.bearing < 180) out.push("Level 2 bearings are over 180°.");
    if (level === 3 && v.from !== "B") out.push("Level 3 asks for the bearing of A from B.");
    const offNorth = (b: number) => Math.min(b % 360, 360 - (b % 360));
    if (offNorth(v.bearing) < 15) out.push("AB within 15° of north lies on the north line at A: too hard to read.");
    if (v.from === "B" && offNorth(v.bearing + 180) < 15) out.push("BA within 15° of north lies on the north line at B: too hard to read.");
    return out;
  },

  // The bearing asked for: of B from A, or of A from B (the back bearing).
  answer: (v) => `${threeFigure(v.from === "A" ? v.bearing : v.bearing + 180)}°`,
  check(v) {
    const B = toward(v.bearing, v.length);
    return `${v.from === "A" ? measured({ x: 0, y: 0 }, B) : measured(B, { x: 0, y: 0 })}°`;
  },

  key: (v) => `${v.bearing}|${v.length}|${v.from}`,
  features: (v) => ({ quarter: Math.floor(v.bearing / 90), from: v.from }),

  card(v) {
    const { at, widthCm, heightCm } = frame({ A: { x: 0, y: 0 }, B: toward(v.bearing, v.length) }, v.from === "A" ? ["A"] : ["A", "B"]);
    const norths = (v.from === "A" ? ["A"] : ["A", "B"]).map((p) => ({ type: "north", at: p, length: NORTH }));
    const ask = v.from === "A" ? "Measure the bearing of *B* from *A*." : "Measure the bearing of *A* from *B*.";
    return card([
      text(ask),
      diagram("construction", {
        widthCm, heightCm, grid: "none", border: false,
        points: [{ id: "A", ...at.A }, { id: "B", ...at.B }],
        objects: [{ type: "segment", from: "A", to: "B" }, ...norths],
      }),
      ...(v.bearing > 180 !== (v.from === "B") ? [working(10)] : []),
      answerLine(threeFigure(v.from === "A" ? v.bearing : v.bearing + 180), "°"),
    ]);
  },
};

/* ---------- GM8.11 Back bearings ---------- */

export type BackValues = { bearing: number };

export const backBearing: QuestionFamily<BackValues> = {
  id: "gm8.11-back-bearing",
  version: 1,
  objective: "GM8.11",
  title: "Work out a back bearing",
  levels: [
    { level: 1, name: "Under 180°", adds: "The bearing given is under 180°, so pupils add 180°." },
    { level: 2, name: "Over 180°", adds: "The bearing given is over 180°, so pupils subtract 180°." },
  ],
  draw: (r) => ({ bearing: r.int(5, 355) }),
  problems(v, level) {
    const out: string[] = [];
    if (v.bearing % 90 === 0) out.push("Compass-point bearings are too easy.");
    if (level === 1 && v.bearing >= 180) out.push("Level 1 bearings are under 180°.");
    if (level === 2 && v.bearing <= 180) out.push("Level 2 bearings are over 180°.");
    if (v.bearing > 100 && v.bearing % 5 !== 0 && v.bearing % 2 !== 0) out.push("Bearings over 100° are even or multiples of 5.");
    return out;
  },
  answer: (v) => `${threeFigure(v.bearing < 180 ? v.bearing + 180 : v.bearing - 180)}°`,
  // A second way: put B on the bearing from A, then measure the bearing back from B.
  check: (v) => `${measured(toward(v.bearing, 5), { x: 0, y: 0 })}°`,
  key: (v) => String(v.bearing),
  features: (v) => ({ quarter: Math.floor(v.bearing / 90), tens: v.bearing % 10 === 0 ? "tens" : v.bearing % 5 === 0 ? "fives" : "other" }),
  // A template with a sketch (GM8.11's Q1: alternate angles between the north lines) gets the sketch form: angle x at B,
  // its reason, then the bearing back. A text-only template keeps the plain form.
  card(v, template) {
    if (template?.items.some((i) => i.type === "diagram")) return backSketchCard(v);
    return card([
      text(`The bearing of *B* from *A* is ${threeFigure(v.bearing)}°.`),
      text("Work out the bearing of *A* from *B*."),
      working(14),
      answerLine(threeFigure(v.bearing < 180 ? v.bearing + 180 : v.bearing - 180), "°"),
    ]);
  },
};

const SKETCH = { ab: 2.6, north: 1.5, south: 1.2, margin: 0.55 }; // cm: a small sketch beside the question, as GM8.11's Q1
/** The sketch form of a back bearing: north lines at A and B, the angle at A marked, and x from south at B to A. */
function backSketchCard(v: BackValues) {
  // Within 20° of north or south the marked angles are slivers the labels cannot sit in: draw again.
  const off = Math.min(v.bearing % 180, 180 - (v.bearing % 180));
  if (off < 20) throw new Error("A bearing within 20° of north or south makes the sketch's angles too thin to label.");
  const B = toward(v.bearing, SKETCH.ab);
  const pts = { A: { x: 0, y: 0 }, B, sB: { x: B.x, y: B.y - SKETCH.south } };
  const xs = Object.values(pts).map((p) => p.x), ys = [...Object.values(pts).map((p) => p.y), SKETCH.north, B.y + SKETCH.north];
  const dx = SKETCH.margin - Math.min(...xs), dy = SKETCH.margin - Math.min(...ys);
  const at = (p: { x: number; y: number }) => ({ x: r2(p.x + dx), y: r2(p.y + dy) });
  // The angle between north at A and AB (the bearing, or 360° take away it), equal to x by alternate angles.
  const x = v.bearing < 180 ? v.bearing : 360 - v.bearing;
  const back = threeFigure(v.bearing < 180 ? v.bearing + 180 : v.bearing - 180);
  const part = (t: string, items: unknown[]) => ({ type: "part", text: t, items }) as unknown as ReturnType<typeof text>;
  return card([
    text(`The bearing of *B* from *A* is ${threeFigure(v.bearing)}°.`),
    { ...diagram("construction", {
      // A steep AB is narrow: the tool's least width is 2 cm.
      widthCm: r2(Math.max(2.4, Math.max(...xs) - Math.min(...xs) + 2 * SKETCH.margin)),
      heightCm: r2(Math.max(...ys) - Math.min(...ys) + 2 * SKETCH.margin),
      grid: "none", border: false, notAccurate: true,
      points: [{ id: "A", ...at(pts.A) }, { id: "B", ...at(pts.B) }, { id: "sB", ...at(pts.sB), label: "", mark: "none" }],
      objects: [
        { type: "north", id: "nA", at: "A", length: SKETCH.north },
        { type: "north", id: "nB", at: "B", length: SKETCH.north },
        { type: "segment", from: "B", to: "sB", dash: true },
        { type: "segment", from: "A", to: "B" },
        { type: "angle", at: "A", from: "nA", to: "B", label: `${x}°` },
        { type: "angle", at: "B", from: "sB", to: "A", label: "x" },
      ],
    }), beside: true } as ReturnType<typeof text>,
    part("Write down the size of angle *x*.", [answerLine(String(x), "°", "*x* =")]),
    part("Give a reason for your answer.", [{ type: "answerLine", prefix: "", suffix: "", answer: "Alternate angles are equal.", inline: false }]),
    part("Work out the bearing of *A* from *B*.", [working(8), answerLine(back, "°")]),
  ]);
}

/* ---------- GM8.12 Bearings scale drawing ---------- */

export type DrawingValues = { bearing: number; km: number; perCm: number; story: number };

// Each story with the distances (km) it can believably cover.
const STORIES = [
  ["A ship sails", "from port *A*", 5, 50],
  ["A plane flies", "from airport *A*", 20, 50],
  ["A walker goes", "from camp *A*", 2, 18],
  ["A drone flies", "from base *A*", 2, 10],
] as const;
const DRAWN = [5.5, 6] as const; // cm drawn from A to B: the longer arm, at least 55 mm (N43, Years 8 and 9)
const BOX_ROOM = 0.8; // cm beyond the longest drawing on every side, room for the cross and its label

export const bearingDrawing: QuestionFamily<DrawingValues> = {
  id: "gm8.12-bearing-drawing",
  version: 2, // 9 Dec: values a seed makes changed (drawn length 5.5-6 cm, story distance ranges)
  columns: 1, // the square box round A is about 13 cm wide
  objective: "GM8.12",
  title: "Draw a bearing to scale",
  levels: [
    { level: 1, name: "1 cm to 1 km", adds: "The scale is 1 cm to 1 km, so the km are the cm to draw." },
    { level: 2, name: "Other scales", adds: "A scale such as 1 cm to 2 km: pupils divide to find the length to draw." },
  ],
  draw: (r, level) => {
    const perCm = level === 1 ? 1 : r.pick([2, 3, 4, 5, 10]);
    return { bearing: 5 * r.int(1, 71), km: perCm * r.pick(DRAWN), perCm, story: r.int(0, 3) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.bearing % 90 === 0) out.push("Compass-point bearings need no protractor.");
    if ((level === 1) !== (v.perCm === 1)) out.push(level === 1 ? "Level 1 uses 1 cm to 1 km." : "Level 2 uses another scale.");
    if (!Number.isInteger(v.km * 2)) out.push("The distance is whole or half km.");
    const [who, , least, most] = STORIES[v.story];
    if (v.km < least || v.km > most) out.push(`${who} between ${least} and ${most} km.`);
    return out;
  },
  answer: (v) => `B ${num(v.km / v.perCm)} cm from A on ${threeFigure(v.bearing)}°`,
  // A second way: count the scale's steps (1 cm for every perCm km) half a cm at a time, and measure the bearing back
  // from B's coordinates.
  check(v) {
    let cm = 0;
    while ((cm + 0.5) * v.perCm <= v.km + 1e-9) cm += 0.5;
    const exact = cm * v.perCm === v.km;
    const B = toward(v.bearing, cm);
    return `B ${exact ? num(cm) : "not exact"} cm from A on ${measured({ x: 0, y: 0 }, B)}°`;
  },
  key: (v) => `${v.bearing}|${v.km}|${v.perCm}`,
  features: (v) => ({ quarter: Math.floor(v.bearing / 90), perCm: v.perCm, story: v.story }),
  card(v) {
    const [who, where] = STORIES[v.story];
    const scale = v.perCm === 1 ? "1 cm represents 1 km" : `1 cm represents ${v.perCm} km`;
    // A sits in the middle of a square with room for B on any bearing, so the box gives no hint where B goes.
    const side = r2(2 * (DRAWN[1] + BOX_ROOM));
    const at = { A: { x: side / 2, y: side / 2 } }, widthCm = side, heightCm = side;
    return card([
      text(`${who} ${num(v.km)} km ${where} on a bearing of ${threeFigure(v.bearing)}°. It stops at *B*.`),
      text(`Scale: ${scale}. Mark *B* with a cross.`),
      diagram("construction", {
        widthCm, heightCm, grid: "none", border: true,
        points: [{ id: "A", ...at.A }],
        objects: [{ type: "north", at: "A", length: NORTH }],
        constructions: [{ type: "point-by-bearing", id: "B", from: "A", bearing: v.bearing, distance: v.km / v.perCm, answer: true }],
      }),
    ]);
  },
};

/* ---------- GM8.10 Draw a line on a bearing ---------- */

export type LineValues = { bearing: number; point: string };
const LINE_CM = 6; // the drawn line: the longer arm, at least 55 mm (N43, Years 8 and 9)
const LINE_POINTS = ["A", "B", "C", "D", "P", "Q"] as const;

export const drawBearing: QuestionFamily<LineValues> = {
  id: "gm8.10-draw-bearing",
  // 13 Dec 2026 (GM8 audit): GM8.10's stage 2, "Draw a line from A on a bearing of 040°", as the first step of Edexcel's
  // locate-by-bearings questions; the answers copy draws the line 6 cm long.
  version: 1,
  columns: 1, // A sits in the middle of a square about 13.6 cm wide, so the box gives no hint which way the line goes
  objective: "GM8.10",
  title: "Draw a line on a bearing",
  levels: [
    { level: 1, name: "Under 180°", adds: "The bearing is under 180°: put 0° on the north line and measure clockwise." },
    { level: 2, name: "Over 180°", adds: "The bearing is over 180°: measure 360° take away the bearing anticlockwise, or 180° past south." },
  ],
  draw: (r, level) => ({ bearing: 5 * (level === 1 ? r.int(1, 35) : r.int(37, 71)), point: r.pick(LINE_POINTS) }),
  problems(v, level) {
    const out: string[] = [];
    if (v.bearing % 90 === 0) out.push("Compass-point bearings need no protractor.");
    if (v.bearing % 5) out.push("The bearing is a multiple of 5°.");
    if ((level === 1) !== v.bearing < 180) out.push(level === 1 ? "Level 1 bearings are under 180°." : "Level 2 bearings are over 180°.");
    return out;
  },
  answer: (v) => `line from ${v.point} on ${threeFigure(v.bearing)}°`,
  // A second way: the bearing measured back from the end of the drawn line.
  check: (v) => `line from ${v.point} on ${measured({ x: 0, y: 0 }, toward(v.bearing, LINE_CM))}°`,
  key: (v) => String(v.bearing),
  features: (v) => ({ quarter: Math.floor(v.bearing / 90), point: v.point }),
  card(v) {
    const side = r2(2 * (LINE_CM + BOX_ROOM));
    const A = { x: side / 2, y: side / 2 }, end = toward(v.bearing, LINE_CM);
    return card([
      text(`Draw a line from *${v.point}* on a bearing of ${threeFigure(v.bearing)}°.`),
      diagram("construction", {
        widthCm: side, heightCm: side, grid: "none", border: true,
        points: [{ id: "A", label: v.point, ...A }, { id: "E", label: "", mark: "none", x: r2(A.x + end.x), y: r2(A.y + end.y) }],
        objects: [{ type: "north", at: "A", length: NORTH }, { type: "segment", from: "A", to: "E", answer: true }],
      }),
    ]);
  },
};
