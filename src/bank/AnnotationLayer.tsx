import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { addPoint, isStylusEraser, polylinePath, PT_PER_MM, sizeWidth, strokePath, touchesStroke, type AnnotationTool, type Stroke, type StrokeKind } from "./annotations";
import { highlighterChisel, penOutline } from "./inkShape";
import { SparkleInk } from "./sparkle";
import { isSparkle } from "./sparkleColours";
import { guideFor, INK_ADD, type GuideMemo, type InkAddDetail } from "./inkGuide";
import { HOLD_MS, HOLD_PX, isRoughlyStraight, recogniseShape, snapLevel } from "./inkSnap";
import { boxOf, chosenShape, NO_CHANGE, reshape, sizeFactor, strokeAt, strokesIn, transformStrokes, turnAngle, turnLabel, withGroups, type Box, type Change, type Point } from "./inkSelect";
import { dragCorner, shapeById, SHAPE_EVENT, type ShapeDrop } from "./inkShapes";
import { penProbe } from "./penProbe";
import { wetInk, type WetInk } from "./wetInk";
import { delegatedInk, trailColour, type DelegatedInk } from "./delegatedInk";
import { TRAIL_WIDTH } from "./inkShape";
import { besideOffset, bind, clearWriting, copies, deleteObject, drawable, isKind, isObject, keepOnPage, kindDef, loadMathsCore, mathsCore, objectAt, objectImage, objectSize, objectSnap, placeObject, rebind, respec, thingOf, withBound, MATHS_DEFAULT_EVENT, MATHS_EVENT, type MathsDrop, type Thing } from "./mathsObjects";
import { ObjectOptions } from "./ObjectOptions";

export interface AnnotationSettings {
  tool: AnnotationTool;
  penColour: string;
  highlighterColour: string;
  penSize: number;
  highlighterSize: number;
  straight: boolean;
}

interface Props {
  strokes: Stroke[];
  width: number;
  height: number;
  scale: number;
  /** The annotation bar is open: the layer takes drawing input. Ink stays visible either way. */
  active: boolean;
  settings: AnnotationSettings;
  onCommit: (strokes: Stroke[]) => void;
  /** Only this region (an SVG path in the layer's units) takes the pen; the ink still draws everywhere. */
  hit?: string;
  /** The pen lab turns wet ink off to compare with and without it. */
  dryOnly?: boolean;
  /** The pen lab turns the system ink trail off to compare with and without it. */
  noTrail?: boolean;
}

/** Marks a pointerdown the layer has taken, so the stage's pan gesture leaves it alone. */
export type ClaimedPointerEvent = PointerEvent & { qbClaimed?: boolean };

const ERASER_RADIUS = 9;
// Points closer than this on screen to the last kept one are skipped; the shaping smooths between them.
const CAPTURE_SPACING = 2;
const LASER_LIFE = 900;
// Controls that sit on the stage (zoom bar, overview map, error messages) keep their own clicks.
const MARGIN_IGNORE = "button,a,input,select,textarea,summary,label,[role=alert],[role=dialog],.qb-view-error,.qb-overview,.qb-zoom,.qb-grid-card";
// Shared across layers: a stylus has been used here (fingers then pan instead of drawing), and Space is held (pan).
const device = { stylus: false, space: false };
if (typeof window !== "undefined") {
  window.addEventListener("keydown", event => { if (event.code === "Space" && !(event.target as HTMLElement)?.closest?.("input,select,textarea,button,summary,[contenteditable=true]")) device.space = true; });
  window.addEventListener("keyup", event => { if (event.code === "Space") device.space = false; });
  window.addEventListener("blur", () => { device.space = false; });
}
let strokeCount = 0;
// Each layer's way to abandon a finger's stroke, so a stylus landing on any page beats a palm on every page.
const touchDrops = new Set<() => void>();

type Draft =
  | { tool: "draw"; kind: StrokeKind; id: number; type: string; points: [number, number][]; start: [number, number]; ruled: boolean; predicted: [number, number][]; snapped?: "line" | "shape"; anchor: [number, number]; /** Drawn on the wet ink canvas. */ wet?: boolean }
  | { tool: "erase"; id: number; type: string; radius: number; erased: Set<string>; at?: Point }
  | { tool: "laser"; id: number; type: string }
  | { tool: "marquee"; id: number; type: string; start: Point; end: Point; add: boolean }
  | { tool: "change"; id: number; type: string; mode: "move" | "turn" | "size"; from: Point; change: Change }
  | { tool: "corner"; id: number; type: string; group: string; index: number; start: Point[]; v: Point[] };

/** The pen layer on screen nearest a client point (first on a tie): the one page that takes a drop or a paste. */
function nearestLayer(cx: number, cy: number): Element | undefined {
  let nearest: Element | undefined, best = Infinity;
  for (const layer of document.querySelectorAll(".qb-annotations.qb-annotating")) {
    const r = layer.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - cx, 0, cx - r.right), Math.max(r.top - cy, 0, cy - r.bottom));
    if (!r.width && !r.height) continue; // A hidden page (Present's starter board shows one at a time) takes nothing.
    if (d < best) { best = d; nearest = layer; }
  }
  return nearest;
}
/** What Ctrl+C copied: the strokes, the layer they came from, and how many times they were pasted back there. */
let clipboard: { from: string; strokes: Stroke[]; pasted: number } | undefined;

/** One layer at a time holds a selection: choosing ink on one page lets go of the others'. */
const SELECT_EVENT = "qb-ink-select";
// Screen pixels at any zoom.
const SELECT_PAD = 6, HANDLE_GAP = 26, HANDLE_HIT = 16, STROKE_HIT = 8;
/** Where the selection's turn and resize handles are, in page units at this zoom. */
function handlesOf(b: Box, scale: number, page: { width: number; height: number }) {
  const pad = SELECT_PAD / scale, edge = (HANDLE_HIT + 2) / scale, inside = (x: number, y: number): Point => [Math.max(edge, Math.min(page.width - edge, x)), Math.max(edge, Math.min(page.height - edge, y))];
  // Handles stay on the page, so the press reaches this page and not its neighbour: near the top the turn handle
  // goes below the ink instead.
  const above = b.y - pad - HANDLE_GAP / scale, turnY = above >= edge ? above : b.y + b.h + pad + HANDLE_GAP / scale;
  return { pad, centre: [b.x + b.w / 2, b.y + b.h / 2] as Point, turn: inside(b.x + b.w / 2, turnY), size: inside(b.x + b.w + pad, b.y + b.h + pad), anchor: [b.x - pad, b.y - pad] as Point };
}
const near = (a: Point, b: Point, r: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= r;

export function AnnotationLayer({ strokes, width, height, scale, active, settings, onCommit, hit, dryOnly, noTrail }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const wetCanvas = useRef<HTMLCanvasElement>(null);
  const sparkleId = `qb-sparkle-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [draft, setDraft] = useState<Draft>();
  // The pen lab times the moment the live stroke reaches the page.
  useLayoutEffect(() => { if (draft?.tool === "draw" && !onWet(draft)) penProbe()?.drawn(); }, [draft]);
  const [trails, setTrails] = useState<{ id: number; points: [number, number, number][] }[]>([]);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set());
  // Only ink still on the page stays chosen (undo or clear can take it away).
  const selected = useMemo(() => { const ids = new Set(strokes.map(stroke => stroke.id)); const kept = [...chosen].filter(id => ids.has(id)); return kept.length === chosen.size ? chosen : new Set(kept); }, [chosen, strokes]);
  const live = useRef({ strokes, scale, settings, onCommit, draft, selected, width, height });
  live.current = { strokes, scale, settings, onCommit, draft, selected, width, height };
  const selecting = active && settings.tool === "select";
  // A page with a grid on it loads graph-core to draw it (once for the whole site).
  const [, setCoreReady] = useState(0);
  const hasObjects = strokes.some(isObject);
  useEffect(() => { if (hasObjects && !mathsCore()) void loadMathsCore().then(() => setCoreReady(n => n + 1)); }, [hasObjects]);
  useEffect(() => { if (!selecting) setChosen(c => c.size ? new Set() : c); }, [selecting]);
  // Choosing ink here lets go of ink chosen on another page; Delete or Backspace removes what is chosen.
  useEffect(() => {
    if (!selecting) return;
    const other = (event: Event) => { if ((event as CustomEvent<string>).detail !== sparkleId) setChosen(c => c.size ? new Set() : c); };
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.closest?.("input,select,textarea,dialog,[role=dialog],[contenteditable]:not([contenteditable=false])")) return;
      // Ctrl+C copies what is chosen (a grid with its writing), to paste on this page or another (Tim, 19 Dec 2026).
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "c") {
        const { strokes: all, selected: ids } = live.current;
        if (ids.size) { clipboard = { from: sparkleId, strokes: all.filter(stroke => ids.has(stroke.id)), pasted: 0 }; event.preventDefault(); }
        return;
      }
      if ((event.key !== "Delete" && event.key !== "Backspace") || event.ctrlKey || event.metaKey || event.altKey) return;
      const { strokes: all, selected: ids, onCommit: commit } = live.current;
      if (!ids.size) return;
      event.preventDefault();
      commit(all.filter(stroke => !ids.has(stroke.id)));
      setChosen(new Set());
    };
    window.addEventListener(SELECT_EVENT, other);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener(SELECT_EVENT, other); window.removeEventListener("keydown", key); };
  }, [selecting, sparkleId]);

  useEffect(() => {
    const el = svg.current;
    if (!el || !active) return;
    let current: Draft | undefined;
    let settle = 0, hold = 0;
    const canvas = wetCanvas.current, wet: WetInk | undefined = canvas ? wetInk(canvas, el, () => live.current.scale) : undefined;
    // Where the browser can, the operating system draws the last bit of a plain pen stroke up to the pen (docs/tools/PEN-LATENCY.md).
    const trail: DelegatedInk | undefined = canvas ? delegatedInk(canvas, noTrail) : undefined;
    // The pen event the wet stroke was last drawn up to, for the trail to start from; and whether a ruler or the tracing
    // paper steered it away from the pen, when no trail may be drawn (the system would draw to the pen, not the edge).
    let trailEvent: PointerEvent | undefined, steered = false;
    // The live freehand stroke goes straight onto the wet ink canvas, with no re-render of the page's ink layer.
    const pendingStroke = (d: Extract<Draft, { tool: "draw" }>): Stroke => {
      const s = live.current.settings, highlighter = d.kind === "highlighter";
      return { id: "pending", kind: d.kind, colour: highlighter ? s.highlighterColour : s.penColour, size: highlighter ? s.highlighterSize : s.penSize, scale: live.current.scale || 1, points: d.predicted.length ? [...d.points, ...d.predicted] : d.points, ruled: d.ruled };
    };
    // The first pen event of a frame is drawn at once, so it is painted in that frame; any more before the frame (a fast
    // stylus sends two or more) are drawn once, together, at the start of the frame, so a slow laptop never draws the
    // stroke more often than the screen can show it.
    let wetFrame = 0, wetDirty = false;
    const paintWet = () => {
      // The event is taken first, so a stroke that ended before its frame leaves none for the next stroke to start from.
      const event = trailEvent; trailEvent = undefined;
      if (!(current?.tool === "draw" && onWet(current))) return;
      wet?.draw(pendingStroke(current));
      const s = live.current.settings;
      if (event && trail && current.kind === "pen" && !current.ruled && !current.predicted.length) {
        // Page units to CSS pixels, as the ink layer stretches its view box over its box.
        const k = el.getBoundingClientRect().width / (el.viewBox.baseVal?.width || 1);
        // The drawn outline also has a half-pixel edge (wetInk.ts), so the trail is as wide.
        trail.trail(event, s.penColour, s.penSize * TRAIL_WIDTH * k + 0.5);
      }
      penProbe()?.drawn();
    };
    const drawWet = (d: Extract<Draft, { tool: "draw" }>) => {
      current = d;
      if (wetFrame) { wetDirty = true; return; }
      paintWet();
      wetFrame = requestAnimationFrame(() => { wetFrame = 0; if (wetDirty) { wetDirty = false; paintWet(); } });
    };
    const set = (next: Draft | undefined) => { current = next; setDraft(next ? { ...next } as Draft : undefined); };
    // The live stroke goes on the wet ink canvas when it can, or else re-renders the page's ink layer.
    const put = (next: Extract<Draft, { tool: "draw" }>) => { if (next.wet) drawWet(next); else set(next); };
    const choose = (ids: Set<string>) => { live.current.selected = ids; setChosen(ids); if (ids.size) window.dispatchEvent(new CustomEvent(SELECT_EVENT, { detail: sparkleId })); };
    // Select: grab the turn or resize handle, or inside the chosen ink to move it; tap a stroke to choose it (Shift adds);
    // or drag a box from empty page to choose every stroke it reaches.
    const startSelect = (event: PointerEvent, point: Point) => {
      // Any press with Select lets go of ink chosen on other pages, so Delete only ever removes what is in sight.
      window.dispatchEvent(new CustomEvent(SELECT_EVENT, { detail: sparkleId }));
      const { strokes: all, scale: z, selected: ids } = live.current, scale = z || 1;
      const b = boxOf(all.filter(stroke => ids.has(stroke.id)));
      const change = (mode: "move" | "turn" | "size", centre: Point, anchor: Point) => set({ tool: "change", id: event.pointerId, type: event.pointerType, mode, from: point, change: { ...NO_CHANGE, centre, anchor } });
      // A chosen shape's yellow dots come first: drag one to move that corner, the shape keeping its kind.
      const shape = chosenShape(all, ids);
      if (shape) {
        const gap = (q: Point) => Math.hypot(point[0] - q[0], point[1] - q[1]);
        const index = shape.handles.filter(i => gap(shape.shape.v[i]) <= HANDLE_HIT / scale).sort((i, j) => gap(shape.shape.v[i]) - gap(shape.shape.v[j]))[0];
        // A corner at the corner of the box sits beside the resize handle: whichever is nearer the press wins.
        const size = b && handlesOf(b, scale, live.current).size;
        if (index !== undefined && !(size && gap(size) < gap(shape.shape.v[index]))) return set({ tool: "corner", id: event.pointerId, type: event.pointerType, group: shape.group, index, start: shape.shape.v, v: shape.shape.v });
      }
      if (b) {
        const h = handlesOf(b, scale, live.current), hit = HANDLE_HIT / scale, fixed = all.some(stroke => ids.has(stroke.id) && isObject(stroke));
        // A grid keeps its printed size: it has no turn or resize handles (its card changes its range instead).
        if (!fixed && near(point, h.turn, hit)) return change("turn", h.centre, h.anchor);
        if (!fixed && near(point, h.size, hit)) return change("size", h.centre, h.anchor);
        if (point[0] >= b.x - h.pad && point[0] <= b.x + b.w + h.pad && point[1] >= b.y - h.pad && point[1] <= b.y + b.h + h.pad && !event.shiftKey) return change("move", h.centre, h.anchor);
      }
      const hit = strokeAt(all, point, STROKE_HIT / scale);
      // Empty squares on a grid choose the grid, with its writing, to move it or open its card.
      const grid = hit ? undefined : objectAt(all, point);
      if (grid) {
        const next = withBound(all, [grid.id]);
        choose(next);
        const nb = boxOf(all.filter(stroke => next.has(stroke.id)))!, h = handlesOf(nb, scale, live.current);
        return change("move", h.centre, h.anchor);
      }
      if (hit) {
        const piece = withGroups(all, [hit.id]), next = new Set(event.shiftKey ? ids : []);
        if (event.shiftKey && next.has(hit.id)) piece.forEach(id => next.delete(id)); else piece.forEach(id => next.add(id));
        choose(next);
        if (!next.has(hit.id)) return set({ tool: "marquee", id: event.pointerId, type: event.pointerType, start: point, end: point, add: true });
        const nb = boxOf(all.filter(stroke => next.has(stroke.id)))!, h = handlesOf(nb, scale, live.current);
        return change("move", h.centre, h.anchor);
      }
      set({ tool: "marquee", id: event.pointerId, type: event.pointerType, start: point, end: point, add: event.shiftKey });
    };
    // A pen point inside the ruler or protractor is first pushed out to its edge.
    const toView = (clientX: number, clientY: number): [number, number] => {
      const rect = el.getBoundingClientRect(), s = live.current.scale || 1;
      return [(clientX - rect.left) / s, (clientY - rect.top) / s];
    };
    // Only drawing is steered: the eraser and laser go where the pointer is.
    let memo: GuideMemo = { edges: {} };
    const at = (event: PointerEvent, guided = current?.tool === "draw"): [number, number] => {
      const guide = guided ? guideFor(el) : undefined, g = guide?.(event.clientX, event.clientY, memo);
      if (guided) steered = !!g && Math.hypot(g[0] - event.clientX, g[1] - event.clientY) > 0.5;
      return toView(...(g ?? [event.clientX, event.clientY]));
    };
    // A compasses arc arrives as client points and is drawn exactly through them with the chosen pen.
    const added = (event: Event) => {
      const { points, strokes: given } = (event as CustomEvent<InkAddDetail>).detail, { strokes: existing, settings: s, onCommit: commit } = live.current, scale = live.current.scale || 1;
      if (given) {
        // The tracing paper's ink, each stroke exactly as it lay on the paper, in its own pen.
        const added = given.filter(g => g.points.length).map((g): Stroke => {
          const view = g.points.map(([x, y]) => toView(x, y));
          return { id: `s${Date.now().toString(36)}-${strokeCount++}`, kind: g.kind, colour: g.colour, size: g.size, scale, points: view.length === 1 ? [view[0], view[0]] : view, ruled: true };
        });
        if (added.length) commit([...existing, ...added.map(stroke => bind(existing, stroke))]);
        return;
      }
      if (!points || points.length < 2) return;
      commit([...existing, bind(existing, { id: `s${Date.now().toString(36)}-${strokeCount++}`, kind: "pen", colour: s.penColour, size: s.penSize, scale, points: points.map(([x, y]) => toView(x, y)), ruled: true })]);
    };
    el.addEventListener(INK_ADD, added);
    // The shape tool drops a shape at printed size in the middle of the view, on the page nearest the middle, chosen
    // so it can be moved, turned and resized straight away.
    const dropShape = (event: Event) => {
      const { id, x: cx, y: cy, colour: lineColour, size: lineSize } = (event as CustomEvent<ShapeDrop>).detail, shape = shapeById(id);
      if (!shape) return;
      // Every layer on the page makes the same choice (nearest the middle of the rail's view, first on a tie), so
      // exactly one page takes the shape even with the question and mark scheme side by side.
      let nearest: Element = el, best = Infinity;
      for (const layer of document.querySelectorAll(".qb-annotations.qb-annotating")) {
        const r = layer.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - cx, 0, cx - r.right), Math.max(r.top - cy, 0, cy - r.bottom));
        if (!r.width && !r.height) continue; // A hidden page (Present's starter board shows one at a time) takes nothing.
        if (d < best) { best = d; nearest = layer; }
      }
      if (nearest !== el) return;
      const { strokes: existing, settings: s, onCommit: commit, scale: z } = live.current, scale = z || 1;
      const parts = shape.parts(), all = parts.flatMap(p => p.points);
      const halfW = Math.max(...all.map(p => Math.abs(p[0]))) * PT_PER_MM, halfH = Math.max(...all.map(p => Math.abs(p[1]))) * PT_PER_MM;
      const rect = el.getBoundingClientRect(), vw = rect.width / scale, vh = rect.height / scale;
      // Kept on the page; a shape bigger than a short view is centred on it at printed size (resize it with Select).
      const fit = (c: number, half: number, span: number) => span < 2 * half ? span / 2 : Math.max(half, Math.min(span - half, c));
      const at: Point = [fit((cx - rect.left) / scale, halfW, vw), fit((cy - rect.top) / scale, halfH, vh)];
      const group = `g${Date.now().toString(36)}-${strokeCount++}`, colour = lineColour ?? (isSparkle(s.penColour) ? "#1b1b1b" : s.penColour), width = lineSize ?? 2;
      const page = ([x, y]: Point): Point => [at[0] + x * PT_PER_MM, at[1] + y * PT_PER_MM];
      // A shape with corners remembers them, so its yellow dots can reshape it later.
      const corners = shape.corners ? { shape: { id: shape.id, v: shape.corners.start.map(page), unit: PT_PER_MM } } : {};
      const added = parts.map((part): Stroke => ({ id: `s${Date.now().toString(36)}-${strokeCount++}`, kind: "pen", colour: part.faint ? "#a3adb8" : colour, size: sizeWidth("pen", part.faint ? 0 : width), scale, points: part.points.map(page), ruled: true, group, ...corners }));
      commit([...existing, ...added]);
      choose(new Set(added.map(stroke => stroke.id)));
    };
    window.addEventListener(SHAPE_EVENT, dropShape);
    // The Maths button drops a grid at printed size in the middle of the view, on the page nearest the middle. The
    // pen stays as it was, so the teacher carries on writing (Tim, 19 Dec 2026: the card stays shut on a drop).
    const dropMaths = (event: Event) => {
      const { x: cx, y: cy, ...sent } = (event as CustomEvent<MathsDrop>).detail, core = mathsCore();
      // A saved default the renderer cannot draw drops the kind's own default instead of an empty frame.
      const thing = drawable(sent.kind, sent.spec) ?? (isKind(sent.kind) ? drawable(sent.kind, kindDef(sent.kind).fallback) : undefined);
      if (!core || !thing || nearestLayer(cx, cy) !== el) return;
      const { strokes: existing, onCommit: commit, scale: z, width, height } = live.current, scale = z || 1, rect = el.getBoundingClientRect();
      commit([...existing, placeObject(objectSize(core, thing), thing, [(cx - rect.left) / scale, (cy - rect.top) / scale], { width, height })]);
    };
    window.addEventListener(MATHS_EVENT, dropMaths);
    // Ctrl+V puts the copy on the page nearest the middle of the window: in the same place on another page, or a
    // little down and across on the page it came from, so it never hides the original.
    const paste = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "v" || !clipboard) return;
      if ((event.target as HTMLElement)?.closest?.("input,select,textarea,[contenteditable]:not([contenteditable=false])")) return;
      if (nearestLayer(window.innerWidth / 2, window.innerHeight / 2) !== el) return;
      event.preventDefault();
      const same = clipboard.from === sparkleId, step = same ? (++clipboard.pasted) * 5 * PT_PER_MM : 0;
      const added = copies(clipboard.strokes, step, step), { strokes: existing, onCommit: commit, width, height } = live.current, ids = new Set(added.map(stroke => stroke.id));
      // Pasted writing belongs to whatever grid it lands on; a pasted grid stays on the page.
      commit(rebind(keepOnPage([...existing, ...added], ids, { width, height }), ids));
      choose(withBound([...existing, ...added], ids));
    };
    window.addEventListener("keydown", paste);
    const eraseAt = (draft: Extract<Draft, { tool: "erase" }>, point: [number, number]) => {
      let changed = false;
      for (const stroke of live.current.strokes) if (!draft.erased.has(stroke.id) && touchesStroke(stroke, point, draft.radius)) { draft.erased.add(stroke.id); changed = true; }
      if (changed) set(draft);
    };
    // Abandons a stroke without committing it: no ink, no undo step.
    // A pinch keeps the finger's capture, so the stage zoom still follows it off the stage.
    const drop = (draft: Draft, release = true) => {
      if (draft.tool === "draw") penProbe()?.lifted();
      if (draft.tool === "laser") setTrails(t => t.filter(trail => trail.id !== draft.id));
      clearTimeout(hold);
      if (release) try { el.releasePointerCapture(draft.id); } catch { /* Capture is optional. */ }
      set(undefined);
    };
    const dropTouch = () => { if (current?.type === "touch") drop(current); };
    touchDrops.add(dropTouch);
    const down = (event: PointerEvent) => {
      const { settings: s } = live.current;
      // A stylus beats a finger: a palm that landed first, on any page, loses its stroke and the stylus draws.
      if (event.pointerType === "pen") { device.stylus = true; for (const dropOne of touchDrops) dropOne(); }
      const stylusEraser = isStylusEraser(event);
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (device.space && event.pointerType === "mouse") return;
      const tool = stylusEraser ? "eraser" : s.tool;
      // The spotlight takes its own presses (Spotlight.tsx); none ever reach the page.
      if (tool === "hand" || tool === "spotlight") return;
      if (event.pointerType === "touch") {
        // Palm rejection: once a stylus is in use, fingers pan and pinch.
        if (device.stylus) return;
        // A second finger means a pinch: drop the stroke and let the stage zoom.
        if (current) { if (current.type === "touch") drop(current, false); return; }
      }
      if (current) return;
      (event as ClaimedPointerEvent).qbClaimed = true;
      event.preventDefault();
      try { el.setPointerCapture(event.pointerId); } catch { /* Capture is optional. */ }
      memo = { edges: {} };
      const point = at(event, tool === "pen" || tool === "highlighter");
      if (tool === "select") startSelect(event, point);
      else if (tool === "eraser") {
        const draft: Draft = { tool: "erase", id: event.pointerId, type: event.pointerType, radius: ERASER_RADIUS, erased: new Set(), at: point };
        set(draft); eraseAt(draft, point);
      } else if (tool === "laser") {
        set({ tool: "laser", id: event.pointerId, type: event.pointerType });
        setTrails(t => [...t, { id: event.pointerId, points: [[point[0], point[1], performance.now()]] }]);
      } else {
        const start: Draft = { tool: "draw", kind: tool, id: event.pointerId, type: event.pointerType, points: [point], start: point, ruled: false, predicted: [], anchor: point, wet: !!wet };
        set(start);
        if (start.wet) { wet!.begin(); drawWet(start); }
        holdStill();
      }
    };
    // Draw and hold: when the pen stays still for HOLD_MS at the end of a freehand stroke, a rough shape snaps to a
    // circle, ellipse, triangle, quadrilateral, pentagon or hexagon, and a rough line snaps straight.
    const snap = () => {
      if (current?.tool !== "draw" || current.ruled) return;
      const scale = live.current.scale || 1, shape = recogniseShape(current.points, scale);
      if (shape) { put({ ...current, points: shape.points, ruled: true, predicted: [], snapped: "shape" }); return; }
      if (isRoughlyStraight(current.points, scale)) put({ ...current, points: ruledLine(current.start, current.points[current.points.length - 1]), ruled: true, predicted: [], snapped: "line" });
    };
    // A straight line on a grid snaps both ends to the nearest half square (Tim, 19 Dec 2026); elsewhere it is level
    // or upright within 5°, as before.
    const ruledLine = (start: Point, end: Point): [number, number][] => {
      const all = live.current.strokes, level = snapLevel(start, end);
      return objectAt(all, start) ? [objectSnap(all, start), objectSnap(all, level)] : [start, level];
    };
    const holdStill = () => { clearTimeout(hold); hold = window.setTimeout(snap, HOLD_MS); };
    const move = (event: PointerEvent) => {
      if (!current || event.pointerId !== current.id) return;
      const events = event.getCoalescedEvents?.() ?? [];
      const points = (events.length ? events : [event]).map(e => at(e));
      if (current.tool === "erase") {
        for (const p of points) eraseAt(current, p);
        // A finger or stylus shows no pointer while it touches, so the eraser is drawn under it (Tim, 30 Nov 2026).
        if (current.type !== "mouse") { current.at = points[points.length - 1]; set(current); }
        return;
      }
      if (current.tool === "marquee") { set({ ...current, end: points[points.length - 1] }); return; }
      if (current.tool === "corner") {
        const end = points[points.length - 1], shape = chosenShape(live.current.strokes, live.current.selected);
        const v = shape && dragCorner(shape.corners, current.start, current.index, end, 2 / (live.current.scale || 1));
        if (v) set({ ...current, v });
        return;
      }
      if (current.tool === "change") {
        const end = points[points.length - 1], c = current.change;
        const next: Change = current.mode === "move" ? { ...c, dx: end[0] - current.from[0], dy: end[1] - current.from[1] }
          : current.mode === "turn" ? { ...c, angle: turnAngle(c.centre, current.from, end) }
          : { ...c, factor: sizeFactor(c.anchor, current.from, end) };
        set({ ...current, change: next });
        return;
      }
      if (current.tool === "laser") {
        const now = performance.now(), id = current.id;
        setTrails(t => t.map(trail => trail.id === id ? { ...trail, points: [...trail.points, ...points.map(p => [p[0], p[1], now] as [number, number, number])] } : trail));
        return;
      }
      const end = points[points.length - 1];
      // A snapped shape stays put until the pen lifts; a snapped or ruled line follows the pen, level when nearly level.
      if (current.snapped === "shape") return;
      if (current.snapped === "line" || live.current.settings.straight || event.shiftKey) {
        penProbe()?.moved(event, events.length ? events : [event], []);
        put({ ...current, points: ruledLine(current.start, end), ruled: true, predicted: [] });
        return;
      }
      const scale = live.current.scale || 1;
      if (Math.hypot(end[0] - current.anchor[0], end[1] - current.anchor[1]) * scale > HOLD_PX) { current = { ...current, anchor: end }; holdStill(); }
      let next = current.points;
      for (const p of points) next = addPoint(next, p, CAPTURE_SPACING / Math.max(live.current.scale, 0.01));
      // The browser's guess at where the pen goes next is drawn on the end of the live stroke to hide lag, and is
      // replaced by each new reading, so it is never kept.
      // With a system ink trail the system draws to the pen itself, so no guess is drawn (it would overshoot the trail).
      const free = !steered && current.kind === "pen" && trailColour(live.current.settings.penColour) && !!trail?.ready;
      const ahead = free ? [] : (event.getPredictedEvents?.() ?? []).slice(0, 2), predicted = ahead.map(e => at(e));
      const changed = next !== current.points || predicted.length > 0 || current.predicted.length > 0;
      // After a held Shift the stroke goes back to freehand.
      if (changed || current.ruled) {
        penProbe()?.moved(event, events.length ? events : [event], ahead);
        // The trail starts where the wet stroke ends: only when the pen's own position was captured as the stroke's end
        // (a reading too close to the last point is skipped, and the trail would start past the ink).
        const tip = next[next.length - 1], last = points[points.length - 1];
        trailEvent = free && next !== current.points && tip[0] === last[0] && tip[1] === last[1] ? event : undefined;
        put({ ...current, points: next, ruled: false, predicted });
      }
      // If the pen comes to rest, take the guess away rather than leave it overshooting until the pen lifts.
      clearTimeout(settle);
      if (predicted.length) settle = window.setTimeout(() => {
        if (current?.tool !== "draw" || !current.predicted.length) return;
        put({ ...current, predicted: [] });
      }, 60);
    };
    const up = (event: PointerEvent) => {
      if (!current || event.pointerId !== current.id) return;
      const done = current; set(undefined); trailEvent = undefined;
      if (done.tool === "draw") penProbe()?.lifted();
      clearTimeout(hold);
      try { el.releasePointerCapture(event.pointerId); } catch { /* Capture is optional. */ }
      if (event.type === "pointercancel") return;
      const { strokes: existing, settings: s, onCommit: commit } = live.current;
      if (done.tool === "erase") { if (done.erased.size) commit(existing.filter(stroke => !done.erased.has(stroke.id))); return; }
      if (done.tool === "laser") return;
      if (done.tool === "marquee") {
        const scale = live.current.scale || 1, tap = Math.hypot(done.end[0] - done.start[0], done.end[1] - done.start[1]) * scale < 4;
        const caught = tap ? [] : withBound(existing, withGroups(existing, strokesIn(existing, done.start, done.end)));
        choose(new Set([...(done.add ? live.current.selected : []), ...caught]));
        return;
      }
      if (done.tool === "change") {
        const ids = live.current.selected, moved = transformStrokes(existing, ids, done.change);
        // Writing moved on its own belongs to whatever grid it now starts on; a moved grid keeps its own.
        const next = existing.some(stroke => ids.has(stroke.id) && isObject(stroke)) ? moved : rebind(moved, ids);
        if (next !== existing) commit(next);
        return;
      }
      // A tap on a dot that moves nothing adds no undo step.
      if (done.tool === "corner") { if (done.v !== done.start) { const next = reshape(existing, done.group, done.v); if (next !== existing) commit(next); } return; }
      const highlighter = done.kind === "highlighter";
      // The pen's last position is kept even when it was too close to the previous point to be captured.
      const last = at(event, true), points = done.ruled ? done.points : [...done.points];
      if (!done.ruled && points.length > 1) { const end = points[points.length - 1]; if (end[0] !== last[0] || end[1] !== last[1]) points.push(last); }
      commit([...existing, bind(existing, { id: `s${Date.now().toString(36)}-${strokeCount++}`, kind: done.kind, colour: highlighter ? s.highlighterColour : s.penColour, size: highlighter ? s.highlighterSize : s.penSize, scale: live.current.scale || 1, points, ...(done.ruled ? { ruled: true } : {}) })]);
    };
    // The white space around the page is part of the board too: a pen-down there draws on the nearest page,
    // whose layer then takes the pointer, so the stroke can run on and off the page freely.
    const stage = el.closest<HTMLElement>(".qb-stage");
    const margin = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!stage || !target || target.closest(".qb-annotations") || target.closest(MARGIN_IGNORE)) return;
      let nearest: Element | undefined, best = Infinity;
      for (const layer of stage.querySelectorAll(".qb-annotations.qb-annotating")) {
        const r = layer.getBoundingClientRect();
        if (!r.width && !r.height) continue; // A hidden page takes no margin strokes.
        const d = Math.hypot(Math.max(r.left - event.clientX, 0, event.clientX - r.right), Math.max(r.top - event.clientY, 0, event.clientY - r.bottom));
        if (d < best) { best = d; nearest = layer; }
      }
      if (nearest === el) down(event);
    };
    stage?.addEventListener("pointerdown", margin, true);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    // A pen lifted over the toolbar, or anywhere capture did not reach, still ends its stroke.
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      clearTimeout(settle);
      clearTimeout(hold);
      touchDrops.delete(dropTouch);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      stage?.removeEventListener("pointerdown", margin, true);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener(INK_ADD, added);
      window.removeEventListener(SHAPE_EVENT, dropShape);
      window.removeEventListener(MATHS_EVENT, dropMaths);
      window.removeEventListener("keydown", paste);
      setDraft(undefined);
      cancelAnimationFrame(wetFrame); trailEvent = undefined;
      clearWet(canvas);
    };
  }, [active, sparkleId, dryOnly, noTrail]);
  // The wet ink comes off as soon as the page shows the stroke some other way: the finished stroke (in the same render
  // that commits it), a snapped shape or line, or nothing at all when the stroke is dropped.
  useLayoutEffect(() => { if (!(draft?.tool === "draw" && onWet(draft))) clearWet(wetCanvas.current); }, [draft, strokes]);

  // The laser trail fades out behind the pointer.
  useEffect(() => {
    if (!trails.length) return;
    const frame = requestAnimationFrame(() => {
      const cutoff = performance.now() - LASER_LIFE;
      setTrails(t => t.map(trail => ({ ...trail, points: trail.points.filter(p => p[2] >= cutoff) })).filter(trail => trail.points.length || live.current.draft?.id === trail.id));
    });
    return () => cancelAnimationFrame(frame);
  }, [trails]);

  const erased = draft?.tool === "erase" ? draft.erased : undefined;
  const kept = erased?.size ? strokes.filter(stroke => !erased.has(stroke.id)) : strokes;
  // Chosen ink follows a move, turn or resize live; it is committed as one undoable step when the pointer lifts.
  const visible = draft?.tool === "change" ? transformStrokes(kept, selected, draft.change) : draft?.tool === "corner" ? reshape(kept, draft.group, draft.v) : kept;
  if (!active && !visible.length && !trails.length) return null;
  const s = settings;
  const pending: Stroke | undefined = draft?.tool === "draw" && !onWet(draft) ? { id: "pending", kind: draft.kind, colour: draft.kind === "highlighter" ? s.highlighterColour : s.penColour, size: draft.kind === "highlighter" ? s.highlighterSize : s.penSize, scale: scale || 1, points: draft.predicted.length ? [...draft.points, ...draft.predicted] : draft.points, ruled: draft.ruled } : undefined;
  const path = (stroke: Stroke, key: string) => <InkPath key={key} stroke={stroke}/>;
  // A grid's card shows when the choice is one grid (with its writing).
  const chosenGrids = selecting ? strokes.filter(stroke => isObject(stroke) && selected.has(stroke.id)) : [];
  const cardFor = chosenGrids.length === 1 && [...selected].every(id => id === chosenGrids[0].id || strokes.find(stroke => stroke.id === id)?.on === chosenGrids[0].id) ? chosenGrids[0] : undefined;
  // The page's ink and the wet ink canvas share one group, which multiplies with the page as a whole: inside it the wet
  // stroke paints over earlier ink just as the finished stroke will (Tim, 9 Dec 2026: dry ink showed through wet ink).
  // The grid's card sits beside the ink stack, not in it: the stack lets the pointer through and multiplies with the page.
  return <><div className="qb-ink-stack"><svg ref={svg} className={`qb-annotations${active ? ` qb-annotating qb-tool-${s.tool}` : ""}`} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true" data-strokes={visible.length} style={hit !== undefined ? { pointerEvents: "none" } : undefined}>
    {hit !== undefined && active && <path className="qb-ink-hit" d={hit} fill="transparent" fillRule="evenodd" style={{ pointerEvents: "all" }}/>}
    {hasObjects && <g className="qb-ink-objects">{visible.filter(isObject).map(stroke => <MathsObjectView key={stroke.id} stroke={stroke}/>)}</g>}
    <g className="qb-ink-highlighter">{visible.filter(stroke => stroke.kind === "highlighter").map(stroke => path(stroke, stroke.id))}{pending?.kind === "highlighter" && path(pending, "pending")}</g>
    <g className="qb-ink-pen">{visible.filter(stroke => stroke.kind === "pen" && !isSparkle(stroke.colour)).map(stroke => path(stroke, stroke.id))}{pending?.kind === "pen" && !isSparkle(pending.colour) && path(pending, "pending")}</g>
    <SparkleInk strokes={pending?.kind === "pen" && isSparkle(pending.colour) ? [...visible, pending] : visible} width={width} height={height} id={sparkleId}/>
    {selecting && <Selection strokes={visible} selected={selected} draft={draft} scale={scale || 1} page={{ width, height }}/>}
    {draft?.tool === "erase" && draft.at && draft.type !== "mouse" && <EraserMark at={draft.at} scale={scale || 1}/>}
    <g className="qb-ink-laser">{trails.map(trail => <path key={trail.id} d={strokePath(trail.points.map(p => [p[0], p[1]]))} stroke="#ff2a2a" strokeWidth={5 / Math.max(scale, 0.01)} fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}</g>
  </svg>{active && !dryOnly && <canvas ref={wetCanvas} className="qb-wet-ink" aria-hidden="true"/>}</div>
  {selecting && !draft && cardFor && <ObjectCard grid={cardFor} strokes={strokes} page={{ width, height }} onCommit={onCommit} onChoose={setChosen}/>}</>;
}

/** The live stroke is on the wet ink canvas from start to lift, whenever the layer has one. */
const onWet = (d: Extract<Draft, { tool: "draw" }>) => !!d.wet;
/** Empties the canvas and gives back its memory (every page has one); the next stroke sizes it again. */
function clearWet(canvas: HTMLCanvasElement | null) {
  if (canvas && canvas.width) { canvas.width = 0; canvas.height = 0; }
}

/**
 * The eraser drawn where a finger or stylus is rubbing out, at the size of the eraser pointer a mouse shows: its dotted
 * target marks the point that rubs out. Screen only, like all ink tools.
 */
function EraserMark({ at, scale }: { at: Point; scale: number }) {
  return <g className="qb-eraser-mark" transform={`translate(${at[0]} ${at[1]}) scale(${1 / scale}) translate(-6.5 -6.5)`} pointerEvents="none" data-eraser="true">
    <g transform="translate(-3.7 -3.86) rotate(35 20 20)">
      <rect x="11" y="14" width="18" height="11" rx="1.5" fill="#f4b3cb"/><rect x="11.6" y="20.6" width="16.8" height="3.8" rx="1" fill="#de86a9"/>
      <rect x="11" y="14" width="18" height="11" rx="1.5" fill="none" stroke="#33415c" strokeWidth="1.3"/>
    </g>
    <g stroke="#33415c" strokeWidth="1" strokeDasharray="1.5 1.5"><line x1="1" y1="6.5" x2="12" y2="6.5"/><line x1="6.5" y1="1" x2="6.5" y2="12"/></g>
    <circle cx="6.5" cy="6.5" r="1.6" fill="#33415c"/>
  </g>;
}

/** The chosen ink's dashed box with its turn handle (top) and resize handle (corner), and the box being dragged. */
function Selection({ strokes, selected, draft, scale, page }: { strokes: Stroke[]; selected: ReadonlySet<string>; draft?: Draft; scale: number; page: { width: number; height: number } }) {
  const line = 1.5 / scale, b = selected.size ? boxOf(strokes.filter(stroke => selected.has(stroke.id))) : undefined;
  const marquee = draft?.tool === "marquee" ? draft : undefined, h = b && handlesOf(b, scale, page), r = 8 / scale;
  const turning = draft?.tool === "change" && draft.mode === "turn" ? turnLabel(draft.change.angle) : "";
  const shape = chosenShape(strokes, selected);
  // A chosen grid only moves, so it shows no turn or resize handle.
  const fixed = strokes.some(stroke => selected.has(stroke.id) && stroke.kind === "object");
  return <g className="qb-ink-selection" fill="none" stroke="#1d6fd6" strokeWidth={line}>
    {marquee && <rect x={Math.min(marquee.start[0], marquee.end[0])} y={Math.min(marquee.start[1], marquee.end[1])} width={Math.abs(marquee.end[0] - marquee.start[0])} height={Math.abs(marquee.end[1] - marquee.start[1])} strokeDasharray={`${4 / scale} ${3 / scale}`} fill="#1d6fd614"/>}
    {b && h && <>
      <rect x={b.x - h.pad} y={b.y - h.pad} width={b.w + 2 * h.pad} height={b.h + 2 * h.pad} strokeDasharray={`${5 / scale} ${4 / scale}`}/>
      {!fixed && <>
      <line x1={h.turn[0]} y1={h.turn[1] < b.y ? h.turn[1] + r : h.turn[1] - r} x2={h.turn[0]} y2={h.turn[1] < b.y ? b.y - h.pad : b.y + b.h + h.pad}/>
      <circle cx={h.turn[0]} cy={h.turn[1]} r={r} fill="#fff" data-handle="turn"/>
      <path d={`M${h.turn[0] - r * 0.45} ${h.turn[1] + r * 0.1}a${r * 0.5} ${r * 0.5} 0 1 1 ${r * 0.45} ${r * 0.45}`} strokeWidth={line * 0.9}/>
      <rect x={h.size[0] - r * 0.8} y={h.size[1] - r * 0.8} width={r * 1.6} height={r * 1.6} fill="#fff" data-handle="size"/>
      </>}
      {shape?.handles.map(i => <circle key={i} cx={shape.shape.v[i][0]} cy={shape.shape.v[i][1]} r={r * 0.8} fill="#ffd400" stroke="#8a6d00" strokeWidth={line * 0.8} data-handle="corner"/>)}
      {turning && <text x={h.turn[0] + r * 1.6} y={h.turn[1] + r * 0.4} fill="#1d6fd6" stroke="#fff" strokeWidth={3 / scale} paintOrder="stroke" fontSize={13 / scale} fontFamily="Inter, system-ui, sans-serif">{turning}</text>}
    </>}
  </g>;
}

/**
 * One stroke of ink. Freehand pen ink is a filled, smoothed outline that is thicker when slow and tapers at the ends,
 * with a hairline edge so it looks crisp; the highlighter is an upright chisel band; ruled strokes go exactly through
 * their points. Finished strokes are memoised, so only the stroke being drawn is reshaped on each move.
 */
const InkPath = memo(function InkPath({ stroke }: { stroke: Stroke }) {
  if (stroke.kind === "highlighter") return <path d={highlighterChisel(stroke.points, stroke.size, stroke.ruled)} fill={stroke.colour}/>;
  if (stroke.ruled) return <path d={polylinePath(stroke.points)} stroke={stroke.colour} strokeWidth={stroke.size} fill="none" strokeLinecap="round" strokeLinejoin="round"/>;
  return <path d={penOutline(stroke.points, stroke.size, stroke.scale)} fill={stroke.colour} stroke={stroke.colour} strokeWidth={0.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>;
});

/** A maths object as its renderer draws it, at printed size in its box; a faint frame until the renderers have loaded. */
function MathsObjectView({ stroke }: { stroke: Stroke }) {
  const core = mathsCore(), thing = thingOf(stroke), src = core && thing && objectImage(core, thing);
  const [[x0, y0], [x1, y1]] = stroke.points, x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
  if (!src) return <rect x={x} y={y} width={w} height={h} fill="none" stroke="#c8d4e2" strokeDasharray="4 3" data-object={stroke.object?.kind}/>;
  return <image href={src} x={x} y={y} width={w} height={h} preserveAspectRatio="none" data-object={stroke.object?.kind}/>;
}

/**
 * A chosen object's card, just above it: its settings (presets and More settings, changed in place with undo), Copy
 * (an exact copy beside it, writing included), Clear writing and Delete (the object and its writing). Tim, 19 Dec 2026.
 */
function ObjectCard({ grid, strokes, page, onCommit, onChoose }: { grid: Stroke; strokes: Stroke[]; page: { width: number; height: number }; onCommit: (strokes: Stroke[]) => void; onChoose: (ids: Set<string>) => void }) {
  const [open, setOpen] = useState(false);
  const thing = thingOf(grid);
  const [[x0, y0], [x1]] = grid.points, left = Math.min(x0, x1), top = y0;
  if (!thing) return null;
  const only = new Set([grid.id]);
  const change = (next: Thing) => { const core = mathsCore(); if (!core || !objectImage(core, next)) return; onCommit(keepOnPage(strokes.map(stroke => stroke.id === grid.id ? respec(stroke, objectSize(core, next), next) : stroke), only, page)); };
  const copy = () => {
    const [dx, dy] = besideOffset(grid, page), made = copies(strokes.filter(stroke => stroke.id === grid.id || stroke.on === grid.id), dx, dy);
    onCommit(keepOnPage([...strokes, ...made], new Set(made.map(stroke => stroke.id)), page));
    onChoose(new Set(made.map(stroke => stroke.id)));
  };
  const writing = strokes.some(stroke => stroke.on === grid.id);
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  return <div className="qb-grid-card" role="toolbar" aria-label={kindDef(thing.kind).name} onPointerDown={stop}
    style={{ position: "absolute", left: `${left / page.width * 100}%`, top: `${top / page.height * 100}%`, transform: top > 40 ? "translateY(calc(-100% - 10px))" : "translateY(10px)", zIndex: 6, pointerEvents: "auto", display: "grid", gap: 4 }}>
    <div className="qb-segment" style={{ background: "#fff", borderRadius: 8, boxShadow: "0 2px 6px rgba(20,40,70,.18)", width: "max-content" }}>
      <button type="button" className="qb-button qb-switch" aria-expanded={open} onClick={() => setOpen(o => !o)}>Settings</button>
      <button type="button" className="qb-button qb-switch" onClick={copy}>Copy</button>
      <button type="button" className="qb-button qb-switch" disabled={!writing} onClick={() => onCommit(clearWriting(strokes, grid.id))}>Clear writing</button>
      <button type="button" className="qb-button qb-switch" onClick={() => { onCommit(deleteObject(strokes, grid.id)); onChoose(new Set()); }}>Delete</button>
    </div>
    {/* The settings open downwards over the object, so they stay on the page however near its top it is. */}
    {open && <div className="qb-pen-menu" role="dialog" aria-label={`${kindDef(thing.kind).name} settings`} style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, width: 290 }}>
      <ObjectOptions thing={thing} onChange={change} onPreset={change}>
        <button type="button" className="qb-pen-row" onClick={() => window.dispatchEvent(new CustomEvent<Thing>(MATHS_DEFAULT_EVENT, { detail: thing }))}>Use as my default</button>
      </ObjectOptions>
    </div>}
  </div>;
}
