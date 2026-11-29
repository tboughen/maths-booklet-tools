/** Shapes and sizes of the pen's maths tools, in printed millimetres; drawn by `MathsTools.tsx`. */
export type P = [number, number];
/** Where each tool lies: positions in pixels within the tools' frame, angles in radians, the compasses' radius in mm. */
export interface MathsToolsState {
  ruler?: { x: number; y: number; t: number };
  protractor?: { x: number; y: number; t: number };
  compasses?: { x: number; y: number; r: number; a: number };
  loupe: boolean;
}
export type MathsTool = "ruler" | "protractor" | "compasses";
export const noMathsTools: MathsToolsState = { loupe: true };

export const RULER = 150, RULER_PAD = 6, RULER_H = 30, RULER_TOP = -19;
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
  let perp: P = [-Math.sin(a), Math.cos(a)]; if (perp[1] > 0) perp = [-perp[0], -perp[1]];
  const h = Math.sqrt(Math.max(9, L * L - (r / 2) ** 2));
  const hinge: P = [mid[0] + perp[0] * h, mid[1] + perp[1] * h], top: P = [hinge[0] + perp[0] * 9, hinge[1] + perp[1] * 9];
  return { p, hinge, top, r };
}

/** A point inside the ruler or protractor (tool-local mm) moved to the nearest edge; undefined if outside. */
export function pushOutRuler([x, y]: P): P | undefined {
  const top = RULER_TOP, bottom = RULER_TOP + RULER_H, left = -RULER / 2 - RULER_PAD, right = RULER / 2 + RULER_PAD;
  if (x <= left || x >= right || y <= top || y >= bottom) return undefined;
  const options: [number, P][] = [[y - top, [x, top]], [bottom - y, [x, bottom]], [x - left, [left, y]], [right - x, [right, y]]];
  return options.sort((m, n) => m[0] - n[0])[0][1];
}
export function pushOutProtractor([x, y]: P): P | undefined {
  const R = PROT_R + 4, d = Math.hypot(x, y);
  if (!((y <= 0 && d < R) || (y > 0 && y < PROT_BASE && Math.abs(x) < R))) return undefined;
  const options: [number, P][] = [[PROT_BASE - y, [x, PROT_BASE]]];
  if (y <= 0) options.push([R - d, d ? [x * R / d, y * R / d] : [0, -R]]);
  else options.push([R - Math.abs(x), [Math.sign(x || 1) * R, y]]);
  return options.sort((m, n) => m[0] - n[0])[0][1];
}
