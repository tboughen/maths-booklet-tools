/**
 * Question families for ruler-and-compasses constructions (GM8.01, GM8.02). The drawing is at true size; the
 * construction arcs and line are its answer, printed only on the answers copy (the construction tool's helpers).
 *
 * gm8.01-perpendicular-bisector  Levels: 1 AB level across the page, 2 AB at a slant.
 * gm8.02-angle-bisector          Levels: 1 one arm level across the page, 2 both arms at a slant.
 */
import type { QuestionFamily } from "../engine/family";
import { answerLine, card, diagram, num, text } from "./gm8-helpers";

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
  card(v) {
    const B = { x: v.length * Math.cos(rad(v.slope)), y: v.length * Math.sin(rad(v.slope)) };
    // Room for the arcs: the crossings sit about half AB either side of the line's middle.
    const reach = v.length * 0.5 + 1.2;
    const m = { x: B.x / 2, y: B.y / 2 };
    const ux = -Math.sin(rad(v.slope)), uy = Math.cos(rad(v.slope));
    const xs = [0, B.x, m.x + reach * ux, m.x - reach * ux], ys = [0, B.y, m.y + reach * uy, m.y - reach * uy];
    const dx = 1 - Math.min(...xs), dy = 1 - Math.min(...ys);
    return card([
      text(`*AB* is ${num(v.length)} cm long. Use a ruler and compasses to construct the perpendicular bisector of *AB*.`),
      text("Show all your construction lines."),
      diagram("construction", {
        widthCm: r2(Math.max(...xs) - Math.min(...xs) + 2), heightCm: r2(Math.max(...ys) - Math.min(...ys) + 2), grid: "none", border: false,
        points: [{ id: "A", x: r2(dx), y: r2(dy) }, { id: "B", x: r2(B.x + dx), y: r2(B.y + dy) }],
        objects: [{ type: "segment", from: "A", to: "B" }],
        constructions: [{ type: "perpendicular-bisector", a: "A", b: "B", answer: true }],
      }),
    ]);
  },
};

/* ---------- GM8.02 Angle bisector ---------- */

export type AngleValues = { angle: number; turn: number };

export const angleBisector: QuestionFamily<AngleValues> = {
  id: "gm8.02-angle-bisector",
  version: 3, // 10 Dec: even angles (was multiples of 10°), so level 1 makes 55 questions, not 11; halves stay whole degrees
  objective: "GM8.02",
  title: "Bisect an angle",
  columns: 1,
  levels: [
    { level: 1, name: "One arm level", adds: "QR runs straight across the page." },
    { level: 2, name: "Both arms slant", adds: "The angle is turned, so neither arm runs across the page." },
  ],
  // Even angles only (30° to 140°), so each half is a whole number of degrees that a protractor reads.
  draw: (r, level) => ({ angle: 2 * r.int(15, 70), turn: level === 1 ? 0 : 5 * r.int(2, 9) }),
  problems(v, level) {
    const out: string[] = [];
    if ((level === 1) !== (v.turn === 0)) out.push(level === 1 ? "Level 1 has one arm level." : "Level 2 turns the angle.");
    if (v.angle === 90) out.push("A right angle is GM8.03's job.");
    if (v.angle % 2 !== 0) out.push("The angle is even, so each half is whole degrees.");
    if (v.turn + v.angle > 170) out.push("The angle stays in the top half of the drawing.");
    return out;
  },
  // Each half of the angle.
  answer: (v) => `two angles of ${num(v.angle / 2)}°`,
  // A second way: the bisector's direction from the arc crossings (equal arcs from points equally far along each arm).
  check(v) {
    const a1 = rad(v.turn), a2 = rad(v.turn + v.angle);
    const X = { x: Math.cos(a1), y: Math.sin(a1) }, Y = { x: Math.cos(a2), y: Math.sin(a2) };
    const Z = { x: X.x + Y.x, y: X.y + Y.y }; // the rhombus's far corner
    const half = Math.atan2(Z.y, Z.x) * 180 / Math.PI - v.turn;
    return `two angles of ${num(Math.round(half * 100) / 100)}°`;
  },
  key: (v) => `${v.angle}|${v.turn}`,
  features: (v) => ({ size: v.angle < 90 ? "acute" : "obtuse", turned: v.turn ? "turned" : "level" }),
  card(v) {
    const arm = 6; // 60 mm arms: long enough to measure (N43) and narrower on the page
    const R = { x: arm * Math.cos(rad(v.turn)), y: arm * Math.sin(rad(v.turn)) };
    const P = { x: arm * Math.cos(rad(v.turn + v.angle)), y: arm * Math.sin(rad(v.turn + v.angle)) };
    // The answer's bisector runs about an arm's length: keep its end inside the drawing too.
    const Z = { x: (arm + 0.6) * Math.cos(rad(v.turn + v.angle / 2)), y: (arm + 0.6) * Math.sin(rad(v.turn + v.angle / 2)) };
    const xs = [0, R.x, P.x, Z.x], ys = [0, R.y, P.y, Z.y];
    const dx = 1.2 - Math.min(...xs), dy = 1.2 - Math.min(...ys);
    return card([
      text(`Angle *PQR* is ${v.angle}°. Use a ruler and compasses to bisect angle *PQR*.`),
      text("Show all your construction lines."),
      diagram("construction", {
        widthCm: r2(Math.max(...xs) - Math.min(...xs) + 2.4), heightCm: r2(Math.max(...ys) - Math.min(...ys) + 2.4), grid: "none", border: false,
        points: [
          { id: "Q", x: r2(dx), y: r2(dy), mark: "none" },
          { id: "R", x: r2(R.x + dx), y: r2(R.y + dy), mark: "none" },
          { id: "P", x: r2(P.x + dx), y: r2(P.y + dy), mark: "none" },
        ],
        objects: [{ type: "segment", from: "Q", to: "R" }, { type: "segment", from: "Q", to: "P" }],
        // 3.2 cm keeps the crossing arcs (0.8 of it at least) over the 2.5 cm least radius (Tim, 10 Dec 2026).
        constructions: [{ type: "angle-bisector", at: "Q", from: "R", to: "P", radius: 3.2, answer: true }],
      }),
      text("Check: measure one of your two angles."),
      answerLine(num(v.angle / 2), "°"),
    ]);
  },
};
