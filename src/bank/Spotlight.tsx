/**
 * The spotlight on the pen rail (Tim, 9 Dec 2026): everything in the question area goes dark except a circle (or a
 * strip right across), so the class looks at one part of a question. Nothing outside the question area dims: the rail,
 * headers, footer and Display controls stay bright.
 *
 * It is held or put down. Held (just turned on with a mouse, or picked up), it follows the pointer and floats on a deep
 * shadow. One click puts it down: a ring ripples outwards as it lands, the shadow tightens, and its two handles appear,
 * the white square to resize (the Select tool's resize handle) and the ×. Put down, drag inside it to move it, or click
 * inside without dragging to pick it up again (a ring draws in). On a touch screen it starts put down in the middle.
 * Choosing a pen leaves it where it is, so a teacher can write inside it. It goes off with the rail button (while it is
 * the tool in use), Escape, or the ×. Screen only: nothing here reaches ink, exports or links.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { SPOT_SIZES } from "./annotations";
import { stagesBox } from "./stagesBox";

/** Where the spotlight is: its middle as shares of the question area, its size as a share of the area's height. */
export interface SpotState { held: boolean; fx: number; fy: number; size: number; shape: "circle" | "strip"; black: boolean }

interface Props {
  spot: SpotState;
  onSpot: (next: SpotState | undefined) => void;
  /** True while the spotlight is the tool in use; otherwise presses go to the pen and only its handles answer. */
  active: boolean;
}

type Box = { x: number; y: number; w: number; h: number };
type Drag = { kind: "move" | "size"; id: number; dx: number; dy: number; x0: number; y0: number; moved: boolean };

/** The radius of the circle, or the strip's half height, in pixels. */
const reach = (s: SpotState, box: Box) => s.size * box.h * (s.shape === "strip" ? 0.5 : 1);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// Styled here, not in the stylesheet, so the spotlight costs the site's first load nothing.
const CSS = `.qb-spot{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden}
.qb-spot-area{position:absolute;overflow:hidden}
.qb-spot-ring{position:absolute;box-sizing:border-box;border:2px solid #fff;border-radius:50%;transition:box-shadow .28s ease-out}
.qb-spot-ring.is-strip{border-radius:6px;border-left:0;border-right:0}
.qb-spot-ring.is-held{box-shadow:0 22px 44px rgba(0,0,0,.65),0 8px 14px rgba(0,0,0,.35)}
.qb-spot-ring.is-placed{box-shadow:0 2px 5px rgba(0,0,0,.35)}
.qb-spot-ripple{position:absolute;inset:-2px;border:3px solid #fff;border-radius:inherit;opacity:0}
.qb-spot-ripple[data-kind=drop]{animation:qb-spot-out .55s ease-out}
.qb-spot-ripple[data-kind=lift]{animation:qb-spot-in .4s ease-in}
.is-strip>.qb-spot-ripple[data-kind=drop]{animation-name:qb-spot-out-y}.is-strip>.qb-spot-ripple[data-kind=lift]{animation-name:qb-spot-in-y}
@keyframes qb-spot-out{0%{transform:scale(1);opacity:.95}100%{transform:scale(1.45);opacity:0}}
@keyframes qb-spot-in{0%{transform:scale(1.45);opacity:0}80%{transform:scale(1);opacity:.95}100%{opacity:0}}
@keyframes qb-spot-out-y{0%{transform:scaleY(1);opacity:.95}100%{transform:scaleY(1.6);opacity:0}}
@keyframes qb-spot-in-y{0%{transform:scaleY(1.6);opacity:0}80%{transform:scaleY(1);opacity:.95}100%{opacity:0}}
.qb-spot-size,.qb-spot-x{position:absolute;pointer-events:auto;touch-action:none;box-shadow:0 1px 3px rgba(0,0,0,.35)}
.qb-spot-size{width:18px;height:18px;margin:-9px 0 0 -9px;box-sizing:border-box;border:2px solid #1d6fd6;border-radius:2px;background:#fff;cursor:nwse-resize}
.qb-spot-size.is-strip{cursor:ns-resize}
.qb-spot-x{display:grid;place-items:center;width:28px;height:28px;margin:-14px 0 0 -14px;padding:0;border:0;border-radius:50%;background:#fff;color:#1d3557;cursor:pointer}
.qb-spot-x:focus-visible,.qb-spot-size:focus-visible{outline:3px solid #1d6fd6;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.qb-spot-ring{transition:none}.qb-spot-ripple{animation:none!important}}
@media print{.qb-spot{display:none!important}}`;

export function Spotlight({ spot, onSpot, active }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [, redraw] = useState(0);
  const [ripple, setRipple] = useState<{ kind: "drop" | "lift"; n: number }>();
  // While it follows the pointer or is dragged, where it is lives here, so only the spotlight redraws on each move;
  // the page is told when it lands.
  const [moving, setMoving] = useState<Partial<SpotState>>();
  const shown: SpotState = moving ? { ...spot, ...moving } : spot;
  const live = useRef({ spot: shown, active, onSpot }); live.current = { spot: shown, active, onSpot };
  const drag = useRef<Drag>(undefined);
  const play = (kind: "drop" | "lift") => setRipple(r => ({ kind, n: (r?.n ?? 0) + 1 }));
  const playRef = useRef(play); playRef.current = play;

  const frame = () => root.current?.parentElement ?? undefined;
  /** The question area (the stages together), in the frame's pixels. */
  const areaOf = (): Box | undefined => {
    const f = frame(), inset = f && stagesBox(f);
    if (!f || !inset) return undefined;
    return { x: inset.left, y: inset.top, w: f.clientWidth - inset.left - inset.right, h: f.clientHeight - inset.top - inset.bottom };
  };
  const areaRef = useRef(areaOf); areaRef.current = areaOf;

  // The area changes with the window, the rail's place and the panes, so redraw when the frame or a stage resizes.
  useLayoutEffect(() => {
    const f = frame();
    if (!f) return;
    const resize = new ResizeObserver(() => redraw(n => n + 1));
    resize.observe(f);
    for (const stage of f.querySelectorAll(".qb-stage")) resize.observe(stage);
    redraw(n => n + 1);
    return () => resize.disconnect();
  }, []);

  // A spotlight still held when a pen is chosen is put down where it is, so the pen can write inside it.
  useEffect(() => {
    if (!active && spot.held) { onSpot({ ...live.current.spot, held: false }); setMoving(undefined); play("drop"); }
  }, [active, spot, onSpot]);

  useEffect(() => {
    const at = (e: PointerEvent): [number, number] | undefined => {
      const f = frame(), box = areaRef.current();
      if (!f || !box) return undefined;
      const r = f.getBoundingClientRect();
      return [(e.clientX - r.left - box.x) / box.w, (e.clientY - r.top - box.y) / box.h];
    };
    const inArea = ([fx, fy]: [number, number]) => fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1;
    const inside = (s: SpotState, [fx, fy]: [number, number], box: Box) => {
      const rr = reach(s, box), dy = (fy - s.fy) * box.h;
      return s.shape === "strip" ? Math.abs(dy) <= rr : Math.hypot((fx - s.fx) * box.w, dy) <= rr;
    };
    const move = (e: PointerEvent) => {
      const { spot: s, active: on } = live.current, d = drag.current;
      // Nothing to do (and no layout to read) unless it is held or dragged: a pen writing inside it stays quick.
      if (!(d && e.pointerId === d.id) && !(on && s.held)) return;
      const p = at(e), box = areaRef.current();
      if (!p || !box) return;
      if (d && e.pointerId === d.id) {
        e.preventDefault();
        if (d.kind === "size") {
          const dy = (p[1] - s.fy) * box.h, r = s.shape === "strip" ? Math.abs(dy) * 2 : Math.hypot((p[0] - s.fx) * box.w, dy);
          setMoving(m => ({ ...m, size: clamp(r / box.h, SPOT_SIZES.min, SPOT_SIZES.max) }));
          return;
        }
        if (Math.hypot((p[0] - d.x0) * box.w, (p[1] - d.y0) * box.h) > 4) d.moved = true;
        if (d.moved) setMoving(m => ({ ...m, fx: clamp(p[0] - d.dx, 0, 1), fy: clamp(p[1] - d.dy, 0, 1) }));
        return;
      }
      if (inArea(p)) setMoving(m => ({ ...m, fx: p[0], fy: p[1] }));
    };
    // A press the spotlight took never also clicks what is under it (a model board's button, double-click zoom).
    let swallowUntil = 0;
    const swallow = (e: MouseEvent) => {
      if (performance.now() >= swallowUntil || root.current?.contains(e.target as Node) || (e.target as Element).closest?.(".qb-annotate-bar, .qb-pen-menu, .qb-display-dock, .present-dock")) return;
      const p = at(e as PointerEvent);
      if (p && inArea(p)) { e.preventDefault(); e.stopPropagation(); }
    };
    // Presses in the question area are the spotlight's while it is the tool in use: none reaches the page below.
    const down = (e: PointerEvent) => {
      const { spot: s, active: on, onSpot: set } = live.current;
      if (!on || drag.current || root.current?.contains(e.target as Node)) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const p = at(e), box = areaRef.current();
      if (!p || !box || !inArea(p)) return;
      // The rail, pop-ups, docks and the maths tools over the area keep their presses.
      if ((e.target as Element).closest?.(".qb-annotate-bar, .qb-pen-menu, .qb-display-dock, .present-dock, .qb-maths-tools")) return;
      // Put down, it takes only presses inside it: outside, the page still pans, pinches and scrolls.
      if (!s.held && !inside(s, p, box)) return;
      e.preventDefault(); e.stopPropagation();
      swallowUntil = performance.now() + 600;
      if (s.held) { set({ ...s, held: false, fx: p[0], fy: p[1] }); setMoving(undefined); playRef.current("drop"); return; }
      drag.current = { kind: "move", id: e.pointerId, dx: p[0] - s.fx, dy: p[1] - s.fy, x0: p[0], y0: p[1], moved: false };
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      drag.current = undefined;
      const lift = d.kind === "move" && !d.moved && e.type === "pointerup";
      live.current.onSpot({ ...live.current.spot, ...(lift ? { held: true } : {}) });
      setMoving(undefined);
      if (lift) playRef.current("lift");
    };
    // Escape turns the spotlight off first; a second press does whatever Escape did before.
    // An open rail pop-up or menu closes first, typing keeps its Escape, and a page not on screen leaves it alone.
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "Escape" || !root.current?.offsetParent || document.querySelector(".qb-pen-menu, details[open]") || t?.closest?.("input, textarea, select, [contenteditable=true], dialog")) return;
      { e.preventDefault(); e.stopImmediatePropagation(); live.current.onSpot(undefined); }
    };
    window.addEventListener("pointermove", move, true); window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true); window.addEventListener("pointercancel", up, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("click", swallow, true); window.addEventListener("dblclick", swallow, true);
    return () => {
      window.removeEventListener("click", swallow, true); window.removeEventListener("dblclick", swallow, true);
      window.removeEventListener("pointermove", move, true); window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true); window.removeEventListener("pointercancel", up, true);
      window.removeEventListener("keydown", key, true);
    };
  }, []);

  const box = areaOf();
  const strip = shown.shape === "strip";
  const dim = shown.black ? "rgba(0,0,0,.96)" : "rgba(12,24,44,.8)";
  let body = null;
  if (box && box.w > 0 && box.h > 0) {
    const r = reach(shown, box), cx = shown.fx * box.w, cy = shown.fy * box.h;
    const shade = strip
      ? `linear-gradient(to bottom, ${dim} ${cy - r}px, transparent ${cy - r}px, transparent ${cy + r}px, ${dim} ${cy + r}px)`
      : `radial-gradient(circle at ${cx}px ${cy}px, transparent ${r}px, ${dim} ${r + 1}px)`;
    const ring = strip ? { left: -4, top: cy - r, width: box.w + 8, height: 2 * r } : { left: cx - r, top: cy - r, width: 2 * r, height: 2 * r };
    const sizeAt = strip ? { left: box.w - 22, top: cy + r } : { left: cx + r * Math.SQRT1_2, top: cy + r * Math.SQRT1_2 };
    const xAt = strip ? { left: box.w - 22, top: cy - r + 18 } : { left: cx + r * Math.SQRT1_2, top: cy - r * Math.SQRT1_2 };
    // A handle never sits off the area, where it could not be reached.
    const keep = (p: { left: number; top: number }) => ({ left: clamp(p.left, 14, box.w - 14), top: clamp(p.top, 14, box.h - 14) });
    body = <div className="qb-spot-area" style={{ left: box.x, top: box.y, width: box.w, height: box.h }}>
      <div style={{ position: "absolute", inset: 0, background: shade }}/>
      <div className={`qb-spot-ring ${shown.held ? "is-held" : "is-placed"}${strip ? " is-strip" : ""}`} style={ring}>
        {ripple && <span key={ripple.n} className="qb-spot-ripple" data-kind={ripple.kind} onAnimationEnd={() => setRipple(undefined)}/>}
      </div>
      {!shown.held && <>
        <span className={`qb-spot-size${strip ? " is-strip" : ""}`} style={keep(sizeAt)} role="slider" tabIndex={0} aria-label="Spotlight size" aria-valuemin={Math.round(SPOT_SIZES.min * 100)} aria-valuemax={Math.round(SPOT_SIZES.max * 100)} aria-valuenow={Math.round(shown.size * 100)}
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); drag.current = { kind: "size", id: e.pointerId, dx: 0, dy: 0, x0: 0, y0: 0, moved: true }; }}
          onKeyDown={(e) => { const step = { ArrowUp: 0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowLeft: -0.02 }[e.key]; if (step) { e.preventDefault(); e.stopPropagation(); onSpot({ ...spot, size: clamp(spot.size + step, SPOT_SIZES.min, SPOT_SIZES.max) }); } }}/>
        <button type="button" className="qb-spot-x" style={keep(xAt)} title="Turn off the spotlight" aria-label="Turn off the spotlight" onPointerDown={(e) => e.stopPropagation()} onClick={() => onSpot(undefined)}><X size={16} strokeWidth={2.5}/></button>
      </>}
    </div>;
  }
  return <div ref={root} className="qb-spot" aria-hidden={spot.held ? true : undefined}><style>{CSS}</style>{body}</div>;
}
