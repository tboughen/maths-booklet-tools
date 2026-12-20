import { touchesStroke, type Stroke } from "./annotations";
import { shapeById } from "./inkShapes";

/** Selecting ink (Tim, 29 Nov 2026): tap a stroke or drag a box round some, then move, turn or resize them. */
export interface Box { x: number; y: number; w: number; h: number }
export type Point = [number, number];

/** Level and upright snap within 5°, as for the pen and the maths tools. */
const SNAP_DEG = 5;

export function boxOf(strokes: Stroke[]): Box | undefined {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) for (const [x, y] of s.points) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return x0 === Infinity ? undefined : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** The strokes a dragged box catches: any with a point inside it; a maths object only when the box takes all of it. */
export function strokesIn(strokes: Stroke[], a: Point, b: Point): string[] {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
  const inside = ([x, y]: Point) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  return strokes.filter(s => s.kind === "object" ? s.points.every(inside) : s.points.some(inside)).map(s => s.id);
}

/** Choosing one stroke of a shape chooses the whole shape. */
export function withGroups(strokes: Stroke[], ids: Iterable<string>): Set<string> {
  const chosen = new Set(ids), groups = new Set(strokes.filter(s => s.group && chosen.has(s.id)).map(s => s.group));
  for (const s of strokes) if (s.group && groups.has(s.group)) chosen.add(s.id);
  return chosen;
}

/** The top stroke under a point (the last drawn wins). */
export function strokeAt(strokes: Stroke[], point: Point, radius: number): Stroke | undefined {
  for (let i = strokes.length - 1; i >= 0; i--) if (touchesStroke(strokes[i], point, radius)) return strokes[i];
  return undefined;
}

export interface Change { dx: number; dy: number; angle: number; factor: number; centre: Point; anchor: Point }
export const NO_CHANGE: Change = { dx: 0, dy: 0, angle: 0, factor: 1, centre: [0, 0], anchor: [0, 0] };

/** Moves, then turns about the centre, then resizes from the anchor. */
export function transformPoint([x, y]: Point, c: Change): Point {
  if (c.factor !== 1) { x = c.anchor[0] + (x - c.anchor[0]) * c.factor; y = c.anchor[1] + (y - c.anchor[1]) * c.factor; }
  if (c.angle) {
    const cos = Math.cos(c.angle), sin = Math.sin(c.angle), px = x - c.centre[0], py = y - c.centre[1];
    x = c.centre[0] + px * cos - py * sin; y = c.centre[1] + px * sin + py * cos;
  }
  return [x + c.dx, y + c.dy];
}

export function transformStrokes(strokes: Stroke[], ids: ReadonlySet<string>, c: Change): Stroke[] {
  if (!ids.size || (c.dx === 0 && c.dy === 0 && c.angle === 0 && c.factor === 1)) return strokes;
  // Freehand pen ink takes its width from how fast it was drawn (point spacing × scale), so its scale changes
  // against the resize to keep the same look.
  // A shape's corners move with it, and its arrowheads and right-angle marks grow or shrink with a resize.
  return strokes.map(s => ids.has(s.id) ? { ...s, points: s.points.map(p => transformPoint(p, c)), ...(c.factor !== 1 && s.kind === "pen" && !s.ruled ? { scale: s.scale / c.factor } : {}), ...(s.shape ? { shape: { ...s.shape, v: s.shape.v.map(p => transformPoint(p, c)), unit: s.shape.unit * c.factor } } : {}),
    // A maths object only ever moves (it has no turn or resize handles); where its axes cross moves with it.
    ...(s.object ? { object: { ...s.object, origin: transformPoint(s.object.origin, c) } } : {}) } : s);
}

/** The turn from where the handle was grabbed to where it is now, snapping to level or upright within 5°. */
export function turnAngle(centre: Point, from: Point, to: Point): number {
  const raw = Math.atan2(to[1] - centre[1], to[0] - centre[0]) - Math.atan2(from[1] - centre[1], from[0] - centre[0]);
  const deg = ((raw * 180 / Math.PI) % 360 + 540) % 360 - 180, quarter = Math.round(deg / 90) * 90;
  return (Math.abs(deg - quarter) <= SNAP_DEG ? quarter : deg) * Math.PI / 180;
}

/** Resizing keeps the shape: the factor is how far the grabbed corner is from the anchor now, against before. */
export function sizeFactor(anchor: Point, from: Point, to: Point, smallest = 0.1): number {
  const before = Math.hypot(from[0] - anchor[0], from[1] - anchor[1]);
  if (before < 1e-6) return 1;
  const along = ((to[0] - anchor[0]) * (from[0] - anchor[0]) + (to[1] - anchor[1]) * (from[1] - anchor[1])) / before;
  return Math.max(smallest, along / before);
}

/** A readout for a turn, as the tracing paper says it. */
export const turnLabel = (angle: number) => {
  const deg = Math.round(angle * 180 / Math.PI);
  return deg === 0 ? "" : `Turned ${Math.abs(deg)}° ${deg > 0 ? "clockwise" : "anticlockwise"}`;
};

/** The one shape with corners that is chosen, if the choice is exactly one such shape; its dots can reshape it. */
export function chosenShape(strokes: Stroke[], ids: ReadonlySet<string>) {
  const chosen = strokes.filter(s => ids.has(s.id)), first = chosen[0];
  if (!first?.shape || !first.group || chosen.some(s => s.group !== first.group)) return undefined;
  const all = strokes.filter(s => s.group === first.group), def = shapeById(first.shape.id);
  // A shape with a part rubbed out (an arrowhead, say) can no longer be redrawn from its corners, so it gets no dots.
  if (!def?.corners || all.length !== chosen.length || def.corners.outline(first.shape.v, first.shape.unit).length !== all.length) return undefined;
  const handles = def.corners.handles ?? first.shape.v.map((_, i) => i);
  return { group: first.group, shape: first.shape, corners: def.corners, handles };
}

/** The shape redrawn from new corners: the same strokes, ids, colour and width, through the new outline. */
export function reshape(strokes: Stroke[], group: string, v: Point[]): Stroke[] {
  const members = strokes.filter(s => s.group === group), first = members[0], def = first?.shape && shapeById(first.shape.id);
  if (!first?.shape || !def?.corners) return strokes;
  const parts = def.corners.outline(v, first.shape.unit), shape = { ...first.shape, v };
  if (parts.length !== members.length) return strokes;
  const byId = new Map(members.map((s, i) => [s.id, { ...s, points: parts[i].points, shape }]));
  return strokes.map(s => byId.get(s.id) ?? s);
}
