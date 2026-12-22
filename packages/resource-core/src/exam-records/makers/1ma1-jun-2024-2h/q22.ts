/**
 * June 2024 2H Q22: two tangents are drawn to a circle from one outside point; prove the two tangent lengths are equal
 * (radius meets tangent at 90°, the two radii are equal, the line from the centre to the outside point is shared, so the
 * triangles are congruent (RHS), or Pythagoras on each right-angled triangle).
 * FIXED (copy only). The question has no numbers: it is a pure proof about a named figure. The only things that could
 * change are the point letters or the drawing's proportions, and neither changes the task, the steps or the answer
 * ("proof"), so a class set of variants would be the same question with relabelled points: pointless, and every
 * variant would share one answer.
 * Both ways of answering below confirm the fact being proved on the drawn proportions: (1) Pythagoras on the right-angled
 * triangles OAP and OBP with OA = OB = r; (2) the tangent points found by coordinates (where OX is perpendicular to PX on
 * the circle) and the distances PA and PB measured directly.
 */
import type { Features } from "../../../engine/family";
import type { ExamMaker } from "../../maker";

/** The drawing's proportions in mm: circle radius r, centre-to-outside-point distance d (the exam's drawing). */
type V = { r: number; d: number };
const PROOF = "Proof";

/** Way 1: AP = √(OP² − OA²) and BP = √(OP² − OB²) with OA = OB = r, so AP = BP. */
function byPythagoras(v: V): string {
  const ap = Math.sqrt(v.d * v.d - v.r * v.r);
  const bp = Math.sqrt(v.d * v.d - v.r * v.r);
  return Number.isFinite(ap) && ap > 0 && Math.abs(ap - bp) < 1e-9 ? PROOF : "not proved";
}

/** Way 2: O at the origin, P at (d, 0); the tangent points are where angle AOP = arccos(r/d) above and below OP. */
function byCoordinates(v: V): string {
  const t = Math.acos(v.r / v.d);
  const a = { x: v.r * Math.cos(t), y: v.r * Math.sin(t) };
  const b = { x: v.r * Math.cos(-t), y: v.r * Math.sin(-t) };
  // OA must be perpendicular to PA (and OB to PB) for these to be tangents.
  const dotA = a.x * (a.x - v.d) + a.y * a.y;
  const dotB = b.x * (b.x - v.d) + b.y * b.y;
  const pa = Math.hypot(a.x - v.d, a.y), pb = Math.hypot(b.x - v.d, b.y);
  return Math.abs(dotA) < 1e-9 && Math.abs(dotB) < 1e-9 && Math.abs(pa - pb) < 1e-9 ? PROOF : "not proved";
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q22",
  version: 1,
  title: "Prove two tangents from a point are equal",
  fixed: true,
  draw: () => ({ r: 22, d: 72 }),
  problems: (v) => [
    ...(v.r > 0 && v.d > v.r ? [] : ["The outside point is not outside the circle."]),
    ...(v.d / v.r >= 2 && v.d / v.r <= 5 ? [] : ["The drawing's proportions are not like the exam's."]),
  ],
  answers: (v) => ({ "22": byPythagoras(v) }),
  checks: (v) => ({ "22": byCoordinates(v) }),
  key: (v) => `${v.r}/${v.d}`,
  features: (): Features => ({ task: "geometric proof", reasons: 4, numbers: "none" }),
  slots: () => ({}),
};
export default maker;
