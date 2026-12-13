/**
 * Question families for bearing problems (GM8.11, GM8.12, GM8.13). Drawings are the construction tool's.
 *
 * gm8.12-two-leg-route      Draw two legs to scale, then measure the distance and bearing back from the start.
 *                           Levels: 1 scale 1 cm to 1 km, 2 another scale.
 * gm8.13-bearing-angles     Work out a bearing or an angle from a sketch that is not accurately drawn, with
 *                           parallel north lines: 1 bearing back, 2 from an angle anticlockwise from north, 3 from the
 *                           angle at B (co-interior), 4 an angle in a triangle of bearings, 5 a bearing from an angle
 *                           in the triangle, 6 a bearing in a triangle given by two bearings and AB = AC or angle ACB.
 * gm8.13-locate-by-bearings Mark the point where two bearing lines cross, then measure a distance. Levels: 1 the
 *                           point is north of AB, 2 the point is south of AB, 3 a distance from A (an arc, at a scale)
 *                           and a bearing from B.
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
 * ABC; "bearing" the bearing of C from B; "isosceles" the bearing of C from B, where b2 is the bearing of C from A and
 * the triangle is given by AB = AC (acb left out) or by the angle ACB.
 */
export type AngleFactValues = { ask: "back" | "anti" | "atB" | "angle" | "bearing" | "isosceles"; b1: number; b2: number; acb?: number };
const ASKS = ["anti", "back", "atB", "angle", "bearing", "isosceles"] as const;

export const bearingAngles: QuestionFamily<AngleFactValues> = {
  id: "gm8.13-bearing-angles",
  // v2 (12 Dec 2026, from the first automated sign-off): level 1 bearings on both sides of north (add or subtract
  // 180°), labels at least 35° from every line and out of the arcs, marked angles printed plain (54°, not 054°).
  // v3 (12 Dec 2026, GM8 gaps): a compact sketch (north lines 2 cm, AB 3.4 cm) that fits a booklet column; two new
  // levels for GM8.11's stage 2: the angle marked anticlockwise from north at A, and the angle at B between north and
  // BA (co-interior). Levels renumbered easiest first (sign-off review): 1 anticlockwise, 2 bearing back (v2's level 1), v2's levels 2 and 3 are now 4 and 5.
  // v4 (13 Dec 2026, GM8.13 cards): level 6, a triangle from two bearings at A and AB = AC (or angle ACB); pupils
  // find the bearing of C from B. Levels 1 to 5 are unchanged.
  version: 4,
  objective: "GM8.13",
  title: "Work out bearings and angles from a diagram",
  columns: 2,
  levels: [
    { level: 1, name: "Angle anticlockwise from north", adds: "The angle from north anticlockwise to AB is marked at A; pupils find the bearing of B from A, 360° take away the angle (GM8.11)." },
    { level: 2, name: "Bearing back", adds: "The bearing of B from A (under or over 180°) is marked; pupils find the bearing of A from B, adding or subtracting 180° (GM8.11)." },
    { level: 3, name: "Angle at B", adds: "The angle at B between north and BA is marked; pupils find the bearing of B from A with co-interior angles (GM8.11)." },
    { level: 4, name: "Angle between two bearings", adds: "Two bearings are marked (B from A at A, C from B at B); pupils find the angle ABC." },
    { level: 5, name: "Bearing from an angle", adds: "The bearing of B from A and the angle ABC are marked; pupils find the bearing of C from B." },
    { level: 6, name: "Triangle from two bearings", adds: "The bearings of B and C from A, with AB = AC or angle ACB; pupils find the bearing of C from B (isosceles or triangle angles, co-interior, round a point)." },
  ],
  draw: (r, level) => {
    if (level === 6) {
      // As both GM8.13 cards: B north-east of A and C clockwise of B seen from A, so B's north line stands clear above
      // the triangle (sign-off review: with B south of A it ran up into the lines at A). AB = AC half the time.
      const equal = r.chance(0.5);
      const bac = equal ? 2 * r.int(25, 60) : r.int(50, 115);
      const b1 = r.int(20, 85);
      return { ask: "isosceles", b1, b2: b1 + bac, ...(equal ? {} : { acb: 5 * r.int(7, 15) }) };
    }
    const ask = ASKS[level - 1];
    // anti: B is west of north (an angle of 35° to 145° anticlockwise); back: either side; the rest: B east of A.
    const b1 = ask === "anti" || (ask === "back" && r.pick([false, true])) ? r.int(215, 325) : r.int(35, 145);
    return { ask, b1, b2: level <= 3 ? 0 : norm(b1 + 180 + r.pick([-1, 1]) * r.int(40, 130)) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (ASKS[level - 1] !== v.ask) out.push("The level sets what is asked.");
    if (v.ask === "isosceles") return [...out, ...isoProblems(v)];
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
    v.ask === "isosceles" ? `${threeFigure(isoAnswer(v))}°` : v.ask === "back" ? `${threeFigure(v.b1 + 180)}°` : v.ask === "angle" ? `${angleABC(v)}°` : v.ask === "bearing" ? `${threeFigure(v.b2)}°` : `${threeFigure(v.b1)}°`,
  // A second way: put A, B and C on coordinates: the bearing back with the bearing tool's own measure; the marked
  // angles measured back off the coordinates (dot product) and turned into bearings by the angle facts; the angle at B
  // by the dot product, and the bearing on by turning the bearing back through that angle.
  check(v) {
    const A = { x: 0, y: 0 }, B = toward(v.b1, AB_CM);
    const between = (u: P, w: P) => (Math.acos((u.x * w.x + u.y * w.y) / (Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y))) * 180) / Math.PI;
    if (v.ask === "back") return `${threeFigure(bearingOf(B, A))}°`;
    if (v.ask === "isosceles") return `${threeFigure(Math.round(bearingOf(B, isoCheckC(v))))}°`;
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
  key: (v) => `${v.ask}|${v.b1}|${v.b2}${v.acb === undefined ? "" : `|${v.acb}`}`,
  features: (v) => ({ ask: v.ask, ...(v.ask === "isosceles" ? { given: v.acb === undefined ? "AB=AC" : "ACB", side: v.b2 > v.b1 ? "clockwise" : "anticlockwise" } : {}), east: v.b1 < 90 ? "NE" : v.b1 < 180 ? "SE" : v.b1 < 270 ? "SW" : "NW" }),
  card(v) {
    if (v.ask === "isosceles") {
      // As the GM8.13 cards and Edexcel: the bearings are given in words; the sketch marks angle ACB when it is given.
      return card([
        text(`The bearing of *B* from *A* is ${threeFigure(v.b1)}°. The bearing of *C* from *A* is ${threeFigure(v.b2)}°.`),
        text(`${v.acb === undefined ? "*AB*\u00a0=\u00a0*AC*." : `Angle *ACB* = ${v.acb}°.`} Work out the bearing of *C* from *B*. Give a reason for each step.`),
        diagram("construction", isoDrawing(v)),
        working(16),
        answerLine(threeFigure(isoAnswer(v)), "°"),
      ]);
    }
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
  return clearSpot(rays, at === "A" ? arcAtA(v) : arcAtB(v));
}
type Spot = "e" | "ne" | "n" | "nw" | "w" | "sw" | "s" | "se";
/** The clearest of the eight compass spots at least 35° from every ray (bearings) and outside the arc; null if none. */
function clearSpot(rays: number[], arc: { from: number; sweep: number } | null, least = 35): Spot | null {
  const spots = [["n", 0], ["ne", 45], ["e", 90], ["se", 135], ["s", 180], ["sw", 225], ["w", 270], ["nw", 315]] as const;
  let best: { spot: Spot; gap: number } | null = null;
  for (const [spot, b] of spots) {
    if (arc && within(b, arc.from, arc.sweep)) continue;
    const gap = Math.min(...rays.map((r) => apart(b, r)));
    if (gap >= least && (!best || gap > best.gap)) best = { spot, gap };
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

/* Level 6: the isosceles (or angle ACB) triangle from two bearings at A. */

/** The angle BAC, between the two bearings from A. */
const isoBAC = (v: AngleFactValues) => Math.abs(v.b2 - v.b1);
/** The angle ABC: a base angle when AB = AC, otherwise angles in a triangle. */
const isoABC = (v: AngleFactValues) => (v.acb === undefined ? (180 - isoBAC(v)) / 2 : 180 - isoBAC(v) - v.acb);
/** The bearing of C from B by the angle facts: the bearing back to A (co-interior angles), turned through angle ABC
 * away from C's side, round a point. */
function isoAnswer(v: AngleFactValues) {
  return norm(v.b1 + 180 - (v.b2 > v.b1 ? 1 : -1) * isoABC(v));
}
/** C on the sketch: AC = AB, or AC from the sine rule. */
function isoC(v: AngleFactValues): P {
  const ac = v.acb === undefined ? AB_CM : (AB_CM * Math.sin(rad(isoABC(v)))) / Math.sin(rad(v.acb));
  return toward(v.b2, ac);
}
/** C found again without the angle facts: walked out from A on its bearing until the angle at C is the one given
 * (bisection: the angle ACB shrinks as C moves away), or at AB's length from A when AB = AC. */
function isoCheckC(v: AngleFactValues): P {
  const B = toward(v.b1, AB_CM);
  if (v.acb === undefined) return toward(v.b2, Math.hypot(B.x, B.y));
  const angleAt = (t: number) => {
    const C = toward(v.b2, t), u = { x: -C.x, y: -C.y }, w = { x: B.x - C.x, y: B.y - C.y };
    return (Math.acos((u.x * w.x + u.y * w.y) / (Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y))) * 180) / Math.PI;
  };
  let lo = 1e-6, hi = 100;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (angleAt(mid) > v.acb) lo = mid; else hi = mid; }
  return toward(v.b2, (lo + hi) / 2);
}
/** Segments PQ and RS cross (not just touch at an end). */
function crosses(p: P, q: P, r: P, s: P) {
  const side = (a: P, b: P, c: P) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  return side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0;
}
/** Distance from a point to a segment. */
function toSegment(p: P, a: P, b: P) {
  const d = { x: b.x - a.x, y: b.y - a.y }, t = Math.max(0, Math.min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (d.x * d.x + d.y * d.y)));
  return Math.hypot(p.x - a.x - t * d.x, p.y - a.y - t * d.y);
}
/** At C, the angle ACB when it is given. */
function isoArcAtC(v: AngleFactValues) {
  if (v.acb === undefined) return null;
  const C = isoC(v), B = toward(v.b1, AB_CM);
  const ca = norm(v.b2 + 180), cb = bearingOf(C, B);
  return norm(cb - ca) < 180 ? { from: ca, sweep: norm(cb - ca) } : { from: cb, sweep: norm(ca - cb) };
}
function isoSpots(v: AngleFactValues) {
  const C = isoC(v), B = toward(v.b1, AB_CM), ans = isoAnswer(v);
  return {
    A: clearSpot([0, v.b1, v.b2], null),
    B: clearSpot([0, v.b1 + 180, ans], null),
    C: clearSpot([v.b2 + 180, bearingOf(C, B)], isoArcAtC(v)),
  };
}
function isoProblems(v: AngleFactValues): string[] {
  const out: string[] = [];
  const bac = isoBAC(v), abc = isoABC(v), ans = isoAnswer(v);
  if (v.b2 <= 0 || v.b2 >= 360 || apart(v.b2, 0) < 20) out.push("The bearing of C from A is 020° to 340°, so angle BAC is a plain difference and AC is clear of north.");
  if (bac < 50 || bac > 120) out.push("Angle BAC is 50° to 120°.");
  if (v.b1 < 20 || v.b1 > 85 || v.b2 < v.b1) out.push("B is north-east of A and C clockwise of B from A.");
  if (!Number.isInteger(abc) || abc < 30) out.push("Angle ABC is a whole number of degrees, at least 30°.");
  if (v.acb !== undefined && (v.acb < 35 || v.acb > 75)) out.push("Angle ACB is 35° to 75°, so its label fits between the arms.");
  if (apart(ans, 0) < 20) out.push("BC is at least 20° from B's north line.");
  if ([v.b1, v.b2, v.b1 + 180].some((b) => threeFigure(b) === threeFigure(ans))) out.push("The answer is not a bearing given or the bearing back to A.");
  const B = toward(v.b1, AB_CM), C = isoC(v), ac = Math.hypot(C.x, C.y);
  if (ac < 2.2 || ac > 4.6) out.push("AC is 2.2 to 4.6 cm on the sketch, so the triangle reads as drawn.");
  const nA = { x: 0, y: SKETCH_NORTH }, nB = { x: B.x, y: B.y + SKETCH_NORTH };
  if (crosses({ x: 0, y: 0 }, nA, B, C) || crosses(B, nB, { x: 0, y: 0 }, C)) out.push("No north line crosses a side of the triangle.");
  if (toSegment(C, { x: 0, y: 0 }, nA) < 0.6 || toSegment(C, B, nB) < 0.6) out.push("C is at least 6 mm from each north line.");
  const { widthCm, heightCm } = isoDrawing(v);
  if (widthCm > 8.4 || heightCm > 8) out.push("The sketch fits a booklet column (8.4 cm across, 8 cm tall).");
  const spots = isoSpots(v);
  for (const k of ["A", "B", "C"] as const) if (!spots[k]) out.push(`${k}'s label needs a clear place, away from every line and arc at ${k}.`);
  return out;
}
function isoDrawing(v: AngleFactValues) {
  const B = toward(v.b1, AB_CM), C = isoC(v);
  const { at, widthCm, heightCm } = frame({ A: { x: 0, y: 0 }, B, C }, [{ x: 0, y: SKETCH_NORTH }, { x: B.x, y: B.y + SKETCH_NORTH }], [1, 1, 1, 0.5]);
  const spot = isoSpots(v);
  const points = Object.entries(at).map(([id, p]) => {
    const s = spot[id as "A" | "B" | "C"];
    return s ? { id, ...p, labelAt: s } : { id, ...p };
  });
  // The bearings are given in the words only: marked at A (as the GM8.13 cards) the second bearing's label sat on AB
  // in most sign-off samples. The angle ACB is marked at C when it is given.
  const objects: Record<string, unknown>[] = [
    { type: "north", at: "A", length: SKETCH_NORTH },
    { type: "north", at: "B", length: SKETCH_NORTH },
    { type: "segment", from: "A", to: "B" },
    { type: "segment", from: "A", to: "C" },
    { type: "segment", from: "B", to: "C" },
  ];
  if (v.acb !== undefined) objects.push({ type: "angle", at: "C", from: "A", to: "B", label: `${v.acb}°` });
  return { widthCm, heightCm, grid: "none" as const, border: false, notAccurate: true, points, objects };
}

/* ---------- GM8.13 Locate a point by two bearings ---------- */

/**
 * Levels 1 and 2: B is ab cm due east of A and the point is fixed by its two bearings (fromA, fromB the angles from AB).
 * Level 3 (far): B is ab cm from A on the bearing abB, and C is km from A (an arc, scale 1 cm to perCm km) and on the
 * bearing bB from B; ba, fromA and fromB are 0 there.
 */
export type LocateValues = {
  ab: number; ba: number; fromA: number; fromB: number; who: number; m: [number, number, number, number];
  far?: { perCm: number; km: number; bB: number; abB: number };
};

const LOOKOUTS = [
  ["Two coastguards at *A* and *B* see a ship *S*.", "S", "the ship"],
  ["Two walkers at *A* and *B* can see a tower *T*.", "T", "the tower"],
  ["Two lifeguards at *A* and *B* spot a swimmer *S*.", "S", "the swimmer"],
] as const;

export const locateByBearings: QuestionFamily<LocateValues> = {
  id: "gm8.13-locate-by-bearings",
  // v2 (13 Dec 2026, GM8.13 cards): level 3, C from a distance (an arc at a scale) and a bearing. Levels 1 and 2 are
  // unchanged.
  version: 2,
  objective: "GM8.13",
  title: "Find a point from two bearings",
  columns: 1,
  levels: [
    { level: 1, name: "North of AB", adds: "A is west of B; both bearings point north of the line AB." },
    { level: 2, name: "South of AB", adds: "Both bearings point south of AB, so pupils measure clockwise past 090°." },
    { level: 3, name: "Bearing and distance", adds: "A scale is given; C is a distance from A and on a bearing from B, so pupils draw an arc with compasses and the bearing line, then measure BC and scale it up." },
  ],
  draw: (r, level) => {
    if (level === 3) {
      // B inside the circle round A (as the GM8.13 card: AB 3.6 cm, arc 4 cm), so the bearing line meets the arc once.
      const ab = r.pick([3, 3.5, 4, 4.5]), perCm = r.pick([2, 3, 4, 5]), radius = r.pick([4, 4.5, 5, 5.5, 6]);
      const far = { perCm, km: radius * perCm, bB: 5 * r.int(1, 71), abB: 5 * r.int(14, 22) };
      return { ab, ba: 0, fromA: 0, fromB: 0, who: r.int(0, 2), m: [1 + 0.5 * r.int(0, 2), 1 + 0.5 * r.int(0, 2), 1 + 0.5 * r.int(0, 2), 1 + 0.5 * r.int(0, 2)], far };
    }
    const ab = r.pick([6, 6.5, 7, 7.5]);
    // fromA is the angle at A between AB (due east) and the line to the point; fromB the same at B.
    const fromA = 5 * r.int(5, 13), fromB = 5 * r.int(5, 13);
    return { ab, ba: level === 1 ? 1 : -1, fromA, fromB, who: r.int(0, 2), m: [1 + 0.5 * r.int(0, 2), 1 + 0.5 * r.int(0, 2), 1 + 0.5 * r.int(0, 4), 1 + 0.5 * r.int(0, 4)] };
  },
  problems(v, level) {
    if ((level === 3) !== !!v.far) return ["Level 3, and only level 3, fixes C by a distance and a bearing."];
    if (v.far) return farProblems(v);
    const out: string[] = [];
    if (v.fromA + v.fromB > 140) out.push("The angles at A and B leave at least 40° at the point.");
    const { S } = locate(v);
    if (Math.abs(S.y) > 6.5) out.push("The point is at most 6.5 cm from AB, so it fits the card.");
    if (locateDrawing(v, "S").heightCm > 11.5) out.push("The drawing is at most 11.5 cm tall.");
    return out;
  },
  answer: (v) => (v.far ? `${num(farC(v).km)} km` : `${num(locate(v).AS)} cm`),
  // A second way: the sine rule in triangle ABS for AS, from AB and the two angles. Level 3: the sine rule in triangle
  // ABC (AB, AC and the angle at B) for BC, where the answer solves for where the line meets the circle.
  check(v) {
    if (v.far) {
      const { perCm, km, bB, abB } = v.far;
      const beta = apart(bB, abB + 180), ac = km / perCm;
      const gamma = (Math.asin((v.ab * Math.sin(rad(beta))) / ac) * 180) / Math.PI;
      const bc = (ac * Math.sin(rad(180 - beta - gamma))) / Math.sin(rad(beta));
      return `${num(r1(Math.round(bc * 10) / 10 * perCm))} km`;
    }
    const s = 180 - v.fromA - v.fromB;
    return `${num(r1((v.ab * Math.sin(rad(v.fromB))) / Math.sin(rad(s))))} cm`;
  },
  key: (v) => `${v.ab}|${v.ba}|${v.fromA}|${v.fromB}${v.far ? `|${v.far.perCm}|${v.far.km}|${v.far.bB}|${v.far.abB}` : ""}`, // margins are layout only
  features: (v): Record<string, string | number> => (v.far ? { side: "arc", perCm: v.far.perCm, who: v.who } : { side: v.ba > 0 ? "north" : "south", who: v.who }),
  card(v) {
    if (v.far) {
      const { perCm, km, bB } = v.far, { km: bc } = farC(v);
      // The mark-scheme range: 2 mm on the drawing, scaled.
      const lo = r1(bc - 0.2 * perCm), hi = r1(bc + 0.2 * perCm);
      return card([
        text(`Scale: 1 cm represents ${num(perCm)} km. ${FAR_STORIES[v.who]} *C* is ${num(km)} km from *A* and on a bearing of ${threeFigure(bB)}° from *B*.`),
        text("Mark the position of *C* with a cross (×). Show your construction lines."),
        diagram("construction", farDrawing(v)),
        text("Measure *BC* and work out the real distance from *B* to *C*."),
        answerLine(`${num(bc)} (${num(lo)} to ${num(hi)})`, " km"),
      ]);
    }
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
const FAR_STORIES = ["Treasure is buried at a point *C*.", "A boat is anchored at a point *C*.", "A weather station is at a point *C*."] as const;
/** Level 3 by coordinates: A at the origin, B on its bearing, C where the line from B on its bearing meets the circle
 * round A (B is inside the circle, so the one root ahead of B). BC is measured to the nearest mm, then scaled. */
function farC(v: LocateValues) {
  const { perCm, km, bB, abB } = v.far!;
  const B = toward(abB, v.ab), u = toward(bB, 1), radius = km / perCm;
  const bu = B.x * u.x + B.y * u.y;
  const t = -bu + Math.sqrt(bu * bu - (B.x * B.x + B.y * B.y) + radius * radius);
  const C = { x: B.x + t * u.x, y: B.y + t * u.y };
  return { B, C, radius, bcCm: t, km: r1((Math.round(t * 10) / 10) * perCm) };
}
const FAR_PAST = 0.8; // cm the answers copy's bearing line runs past C
function farProblems(v: LocateValues): string[] {
  const out: string[] = [];
  const { perCm, km, bB } = v.far!;
  const { B, C, radius, bcCm, km: bc } = farC(v);
  if (!Number.isInteger(km)) out.push("The distance from A is a whole number of kilometres.");
  if (radius < 2.5 || radius < v.ab + 1) out.push("The arc is at least 2.5 cm and reaches 1 cm past B, so the bearing line meets it once.");
  if (bB % 90 === 0) out.push("The bearing from B is not a compass point.");
  if (apart(bB, 0) < 25) out.push("The bearing line from B is at least 25° from B's north line.");
  // The crossing angle between the line and the arc is 90° take away the angle between the line and the radius AC.
  const toA = { x: -C.x, y: -C.y }, toB = { x: B.x - C.x, y: B.y - C.y };
  const gamma = (Math.acos((toA.x * toB.x + toA.y * toB.y) / (Math.hypot(toA.x, toA.y) * Math.hypot(toB.x, toB.y))) * 180) / Math.PI;
  if (90 - gamma < 30) out.push("The bearing line crosses the arc at 30° or more, so C is clear.");
  if (bcCm < 3) out.push("C is at least 3 cm from B.");
  if (toSegment({ x: 0, y: 0 }, B, C) < 0.8) out.push("The bearing line passes at least 8 mm from A.");
  // Sign-off review: C beside an N, and the bearing line through A's north line. The N stands about 7 mm past the line.
  const nA = { x: 0, y: NORTH + 0.7 }, nB = { x: B.x, y: B.y + NORTH + 0.7 };
  if (toSegment(C, { x: 0, y: 0 }, nA) < 1 || toSegment(C, B, nB) < 1) out.push("C is at least 1 cm from each north line and its N.");
  const past = { x: C.x + toward(bB, FAR_PAST).x, y: C.y + toward(bB, FAR_PAST).y };
  if (crosses(B, past, { x: 0, y: 0 }, nA)) out.push("The bearing line from B does not cross A's north line.");
  if (bc === km || threeFigure(bc) === threeFigure(bB)) out.push("The answer is not a number given in the question.");
  if (perCm >= 5 && v.who === 2) out.push("A weather station is near: at most 4 km to the centimetre.");
  const { widthCm, heightCm } = farDrawing(v);
  if (widthCm > 16.5 || heightCm > 11.5) out.push("The drawing fits one card across (16.5 by 11.5 cm).");
  const spots = farSpots(v);
  for (const k of ["A", "B", "C"] as const) if (!spots[k]) out.push(`${k}'s label needs a clear place.`);
  return out;
}
function farSpots(v: LocateValues) {
  const { bB, abB } = v.far!;
  const { C } = farC(v), tA = bearingOf({ x: 0, y: 0 }, C);
  return {
    A: clearSpot([0, abB], null),
    B: clearSpot([0, abB + 180, bB], null),
    C: clearSpot([bB, bB + 180, tA + 90, tA - 90], null, 30), // the bearing line and the arc both pass through C
  };
}
function farDrawing(v: LocateValues) {
  const { B, C, radius } = farC(v);
  const { bB } = v.far!;
  const tA = bearingOf({ x: 0, y: 0 }, C);
  const past = { x: C.x + toward(bB, FAR_PAST).x, y: C.y + toward(bB, FAR_PAST).y };
  const arcEnds = [-20, 20].map((d) => toward(tA + d, radius));
  // Seeded margins, so the box edge never tells pupils where C is.
  const { at, widthCm, heightCm } = frame({ A: { x: 0, y: 0 }, B, C }, [past, ...arcEnds, { x: 0, y: NORTH }, { x: B.x, y: B.y + NORTH }], v.m);
  const spot = farSpots(v);
  return {
    widthCm, heightCm, grid: "none" as const, border: true,
    points: [
      { id: "A", ...at.A, labelAt: spot.A! },
      { id: "B", ...at.B, labelAt: spot.B! },
      { id: "C", ...at.C, labelAt: spot.C!, answer: true },
    ],
    objects: [
      { type: "north" as const, at: "A", length: NORTH },
      { type: "north" as const, at: "B", length: NORTH },
      // The answer: the arc round A (degrees anticlockwise from east) and the bearing line from B, a little past C.
      { type: "arc" as const, center: "A", radius: r2(radius), start: r2(90 - tA - 20), sweep: 40, answer: true },
      { type: "segment" as const, from: "B", to: "C", extend: [0, FAR_PAST] as [number, number], answer: true },
    ],
  };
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
