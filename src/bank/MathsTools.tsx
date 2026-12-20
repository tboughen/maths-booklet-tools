/**
 * The pen's maths tools (Tim, 28 Nov 2026): a ruler, a protractor and a pair of compasses that lie on the screen over
 * the pages, at the true printed size of the page under them at any zoom, plus a magnifier for reading their scales.
 * Drag a tool by its body; turn it with its blue arrow (level and upright snap within 5°). The ruler and protractor
 * are solid, so the pen draws along their edges. The compasses set their radius from the pencil leg and draw an arc
 * with the chosen pen when swung by the top. Tools are screen only: they never reach ink files, exports or prints.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { DEFAULT_LOUPE, PT_PER_MM, type LoupeSettings } from "./annotations";
import { stagesBox } from "./stagesBox";
import type { AnnotationSettings } from "./AnnotationLayer";
import { RoundToolButton, TracingPaperTool } from "./TracingPaper";
import type { PaperUndo } from "./inkGuide";
import { INK_ADD, setInkGuide, type InkAddDetail } from "./inkGuide";
import { isSparkle, sparkleSwatch } from "./sparkleColours";
import { angleText, compassesShape, compassesTagAt, rulerMark, swingAt, COMP_MAX, COMP_MIN, deg, handleScale, PROT_BASE, PROT_R, pushOutProtractor, pushOutRuler, rad, rot, RULER, RULER_H, RULER_PAD, RULER_TOP, rulerPivot, rulerPivotText, snapAngle, turnRulerAbout, LOUPE_HANDLE, loupeHandleAngle, type MathsToolsState, type P, type TracingPaper } from "./mathsToolsGeometry";

interface Props {
  state: MathsToolsState;
  onChange: (next: MathsToolsState) => void;
  /** The pen's tool, colours and widths (view units): compasses arcs and ink on the tracing paper use them. */
  settings: AnnotationSettings;
  /** The pen's undo order, which ink on the tracing paper joins. */
  paperUndo?: PaperUndo;
  /** The magnifier's size across and zoom. */
  loupeSettings?: LoupeSettings;
  /** The pen is down (a Model board's tools left after a step): the tools move, turn and open, and swinging the
   *  compasses, which draws, picks the pen up with this instead (Tim, 19 Dec 2026). */
  penUp?: () => void;
  /** Points on screen (client pixels) the compasses' needle snaps to when put down within 3 mm: a Model board's marked
   *  points. The ruler's 0 is always one. */
  snapPoints?: () => P[];
}

/** The scale (screen pixels per view unit) of the page under a point: each stage says its own in data-scale. A surface
 *  drawn over the stages at its own zoom (the Model board's Working paper) says its own in data-tool-scale, and wins
 *  under the point, so a ruler laid on it measures its squares. */
function scaleAt(frame: HTMLElement, x: number, y: number): number {
  for (const surface of frame.querySelectorAll<HTMLElement>("[data-tool-scale]")) {
    const r = surface.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return Number(surface.dataset.toolScale) || 1;
  }
  let best: HTMLElement | undefined, distance = Infinity;
  for (const stage of frame.querySelectorAll<HTMLElement>(".qb-stage[data-scale]")) {
    const r = stage.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    if (d < distance) { distance = d; best = stage; }
  }
  return Number(best?.dataset.scale) || 1;
}

/** Follows one pointer from a pointerdown on a tool part until it lifts, even if the part is redrawn meanwhile. */
function followPointer(e: ReactPointerEvent, move: (x: number, y: number) => void, end?: (cancelled: boolean) => void) {
  e.stopPropagation(); e.preventDefault();
  const id = e.pointerId;
  // Captured, so a drag ends even when the pointer lifts outside the window.
  try { (e.target as Element).setPointerCapture(id); } catch { /* Capture is optional. */ }
  const onMove = (ev: PointerEvent) => { if (ev.pointerId === id) move(ev.clientX, ev.clientY); };
  const onUp = (ev: PointerEvent) => { if (ev.pointerId !== id) return; window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", onUp); end?.(ev.type === "pointercancel"); };
  window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp); window.addEventListener("pointercancel", onUp);
}

/** The blue round turn handle, drawn at a point in mm. */
/** A turn handle at `at` (printed mm in its tool), `u` handle mm to the printed mm, so it is the same size at any zoom. */
function TurnHandle({ at, u, label, onPointerDown }: { at: P; u: number; label: string; onPointerDown: (e: ReactPointerEvent) => void }) {
  return <g className="qb-tool-grip qb-tool-handle" transform={`translate(${at[0]} ${at[1]}) scale(${u})`} role="button" aria-label={label} onPointerDown={onPointerDown}>
    <title>{label}</title>
    {/* A little more to grab than is drawn. */}
    <circle r={6.5} fill="transparent"/>
    <circle r={5.5} fill="#1e6fe8" fillOpacity={0.9} stroke="#fff" strokeWidth={0.8}/>
    <path d="M0 -2.7A2.7 2.7 0 1 1 -2.7 .6" stroke="#fff" strokeWidth={0.75} fill="none" strokeLinecap="round"/>
    <path d="M-4.1 .3L-1.3 .3L-2.7 -1.9Z" fill="#fff"/>
  </g>;
}

/**
 * The compasses' radius, on a tag beside the swing handle (compassesTagAt), at `at` in screen pixels: the same tag on
 * the animated compasses and the pen's own, shown all the time, so the class always sees the width (Tim, 19 Dec 2026).
 */
export function RadiusTag({ at, end, r }: { at: P; end: boolean; r: number }): ReactNode {
  const text = `${(r / 10).toFixed(1)} cm`, w = 12 + text.length * 8.2;
  return <g className="qb-radius-tag" pointerEvents="none" transform={`translate(${at[0] - (end ? w : 0)} ${at[1] - 12})`}>
    <rect width={w} height={24} rx={12} fill="#fff" stroke="#1e6fe8" strokeWidth={1.5}/>
    <text x={w / 2} y={16.5} textAnchor="middle" fontSize={14} fontWeight={600} fill="#1565c0" fontFamily="Inter, sans-serif">{text}</text>
  </g>;
}

export function Ruler(): ReactNode {
  const ticks: ReactNode[] = [];
  for (let mm = 0; mm <= RULER; mm++) {
    const x = mm - RULER / 2, h = mm % 10 === 0 ? 6 : mm % 5 === 0 ? 4.2 : 2.6;
    ticks.push(<line key={mm} x1={x} y1={RULER_TOP} x2={x} y2={RULER_TOP + h} stroke="#1f3556" strokeWidth={mm % 10 === 0 ? 0.22 : 0.15}/>);
    if (mm % 10 === 0) ticks.push(<text key={`n${mm}`} x={x} y={RULER_TOP + 10.5} fontSize={3.3} textAnchor="middle" fill="#1f3556">{mm / 10}</text>);
  }
  return <g pointerEvents="none">{ticks}</g>;
}

/**
 * The compasses themselves, needle at 0 0 in mm: the toolbar's compasses and the Model board's animated ones
 * (Tim, 14 Dec 2026: one drawing, so they never change type). `colour` and `width` are the pen's, for the nib.
 */
export function CompassesBody({ r: radius, a, flip, colour, width, handle = 1 }: { r: number; a: number; flip?: 1 | -1; colour: string; width: number; handle?: number }): ReactNode {
  const { p, hinge, top: tip } = compassesShape(radius, a, flip);
  const unit = (from: P, to: P): P => { const d = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1; return [(to[0] - from[0]) / d, (to[1] - from[1]) / d]; };
  const un = unit([0, 0], hinge), up = unit(p, hinge), side: P = [-un[1], un[0]], legLen = Math.hypot(...hinge) || 1;
  // The top runs up to where the swing handle sits.
  const top = swingAt(hinge, tip, handle);
    // The pencil end is a nib in the pen's colour, as wide at its point as the pen draws (Tim, 30 Nov 2026).
    const nibW = Math.max(0.3, width / PT_PER_MM), side2: P = [-up[1], up[0]];
    const at = (d: number, w: number): P => [p[0] + up[0] * d + side2[0] * w, p[1] + up[1] * d + side2[1] * w];
    // A white cone 7 mm long, like the pens on the rail, exactly as wide as the leg where it meets it (Tim, 30 Nov
    // 2026), with the coloured lead at the point. The leg thickens a little for the two thickest pens, so the cone is
    // always wider at its base than at its point and nothing sticks out.
    const wb = Math.max(1, nibW / 2 + 0.1), tipAt = Math.max(2.2, nibW * 1.6), tipW = nibW / 2 + (wb - nibW / 2) * tipAt / 7;
    const nibPath = (d: number, w: number) => `M${at(d, -w).join(" ")}L${at(d, w).join(" ")}L${at(0, nibW / 2).join(" ")}L${at(0, -nibW / 2).join(" ")}Z`;
    const nibSides = `M${at(7, -wb).join(" ")}L${at(0, -nibW / 2).join(" ")}M${at(7, wb).join(" ")}L${at(0, nibW / 2).join(" ")}`;
  return (
    <g pointerEvents="none" strokeLinecap="round">
      <line x1={hinge[0] * 4.5 / legLen} y1={hinge[1] * 4.5 / legLen} x2={hinge[0]} y2={hinge[1]} stroke="#7f8b9b" strokeWidth={2}/>
      <line x1={at(7, 0)[0]} y1={at(7, 0)[1]} x2={hinge[0]} y2={hinge[1]} stroke="#9aa6b6" strokeWidth={2 * wb} strokeLinecap="butt"/>
      <line x1={hinge[0]} y1={hinge[1]} x2={top[0]} y2={top[1]} stroke="#5f6b7b" strokeWidth={2}/>
      <circle cx={hinge[0]} cy={hinge[1]} r={2.4} fill="#5f6b7b"/>
      <path d={`M0 0L${un[0] * 5 + side[0] * 0.7} ${un[1] * 5 + side[1] * 0.7}L${un[0] * 5 - side[0] * 0.7} ${un[1] * 5 - side[1] * 0.7}Z`} fill="#2b2f36"/>
      <path d={nibPath(7, wb)} fill="#fff"/>
      <path d={nibPath(tipAt, tipW)} fill={colour}/>
      <path d={nibSides} fill="none" stroke="#9aa6b6" strokeWidth={0.2}/>
      <circle cx={p[0]} cy={p[1]} r={nibW / 2} fill={colour}/>
    </g>
  );
}

/**
 * The protractor's face, drawn like the school's own (Tim, 5 Dec 2026, from his photo): a ring of 1° notches joined
 * to an inner ring, with the 5° notches running a little past it; two 0 to 180 scales, outer and inner, every number
 * turned square to its notch and none crossed by a line; a thin arc between the scales with a cross every 10° and a
 * notch every 5°; a line every 10° towards the centre; a small centre semicircle with a crosshair; and the base line,
 * broken for the 0s and 180s at its ends. All navy on the blue tint; no maker's names.
 */
function Protractor(): ReactNode {
  const R = PROT_R, ring = R * 0.924, arc = R * 0.81, c = R * 0.1, ink = "#1f3556", marks: ReactNode[] = [];
  const at = (r: number, d: number): P => [r * Math.cos(rad(d)), -r * Math.sin(rad(d))];
  const line = (key: string, a: P, b: P, w: number) => marks.push(<line key={key} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={ink} strokeWidth={w}/>);
  const num = (key: string, r: number, d: number, n: number, size: number, weight = 500) => {
    const [x, y] = at(r, d);
    marks.push(<text key={key} x={x} y={y} fontSize={size} fontWeight={weight} textAnchor="middle" dominantBaseline="central" fill={ink} transform={`rotate(${90 - d} ${x} ${y})`}>{n}</text>);
  };
  for (let d = 0; d <= 180; d++) line(`t${d}`, at(R, d), at(d % 5 ? ring : ring - 1.3, d), d % 5 ? 0.12 : 0.18);
  for (let d = 0; d <= 180; d += 10) {
    // The arc has a gap for the large 90, so neither it nor its cross runs through the number.
    if (d % 180 && d !== 90) line(`x${d}`, at(arc - 0.9, d), at(arc + 0.9, d), 0.2);
    if (d < 180) line(`f${d}`, at(arc, d + 5), at(arc - 1.2, d + 5), 0.18);
    if (d === 90) num("o90", R * 0.822, d, 90, 4.6, 600);
    else { num(`o${d}`, R * 0.862, d, 180 - d, 3.3); num(`i${d}`, R * 0.745, d, d, 3.1); }
    if (d % 180) line(`r${d}`, at(R * 0.69, d), at(R * 0.115, d), 0.15);
  }
  const [gx, gy] = at(arc, 95), [hx, hy] = at(arc, 85);
  return <g pointerEvents="none">{marks}
    <path d={`M${-ring} 0A${ring} ${ring} 0 0 1 ${ring} 0`} fill="none" stroke={ink} strokeWidth={0.16}/>
    <path d={`M${-arc} 0A${arc} ${arc} 0 0 1 ${gx} ${gy}M${hx} ${hy}A${arc} ${arc} 0 0 1 ${arc} 0`} fill="none" stroke={ink} strokeWidth={0.18}/>
    <path d={`M${-c} 0A${c} ${c} 0 0 1 ${c} 0`} fill="none" stroke={ink} strokeWidth={0.2}/>
    {[1, -1].map(k => <g key={k}><line x1={k * R * 0.905} y1={0} x2={k * R} y2={0} stroke={ink} strokeWidth={0.24}/><line x1={k * R * 0.795} y1={0} x2={k * R * 0.825} y2={0} stroke={ink} strokeWidth={0.24}/></g>)}
    <line x1={-R * 0.7} y1={0} x2={R * 0.7} y2={0} stroke={ink} strokeWidth={0.24}/>
    <line x1={0} y1={-c - 1.2} x2={0} y2={PROT_BASE - 1} stroke={ink} strokeWidth={0.18}/>
  </g>;
}

export function MathsTools({ state, onChange, settings, paperUndo, loupeSettings = DEFAULT_LOUPE, penUp, snapPoints }: Props) {
  const pen = { colour: settings.penColour, width: settings.penSize };
  const svg = useRef<SVGSVGElement>(null);
  const scene = `qb-maths-tools-${useId().replace(/:/g, "")}`;
  const [, redraw] = useState(0);
  const [readout, setReadout] = useState("");
  const [arc, setArc] = useState<P[]>();
  const [loupe, setLoupe] = useState<P>();
  // Where the magnifier last was on the pointer, so putting it down leaves it there.
  const lastLoupe = useRef<P>(undefined);
  // The tools keep their own copy of where they are. While a tool is dragged only the tools redraw, and the page is told
  // a few times a second and when the drag ends (Tim, 1 Dec 2026: on a school laptop every move redrew the whole
  // question bank, so the compasses' parts lagged behind each other). A change from outside (the rail) is taken at once.
  const [own, setOwn] = useState(state), [given, setGiven] = useState(state);
  const sent = useRef(state), dragging = useRef(new Set<number>()), pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  // A tool put out or away from the rail while another is held: the page's copy may be a moment behind, so tools on both
  // keep the places held here; tools put out or away, and the magnifier, come from the page.
  if (state !== given) {
    setGiven(state);
    if (state !== sent.current) setOwn(pending.current ? { ...state, ...Object.fromEntries((["ruler", "protractor", "compasses", "trace"] as const).filter(t => state[t] && own[t]).map(t => [t, own[t]])) } : state);
  }
  const live = useRef(own); live.current = own;
  const onChangeRef = useRef(onChange); onChangeRef.current = onChange;
  const [flush] = useState(() => () => { clearTimeout(pending.current); pending.current = undefined; if (sent.current !== live.current) { sent.current = live.current; onChangeRef.current(live.current); } });
  const change = (next: MathsToolsState) => {
    live.current = next; setOwn(next);
    if (!dragging.current.size) flush();
    else pending.current ??= setTimeout(flush, 250);
  };
  const follow = (e: ReactPointerEvent, move: (x: number, y: number) => void, end?: (cancelled: boolean) => void) => {
    // Held drags by pointer, so a drag whose release never came is replaced by that pointer's next drag.
    const id = e.pointerId;
    dragging.current.add(id);
    followPointer(e, move, (cancelled) => { dragging.current.delete(id); if (!dragging.current.size) flush(); end?.(cancelled); });
  };
  useEffect(() => flush, [flush]);
  const [frame] = useState(() => () => svg.current?.parentElement as HTMLElement | undefined);
  const origin = (): P => { const r = svg.current?.getBoundingClientRect(); return r ? [r.left, r.top] : [0, 0]; };
  /** Pixels per printed mm at a point in the frame. */
  const k = (x: number, y: number) => { const f = frame(), [ox, oy] = origin(); return f ? scaleAt(f, ox + x, oy + y) * PT_PER_MM : PT_PER_MM; };
  const kRef = useRef(k); kRef.current = k;
  const [liveTrace] = useState(() => () => live.current.trace!);
  const [setTrace] = useState(() => (trace: TracingPaper) => change({ ...live.current, trace }));

  // Zooming or scrolling changes the scale under the tools, so redraw them when a stage resizes or zooms.
  useEffect(() => {
    const f = frame();
    if (!f) return;
    const observer = new MutationObserver(() => redraw(n => n + 1));
    for (const stage of f.querySelectorAll(".qb-stage")) observer.observe(stage, { attributes: true, attributeFilter: ["data-scale"] });
    observer.observe(f, { attributes: true, attributeFilter: ["data-tool-scale"], subtree: true });
    // The stages too: moving the pen rail between a side and the top or bottom reshapes them, not the frame.
    const resize = new ResizeObserver(() => redraw(n => n + 1)); resize.observe(f);
    for (const stage of f.querySelectorAll(".qb-stage")) resize.observe(stage);
    return () => { observer.disconnect(); resize.disconnect(); };
  }, [frame]);

  // Solid tools: the pen is pushed out of the ruler and protractor to an edge, for the pages in this frame only.
  useEffect(() => {
    const f = frame();
    if (!f) return;
    setInkGuide(f, (cx, cy, memo) => {
      const s = live.current, [ox, oy] = origin();
      let x = cx - ox, y = cy - oy;
      for (const [name, tool, push] of [["ruler", s.ruler, pushOutRuler], ["protractor", s.protractor, pushOutProtractor]] as const) {
        if (!tool || Number.isNaN(tool.x)) continue;
        const scale = kRef.current(tool.x, tool.y), local = rot([(x - tool.x) / scale, (y - tool.y) / scale], -tool.t), out = push(local, memo.edges[name]);
        if (out) { memo.edges[name] = out.edge; const back = rot(out.point, tool.t); x = tool.x + back[0] * scale; y = tool.y + back[1] * scale; }
      }
      return [x + ox, y + oy];
    });
    return () => setInkGuide(f, undefined);
  }, [frame]);

  // The magnifier follows the pointer anywhere over the question area, whatever tool is in hand (Tim, 9 Dec 2026),
  // centred on it, until it is put down (Tim, 19 Dec 2026). Put down, it is drawn again as ink is written or the page
  // scrolls under it.
  const loupeDown = !!own.loupeDown;
  useEffect(() => {
    if (!own.loupe) { setLoupe(undefined); return; }
    const refresh = () => redraw(n => n + 1);
    if (loupeDown) {
      const writing = (e: PointerEvent) => { if (e.buttons) refresh(); };
      window.addEventListener("pointermove", writing); window.addEventListener("pointerup", refresh); window.addEventListener("scroll", refresh, true);
      return () => { window.removeEventListener("pointermove", writing); window.removeEventListener("pointerup", refresh); window.removeEventListener("scroll", refresh, true); };
    }
    const move = (e: PointerEvent) => {
      // A board with no page stages (Live tools) is magnified across the whole frame.
      const f = frame(), area = f && (stagesBox(f) ?? { left: 0, top: 0, right: 0, bottom: 0 });
      if (!f || !area) { setLoupe(undefined); return; }
      const r = f.getBoundingClientRect(), [ox, oy] = origin();
      const over = e.clientX >= r.left + area.left && e.clientX <= r.right - area.right && e.clientY >= r.top + area.top && e.clientY <= r.bottom - area.bottom;
      // Not over the rail or a pop-up floating above the question.
      const covered = (e.target as Element | null)?.closest?.(".qb-annotate-bar, .qb-pen-menu");
      const at: P | undefined = over && !covered ? [e.clientX - ox, e.clientY - oy] : undefined;
      if (at) lastLoupe.current = at;
      setLoupe(at);
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [frame, own.loupe, loupeDown]);

  /** The put-down magnifier is dragged by its handle, its middle kept over the question area; a tap on the handle
   *  without dragging picks it up again, onto the pointer. */
  const grabLoupe = (e: ReactPointerEvent) => {
    const start: P = [e.clientX, e.clientY], f = frame(), box = svg.current?.getBoundingClientRect();
    if (!live.current.loupeDown || !f || !box) return;
    const area = stagesBox(f) ?? { left: 0, top: 0, right: 0, bottom: 0 }, from = keepInArea(live.current.loupeDown, box, area);
    let moved = false;
    follow(e, (x, y) => {
      if (!moved && Math.hypot(x - start[0], y - start[1]) < 5) return;
      moved = true;
      change({ ...live.current, loupeDown: keepInArea([from[0] + x - start[0], from[1] + y - start[1]], box, area) });
    }, (cancelled) => {
      // A cancelled touch (palm rejection, a system gesture) is not a tap.
      if (moved || cancelled) return;
      const at: P = [start[0] - box.left, start[1] - box.top];
      lastLoupe.current = at; setLoupe(at);
      const next = { ...live.current, loupe: true };
      delete next.loupeDown;
      change(next);
    });
  };

  // A tool just put out has no place until the first layout puts it near the middle.
  const placed = <T extends { x: number }>(tool?: T) => tool && !Number.isNaN(tool.x) ? tool : undefined;
  const ruler = placed(own.ruler), prot = placed(own.protractor), comp = placed(own.compasses), trace = placed(own.trace);
  const parts: ReactNode[] = [];
  // The tracing paper lies under the other tools, so the ruler can rest on it.
  if (trace) parts.push(<TracingPaperTool key="trace" paper={trace} live={liveTrace} set={setTrace} k={k} origin={origin} frame={frame} settings={settings} setReadout={setReadout} follow={follow} undo={paperUndo}
    turnHandle={(at, u, label, onPointerDown) => <TurnHandle at={at} u={u} label={label} onPointerDown={onPointerDown}/>}/>);
  if (prot) {
    const scale = k(prot.x, prot.y), r = PROT_R, u = handleScale(scale);
    const move = (e: ReactPointerEvent) => { const start = [e.clientX, e.clientY], from = { ...live.current.protractor! }; follow(e, (x, y) => change({ ...live.current, protractor: { ...from, x: from.x + x - start[0], y: from.y + y - start[1] } })); };
    const turn = (e: ReactPointerEvent) => follow(e, (x, y) => { const [ox, oy] = origin(), p = live.current.protractor!; const t = snapAngle(Math.atan2(y - oy - p.y, x - ox - p.x) + Math.PI / 2); change({ ...live.current, protractor: { ...p, t } }); setReadout(`Protractor at ${angleText(t)}`); }, () => setReadout(""));
    parts.push(<g key="protractor" className="qb-maths-tool" transform={`translate(${prot.x} ${prot.y}) rotate(${deg(prot.t)}) scale(${scale})`}>
      <path className="qb-tool-grip" d={`M${-r} 0A${r} ${r} 0 0 1 ${r} 0L${r} ${PROT_BASE}L${-r} ${PROT_BASE}Z`} fill="rgba(214,232,255,.55)" stroke="#3c5f8f" strokeWidth={0.3} onPointerDown={move} aria-label="Move the protractor"/>
      <Protractor/>
      <TurnHandle at={[0, -r - 8 * u]} u={u} label="Turn the protractor" onPointerDown={turn}/>
    </g>);
  }
  if (ruler) {
    const scale = k(ruler.x, ruler.y), u = handleScale(scale);
    const move = (e: ReactPointerEvent) => { const start = [e.clientX, e.clientY], from = { ...live.current.ruler! }; follow(e, (x, y) => change({ ...live.current, ruler: { ...from, x: from.x + x - start[0], y: from.y + y - start[1] } })); };
    const handleAt: P = [RULER / 2 + RULER_PAD + 8 * u, -4], c = ruler.c ?? [0, 0], g = 4.5 * u;
    const hx0 = Math.max(-RULER / 2 - RULER_PAD, c[0] - g), hx1 = Math.min(RULER / 2 + RULER_PAD, c[0] + g), hy0 = Math.max(RULER_TOP, c[1] - g), hy1 = Math.min(RULER_TOP + RULER_H, c[1] + g);
    const hit = { x: hx0 - c[0], y: hy0 - c[1], w: hx1 - hx0, h: hy1 - hy0 };
    // It turns about its centre of rotation, which stays still; the handle stays under the pointer.
    const turn = (e: ReactPointerEvent) => {
      const from = live.current.ruler!, at = from.c ?? [0, 0], s = k(from.x, from.y), w = rot(at, from.t), pivot: P = [from.x + w[0] * s, from.y + w[1] * s], handleAt: P = [RULER / 2 + RULER_PAD + 8 * handleScale(s), -4];
      const offset = Math.atan2(handleAt[1] - at[1], handleAt[0] - at[0]);
      follow(e, (x, y) => {
        const [ox, oy] = origin(), t = snapAngle(Math.atan2(y - oy - pivot[1], x - ox - pivot[0]) - offset), v = rot(at, t);
        // The ruler is drawn at the scale of the page under its middle: place the middle at that scale, so the centre
        // of rotation stays put even when a turn carries the middle over a page at another zoom.
        let next = turnRulerAbout(from, t, s);
        for (let i = 0; i < 2; i++) { const kn = k(next.x, next.y); next = { ...next, x: pivot[0] - v[0] * kn, y: pivot[1] - v[1] * kn }; }
        change({ ...live.current, ruler: next }); setReadout(`Ruler at ${angleText(t)}`);
      }, () => setReadout(""));
    };
    // The centre of rotation moves anywhere on the ruler; dragged past an edge it slides along that edge.
    const movePivot = (e: ReactPointerEvent) => follow(e, (x, y) => {
      const [ox, oy] = origin(), r = live.current.ruler!, s = k(r.x, r.y), at = rulerPivot(rot([(x - ox - r.x) / s, (y - oy - r.y) / s], -r.t));
      change({ ...live.current, ruler: { ...r, c: at } }); setReadout(rulerPivotText(at));
    }, () => setReadout(""));
    parts.push(<g key="ruler" className="qb-maths-tool" transform={`translate(${ruler.x} ${ruler.y}) rotate(${deg(ruler.t)}) scale(${scale})`}>
      <rect className="qb-tool-grip" x={-RULER / 2 - RULER_PAD} y={RULER_TOP} width={RULER + 2 * RULER_PAD} height={RULER_H} rx={1.5} fill="rgba(214,232,255,.6)" stroke="#3c5f8f" strokeWidth={0.3} onPointerDown={move} aria-label="Move the ruler"/>
      <Ruler/>
      <g className="qb-tool-grip qb-tool-handle" transform={`translate(${c[0]} ${c[1]})`} onPointerDown={movePivot} role="button" aria-label="Ruler's centre of rotation">
        <title>Drag to choose where the ruler turns about</title>
        {/* It is picked up only inside the ruler, so a pen put down beside it at an edge still draws along that edge. */}
        <rect x={hit.x} y={hit.y} width={hit.w} height={hit.h} fill="transparent"/>
        <g pointerEvents="none" transform={`scale(${u})`}>
          <circle r={2.6} fill="rgba(216,27,96,.12)" stroke="#d81b60" strokeWidth={0.4}/>
          <path d="M0 -4.2v2.6M0 1.6v2.6M-4.2 0h2.6M1.6 0h2.6" stroke="#d81b60" strokeWidth={0.4} strokeLinecap="round"/>
          <circle r={0.55} fill="#d81b60"/>
        </g>
      </g>
      <TurnHandle at={handleAt} u={u} label="Turn the ruler" onPointerDown={turn}/>
    </g>);
  }
  if (comp) {
    const scale = k(comp.x, comp.y), u = handleScale(scale), { p, hinge, top: tip, r } = compassesShape(comp.r, comp.a, comp.flip);
    // The swing handle sits a handle's width beyond the hinge (9 mm at a usual zoom), so it never covers the leg grips.
    const top = swingAt(hinge, tip, u);
    const unit = (a: P, b: P): P => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
    const un = unit([0, 0], hinge), up = unit(p, hinge), legLen = Math.hypot(...hinge) || 1;
    // The radius grip sits up the pencil leg, clear of the nib (a handle's width plus 8 mm), at most halfway up the leg.
    const along = Math.min(Math.hypot(...hinge) / 2, 8 + 4 * u), ph: P = [p[0] + up[0] * along, p[1] + up[1] * along];
    // The move grip sits 40% of the way up the needle leg, but always with the needle point showing below it and the
    // hinge above it; on a leg too short for both it sits halfway.
    const low = 5 + 13 * u, high = legLen - 13 * u, gripAt = low <= high ? Math.min(high, Math.max(low, legLen * 0.4)) : legLen / 2;
    const grip: P = [un[0] * gripAt, un[1] * gripAt];
    const colour = isSparkle(pen.colour) ? sparkleSwatch[pen.colour] : pen.colour;
    // Flipped left to right about the needle, as if seen in a mirror stood upright beside it (Tim, 30 Nov 2026): the
    // pencil goes to the other side of the needle at the same height and the hinge stays on top.
    const flipCompasses = () => { const c = live.current.compasses!; change({ ...live.current, compasses: { ...c, a: Math.PI - c.a, flip: c.flip === -1 ? 1 : -1 } }); };
    // Beside the swing handle, on the side away from the pencil, clear of both legs.
    const axis = unit(hinge, tip), across: P = [axis[1], -axis[0]], toPencil = (p[0] - hinge[0]) * across[0] + (p[1] - hinge[1]) * across[1] > 0 ? -1 : 1;
    const flipAt: P = [top[0] + across[0] * toPencil * 14 * u, top[1] + across[1] * toPencil * 14 * u];
    // The needle snaps to a marked point or the ruler's 0 put down within 3 mm, as a pupil feels the needle go in.
    const moveNeedle = (e: ReactPointerEvent) => {
      const start = [e.clientX, e.clientY], from = { ...live.current.compasses! };
      follow(e, (x, y) => {
        let nx = from.x + x - start[0], ny = from.y + y - start[1];
        const [ox, oy] = origin(), reach = Math.max(10, 3 * k(nx, ny)), rl = live.current.ruler;
        const targets = [...(snapPoints?.() ?? []).map(([px, py]): P => [px - ox, py - oy]), ...(rl && !Number.isNaN(rl.x) ? [rulerMark([rl.x, rl.y], rl.t, k(rl.x, rl.y))] : [])];
        let best = reach;
        for (const [tx, ty] of targets) { const d = Math.hypot(tx - nx, ty - ny); if (d < best) { best = d; [nx, ny] = [tx, ty]; } }
        change({ ...live.current, compasses: { ...from, x: nx, y: ny } });
      });
    };
    // The pencil leg sets the radius: a whole number of millimetres, shown as it changes.
    const setRadius = (e: ReactPointerEvent) => follow(e, (x, y) => {
      // The handle sits up the pencil leg from the point, measured from the leg as it is now.
      const [ox, oy] = origin(), c = live.current.compasses!, s = k(c.x, c.y), now = compassesShape(c.r, c.a, c.flip), d = unit(now.p, now.hinge), a = Math.min(Math.hypot(...now.hinge) / 2, 8 + 4 * handleScale(s)), off = [d[0] * a, d[1] * a];
      const q: P = [(x - ox - c.x) / s - off[0], (y - oy - c.y) / s - off[1]];
      const radius = Math.max(COMP_MIN, Math.min(COMP_MAX, Math.round(Math.hypot(...q))));
      // With the needle on the ruler's 0, the pencil lies along the ruler's edge when it is near it, as a pupil opens
      // the compasses against the ruler; the tag shows the radius.
      let angle = Math.atan2(q[1], q[0]);
      const rl = live.current.ruler;
      if (rl && !Number.isNaN(rl.x)) {
        const zero = rulerMark([rl.x, rl.y], rl.t, k(rl.x, rl.y)), off = Math.atan2(Math.sin(angle - rl.t), Math.cos(angle - rl.t));
        if (Math.hypot(zero[0] - c.x, zero[1] - c.y) < 1 && Math.abs(off) * radius < 3) angle = rl.t;
      }
      change({ ...live.current, compasses: { ...c, r: radius, a: angle } });
    });
    // Swinging by the top draws an arc with the chosen pen, onto the page under the needle.
    const swing = (e: ReactPointerEvent) => {
      if (penUp) { e.stopPropagation(); e.preventDefault(); penUp(); return; }
      const c0 = live.current.compasses!, s0 = compassesShape(c0.r, c0.a, c0.flip), t0 = swingAt(s0.hinge, s0.top, handleScale(k(c0.x, c0.y))), offset = Math.atan2(t0[1], t0[0]) - c0.a;
      let last = c0.a, sweep = 0;
      const points: P[] = [[c0.r * Math.cos(c0.a), c0.r * Math.sin(c0.a)]];
      follow(e, (x, y) => {
        const [ox, oy] = origin(), c = live.current.compasses!;
        let d = Math.atan2(y - oy - c.y, x - ox - c.x) - offset - last;
        while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        const steps = Math.max(1, Math.ceil(Math.abs(d) / rad(1.5)));
        for (let i = 1; i <= steps; i++) { const a = last + d * i / steps; points.push([c.r * Math.cos(a), c.r * Math.sin(a)]); }
        last += d; sweep += d;
        change({ ...live.current, compasses: { ...c, a: last } }); setArc([...points]);
        setReadout(`Radius ${(c.r / 10).toFixed(1)} cm · arc ${Math.abs(Math.round(deg(sweep)))}°`);
      }, () => {
        setReadout(""); setArc(undefined);
        const c = live.current.compasses!, s = k(c.x, c.y), [ox, oy] = origin();
        if (points.length < 2) return;
        const client = points.map(([x, y]): P => [ox + c.x + x * s, oy + c.y + y * s]);
        addInk(frame(), [ox + c.x, oy + c.y], client);
      });
    };
    parts.push(<g key="compasses" className="qb-maths-tool" transform={`translate(${comp.x} ${comp.y}) scale(${scale})`}>
      {arc && <path d={"M" + arc.map(q => `${q[0]} ${q[1]}`).join("L")} fill="none" stroke={colour} strokeWidth={pen.width / PT_PER_MM} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none"/>}
      <CompassesBody r={comp.r} a={comp.a} flip={comp.flip} colour={colour} width={pen.width} handle={u}/>
      {/* Grab handles sit up each leg, just clear of the points, so a finger never hides the needle or the pencil. */}
      {/* Moved by the same 6-dot grip as the tracing paper and the pen rail, in line with the needle leg (Tim, 30 Nov 2026). */}
      <g className="qb-tool-grip qb-tool-handle" transform={`translate(${grip[0]} ${grip[1]}) rotate(${deg(Math.atan2(un[1], un[0]))}) scale(${u})`} onPointerDown={moveNeedle} role="button" aria-label="Move the compasses">
        <title>Move the compasses</title>
        <rect x={-12} y={-4.25} width={24} height={8.5} fill="transparent"/>
        <rect x={-11} y={-3.25} width={22} height={6.5} rx={2} fill="#fff" stroke="#9fb0c6" strokeWidth={0.3}/>
        {[-4, 0, 4].flatMap(dx => [-1, 1].map(dy => <circle key={`${dx}${dy}`} cx={dx} cy={dy} r={0.55} fill="#6c808c"/>))}
      </g>
      <circle className="qb-tool-grip qb-tool-handle" cx={ph[0]} cy={ph[1]} r={4 * u} fill="rgba(30,111,232,.12)" stroke="#1e6fe8" strokeWidth={0.4 * u} strokeDasharray={`${u} ${0.8 * u}`} onPointerDown={setRadius} role="button" aria-label={`Set the radius, now ${(r / 10).toFixed(1)} cm`}/>
      <TurnHandle at={top} u={u} label={penUp ? "Pick up the pen to draw an arc" : "Swing the compasses to draw an arc"} onPointerDown={swing}/>
      <RoundToolButton transform={`translate(${flipAt[0]} ${flipAt[1]}) scale(${u})`} icon="flip" label="Flip the compasses over" pressed={comp.flip === -1} onPress={flipCompasses}/>
    </g>);
    const tag = compassesTagAt(comp.r, comp.a, comp.flip, u);
    parts.push(<RadiusTag key="compasses-tag" at={[comp.x + tag.at[0] * scale, comp.y + tag.at[1] * scale]} end={tag.end} r={r}/>);
  }

  // Tools first come out near the middle of the frame.
  useLayoutEffect(() => {
    const box = svg.current?.getBoundingClientRect(), s = live.current;
    if (!box) return;
    const w = box.width, h = box.height;
    const next = { ...s };
    let changed = false;
    if (s.ruler && Number.isNaN(s.ruler.x)) { next.ruler = { x: w * 0.45, y: h * 0.35, t: 0 }; changed = true; }
    if (s.protractor && Number.isNaN(s.protractor.x)) { next.protractor = { x: w * 0.45, y: h * 0.65, t: 0 }; changed = true; }
    if (s.trace && Number.isNaN(s.trace.x)) { next.trace = { ...s.trace, x: w * 0.4, y: h * 0.45 }; changed = true; }
    if (s.compasses && Number.isNaN(s.compasses.x)) { next.compasses = { x: w * 0.35, y: h * 0.6, r: 50, a: rad(-20) }; changed = true; }
    // The magnifier is put down where it last was on the pointer (the middle if it never was).
    if (s.loupeDown && Number.isNaN(s.loupeDown[0])) { next.loupeDown = lastLoupe.current ?? [w * 0.5, h * 0.45]; changed = true; }
    if (changed) change(next);
  });

  // The tools are placed in the whole frame, so they stay put on the page when a pane or header changes the stages'
  // box, and are shown over the pages' stages only, never over the pen rail or the foot bar.
  const f = frame(), area = f ? stagesBox(f) : undefined;
  // Kept over the question area when the rail moves, a pane closes or the window shrinks, so the handle can be caught.
  const svgBox = svg.current?.getBoundingClientRect();
  const put = own.loupeDown && !Number.isNaN(own.loupeDown[0]) ? (svgBox ? keepInArea(own.loupeDown, svgBox, area ?? { left: 0, top: 0, right: 0, bottom: 0 }) : own.loupeDown) : undefined;
  const loupeAt = !own.loupe ? undefined : loupeDown ? put : loupe;
  return <>
    <svg ref={svg} className="qb-maths-tools" aria-label="Maths tools (screen only)" style={area && { clipPath: `inset(${area.top}px ${area.right}px ${area.bottom}px ${area.left}px)` }}>
      <g id={scene} fontFamily="Inter, sans-serif">{parts}</g>
    </svg>
    {readout && <div className="qb-maths-readout" role="status" style={area && { left: area.left + 12, top: area.top + 10 }}>{readout}</div>}
    {loupeAt && <Loupe at={loupeAt} down={loupeDown} onGrab={grabLoupe} area={area} scene={scene} svg={svg.current} k={k(loupeAt[0], loupeAt[1])} size={loupeSettings.size} zoom={loupeSettings.zoom}/>}
  </>;
}


/** A point in the frame kept over the question area (the frame less the area's insets). */
function keepInArea([x, y]: P, box: { width: number; height: number }, area: { left: number; top: number; right: number; bottom: number }): P {
  return [Math.max(area.left, Math.min(box.width - area.right, x)), Math.max(area.top, Math.min(box.height - area.bottom, y))];
}

/** Sends an arc to the page layer under (or nearest) the needle, which draws it with the chosen pen. */
function addInk(frame: HTMLElement | undefined, needle: P, points: P[]) {
  if (!frame) return;
  let nearest: Element | undefined, best = Infinity;
  for (const layer of frame.querySelectorAll(".qb-annotations.qb-annotating")) {
    const r = layer.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - needle[0], 0, needle[0] - r.right), Math.max(r.top - needle[1], 0, needle[1] - r.bottom));
    if (d < best) { best = d; nearest = layer; }
  }
  nearest?.dispatchEvent(new CustomEvent<InkAddDetail>(INK_ADD, { detail: { points } }));
}

const pictures = new WeakMap<Element, { key: string; image: HTMLImageElement; ready: boolean }>();
/** A picture of one page's ink (the layer's SVG as an image), remade only when the ink changes. */
function inkPicture(layer: SVGSVGElement, onReady: () => void): HTMLImageElement | undefined {
  const markup = new XMLSerializer().serializeToString(layer), key = `${markup.length}:${layer.dataset.strokes}:${markup.slice(-200)}`;
  const held = pictures.get(layer);
  if (held?.key === key) return held.ready ? held.image : undefined;
  const image = new Image(), entry = { key, image, ready: false };
  image.onload = () => { entry.ready = true; onReady(); };
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup.replace("<svg", `<svg width="${layer.viewBox.baseVal.width}" height="${layer.viewBox.baseVal.height}"`))}`;
  pictures.set(layer, entry);
  return held?.ready ? held.image : undefined;
}
/**
 * A magnifying glass centred on the spot it enlarges (three times by default): the page and its ink copied from the
 * screen, with the tools drawn over them, so a scale can be read against a line exactly. It has a handle, which moves
 * it once it is put down (Tim, 19 Dec 2026). Shown over the question area only, like the tools.
 */
function Loupe({ at, down, onGrab, area, scene, svg, k, size: LOUPE, zoom: ZOOM }: { at: P; down: boolean; onGrab: (e: ReactPointerEvent) => void; area?: { left: number; top: number; right: number; bottom: number }; scene: string; svg: SVGSVGElement | null; k: number; size: number; zoom: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [, setInkReady] = useState(0);
  const span = LOUPE / ZOOM;
  useEffect(() => {
    const c = canvas.current, frame = svg?.parentElement;
    if (!c || !svg || !frame) return;
    const ratio = window.devicePixelRatio || 1;
    c.width = LOUPE * ratio; c.height = LOUPE * ratio;
    const x = c.getContext("2d");
    if (!x) return;
    const o = svg.getBoundingClientRect(), left = o.left + at[0] - span / 2, top = o.top + at[1] - span / 2, f = c.width / span;
    x.fillStyle = "#e3e8ef"; x.fillRect(0, 0, c.width, c.height);
    const seen = (r: DOMRect) => r.width > 0 && r.right >= left && r.left <= left + span && r.bottom >= top && r.top <= top + span;
    for (const page of frame.querySelectorAll<HTMLCanvasElement>(".qb-canvas-host canvas")) {
      const r = page.getBoundingClientRect();
      if (seen(r)) x.drawImage(page, (r.left - left) * f, (r.top - top) * f, r.width * f, r.height * f);
    }
    // The ink too, from a picture of each page's ink made when it changes, with the stroke being written (on its
    // page's wet ink canvas until the pen lifts, wetInk.ts) in the same place in the order: put together first, then
    // multiplied with the page as one, as the page shows them (.qb-ink-stack).
    const group = document.createElement("canvas"), g = group.getContext("2d");
    group.width = c.width; group.height = c.height;
    for (const layer of frame.querySelectorAll<SVGSVGElement>(".qb-annotations")) {
      const r = layer.getBoundingClientRect();
      if (!seen(r) || !g) continue;
      const picture = inkPicture(layer, () => setInkReady(n => n + 1));
      const wet = layer.parentElement?.querySelector<HTMLCanvasElement>("canvas.qb-wet-ink");
      const wr = wet?.width ? wet.getBoundingClientRect() : undefined, wetOn = !!wr && seen(wr), under = !!wet?.classList.contains("qb-wet-under");
      if (!picture && !wetOn) continue;
      const put = (image: CanvasImageSource, at: DOMRect) => g.drawImage(image, (at.left - left) * f, (at.top - top) * f, at.width * f, at.height * f);
      g.clearRect(0, 0, group.width, group.height);
      if (wetOn && under) put(wet!, wr!);
      if (picture) put(picture, r);
      if (wetOn && !under) put(wet!, wr!);
      x.globalCompositeOperation = "multiply"; x.drawImage(group, 0, 0); x.globalCompositeOperation = "source-over";
    }
  });
  const box = svg?.getBoundingClientRect(), a = area ?? { left: 0, top: 0, right: 0, bottom: 0 };
  const turn = loupeHandleAngle([at[0] - a.left, at[1] - a.top], [(box?.width ?? 0) - a.left - a.right, (box?.height ?? 0) - a.top - a.bottom], LOUPE);
  const rim = LOUPE / 2 - 2, hx = at[0] + rim * Math.cos(turn), hy = at[1] + rim * Math.sin(turn);
  return <div className={`qb-maths-loupe-area${down ? " is-down" : ""}`} style={area && { clipPath: `inset(${area.top}px ${area.right}px ${area.bottom}px ${area.left}px)` }}>
    <div className="qb-maths-loupe" style={{ left: at[0] - LOUPE / 2, top: at[1] - LOUPE / 2, width: LOUPE, height: LOUPE }} aria-hidden="true" data-mm={(span / k).toFixed(1)}>
      <canvas ref={canvas}/>
      <svg viewBox={`${at[0] - span / 2} ${at[1] - span / 2} ${span} ${span}`}><use href={`#${scene}`}/></svg>
    </div>
    <svg className="qb-maths-loupe-handle" width={LOUPE_HANDLE + 6} height={34} viewBox={`0 0 ${LOUPE_HANDLE + 6} 34`} style={{ position: "absolute", left: hx, top: hy - 17, transform: `rotate(${turn}rad)`, transformOrigin: "0 50%", touchAction: "none", pointerEvents: down ? "auto" : "none", cursor: down ? "grab" : undefined, filter: "drop-shadow(0 4px 6px #141e3240)" }}
      role={down ? "button" : undefined} aria-label={down ? "Magnifier handle: drag to move it, tap to pick it up" : undefined} aria-hidden={down ? undefined : true} onPointerDown={down ? onGrab : undefined}>
      {down && <title>Drag to move the magnifier · tap to pick it up</title>}
      <rect x={0} y={11} width={26} height={12} rx={3} fill="#8794a8"/>
      <rect x={24} y={7} width={12} height={20} rx={3} fill="#5b6a84"/>
      <rect x={34} y={4} width={LOUPE_HANDLE - 28} height={26} rx={13} fill="#1f2c45"/>
      <path d={`M48 10h${LOUPE_HANDLE - 56}`} stroke="#ffffff33" strokeWidth={3} strokeLinecap="round"/>
    </svg>
  </div>;
}
