import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";
import { cardFacts, detailText, fieldsFor, modelReady, newestStandard, type Fact } from "./details";
import { versionTag, type Library, type LessonRow, type Resource } from "./model";
import { day } from "./notices";

/** A small whiteboard with a line on it: the Model board. */
function BoardIcon() {
  return (
    <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true">
      <rect x="1" y="1" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M4 7.5l2.5-3 2 2 3-3.5" fill="none" stroke="var(--md-blue)" strokeWidth="1.5" />
    </svg>
  );
}

/** Shown on a lesson row only when its Model board is ready: the one detail that changes how a lesson is taught. */
export function ModelPill({ r }: { r: Resource }) {
  if (!modelReady(r)) return null;
  return <span className="library-model-pill" title="Model board ready: open the booklet in Present"><BoardIcon />Model</span>;
}

const factClass = (f: Fact) => (f.missing ? "is-missing" : f.unknown ? "is-unknown" : undefined);

export function FactRows({ facts }: { facts: Fact[] }) {
  return <dl>{facts.map((f) => <div key={f.label} className={factClass(f)}><dt>{f.label}</dt><dd>{f.text}</dd></div>)}</dl>;
}

/** Where the card sits: fixed to the screen beside its button, kept inside the window (the unit panel is narrow). */
type Place = { left: number; top?: number; bottom?: number };
const CARD_WIDTH = 300;
function placeBy(button: HTMLElement): Place {
  const b = button.getBoundingClientRect(), w = window.innerWidth, h = window.innerHeight;
  const left = Math.max(8, Math.min(b.right - CARD_WIDTH, w - CARD_WIDTH - 8));
  // In the lower part of the screen the card opens upwards, so it is never below the fold.
  return b.bottom > h * 0.6 ? { left, bottom: h - b.top + 6 } : { left, top: b.bottom + 6 };
}

/**
 * The info button at the end of a lesson's state line (Tim, 9 Dec 2026, design B): the details card opens on hover,
 * or on a tap or Enter, which keeps it open until tapped again, Escape, a tap elsewhere or focus moving away.
 * Editors see a Build part. The card is drawn over the page, so the narrow unit panel never clips it.
 */
export function DetailsButton({ list, r, label, editor }: { list: Library; r: Resource; label: string; editor: boolean }) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [place, setPlace] = useState<Place>({ left: 0 });
  const button = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const leave = useRef<number | undefined>(undefined);
  const id = useId();
  const open = pinned || hover;
  const close = () => { setPinned(false); setHover(false); };
  const inside = (node: EventTarget | null) => !!node && (!!button.current?.contains(node as Node) || !!card.current?.contains(node as Node));
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); close(); } };
    const away = (e: PointerEvent) => { if (!inside(e.target)) close(); };
    const move = () => { if (button.current) setPlace(placeBy(button.current)); };
    // Escape here first, so it shuts only the card and not the Noticeboard as well.
    window.addEventListener("keydown", key, true);
    document.addEventListener("pointerdown", away);
    window.addEventListener("scroll", move, true);
    window.addEventListener("resize", move);
    return () => { window.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", away); window.removeEventListener("scroll", move, true); window.removeEventListener("resize", move); };
  }, [open]);
  useEffect(() => () => window.clearTimeout(leave.current), []);
  if (!r.details) return null;
  const { facts, build } = cardFacts(list, r, editor);
  const enter = (e: React.PointerEvent) => { if (e.pointerType !== "mouse") return; window.clearTimeout(leave.current); if (!open && button.current) setPlace(placeBy(button.current)); setHover(true); };
  const exit = (e: React.PointerEvent) => { if (e.pointerType === "mouse") leave.current = window.setTimeout(() => setHover(false), 150); };
  return (
    <span className="library-details">
      <button ref={button} type="button" className="library-details-button" aria-label={`Lesson details for ${label}`} aria-expanded={open} aria-controls={open ? id : undefined}
        onPointerEnter={enter} onPointerLeave={exit}
        onBlur={(e) => { if (!inside(e.relatedTarget)) close(); }}
        onClick={() => { if (!open && button.current) setPlace(placeBy(button.current)); if (pinned) close(); else setPinned(true); }}>
        <Info size={15} aria-hidden="true" />
      </button>
      {open && createPortal(
        <div ref={card} id={id} role="group" aria-label={`${label} lesson details`} className="library-details-card" style={{ left: place.left, top: place.top, bottom: place.bottom }}
          onPointerEnter={enter} onPointerLeave={exit}>
          <b>{label} lesson details</b>
          <FactRows facts={facts} />
          {build.length > 0 && <><span className="library-details-head">Build (editors only)</span><FactRows facts={build} /></>}
        </div>,
        document.body,
      )}
    </span>
  );
}

/**
 * The editors' Details grid (Tim, 9 Dec 2026, design C): every made lesson of the unit and every detail, so lessons
 * without a Model board or built to an older standard show at a glance. Amber marks what is missing or older.
 */
export function DetailsGrid({ list, rows }: { list: Library; rows: LessonRow[] }) {
  const fields = [...fieldsFor(list, "everyone"), ...fieldsFor(list, "editors")];
  const newest = newestStandard(list);
  const made = rows.filter((row) => row.resource);
  if (!made.length) return <p className="library-hint">No lessons of this unit are made yet.</p>;
  return (
    <div className="library-details-grid">
      <table>
        <thead><tr><th scope="col">Lesson</th><th scope="col">Copy</th><th scope="col">This version</th>{fields.map((f) => <th key={f.key} scope="col" title={f.key === "made" ? "First version" : f.label}>{f.key === "made" ? "First version" : f.short ?? f.label}</th>)}</tr></thead>
        <tbody>
          {made.map((row) => {
            const r = row.resource!;
            return (
              <tr key={r.id}>
                <th scope="row">{row.code || r.title}</th>
                <td>{versionTag(r) || "–"}</td>
                <td>{day(r.updated)}</td>
                {fields.map((f) => {
                  const fact: Fact = r.details ? detailText(f, r.details[f.key], newest) : { label: f.label, text: "Not recorded", missing: false, unknown: true };
                  return <td key={f.key} className={factClass(fact)}>{fact.unknown ? "–" : fact.text}</td>;
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="library-hint">Amber: missing, or built to an older booklet standard than the newest ({newest ?? "none recorded"}). A dash: not recorded for that copy (lessons built before 1 December have no standard). Details come from each lesson's source when the library is published.</p>
    </div>
  );
}
