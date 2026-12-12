/**
 * The maths tools' moves for a construction (Tim, 12 Dec 2026; docs/tools/PRESENT-BOOKLETS.md "Construction tools"):
 * the Model board steps a construction part by part and, between two steps, the ruler and compasses on the board do
 * what a pupil does to draw the parts that step adds. The moves are worked out from the drawing itself (each arc's
 * centre, radius, start and sweep; each line's two ends), never written for one lesson, so an engine's Another one and
 * a hand-made board move the same way.
 *
 * A step is what a pupil does in one go: every arc from one centre at one width (one long arc, or above and below),
 * one ruled line, a shape's sides, or a point marked. The first arcs at a new width open the compasses against the
 * ruler first (0 on the ruler at the needle). Within a construction (its group) the arcs come before its lines, each
 * centre's arcs together, in the order the centres first appear.
 *
 * Positions are in the drawing's centimetres (x right, y up); angles in degrees anticlockwise from east, as the
 * construction's own arcs.
 */
import { pointById, type ConstructionDocument, type Envelope, type Obj } from "./index";

export type ToolPoint = { x: number; y: number };
export type ToolMove =
  /** Lay the ruler with 0 at `at` along `toward`, open the compasses against it to `radius`, then take the ruler away. */
  | { kind: "measure"; at: ToolPoint; toward: number; radius: number }
  /** Needle at `at`; the pencil draws the arc from `start` through `sweep`. */
  | { kind: "swing"; part: string; at: ToolPoint; radius: number; start: number; sweep: number }
  /** The ruler's edge along from-to; the pencil runs from `from` to `to`. */
  | { kind: "rule"; part: string; from: ToolPoint; to: ToolPoint }
  /** The pencil marks a point. */
  | { kind: "mark"; part: string; at: ToolPoint }
  /** Drawn with no tool (an angle mark, shading, text). */
  | { kind: "appear"; part: string };
export type ToolStep = { parts: string[]; moves: ToolMove[] };

const at = (d: ConstructionDocument, id: string): ToolPoint => {
  const p = pointById(d, id);
  if (!p) throw Error(`Point ${id} is not in the drawing.`);
  return { x: p.x, y: p.y };
};
const angle = (a: ToolPoint, b: ToolPoint) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/**
 * The steps that draw `parts` (object and point IDs) of a drawing, in the order a pupil draws them. Parts that draw
 * nothing (a construction's hidden crossing points) are left out.
 */
export function toolSteps(e: Envelope, parts: ReadonlySet<string>): ToolStep[] {
  const d = e.document;
  const steps: ToolStep[] = [];
  let width: number | null = null;
  const objects = d.objects.filter((o) => parts.has(o.id));
  // Runs of one construction (its group), or a single object with no group.
  const runs: Obj[][] = [];
  for (const o of objects) {
    const last = runs[runs.length - 1];
    if (o.group && last?.[0].group === o.group) last.push(o);
    else runs.push([o]);
  }
  /** Where a ruler first goes from a centre to open the compasses: along a line already drawn from it, else east. */
  const toward = (centre: string) => {
    for (const o of d.objects)
      if (o.type === "segment" && !parts.has(o.id) && (o.from === centre || o.to === centre)) return angle(at(d, centre), at(d, o.from === centre ? o.to : o.from));
    return 0;
  };
  for (const run of runs) {
    const arcs = run.filter((o): o is Extract<Obj, { type: "arc" }> => o.type === "arc");
    const buckets: { centre: string; radius: number; arcs: typeof arcs }[] = [];
    for (const a of arcs) {
      const b = buckets.find((x) => x.centre === a.center && same(x.radius, a.radius));
      if (b) b.arcs.push(a);
      else buckets.push({ centre: a.center, radius: a.radius, arcs: [a] });
    }
    for (const b of buckets) {
      const c = at(d, b.centre);
      const moves: ToolMove[] = [];
      if (width === null || !same(width, b.radius)) moves.push({ kind: "measure", at: c, toward: toward(b.centre), radius: b.radius });
      width = b.radius;
      for (const a of b.arcs) moves.push({ kind: "swing", part: a.id, at: c, radius: a.radius, start: a.start, sweep: a.sweep });
      steps.push({ parts: b.arcs.map((a) => a.id), moves });
    }
    for (const o of run) {
      if (o.type === "arc") continue;
      if (o.type === "segment") {
        const a = at(d, o.from), b = at(d, o.to), len = Math.hypot(b.x - a.x, b.y - a.y) || 1, u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
        const from = { x: a.x - u.x * o.extend[0], y: a.y - u.y * o.extend[0] }, to = { x: b.x + u.x * o.extend[1], y: b.y + u.y * o.extend[1] };
        steps.push({ parts: [o.id], moves: [{ kind: "rule", part: o.id, from, to }] });
      } else if (o.type === "polygon") {
        const pts = o.points.map((p) => at(d, p));
        steps.push({ parts: [o.id], moves: pts.map((p, i) => ({ kind: "rule" as const, part: o.id, from: p, to: pts[(i + 1) % pts.length] })) });
      } else steps.push({ parts: [o.id], moves: [{ kind: "appear", part: o.id }] });
    }
  }
  // Points marked last, in the drawing's order (a midpoint marked once its line is drawn).
  for (const p of d.points)
    if (parts.has(p.id) && (p.mark !== "none" || (p.label.text.trim() && p.label.show === "show")))
      steps.push({ parts: [p.id], moves: [{ kind: "mark", part: p.id, at: { x: p.x, y: p.y } }] });
  return steps;
}

/**
 * The parts the Model board builds up on a drawing: in a worked example (`worked`) every part of a saved construction
 * (a group); in a question, its answers. Given points and lines are there from the start.
 */
export function steppedParts(e: Envelope, worked: boolean): Set<string> {
  const d = e.document;
  const all = [...d.points, ...d.objects];
  return new Set(all.filter((x) => (worked ? !!x.group : x.role === "answer")).map((x) => x.id));
}
