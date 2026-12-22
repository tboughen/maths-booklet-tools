/**
 * June 2024 3H Q21: a circle of radius r has a regular hexagon drawn inside it (vertices on the circle) and another
 * drawn round it (sides touching the circle). Comparing the three perimeters, 6r < 2πr < 6 × 2r tan 30° = 4√3 r,
 * show that 3 < π < 2√3.
 * FIXED (copy only). The question has no numbers: r stays a letter and the result to show is always 3 < π < 2√3.
 * The only things that could change are the point letters, the drawing's size or the polygon; a square or an octagon
 * changes the exact trigonometric values (sin 45, tan 22.5) and so the difficulty, and a relabelled hexagon is the same
 * question with the same answer, so a class set of variants would be pointless.
 * The pinned value is the drawing's radius in mm (the exam's drawing). Both ways of answering confirm the result:
 * (1) the exact sides (r from the equilateral triangles, 2r tan 30° from the tangent right angle) give 3 and 2√3;
 * (2) the hexagons' vertices by coordinates, their perimeters measured and divided by the diameter.
 */
import type { Features } from "../../../engine/family";
import type { ExamMaker } from "../../maker";

/** The drawing's radius in mm. */
type V = { r: number };
const SHOWN = "Result shown";
const DEG = Math.PI / 180;

/** Way 1: inner side = 2r sin 30° = r, outer side = 2r tan 30° = 2r/√3; perimeters 6r and 4√3 r against 2πr. */
function byExactSides(v: V): string {
  const inner = 6 * (2 * v.r * 0.5); // sin 30° = 1/2
  const outer = 6 * ((2 * v.r) / Math.sqrt(3)); // tan 30° = 1/√3
  const lower = inner / (2 * v.r),
    upper = outer / (2 * v.r);
  const ok = inner < 2 * Math.PI * v.r && 2 * Math.PI * v.r < outer && Math.abs(lower - 3) < 1e-12 && Math.abs(upper - 2 * Math.sqrt(3)) < 1e-12;
  return ok ? SHOWN : "not shown";
}

/** Way 2: vertices by coordinates (inner on the circle, outer at r / cos 30° from the centre), perimeters measured. */
function byCoordinates(v: V): string {
  const ring = (rad: number) => Array.from({ length: 6 }, (_, i) => ({ x: rad * Math.cos((90 - 60 * i) * DEG), y: rad * Math.sin((90 - 60 * i) * DEG) }));
  const perimeter = (pts: { x: number; y: number }[]) => pts.reduce((s, p, i) => s + Math.hypot(pts[(i + 1) % 6].x - p.x, pts[(i + 1) % 6].y - p.y), 0);
  const inner = ring(v.r),
    outer = ring(v.r / Math.cos(30 * DEG));
  // Each outer side must touch the circle: its midpoint is r from the centre.
  const touches = outer.every((p, i) => Math.abs(Math.hypot((p.x + outer[(i + 1) % 6].x) / 2, (p.y + outer[(i + 1) % 6].y) / 2) - v.r) < 1e-9);
  const lo = perimeter(inner) / (2 * v.r),
    hi = perimeter(outer) / (2 * v.r);
  return touches && Math.abs(lo - 3) < 1e-9 && Math.abs(hi * hi - 12) < 1e-9 && lo < Math.PI && Math.PI < hi ? SHOWN : "not shown";
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q21",
  version: 1,
  title: "Show 3 < π < 2√3 from inscribed and circumscribed hexagons",
  fixed: true,
  draw: () => ({ r: 34 }),
  problems: (v) => [...(v.r >= 20 && v.r <= 45 ? [] : ["The drawing's radius is not like the exam's (20 to 45 mm)."])],
  answers: (v) => ({ "21": byExactSides(v) }),
  checks: (v) => ({ "21": byCoordinates(v) }),
  key: (v) => String(v.r),
  features: (): Features => ({ task: "show a given result", polygon: "regular hexagon", trig: "sin 30 and tan 30", numbers: "none (radius r)" }),
  slots: () => ({}),
};
export default maker;
