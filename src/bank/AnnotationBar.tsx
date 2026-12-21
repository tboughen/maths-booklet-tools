import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Eraser, GripHorizontal, Hand, MousePointer2, Palette, Shapes, Plus, Redo2, Slash, Trash2, Undo2, X, Zap } from "lucide-react";
import { isSparkle } from "./sparkleColours";
import type { MathsTool } from "./mathsToolsGeometry";
import { dropPlace, type RailPlace } from "./railPlace";
import { SHAPE_EVENT, SHAPE_GROUPS, SHAPES, shapeIcon, shapeTakers, type ShapeDrop } from "./inkShapes";
import { KIND_ORDER, kindDef, loadMathsCore, MATHS_EVENT, sameThing, type MathsDrop, type ObjectKind, type Thing } from "./mathsObjects";
import { ObjectOptions } from "./ObjectOptions";
export type { RailPlace } from "./railPlace";
import type { SpotState } from "./Spotlight";
import { colourName, LOUPE_SIZES, LOUPE_ZOOMS, SPOT_SIZES, HIGHLIGHTER_PALETTE, movePen, PEN_PALETTE, penName, SIZES, withRecent, withTool, mineOf, type AnnotationPreferences, type AnnotationTool, type PenTool, type ShapeLine, type StrokeKind, SHAPE_COLOURS } from "./annotations";

const tools: { value: AnnotationTool; label: string; key: string; icon: typeof Eraser }[] = [
  { value: "eraser", label: "Eraser", key: "E", icon: Eraser },
  { value: "laser", label: "Laser pointer", key: "L", icon: Zap },
  { value: "select", label: "Select, move, turn and resize ink", key: "S", icon: MousePointer2 },
  { value: "hand", label: "Move page", key: "V", icon: Hand },
];

interface Props {
  preferences: AnnotationPreferences;
  onChange: (next: AnnotationPreferences) => void;
  canUndo: boolean;
  canRedo: boolean;
  hasInk: boolean;
  anyInk: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onClearAll: () => void;
  onClose: () => void;
  /** Which maths tools are out, and how to put one out or away. */
  /** `onPutAway`: one button puts the ruler, protractor and compasses away together, shown while any is out. */
  mathsTools?: { on: (tool: MathsTool | "loupe") => boolean; onToggle: (tool: MathsTool | "loupe") => void; onPutAway?: () => void; loupeDown?: boolean };
  /** The spotlight: whether it is on and where, turning it on or off, changing it, and keeping it as the default. */
  spotlight?: { spot?: SpotState; onToggle: (pointer: string) => void; onChange: (next: SpotState) => void };
  /** Present lets the rail be dragged by a grip (Tim, 28 Nov 2026); the Question Bank keeps it fixed. */
  movable?: { place: RailPlace; onPlace: (place: RailPlace) => void };
}

/** Enter on the grip moves the rail round the edges in this order. */
const NEXT_EDGE: Record<string, RailPlace> = { right: "bottom", bottom: "left", left: "top", top: "right" };

/**
 * Drag the rail by its grip. While dragging, only an outline moves (the rail and the pages stay put, so nothing
 * re-lays out and the drag is smooth); it turns into a band along the side it will dock to (see `dropPlace`).
 * Double-click puts it back on the right.
 */
function startDrag(event: ReactPointerEvent<HTMLButtonElement>, onPlace: (place: RailPlace) => void) {
  const rail = event.currentTarget.closest<HTMLElement>(".qb-annotate-bar"), frame = rail?.parentElement;
  if (!rail || !frame) return;
  event.preventDefault();
  const grip = event.currentTarget;
  grip.setPointerCapture(event.pointerId);
  const r = rail.getBoundingClientRect(), f = frame.getBoundingClientRect();
  // The outline is exactly the size the rail will have when let go as a floating column (measured from a hidden
  // copy), so the cue shows the moment the real tools would touch a side, and a bar dragged off the top or bottom
  // turns upright straight away.
  const upright = rail.getAttribute("aria-orientation") !== "horizontal";
  const { w, h } = floatingSize(rail, frame);
  const dx = Math.min(event.clientX - r.left, w - 8), dy = Math.min(event.clientY - r.top, h - 8), x0 = event.clientX, y0 = event.clientY;
  let moved = false, ghost: HTMLDivElement | undefined;
  const box = (e: PointerEvent) => ({ x: Math.max(0, Math.min(f.width - w, e.clientX - f.left - dx)), y: Math.max(0, Math.min(f.height - h, e.clientY - f.top - dy)), w, h });
  const target = (e: PointerEvent) => { const b = box(e); return { b, place: dropPlace(b, f, { x: e.clientX - f.left, y: e.clientY - f.top }) }; };
  const show = (e: PointerEvent) => {
    if (!grip.isConnected) return;
    if (!ghost) { ghost = document.createElement("div"); ghost.className = "qb-rail-ghost"; ghost.setAttribute("aria-hidden", "true"); frame.appendChild(ghost); }
    const { b, place } = target(e), band = upright ? r.width : 64;
    const rect = place === "left" ? { x: 0, y: 0, w: band, h: f.height } : place === "right" ? { x: f.width - band, y: 0, w: band, h: f.height }
      : place === "top" ? { x: 0, y: 0, w: f.width, h: upright ? 56 : r.height } : place === "bottom" ? { x: 0, y: f.height - (upright ? 56 : r.height), w: f.width, h: upright ? 56 : r.height } : b;
    const docking = typeof place === "string";
    ghost.classList.toggle("is-docking", docking);
    ghost.dataset.place = typeof place === "string" ? place : "floating";
    // Styled here, not in the stylesheet, so the outline costs the site's first load nothing.
    Object.assign(ghost.style, { position: "absolute", zIndex: "9", boxSizing: "border-box", pointerEvents: "none", border: `2px ${docking ? "solid" : "dashed"} #1d6fd6`, borderRadius: docking ? "0" : "8px", background: docking ? "#1d6fd633" : "#1d6fd614",
      left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
  };
  // A tap or double-click on the grip leaves the rail where it is; only a real drag moves it.
  const move = (e: PointerEvent) => { if (!moved && Math.hypot(e.clientX - x0, e.clientY - y0) < 6) return; moved = true; show(e); };
  const up = (e: PointerEvent) => {
    grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up); grip.removeEventListener("lostpointercapture", up);
    ghost?.remove();
    if (!moved || e.type !== "pointerup") return;
    onPlace(target(e).place);
  };
  grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up); grip.addEventListener("lostpointercapture", up);
}

/** The floating column's size, from a hidden copy of the rail laid out as a floating rail in the same frame. */
function floatingSize(rail: HTMLElement, frame: HTMLElement): { w: number; h: number } {
  const copy = rail.cloneNode(true) as HTMLElement;
  copy.classList.remove("is-horizontal", "is-top", "is-bottom", "is-left");
  copy.classList.add("is-floating");
  copy.setAttribute("aria-orientation", "vertical"); copy.setAttribute("aria-hidden", "true"); copy.removeAttribute("aria-label"); copy.removeAttribute("role");
  copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  Object.assign(copy.style, { left: "0px", top: "0px", visibility: "hidden", pointerEvents: "none" });
  frame.appendChild(copy);
  const r = copy.getBoundingClientRect();
  copy.remove();
  const f = frame.getBoundingClientRect();
  return { w: Math.min(r.width, f.width), h: Math.min(r.height, f.height) };
}

/** Arrow keys, Home and End move along the rail; they don't step questions while focus is on it. */
function moveAlongRail(event: KeyboardEvent<HTMLDivElement>) {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Home: -Infinity, End: Infinity }[event.key];
  if (step === undefined || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
  if (!buttons.length) return;
  event.preventDefault();
  event.stopPropagation();
  const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
  const next = step === -Infinity ? 0 : step === Infinity ? buttons.length - 1 : Math.max(0, Math.min(buttons.length - 1, (at < 0 ? 0 : at) + step));
  buttons[next].focus();
}

/** A button pressed with a pen, finger or mouse doesn't keep focus, so arrow keys and a clicker still step questions. */
/** How long a finger holds a pen before dragging it, so a swipe still scrolls the rail. */
const PEN_HOLD_MS = 350;

const press = (action: () => void) => (event: MouseEvent<HTMLButtonElement>) => { action(); if (event.detail > 0) event.currentTarget.blur(); };

/** The maths tools, as line art in the house style: navy line, a second colour only where it helps. */
const lineArt = (body: ReactNode) => <svg viewBox="0 0 32 32" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{body}</svg>;
const MATHS_TOOLS: { value: MathsTool | "loupe"; label: string; icon: ReactNode }[] = [
  { value: "ruler", label: "Ruler", icon: lineArt(<><path d="M3 21.5L21.5 3l7.5 7.5L10.5 29z"/><path d="M8 16.5l2.5 2.5M11.5 13l1.8 1.8M15 9.5l2.5 2.5M18.5 6l1.8 1.8"/></>) },
  { value: "protractor", label: "Protractor", icon: lineArt(<><path d="M3 24a13 13 0 0 1 26 0z"/><path d="M9.5 24a6.5 6.5 0 0 1 13 0"/><path d="M16 11v2.5M8.2 13.7l1.6 1.9M23.8 13.7l-1.6 1.9M4.8 18.8l2.3.9M27.2 18.8l-2.3.9"/><path d="M16 24v-2.5" stroke="#1d6fd6"/><circle cx="16" cy="24" r="1.2" stroke="#1d6fd6"/></>) },
  { value: "compasses", label: "Compasses", icon: lineArt(<><path d="M16 2.5v3"/><circle cx="16" cy="7.5" r="2"/><path d="M14.9 9.3L8.2 26.2M8.2 26.2l-1 3.3"/><path d="M17.1 9.3l6.7 16.9"/><path d="M22.4 25.4l2.8-1.1M23.8 26.2l1 3.3" stroke="#1d6fd6"/></>) },
  { value: "trace", label: "Tracing paper", icon: lineArt(<><path d="M5 4h16l6 6v18H5z"/><path d="M21 4v6h6"/><path d="M10 23.5l5.5-9.5 5.5 9.5z" stroke="#1d6fd6" strokeDasharray="2.2 1.8"/></>) },
  { value: "loupe", label: "Magnifier", icon: lineArt(<><circle cx="13.5" cy="13.5" r="9"/><path d="M20 20l8.5 8.5"/><path d="M9.5 13.5h8M13.5 9.5v8"/></>) },
];

const LOUPE_TOOL = MATHS_TOOLS[MATHS_TOOLS.length - 1];

/** Close-up pens, as OneNote shows them: the end of the barrel, a silver collar and a large coloured nib. */
function PenIcon({ kind, colour: chosen }: { kind: StrokeKind; colour: string }) {
  const colour = isSparkle(chosen) ? `url(#qb-rail-${chosen})` : chosen;
  const shade = "url(#qb-pen-shade)", line = "#2b3240";
  if (kind === "highlighter") return <svg viewBox="0 0 26 44" aria-hidden="true">
    <path d="M1.5 1h23v13h-23z" fill={colour}/><path d="M1.5 1h23v13h-23z" fill={shade}/>
    <path d="M5 3h5v9H5z" fill="#fff" opacity=".45"/>
    <path d="M1.5 14Q6 20 7.5 29h11Q20 20 24.5 14z" fill="#e9edf2"/><path d="M1.5 14Q6 20 7.5 29h11Q20 20 24.5 14z" fill={shade}/>
    <path d="M7.5 29h11v5.5L7.5 38z" fill={colour}/><path d="M7.5 29h11v5.5L7.5 38z" fill={shade}/>
    <path d="M1.5 1h23v13h-23zM1.5 14Q6 20 7.5 29h11Q20 20 24.5 14M7.5 29v9l11-3.5V29" fill="none" stroke={line} strokeWidth="1.1" strokeLinejoin="round"/>
  </svg>;
  return <svg viewBox="0 0 26 44" aria-hidden="true">
    <path d="M3 0h20v13H3z" fill={colour}/><path d="M3 0h20v13H3z" fill={shade}/>
    <path d="M3 13h20l-5 13H8z" fill="#e9edf2"/><path d="M3 13h20l-5 13H8z" fill={shade}/>
    <path d="M8 26h10l-5 15z" fill={colour}/><path d="M8 26h10l-5 15z" fill={shade}/>
    <path d="M3 0v13l5 13 5 15 5-15 5-13V0" fill="none" stroke={line} strokeWidth="1.1" strokeLinejoin="round"/>
    <path d="M3 13h20M8 26h10" stroke={line} strokeWidth=".8"/>
  </svg>;
}

type Menu = { kind: StrokeKind; index: number; anchor: HTMLElement };

/** The spotlight on the rail: a circle of light with rays. */
const spotIcon = lineArt(<><circle cx="16" cy="16" r="6.5"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M25.2 6.8l-2.8 2.8M9.6 22.4l-2.8 2.8"/></>);

/** A pop-up beside the rail, styled as the pen's: it closes on a press elsewhere or Escape. */
function RailPopup({ anchor, label, onClose, children, width }: { anchor: HTMLElement; label: string; onClose: () => void; children: ReactNode; width?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number }>();
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setAt(popupPlace(anchor, el));
    // A pop-up that grows (the Maths menu's options) moves to stay in the window.
    const watch = typeof ResizeObserver === "function" ? new ResizeObserver(() => setAt(popupPlace(anchor, el))) : undefined;
    watch?.observe(el);
    return () => watch?.disconnect();
  }, [anchor]);
  useEffect(() => {
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !anchor.parentElement?.contains(t)) onClose(); };
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); onClose(); anchor.focus(); } };
    window.addEventListener("pointerdown", away, true); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", key, true); };
  }, [anchor, onClose]);
  return <div ref={box} className="qb-pen-menu" role="dialog" aria-label={label} style={{ ...(at ? { left: at.left, top: at.top } : { visibility: "hidden" }), width, maxHeight: "calc(100vh - 16px)", overflowY: "auto" }}>{children}</div>;
}

/** Two to four choices side by side, one pressed. */
function Choice<T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  return <><p className="qb-pen-label">{label}</p>
    <div className="qb-segment" role="group" aria-label={label}>{options.map(([v, name]) => <button key={String(v)} type="button" className="qb-button qb-switch" aria-pressed={value === v} onClick={() => onPick(v)}>{name}</button>)}</div></>;
}

/** A tool button with a small arrow in its corner, while the tool is on, that opens its options. */
function SplitTool({ main, on, menuLabel, open, onMenu }: { main: ReactNode; on: boolean; menuLabel: string; open: boolean; onMenu: (anchor: HTMLElement) => void }) {
  return <span style={{ position: "relative", display: "grid" }}>{main}
    {on && <button type="button" className="qb-annotate-chevron" aria-label={menuLabel} title={menuLabel} aria-haspopup="dialog" aria-expanded={open} style={{ border: 0, padding: 0, cursor: "pointer" }} onClick={(e) => onMenu(e.currentTarget)}><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg></button>}
  </span>;
}

/** The middle of the view beside the rail (its frame, less the rail), in client pixels, inside the window. */
function viewMiddle(anchor: HTMLElement): { x: number; y: number } {
  const rail = anchor.closest<HTMLElement>(".qb-annotate-bar"), frame = rail?.parentElement;
  const f = frame?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight), r = rail?.getBoundingClientRect();
  let { left, right, top, bottom } = f;
  if (r && !rail!.classList.contains("is-floating")) {
    if (rail!.classList.contains("is-top")) top = r.bottom; else if (rail!.classList.contains("is-bottom")) bottom = r.top;
    else if (rail!.classList.contains("is-left")) left = r.right; else right = Math.min(right, r.left);
  }
  left = Math.max(left, 0); top = Math.max(top, 0); right = Math.min(right, window.innerWidth); bottom = Math.min(bottom, window.innerHeight);
  return { x: (left + right) / 2, y: (top + bottom) / 2 };
}

/** Where a rail pop-up opens: beside a rail down a side, below or above a bar along the top or bottom, on screen. */
function popupPlace(anchor: HTMLElement, el: HTMLElement): { left: number; top: number } {
  const a = anchor.getBoundingClientRect(), m = el.getBoundingClientRect(), rail = anchor.closest(".qb-annotate-bar")!.getBoundingClientRect();
  let left: number, top: number;
  if (rail.width > rail.height) { left = a.left; top = rail.top + rail.height / 2 < window.innerHeight / 2 ? rail.bottom + 8 : rail.top - m.height - 8; }
  else { left = rail.left + rail.width / 2 < window.innerWidth / 2 ? rail.right + 8 : rail.left - m.width - 8; top = a.top; }
  return { left: Math.max(8, Math.min(window.innerWidth - m.width - 8, left)), top: Math.max(8, Math.min(window.innerHeight - m.height - 8, top)) };
}

/**
 * The shape tool's pop-up: lines, basic shapes and maths shapes (axes, grids, ratio table, bracket grids) as
 * pictures. Choosing one drops it at printed size in the middle of the view, chosen with Select so it can be moved,
 * turned and resized at once. Styled with the pen pop-up's classes, so it adds nothing to the site's first load.
 */
/** The shapes' line is chosen before a shape goes down and kept with the pens: black, Medium (3 of 6) unless changed. */
function ShapeMenu({ anchor, line, onLine, onPick, onClose }: { anchor: HTMLElement; line: ShapeLine; onLine: (line: ShapeLine) => void; onPick: (id: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number }>();
  const choose = onLine;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setAt(popupPlace(anchor, el));
    // A pop-up that grows (the Maths menu's options) moves to stay in the window.
    const watch = typeof ResizeObserver === "function" ? new ResizeObserver(() => setAt(popupPlace(anchor, el))) : undefined;
    watch?.observe(el);
    return () => watch?.disconnect();
  }, [anchor]);
  useEffect(() => {
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !anchor.contains(t)) onClose(); };
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); onClose(); anchor.focus(); } };
    window.addEventListener("pointerdown", away, true); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", key, true); };
  }, [anchor, onClose]);
  const groups = SHAPE_GROUPS;
  return <div ref={box} className="qb-pen-menu" role="dialog" aria-label="Shapes" style={{ ...(at ? { left: at.left, top: at.top } : { visibility: "hidden" }), width: 264 }}>
    <p className="qb-pen-label">Line thickness</p>
    <div className="qb-pen-thickness" role="group" aria-label="Shape line thickness">
      <button type="button" aria-label="Thinner" disabled={line.size === 0} onClick={() => choose({ ...line, size: line.size - 1 })}>−</button>
      {SIZES.map((size, k) => <button key={size.label} type="button" className="qb-pen-dot" aria-pressed={k === line.size} title={size.label} aria-label={size.label} onClick={() => choose({ ...line, size: k })}><i style={{ width: 3 + k * 2.6, height: 3 + k * 2.6 }}/></button>)}
      <button type="button" aria-label="Thicker" disabled={line.size === SIZES.length - 1} onClick={() => choose({ ...line, size: line.size + 1 })}>+</button>
    </div>
    <p className="qb-pen-label">Line colour</p>
    <div className="qb-pen-swatches" role="group" aria-label="Shape line colour">{SHAPE_COLOURS.map(colour => <button key={colour} type="button" className="qb-pen-swatch" aria-pressed={line.colour === colour} title={colourName(colour)} aria-label={colourName(colour)} style={{ backgroundColor: colour }} onClick={() => choose({ ...line, colour })}/>)}</div>
    {groups.map(g => <div key={g} style={{ display: "contents" }}>
      <p className="qb-pen-label">{g}</p>
      <div role="group" aria-label={g} style={{ display: "grid", gridTemplateColumns: "repeat(6, 38px)", gap: 4 }}>
        {SHAPES.filter(shape => shape.group === g).map(shape => { const icon = shapeIcon(shape), name = shape.sides ? `${shape.label}, ${shape.sides} sides` : shape.label; return <button key={shape.id} type="button" title={name} aria-label={name} onClick={() => onPick(shape.id)} style={{ width: 38, height: 38, padding: 2, border: "1px solid #cad4df", borderRadius: 6, background: "#fff", color: "#1d3557", cursor: "pointer" }}>
          <svg viewBox="0 0 32 32" width="32" height="32" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon.faint && <path d={icon.faint} stroke="#a3adb8" strokeWidth=".7"/>}<path d={icon.d} stroke="currentColor" strokeWidth="1.5"/>
            {shape.sides && <text x="16" y="16" dy=".36em" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor" stroke="none" fontFamily="Inter, sans-serif">{shape.sides}</text>}</svg>
        </button>; })}
      </div>
    </div>)}
  </div>;
}

/** The Maths button: axes and a grid with a line through them. */
const mathsIcon = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 3v17h17"/><path d="M4 12h17M12 3v17" strokeWidth="1" opacity=".55"/><path d="M6 18 19 6"/></svg>;
/** Each maths object's picture for the Maths menu's row. */
const kindIcons: Record<ObjectKind, ReactNode> = {
  grid: <><path d="M2 5h30M2 21h30M7 1v24M27 1v24" strokeWidth=".8" opacity=".5"/><path d="M2 13h30M17 1v24" strokeWidth="1.8"/></>,
  line: <><path d="M2 13h29M28 10l3 3-3 3" strokeWidth="1.6"/><path d="M5 10v6M11 10v6M17 10v6M23 10v6" strokeWidth="1.2"/></>,
  paper: <><path d="M3 3h28v20H3zM10 3v20M17 3v20M24 3v20M3 10h28M3 16h28" strokeWidth=".9"/></>,
  table: <><path d="M3 4h28v18H3zM3 10h28M3 16h28M12 4v18M21 4v18" strokeWidth="1.1"/></>,
  bar: <><path d="M3 9h28v10H3zM10 9v10M17 9v10M24 9v10" strokeWidth="1.3"/></>,
  venn: <><path d="M2 2h30v22H2z" strokeWidth=".9"/><circle cx="13" cy="13" r="7" strokeWidth="1.3"/><circle cx="21" cy="13" r="7" strokeWidth="1.3"/></>,
};

/**
 * The Maths button's pop-up (Tim, 19-20 Dec 2026): maths objects, which the eraser leaves alone. Tapping a row drops
 * the teacher's default for it at once; its arrow opens the presets and More settings first, with Use as my default.
 */
function MathsMenu({ anchor, prefs, onMine, onDrop, onClose }: { anchor: HTMLElement; prefs: AnnotationPreferences; onMine: (thing: Thing) => void; onDrop: (thing: Thing) => void; onClose: () => void }) {
  const [open, setOpen] = useState<ObjectKind>(), [draft, setDraft] = useState<Thing>();
  const toggle = (kind: ObjectKind) => { setOpen(o => o === kind ? undefined : kind); setDraft(mineOf(prefs, kind)); };
  return <RailPopup anchor={anchor} label="Maths" onClose={onClose} width={open ? 290 : 260}>
    <p className="qb-pen-label">Maths · the eraser leaves these alone</p>
    {KIND_ORDER.map(kind => { const def = kindDef(kind), mine = mineOf(prefs, kind); return <div key={kind}>
      <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
        <button type="button" className="qb-pen-row" style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, textAlign: "left" }} onClick={() => onDrop(mine)}>
          <svg viewBox="0 0 34 26" width="34" height="26" fill="none" stroke="currentColor" aria-hidden="true" style={{ flex: "none" }}>{kindIcons[kind]}</svg>
          <span>{def.name}<br/><small style={{ color: "#5a6878" }}>{def.describe(mine.spec)}</small></span>
        </button>
        <button type="button" className="qb-annotate-tool" aria-expanded={open === kind} aria-label={`${def.name} options`} title={`${def.name} options`} onClick={() => toggle(kind)}>
          <svg viewBox="0 0 12 12" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>
        </button>
      </div>
      {open === kind && draft?.kind === kind && <ObjectOptions thing={draft} mine={mine} onChange={setDraft} onPreset={onDrop}>
        <div className="qb-segment" style={{ marginTop: 6 }}>
          <button type="button" className="qb-button qb-switch" onClick={() => onMine(draft)} disabled={sameThing(draft, mine)}>Use as my default</button>
          <button type="button" className="qb-button qb-switch" aria-pressed="true" onClick={() => onDrop(draft)}>Drop this</button>
        </div>
      </ObjectOptions>}
    </div>; })}
  </RailPopup>;
}

/**
 * The chosen pen's pop-up, as in OneNote: a preview of its line, its thickness, recent and palette colours, more
 * colours, and delete. It opens beside the pen, on the page side of the rail, and stays on screen.
 */
function PenMenu({ menu, preferences: p, onChange, onClose }: { menu: Menu; preferences: AnnotationPreferences; onChange: (next: AnnotationPreferences) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), picker = useRef<HTMLInputElement>(null);
  const [at, setAt] = useState<{ left: number; top: number }>();
  const highlighter = menu.kind === "highlighter";
  const list = highlighter ? p.highlighters : p.pens, tool = list[menu.index];
  const recent = highlighter ? p.recentHighlighters : p.recentPens;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setAt(popupPlace(menu.anchor, el));
  }, [menu]);
  useEffect(() => {
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !menu.anchor.contains(t)) onClose(); };
    // Escape closes the pop-up only; the pen stays up.
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); onClose(); menu.anchor.focus(); } };
    window.addEventListener("pointerdown", away, true); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", key, true); };
  }, [menu, onClose]);
  if (!tool) return null;
  const update = (patch: Partial<PenTool>, colour?: string) => {
    const next = list.map((t, i) => i === menu.index ? { ...t, ...patch } : t);
    onChange(highlighter ? { ...p, highlighters: next, ...(colour ? { recentHighlighters: withRecent(p.recentHighlighters, colour) } : {}) } : { ...p, pens: next, ...(colour ? { recentPens: withRecent(p.recentPens, colour) } : {}) });
  };
  const setColour = (colour: string) => update({ colour }, colour);
  const remove = () => {
    if (list.length < 2) return;
    const next = list.filter((_, i) => i !== menu.index);
    const was = highlighter ? p.highlighter : p.pen;
    const chosen = Math.max(0, Math.min(was > menu.index ? was - 1 : was, next.length - 1));
    onChange(highlighter ? { ...p, highlighters: next, highlighter: chosen } : { ...p, pens: next, pen: chosen });
    onClose();
  };
  const width = (highlighter ? SIZES[tool.size].highlighter : SIZES[tool.size].pen) * 3.78;
  const swatch = (colour: string) => <button key={colour} type="button" className={`qb-pen-swatch${isSparkle(colour) ? ` is-${colour}` : ""}`} aria-pressed={tool.colour === colour} title={colourName(colour)} aria-label={colourName(colour)} style={isSparkle(colour) ? undefined : { backgroundColor: colour }} onClick={() => setColour(colour)}/>;
  return <div ref={box} className="qb-pen-menu" role="dialog" aria-label={`${penName(menu.kind, tool)} settings`} style={at ? { left: at.left, top: at.top } : { visibility: "hidden" }}>
    <svg className="qb-pen-preview" viewBox="0 0 220 50" aria-hidden="true">{highlighter
      ? <path d="M14 26H206" stroke={tool.colour} strokeOpacity=".7" strokeWidth={Math.min(46, width)} fill="none"/>
      : <path d="M14 34C50 8 90 40 130 20S190 14 206 26" stroke={isSparkle(tool.colour) ? `url(#qb-rail-${tool.colour})` : tool.colour} strokeWidth={Math.max(1, width * (isSparkle(tool.colour) ? 2 : 1.3))} fill="none" strokeLinecap="round"/>}</svg>
    <p className="qb-pen-label">Thickness</p>
    <div className="qb-pen-thickness" role="group" aria-label="Thickness">
      <button type="button" aria-label="Thinner" disabled={tool.size === 0} onClick={() => update({ size: tool.size - 1 })}>−</button>
      {SIZES.map((size, k) => <button key={size.label} type="button" className="qb-pen-dot" aria-pressed={k === tool.size} title={size.label} aria-label={size.label} onClick={() => update({ size: k })}><i style={{ width: 3 + k * 2.6, height: 3 + k * 2.6 }}/></button>)}
      <button type="button" aria-label="Thicker" disabled={tool.size === SIZES.length - 1} onClick={() => update({ size: tool.size + 1 })}>+</button>
    </div>
    {recent.length > 0 && <><p className="qb-pen-label">Recent colours</p><div className="qb-pen-swatches" role="group" aria-label="Recent colours">{recent.map(swatch)}</div></>}
    <p className="qb-pen-label">Colours</p>
    <div className="qb-pen-swatches" role="group" aria-label="Colours">{(highlighter ? HIGHLIGHTER_PALETTE : PEN_PALETTE).map(swatch)}</div>
    <button type="button" className="qb-pen-row" onClick={() => picker.current?.click()}><Palette size={18} aria-hidden="true"/>More colours…</button>
    <input ref={picker} type="color" hidden value={isSparkle(tool.colour) ? "#7b3fc4" : tool.colour} onChange={(e) => setColour(e.target.value.toLowerCase())}/>
    <button type="button" className="qb-pen-row" disabled={list.length < 2} onClick={remove}><Trash2 size={18} aria-hidden="true"/>Delete {highlighter ? "highlighter" : "pen"}</button>
  </div>;
}

/**
 * The screen-only annotation tools, on a rail down the right edge of the viewer, above the Annotate button and under
 * Display: the top of a whiteboard is often out of reach, portrait question pages leave room at the side, and a teacher
 * at the board finds everything on one side. The tools are toggle buttons with one pressed at a time.
 * Nothing here reaches exports, links or saved files.
 */
export function AnnotationBar({ preferences: p, onChange, canUndo, canRedo, hasInk, anyInk, onUndo, onRedo, onClear, onClearAll, onClose, mathsTools, movable, spotlight }: Props) {
  const [menu, setMenu] = useState<Menu>();
  const [options, setOptions] = useState<{ tool: "spot" | "loupe"; anchor: HTMLElement }>();
  // Pens and highlighters drag to a new place in their row; a drag never also picks the pen up. A finger must hold
  // still for a moment first, so a swipe still scrolls a crowded rail.
  const latest = useRef(p); latest.current = p;
  const dragged = useRef(false), stopDrag = useRef<() => void>(undefined);
  useEffect(() => () => stopDrag.current?.(), []);
  const dragPen = (e: ReactPointerEvent<HTMLButtonElement>, kind: StrokeKind, index: number) => {
    if (e.button > 0) return;
    stopDrag.current?.();
    const group = e.currentTarget.parentElement, start = { x: e.clientX, y: e.clientY }, id = e.pointerId, touch = e.pointerType === "touch";
    let at = index, armed = !touch;
    dragged.current = false;
    const hold = touch ? window.setTimeout(() => { armed = true; group?.setAttribute("data-reordering", "true"); }, PEN_HOLD_MS) : 0;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id || !group) return;
      const far = Math.hypot(ev.clientX - start.x, ev.clientY - start.y) >= 8;
      if (!armed) { if (far) stop(); return; }
      if (!dragged.current && !far) return;
      if (!dragged.current) { dragged.current = true; setMenu(undefined); group.dataset.reordering = "true"; }
      let best = at, distance = Infinity;
      group.querySelectorAll<HTMLElement>(".qb-annotate-pen").forEach((button, i) => {
        const r = button.getBoundingClientRect(), d = Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2));
        if (d < distance) { distance = d; best = i; }
      });
      // The pens as just moved, not as last drawn, so a quick drag past several pens moves the right one.
      if (best !== at) { const next = movePen(latest.current, kind, at, best); latest.current = next; onChange(next); at = best; }
    };
    // A held finger stops the rail scrolling while it drags.
    const still = (ev: TouchEvent) => { if (armed && ev.cancelable) ev.preventDefault(); };
    const stop = () => {
      clearTimeout(hold);
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end);
      window.removeEventListener("touchmove", still);
      if (group) delete group.dataset.reordering;
      stopDrag.current = undefined;
    };
    // The click that follows a drag (if any) comes straight after the pointer lifts; after that, clicks pick pens again.
    const end = (ev: PointerEvent) => { if (ev.pointerId !== id) return; stop(); window.setTimeout(() => { dragged.current = false; }, 0); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
    if (touch) window.addEventListener("touchmove", still, { passive: false });
    stopDrag.current = stop;
  };
  // Alt + arrows move the focused pen one place along its row, for a keyboard.
  const nudgePen = (e: KeyboardEvent<HTMLButtonElement>, kind: StrokeKind, index: number) => {
    const step = e.altKey && !e.ctrlKey && !e.metaKey ? { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key] : undefined;
    if (step === undefined) return;
    e.preventDefault(); e.stopPropagation();
    const length = kind === "highlighter" ? p.highlighters.length : p.pens.length, to = index + step;
    if (to < 0 || to >= length) return;
    setMenu(undefined);
    onChange(movePen(p, kind, index, to));
    const group = e.currentTarget.parentElement;
    requestAnimationFrame(() => group?.querySelectorAll<HTMLElement>(".qb-annotate-pen")[to]?.focus());
  };
  const [shapes, setShapes] = useState<HTMLElement>();
  const [maths, setMaths] = useState<HTMLElement>();
  const chosenIndex = (kind: StrokeKind) => kind === "highlighter" ? p.highlighter : p.pen;
  // Picking up another tool or pen (by key or button) closes the pop-up, so it never edits a pen that isn't chosen.
  const menuChosen = menu?.kind === "highlighter" ? p.highlighter : p.pen;
  // A drag's outline goes with the rail if the rail closes mid-drag (P, Escape, leaving Present).
  useEffect(() => () => document.querySelectorAll(".qb-rail-ghost").forEach((g) => g.remove()), []);
  useEffect(() => { if (menu && (menu.kind !== p.tool || menu.index !== menuChosen)) setMenu(undefined); }, [menu, p.tool, menuChosen]);
  const set = (patch: Partial<AnnotationPreferences>) => onChange({ ...(patch.tool ? withTool(p, patch.tool) : p), ...patch });
  const drawing = p.tool === "pen" || p.tool === "highlighter";
  const place = movable?.place;
  const floating = typeof place === "object" ? place : undefined;
  // Each pen and highlighter is its own coloured icon, so no words are needed. Tap one to pick it up; tap the
  // chosen one again for its thickness and colour; drag one to put it somewhere else in its row. + adds a copy of the
  // chosen one.
  const pens = (kind: StrokeKind) => {
    const highlighter = kind === "highlighter", list = highlighter ? p.highlighters : p.pens, chosen = highlighter ? p.highlighter : p.pen;
    const choose = (index: number, anchor: HTMLElement) => {
      if (p.tool === kind && chosen === index) { setMenu(m => m && m.kind === kind && m.index === index ? undefined : { kind, index, anchor }); return; }
      setMenu(undefined);
      onChange(highlighter ? { ...withTool(p, "highlighter"), highlighter: index } : { ...withTool(p, "pen"), pen: index });
    };
    const add = (anchor: HTMLElement) => {
      const next = [...list, { ...list[chosen] }];
      onChange(highlighter ? { ...withTool(p, "highlighter"), highlighters: next, highlighter: next.length - 1 } : { ...withTool(p, "pen"), pens: next, pen: next.length - 1 });
      // The new pen's pop-up opens at once, so its colour can be changed straight away.
      requestAnimationFrame(() => { const button = anchor.parentElement?.children[next.length - 1]; if (button instanceof HTMLElement) setMenu({ kind, index: next.length - 1, anchor: button }); });
    };
    return <div className="qb-annotate-group qb-annotate-pens" role="group" aria-label={highlighter ? "Highlighters" : "Pens"}>
      {list.map((tool, i) => {
        const on = p.tool === kind && chosen === i, name = penName(kind, tool);
        return <button key={i} type="button" className="qb-annotate-pen" aria-pressed={on} aria-haspopup="dialog" aria-expanded={on ? menu?.kind === kind && menu.index === i : undefined} title={on ? `${name} · tap again for thickness and colour · drag to move` : `${name}${i < 9 ? ` · ${i + 1}` : ""} · drag to move`} aria-label={name} aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight"
          onPointerDown={(e) => dragPen(e, kind, i)} onKeyDown={(e) => nudgePen(e, kind, i)}
          onClick={(e) => { if (dragged.current) { dragged.current = false; return; } const anchor = e.currentTarget; choose(i, anchor); if (e.detail > 0 && !on) anchor.blur(); }}>
          <PenIcon kind={kind} colour={tool.colour}/>
          {on && <span className="qb-annotate-chevron" aria-hidden="true"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg></span>}
        </button>;
      })}
      <button type="button" className="qb-annotate-add" title={highlighter ? "Add a highlighter" : "Add a pen"} aria-label={highlighter ? "Add a highlighter" : "Add a pen"} disabled={list.length >= 24} onClick={(e) => add(e.currentTarget)}><Plus size={18}/></button>
    </div>;
  };
  const toolButton = (tool: typeof tools[number]) => <button key={tool.value} type="button" aria-pressed={p.tool === tool.value} className="qb-annotate-tool" title={`${tool.label} · ${tool.key}`} aria-label={tool.label} onClick={press(() => { setMenu(undefined); set({ tool: tool.value }); })}><tool.icon size={18}/></button>;
  const spot = spotlight?.spot;
  // Lit while it is the tool in use; outlined while it stays on under a pen (Tim, 9 Dec 2026).
  const spotButton = spotlight && <SplitTool key="spotlight" on={!!spot} open={options?.tool === "spot"} menuLabel="Spotlight options" onMenu={(anchor) => setOptions(o => o?.tool === "spot" ? undefined : { tool: "spot", anchor })}
    main={<button type="button" className="qb-annotate-tool" aria-pressed={!!spot && p.tool === "spotlight"} title={spot ? (p.tool === "spotlight" ? "Spotlight: press to turn off" : "Spotlight: press to move it") : "Spotlight"} aria-label="Spotlight" aria-description={spot && p.tool !== "spotlight" ? "On under the pen" : undefined}
      style={spot && p.tool !== "spotlight" ? { borderColor: "#1d6fd6" } : undefined}
      onClick={(e) => { setMenu(undefined); setOptions(undefined); spotlight.onToggle(e.detail === 0 ? "keyboard" : (e.nativeEvent as PointerEvent).pointerType || "mouse"); if (e.detail > 0) e.currentTarget.blur(); }}>{spotIcon}</button>}/>;
  const mathsButton = (tool: typeof MATHS_TOOLS[number]) => tool === LOUPE_TOOL
    // Lit while it sits on the pointer; outlined once put down, like the spotlight under a pen (Tim, 19 Dec 2026).
    ? <SplitTool key={tool.value} on={mathsTools!.on("loupe")} open={options?.tool === "loupe"} menuLabel="Magnifier options" onMenu={(anchor) => setOptions(o => o?.tool === "loupe" ? undefined : { tool: "loupe", anchor })}
      main={<button type="button" aria-pressed={mathsTools!.on(tool.value) && !mathsTools!.loupeDown} className="qb-annotate-tool qb-annotate-maths" title={!mathsTools!.on("loupe") ? tool.label : mathsTools!.loupeDown ? "Magnifier: press to put it away" : "Magnifier: press to put it down"} aria-label={tool.label}
        aria-description={mathsTools!.on("loupe") ? (mathsTools!.loupeDown ? "Put down: drag its handle to move it, tap the handle to pick it up" : "On the pointer") : undefined}
        style={mathsTools!.loupeDown ? { borderColor: "#1d6fd6" } : undefined} onClick={press(() => { setOptions(undefined); mathsTools!.onToggle(tool.value); })}>{tool.icon}</button>}/>
    : <button key={tool.value} type="button" aria-pressed={mathsTools!.on(tool.value)} className="qb-annotate-tool qb-annotate-maths" title={tool.label} aria-label={tool.label} onClick={press(() => mathsTools!.onToggle(tool.value))}>{tool.icon}</button>;
  const across = place === "top" || place === "bottom";
  return <div className={`qb-annotate-bar${place === "left" ? " is-left" : ""}${across ? ` is-horizontal is-${place}` : ""}${floating ? " is-floating" : ""}`} role="toolbar" aria-orientation={across ? "horizontal" : "vertical"} aria-label="Annotation tools (screen only)" data-drawing={drawing} onKeyDown={moveAlongRail} style={floating ? { left: `clamp(0px, ${floating.x}px, calc(100% - 64px))`, top: `clamp(0px, ${floating.y}px, calc(100% - 160px))` } : undefined}>
    <svg width="0" height="0" className="qb-annotate-defs" aria-hidden="true"><defs><linearGradient id="qb-pen-shade" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55"/><stop offset=".45" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#000" stopOpacity=".28"/></linearGradient>
      <linearGradient id="qb-rail-rainbow" x1="0" y1="0" x2="0" y2="1">{["#ff2d2d", "#ff9a1a", "#ffd91a", "#2fc850", "#1aa0ff", "#a03be0"].map((c, i) => <stop key={c} offset={i / 5} stopColor={c}/>)}</linearGradient>
      <linearGradient id="qb-rail-galaxy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2b1470"/><stop offset=".45" stopColor="#8e2ad0"/><stop offset=".7" stopColor="#2fc0d8"/><stop offset="1" stopColor="#1a3fa8"/></linearGradient></defs></svg>
    {movable && <button type="button" className="qb-annotate-grip" title="Drag to move the pen tools · double-click to put them back" aria-label="Move the pen tools" onPointerDown={(e) => startDrag(e, movable.onPlace)} onDoubleClick={() => movable.onPlace("right")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); movable.onPlace(typeof place === "string" ? NEXT_EDGE[place] : "right"); } }}><GripHorizontal size={18}/></button>}
    {pens("pen")}
    {pens("highlighter")}
    <div className="qb-annotate-group" role="group" aria-label={mathsTools ? "Tools and maths tools" : "Tools"}>
      {/* In pairs down a two-wide rail (Tim, 9 Dec 2026): eraser and magnifier, the pointers, Select and Move, lines
          and shapes, then the maths tools. */}
      {toolButton(tools[0])}{mathsTools && mathsButton(LOUPE_TOOL)}
      {/* Where there is no spotlight (Live tools), a gap keeps the pairs. */}
      {toolButton(tools[1])}{spotButton ?? <span aria-hidden="true"/>}
      {tools.slice(2).map(toolButton)}
      <button type="button" className="qb-annotate-tool" aria-pressed={p.straight} title="Straight lines (or hold Shift, or draw and hold still)" aria-label="Straight lines" onClick={press(() => set({ straight: !p.straight }))}><Slash size={18}/></button>
      <button type="button" className="qb-annotate-tool" aria-pressed={!!shapes} aria-haspopup="dialog" title="Shapes: lines, shapes, ratio table, bracket grids" aria-label="Shapes" onClick={(e) => { setMenu(undefined); setMaths(undefined); const el = e.currentTarget; setShapes(open => open ? undefined : el); if (e.detail > 0) el.blur(); }}><Shapes size={18}/></button>
      <button type="button" className="qb-annotate-tool" aria-pressed={!!maths} aria-haspopup="dialog" title="Maths: grids, number lines, paper, tables, bar models and Venn diagrams (the eraser leaves them alone)" aria-label="Maths" onClick={(e) => { setMenu(undefined); setShapes(undefined); const el = e.currentTarget; void loadMathsCore(); setMaths(m => m ? undefined : el); }}>{mathsIcon}</button>
      {mathsTools && MATHS_TOOLS.filter(tool => tool !== LOUPE_TOOL).map(mathsButton)}
      {mathsTools?.onPutAway && (["ruler", "protractor", "compasses"] as const).some(t => mathsTools.on(t)) && <button type="button" className="qb-annotate-text qb-annotate-putaway" title="Put the ruler, protractor and compasses away" onClick={press(mathsTools.onPutAway)}>Put tools away</button>}
    </div>
    <div className="qb-annotate-group" role="group" aria-label="Undo and clear">
      {/* The tracing paper's ink is undone and redone here too, when its change is the latest. */}
      <button type="button" className="qb-annotate-tool" disabled={!canUndo} title="Undo · Ctrl+Z" aria-label="Undo annotation" onClick={press(onUndo)}><Undo2 size={18}/></button>
      <button type="button" className="qb-annotate-tool" disabled={!canRedo} title="Redo · Ctrl+Shift+Z" aria-label="Redo annotation" onClick={press(onRedo)}><Redo2 size={18}/></button>
      <button type="button" className="qb-annotate-tool" disabled={!hasInk} title="Clear this view: the writing, then any grids left" aria-label="Clear this view" onClick={press(onClear)}><Trash2 size={18}/></button>
      <button type="button" className="qb-annotate-tool" title="Close annotation tools · Esc" aria-label="Close annotation tools" onClick={onClose}><X size={18}/></button>
      <button type="button" className="qb-annotate-text" disabled={!anyInk} title="Clear annotations on every question" onClick={press(onClearAll)}>Clear all</button>
    </div>
    {shapes && <ShapeMenu anchor={shapes} line={p.shapeLine} onLine={(shapeLine) => onChange({ ...p, shapeLine })} onClose={() => setShapes(undefined)} onPick={(id) => {
      const line = p.shapeLine, detail: ShapeDrop = { id, ...viewMiddle(shapes), ...line };
      setShapes(undefined);
      // On the tracing paper the pen stays chosen, to carry on drawing there; on a page Select is chosen to place it.
      if ([...shapeTakers].some(take => take(detail))) return;
      set({ tool: "select" }); window.dispatchEvent(new CustomEvent<ShapeDrop>(SHAPE_EVENT, { detail }));
    }}/>}
    {maths && <MathsMenu anchor={maths} prefs={p} onMine={(thing) => onChange(thing.kind === "grid" ? { ...p, grid: thing.spec } : { ...p, maths: { ...p.maths, [thing.kind]: thing.spec } })} onClose={() => setMaths(undefined)} onDrop={(thing) => {
      const detail = { ...thing, ...viewMiddle(maths) } as MathsDrop;
      setMaths(undefined);
      // The pen stays as it was, to carry on writing on the object (Tim, 19 Dec 2026).
      void loadMathsCore().then(() => window.dispatchEvent(new CustomEvent<MathsDrop>(MATHS_EVENT, { detail })));
    }}/>}
    {options?.tool === "spot" && spotlight && spot && <RailPopup anchor={options.anchor} label="Spotlight options" onClose={() => setOptions(undefined)}>
      <Choice label="Shape" value={spot.shape} options={[["circle", "Circle"], ["strip", "Strip"]]} onPick={(shape) => spotlight.onChange({ ...spot, shape })}/>
      <p className="qb-pen-label">Size</p>
      <input type="range" aria-label="Spotlight size" min={SPOT_SIZES.min} max={SPOT_SIZES.max} step={0.01} value={spot.size} onChange={(e) => spotlight.onChange({ ...spot, size: Number(e.target.value) })}/>
      <Choice label="Around it" value={spot.black ? "black" : "dim"} options={[["dim", "Dim"], ["black", "Black"]]} onPick={(v) => spotlight.onChange({ ...spot, black: v === "black" })}/>
      <button type="button" className="qb-pen-row" disabled={p.spot.shape === spot.shape && p.spot.size === spot.size && p.spot.black === spot.black} onClick={() => onChange({ ...p, spot: { shape: spot.shape, size: spot.size, black: spot.black } })}>Use as my default</button>
    </RailPopup>}
    {options?.tool === "loupe" && mathsTools?.on("loupe") && <RailPopup anchor={options.anchor} label="Magnifier options" onClose={() => setOptions(undefined)}>
      <p className="qb-pen-label">Size</p>
      <input type="range" aria-label="Magnifier size" min={LOUPE_SIZES.min} max={LOUPE_SIZES.max} step={10} value={p.loupe.size} onChange={(e) => onChange({ ...p, loupe: { ...p.loupe, size: Number(e.target.value) } })}/>
      <Choice label="Zoom" value={p.loupe.zoom} options={LOUPE_ZOOMS.map(zoom => [zoom, `${zoom}×`] as const)} onPick={(zoom) => onChange({ ...p, loupe: { ...p.loupe, zoom } })}/>
    </RailPopup>}
    {menu && menu.kind === p.tool && menu.index === chosenIndex(menu.kind) && <PenMenu menu={menu} preferences={p} onChange={onChange} onClose={() => setMenu(undefined)}/>}
  </div>;
}
