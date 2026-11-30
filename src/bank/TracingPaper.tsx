/**
 * The pen's tracing paper (Tim, 28 Nov 2026): a see-through sheet at printed size, 120 × 90 mm when it comes out. Ink
 * that starts on it lands on the paper and moves, turns and flips with it. Drag an edge or corner to resize it (Tim,
 * 29 Nov 2026): the opposite edges stay still and so does the ink. Put its ink onto the page under it, where it lies
 * now, turned and flipped as the paper is (Tim, 29 Nov 2026); the paper keeps its own copy. Slide it by its tab; turn it with the blue arrow (quarter turns
 * snap); add a centre of rotation on the paper to turn it about that point (the tab still slides it, the centre going with it); flip it over; copy what is
 * underneath in graphite; clear it. Ctrl+Z undoes the paper's last change when that was the last ink drawn. Screen only.
 */
import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { isStylusEraser, polylinePath, PT_PER_MM, sizeWidth, strokePath, toolCursor } from "./annotations";
import type { AnnotationSettings } from "./AnnotationLayer";
import { guideFor, type GuideMemo } from "./inkGuide";
import { highlighterChisel } from "./inkShape";
import { INK_ADD, paperHistory, type InkAddDetail, type PaperHistory } from "./inkGuide";
import { HOLD_MS, HOLD_PX, isRoughlyStraight, recogniseShape, snapLevel } from "./inkSnap";
import { shapeById, shapeTakers, type ShapeDrop } from "./inkShapes";
import { clipToBox, flipPaperAbout, handleScale, keepOnPaper, onPaper, PAPER_SNAP, paperLocal, paperMiddle, paperSides, paperWorld, resizePaperBox, snapQuarter, turnedText, turnPaperAbout, deg, rot, type P, type PaperBox, type PaperCopy, type PaperStroke, type TracingPaper } from "./mathsToolsGeometry";
import { isSparkle, sparkleSwatch } from "./sparkleColours";
import { SparkleInk } from "./sparkle";
import type { Stroke } from "./annotations";

interface Props {
  paper: TracingPaper;
  /** The paper as it is right now (the newest state, even mid-drag). */
  live: () => TracingPaper;
  set: (next: TracingPaper) => void;
  /** Pixels per printed mm at a frame point. */
  k: (x: number, y: number) => number;
  /** The tools' frame's top-left corner in client pixels. */
  origin: () => P;
  frame: () => HTMLElement | undefined;
  settings: AnnotationSettings;
  setReadout: (text: string) => void;
  /** Follows one pointer until it lifts. */
  follow: (e: ReactPointerEvent, move: (x: number, y: number) => void, end?: () => void) => void;
  /** A turn handle at `at` (paper mm), `u` handle mm to the paper mm. */
  turnHandle: (at: P, u: number, label: string, onPointerDown: (e: ReactPointerEvent) => void) => ReactNode;
}

const TOOL_ICONS = {
  centre: "M0 -3.4v2M0 1.4v2M-3.4 0h2M1.4 0h2M-.7 0a.7 .7 0 1 0 1.4 0a.7 .7 0 1 0 -1.4 0",
  flip: "M-.6 -2.8v5.6M-1.6 2.2l-2.2-2.2 2.2-2.2zM1.6 -2.2l2.2 2.2-2.2 2.2z",
  copy: "M-2.6 -1.4h3.6v4.2h-3.6zM-1 -1.4v-1.4h3.6v4.2h-1.6",
  down: "M0 -3.2v4.2M-1.9 -.9l1.9 1.9 1.9-1.9M-3 3h6",
  clear: "M-2.4 -1.8h4.8M-.9 -1.8v-.9h1.8v.9M-1.8 -1.8l.4 4.4h2.8l.4-4.4",
};

/** A round blue tool button, 5.8 handle mm across with a little more to press; filled blue while `pressed`. */
export function RoundToolButton({ transform, icon, label, pressed, onPress }: { transform: string; icon: keyof typeof TOOL_ICONS; label: string; pressed: boolean; onPress: () => void }) {
  return <g className="qb-tool-grip qb-paper-button" transform={transform} role="button" aria-label={label} aria-pressed={pressed}
    onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); onPress(); }}>
    <title>{label}</title>
    <circle r={6.2} fill="transparent"/>
    <circle r={5.8} fill={pressed ? "#1e6fe8" : "#fff"} stroke="#1e6fe8" strokeWidth={0.5}/>
    <path d={TOOL_ICONS[icon]} transform="scale(1.3)" stroke={pressed ? "#fff" : "#1e6fe8"} strokeWidth={0.45} fill="none" strokeLinecap="round" strokeLinejoin="round"/>
  </g>;
}

/**
 * Whether a rubber `r` mm across centred at `q` (paper mm) touches a line on the paper: anywhere along it, the line's
 * own width included. Ink a smaller sheet has hidden is never rubbed out unseen, so the touch must be on the sheet.
 */
function rubsOut(stroke: PaperStroke, q: P, r: number, box: PaperBox): boolean {
  const pts = stroke.points, reach = r + stroke.size / 2;
  const near = (c: P) => Math.hypot(c[0] - q[0], c[1] - q[1]) <= reach && onPaper(box, c);
  if (pts.length === 1) return near(pts[0]);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / len2)) : 0;
    if (near([a[0] + dx * t, a[1] + dy * t])) return true;
  }
  return false;
}

interface History { past: { ink: PaperStroke[]; copy?: PaperCopy }[]; future: { ink: PaperStroke[]; copy?: PaperCopy }[]; changedAt: number; undoneAt: number; pageChangedAt: number }
/** Remembers the paper as it is before a change: one undo step (at most 30 kept); a new change ends any redo. */
function record(h: History, p: TracingPaper) {
  h.past.push({ ink: p.ink, copy: p.copy });
  if (h.past.length > 30) h.past.shift();
  h.future = [];
  h.changedAt = performance.now();
}

/** The resize pointer for an edge or corner whose outward direction on screen is `a` radians (0 rightwards). */
function resizeCursor(a: number) {
  const d = ((Math.round(deg(a) / 45) % 4) + 4) % 4;
  return ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"][d];
}

/** One paper stroke: pens as a round-ended line, highlighters as the upright chisel band, sparkle pens in their swatch. */
function PaperInk({ stroke }: { stroke: PaperStroke }) {
  if (stroke.kind === "highlighter") return <path d={highlighterChisel(stroke.points, stroke.size, stroke.ruled)} fill={stroke.colour} opacity={0.5}/>;
  const colour = isSparkle(stroke.colour) ? sparkleSwatch[stroke.colour] : stroke.colour;
  // Straight lines and shapes keep their corners; freehand ink is smoothed as on the page.
  return stroke.points.length === 1
    ? <circle cx={stroke.points[0][0]} cy={stroke.points[0][1]} r={stroke.size / 2} fill={colour}/>
    : <path d={(stroke.ruled ? polylinePath : strokePath)(stroke.points)} fill="none" stroke={colour} strokeWidth={stroke.size} strokeLinecap="round" strokeLinejoin="round"/>;
}

export function TracingPaperTool({ paper, live, set, k, origin, frame, settings, setReadout, follow, turnHandle }: Props) {
  const clip = useId().replace(/:/g, "");
  const [drawing, setDrawing] = useState<PaperStroke>();
  // The paper's own undo and redo: what its ink and copy were before each change (and after each undo), when the
  // paper last changed and when it was last undone, and when the pages last changed.
  const history = useRef<History>({ past: [], future: [], changedAt: 0, undoneAt: 0, pageChangedAt: 0 });
  const remember = () => record(history.current, live());
  const forget = (since: number) => { history.current.past.pop(); history.current.changedAt = since; };
  const stylus = useRef(false), shift = useRef(false);

  // Page ink changing (drawn, rubbed out or undone) makes Ctrl+Z belong to the page again.
  useEffect(() => {
    const f = frame();
    if (!f) return;
    const h = history.current;
    const observer = new MutationObserver(() => { h.pageChangedAt = performance.now(); });
    observer.observe(f, { subtree: true, attributes: true, attributeFilter: ["data-strokes"] });
    const step = (from: History["past"], to: History["past"]) => { const p = live(), back = from.pop()!; to.push({ ink: p.ink, copy: p.copy }); set({ ...p, ink: back.ink, copy: back.copy }); };
    const mine: PaperHistory = {
      wantsUndo: () => h.past.length > 0 && h.changedAt > h.pageChangedAt,
      wantsRedo: () => h.future.length > 0 && h.undoneAt > h.pageChangedAt,
      undo: () => { step(h.past, h.future); h.undoneAt = performance.now(); },
      redo: () => { step(h.future, h.past); h.changedAt = performance.now(); },
    };
    paperHistory.current = mine;
    // Ctrl+Z and Ctrl+Shift+Z (or Ctrl+Y) go to the paper when its change is the latest, as the rail's buttons do.
    const undo = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase(), redo = (key === "z" && e.shiftKey) || (key === "y" && !e.shiftKey);
      if (!redo && (key !== "z" || e.shiftKey)) return;
      // Typing keeps its own undo.
      if (e.target instanceof Element && e.target.closest("input, select, textarea, [contenteditable]")) return;
      if (redo ? !mine.wantsRedo() : !mine.wantsUndo()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (redo) mine.redo(); else mine.undo();
    };
    window.addEventListener("keydown", undo, true);
    // Shift held makes a straight line, as on the page.
    const keys = (e: KeyboardEvent) => { shift.current = e.shiftKey; };
    window.addEventListener("keydown", keys); window.addEventListener("keyup", keys);
    return () => {
      if (paperHistory.current === mine) paperHistory.current = undefined;
      observer.disconnect(); window.removeEventListener("keydown", undo, true);
      window.removeEventListener("keydown", keys); window.removeEventListener("keyup", keys);
    };
  }, [frame, live, set]);
  // Its own effect: the one above must not restart on every redraw, or the page-ink observer can miss a change.
  useEffect(() => {
    // A shape picked from the rail while the middle of the view is on the paper lands on the paper, upright on screen
    // and at printed size in the middle of the sheet, instead of on the page under it.
    const dropShape = ({ id, x, y, colour, size }: ShapeDrop) => {
      const shape = shapeById(id), p = live(), scale = k(p.x, p.y), [ox, oy] = origin();
      if (!shape || !onPaper(p.box, paperLocal(p, [x - ox, y - oy], scale))) return false;
      const [cx, cy] = paperWorld(p, paperMiddle(p), scale), line = colour ?? (isSparkle(settings.penColour) ? "#1b1b1b" : settings.penColour);
      const strokes = shape.parts().map((part): PaperStroke => ({ kind: "pen", colour: part.faint ? "#a3adb8" : line, size: sizeWidth("pen", part.faint ? 0 : size ?? 2) / PT_PER_MM, ruled: true,
        points: part.points.map(([mx, my]) => paperLocal(p, [cx + mx * scale, cy + my * scale], scale)) }));
      // One undo step on the paper, as for a line drawn on it.
      record(history.current, p);
      set({ ...p, ink: [...p.ink, ...strokes] });
      return true;
    };
    shapeTakers.add(dropShape);
    return () => { shapeTakers.delete(dropShape); };
  }, [k, live, origin, set, settings.penColour]);

  const kp = k(paper.x, paper.y);
  // Ink on the paper is steered by the ruler and protractor too; one memo a stroke keeps it on one edge.
  const memo = useRef<GuideMemo>({ edges: {} });
  const at = (cx: number, cy: number): P => { const f = frame(), [ox, oy] = origin(), [gx, gy] = (f && guideFor(f)?.(cx, cy, memo.current)) ?? [cx, cy]; return [gx - ox, gy - oy]; };
  /** A centre of rotation snaps to the ends of lines drawn on the paper within 2.5 mm. */
  const snap = (point: P): P => {
    const p = live(), scale = k(p.x, p.y);
    let best = point, distance = PAPER_SNAP * scale;
    for (const s of p.ink) for (const end of [s.points[0], s.points[s.points.length - 1]]) {
      // Ink a smaller sheet has hidden stays out of the way until the sheet grows over it again.
      if (!onPaper(p.box, end)) continue;
      const w = paperWorld(p, end, scale), d = Math.hypot(w[0] - point[0], w[1] - point[1]);
      if (d < distance) { distance = d; best = w; }
    }
    return best;
  };

  const drawingTool = settings.tool === "pen" || settings.tool === "highlighter" || settings.tool === "eraser";
  const onSheet = (e: ReactPointerEvent) => {
    // Only a mouse's other buttons are ignored: a stylus's eraser end goes down as button 5.
    if (e.pointerType === "mouse" && e.button > 0) return;
    const p = live(), scale = k(p.x, p.y), [ox, oy] = origin();
    if (p.pinning) {
      e.stopPropagation(); e.preventDefault();
      const point = snap([e.clientX - ox, e.clientY - oy]);
      set({ ...p, centre: point, tPin: p.t, pinning: false }); setReadout("");
      return;
    }
    if (!drawingTool) return;
    // As on the page, once a stylus is in use a finger or palm on the paper never draws.
    if (e.pointerType === "pen") stylus.current = true;
    else if (e.pointerType === "touch" && stylus.current) return;
    // The stylus's eraser end rubs out on the paper too, whatever tool is chosen.
    if (settings.tool === "eraser" || isStylusEraser(e)) {
      // A stroke that rubs nothing out leaves the undo and redo as they were.
      const since = history.current.changedAt, future = history.current.future;
      remember();
      let rubbed = false, last: P | undefined;
      // The rubber sweeps the whole way from where it was to where it is, and takes any line it passes over anywhere
      // along it, not only near the points it was drawn through (Tim, 30 Nov 2026: it seemed to miss straight lines,
      // shapes and quick strokes).
      const rub = (cx: number, cy: number) => {
        const now = live(), l = paperLocal(now, [cx - ox, cy - oy], scale), from = last ?? l;
        last = l;
        const steps = Math.max(1, Math.ceil(Math.hypot(l[0] - from[0], l[1] - from[1]))), path: P[] = [];
        for (let i = 0; i <= steps; i++) path.push([from[0] + (l[0] - from[0]) * i / steps, from[1] + (l[1] - from[1]) * i / steps]);
        const ink = now.ink.filter(s => !path.some(q => rubsOut(s, q, 3, now.box)));
        if (ink.length !== now.ink.length) { rubbed = true; set({ ...now, ink }); }
      };
      rub(e.clientX, e.clientY);
      follow(e, rub, () => { if (!rubbed) { forget(since); history.current.future = future; } });
      return;
    }
    const highlighter = settings.tool === "highlighter";
    memo.current = { edges: {} };
    // As on the page: straight lines (the rail's ruler button or Shift) follow the pen from where it went down, level
    // or upright on screen when nearly so; draw and hold snaps a rough line straight or a rough shape to a maths shape.
    // Snapping is judged in frame pixels, as the pen moved on screen, then laid on the paper.
    const start = at(e.clientX, e.clientY), screen: P[] = [start];
    const local = (q: P) => paperLocal(live(), q, scale);
    const stroke: PaperStroke = { kind: highlighter ? "highlighter" : "pen", colour: highlighter ? settings.highlighterColour : settings.penColour, size: (highlighter ? settings.highlighterSize : settings.penSize) / PT_PER_MM, points: [local(start)] };
    let snapped: "line" | "shape" | undefined, anchor = start, hold = 0;
    const straight = (end: P) => { stroke.points = [local(start), local(snapLevel(start, end))]; stroke.ruled = true; setDrawing({ ...stroke }); };
    const snapNow = () => {
      // A line already ruled straight (the straight button or Shift) never turns into a shape, as on the page.
      if (snapped || stroke.ruled) return;
      const shape = recogniseShape(screen, 1);
      if (shape) { snapped = "shape"; stroke.points = shape.points.map(local); stroke.ruled = true; setDrawing({ ...stroke }); return; }
      if (isRoughlyStraight(screen, 1)) { snapped = "line"; straight(screen[screen.length - 1]); }
    };
    const holdStill = () => { clearTimeout(hold); hold = window.setTimeout(snapNow, HOLD_MS); };
    holdStill();
    setDrawing(stroke);
    follow(e, (cx, cy) => {
      const end = at(cx, cy);
      if (snapped === "shape") return;
      if (snapped === "line" || settings.straight || shift.current) { straight(end); return; }
      if (Math.hypot(end[0] - anchor[0], end[1] - anchor[1]) > HOLD_PX) { anchor = end; holdStill(); }
      const last = screen[screen.length - 1];
      if (Math.hypot(end[0] - last[0], end[1] - last[1]) > 0.35 * scale) { screen.push(end); stroke.points = [...stroke.points, local(end)]; delete stroke.ruled; setDrawing({ ...stroke }); }
    }, () => { clearTimeout(hold); setDrawing(undefined); remember(); const now = live(); set({ ...now, ink: [...now.ink, stroke] }); });
  };

  // Slide by the tab. A centre of rotation goes with the paper, staying on the same spot of it (Tim, 30 Nov 2026: the
  // tab must always move the paper, turned and pinned or not); drag the centre itself to put it somewhere else.
  const slide = (e: ReactPointerEvent) => {
    if (e.button > 0) return;
    // As on the sheet, once a stylus is in use a finger or palm never slides it.
    if (e.pointerType === "pen") stylus.current = true;
    else if (e.pointerType === "touch" && stylus.current) return;
    const start = [e.clientX, e.clientY], from = live(), sides = paperSides(from);
    follow(e, (x, y) => {
      // The tab never leaves the frame, so the paper can always be picked up again.
      const box = frame()?.getBoundingClientRect(), scale = k(from.x, from.y), [tx, ty] = rot([(sides.l + sides.r) / 2, sides.t - 3.25 * handleScale(scale)], from.t).map(v => v * scale);
      let nx = from.x + x - start[0], ny = from.y + y - start[1];
      if (box) { nx = Math.max(8 - tx, Math.min(box.width - 8 - tx, nx)); ny = Math.max(8 - ty, Math.min(box.height - 8 - ty, ny)); }
      // The centre keeps its spot on the paper, even where the paper slides onto a page shown at another zoom.
      const now = live(), next = { ...now, x: nx, y: ny };
      set({ ...next, centre: now.centre && paperWorld(next, paperLocal(now, now.centre, k(now.x, now.y)), k(nx, ny)) });
    });
  };
  // Turn about the centre of rotation, or the middle; quarter turns snap.
  const turn = (e: ReactPointerEvent) => {
    const from = live(), pivot: P = from.centre ?? paperWorld(from, paperMiddle(from), k(from.x, from.y)), [ox, oy] = origin();
    const a0 = Math.atan2(e.clientY - oy - pivot[1], e.clientX - ox - pivot[0]);
    follow(e, (x, y) => {
      const raw = from.t + Math.atan2(y - oy - pivot[1], x - ox - pivot[0]) - a0, t = snapQuarter(raw, from.centre ? from.tPin : 0);
      const next = turnPaperAbout(from, pivot, t - from.t);
      set({ ...live(), x: next.x, y: next.y, t: next.t }); setReadout(turnedText(next));
    }, () => setReadout(""));
  };
  const button = (x: number, icon: keyof typeof TOOL_ICONS, label: string, pressed: boolean, act: () => void) =>
    <RoundToolButton key={icon} transform={`translate(${mid + x * u} ${sides.b + 9.5 * u}) rotate(${-deg(paper.t)}) scale(${u})`} icon={icon} label={label} pressed={pressed} onPress={act}/>;
  const toggleCentre = () => {
    const p = live();
    if (p.centre) { set({ ...p, centre: undefined, pinning: false }); setReadout(""); }
    else { set({ ...p, pinning: !p.pinning }); setReadout(p.pinning ? "" : "Tap the paper where it turns about"); }
  };
  const flip = () => { const p = live(), scale = k(p.x, p.y); set(flipPaperAbout(p, p.centre ?? paperWorld(p, paperMiddle(p), scale), scale)); };
  const copy = async () => {
    const f = frame(), p = live(), scale = k(p.x, p.y), [ox, oy] = origin();
    if (!f) return;
    const [bl, bt, br, bb] = p.box, corners = ([[bl, bt], [br, bt], [br, bb], [bl, bb]] as P[]).map(c => paperWorld(p, c, scale));
    const left = Math.min(...corners.map(c => c[0])), top = Math.min(...corners.map(c => c[1])), w = Math.max(...corners.map(c => c[0])) - left, h = Math.max(...corners.map(c => c[1])) - top;
    const src = await pictureUnder(f, { left: left + ox, top: top + oy, width: w, height: h });
    if (!src) return;
    remember();
    set({ ...live(), copy: { src, at: [(left - p.x) / scale, (top - p.y) / scale], w: w / scale, h: h / scale, t: p.t, flip: p.flip } });
  };
  // The paper's ink onto the page under it, where it lies now; ink a smaller sheet hides stays on the paper only.
  const putDown = () => {
    const f = frame(), p = live(), scale = k(p.x, p.y), [ox, oy] = origin();
    if (!f) return;
    // Each part of a line goes to the page it lies over; parts over no page (a gap between panes) are left out.
    const pages = [...f.querySelectorAll(".qb-annotations.qb-annotating")].map(layer => ({ layer, r: layer.getBoundingClientRect() }));
    const pageAt = ([x, y]: P) => pages.find(({ r }) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)?.layer;
    const byLayer = new Map<Element, NonNullable<InkAddDetail["strokes"]>>();
    const add = (layer: Element | undefined, s: PaperStroke, points: P[]) => {
      if (!layer || !points.length) return;
      if (!byLayer.has(layer)) byLayer.set(layer, []);
      byLayer.get(layer)!.push({ kind: s.kind, colour: s.colour, size: s.size * PT_PER_MM, points });
    };
    for (const s of p.ink) for (const run of clipToBox(s.points, p.box)) {
      let part: P[] = [], on: Element | undefined;
      for (const q of run) {
        const [x, y] = paperWorld(p, q, scale), w: P = [x + ox, y + oy], layer = pageAt(w);
        if (layer !== on) { add(on, s, part); part = []; on = layer; }
        part.push(w);
      }
      add(on, s, part);
    }
    if (!byLayer.size) { setReadout("There is no ink on the tracing paper to put down"); setTimeout(() => setReadout(""), 2000); return; }
    // One undo step on each page it lands on.
    for (const [layer, strokes] of byLayer) layer.dispatchEvent(new CustomEvent<InkAddDetail>(INK_ADD, { detail: { strokes } }));
  };
  const clear = () => { const p = live(); if (!p.ink.length && !p.copy) return; remember(); set({ ...p, ink: [], copy: undefined }); };

  const centre = paper.centre, kc = centre ? k(centre[0], centre[1]) : kp, u = handleScale(kp);
  const moveCentre = (e: ReactPointerEvent) => {
    const [ox, oy] = origin();
    // Dragged past an edge of the paper, it slides along that edge instead of stopping.
    follow(e, (x, y) => { const p = live(), scale = k(p.x, p.y), l = keepOnPaper(p.box, paperLocal(p, [x - ox, y - oy], scale)); set({ ...p, centre: snap(paperWorld(p, l, scale)) }); });
  };
  // Edges and corners resize the sheet; the grip sits mostly outside it, so the pen can still draw right up to the edge.
  const resize = (sx: number, sy: number) => (e: ReactPointerEvent) => {
    if (e.button > 0) return;
    // As on the sheet, once a stylus is in use a finger or palm never resizes it.
    if (e.pointerType === "pen") stylus.current = true;
    else if (e.pointerType === "touch" && stylus.current) return;
    e.stopPropagation(); e.preventDefault();
    const from = live(), scale = k(from.x, from.y), [ox, oy] = origin(), [l, t, r, b] = from.box;
    // The tab never leaves the frame, so the paper can always be picked up again.
    const tabIn = (box: typeof from.box) => {
      const f = frame()?.getBoundingClientRect();
      if (!f) return true;
      const sides = paperSides({ ...from, box }), [tx, ty] = rot([(sides.l + sides.r) / 2, sides.t - 3.25 * handleScale(scale)], from.t).map(v => v * scale), x = from.x + tx, y = from.y + ty;
      return x >= 8 && x <= f.width - 8 && y >= 8 && y <= f.height - 8;
    };
    const grab = paperLocal(from, [e.clientX - ox, e.clientY - oy], scale), edge: P = [sx < 0 ? l : r, sy < 0 ? t : b];
    const pin = from.centre && paperLocal(from, from.centre, scale);
    follow(e, (x, y) => {
      const now = live(), q = paperLocal(now, [x - ox, y - oy], scale);
      let next = resizePaperBox(now.box, sx, sy, [edge[0] + q[0] - grab[0], edge[1] + q[1] - grab[1]], pin);
      if (!tabIn(next)) {
        // Go as far as the tab can stay in the frame.
        let lo = 0, hi = 1;
        const along = (f: number) => now.box.map((v, i) => v + (next[i] - v) * f) as typeof next;
        for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (tabIn(along(m))) lo = m; else hi = m; }
        next = along(lo);
      }
      set({ ...now, box: next }); setReadout(`${Math.round(next[2] - next[0])} × ${Math.round(next[3] - next[1])} mm`);
    }, () => setReadout(""));
  };
  const [bl, bt, br, bb] = paper.box, sides = paperSides(paper), mid = (sides.l + sides.r) / 2;
  const grips = ([[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sy]) => {
    // In paper mm (as the ink); a grip reaches 1 and 3 handle mm in and out, a corner a 4 handle mm square.
    const span = (s: number, lo: number, hi: number, corner: boolean) => s < 0 ? [lo - 3 * u, lo + u] : s > 0 ? [hi - u, hi + 3 * u] : corner ? [lo, hi] : [lo + u, hi - u];
    const corner = sx !== 0 && sy !== 0, [x0, x1] = span(sx, bl, br, corner), [y0, y1] = span(sy, bt, bb, corner);
    // Named as it shows on screen: flipped over, the inked right edge is on the left.
    const side = sx * paper.flip, name = `${sy < 0 ? "top" : sy > 0 ? "bottom" : ""}${sx && sy ? " " : ""}${side < 0 ? "left" : side > 0 ? "right" : ""}`;
    const label = `Resize the tracing paper from its ${name} ${corner ? "corner" : "edge"}`;
    return <rect key={name} className="qb-tool-grip qb-paper-resize" x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="transparent" role="button" aria-label={label}
      style={{ cursor: resizeCursor(Math.atan2(sy, sx * paper.flip) + paper.t) }} onPointerDown={resize(sx, sy)}><title>{label}</title></rect>;
  });
  const ink = drawing ? [...paper.ink, drawing] : paper.ink;
  // The pen keeps its own pointer over the paper, the same as over the page.
  const highlighting = settings.tool === "highlighter";
  const sheetCursor = toolCursor(settings.tool, highlighting ? settings.highlighterColour : settings.penColour, highlighting ? settings.highlighterSize : settings.penSize, kp / PT_PER_MM) ?? "crosshair";
  return <>
    <g className="qb-maths-tool qb-tracing-paper" transform={`translate(${paper.x} ${paper.y}) rotate(${deg(paper.t)}) scale(${kp})`}>
      <g transform={`scale(${paper.flip} 1)`}>
        <clipPath id={clip}><rect x={bl} y={bt} width={br - bl} height={bb - bt}/></clipPath>
        <rect className="qb-paper-sheet" x={bl} y={bt} width={br - bl} height={bb - bt} rx={0.6} fill="rgba(247,249,252,.58)" stroke="#9fb0c6" strokeWidth={0.3}
          style={{ pointerEvents: drawingTool || paper.pinning ? "all" : "none", cursor: paper.pinning ? "copy" : sheetCursor }} onPointerDown={onSheet} aria-label="Tracing paper"/>
        <g clipPath={`url(#${clip})`} pointerEvents="none">
          {paper.copy && <g transform={`scale(${paper.copy.flip} 1) rotate(${-deg(paper.copy.t)})`} opacity={0.85}>
            <image href={paper.copy.src} x={paper.copy.at[0]} y={paper.copy.at[1]} width={paper.copy.w} height={paper.copy.h} preserveAspectRatio="none"/>
          </g>}
          {ink.map((stroke, i) => isSparkle(stroke.colour) ? null : <PaperInk key={i} stroke={stroke}/>)}
          {/* Sparkle pens show their glitter on the paper as on a page (Tim, 30 Nov 2026), drawn in page units. */}
          {ink.some(stroke => isSparkle(stroke.colour)) && <g transform={`translate(${bl} ${bt}) scale(${1 / PT_PER_MM})`}>
            <SparkleInk id={`${clip}-sparkle`} width={(br - bl) * PT_PER_MM} height={(bb - bt) * PT_PER_MM}
              strokes={ink.map((stroke, i): Stroke => ({ id: `p${i}`, kind: "pen", colour: stroke.colour, size: stroke.size * PT_PER_MM, scale: kp / PT_PER_MM, ruled: stroke.ruled,
                points: (stroke.points.length === 1 ? [stroke.points[0], stroke.points[0]] : stroke.points).map(([x, y]) => [(x - bl) * PT_PER_MM, (y - bt) * PT_PER_MM] as [number, number]) }))}/>
          </g>}
        </g>
        {grips}
        {/* Small corner marks show the sheet can be resized. */}
        <path d={`M${bl} ${bt + 4 * u}V${bt}H${bl + 4 * u}M${br - 4 * u} ${bt}H${br}V${bt + 4 * u}M${br} ${bb - 4 * u}V${bb}H${br - 4 * u}M${bl + 4 * u} ${bb}H${bl}V${bb - 4 * u}`} fill="none" stroke="#6c808c" strokeWidth={0.6 * u} strokeLinecap="round" pointerEvents="none"/>
      </g>
      <g className="qb-tool-grip" onPointerDown={slide} role="button" aria-label="Move the tracing paper">
        <g transform={`translate(${mid} ${sides.t}) scale(${u})`}>
          <rect x={-13} y={-8.5} width={26} height={8.5} fill="transparent"/>
          <rect x={-11} y={-6.5} width={22} height={6.5} rx={2} fill="#fff" stroke="#9fb0c6" strokeWidth={0.3}/>
          {[-4, 0, 4].flatMap(dx => [-4.6, -2.6].map(dy => <circle key={`${dx}${dy}`} cx={dx} cy={dy} r={0.55} fill="#6c808c"/>))}
        </g>
      </g>
      {turnHandle([sides.r + 8 * u, sides.t - 8 * u], u, "Turn the tracing paper", turn)}
      {button(-28, "centre", centre ? "Remove the centre of rotation" : "Add a centre of rotation", !!centre || !!paper.pinning, toggleCentre)}
      {button(-14, "flip", "Flip the tracing paper over", paper.flip < 0, flip)}
      {button(0, "copy", "Copy what's underneath", false, () => { copy().catch(() => setReadout("The copy did not work in this browser")); })}
      {button(14, "down", "Put the ink onto the page", false, putDown)}
      {button(28, "clear", "Clear the tracing paper", false, clear)}
    </g>
    {centre && <g className="qb-maths-tool" transform={`translate(${centre[0]} ${centre[1]}) scale(${kc * handleScale(kc)})`}>
      <g className="qb-tool-grip" onPointerDown={moveCentre} role="button" aria-label="Centre of rotation">
        <circle r={4.5} fill="transparent"/>
        <circle r={2.6} fill="rgba(216,27,96,.12)" stroke="#d81b60" strokeWidth={0.4}/>
        <path d="M0 -4.2v2.6M0 1.6v2.6M-4.2 0h2.6M1.6 0h2.6" stroke="#d81b60" strokeWidth={0.4} strokeLinecap="round"/>
        <circle r={0.55} fill="#d81b60"/>
      </g>
    </g>}
  </>;
}

/** A picture of the image of an SVG ink layer, once loaded. */
function loadInk(layer: SVGSVGElement): Promise<HTMLImageElement | undefined> {
  const markup = new XMLSerializer().serializeToString(layer).replace("<svg", `<svg width="${layer.viewBox.baseVal.width}" height="${layer.viewBox.baseVal.height}"`);
  return new Promise(resolve => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => resolve(undefined); image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`; });
}

/**
 * What is under a client rectangle, the pages and their ink, as a graphite picture: dark marks stay, white goes clear,
 * so the copy sits on the paper like a pencil tracing.
 */
async function pictureUnder(frame: HTMLElement, box: { left: number; top: number; width: number; height: number }): Promise<string | undefined> {
  const ratio = Math.min(1.5, window.devicePixelRatio || 1), canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(box.width * ratio)); canvas.height = Math.max(1, Math.round(box.height * ratio));
  const x = canvas.getContext("2d", { willReadFrequently: true });
  if (!x) return undefined;
  const seen = (r: DOMRect) => r.width > 0 && r.right >= box.left && r.left <= box.left + box.width && r.bottom >= box.top && r.top <= box.top + box.height;
  const place = (r: DOMRect) => [(r.left - box.left) * ratio, (r.top - box.top) * ratio, r.width * ratio, r.height * ratio] as const;
  for (const page of frame.querySelectorAll<HTMLCanvasElement>(".qb-canvas-host canvas")) { const r = page.getBoundingClientRect(); if (seen(r)) x.drawImage(page, ...place(r)); }
  const layers = [...frame.querySelectorAll<SVGSVGElement>(".qb-annotations")].filter(l => seen(l.getBoundingClientRect()));
  const pictures = await Promise.all(layers.map(loadInk));
  const read = () => x.getImageData(0, 0, canvas.width, canvas.height);
  let pixels: ImageData, out = canvas, ctx = x;
  try {
    layers.forEach((layer, i) => { const image = pictures[i]; if (image) x.drawImage(image, ...place(layer.getBoundingClientRect())); });
    pixels = read();
  } catch {
    // A browser that will not read back a drawn SVG picture: copy the pages without the ink, on a fresh canvas.
    out = document.createElement("canvas"); out.width = canvas.width; out.height = canvas.height;
    const fresh = out.getContext("2d", { willReadFrequently: true });
    if (!fresh) return undefined;
    ctx = fresh;
    for (const page of frame.querySelectorAll<HTMLCanvasElement>(".qb-canvas-host canvas")) { const r = page.getBoundingClientRect(); if (seen(r)) fresh.drawImage(page, ...place(r)); }
    try { pixels = fresh.getImageData(0, 0, out.width, out.height); } catch { return undefined; }
  }
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3] / 255, light = a * (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) + (1 - a) * 255;
    d[i] = 58; d[i + 1] = 63; d[i + 2] = 71; d[i + 3] = Math.max(0, Math.min(255, (255 - light) * 1.5));
  }
  ctx.putImageData(pixels, 0, 0);
  return out.toDataURL("image/png");
}
