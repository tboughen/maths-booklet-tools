/**
 * The shape tool's shapes (Tim, 29 Nov 2026): lines and arrows, basic shapes, coordinate axes and grids, a ratio
 * table and grids for expanding single and double brackets. Each is drawn in millimetres about its centre at printed
 * size, as straight ruled strokes in the chosen pen's colour at 0.5 mm, so Select can move, turn and resize it like any
 * other ink. Faint lines (grid squares) are the thinnest pen in grey.
 */
/** Sent by the rail with a shape id; the layer of the page in the middle of the view drops the shape there. */
export const SHAPE_EVENT = "qb-ink-shape";
/** The shape, and the middle of the rail's view in client pixels. */
export interface ShapeDrop { id: string; x: number; y: number }

export type MmPoint = [number, number];
export interface ShapePart { points: MmPoint[]; faint?: boolean }
export interface ShapeDef { id: string; label: string; group: "Lines" | "Shapes" | "Maths"; parts: () => ShapePart[] }

const closed = (points: MmPoint[]): MmPoint[] => [...points, points[0]];
const regular = (n: number, r: number, turn = -Math.PI / 2): MmPoint[] => Array.from({ length: n }, (_, i) => [r * Math.cos(turn + (2 * Math.PI * i) / n), r * Math.sin(turn + (2 * Math.PI * i) / n)] as MmPoint);
const ellipse = (rx: number, ry: number): MmPoint[] => closed(Array.from({ length: 72 }, (_, i) => [rx * Math.cos((2 * Math.PI * i) / 72), ry * Math.sin((2 * Math.PI * i) / 72)] as MmPoint));
const head = (tip: MmPoint, from: MmPoint, size = 4): MmPoint[] => {
  const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]), s = 0.45;
  return [[tip[0] - size * Math.cos(a - s), tip[1] - size * Math.sin(a - s)], tip, [tip[0] - size * Math.cos(a + s), tip[1] - size * Math.sin(a + s)]];
};
const line = (a: MmPoint, b: MmPoint, faint?: boolean): ShapePart => ({ points: [a, b], ...(faint ? { faint } : {}) });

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

/** A table of cells: every line drawn, except the corner cell's outer edges when the corner is left open. */
function table(cols: number[], rows: number[], openCorner: boolean): ShapePart[] {
  const width = cols.reduce((a, b) => a + b, 0), height = rows.reduce((a, b) => a + b, 0);
  const left = -width / 2, top = -height / 2, xs = [left], ys = [top];
  for (const c of cols) xs.push(xs[xs.length - 1] + c);
  for (const r of rows) ys.push(ys[ys.length - 1] + r);
  const parts: ShapePart[] = [];
  ys.forEach((y, i) => parts.push(line([openCorner && i === 0 ? xs[1] : left, y], [xs[xs.length - 1], y])));
  xs.forEach((x, i) => parts.push(line([x, openCorner && i === 0 ? ys[1] : top], [x, ys[ys.length - 1]])));
  return parts;
}

export const SHAPES: ShapeDef[] = [
  { id: "line", label: "Line", group: "Lines", parts: () => [line([-30, 0], [30, 0])] },
  { id: "arrow", label: "Arrow", group: "Lines", parts: () => [line([-30, 0], [30, 0]), { points: head([30, 0], [-30, 0]) }] },
  { id: "double-arrow", label: "Double arrow", group: "Lines", parts: () => [line([-30, 0], [30, 0]), { points: head([30, 0], [-30, 0]) }, { points: head([-30, 0], [30, 0]) }] },
  { id: "square", label: "Square", group: "Shapes", parts: () => [{ points: closed([[-20, -20], [20, -20], [20, 20], [-20, 20]]) }] },
  { id: "rectangle", label: "Rectangle", group: "Shapes", parts: () => [{ points: closed([[-30, -18], [30, -18], [30, 18], [-30, 18]]) }] },
  { id: "circle", label: "Circle", group: "Shapes", parts: () => [{ points: ellipse(20, 20) }] },
  { id: "ellipse", label: "Ellipse", group: "Shapes", parts: () => [{ points: ellipse(30, 18) }] },
  { id: "triangle", label: "Triangle", group: "Shapes", parts: () => [{ points: closed([[0, -20], [25, 20], [-25, 20]]) }] },
  { id: "right-triangle", label: "Right-angled triangle", group: "Shapes", parts: () => [{ points: closed([[-22, -18], [-22, 18], [26, 18]]) }, { points: [[-22, 13], [-17, 13], [-17, 18]] }] },
  { id: "parallelogram", label: "Parallelogram", group: "Shapes", parts: () => [{ points: closed([[-20, -16], [32, -16], [20, 16], [-32, 16]]) }] },
  { id: "trapezium", label: "Trapezium", group: "Shapes", parts: () => [{ points: closed([[-16, -16], [16, -16], [30, 16], [-30, 16]]) }] },
  { id: "rhombus", label: "Rhombus", group: "Shapes", parts: () => [{ points: closed([[0, -24], [16, 0], [0, 24], [-16, 0]]) }] },
  { id: "kite", label: "Kite", group: "Shapes", parts: () => [{ points: closed([[0, -18], [16, -6], [0, 26], [-16, -6]]) }] },
  { id: "pentagon", label: "Pentagon", group: "Shapes", parts: () => [{ points: closed(regular(5, 22)) }] },
  { id: "hexagon", label: "Hexagon", group: "Shapes", parts: () => [{ points: closed(regular(6, 22, 0)) }] },
  { id: "axes", label: "Coordinate axes", group: "Maths", parts: () => axes(-50, 50, -40, 40, false) },
  { id: "axes-grid", label: "Coordinate grid", group: "Maths", parts: () => axes(-50, 50, -40, 40, true) },
  { id: "axes-first", label: "First quadrant axes", group: "Maths", parts: () => axes(0, 80, 0, 60, true).map(p => ({ ...p, points: p.points.map(([x, y]) => [x - 40, y + 30] as MmPoint) })) },
  { id: "ratio-table", label: "Ratio table", group: "Maths", parts: () => table([26, 26], [11, 11, 11, 11], false) },
  { id: "single-bracket", label: "Grid for a single bracket", group: "Maths", parts: () => table([16, 26, 26], [12, 18], true) },
  { id: "double-bracket", label: "Grid for double brackets", group: "Maths", parts: () => table([16, 26, 26], [12, 18, 18], true) },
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
