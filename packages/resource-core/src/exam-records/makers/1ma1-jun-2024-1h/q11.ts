/**
 * June 2024 1H Q11: a shaded right triangle A on a −6 to 6 grid is translated by a column vector to B, then B is turned a
 * quarter turn clockwise about a given point to C; pupils describe fully the single transformation taking A onto C
 * (a quarter turn clockwise about a new centre).
 *
 * Difficulty kept: the same triangle (legs 1 and 2, any of its 8 ways round) in one quadrant clear of the axes; a
 * vector with both parts non-zero, 2 to 6 squares long, unequal in size and totalling 8 or more (exam 10); no corner
 * of A, B or C at the origin, no side of B or C along an axis, the given centre not a corner of A; a 90° clockwise turn about a point off both axes and
 * outside B; the answer's centre a whole-number point off both axes on the grid (so it can be found by drawing); A, B
 * and C all on the grid, none overlapping another, so the pupil draws B and C cleanly before describing.
 */
import type { ExamMaker } from "../../maker";
import { frac, add } from "../../../engine/fraction";
import { box, describe, imageByHand, imageByTool, movesBetween, orient, overlap, point, signed, type Move, type Pt } from "../../../families/gm13-movement";

type V = { a: Pt[]; t: Pt; c1: Pt };

const NB = "\u00a0";
const TRIANGLE: Pt[] = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 2 }];
/** Every corner and centre stays inside the −6 to 6 grid, off its outer lines. */
const LIMIT = 5;

const key = (p: Pt) => `${p.x},${p.y}`;
const sameSet = (a: Pt[], b: Pt[]) => a.length === b.length && a.map(key).sort().join(" ") === b.map(key).sort().join(" ");
const translate = (v: V): Move => ({ kind: "translate", v: v.t });
const turn = (v: V): Move => ({ kind: "rotate", centre: v.c1, angle: 90, dir: "clockwise" });
const bOf = (v: V) => imageByTool(v.a, translate(v));
const cOf = (v: V) => imageByTool(bOf(v), turn(v));

/**
 * First way: the single turn's centre from the formula. A quarter turn clockwise M after a move t has the fixed point
 * c2 with (I − M)(c2 − c1) = M t, so c2 = c1 + ½ (ty − tx, −ty − tx).
 */
function centre(v: V): Pt | null {
  const dx = frac(v.t.y - v.t.x, 2), dy = frac(-v.t.y - v.t.x, 2);
  const x = add(frac(v.c1.x), dx), y = add(frac(v.c1.y), dy);
  return x.d === 1 && y.d === 1 ? { x: x.n + 0, y: y.n + 0 } : null;
}
const single = (c: Pt): Move => ({ kind: "rotate", centre: c, angle: 90, dir: "clockwise" });

const inside = (p: Pt) => Number.isInteger(p.x) && Number.isInteger(p.y) && Math.abs(p.x) <= LIMIT && Math.abs(p.y) <= LIMIT;
const isTriangle = (a: Pt[]) => {
  if (a.length !== 3) return false;
  const b = box(a);
  return Array.from({ length: 8 }, (_, w) => orient(TRIANGLE, w)).some((o) => sameSet(o.map((p) => ({ x: p.x + b.x0, y: p.y + b.y0 })), a));
};
const pts = (p: Pt[]) => p.map(point).join(", ");

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q11",
  version: 3,
  title: "Translation then rotation as one rotation",
  draw(r) {
    for (let i = 0; i < 300; i++) {
      const base = orient(TRIANGLE, r.int(0, 7));
      const b = box(base);
      const at = { x: r.int(-LIMIT, LIMIT - b.x1), y: r.int(-LIMIT, LIMIT - b.y1) };
      const a = base.map((p) => ({ x: p.x + at.x, y: p.y + at.y }));
      const part = () => r.pick([-6, -5, -4, -3, -2, 2, 3, 4, 5, 6]);
      const t = { x: part(), y: part() };
      const nz = () => r.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
      const v: V = { a, t, c1: { x: nz(), y: nz() } };
      if (!maker.problems(v).length) return v;
    }
    return null;
  },
  problems(v) {
    const out: string[] = [];
    if (!isTriangle(v.a)) out.push("A is the right triangle with legs 1 and 2 on grid crossings.");
    if (![v.t.x, v.t.y].every((n) => Number.isInteger(n) && Math.abs(n) >= 2 && Math.abs(n) <= 6)) out.push("Both parts of the vector are whole numbers, 2 to 6 squares long.");
    else if (Math.abs(v.t.x) === Math.abs(v.t.y) || Math.abs(v.t.x) + Math.abs(v.t.y) < 8) out.push("The vector's parts differ in size and total at least 8 squares (exam: 10).");
    if (!Number.isInteger(v.c1.x) || !Number.isInteger(v.c1.y) || v.c1.x === 0 || v.c1.y === 0) out.push("The given centre is a whole-number point off both axes.");
    if (out.length) return out;
    const B = bOf(v), C = cOf(v), c2 = centre(v);
    if (![...v.a, ...B, ...C, v.c1].every(inside)) out.push("A, B, C and the given centre lie inside the grid, off its outer lines.");
    if (!c2) { out.push("The single turn's centre is a whole-number point."); return out; }
    if (!inside(c2)) out.push("The single turn's centre lies inside the grid.");
    if (c2.x === 0 || c2.y === 0) out.push("The single turn's centre is off both axes.");
    if (v.a.some((p) => p.x === c2.x && p.y === c2.y)) out.push("The single turn's centre is not a corner of A.");
    if (v.a.some((p) => p.x === v.c1.x && p.y === v.c1.y)) out.push("The given centre is not a corner of A.");
    if ([...v.a, ...B, ...C].some((p) => p.x === 0 && p.y === 0)) out.push("No corner of A, B or C is at the origin.");
    for (const [name, sh] of [["A", v.a], ["B", B], ["C", C]] as const) {
      if (sh.filter((p) => p.x === 0).length >= 2 || sh.filter((p) => p.y === 0).length >= 2) out.push(`No side of ${name} lies along an axis.`);
    }
    if (B.some((p) => p.x === v.c1.x && p.y === v.c1.y)) out.push("The given centre is not a corner of B.");
    const bB = box(B);
    if (v.c1.x >= bB.x0 && v.c1.x <= bB.x1 && v.c1.y >= bB.y0 && v.c1.y <= bB.y1) out.push("The given centre lies outside B.");
    // A is shaded and labelled: it stays in one quadrant, clear of the axis numbers.
    const bA = box(v.a);
    if ((bA.x0 < 0 && bA.x1 > 0) || (bA.y0 < 0 && bA.y1 > 0)) out.push("A stays in one quadrant.");
    else if ((bA.y1 === 0 && bA.y0 < 0) || (bA.x1 === 0 && bA.x0 < 0)) out.push("A does not cover the axis numbers.");
    const bC = box(C);
    if (overlap(bA, bB) || overlap(bA, bC) || overlap(bB, bC)) out.push("A, B and C do not overlap.");
    const all = movesBetween(v.a, C);
    if (all.length !== 1 || all[0].kind !== "rotate") out.push("Exactly one transformation, a rotation, takes A onto C.");
    return out;
  },
  answers(v) {
    const c = centre(v);
    return { "11": c ? describe(single(c)) : "no whole-number centre" };
  },
  // Second way: draw B and C by hand point by point, then search every move that takes A onto C.
  checks(v) {
    const B = imageByHand(v.a, translate(v));
    const C = imageByHand(B, turn(v));
    const all = movesBetween(v.a, C);
    return { "11": all.length === 1 ? describe(all[0]) : `${all.length} moves` };
  },
  key: (v) => `${v.a.map(key).join(" ")}|${key(v.t)}|${key(v.c1)}`,
  features(v) {
    const c = centre(v);
    return {
      shape: isTriangle(v.a) ? "right triangle 1 by 2" : "other",
      vector: v.t.x !== 0 && v.t.y !== 0 ? "both parts non-zero" : "one part zero",
      vectorSize: Math.abs(v.t.x) !== Math.abs(v.t.y) && Math.abs(v.t.x) + Math.abs(v.t.y) >= 8 ? "unequal parts, total 8 or more" : "small or equal parts",
      turn: "90 clockwise",
      givenCentre: v.c1.x !== 0 && v.c1.y !== 0 ? "off the axes" : "on an axis",
      answerCentre: c ? (c.x !== 0 && c.y !== 0 ? "whole, off the axes" : "whole, on an axis") : "not whole",
      answer: "rotation",
    };
  },
  slots(v) {
    const B = bOf(v), C = cOf(v), c = centre(v) ?? { x: 0, y: 0 };
    const s: Record<string, string | number> = {
      tx: signed(v.t.x), ty: signed(v.t.y),
      c1: point(v.c1).replace(" ", NB),
      c2: point(c), c2x: c.x, c2y: c.y,
      answer: describe(single(c)),
      B: pts(B), C: pts(C),
    };
    v.a.forEach((p, i) => { s[`a${i + 1}x`] = p.x; s[`a${i + 1}y`] = p.y; });
    B.forEach((p, i) => { s[`b${i + 1}x`] = p.x; s[`b${i + 1}y`] = p.y; });
    C.forEach((p, i) => { s[`k${i + 1}x`] = p.x; s[`k${i + 1}y`] = p.y; });
    return s;
  },
};
export default maker;
