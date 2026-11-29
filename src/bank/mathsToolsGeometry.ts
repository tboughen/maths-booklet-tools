/** Shapes and sizes of the pen's maths tools, in printed millimetres; drawn by `MathsTools.tsx`. */
export type P = [number, number];
/** Where each tool lies: positions in pixels within the tools' frame, angles in radians, the compasses' radius in mm. */
export interface MathsToolsState {
  /** `c` is the point it turns about, in mm from its middle along and across it (the middle when absent). */
  ruler?: { x: number; y: number; t: number; c?: P };
  protractor?: { x: number; y: number; t: number };
  compasses?: { x: number; y: number; r: number; a: number };
  trace?: TracingPaper;
  loupe: boolean;
}
export type MathsTool = "ruler" | "protractor" | "compasses" | "trace";

/** Ink on the tracing paper, in mm on the paper (its middle is 0, 0), so it moves, turns and flips with it. */
export interface PaperStroke { kind: "pen" | "highlighter"; colour: string; size: number; points: P[] }
/** What was under the paper when copied: a picture placed in mm about the paper's middle at that moment. */
export interface PaperCopy { src: string; at: P; w: number; h: number; t: number; flip: 1 | -1 }
/**
 * The tracing paper: its middle (frame pixels), turn (radians) and whether it is flipped over. A centre of rotation
 * (frame pixels) pins it to the page; `tPin` is its turn when pinned, so the readout says how far it has turned since.
 */
export interface TracingPaper { x: number; y: number; t: number; flip: 1 | -1; centre?: P; tPin: number; pinning?: boolean; ink: PaperStroke[]; copy?: PaperCopy }
export const PAPER_W = 120, PAPER_H = 90, PAPER_SNAP = 2.5;
export const newTracingPaper = (): TracingPaper => ({ x: NaN, y: NaN, t: 0, flip: 1, tPin: 0, ink: [] });
/** A frame point (pixels) on the paper, in paper mm; `k` is pixels per mm. */
export const paperLocal = (p: TracingPaper, [x, y]: P, k: number): P => { const [lx, ly] = rot([(x - p.x) / k, (y - p.y) / k], -p.t); return [lx * p.flip, ly]; };
/** A paper point (mm) back in frame pixels. */
export const paperWorld = (p: TracingPaper, [lx, ly]: P, k: number): P => { const [wx, wy] = rot([lx * p.flip, ly], p.t); return [p.x + wx * k, p.y + wy * k]; };
export const onPaper = ([lx, ly]: P) => Math.abs(lx) <= PAPER_W / 2 && Math.abs(ly) <= PAPER_H / 2;
/** A paper point (mm) kept on the paper: dragged past an edge, it slides along that edge. */
export const keepOnPaper = ([lx, ly]: P): P => [Math.max(-PAPER_W / 2, Math.min(PAPER_W / 2, lx)), Math.max(-PAPER_H / 2, Math.min(PAPER_H / 2, ly))];
/** How far the paper has turned since it was pinned (or since it came out), as a teacher says it. */
export function turnedText(p: TracingPaper) {
  const d = Math.round(((deg(p.t - (p.centre ? p.tPin : 0)) % 360) + 360) % 360);
  return d === 0 || d === 360 ? "Not turned" : d <= 180 ? `Turned ${d}° clockwise` : `Turned ${360 - d}° anticlockwise`;
}
/** Turns the paper by `by` radians about a frame point, keeping that point still. */
export function turnPaperAbout(p: TracingPaper, pivot: P, by: number): TracingPaper {
  const [ox, oy] = rot([p.x - pivot[0], p.y - pivot[1]], by);
  return { ...p, x: pivot[0] + ox, y: pivot[1] + oy, t: p.t + by };
}
/** Flips the paper over the upright line (on the paper) through a frame point, keeping that point still. */
export function flipPaperAbout(p: TracingPaper, pivot: P, k: number): TracingPaper {
  const l = paperLocal(p, pivot, k), flipped: TracingPaper = { ...p, flip: p.flip === 1 ? -1 : 1 }, now = paperWorld(flipped, l, k);
  return { ...flipped, x: p.x + pivot[0] - now[0], y: p.y + pivot[1] - now[1] };
}
/** Quarter turns (relative to `base`) snap within 4°. */
export function snapQuarter(t: number, base: number) {
  let rel = ((deg(t - base) % 360) + 360) % 360;
  for (const q of [0, 90, 180, 270, 360]) if (Math.abs(rel - q) <= 4) rel = q % 360;
  return base + rad(rel);
}
/** The magnifier stays off until the teacher turns it on; putting out a tool never turns it on (Tim, 29 Nov 2026). */
export const noMathsTools: MathsToolsState = { loupe: false };

export const RULER = 150, RULER_PAD = 6, RULER_H = 30, RULER_TOP = -19;
/**
 * The ruler's centre of rotation (ruler mm from its middle) kept on the ruler's scale, 0 to 15 cm, and its body:
 * dragged past an edge, it slides along that edge. It catches on whole millimetres along the scale, and within 1.5 mm
 * on the measuring edge and on the line where it starts (y 0).
 */
export function rulerPivot([x, y]: P): P {
  const left = -RULER / 2, right = RULER / 2, top = RULER_TOP, bottom = RULER_TOP + RULER_H;
  x = Math.round(Math.max(left, Math.min(right, x)));
  y = Math.max(top, Math.min(bottom, y));
  if (Math.abs(y - top) <= 1.5) y = top; else if (Math.abs(y) <= 1.5) y = 0;
  return [x, y];
}
/** Where on the scale the ruler turns about, as a teacher says it. */
export const rulerPivotText = ([x]: P) => `Turns about ${(Math.max(0, Math.min(RULER, x + RULER / 2)) / 10).toFixed(1)} cm`;
/** The ruler turned to `t` about its centre of rotation, which stays still on screen; `k` is pixels per mm. */
export function turnRulerAbout(r: { x: number; y: number; t: number; c?: P }, t: number, k: number) {
  const c = r.c ?? [0, 0], was = rot(c, r.t), now = rot(c, t);
  return { ...r, t, x: r.x + (was[0] - now[0]) * k, y: r.y + (was[1] - now[1]) * k };
}
export const PROT_R = 60, PROT_BASE = 7;
export const COMP_MIN = 2, COMP_MAX = 180;
export const deg = (r: number) => r * 180 / Math.PI, rad = (d: number) => d * Math.PI / 180;
export const rot = ([x, y]: P, t: number): P => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
/** Level and upright within 5°, as the pen's straight lines; no other angle snapping. */
export const snapAngle = (t: number) => { const d = ((deg(t) % 360) + 360) % 360; for (const k of [0, 90, 180, 270, 360]) if (Math.abs(d - k) <= 5) return rad(k % 360); return rad(d); };
export const angleText = (t: number) => `${Math.round(((deg(t) % 360) + 360) % 360)}°`;

/** Where the compasses' parts are, in mm from the needle: pencil point, hinge, and the swing handle above it. */
export function compassesShape(r: number, a: number) {
  r = Math.max(COMP_MIN, Math.min(COMP_MAX, r));
  const p: P = [r * Math.cos(a), r * Math.sin(a)], L = r / 2 + 16, mid: P = [p[0] / 2, p[1] / 2];
  // The hinge stays on the same side of the legs as they swing, so the handles never jump to the mirror side.
  const perp: P = [Math.sin(a), -Math.cos(a)];
  const h = Math.sqrt(Math.max(9, L * L - (r / 2) ** 2));
  const hinge: P = [mid[0] + perp[0] * h, mid[1] + perp[1] * h], top: P = [hinge[0] + perp[0] * 9, hinge[1] + perp[1] * 9];
  return { p, hinge, top, r };
}

/**
 * A point inside the ruler or protractor (tool-local mm) moved out to an edge; undefined if outside. The edge is the
 * nearest one, or `edge` when given, so a stroke that has met one edge stays on it instead of jumping across the tool.
 */
export interface PushedOut { point: P; edge: number }
const choose = (options: [number, P][], edge?: number): PushedOut => {
  if (edge !== undefined && options[edge]) return { point: options[edge][1], edge };
  let best = 0; options.forEach((o, i) => { if (o[0] < options[best][0]) best = i; });
  return { point: options[best][1], edge: best };
};
export function pushOutRuler([x, y]: P, edge?: number): PushedOut | undefined {
  const top = RULER_TOP, bottom = RULER_TOP + RULER_H, left = -RULER / 2 - RULER_PAD, right = RULER / 2 + RULER_PAD;
  if (x <= left || x >= right || y <= top || y >= bottom) return undefined;
  return choose([[y - top, [x, top]], [bottom - y, [x, bottom]], [x - left, [left, y]], [right - x, [right, y]]], edge);
}
export function pushOutProtractor([x, y]: P, edge?: number): PushedOut | undefined {
  const R = PROT_R + 4, d = Math.hypot(x, y);
  if (!((y <= 0 && d < R) || (y > 0 && y < PROT_BASE && Math.abs(x) < R))) return undefined;
  // Edges: 0 the base, 1 the arc (or the ends of the base strip, beside the arc).
  const around: P = y <= 0 ? (d ? [x * R / d, y * R / d] : [0, -R]) : [Math.sign(x || 1) * R, y];
  return choose([[PROT_BASE - y, [x, PROT_BASE]], [y <= 0 ? R - d : R - Math.abs(x), around]], edge);
}
