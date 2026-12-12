/**
 * Question families for bearing problems (GM8.11, GM8.12, GM8.13). Drawings are the construction tool's.
 *
 * gm8.12-two-leg-route      Draw two legs to scale, then measure the distance and bearing back from the start.
 *                           Levels: 1 scale 1 cm to 1 km, 2 another scale.
 * gm8.13-bearing-angles     Work out a bearing or an angle from a sketch that is not accurately drawn, with
 *                           parallel north lines: 1 bearing back, 2 from an angle anticlockwise from north, 3 from the
 *                           angle at B (co-interior), 4 an angle in a triangle of bearings, 5 a bearing from an angle
 *                           in the triangle.
 * gm8.13-locate-by-bearings Mark the point where two bearing lines cross, then measure a distance. Levels: 1 the
 *                           point is north of AB, 2 the point is south of AB.
 */
import type { QuestionFamily } from "../engine/family";
import { bearingOf } from "../../../construction-core/src/index";
import { answerLine, card, diagram, num, text, threeFigure, working } from "./gm8-helpers";

const rad = (d: number) => (d * Math.PI) / 180;
const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const toward = (b: number, d: number) => ({ x: d * Math.sin(rad(b)), y: d * Math.cos(rad(b)) });
const norm = (b: number) => ((b % 360) + 360) % 360;
type P = { x: number; y: number };
const NORTH = 4; // cm, the shorter arm (N43, Years 8 and 9)

/** Points moved into a drawing with its own margins on each side (seeded, so the box does not mark the answer). */
function frame(points: Record<string, P>, extra: P[], margins: [number, number, number, number]) {
  const all = [...Object.values(points), ...extra];
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const [left, right, bottom, top] = margins;
  const dx = left - Math.min(...xs), dy = bottom - Math.min(...ys);
  const at = Object.fromEntries(Object.entries(points).map(([k, p]) => [k, { x: r2(p.x + dx), y: r2(p.y + dy) }]));
  return { at, widthCm: r2(Math.max(...xs) - Math.min(...xs) + left + right), heightCm: r2(Math.max(...ys) - Math.min(...ys) + bottom + top) };
}

/* ---------- GM8.12 Two-leg route ---------- */

/** back: the bearing asked for, of C from A ("fromA") or of A from C, the way back to the start ("toA"). */
export type RouteValues = { b1: number; d1: number; b2: number; d2: number; perCm: number; story: number; back: "fromA" | "toA"; m: [number, number, number, number] };

const ROUTES = [
  ["A ship sails", "from port *A*", "ship"],
  ["A hiker walks", "from camp *A*", "hiker"],
  ["A boat sails", "from harbour *A*", "boat"],
  ["A drone flies", "from base *A*", "drone"],
] as const;

export const twoLegRoute: QuestionFamily<RouteValues> = {
  id: "gm8.12-two-leg-route",
  // v2 (12 Dec 2026, GM8 gaps): some questions ask the way back to the start (the bearing of A from C, as the GM8.12
  // worked example and Edexcel's "back to the start" form), and the answers copy draws the north line at B (and at C
  // for the way back) that the second bearing, and the bearing back, are measured from.
  version: 2,
  objective: "GM8.12",
  title: "Draw a two-leg route to scale and measure back",
  columns: 1,
  levels: [
    { level: 1, name: "1 cm to 1 km", adds: "Two legs at 1 cm to 1 km; pupils measure the distance and the bearing of C from A, or of A from C (the way back)." },
    { level: 2, name: "Other scales", adds: "A scale such as 1 cm to 2 km, so pupils divide before drawing and multiply after measuring." },
  ],
  draw: (r, level) => {
    const perCm = level === 1 ? 1 : r.pick([2, 3, 5]);
    return {
      b1: 5 * r.int(2, 70), d1: perCm * r.pick([4, 4.5, 5, 5.5]), b2: 5 * r.int(2, 70), d2: perCm * r.pick([3, 3.5, 4, 4.5]),
      perCm, story: r.int(0, 3), back: r.chance(0.4) ? "toA" : "fromA",
      m: [1 + 0.5 * r.int(0, 5), 1 + 0.5 * r.int(0, 5), 1 + 0.5 * r.int(0, 5), 1 + 0.5 * r.int(0, 5)],
    };
  },
  problems(v, level) {
    const out: string[] = [];
    if ((level === 1) !== (v.perCm === 1)) out.push(level === 1 ? "Level 1 uses 1 cm to 1 km." : "Level 2 uses another scale.");
    // Believable distances (sign-off review): legs of 15 km or more are for ships and boats, not hikers or drones.
    if (v.perCm === 5 && ROUTES[v.story][2] !== "ship" && ROUTES[v.story][2] !== "boat") out.push("Hikers and drones go at most 3 km to the centimetre.");
    const turn = Math.abs(norm(v.b2 - v.b1 + 180) - 180);
    if (turn < 40 || turn > 150) out.push("The route turns by 40° to 150°, so C is clearly off the first line and not back near A.");
    if (v.b1 % 90 === 0 || v.b2 % 90 === 0) out.push("Bearings are not compass points.");
    const { dist } = back(v);
    if (dist < 3 * v.perCm) out.push("C is at least 3 cm (drawn) from A.");
    const { bearing } = back(v);
    if (bearing < 6 || bearing > 354 || Math.abs(bearing - 180) < 6) out.push("The bearing asked for is not within 6° of north, so a small misreading does not wrap past 360°.");
    const { widthCm, heightCm } = routeDrawing(v);
    if (widthCm > 16.5 || heightCm > 11) out.push("The drawing fits one card across (16.5 by 11 cm).");
    return out;
  },
  answer: (v) => {
    const { dist, bearing } = back(v);
    return `${num(dist)} km on a bearing of ${threeFigure(v.back === "toA" ? bearing + 180 : bearing)}°`;
  },
  // A second way: the cosine rule for the distance AC and again for the angle at A, added to the first bearing.
  check(v) {
    const a = v.d1, c = v.d2;
    const turnAtB = 180 - Math.abs(norm(v.b2 - v.b1 + 180) - 180); // the angle ABC inside the triangle
    const ac = Math.sqrt(a * a + c * c - 2 * a * c * Math.cos(rad(turnAtB)));
    const angleA = (Math.acos((a * a + ac * ac - c * c) / (2 * a * ac)) * 180) / Math.PI;
    const clockwise = norm(v.b2 - v.b1) < 180; // the route turns right, so C is clockwise of AB from A
    const bearing = norm(v.b1 + (clockwise ? angleA : -angleA));
    const drawn = Math.round((ac / v.perCm) * 10) / 10;
    // The way back is the bearing from A turned through 180° (back bearings).
    return `${num(r1(drawn * v.perCm))} km on a bearing of ${threeFigure(v.back === "toA" ? norm(bearing + 180) : bearing)}°`;
  },
  key: (v) => `${v.b1}|${v.d1}|${v.b2}|${v.d2}|${v.perCm}|${v.back}`,
  features: (v) => ({ perCm: v.perCm, turn: norm(v.b2 - v.b1) < 180 ? "right" : "left", story: v.story, back: v.back }),
  card(v) {
    const [who, where, noun] = ROUTES[v.story];
    const verb = who.split(" ").pop();
    const scale = `1 cm represents ${num(v.perCm)} km`;
    const { dist, bearing } = back(v);
    const asked = v.back === "toA" ? bearing + 180 : bearing;
    // The mark-scheme range (sign-off review): 2 mm on the drawing, scaled, and 2° on the bearing.
    const lo = r1(dist - 0.2 * v.perCm), hi = r1(dist + 0.2 * v.perCm);
    const turns = [-2, 2].map((d) => threeFigure(asked + d));
    return card([
      text(`${who} ${num(v.d1)} km ${where} on a bearing of ${threeFigure(v.b1)}° to *B*. Then the ${noun} ${verb} ${num(v.d2)} km on a bearing of ${threeFigure(v.b2)}° to *C*.${v.back === "toA" ? ` Finally the ${noun} ${verb} straight back to *A*.` : ""}`),
      text(`Scale: ${scale}. Mark *B* and *C* with crosses.`),
      diagram("construction", routeDrawing(v)),
      text(v.back === "toA" ? "Measure the distance and the bearing of *A* from *C*." : "Measure the distance and the bearing of *C* from *A*."),
      answerLine(`${num(dist)} (${num(lo)} to ${num(hi)})`, " km", "Distance"),
      answerLine(`${threeFigure(asked)} (${turns[0]} to ${turns[1]})`, "°", "Bearing"),
    ]);
  },
};
/** C from A by coordinates: the distance measured on the drawing to the nearest mm, then scaled; the bearing to a degree. */
function back(v: RouteValues) {
  const B = toward(v.b1, v.d1 / v.perCm), Bc = toward(v.b2, v.d2 / v.perCm);
  const C = { x: B.x + Bc.x, y: B.y + Bc.y };
  const drawn = Math.round(Math.hypot(C.x, C.y) * 10) / 10;
  return { dist: r1(drawn * v.perCm), bearing: Math.round(bearingOf({ x: 0, y: 0 }, C)), B, C };
}
function routeDrawing(v: RouteValues) {
  const { B, C } = back(v);
  const norths = [{ x: 0, y: NORTH }, { x: B.x, y: B.y + NORTH }, ...(v.back === "toA" ? [{ x: C.x, y: C.y + NORTH }] : [])];
  const { at, widthCm, heightCm } = frame({ A: { x: 0, y: 0 } }, [B, C, ...norths], v.m);
  return {
    widthCm, heightCm, grid: "none" as const, border: true,
    points: [{ id: "A", ...at.A }],
    objects: [
      { type: "north" as const, at: "A", length: NORTH },
      { type: "segment" as const, from: "A", to: "B", answer: true },
      { type: "segment" as const, from: "B", to: "C", answer: true },
      { type: "segment" as const, from: "A", to: "C", dash: true, answer: true },
      // The north lines each later bearing is measured from: at B, and at C for the way back.
      { type: "north" as const, at: "B", length: NORTH, answer: true },
      ...(v.back === "toA" ? [{ type: "north" as const, at: "C", length: NORTH, answer: true }] : []),
    ],
    constructions: [
      { type: "point-by-bearing" as const, id: "B", from: "A", bearing: v.b1, distance: r2(v.d1 / v.perCm), answer: true },
      { type: "point-by-bearing" as const, id: "C", from: "B", bearing: v.b2, distance: r2(v.d2 / v.perCm), answer: true },
    ],
  };
}

/* ---------- GM8.11 and GM8.13 Bearings from angle facts ---------- */

/**
 * ask: "back" the bearing of A from B; "anti" the bearing of B from A, from the angle marked anticlockwise from north
 * at A; "atB" the bearing of B from A, from the angle marked at B between north and BA (co-interior); "angle" the angle
 * ABC; "bearing" the bearing of C from B.
 */
export type AngleFactValues = { ask: "back" | "anti" | "atB" | "angle" | "bearing"; b1: number; b2: number };
const ASKS = ["anti", "back", "atB", "angle", "bearing"] as const;

export const bearingAngles: QuestionFamily<AngleFactValues> = {
  id: "gm8.13-bearing-angles",
  // v2 (12 Dec 2026, from the first automated sign-off): level 1 bearings on both sides of north (add or subtract
  // 180°), labels at least 35° from every line and out of the arcs, marked angles printed plain (54°, not 054°).
  // v3 (12 Dec 2026, GM8 gaps): a compact sketch (north lines 2 cm, AB 3.4 cm) that fits a booklet column; two new
  // levels for GM8.11's stage 2: the angle marked anticlockwise from north at A, and the angle at B between north and
  // BA (co-interior). Levels renumbered easiest first (sign-off review): 1 anticlockwise, 2 bearing back (v2's level 1), v2's levels 2 and 3 are now 4 and 5.
  version: 3,
  objective: "GM8.13",
  title: "Work out bearings and angles from a diagram",
  columns: 2,
  levels: [
    { level: 1, name: "Angle anticlockwise from north", adds: "The angle from north anticlockwise to AB is marked at A; pupils find the bearing of B from A, 360° take away the angle (GM8.11)." },
    { level: 2, name: "Bearing back", adds: "The bearing of B from A (under or over 180°) is marked; pupils find the bearing of A from B, adding or subtracting 180° (GM8.11)." },
    { level: 3, name: "Angle at B", adds: "The angle at B between north and BA is marked; pupils find the bearing of B from A with co-interior angles (GM8.11)." },
    { level: 4, name: "Angle between two bearings", adds: "Two bearings are marked (B from A at A, C from B at B); pupils find the angle ABC." },
    { level: 5, name: "Bearing from an angle", adds: "The bearing of B from A and the angle ABC are marked; pupils find the bearing of C from B." },
  ],
  draw: (r, level) => {
    const ask = ASKS[level - 1];
    // anti: B is west of north (an angle of 35° to 145° anticlockwise); back: either side; the rest: B east of A.
    const b1 = ask === "anti" || (ask === "back" && r.pick([false, true])) ? r.int(215, 325) : r.int(35, 145);
    return { ask, b1, b2: level <= 3 ? 0 : norm(b1 + 180 + r.pick([-1, 1]) * r.int(40, 130)) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (ASKS[level - 1] !== v.ask) out.push("The level sets what is asked.");
    if (level <= 3 && v.b1 % 10 === 0) out.push("Levels 1 to 3 use bearings that are not multiples of 10, so the answer is worked out, not guessed.");
    if (v.ask === "anti" && v.b1 < 180) out.push("The anticlockwise angle is under 180°, so B is west of north from A.");
    if (v.ask === "atB" && (v.b1 < 35 || v.b1 > 145)) out.push("The angle at B is 35° to 145°.");
    if (v.ask === "angle" || v.ask === "bearing") {
      const abc = angleABC(v);
      if (abc < 40 || abc > 130) out.push("The angle at B is 40° to 130°, so the triangle is easy to read.");
      if (Math.abs(norm(v.b2) - norm(v.b1)) < 20) out.push("The two bearings differ by at least 20°.");
      out.push(...labelProblems(v));
    }
    const { widthCm, heightCm } = angleDrawing(v);
    if (widthCm > 8.4 || heightCm > 8) out.push("The sketch fits a booklet column (8.4 cm across, 8 cm tall).");
    if (!labelSpot(v)) out.push("B's label needs a clear place, away from every line and arc at B.");
    if (!labelSpot(v, "A")) out.push("A's label needs a clear place, away from every line and arc at A.");
    return out;
  },
  answer: (v) =>
    v.ask === "back" ? `${threeFigure(v.b1 + 180)}°` : v.ask === "angle" ? `${angleABC(v)}°` : v.ask === "bearing" ? `${threeFigure(v.b2)}°` : `${threeFigure(v.b1)}°`,
  // A second way: put A, B and C on coordinates: the bearing back with the bearing tool's own measure; the marked
  // angles measured back off the coordinates (dot product) and turned into bearings by the angle facts; the angle at B
  // by the dot product, and the bearing on by turning the bearing back through that angle.
  check(v) {
    const A = { x: 0, y: 0 }, B = toward(v.b1, AB_CM);
    const between = (u: P, w: P) => (Math.acos((u.x * w.x + u.y * w.y) / (Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y))) * 180) / Math.PI;
    if (v.ask === "back") return `${threeFigure(bearingOf(B, A))}°`;
    if (v.ask === "anti") return `${threeFigure(Math.round(360 - between({ x: 0, y: 1 }, B)))}°`; // angles round a point
    if (v.ask === "atB") return `${threeFigure(Math.round(180 - between({ x: 0, y: 1 }, { x: A.x - B.x, y: A.y - B.y })))}°`; // co-interior
    const C = { x: B.x + toward(v.b2, BC_CM).x, y: B.y + toward(v.b2, BC_CM).y };
    const ba = { x: A.x - B.x, y: A.y - B.y }, bc = { x: C.x - B.x, y: C.y - B.y };
    const ang = between(ba, bc);
    if (v.ask === "angle") return `${Math.round(ang)}°`;
    // The bearing on: turn from the bearing back to A by the angle at B, clockwise when C is clockwise of BA.
    const clockwise = ba.x * bc.y - ba.y * bc.x < 0;
    return `${threeFigure(Math.round(v.b1 + 180 + (clockwise ? ang : -ang)))}°`;
  },
  key: (v) => `${v.ask}|${v.b1}|${v.b2}`,
  features: (v) => ({ ask: v.ask, east: v.b1 < 90 ? "NE" : v.b1 < 180 ? "SE" : v.b1 < 270 ? "SW" : "NW" }),
  card(v) {
    const ask = {
      back: "The bearing of *B* from *A* is marked. Work out the bearing of *A* from *B*.",
      anti: "The angle between north and the line *AB* is marked at *A*. Work out the bearing of *B* from *A*.",
      atB: "The angle between north and the line *BA* is marked at *B*. Work out the bearing of *B* from *A*.",
      angle: "The bearing of *B* from *A* and the bearing of *C* from *B* are marked. Work out the size of angle *ABC*.",
      bearing: "The bearing of *B* from *A* and the size of angle *ABC* are marked. Work out the bearing of *C* from *B*.",
    }[v.ask];
    // Each sentence on its own line, so a half-width card never ends a line on a short "from A." (P10).
    const [given, ...rest] = ask.split(/(?<=\.) /);
    return card([
      text(given),
      text(`${rest.join(" ")} ${v.ask === "back" || v.ask === "anti" ? "Give a reason." : "Give a reason for each step."}`),
      diagram("construction", angleDrawing(v)),
      working(10),
      answerLine(bearingAngles.answer(v).replace("°", ""), "°"),
    ]);
  },
};
const AB_CM = 3.4, BC_CM = 2.8, SKETCH_NORTH = 2, ARM = 1.6; // cm: a sketch, not accurately drawn, that fits a column
/** Angular distance between two bearings, 0 to 180. */
const apart = (a: number, b: number) => { const d = Math.abs(norm(a) - norm(b)); return d > 180 ? 360 - d : d; };
/** Inside the clockwise sector from `from` turning `sweep` degrees. */
const within = (b: number, from: number, sweep: number) => norm(b - from) < sweep;
/** The marked angle at B as a clockwise sector of bearings, or null when nothing is marked there. */
function arcAtB(v: AngleFactValues): { from: number; sweep: number } | null {
  if (v.ask === "back" || v.ask === "anti") return null;
  if (v.ask === "atB") return { from: norm(v.b1 + 180), sweep: 180 - v.b1 }; // from BA clockwise round to north
  if (v.ask === "angle") return { from: 0, sweep: norm(v.b2) };
  const ba = norm(v.b1 + 180), turn = norm(v.b2 - ba);
  return turn <= 180 ? { from: ba, sweep: turn } : { from: norm(v.b2), sweep: 360 - turn };
}
/** The marked angle at A as a clockwise sector, or null (level 3 marks nothing at A). */
function arcAtA(v: AngleFactValues): { from: number; sweep: number } | null {
  if (v.ask === "atB") return null;
  if (v.ask === "anti") return { from: v.b1, sweep: 360 - v.b1 }; // from AB clockwise round to north
  return { from: 0, sweep: norm(v.b1) };
}
/** Sign-off v1 found angle labels across the north line, and C's label on top of N: the reasons a draw is refused. */
function labelProblems(v: AngleFactValues): string[] {
  const out: string[] = [];
  const arc = arcAtB(v)!;
  const mid = norm(arc.from + arc.sweep / 2);
  if (arc.sweep < 35 || arc.sweep > 325) out.push("The angle marked at B is at least 35° (and its reflex no more than 325°), so its label fits between the arms.");
  // The label sits on the arc's middle line: no other line at B may run close to it.
  for (const [name, ray] of [["north line", 0], ["line BA", v.b1 + 180], ["line BC", v.b2]] as const)
    if (!(ray === 0 && arc.from === 0) && apart(mid, ray) < 22 && apart(ray, arc.from) > 1 && apart(ray, arc.from + arc.sweep) > 1) out.push(`The ${name} at B runs through the marked angle's label.`);
  if (apart(v.b2, 0) < 25) out.push("C is at least 25° from north of B, so its label and the N clear each other.");
  return out;
}
/** Where a point's label goes (a compass point the construction tool takes): the clearest of the eight, at least 35° from
 * every line at the point (at 25° the third sign-off found A touching AB) and never inside the arc marked there; null
 * when none is clear. */
function labelSpot(v: AngleFactValues, at: "A" | "B" = "B"): "e" | "ne" | "n" | "nw" | "w" | "sw" | "s" | "se" | null {
  const rays = at === "A" ? [0, v.b1] : [0, v.b1 + 180, ...(v.ask === "angle" || v.ask === "bearing" ? [v.b2] : [])];
  const arc = at === "A" ? arcAtA(v) : arcAtB(v);
  const spots = [["n", 0], ["ne", 45], ["e", 90], ["se", 135], ["s", 180], ["sw", 225], ["w", 270], ["nw", 315]] as const;
  let best: { spot: (typeof spots)[number][0]; gap: number } | null = null;
  for (const [spot, b] of spots) {
    if (arc && within(b, arc.from, arc.sweep)) continue;
    const gap = Math.min(...rays.map((r) => apart(b, r)));
    if (gap >= 35 && (!best || gap > best.gap)) best = { spot, gap };
  }
  return best?.spot ?? null;
}
/** The angle ABC inside the triangle: between the bearing back to A and the bearing on to C. */
function angleABC(v: AngleFactValues) {
  const d = Math.abs(norm(v.b1 + 180 - v.b2));
  return Math.round(d > 180 ? 360 - d : d);
}
function angleDrawing(v: AngleFactValues) {
  const B = toward(v.b1, AB_CM);
  const withC = v.ask === "angle" || v.ask === "bearing";
  const pts: Record<string, P> = { A: { x: 0, y: 0 }, B, NA: { x: 0, y: ARM }, NB: { x: B.x, y: B.y + ARM } };
  if (withC) pts.C = { x: B.x + toward(v.b2, BC_CM).x, y: B.y + toward(v.b2, BC_CM).y };
  const { at, widthCm, heightCm } = frame(pts, [{ x: 0, y: SKETCH_NORTH }, { x: B.x, y: B.y + SKETCH_NORTH }], [1, 1, 1, 0.5]);
  // NA and NB are unmarked points up each north line: they only give the marked angles their first arm.
  // A and B labels go in a clear place: v1's sign-off found them on lines and inside the arcs.
  const spot: Record<string, ReturnType<typeof labelSpot>> = { A: labelSpot(v, "A"), B: labelSpot(v) };
  const points = Object.entries(at).map(([id, p]) => (id.startsWith("N") ? { id, ...p, label: "", mark: "none" as const } : spot[id] ? { id, ...p, labelAt: spot[id]! } : { id, ...p }));
  const objects: Record<string, unknown>[] = [
    { type: "north", at: "A", length: SKETCH_NORTH },
    { type: "north", at: "B", length: SKETCH_NORTH },
    { type: "segment", from: "A", to: "B" },
  ];
  // Over 180° the bearing is the reflex angle, measured clockwise from north (level 1). Anticlockwise (level 2): the
  // angle from AB round to north, under 180°. Level 3 marks nothing at A.
  if (v.ask === "anti") objects.push({ type: "angle", at: "A", from: "B", to: "NA", label: `${360 - v.b1}°` });
  else if (v.ask !== "atB") objects.push({ type: "angle", at: "A", from: "NA", to: "B", label: `${v.b1}°`, reflex: v.b1 > 180 });
  if (v.ask === "atB") objects.push({ type: "angle", at: "B", from: "A", to: "NB", label: `${180 - v.b1}°` });
  if (withC) {
    objects.push({ type: "segment", from: "B", to: "C" });
    if (v.ask === "angle") objects.push({ type: "angle", at: "B", from: "NB", to: "C", label: `${norm(v.b2)}°`, reflex: v.b2 > 180 }); // marked angles print plain, like the angle at A
    else objects.push({ type: "angle", at: "B", from: "A", to: "C", label: `${angleABC(v)}°` });
  }
  return { widthCm, heightCm, grid: "none" as const, border: false, notAccurate: true, points, objects };
}

/* ---------- GM8.13 Locate a point by two bearings ---------- */

export type LocateValues = { ab: number; ba: number; fromA: number; fromB: number; who: number; m: [number, number, number, number] };

const LOOKOUTS = [
  ["Two coastguards at *A* and *B* see a ship *S*.", "S", "the ship"],
  ["Two walkers at *A* and *B* can see a tower *T*.", "T", "the tower"],
  ["Two lifeguards at *A* and *B* spot a swimmer *S*.", "S", "the swimmer"],
] as const;

export const locateByBearings: QuestionFamily<LocateValues> = {
  id: "gm8.13-locate-by-bearings",
  version: 1,
  objective: "GM8.13",
  title: "Find a point from two bearings",
  columns: 1,
  levels: [
    { level: 1, name: "North of AB", adds: "A is west of B; both bearings point north of the line AB." },
    { level: 2, name: "South of AB", adds: "Both bearings point south of AB, so pupils measure clockwise past 090°." },
  ],
  draw: (r, level) => {
    const ab = r.pick([6, 6.5, 7, 7.5]);
    // fromA is the angle at A between AB (due east) and the line to the point; fromB the same at B.
    const fromA = 5 * r.int(5, 13), fromB = 5 * r.int(5, 13);
    return { ab, ba: level === 1 ? 1 : -1, fromA, fromB, who: r.int(0, 2), m: [1 + 0.5 * r.int(0, 2), 1 + 0.5 * r.int(0, 2), 1 + 0.5 * r.int(0, 4), 1 + 0.5 * r.int(0, 4)] };
  },
  problems(v) {
    const out: string[] = [];
    if (v.fromA + v.fromB > 140) out.push("The angles at A and B leave at least 40° at the point.");
    const { S } = locate(v);
    if (Math.abs(S.y) > 6.5) out.push("The point is at most 6.5 cm from AB, so it fits the card.");
    if (locateDrawing(v, "S").heightCm > 11.5) out.push("The drawing is at most 11.5 cm tall.");
    return out;
  },
  answer: (v) => `${num(locate(v).AS)} cm`,
  // A second way: the sine rule in triangle ABS for AS, from AB and the two angles.
  check(v) {
    const s = 180 - v.fromA - v.fromB;
    return `${num(r1((v.ab * Math.sin(rad(v.fromB))) / Math.sin(rad(s))))} cm`;
  },
  key: (v) => `${v.ab}|${v.ba}|${v.fromA}|${v.fromB}`, // margins are layout only
  features: (v) => ({ side: v.ba > 0 ? "north" : "south", who: v.who }),
  card(v) {
    const [intro, id, name] = LOOKOUTS[v.who];
    const { bA, bB } = locate(v);
    return card([
      text(`${intro} The bearing of *${id}* from *A* is ${threeFigure(bA)}°. The bearing of *${id}* from *B* is ${threeFigure(bB)}°.`),
      text(`Mark the position of ${name} with a cross and label it *${id}*.`),
      diagram("construction", locateDrawing(v, id)),
      text(`Measure the distance *A${id}*.`),
      answerLine(num(locate(v).AS), " cm"),
    ]);
  },
};
function locate(v: LocateValues) {
  // A at the origin, B due east; the point above (north) or below (south) AB.
  const t = Math.tan(rad(v.fromA)), u = Math.tan(rad(v.fromB));
  const x = (v.ab * u) / (t + u), y = v.ba * x * t;
  const S = { x, y };
  const bA = Math.round(bearingOf({ x: 0, y: 0 }, S)), bB = Math.round(bearingOf({ x: v.ab, y: 0 }, S));
  return { S, bA, bB, AS: r1(Math.hypot(x, y)) };
}
function locateDrawing(v: LocateValues, id: string) {
  const { S, bA } = locate(v);
  const B = { x: v.ab, y: 0 };
  // Seeded margins (up to 3 cm past the point), so the box edge never tells pupils how far the point is from AB.
  const extra = [S, { x: 0, y: NORTH }, { x: v.ab, y: NORTH }];
  const { at, widthCm, heightCm } = frame({ A: { x: 0, y: 0 }, B }, extra, v.m);
  return {
    widthCm, heightCm, grid: "none" as const, border: true,
    points: [{ id: "A", ...at.A, labelAt: "sw" as const }, { id: "B", ...at.B, labelAt: "se" as const }],
    objects: [
      { type: "north" as const, at: "A", length: NORTH },
      { type: "north" as const, at: "B", length: NORTH },
      { type: "segment" as const, from: "A", to: id, answer: true },
      { type: "segment" as const, from: "B", to: id, answer: true },
    ],
    constructions: [{ type: "point-by-bearing" as const, id, from: "A", bearing: bA, distance: r2(Math.hypot(S.x, S.y)), answer: true }],
  };
}
