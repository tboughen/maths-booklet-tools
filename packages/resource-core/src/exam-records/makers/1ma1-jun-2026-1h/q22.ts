/**
 * June 2026 1H Q22: three points on a circle and the tangent at one of them; prove the alternate segment theorem
 * (the angle between the tangent and a chord equals the inscribed angle on the other side of that chord) using any
 * other circle theorem.
 * FIXED (copy only). The question has no numbers: it is always the same proof with the same result, so variants could
 * only relabel the points or move them on the circle, which gives a class set the same proof. Proving another theorem
 * would be a different question with a different difficulty.
 * The pinned values are the drawing's: the radius in mm and where C and D sit on the circle (degrees anticlockwise from
 * the right of the centre; B is at the bottom, 270°). Both ways of answering confirm the result for that drawing:
 * (1) by the theorems: angle BOC from the arc, BDC = half of it, ABC = 90 − (180 − BOC)/2;
 * (2) by coordinates: the angles measured between vectors, with the tangent along the x-axis at B.
 */
import type { Features } from "../../../engine/family";
import type { ExamMaker } from "../../maker";

/** r: drawing radius (mm); c, d: positions of C and D on the circle in degrees (B at 270). */
type V = { r: number; c: number; d: number };
const PROOF = "Proof";
const DEG = Math.PI / 180;

/** Way 1: circle theorems. C is on the arc on the A side, D on the major arc away from C. */
function byTheorems(v: V): string {
  const boc = 270 - v.c; // the arc BC not containing D (C left of B, going clockwise from B)
  const bdc = boc / 2; // angle at the centre is twice the angle at the circumference
  const obc = (180 - boc) / 2; // isosceles triangle OBC
  const abc = 90 - obc; // tangent perpendicular to radius
  return Math.abs(abc - bdc) < 1e-12 ? PROOF : "not proved";
}

/** Way 2: coordinates. Measure angle ABC (A along the tangent to the left of B) and angle BDC directly. */
function byCoordinates(v: V): string {
  const at = (deg: number) => ({ x: v.r * Math.cos(deg * DEG), y: v.r * Math.sin(deg * DEG) });
  const B = at(270),
    C = at(v.c),
    D = at(v.d);
  const A = { x: B.x - 50, y: B.y };
  const angle = (p: { x: number; y: number }, q: { x: number; y: number }, s: { x: number; y: number }) => {
    const u = { x: p.x - q.x, y: p.y - q.y },
      w = { x: s.x - q.x, y: s.y - q.y };
    return Math.acos((u.x * w.x + u.y * w.y) / (Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y))) / DEG;
  };
  return Math.abs(angle(A, B, C) - angle(B, D, C)) < 1e-9 ? PROOF : "not proved";
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q22",
  version: 1,
  title: "Prove the alternate segment theorem",
  fixed: true,
  draw: () => ({ r: 34, c: 170, d: 42 }),
  problems: (v) => [
    ...(v.r >= 20 && v.r <= 45 ? [] : ["The drawing's radius is not like the exam's (20 to 45 mm)."]),
    ...(v.c > 90 && v.c < 250 ? [] : ["C is not on the left of the circle, on the tangent's A side."]),
    ...(v.d > -90 && v.d < 90 ? [] : ["D is not on the right of the circle, across chord BC from the tangent's A side."]),
  ],
  answers: (v) => ({ "22": byTheorems(v) }),
  checks: (v) => ({ "22": byCoordinates(v) }),
  key: (v) => `${v.r}:${v.c}:${v.d}`,
  features: (): Features => ({ task: "proof", theorem: "alternate segment", numbers: "none", reasons: "circle theorems stated" }),
  slots: () => ({}),
};
export default maker;
