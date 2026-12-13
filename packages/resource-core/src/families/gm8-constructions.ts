/**
 * Question families for ruler-and-compasses constructions (GM8.01, GM8.02). The drawing is at true size; the
 * construction arcs and line are its answer, printed only on the answers copy (the construction tool's helpers).
 *
 * gm8.01-perpendicular-bisector  Levels: 1 AB level across the page, 2 AB at a slant.
 * gm8.02-angle-bisector          Levels: 1 one arm level across the page, 2 both arms at a slant, 3 an angle of a
 *                                triangle: the bisector meets the opposite side at D; measure AD.
 *
 * Template option `help: "aided"` (both families, booklets' first questions): the first step is printed on both
 * copies: the arcs from A (GM8.01), or the first arc with its crossings X and Y (GM8.02). It changes no values.
 */
import type { QuestionFamily } from "../engine/family";
import type { Card } from "../schema";
import { answerLine, card, diagram, num, text } from "./gm8-helpers";

type Help = "none" | "aided";
function aidedHelp(id: string, template?: Card): Help {
  const h = (template as { help?: unknown } | undefined)?.help ?? "none";
  if (h !== "none" && h !== "aided") throw new Error(`${id}: help is "none" or "aided", not ${JSON.stringify(h)}.`);
  return h;
}

const rad = (d: number) => (d * Math.PI) / 180;
const r2 = (x: number) => Math.round(x * 100) / 100;

/* ---------- GM8.01 Perpendicular bisector ---------- */

export type BisectorValues = { length: number; slope: number };

export const perpendicularBisector: QuestionFamily<BisectorValues> = {
  id: "gm8.01-perpendicular-bisector",
  version: 2, // 10 Dec: lengths in 2 mm steps (5 to 9 cm), so level 1 makes 21 questions, not 9, and every midpoint is a whole mm
  objective: "GM8.01",
  title: "Construct a perpendicular bisector",
  columns: 1,
  levels: [
    { level: 1, name: "Level line", adds: "AB runs straight across the page." },
    { level: 2, name: "Slanted line", adds: "AB is at a slant, so the bisector is not simply up the page." },
  ],
  draw: (r, level) => ({ length: r.int(25, 45) / 5, slope: level === 1 ? 0 : r.pick([-1, 1]) * 5 * r.int(3, 12) }),
  problems(v, level) {
    const out: string[] = [];
    if ((level === 1) !== (v.slope === 0)) out.push(level === 1 ? "Level 1 lines are level." : "Level 2 lines slant.");
    if (level === 2 && v.length > 8) out.push("Slanted lines are at most 8 cm, so the drawing fits a card.");
    return out;
  },
  // The midpoint of AB, where the bisector crosses it: half the length from A.
  answer: (v) => `crosses AB ${num(v.length / 2)} cm from A, at 90°`,
  // A second way: from the two compass-arc crossings (circles of radius 0.7 AB about A and B, solved by algebra),
  // where the line through them crosses AB, measured from A, and the angle between the two lines.
  check(v) {
    const a = rad(v.slope), B = { x: v.length * Math.cos(a), y: v.length * Math.sin(a) };
    const r = v.length * 0.7;
    // Subtracting the circles' equations gives the line 2(Bx)x + 2(By)y = Bx² + By², which the crossings lie on.
    // Its points closest to A: t·B with 2t·|B|² = |B|², so t = 1/2, wherever the circles cross (they do: r > AB/2).
    const crossesCircles = r > v.length / 2;
    const t = (B.x * B.x + B.y * B.y) / (2 * (B.x * B.x + B.y * B.y));
    const lineDir = { x: -B.y, y: B.x }; // normal to (Bx, By): the line's direction
    const angle = Math.round((Math.acos(Math.abs(lineDir.x * B.x + lineDir.y * B.y) / (Math.hypot(lineDir.x, lineDir.y) * v.length)) * 180) / Math.PI);
    return crossesCircles ? `crosses AB ${num(r2(t * v.length))} cm from A, at ${angle}°` : "the arcs never cross";
  },
  key: (v) => `${v.length}|${v.slope}`,
  features: (v) => ({ length: v.length, way: v.slope === 0 ? "level" : v.slope > 0 ? "up" : "down" }),
  checkTemplate: (template) => void aidedHelp("gm8.01-perpendicular-bisector", template),
  card(v, template) {
    const aided = aidedHelp("gm8.01-perpendicular-bisector", template) === "aided";
    // Aided: the arcs from A are drawn at a radius the card names, about 0.7 AB to the half cm (2.5 cm at least).
    const radius = Math.max(2.5, Math.ceil(v.length * 0.7 * 2) / 2);
    const B = { x: v.length * Math.cos(rad(v.slope)), y: v.length * Math.sin(rad(v.slope)) };
    // Room for the arcs: the crossings sit about half AB either side of the line's middle.
    const reach = v.length * 0.5 + 1.2;
    const m = { x: B.x / 2, y: B.y / 2 };
    const ux = -Math.sin(rad(v.slope)), uy = Math.cos(rad(v.slope));
    const xs = [0, B.x, m.x + reach * ux, m.x - reach * ux], ys = [0, B.y, m.y + reach * uy, m.y - reach * uy];
    const dx = 1 - Math.min(...xs), dy = 1 - Math.min(...ys);
    return card([
      ...(aided
        ? [
            text(`*AB* is ${num(v.length)} cm long. The arcs from *A* are drawn with radius ${num(radius)} cm.`),
            text("Draw arcs from *B* with the same radius, then join the crossings with a ruler."),
          ]
        : [
            text(`*AB* is ${num(v.length)} cm long. Use a ruler and compasses to construct the perpendicular bisector of *AB*.`),
            text("Show all your construction lines."),
          ]),
      diagram("construction", {
        widthCm: r2(Math.max(...xs) - Math.min(...xs) + 2), heightCm: r2(Math.max(...ys) - Math.min(...ys) + 2), grid: "none", border: false,
        points: [{ id: "A", x: r2(dx), y: r2(dy) }, { id: "B", x: r2(B.x + dx), y: r2(B.y + dy) }],
        objects: [{ type: "segment", from: "A", to: "B" }],
        constructions: [{ type: "perpendicular-bisector", a: "A", b: "B", answer: true, ...(aided ? { radius, firstStep: true } : {}) }],
      }),
    ]);
  },
};

/* ---------- GM8.02 Angle bisector ---------- */

/** turn: the first arm's angle from level; ba, bc: a triangle's sides from the vertex (level 3 only, else 0). */
export type AngleValues = { angle: number; turn: number; ba: number; bc: number };

/** Level 3: where the bisector from B meets AC, by the angle bisector theorem (AD : DC = BA : BC). */
const adLength = (v: AngleValues) => {
  const A = { x: v.ba * Math.cos(rad(v.angle)), y: v.ba * Math.sin(rad(v.angle)) }, C = { x: v.bc, y: 0 };
  return (Math.hypot(A.x - C.x, A.y - C.y) * v.ba) / (v.ba + v.bc);
};
const mm = (x: number) => Math.round(x * 10) / 10;
/** Level 3's first arc: 2.5 cm (Tim's least radius) up to 3.2 cm, about 0.6 BA. */
const triRadius = (v: AngleValues) => Math.max(2.5, Math.min(3.2, mm(v.ba * 0.6)));

export const angleBisector: QuestionFamily<AngleValues> = {
  id: "gm8.02-angle-bisector",
  // v3 10 Dec: even angles (was multiples of 10°), so level 1 makes 55 questions, not 11; halves stay whole degrees.
  // v4 13 Dec (GM8 audit): level 3, an angle of a triangle (GM8.02's "bisect angle ABC of triangle ABC; measure AD").
  version: 4,
  objective: "GM8.02",
  title: "Bisect an angle",
  columns: 1,
  levels: [
    { level: 1, name: "One arm level", adds: "QR runs straight across the page." },
    { level: 2, name: "Both arms slant", adds: "The angle is turned, so neither arm runs across the page." },
    { level: 3, name: "In a triangle", adds: "Bisect angle ABC of triangle ABC; the line meets AC at D, and pupils measure AD." },
  ],
  // Even angles only (30° to 140°), so each half is a whole number of degrees that a protractor reads.
  draw: (r, level) =>
    level === 3
      ? { angle: 2 * r.int(20, 55), turn: 0, ba: r.int(8, 12) / 2, bc: r.int(12, 15) / 2 }
      : { angle: 2 * r.int(15, 70), turn: level === 1 ? 0 : 5 * r.int(2, 9), ba: 0, bc: 0 },
  problems(v, level) {
    const out: string[] = [];
    if (level === 3) {
      if (v.turn !== 0) out.push("Level 3's side BC is level.");
      if (v.ba < 4 || v.ba > 6 || v.bc < 6 || v.bc > 7.5) out.push("BA is 4 to 6 cm and BC 6 to 7.5 cm (N43: arms at least 40 mm).");
      if (v.angle < 40 || v.angle > 110) out.push("Angle ABC is 40° to 110°, so the triangle is neither flat nor tall.");
      const A = { x: v.ba * Math.cos(rad(v.angle)), y: v.ba * Math.sin(rad(v.angle)) };
      const atA = (Math.acos(((A.x) * (A.x - v.bc) + A.y * A.y) / (v.ba * Math.hypot(A.x - v.bc, A.y))) * 180) / Math.PI;
      if (atA < 30 || 180 - v.angle - atA < 30) out.push("Angles A and C are at least 30°, so D sits clear of both corners.");
      const ad = adLength(v);
      if (Math.abs(mm(ad) - ad) > 0.03) out.push("AD is within 0.3 mm of a whole mm, so a ruler reads it cleanly.");
      if (ad < 2) out.push("AD is at least 2 cm.");
      // The construction tool's arcs (its own radius rule) cross inside the triangle, so the line runs on to meet AC.
      const r = triRadius(v), h = rad(v.angle / 2), xy = 2 * r * Math.sin(h);
      const r2c = Math.round(Math.max(xy * 0.75, r * 0.8, xy / 2 + 0.5) * 10) / 10;
      const bz = r * Math.cos(h) + Math.sqrt(r2c * r2c - (xy / 2) ** 2), bd = (2 * v.ba * v.bc * Math.cos(h)) / (v.ba + v.bc);
      if (bz > bd - 0.3) out.push("The arcs from the sides cross inside the triangle, short of AC.");
    } else if (v.ba || v.bc) out.push("Only level 3 is a triangle.");
    if (level !== 3 && (level === 1) !== (v.turn === 0)) out.push(level === 1 ? "Level 1 has one arm level." : "Level 2 turns the angle.");
    if (v.angle === 90) out.push("A right angle is GM8.03's job.");
    if (v.angle % 2 !== 0) out.push("The angle is even, so each half is whole degrees.");
    if (v.turn + v.angle > 170) out.push("The angle stays in the top half of the drawing.");
    return out;
  },
  // Each half of the angle (and, in a triangle, AD to the mm).
  answer: (v) => `${v.ba ? `AD = ${num(mm(adLength(v)))} cm; ` : ""}two angles of ${num(v.angle / 2)}°`,
  // A second way: the bisector's direction from the arc crossings (equal arcs from points equally far along each arm);
  // in a triangle, where that line meets AC (solving the two lines).
  check(v) {
    const a1 = rad(v.turn), a2 = rad(v.turn + v.angle);
    const X = { x: Math.cos(a1), y: Math.sin(a1) }, Y = { x: Math.cos(a2), y: Math.sin(a2) };
    const Z = { x: X.x + Y.x, y: X.y + Y.y }; // the rhombus's far corner
    const half = Math.atan2(Z.y, Z.x) * 180 / Math.PI - v.turn;
    let ad = "";
    if (v.ba) {
      const A = { x: v.ba * Math.cos(a2), y: v.ba * Math.sin(a2) }, C = { x: v.bc, y: 0 };
      // B + tZ = A + s(C - A): solve for s by cross products.
      const d = { x: C.x - A.x, y: C.y - A.y };
      const s = (A.y * Z.x - A.x * Z.y) / (d.x * Z.y - d.y * Z.x);
      ad = `AD = ${num(mm(s * Math.hypot(d.x, d.y)))} cm; `;
    }
    return `${ad}two angles of ${num(Math.round(half * 100) / 100)}°`;
  },
  key: (v) => `${v.angle}|${v.turn}|${v.ba}|${v.bc}`,
  features: (v) => ({ size: v.angle < 90 ? "acute" : "obtuse", turned: v.turn ? "turned" : "level", shape: v.ba ? "triangle" : "angle" }),
  checkTemplate: (template) => void aidedHelp("gm8.02-angle-bisector", template),
  card(v, template) {
    const aided = aidedHelp("gm8.02-angle-bisector", template) === "aided";
    if (v.ba) return triangleCard(v, aided);
    const arm = 6; // 60 mm arms: long enough to measure (N43) and narrower on the page
    const R = { x: arm * Math.cos(rad(v.turn)), y: arm * Math.sin(rad(v.turn)) };
    const P = { x: arm * Math.cos(rad(v.turn + v.angle)), y: arm * Math.sin(rad(v.turn + v.angle)) };
    // The answer's bisector runs about an arm's length: keep its end inside the drawing too.
    const Z = { x: (arm + 0.6) * Math.cos(rad(v.turn + v.angle / 2)), y: (arm + 0.6) * Math.sin(rad(v.turn + v.angle / 2)) };
    const xs = [0, R.x, P.x, Z.x], ys = [0, R.y, P.y, Z.y];
    const dx = 1.2 - Math.min(...xs), dy = 1.2 - Math.min(...ys);
    return card([
      text(`Angle *PQR* is ${v.angle}°. Use a ruler and compasses to bisect angle *PQR*.`),
      text(aided ? "The first arc is drawn: it crosses the arms at *X* and *Y*. Show all your construction lines." : "Show all your construction lines."),
      diagram("construction", {
        widthCm: r2(Math.max(...xs) - Math.min(...xs) + 2.4), heightCm: r2(Math.max(...ys) - Math.min(...ys) + 2.4), grid: "none", border: false,
        points: [
          { id: "Q", x: r2(dx), y: r2(dy), mark: "none" },
          { id: "R", x: r2(R.x + dx), y: r2(R.y + dy), mark: "none" },
          { id: "P", x: r2(P.x + dx), y: r2(P.y + dy), mark: "none" },
        ],
        objects: [{ type: "segment", from: "Q", to: "R" }, { type: "segment", from: "Q", to: "P" }],
        // 3.2 cm keeps the crossing arcs (0.8 of it at least) over the 2.5 cm least radius (Tim, 10 Dec 2026).
        constructions: [{ type: "angle-bisector", at: "Q", from: "R", to: "P", radius: 3.2, answer: true, ...(aided ? { firstStep: true } : {}) }],
      }),
      text("Check: measure one of your two angles."),
      answerLine(num(v.angle / 2), "°"),
    ]);
  },
};

/** Level 3: triangle ABC with BC level along the bottom; the bisector of angle B runs on to AC (D, on the answers copy). */
function triangleCard(v: AngleValues, aided: boolean): Card {
  const pad = 0.8;
  const A0 = { x: v.ba * Math.cos(rad(v.angle)), y: v.ba * Math.sin(rad(v.angle)) };
  const minX = Math.min(0, A0.x), dx = pad - minX;
  const B = { x: r2(dx), y: pad }, C = { x: r2(v.bc + dx), y: pad }, A = { x: r2(A0.x + dx), y: r2(A0.y + pad) };
  const width = r2(Math.max(v.bc, A0.x) - minX + 2 * pad), height = r2(A0.y + 2 * pad);
  const radius = triRadius(v);
  const t = adLength(v) / Math.hypot(A0.x - v.bc, A0.y); // D's share of the way from A to C
  return {
    ...card([
      text("Here is triangle *ABC*. It is drawn accurately."),
      text(`Use a ruler and compasses to construct the bisector of angle *ABC*. Your line meets *AC* at *D*.${aided ? " The first arc is drawn: it crosses the sides at *X* and *Y*." : ""}`),
      text("Show all your construction lines."),
      diagram("construction", {
        widthCm: width, heightCm: height, grid: "none", border: false,
        points: [
          { id: "B", ...B, labelAt: "sw" },
          { id: "C", ...C, labelAt: "se" },
          { id: "A", ...A, labelAt: "n" },
          // D, where the bisector meets AC: on the answers copy only.
          { id: "D", x: r2(A.x + t * (C.x - A.x)), y: r2(A.y + t * (C.y - A.y)), labelAt: "ne", mark: "cross", answer: true },
        ],
        objects: [{ type: "segment", from: "B", to: "C" }, { type: "segment", from: "B", to: "A" }, { type: "segment", id: "AC", from: "A", to: "C" }],
        constructions: [{ type: "angle-bisector", at: "B", from: "C", to: "A", radius, reach: "AC", answer: true, ...(aided ? { firstStep: true } : {}) }],
      }),
      text("Measure *AD*."),
      answerLine(num(mm(adLength(v))), "cm"),
    ]),
  };
}
