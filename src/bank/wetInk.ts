/**
 * Wet ink (Tim, 8 Dec 2026; docs/tools/PEN-LATENCY.md): the stroke being written is drawn straight onto a small canvas
 * over the page in the pen event itself, the way OneNote draws "wet" ink, instead of re-rendering the page's whole ink
 * layer for every movement. The canvas covers only the part of the page in view, at the screen's own resolution, and
 * draws the very same outline the finished stroke will have, so nothing changes when the pen lifts and the stroke
 * becomes ordinary ("dry") ink. It is screen only, like all ink tools.
 */
import { highlighterChisel, penOutline } from "./inkShape";
import type { Stroke } from "./annotations";

export interface WetInk {
  /** Fit the canvas to the part of the page in view (a new stroke is starting). */
  begin(): void;
  /** Draw the live stroke (its points and the browser's guesses ahead), replacing the last drawing. */
  draw(stroke: Stroke): void;
  clear(): void;
}

/** The highlighter group's opacity on the page (question-bank.css, .qb-ink-highlighter). */
const HIGHLIGHTER_OPACITY = 0.9;

export function wetInk(canvas: HTMLCanvasElement, layer: SVGSVGElement, scale: () => number): WetInk {
  const context = canvas.getContext("2d");
  // Only the box the last drawing covered is cleared: clearing the whole canvas for every pen event costs far more.
  let box: { x0: number; y0: number; x1: number; y1: number } | undefined, k = 1;
  const clear = () => {
    if (!context || !box) return;
    context.clearRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
    box = undefined;
  };
  return {
    begin() {
      if (!context) return;
      const page = layer.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      // Only the visible part of the page: a page zoomed to 400% would otherwise need a canvas larger than browsers allow.
      const left = Math.max(page.left, 0), top = Math.max(page.top, 0);
      const right = Math.min(page.right, window.innerWidth), bottom = Math.min(page.bottom, window.innerHeight);
      const w = Math.max(1, Math.ceil(right - left)), h = Math.max(1, Math.ceil(bottom - top));
      const x = Math.floor(left - page.left), y = Math.floor(top - page.top);
      canvas.style.left = `${x}px`; canvas.style.top = `${y}px`; canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      clear();
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; box = undefined; }
      k = scale() || 1;
      // Page units to the canvas's pixels.
      context.setTransform(k * dpr, 0, 0, k * dpr, -x * dpr, -y * dpr);
    },
    draw(stroke) {
      if (!context) return;
      clear();
      if (stroke.kind === "highlighter") {
        context.globalAlpha = HIGHLIGHTER_OPACITY;
        context.fillStyle = stroke.colour;
        context.fill(new Path2D(highlighterChisel(stroke.points, stroke.size, stroke.ruled)));
        context.globalAlpha = 1;
      } else {
        // As InkPath draws a pen stroke: the filled outline and a half-pixel edge in the same colour.
        const path = new Path2D(penOutline(stroke.points, stroke.size, stroke.scale));
        context.fillStyle = stroke.colour; context.strokeStyle = stroke.colour;
        context.lineWidth = 0.5 / k; context.lineJoin = "round";
        context.fill(path); context.stroke(path);
      }
      // In page units, padded by the widest nib (15 mm highlighter) and a little more.
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of stroke.points) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const pad = 48 + 2 / k;
      box = { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
    },
    clear,
  };
}
