/**
 * The shape tool's shapes (Tim, 29 Nov 2026): lines and arrows, triangles, quadrilaterals, polygons, coordinate axes
 * and grids, a ratio table and grids for expanding single and double brackets drawn as the Diagram Builder draws them.
 * Each is drawn in millimetres about its centre at printed size, as straight ruled strokes in the chosen pen's colour
 * at 0.5 mm, so Select can move, turn and resize it like any other ink. Faint lines (grid squares) are the thinnest
 * pen in grey.
 *
 * Shapes with corners keep them (`Corners`): when the shape is chosen with Select, a yellow dot on each movable corner
 * drags it, and the shape keeps its kind (a parallelogram stays a parallelogram, an isosceles triangle stays
 * isosceles). The corner rules work in page units with y down, so they hold however the shape was moved or turned.
 */
/** Sent by the rail with a shape id; the layer of the page in the middle of the view drops the shape there. */
export const SHAPE_EVENT = "qb-ink-shape";
/** The shape, and the middle of the rail's view in client pixels. */
/** A shape to drop at a client point, with its line's colour and thickness (one of the pen's six sizes). */
export interface ShapeDrop { id: string; x: number; y: number; colour?: string; size?: number }
/** Tools that may take a picked shape before the pages do (the tracing paper); one returns true when it took it. */
export const shapeTakers = new Set<(drop: ShapeDrop) => boolean>();

export type MmPoint = [number, number];
export interface ShapePart { points: MmPoint[]; faint?: boolean }
export type ShapeGroup = "Lines" | "Triangles" | "Quadrilaterals" | "Polygons" | "Maths";
export const SHAPE_GROUPS: readonly ShapeGroup[] = ["Lines", "Triangles", "Quadrilaterals", "Polygons", "Maths"];
/**
 * A shape drawn from its corners. `outline` draws it from corners in any units, `unit` being that many units to the
 * millimetre (for arrowheads and right-angle marks); `drag` moves corner i to p and returns every corner; `handles`
 * lists the corners that have a dot (all of them if left out).
 */
export interface Corners { start: MmPoint[]; outline: (v: MmPoint[], unit: number) => ShapePart[]; drag: (v: MmPoint[], i: number, p: MmPoint) => MmPoint[]; handles?: number[] }
/** `sides` is shown on a polygon's button, so nobody has to count them. */
export interface ShapeDef { id: string; label: string; group: ShapeGroup; parts: () => ShapePart[]; corners?: Corners; sides?: number }

const closed = (points: MmPoint[]): MmPoint[] => [...points, points[0]];
const regular = (n: number, r: number, turn = -Math.PI / 2): MmPoint[] => Array.from({ length: n }, (_, i) => [r * Math.cos(turn + (2 * Math.PI * i) / n), r * Math.sin(turn + (2 * Math.PI * i) / n)] as MmPoint);
const ellipse = (rx: number, ry: number): MmPoint[] => closed(Array.from({ length: 72 }, (_, i) => [rx * Math.cos((2 * Math.PI * i) / 72), ry * Math.sin((2 * Math.PI * i) / 72)] as MmPoint));
const head = (tip: MmPoint, from: MmPoint, size = 4): MmPoint[] => {
  const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]), s = 0.45;
  return [[tip[0] - size * Math.cos(a - s), tip[1] - size * Math.sin(a - s)], tip, [tip[0] - size * Math.cos(a + s), tip[1] - size * Math.sin(a + s)]];
};
const line = (a: MmPoint, b: MmPoint, faint?: boolean): ShapePart => ({ points: [a, b], ...(faint ? { faint } : {}) });

// Plane geometry for the corner rules.
const add = (a: MmPoint, b: MmPoint): MmPoint => [a[0] + b[0], a[1] + b[1]];
const sub = (a: MmPoint, b: MmPoint): MmPoint => [a[0] - b[0], a[1] - b[1]];
const mul = (a: MmPoint, k: number): MmPoint => [a[0] * k, a[1] * k];
const dot = (a: MmPoint, b: MmPoint) => a[0] * b[0] + a[1] * b[1];
const unitOf = (a: MmPoint): MmPoint => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
const mid = (a: MmPoint, b: MmPoint): MmPoint => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** The nearest point to p on the line through a in direction d. */
export const onLine = (p: MmPoint, a: MmPoint, d: MmPoint): MmPoint => { const u = unitOf(d); return add(a, mul(u, dot(sub(p, a), u))); };
/** p reflected in the line through a in direction d. */
export const mirror = (p: MmPoint, a: MmPoint, d: MmPoint): MmPoint => { const f = onLine(p, a, d); return sub(mul(f, 2), p); };
const perp = (d: MmPoint): MmPoint => [-d[1], d[0]];
const at = (v: MmPoint[], i: number) => v[((i % v.length) + v.length) % v.length];
const put = (v: MmPoint[], changes: [number, MmPoint][]) => { const next = v.map(p => [...p] as MmPoint); for (const [i, p] of changes) next[((i % v.length) + v.length) % v.length] = p; return next; };

const polygon = (v: MmPoint[]): ShapePart[] => [{ points: closed(v) }];
/** Any corner goes anywhere: a triangle stays a triangle, a quadrilateral a quadrilateral. */
const free = (v: MmPoint[], i: number, p: MmPoint) => put(v, [[i, p]]);
const corners = (start: MmPoint[], drag: Corners["drag"] = free, outline: Corners["outline"] = polygon, handles?: number[]): Corners => ({ start, outline, drag, ...(handles ? { handles } : {}) });
const fromCorners = (c: Corners) => () => c.outline(c.start, 1);

/** Isosceles triangle [apex, right, left]: the apex slides along the line of symmetry; a base corner takes its partner with it, mirrored. */
const isosceles: Corners["drag"] = (v, i, p) => {
  const base = mid(v[1], v[2]), axis = perp(sub(v[1], v[2]));
  if (i === 0) return put(v, [[0, onLine(p, base, axis)]]);
  return put(v, [[i, p], [3 - i, mirror(p, v[0], sub(base, v[0]))]]);
};
/** Right-angled triangle [top, corner, right]: each sharp corner slides along its own side, so the right angle stays. */
const rightTriangle: Corners["drag"] = (v, i, p) => put(v, [[i, onLine(p, v[1], sub(v[i], v[1]))]]);
const rightMark = (corner: MmPoint, a: MmPoint, b: MmPoint, size: number): ShapePart => {
  const u = mul(unitOf(sub(a, corner)), size), w = mul(unitOf(sub(b, corner)), size);
  return { points: [add(corner, u), add(add(corner, u), w), add(corner, w)] };
};
const rightTriangleOutline: Corners["outline"] = (v, unit) => [...polygon(v), rightMark(v[1], v[0], v[2], 5 * unit)];

/** Rectangle (and square): the opposite corner stays, the sides keep their directions, and a square keeps its sides equal. */
const box = (square: boolean): Corners["drag"] => (v, i, p) => {
  const opposite = at(v, i + 2), e1 = unitOf(sub(v[1], v[0])), e2 = unitOf(sub(v[3], v[0])), d = sub(p, opposite);
  let a = dot(d, e1), b = dot(d, e2);
  const was = sub(at(v, i), opposite), a0 = dot(was, e1), b0 = dot(was, e2);
  if (square) { const s = Math.max(Math.abs(a), Math.abs(b)); a = Math.sign(a || a0) * s; b = Math.sign(b || b0) * s; }
  // Never folded flat: each side keeps at least a little length, on the side it was.
  const least = 2;
  if (Math.abs(a) < least) a = Math.sign(a0) * least;
  if (Math.abs(b) < least) b = Math.sign(b0) * least;
  const next = add(opposite, add(mul(e1, a), mul(e2, b)));
  // The neighbour along e1 from the opposite corner shares its e2 offset, and the other its e1 offset.
  const n1 = at(v, i + 1), alongE1 = Math.abs(dot(sub(n1, opposite), e1)) > Math.abs(dot(sub(n1, opposite), e2));
  const byE1 = add(opposite, mul(e1, a)), byE2 = add(opposite, mul(e2, b));
  return put(v, [[i, next], [i + 1, alongE1 ? byE1 : byE2], [i + 3, alongE1 ? byE2 : byE1]]);
};
/** Parallelogram: the corner goes where it is dragged and the next corner follows, so opposite sides stay parallel and equal. */
const parallelogram: Corners["drag"] = (v, i, p) => put(v, [[i, p], [i + 1, add(p, sub(at(v, i + 2), at(v, i - 1)))]]);
/** Rhombus [top, right, bottom, left]: a corner slides along its diagonal and the opposite corner mirrors it. */
const rhombus: Corners["drag"] = (v, i, p) => {
  const centre = mid(v[0], v[2]), q = onLine(p, centre, sub(at(v, i), at(v, i + 2)));
  return put(v, [[i, q], [i + 2, sub(mul(centre, 2), q)]]);
};
/** Kite or arrowhead [top, right, bottom, left]: top and bottom slide along the line of symmetry; a side corner takes its partner, mirrored. */
const kite: Corners["drag"] = (v, i, p) => {
  const axis = sub(v[2], v[0]);
  if (i === 0 || i === 2) return put(v, [[i, onLine(p, at(v, i + 2), axis)]]);
  return put(v, [[i, p], [i + 2, mirror(p, v[0], axis)]]);
};
/** Trapezium [top left, top right, bottom right, bottom left]: the corner moves and its partner on the same parallel side keeps that side parallel. */
const trapezium: Corners["drag"] = (v, i, p) => {
  const d = sub(v[2], v[3]), partner = i ^ 1;
  return put(v, [[i, p], [partner, onLine(v[partner], p, d)]]);
};
/** Isosceles trapezium: the partner on the same parallel side mirrors the corner in the line of symmetry. */
const isoscelesTrapezium: Corners["drag"] = (v, i, p) => {
  const d = sub(v[2], v[3]), other = i < 2 ? mid(v[2], v[3]) : mid(v[0], v[1]);
  return put(v, [[i, p], [i ^ 1, mirror(p, other, perp(d))]]);
};
/** Right-angled trapezium (right angles at the left): the right-hand corners slide along their sides; a left corner slides along the upright side, taking its side with it. */
const rightTrapezium: Corners["drag"] = (v, i, p) => {
  const d = sub(v[2], v[3]), upright = sub(v[0], v[3]);
  if (i === 1 || i === 2) return put(v, [[i, onLine(p, at(v, i === 1 ? 0 : 3), d)]]);
  const q = onLine(p, at(v, i === 0 ? 3 : 0), upright), partner = i === 0 ? 1 : 2;
  return put(v, [[i, q], [partner, onLine(v[partner], q, d)]]);
};
const rightTrapeziumOutline: Corners["outline"] = (v, unit) => [...polygon(v), rightMark(v[0], v[1], v[3], 4 * unit), rightMark(v[3], v[0], v[2], 4 * unit)];

const arrowOutline = (heads: 0 | 1 | 2): Corners["outline"] => (v, unit) => [line(v[0], v[1]), ...(heads >= 1 ? [{ points: head(v[1], v[0], 4 * unit) }] : []), ...(heads === 2 ? [{ points: head(v[0], v[1], 4 * unit) }] : [])];

/** Axes through the origin with 1 cm ticks; with grid, faint 1 cm squares behind. */
function axes(x0: number, x1: number, y0: number, y1: number, grid: boolean): ShapePart[] {
  const parts: ShapePart[] = [];
  if (grid) {
    for (let x = x0; x <= x1; x += 10) if (x !== 0) parts.push(line([x, -y1], [x, -y0], true));
    for (let y = y0; y <= y1; y += 10) if (y !== 0) parts.push(line([x0, -y], [x1, -y], true));
  }
  parts.push(line([x0, 0], [x1, 0]), line([0, -y0], [0, -y1]));
  if (!grid) {
    for (let x = x0; x <= x1; x += 10) if (x !== 0) parts.push(line([x, -1.5], [x, 1.5]));
    for (let y = y0; y <= y1; y += 10) if (y !== 0) parts.push(line([-1.5, -y], [1.5, -y]));
  }
  return parts;
}

/** A table of cells with every line drawn. */
/**
 * The Diagram Builder's ratio table (packages/ratio-table-core `renderRatioSvg`): 15 mm columns, a 10 mm heading band
 * and 10 mm rows, with only the inside rules drawn, the line under the headings and the line between the columns.
 */
export const RATIO_COLUMN = 15, RATIO_ROW = 10;
function ratioTable(rows: number): ShapePart[] {
  const w = 2 * RATIO_COLUMN, h = (rows + 1) * RATIO_ROW, left = -w / 2, top = -h / 2;
  return [line([left, top + RATIO_ROW], [left + w, top + RATIO_ROW]), line([0, top], [0, top + h])];
}

/**
 * Grids for expanding and factorising, after the Diagram Builder's (packages/algebra-grid-core `create` and
 * `renderSvg`): only the inside lines drawn, no outer border, and × in the corner cell. Rows are 15 mm. The single
 * bracket grid keeps the builder's 15 mm square cells. The double bracket grids are wider than tall (Tim, 19 Dec 2026):
 * 25 mm term columns, so handwritten terms like +4x² fit, beside a 15 mm heading column, which only holds short terms
 * like x or −3.
 */
export const BRACKET_CELL = 15, BRACKET_WIDE = 25;
function bracketGrid(rows: number, cols: number, cellW = BRACKET_CELL, headW = BRACKET_CELL): ShapePart[] {
  const w = headW + (cols - 1) * cellW, h = rows * BRACKET_CELL, left = -w / 2, top = -h / 2, parts: ShapePart[] = [];
  for (let c = 1; c < cols; c++) { const x = left + headW + (c - 1) * cellW; parts.push(line([x, top], [x, top + h])); }
  for (let r = 1; r < rows; r++) parts.push(line([left, top + r * BRACKET_CELL], [left + w, top + r * BRACKET_CELL]));
  // × at the size of the builder's 12 pt heading text, in the middle of the corner cell.
  const cx = left + headW / 2, cy = top + BRACKET_CELL / 2, s = 1.1;
  parts.push(line([cx - s, cy - s], [cx + s, cy + s]), line([cx + s, cy - s], [cx - s, cy + s]));
  return parts;
}

const crosses = (a: MmPoint, b: MmPoint, c: MmPoint, d: MmPoint) => {
  const side = (p: MmPoint, q: MmPoint, r: MmPoint) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
};
/**
 * Corner i of a shape dragged to p, or undefined if that would spoil it: two corners on top of each other (a side
 * folded away) or, for a polygon, sides that cross (a trapezium turned into a bow tie). The shape then stays as it
 * was last good.
 */
export function dragCorner(c: Corners, v: MmPoint[], i: number, p: MmPoint, least = 1): MmPoint[] | undefined {
  const next = c.drag(v, i, p);
  if (next.some(q => !Number.isFinite(q[0]) || !Number.isFinite(q[1]))) return undefined;
  for (let a = 0; a < next.length; a++) for (let b = a + 1; b < next.length; b++) if (Math.hypot(next[a][0] - next[b][0], next[a][1] - next[b][1]) < least) return undefined;
  if (next.length >= 4) for (let a = 0; a < next.length; a++) for (let b = a + 2; b < next.length; b++) {
    if (a === 0 && b === next.length - 1) continue;
    if (crosses(next[a], next[a + 1], next[b], next[(b + 1) % next.length])) return undefined;
  }
  return next;
}

const shapeOf = (id: string, label: string, group: ShapeGroup, c: Corners): ShapeDef => ({ id, label, group, parts: fromCorners(c), corners: c });

export const SHAPES: ShapeDef[] = [
  shapeOf("line", "Line", "Lines", corners([[-30, 0], [30, 0]], free, arrowOutline(0))),
  shapeOf("arrow", "Arrow", "Lines", corners([[-30, 0], [30, 0]], free, arrowOutline(1))),
  shapeOf("double-arrow", "Double arrow", "Lines", corners([[-30, 0], [30, 0]], free, arrowOutline(2))),
  shapeOf("triangle", "Triangle", "Triangles", corners([[0, -20], [25, 20], [-25, 20]])),
  { id: "equilateral", label: "Equilateral triangle", group: "Triangles", parts: () => polygon(regular(3, 24).map(([x, y]) => [x, y + 6] as MmPoint)) },
  shapeOf("isosceles", "Isosceles triangle", "Triangles", corners([[0, -24], [14, 20], [-14, 20]], isosceles)),
  shapeOf("right-triangle", "Right-angled triangle", "Triangles", corners([[-22, -18], [-22, 18], [26, 18]], rightTriangle, rightTriangleOutline, [0, 2])),
  shapeOf("obtuse", "Obtuse triangle", "Triangles", corners([[-10, -14], [30, 14], [-30, 14]])),
  shapeOf("square", "Square", "Quadrilaterals", corners([[-20, -20], [20, -20], [20, 20], [-20, 20]], box(true))),
  shapeOf("rectangle", "Rectangle", "Quadrilaterals", corners([[-30, -18], [30, -18], [30, 18], [-30, 18]], box(false))),
  shapeOf("parallelogram", "Parallelogram", "Quadrilaterals", corners([[-20, -16], [32, -16], [20, 16], [-32, 16]], parallelogram)),
  shapeOf("rhombus", "Rhombus", "Quadrilaterals", corners([[0, -24], [16, 0], [0, 24], [-16, 0]], rhombus)),
  shapeOf("kite", "Kite", "Quadrilaterals", corners([[0, -18], [16, -6], [0, 26], [-16, -6]], kite)),
  shapeOf("trapezium", "Trapezium", "Quadrilaterals", corners([[-10, -16], [20, -16], [30, 16], [-30, 16]], trapezium)),
  shapeOf("isosceles-trapezium", "Isosceles trapezium", "Quadrilaterals", corners([[-16, -16], [16, -16], [30, 16], [-30, 16]], isoscelesTrapezium)),
  shapeOf("right-trapezium", "Right-angled trapezium", "Quadrilaterals", corners([[-28, -16], [10, -16], [28, 16], [-28, 16]], rightTrapezium, rightTrapeziumOutline)),
  shapeOf("arrowhead", "Arrowhead", "Quadrilaterals", corners([[0, -22], [18, 22], [0, 8], [-18, 22]], kite)),
  shapeOf("quadrilateral", "Quadrilateral", "Quadrilaterals", corners([[-18, -18], [24, -12], [16, 20], [-26, 14]])),
  { id: "pentagon", label: "Pentagon", group: "Polygons", parts: () => polygon(regular(5, 22)), sides: 5 },
  { id: "hexagon", label: "Hexagon", group: "Polygons", parts: () => polygon(regular(6, 22, 0)), sides: 6 },
  { id: "heptagon", label: "Heptagon", group: "Polygons", parts: () => polygon(regular(7, 22)), sides: 7 },
  { id: "octagon", label: "Octagon", group: "Polygons", parts: () => polygon(regular(8, 22, Math.PI / 8)), sides: 8 },
  { id: "nonagon", label: "Nonagon", group: "Polygons", parts: () => polygon(regular(9, 22)), sides: 9 },
  { id: "decagon", label: "Decagon", group: "Polygons", parts: () => polygon(regular(10, 22, 0)), sides: 10 },
  { ...shapeOf("irregular-pentagon", "Irregular pentagon", "Polygons", corners([[-4, -22], [24, -6], [16, 20], [-18, 18], [-26, -6]])), sides: 5 },
  { ...shapeOf("irregular-hexagon", "Irregular hexagon", "Polygons", corners([[-12, -20], [16, -22], [28, 0], [14, 20], [-16, 18], [-28, -2]])), sides: 6 },
  { id: "circle", label: "Circle", group: "Polygons", parts: () => [{ points: ellipse(20, 20) }] },
  { id: "ellipse", label: "Ellipse", group: "Polygons", parts: () => [{ points: ellipse(30, 18) }] },
  { id: "axes", label: "Coordinate axes", group: "Maths", parts: () => axes(-50, 50, -40, 40, false) },
  { id: "axes-grid", label: "Coordinate grid", group: "Maths", parts: () => axes(-50, 50, -40, 40, true) },
  { id: "axes-first", label: "First quadrant axes", group: "Maths", parts: () => axes(0, 80, 0, 60, true).map(p => ({ ...p, points: p.points.map(([x, y]) => [x - 40, y + 30] as MmPoint) })) },
  { id: "ratio-table", label: "Ratio table", group: "Maths", parts: () => ratioTable(3) },
  { id: "single-bracket", label: "Grid for a single bracket", group: "Maths", parts: () => bracketGrid(2, 3) },
  { id: "double-bracket", label: "Grid for double brackets", group: "Maths", parts: () => bracketGrid(3, 3, BRACKET_WIDE) },
  { id: "three-by-two-bracket", label: "Grid for a three-term bracket (3 by 2)", group: "Maths", parts: () => bracketGrid(3, 4, BRACKET_WIDE) },
];

export const shapeById = (id: string) => SHAPES.find(s => s.id === id);

/** A small picture of the shape for its button, fitted into a 32 × 32 box. */
export function shapeIcon(shape: ShapeDef): { d: string; faint: string } {
  const parts = shape.parts(), all = parts.flatMap(p => p.points);
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), size = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 1);
  const k = 26 / size, ox = 16 - ((Math.max(...xs) + x0) / 2) * k, oy = 16 - ((Math.max(...ys) + y0) / 2) * k;
  const path = (p: ShapePart) => p.points.map(([x, y], i) => `${i ? "L" : "M"}${(ox + x * k).toFixed(1)} ${(oy + y * k).toFixed(1)}`).join("");
  return { d: parts.filter(p => !p.faint).map(path).join(""), faint: parts.filter(p => p.faint).map(path).join("") };
}
