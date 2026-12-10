/**
 * Wet ink (Tim, 8 Dec 2026; docs/tools/PEN-LATENCY.md): the stroke being written is drawn straight onto a small canvas
 * over the page in the pen event itself, the way OneNote draws "wet" ink, instead of re-rendering the page's whole ink
 * layer for every movement. The canvas covers only the part of the page area in view (the margin round the page too),
 * at the screen's own resolution, and draws the very same shape the finished stroke will have, so nothing changes when
 * the pen lifts and the stroke becomes ordinary ("dry") ink. Every pen type goes on it (Tim, 9 Dec 2026): pens,
 * highlighters, sparkle pens and white ink, freehand, ruled, straightened or snapped to a shape. The canvas sits in the
 * same group as the page's ink (.qb-ink-stack), which multiplies with the page as a whole, so the wet stroke covers
 * earlier ink just as the dry one will; a highlighter goes under the page's ink, as finished highlighter sits under
 * pens. Screen only, like all ink tools.
 */
import { highlighterChisel, penOutline } from "./inkShape";
import { polylinePath, type Stroke } from "./annotations";
import { isSparkle, sparkleWidth } from "./sparkleColours";
import { paintSparkle } from "./sparklePaint";

export interface WetInk {
  /** Fit the canvas to the part of the page area in view (a new stroke is starting). */
  begin(): void;
  /** Draw the live stroke (its points and the browser's guesses ahead), replacing the last drawing. */
  draw(stroke: Stroke): void;
}

/** The highlighter group's opacity on the page (question-bank.css, .qb-ink-highlighter). */
const HIGHLIGHTER_OPACITY = 0.9;

export function wetInk(canvas: HTMLCanvasElement, layer: SVGSVGElement, scale: () => number): WetInk {
  const context = canvas.getContext("2d");
  // Only the box the last drawing covered is cleared: clearing the whole canvas for every pen event costs far more.
  let box: { x0: number; y0: number; x1: number; y1: number } | undefined;
  let fitted: { left: number; top: number; width: number; height: number; k: number; s: number } | undefined;
  const clearBox = () => {
    if (!context || !box) return;
    context.clearRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
    box = undefined;
  };
  const begin = () => {
    if (!context) return;
    const page = layer.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    // The page area in view, margin included (ink may go off the page edge), but never more than the window: a page
    // zoomed to 400% would otherwise need a canvas larger than browsers allow. The area is the inside of the scrolling
    // box the ink is in: the booklet's stage, or a Model or Live board card. The canvas never reaches past it, or it
    // would make that box scroll while the pen writes (Tim, 10 Dec 2026: a card one pixel too big grew scroll bars, so
    // the Working paper and Our turn rescaled and flickered under the pen).
    const scroller = layer.closest<HTMLElement>(".qb-stage, .present-model-body");
    const rect = scroller?.getBoundingClientRect() ?? page;
    const inLeft = rect.left + (scroller?.clientLeft ?? 0), inTop = rect.top + (scroller?.clientTop ?? 0);
    const left = Math.max(inLeft, 0), top = Math.max(inTop, 0);
    const right = Math.min(scroller ? inLeft + scroller.clientWidth : rect.right, window.innerWidth);
    const bottom = Math.min(scroller ? inTop + scroller.clientHeight : rect.bottom, window.innerHeight);
    // The canvas starts on a whole screen pixel, so the browser never shifts it to the pixel grid (which put the wet
    // stroke up to a pixel away from where the finished stroke is drawn), and ends on one inside the area.
    const sx = Math.floor(left * dpr) / dpr, sy = Math.floor(top * dpr) / dpr;
    const w = Math.max(1 / dpr, Math.floor((right - sx) * dpr) / dpr), h = Math.max(1 / dpr, Math.floor((bottom - sy) * dpr) / dpr);
    const x = sx - page.left, y = sy - page.top;
    canvas.style.left = `${x}px`; canvas.style.top = `${y}px`; canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    clearBox();
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; box = undefined; }
    // Page units to screen pixels exactly as the ink layer stretches its view box over its box (which can differ a
    // little from the zoom, e.g. inside a page's border); `scale` stands in only when the layer has no view box yet.
    const view = layer.viewBox.baseVal, k = view?.width ? page.width / view.width : scale() || 1;
    const ky = view?.height ? page.height / view.height : k;
    fitted = { left: page.left, top: page.top, width: page.width, height: page.height, k, s: scale() || 1 };
    // Page units to the canvas's pixels.
    context.setTransform(k * dpr, 0, 0, ky * dpr, -x * dpr, -y * dpr);
  };
  return {
    begin,
    draw(stroke) {
      if (!context) return;
      // A pinch, zoom or scroll during the stroke moves the page: fit again so the wet ink stays under the pen.
      const page = layer.getBoundingClientRect();
      if (!fitted || !canvas.width || fitted.s !== (scale() || 1)
        || Math.abs(fitted.left - page.left) > 0.5 || Math.abs(fitted.top - page.top) > 0.5 || Math.abs(fitted.width - page.width) > 0.5 || Math.abs(fitted.height - page.height) > 0.5) begin();
      if (!fitted) return;
      clearBox();
      // A highlighter goes under the page's ink (finished highlighter sits under pen ink); everything else over it.
      canvas.classList.toggle("qb-wet-under", stroke.kind === "highlighter");
      const k = fitted.k, sparkle = isSparkle(stroke.colour) ? stroke.colour : undefined;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of stroke.points) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      // In page units, padded by the widest nib of the kind (15 mm highlighter, a sparkle pen's wider line) and a little more.
      const pad = (stroke.kind === "highlighter" ? 48 : sparkle ? sparkleWidth(stroke.size) / 2 + 6 : 12) + 2 / k;
      const area = { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
      if (stroke.kind === "highlighter") {
        // As the page's highlighter group: the chisel shape at the group's opacity.
        context.globalAlpha = HIGHLIGHTER_OPACITY; context.fillStyle = stroke.colour;
        context.fill(new Path2D(highlighterChisel(stroke.points, stroke.size, stroke.ruled)));
        context.globalAlpha = 1;
      } else if (sparkle) {
        // As SparkleInk's mask: the wider outline, or a round-ended line when ruled.
        const width = sparkleWidth(stroke.size);
        const path = new Path2D(stroke.ruled ? polylinePath(stroke.points) : penOutline(stroke.points, width, stroke.scale));
        context.lineJoin = "round"; context.lineCap = "round"; context.lineWidth = width;
        paintSparkle(context, sparkle, style => {
          if (stroke.ruled) { context.strokeStyle = style; context.stroke(path); } else { context.fillStyle = style; context.fill(path); }
        }, area);
      } else {
        // As InkPath draws a pen stroke: the filled outline and a half-pixel edge in the same colour, or a round-ended
        // line when ruled.
        context.fillStyle = stroke.colour; context.strokeStyle = stroke.colour; context.lineJoin = "round"; context.lineCap = "round";
        if (stroke.ruled) { context.lineWidth = stroke.size; context.stroke(new Path2D(polylinePath(stroke.points))); }
        else { const path = new Path2D(penOutline(stroke.points, stroke.size, stroke.scale)); context.lineWidth = 0.5 / k; context.fill(path); context.stroke(path); }
      }
      box = area;
    },
  };
}
