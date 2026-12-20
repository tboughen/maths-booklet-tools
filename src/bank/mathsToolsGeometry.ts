/** Shapes and sizes of the pen's maths tools, in printed millimetres; drawn by `MathsTools.tsx`. */
export type P = [number, number];
/** Where each tool lies: positions in pixels within the tools' frame, angles in radians, the compasses' radius in mm. */
export interface MathsToolsState {
  /** `c` is the point it turns about, in mm from its middle along and across it (the middle when absent). */
  ruler?: { x: number; y: number; t: number; c?: P };
  protractor?: { x: number; y: number; t: number };
  /** `flip` -1: mirrored left to right (the flip button also mirrors `a`), so the hinge stays on top (Tim, 30 Nov 2026). */
  compasses?: { x: number; y: number; r: number; a: number; flip?: 1 | -1 };
  trace?: TracingPaper;
  loupe: boolean;
  /** Where the magnifier was put down (frame pixels, its middle); NaN until it takes the place it was last at. While
   *  absent the magnifier sits on the pointer (Tim, 19 Dec 2026). */
  loupeDown?: P;
}
export type MathsTool = "ruler" | "protractor" | "compasses" | "trace";

/** Ink on the tracing paper, in mm on the paper (its middle is 0, 0), so it moves, turns and flips with it. */
/** `ruled`: a straight line or shape, drawn with sharp corners rather than smoothed. */
export interface PaperStroke { kind: "pen" | "highlighter"; colour: string; size: number; points: P[]; ruled?: boolean }
/** What was under the paper when copied: a picture placed in mm about the paper's middle at that moment. */
export interface PaperCopy { src: string; at: P; w: number; h: number; t: number; flip: 1 | -1 }
/** The sheet's left, top, right and bottom edges in mm on the paper (as its ink), so resizing never moves the ink. */
export type PaperBox = [number, number, number, number];
/**
 * The tracing paper: where its ink's 0, 0 lies (frame pixels), turn (radians), whether it is flipped over and the
 * sheet's edges about that point. A centre of rotation (frame pixels) pins it to the page; `tPin` is its turn when
 * pinned, so the readout says how far it has turned since.
 */
export interface TracingPaper { x: number; y: number; t: number; flip: 1 | -1; box: PaperBox; centre?: P; tPin: number; pinning?: boolean; ink: PaperStroke[]; copy?: PaperCopy }
export const PAPER_W = 120, PAPER_H = 90, PAPER_SNAP = 2.5;
/** The smallest sheet still holds its five buttons at a usual zoom; the largest is an A3 sheet. */
export const PAPER_MIN: P = [80, 40], PAPER_MAX: P = [420, 297];
/**
 * The tools are drawn at printed size, so they grow and shrink with the page; their buttons and handles do not (Tim,
 * 29 Nov 2026). Handles are drawn in "handle mm" and shown at `UI_PX` screen pixels each at any zoom: a turn handle is
 * about 36 px across, halfway between the first size at 100% and the smaller one (Tim, 30 Nov 2026). `k` is pixels per printed mm; this is the scale that turns
 * handle mm into printed mm.
 */
export const UI_PX = 3.1;
export const handleScale = (k: number) => UI_PX / k;
export const newTracingPaper = (): TracingPaper => ({ x: NaN, y: NaN, t: 0, flip: 1, box: [-PAPER_W / 2, -PAPER_H / 2, PAPER_W / 2, PAPER_H / 2], tPin: 0, ink: [] });
/** The sheet's edges as drawn the right way up (unflipped), for the tab, buttons and turn handle. */
export const paperSides = ({ box: [l, t, r, b], flip }: TracingPaper) => flip === 1 ? { l, t, r, b } : { l: -r, t, r: -l, b };
/** The middle of the sheet in mm on the paper (as its ink). */
export const paperMiddle = ({ box: [l, t, r, b] }: TracingPaper): P => [(l + r) / 2, (t + b) / 2];
/**
 * The sheet with the edges on side `sx` (-1 left, 1 right, 0 neither) and `sy` (-1 top, 1 bottom, 0 neither) taken to
 * a paper point, the other edges staying still; never smaller than `PAPER_MIN` or larger than `PAPER_MAX`, and never
 * pulled off a centre of rotation (`pin`, paper mm) that holds it to the page.
 */
export function resizePaperBox([l, t, r, b]: PaperBox, sx: number, sy: number, [px, py]: P, pin?: P): PaperBox {
  const [minW, minH] = PAPER_MIN, [maxW, maxH] = PAPER_MAX, clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  if (sx < 0) l = Math.min(clamp(px, r - maxW, r - minW), pin?.[0] ?? Infinity);
  if (sx > 0) r = Math.max(clamp(px, l + minW, l + maxW), pin?.[0] ?? -Infinity);
  if (sy < 0) t = Math.min(clamp(py, b - maxH, b - minH), pin?.[1] ?? Infinity);
  if (sy > 0) b = Math.max(clamp(py, t + minH, t + maxH), pin?.[1] ?? -Infinity);
  return [l, t, r, b];
}
/** A frame point (pixels) on the paper, in paper mm; `k` is pixels per mm. */
export const paperLocal = (p: TracingPaper, [x, y]: P, k: number): P => { const [lx, ly] = rot([(x - p.x) / k, (y - p.y) / k], -p.t); return [lx * p.flip, ly]; };
/** A paper point (mm) back in frame pixels. */
export const paperWorld = (p: TracingPaper, [lx, ly]: P, k: number): P => { const [wx, wy] = rot([lx * p.flip, ly], p.t); return [p.x + wx * k, p.y + wy * k]; };
export const onPaper = ([l, t, r, b]: PaperBox, [lx, ly]: P) => lx >= l && lx <= r && ly >= t && ly <= b;
/**
 * The parts of a line of paper points that lie on the sheet, cut exactly where it crosses an edge, so ink put down
 * from a smaller sheet ends where the sheet's edge hid it.
 */
export function clipToBox(points: P[], box: PaperBox): P[][] {
  const [l, t, r, b] = box, runs: P[][] = [];
  if (points.length === 1) return onPaper(box, points[0]) ? [[points[0]]] : [];
  let run: P[] = [];
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], dx = points[i][0] - ax, dy = points[i][1] - ay;
    // Liang–Barsky: the part of this segment inside the box, as t0..t1 along it.
    let t0 = 0, t1 = 1, seen = true;
    for (const [pp, q] of [[-dx, ax - l], [dx, r - ax], [-dy, ay - t], [dy, b - ay]]) {
      if (pp === 0) { if (q < 0) seen = false; continue; }
      const u = q / pp;
      if (pp < 0) t0 = Math.max(t0, u); else t1 = Math.min(t1, u);
    }
    if (!seen || t0 > t1) { if (run.length) runs.push(run); run = []; continue; }
    const from: P = [ax + dx * t0, ay + dy * t0], to: P = [ax + dx * t1, ay + dy * t1];
    if (!run.length || t0 > 0) { if (run.length) runs.push(run); run = [from]; }
    run.push(to);
    if (t1 < 1) { runs.push(run); run = []; }
  }
  if (run.length) runs.push(run);
  return runs;
}
/** A paper point (mm) kept on the paper: dragged past an edge, it slides along that edge. */
export const keepOnPaper = ([l, t, r, b]: PaperBox, [lx, ly]: P): P => [Math.max(l, Math.min(r, lx)), Math.max(t, Math.min(b, ly))];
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
/**
 * The magnifier's rail button goes round: off, then on the pointer, then put down where it was last, then off
 * (Tim, 19 Dec 2026: a real magnifying glass that follows the pointer, can be put down and is moved by its handle).
 */
export function nextLoupe(m: MathsToolsState): MathsToolsState {
  const { loupeDown, ...rest } = m;
  if (!m.loupe) return { ...rest, loupe: true };
  if (!loupeDown) return { ...rest, loupe: true, loupeDown: [NaN, NaN] };
  return { ...rest, loupe: false };
}
/** How far the magnifier's handle reaches past its rim, in screen pixels: it ends 34 px from where it meets the glass. */
export const LOUPE_HANDLE = 128;
/**
 * The way the handle points from the glass's middle: down and to the right, like a glass held in the right hand, unless
 * the handle would run past the right or bottom edge of the question area, when it points the other way.
 * `room` is the question area's width and height; `at` the glass's middle in it.
 */
export function loupeHandleAngle(at: P, room: P, size: number): number {
  const reach = (size / 2 + LOUPE_HANDLE) * Math.SQRT1_2;
  const right = at[0] + reach <= room[0] || at[0] - reach < 0, down = at[1] + reach <= room[1] || at[1] - reach < 0;
  return Math.atan2(down ? 1 : -1, right ? 1 : -1);
}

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
/**
 * The protractor at the real size of the school's 10 cm protractor (Tim, 5 Dec 2026): 50 mm from the centre to the
 * outside of the arc (0 to 180 is 100 mm along the base line), on a 4.6 mm base strip, so it matches a pupil's
 * protractor on a page printed at 100%.
 */
export const PROT_R = 50, PROT_BASE = 4.6;
export const COMP_MIN = 2, COMP_MAX = 180;
export const deg = (r: number) => r * 180 / Math.PI, rad = (d: number) => d * Math.PI / 180;
export const rot = ([x, y]: P, t: number): P => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
/** Level and upright within 5°, as the pen's straight lines; no other angle snapping. */
export const snapAngle = (t: number) => { const d = ((deg(t) % 360) + 360) % 360; for (const k of [0, 90, 180, 270, 360]) if (Math.abs(d - k) <= 5) return rad(k % 360); return rad(d); };
export const angleText = (t: number) => `${Math.round(((deg(t) % 360) + 360) % 360)}°`;

/** Where the compasses' parts are, in mm from the needle: pencil point, hinge, and the swing handle above it. */
export function compassesShape(r: number, a: number, flip: 1 | -1 = 1) {
  r = Math.max(COMP_MIN, Math.min(COMP_MAX, r));
  const p: P = [r * Math.cos(a), r * Math.sin(a)], L = r / 2 + 16, mid: P = [p[0] / 2, p[1] / 2];
  // The hinge stays on the same side of the legs as they swing, so the handles never jump to the mirror side; flipped
  // over, it is on the other side.
  const perp: P = [flip * Math.sin(a), -flip * Math.cos(a)];
  const h = Math.sqrt(Math.max(9, L * L - (r / 2) ** 2));
  const hinge: P = [mid[0] + perp[0] * h, mid[1] + perp[1] * h], top: P = [hinge[0] + perp[0] * 9, hinge[1] + perp[1] * 9];
  return { p, hinge, top, r };
}

/** The compasses' swing handle: beyond the hinge, along the line to the shape's top, by 3.5 mm and a handle radius. */
export function swingAt(hinge: P, top: P, u: number): P {
  const d = Math.hypot(top[0] - hinge[0], top[1] - hinge[1]) || 1, a = 3.5 + 5.5 * u;
  return [hinge[0] + (top[0] - hinge[0]) / d * a, hinge[1] + (top[1] - hinge[1]) / d * a];
}

/**
 * Where the compasses' radius tag sits, in mm from the needle (`u` handle mm to the printed mm): beside the swing handle
 * on the pencil's side, clear of the legs and of the flip button (which is on the other side). The animated compasses
 * and the pen's own put it in the same place, so it never jumps when a step hands them over (Tim, 19 Dec 2026).
 * `end`: the tag runs leftwards from the point.
 */
export function compassesTagAt(r: number, a: number, flip: 1 | -1 = 1, u = 1): { at: P; end: boolean } {
  const { p, hinge, top: tip } = compassesShape(r, a, flip), top = swingAt(hinge, tip, u);
  const d = Math.hypot(tip[0] - hinge[0], tip[1] - hinge[1]) || 1, axis: P = [(tip[0] - hinge[0]) / d, (tip[1] - hinge[1]) / d];
  const across: P = [axis[1], -axis[0]], side = (p[0] - hinge[0]) * across[0] + (p[1] - hinge[1]) * across[1] > 0 ? 1 : -1;
  const at: P = [top[0] + across[0] * side * 8 * u, top[1] + across[1] * side * 8 * u];
  return { at, end: across[0] * side < 0 };
}

/** The ruler's centre when its edge mark `mm` lies at `p` (screen px), turned to `t`, at `k` px per mm. */
export const rulerAt = (p: P, t: number, k: number, mm = 0): P => { const [dx, dy] = rot([(-RULER / 2 + mm) * k, RULER_TOP * k], t); return [p[0] - dx, p[1] - dy]; };
/** Where the ruler's edge mark `mm` lies on screen, the ruler centred at `c`, turned to `t`, at `k` px per mm. */
export const rulerMark = (c: P, t: number, k: number, mm = 0): P => { const [dx, dy] = rot([(-RULER / 2 + mm) * k, RULER_TOP * k], t); return [c[0] + dx, c[1] + dy]; };
/** How far (px) the ruler's corners lie outside `box`: 0 when it is all inside. */
export function rulerOverflow(c: P, t: number, k: number, box: { left: number; top: number; right: number; bottom: number }) {
  let out = 0;
  for (const x of [-RULER / 2 - RULER_PAD, RULER / 2 + RULER_PAD]) for (const y of [RULER_TOP, RULER_TOP + RULER_H]) {
    const [dx, dy] = rot([x * k, y * k], t), px = c[0] + dx, py = c[1] + dy;
    out += Math.max(0, box.left - px, px - box.right) + Math.max(0, box.top - py, py - box.bottom);
  }
  return out;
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
  const R = PROT_R, d = Math.hypot(x, y);
  if (!((y <= 0 && d < R) || (y > 0 && y < PROT_BASE && Math.abs(x) < R))) return undefined;
  // Edges: 0 the base, 1 the arc (or the ends of the base strip, beside the arc).
  const around: P = y <= 0 ? (d ? [x * R / d, y * R / d] : [0, -R]) : [Math.sign(x || 1) * R, y];
  return choose([[PROT_BASE - y, [x, PROT_BASE]], [y <= 0 ? R - d : R - Math.abs(x), around]], edge);
}
