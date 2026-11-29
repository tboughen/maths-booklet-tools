import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Plus } from "lucide-react";
import { OVERLAY_PALETTE, overlayName, setOverlayList, useOverlayList, type Overlay } from "./overlays";

/**
 * The coloured overlay as squares, no names (Tim, 29 Nov 2026), in the Question Bank and Present alike: Off, then each
 * of the teacher's colours. Tap a colour to use it; tap the chosen one again to alter or remove it, as with the pens;
 * + adds a colour. Arrow keys move the choice. Styled inline and with the pen pop-up's classes, so the site's first
 * load gains no CSS.
 */
const square = (colour: string, chosen: boolean, size: number): CSSProperties => ({ width: size, height: size, padding: 0, border: `1px solid ${chosen ? "#0f62fe" : "#aebdcc"}`, borderRadius: 5, boxShadow: chosen ? "0 0 0 2px #0f62fe" : undefined, backgroundColor: colour, cursor: "pointer", flexShrink: 0 });
const OFF_LINE = "linear-gradient(to top right, transparent calc(50% - 1px), #94a3b8 calc(50% - 1px), #94a3b8 calc(50% + 1px), transparent calc(50% + 1px))";

export function OverlaySquares({ value, onChange, size = 28 }: { value: Overlay; onChange: (value: Overlay) => void; size?: number }) {
  const colours = useOverlayList();
  const [editing, setEditing] = useState<{ index: number; anchor: HTMLElement }>();
  const options: Overlay[] = ["off", ...colours];
  // A colour taken out of the list elsewhere (another page, or storage) is no longer offered, so the overlay goes off.
  useEffect(() => { if (value !== "off" && !colours.includes(value)) onChange("off"); }, [value, colours, onChange]);
  const pick = (o: Overlay, anchor: HTMLElement) => {
    if (o !== "off" && o === value) { setEditing(e => e ? undefined : { index: colours.indexOf(o), anchor }); return; }
    setEditing(undefined); onChange(o);
  };
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step || (event.target as HTMLElement).getAttribute("role") !== "radio") return;
    // Arrow keys choose a colour and nothing else: Present's page keys must not see them.
    event.preventDefault(); event.stopPropagation();
    const at = Math.max(0, options.indexOf(value)), next = options[(at + step + options.length) % options.length];
    onChange(next);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-overlay="${next}"]`)?.focus();
  };
  const add = (anchor: HTMLElement) => {
    if (colours.length >= 12) return;
    const colour = OVERLAY_PALETTE.find(c => !colours.includes(c)) ?? "#FFFFFF";
    setOverlayList([...colours, colour]); onChange(colour); setEditing({ index: colours.length, anchor });
  };
  return <div className="qb-overlay-squares" role="radiogroup" aria-label="Coloured overlay" onKeyDown={keys} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
    {options.map((o, i) => <button key={i} type="button" role="radio" data-overlay={o} aria-checked={value === o} tabIndex={value === o || (o === "off" && !options.includes(value)) ? 0 : -1}
      aria-label={o === "off" ? "No overlay" : `${overlayName(o)} overlay${value === o ? ", tap again to change or remove" : ""}`} title={o === "off" ? "No overlay" : overlayName(o)}
      style={{ ...square(o === "off" ? "#FFFFFF" : o, value === o, size), ...(o === "off" ? { backgroundImage: OFF_LINE } : {}) }} onClick={(e) => pick(o, e.currentTarget)}/>)}
    {colours.length < 12 && <button type="button" aria-label="Add an overlay colour" title="Add an overlay colour" onClick={(e) => add(e.currentTarget)} style={{ ...square("#FFFFFF", false, size), display: "grid", placeItems: "center", borderStyle: "dashed", color: "#536579" }}><Plus size={14} aria-hidden="true"/></button>}
    {editing && colours[editing.index] && <OverlayMenu colour={colours[editing.index]} anchor={editing.anchor} canRemove={colours.length > 1}
      onColour={(c) => { const next = colours.map((x, i) => i === editing.index ? c : x); if (new Set(next).size !== next.length) return; setOverlayList(next); onChange(c); }}
      onRemove={() => { setOverlayList(colours.filter((_, i) => i !== editing.index)); onChange("off"); setEditing(undefined); }}
      onClose={() => setEditing(undefined)}/>}
  </div>;
}

function OverlayMenu({ colour, anchor, canRemove, onColour, onRemove, onClose }: { colour: string; anchor: HTMLElement; canRemove: boolean; onColour: (c: string) => void; onRemove: () => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number }>();
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const a = anchor.getBoundingClientRect(), m = el.getBoundingClientRect();
    const top = a.top - m.height - 8 >= 8 ? a.top - m.height - 8 : a.bottom + 8;
    setAt({ left: Math.max(8, Math.min(window.innerWidth - m.width - 8, a.left + a.width / 2 - m.width / 2)), top });
  }, [anchor]);
  useEffect(() => {
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !anchor.contains(t)) onClose(); };
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); onClose(); anchor.focus(); } };
    window.addEventListener("pointerdown", away, true); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", key, true); };
  }, [anchor, onClose]);
  return <div ref={box} className="qb-pen-menu" role="dialog" aria-label={`${overlayName(colour)} overlay settings`} style={at ? { left: at.left, top: at.top } : { visibility: "hidden" }} onKeyDown={(e) => e.stopPropagation()}>
    <div aria-hidden="true" style={{ height: 34, border: "1px solid #cad4df", borderRadius: 6, backgroundColor: colour }}/>
    <p className="qb-pen-label">Colours</p>
    <div className="qb-pen-swatches" role="group" aria-label="Colours">{OVERLAY_PALETTE.map(c => <button key={c} type="button" className="qb-pen-swatch" aria-pressed={c === colour} title={overlayName(c)} aria-label={overlayName(c)} style={{ backgroundColor: c }} onClick={() => onColour(c)}/>)}</div>
    <label className="qb-pen-label" style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>More colours <input type="color" value={colour.toLowerCase()} onChange={(e) => onColour(e.target.value.toUpperCase())} style={{ width: 40, height: 26, padding: 0, border: 0, background: "none" }}/></label>
    <button type="button" className="qb-button" disabled={!canRemove} onClick={onRemove}>Remove this colour</button>
  </div>;
}
