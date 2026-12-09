/**
 * The sparkle pens' pictures and timing (sparkle.tsx), shared with the wet ink canvas (wetInk.ts), which paints a
 * sparkle stroke as it is written.
 */
import type { Stroke } from "./annotations";
import { sparkleWidth, type Sparkle } from "./sparkleColours";
import { sparkleTime } from "./sparkleClock";

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const textures: { grain?: string; nebula?: string } = {};
function picture(w: number, h: number, paint: (x: CanvasRenderingContext2D, w: number, h: number) => void): string {
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  let context: CanvasRenderingContext2D | null = null;
  try { context = canvas.getContext("2d"); } catch { /* No canvas (tests): plain colours stand in. */ }
  if (!context) return "";
  paint(context, w, h);
  return canvas.toDataURL();
}
/** Fine glitter grain, and a seamless nebula with stars; made once and shared by every page. */
export function glitter() {
  textures.grain ??= picture(160, 160, (x, w, h) => {
    const img = x.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) { const v = rnd(); if (v < 0.22) { img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = 40 + rnd() * 150; } else if (v < 0.5) img.data[i + 3] = 30 + rnd() * 90; }
    x.putImageData(img, 0, 0);
  });
  textures.nebula ??= picture(400, 400, (x, w, h) => {
    x.fillStyle = "#2b1470"; x.fillRect(0, 0, w, h);
    const blobs = ["#8e2ad0", "#d23a9a", "#1f6fe0", "#2fc0d8", "#9be3a8", "#4a2fd0", "#1a3fa8", "#8e2ad0"];
    // Every blob and star is drawn in all nine neighbouring tiles, so the picture repeats without a seam.
    const around = [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => [i * w, j * h]));
    for (let i = 0; i < 34; i++) {
      const cx = rnd() * w, cy = rnd() * h, r = 30 + rnd() * 80, c = blobs[i % blobs.length];
      for (const [dx, dy] of around) { const g = x.createRadialGradient(cx + dx, cy + dy, 0, cx + dx, cy + dy, r); g.addColorStop(0, c + "dd"); g.addColorStop(1, c + "00"); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    }
    for (let i = 0; i < 260; i++) {
      const sx = rnd() * w, sy = rnd() * h, a = 0.4 + rnd() * 0.6, r = rnd() < 0.9 ? 0.6 + rnd() * 0.8 : 1.6 + rnd() * 1.4;
      x.fillStyle = `rgba(255,255,255,${a})`;
      for (const [dx, dy] of around) { x.beginPath(); x.arc(sx + dx, sy + dy, r, 0, 7); x.fill(); }
    }
  });
  return textures as { grain: string; nebula: string };
}
export const RAINBOW = ["#ff2d2d", "#ff9a1a", "#ffd91a", "#2fc850", "#1aa0ff", "#3b3fd8", "#a03be0", "#ff2d8a", "#ff2d2d"];

/** Where the moving pictures are after `ms` of movement: the rainbow drifts 255 by 128 every 9 s, the galaxy 128 by 64 every 30 s. */
export const rainbowAt = (ms: number) => { const f = (ms / 9000) % 1; return `translate(${(255 * f).toFixed(2)} ${(128 * f).toFixed(2)})`; };
export const galaxyAt = (ms: number) => { const f = (ms / 30000) % 1; return `translate(${(128 * f).toFixed(2)} ${(64 * f).toFixed(2)})`; };
/** Each of the three sparkle sets fades .1 → .7 → .1, out of step with the others. */
export const twinkleAt = (ms: number, k: number) => {
  const dur = 3200 + k * 700, f = ((((ms - k * 1100) % dur) + dur) % dur) / dur;
  return (0.1 + 1.2 * (f < 0.5 ? f : 1 - f)).toFixed(3);
};

/** Glitter is painted in square tiles: only the tiles under sparkle ink, so a few strokes never repaint the whole page. */
export const TILE = 96;
export type Box = { x: number; y: number; width: number; height: number };
/** The tiles covering a pen's strokes, with room for the ink's width. */
export function inkBox(strokes: Stroke[]): Box | undefined {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) {
    const pad = sparkleWidth(s.size) + 2;
    for (const [x, y] of s.points) { x0 = Math.min(x0, x - pad); y0 = Math.min(y0, y - pad); x1 = Math.max(x1, x + pad); y1 = Math.max(y1, y + pad); }
  }
  if (!(x1 > x0)) return undefined;
  const x = Math.floor(x0 / TILE) * TILE, y = Math.floor(y0 / TILE) * TILE;
  return { x, y, width: Math.ceil(x1 / TILE) * TILE - x, height: Math.ceil(y1 / TILE) * TILE - y };
}

/** One tile's four-pointed sparkles for one set: always the same for the same tile, so they never move as ink is added. */
const tileCache = new Map<string, string>();
export function tileSparkles(i: number, j: number, k: number): string {
  const key = `${i},${j},${k}`;
  let d = tileCache.get(key);
  if (d !== undefined) return d;
  let s = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k + 1, 83492791)) >>> 0;
  s = s % 2147483646 + 1;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // About the old density of 0.00058 sparkles a square point: 5.35 a tile.
  const count = 5 + (r() < 0.35 ? 1 : 0);
  d = "";
  for (let n = 0; n < count; n++) {
    const cx = +((i + r()) * TILE).toFixed(1), cy = +((j + r()) * TILE).toFixed(1), q = +(0.85 + r()).toFixed(2), m = +(q * 0.2).toFixed(2);
    d += `M${cx} ${cy - q}L${cx + m} ${cy - m}L${cx + q} ${cy}L${cx + m} ${cy + m}L${cx} ${cy + q}L${cx - m} ${cy + m}L${cx - q} ${cy}L${cx - m} ${cy - m}Z`;
  }
  if (tileCache.size > 20000) tileCache.clear();
  tileCache.set(key, d);
  return d;
}

/** The glitter pictures as images for a canvas, made once; until they have loaded, plain colours stand in. */
const loaded: { grain?: HTMLImageElement; nebula?: HTMLImageElement } = {};
function image(key: "grain" | "nebula"): HTMLImageElement | undefined {
  const url = glitter()[key];
  if (!url) return undefined;
  if (!loaded[key]) { loaded[key] = new Image(); loaded[key].src = url; }
  return loaded[key].complete && loaded[key].naturalWidth ? loaded[key] : undefined;
}

/**
 * Wet ink (wetInk.ts): paints a sparkle stroke on a canvas set to page units, as SparkleInk shows it at this moment:
 * the drifting rainbow or galaxy, then the grain, each laid on with `paint`, which fills (or strokes) the stroke's
 * shape in the style given. Only the stroke's own pixels are touched, so a long stroke costs no more than a short one
 * for every pen event. The faint twinkling sparkles join when the pen lifts.
 */
export function paintSparkle(context: CanvasRenderingContext2D, kind: Sparkle, paint: (style: string | CanvasGradient | CanvasPattern) => void, area: { x0: number; y0: number; x1: number; y1: number }) {
  const ms = sparkleTime();
  if (kind === "rainbow") {
    // The page's gradient repeats every (255, 128) and drifts with the clock; a canvas gradient doesn't repeat, so the
    // stops are laid end to end across the stroke's box.
    const f = (ms / 9000) % 1, ox = 255 * f, oy = 128 * f, len2 = 255 * 255 + 128 * 128;
    const t = (px: number, py: number) => ((px - ox) * 255 + (py - oy) * 128) / len2;
    const ts = [t(area.x0, area.y0), t(area.x1, area.y0), t(area.x0, area.y1), t(area.x1, area.y1)];
    const t0 = Math.floor(Math.min(...ts)), t1 = Math.ceil(Math.max(...ts)), n = Math.max(1, t1 - t0);
    const g = context.createLinearGradient(ox + 255 * t0, oy + 128 * t0, ox + 255 * t1, oy + 128 * t1);
    for (let r = 0; r < n; r++) RAINBOW.forEach((c, i) => g.addColorStop(Math.min(1, (r + i / (RAINBOW.length - 1)) / n), c));
    paint(g);
  } else {
    const nebula = image("nebula"), f = (ms / 30000) % 1;
    const pattern = nebula && context.createPattern(nebula, "repeat");
    pattern?.setTransform(new DOMMatrix().translate(128 * f, 64 * f).scale(128 / nebula!.width));
    paint(pattern || "#4a2fd0");
  }
  const grain = image("grain"), pattern = grain && context.createPattern(grain, "repeat");
  if (pattern) { pattern.setTransform(new DOMMatrix().scale(45 / grain!.width)); paint(pattern); }
}
