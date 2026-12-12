/**
 * Colour on the Model board (Tim, 5 and 6 December 2026: booklets print black and white, the board shows in colour, on
 * by default). Each frame of a card only adds marks to the frame before it, so what a step added is exactly the marks
 * that first appear in its frame. Those marks are painted in the step's colour and keep it in every later frame:
 * perfect points pink, the step right blue, the step up green, the x column blue and the y column green, the scaling
 * pink, the answer red, a construction's arcs and lines blue. Screen only; the printed booklet never changes.
 */
import type { ModelStage } from "../../../packages/resource-core/src/booklet-model";

export const MODEL_COLOUR = { points: "#b0125b", right: "#1565c0", up: "#2e7d32", scale: "#b0125b", answer: "#cc0000", construct: "#1565c0" } as const;
const COLUMN = [MODEL_COLOUR.right, MODEL_COLOUR.up];

type Frame = { svg: string; stage: ModelStage };

/** The marks of a drawing: elements with no child elements, and whole text elements. */
function marks(root: Element): Element[] {
  const out: Element[] = [];
  const walk = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (tag === "defs" || tag === "clippath" || tag === "title" || tag === "desc" || tag === "marker") return;
    if (tag === "text" || !el.children.length) { out.push(el); return; }
    for (const child of Array.from(el.children)) walk(child);
  };
  walk(root);
  return out;
}

function colourFor(el: Element, stage: ModelStage): string | null {
  if (el.getAttribute("stroke") === "#ffffff" || el.getAttribute("stroke") === "white" || el.getAttribute("fill") === "white" || el.getAttribute("fill") === "#ffffff") return null;
  const cell = el.closest(".ratio-cell");
  if (cell) return COLUMN[Number(cell.getAttribute("data-column"))] ?? null;
  if (el.closest(".ratio-operation, .ratio-scaling-arrow")) return MODEL_COLOUR.scale;
  // A table redrawn for its new row adds nothing of its own: only its cells and scaling are the step's.
  if (el.closest("svg[aria-label='Ratio table']")) return null;
  if (stage === "points" || stage === "right" || stage === "up" || stage === "answer" || stage === "construct") return MODEL_COLOUR[stage];
  return null;
}

/** Paints a mark, as an inline style too: the site's own graph styles (".point-labels text") would win over an attribute. */
function paint(el: Element, colour: string) {
  const set = (target: Element, prop: "fill" | "stroke") => {
    target.setAttribute(prop, colour);
    target.setAttribute("style", `${target.getAttribute("style") ?? ""};${prop}:${colour}`.replace(/^;/, ""));
  };
  const tag = el.tagName.toLowerCase();
  if (tag === "text" || tag === "tspan") {
    set(el, "fill");
    el.querySelectorAll("tspan").forEach((t) => t.hasAttribute("fill") && set(t, "fill"));
    return;
  }
  set(el, "stroke");
  const fill = el.getAttribute("fill");
  if (fill && fill !== "none") set(el, "fill");
}

/** Each frame's drawing with what every step added painted in its colour. */
export function colourFrames(frames: Frame[]): string[] {
  if (typeof DOMParser === "undefined" || frames.length < 2) return frames.map((f) => f.svg);
  const parser = new DOMParser(), out = new XMLSerializer();
  const docs = frames.map((f) => parser.parseFromString(f.svg, "image/svg+xml"));
  if (docs.some((d) => d.querySelector("parsererror"))) return frames.map((f) => f.svg);
  const keys = docs.map((d) => marks(d.documentElement).map((el) => out.serializeToString(el)));
  // How many times each mark appears in each frame.
  const counts = keys.map((list) => { const m = new Map<string, number>(); for (const k of list) m.set(k, (m.get(k) ?? 0) + 1); return m; });
  return docs.map((doc, f) => {
    if (f === 0) return frames[0].svg;
    const seen = new Map<string, number>();
    marks(doc.documentElement).forEach((el, i) => {
      const key = keys[f][i], nth = seen.get(key) ?? 0;
      seen.set(key, nth + 1);
      // The first frame that holds this many of the mark is the step that added it.
      let added = 0;
      while (added < f && (counts[added].get(key) ?? 0) <= nth) added++;
      if (added === 0) return;
      const colour = colourFor(el, frames[added].stage);
      if (colour) paint(el, colour);
    });
    return out.serializeToString(doc.documentElement);
  });
}
