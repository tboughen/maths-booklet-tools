import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Eye, LogOut, Minus, MoreHorizontal, Pause, Pencil, Play, Plus, Printer, RotateCcw, X } from "lucide-react";
import type { BookletSection } from "./presentModel";

/**
 * The navy ribbon down the right of Display (Tim, 3 and 4 Dec 2026): for a silent starter run and for every booklet.
 * Pupils see a large clock and where the class is (the starter numbers, or the lesson and its sides). The ribbon keeps
 * one width whatever the clock does (Tim, 4 Dec: nothing may widen it). Its right-hand column never moves, open or
 * folded: Fold and Exit at the top; Annotate, Lesson or Starter, ⋯ and Show answers at the foot. The clock is set in
 * place (option C): a small Timer or Stopwatch word above it switches the two, tapping the clock starts or pauses it,
 * and a faint row under it (− start reset +) brightens under the mouse. ⋯ opens a tray beside the ribbon (overlays,
 * zoom and fit, Print) that a click anywhere else closes. Folded, the ribbon is that column alone, with the clock and
 * the place added; the choice is kept on this device. Space starts or pauses the clock (on release, never while dragging).
 */
const MINUTE = 60;
const FOLD_KEY = "present-starter-strip";
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** A click on the ribbon leaves focus where it was, so Space next starts the clock rather than pressing that button again. */
const keepFocus = (e: MouseEvent) => { if ((e.target as HTMLElement).closest("button")) e.preventDefault(); };
const readFolded = () => { try { return localStorage.getItem(FOLD_KEY) === "folded"; } catch { return false; } };

type Props = {
  kind: "starter" | "booklet";
  /** Pages in the file. */
  pages: number;
  /** A starter run: the starter number on each page (page 1 is starter 4 in a run that starts at 4). */
  numbers?: number[];
  /** A unit booklet: its parts (Start, each lesson, End), shown as a list with the current lesson's sides open. */
  sections?: BookletSection[];
  page: number;
  goTo: (page: number) => void;
  answers: boolean;
  canAnswer: boolean;
  setAnswers: (on: boolean) => void;
  annotating: boolean;
  toggleAnnotate: () => void;
  /** The class's lesson from its starter, or its starter from the lesson. */
  next?: { label: string; title: string; go: () => void };
  print?: () => void;
  /** Why the last print file could not be made. */
  printError?: string;
  /** The coloured overlay squares, at the top of the tray. */
  overlays?: ReactNode;
  /** A booklet's zoom and fit controls, in the tray. */
  zoom?: ReactNode;
  exit: () => void;
};

export function DisplayRibbon({ kind, pages, numbers = [], sections, page, goTo, answers, canAnswer, setAnswers, annotating, toggleAnnotate, next, print, printError, overlays, zoom, exit }: Props) {
  const [folded, setFolded] = useState(readFolded);
  const [tray, setTray] = useState(false);
  // Display always opens on the timer (Tim, 3 Dec 2026); the stopwatch counts up from 0:00.
  const [watch, setWatch] = useState(false);
  const [length, setLength] = useState(5 * MINUTE);
  const [left, setLeft] = useState(5 * MINUTE);
  const [up, setUp] = useState(0);
  const [running, setRunning] = useState(false);
  const trayBox = useRef<HTMLDivElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const self = useRef<HTMLElement>(null);
  // A print error stays until it is closed or the next print.
  const [closedError, setClosedError] = useState("");
  useEffect(() => { try { localStorage.setItem(FOLD_KEY, folded ? "folded" : "open"); } catch { /* Only a convenience. */ } }, [folded]);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => (watch ? setUp((s) => s + 1) : setLeft((s) => (s > 0 ? s - 1 : 0))), 1000);
    return () => window.clearInterval(id);
  }, [running, watch]);
  useEffect(() => { if (!watch && left === 0) setRunning(false); }, [left, watch]);
  // A new starter always opens with its answers hidden, so pupils never see the next one's answers.
  // Also when the ribbon turns from a lesson to its starter, since the ribbon stays mounted across the switch.
  useEffect(() => { if (kind === "starter") setAnswers(false); }, [page, kind]); // eslint-disable-line react-hooks/exhaustive-deps
  // The tray closes on a click anywhere else, on the page or on the ribbon (Tim, 4 Dec 2026). Captured, so the pen
  // layer can't swallow it; a click on the page that closes the tray leaves no ink there. ⋯ itself toggles the tray.
  useEffect(() => {
    if (!tray) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (trayBox.current?.contains(t) || moreButton.current?.contains(t)) return;
      setTray(false);
      if (self.current?.contains(t)) return;
      // On the page, the closing tap does nothing else: no ink, no link opened, no pin dropped.
      e.stopPropagation();
      const swallow = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", swallow, true), 700);
    };
    // Esc closes the tray, unless the overlay colour menu is open: Esc closes that first.
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target as HTMLElement).closest?.(".qb-pen-menu") && !trayBox.current?.querySelector(".qb-pen-menu")) { e.preventDefault(); e.stopImmediatePropagation(); setTray(false); } };
    window.addEventListener("pointerdown", away, true); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", key, true); };
  }, [tray]);
  const done = !watch && left === 0;
  // Space starts or pauses the clock when it is let go. Held Space with a drag pans the page while annotating, so a
  // press that dragged leaves the clock alone, and key repeat never toggles it again.
  useEffect(() => {
    let down = false, dragged = false;
    const ignore = (e: KeyboardEvent) => e.key !== " " || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || !!(e.target as HTMLElement).closest?.("button, input, select, textarea, summary, [contenteditable='true']");
    function press(e: KeyboardEvent) {
      if (ignore(e)) return;
      e.preventDefault();
      if (!e.repeat) { down = true; dragged = false; }
    }
    function release(e: KeyboardEvent) {
      if (e.key !== " " || !down) return;
      down = false;
      if (!dragged && !ignore(e)) setRunning((r) => (done ? r : !r));
    }
    const move = (e: PointerEvent) => { if (down && e.buttons) dragged = true; };
    const lost = () => { down = false; };
    window.addEventListener("keydown", press); window.addEventListener("keyup", release); window.addEventListener("pointermove", move); window.addEventListener("blur", lost);
    return () => { window.removeEventListener("keydown", press); window.removeEventListener("keyup", release); window.removeEventListener("pointermove", move); window.removeEventListener("blur", lost); };
  }, [done]);
  const setMinutes = (m: number) => { const s = Math.min(30, Math.max(1, m)) * MINUTE; setLength(s); setLeft(s); setRunning(false); };
  const reset = () => { setRunning(false); if (watch) setUp(0); else setLeft(length); };
  const switchClock = () => { setRunning(false); setWatch((w) => !w); };
  // Tapping the clock starts or pauses it; a timer that has run out goes back to its length.
  const tapClock = () => (done ? reset() : setRunning((r) => !r));
  const shown = clock(watch ? up : left);
  const name = watch ? "Stopwatch" : "Timer";
  const starter = kind === "starter";
  const place = starter ? String(numbers[page - 1] ?? page) : String(page);

  const list = starter
    ? <div className="present-ribbon-numbers" role="group" aria-label="Starters">
        {numbers.map((n, i) => <button key={n} type="button" aria-pressed={i + 1 === page} aria-label={`Starter ${n}`} onClick={() => goTo(i + 1)}>{n}</button>)}
      </div>
    : sections?.length
      ? <div className="present-ribbon-lessons" role="group" aria-label="Lessons">
          {sections.map((s) => {
            const here = page >= s.from && page < s.from + s.pages;
            return <div key={s.from} className="present-ribbon-lesson">
              <button type="button" aria-pressed={here} title={s.title} onClick={() => goTo(s.from)}>{s.label}</button>
              {here && s.pages > 1 && <div className="present-ribbon-sides" role="group" aria-label={`${s.title}: sides`}>
                {Array.from({ length: s.pages }, (_, i) => <button key={i} type="button" aria-pressed={s.from + i === page} aria-label={`${s.title}, side ${i + 1}`} onClick={() => goTo(s.from + i)}>{i + 1}</button>)}
              </div>}
            </div>;
          })}
        </div>
      : <div className={`present-ribbon-numbers${pages > 12 ? " is-grid" : ""}`} role="group" aria-label="Pages">
          {Array.from({ length: pages }, (_, i) => <button key={i} type="button" aria-pressed={i + 1 === page} aria-label={`Page ${i + 1}`} onClick={() => goTo(i + 1)}>{i + 1}</button>)}
        </div>;

  return (
    <aside ref={self} className={`present-ribbon${folded ? " is-folded" : ""}`} aria-label="Display controls" onMouseDown={keepFocus}>
      {!folded && <div className="present-ribbon-panel">
        <button type="button" className="present-ribbon-mode" aria-label={`${name}. Switch to the ${watch ? "timer" : "stopwatch"}`} title={`Switch to the ${watch ? "timer" : "stopwatch"}`} onClick={switchClock}>{name}</button>
        <button type="button" className="present-ribbon-clock" data-long={shown.length > 5 || undefined} data-watch={watch || undefined} data-done={done || undefined} aria-label={`${name} ${shown}. ${done ? "Reset" : running ? "Pause" : "Start"}`} title="Start or pause · Space" onClick={tapClock}>{shown}</button>
        <div className="present-ribbon-row" role="group" aria-label="Clock">
          {!watch && <button type="button" aria-label="One minute less" title="One minute less" disabled={length <= MINUTE} onClick={() => setMinutes(length / MINUTE - 1)}><Minus size={16} aria-hidden="true" /></button>}
          <button type="button" aria-label={running ? "Pause" : "Start"} title="Start or pause · Space" disabled={done} onClick={() => setRunning((r) => !r)}>{running ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}</button>
          <button type="button" aria-label="Reset the clock" title="Reset" onClick={reset}><RotateCcw size={16} aria-hidden="true" /></button>
          {!watch && <button type="button" aria-label="One minute more" title="One minute more" disabled={length >= 30 * MINUTE} onClick={() => setMinutes(length / MINUTE + 1)}><Plus size={16} aria-hidden="true" /></button>}
        </div>
        {list}
        {!starter && <span className="present-ribbon-hint">Page {page} of {pages}</span>}
      </div>}
      {printError && printError !== closedError && <p className="present-ribbon-error" role="alert">{printError}<button type="button" aria-label="Close" title="Close" onClick={() => setClosedError(printError)}><X size={14} aria-hidden="true" /></button></p>}
      <div className="present-ribbon-spine">
        <button type="button" aria-label={folded ? "Show the ribbon" : "Fold the ribbon"} title={folded ? "Show the ribbon" : "Fold the ribbon"} onClick={() => { setTray(false); setFolded((f) => !f); }}>{folded ? <ChevronLeft size={20} aria-hidden="true" /> : <ChevronRight size={20} aria-hidden="true" />}</button>
        <button type="button" aria-label="Exit Display" title="Exit Display · Esc" onClick={exit}><LogOut size={18} aria-hidden="true" /></button>
        {folded && <>
          <button type="button" className="present-ribbon-mini" data-watch={watch || undefined} data-done={done || undefined} aria-label={`${name} ${shown}. ${done ? "Reset" : running ? "Pause" : "Start"}`} title="Start or pause · Space" onClick={tapClock}>{shown}</button>
          <span className="present-ribbon-place" aria-label={starter ? `Starter ${place}` : `Page ${place}`}>{place}</span>
        </>}
        <span className="present-ribbon-gap" />
        <button type="button" aria-pressed={annotating} aria-label="Annotate" title="Annotate · P" onClick={toggleAnnotate}><Pencil size={20} aria-hidden="true" /></button>
        {next && <button type="button" aria-label={next.label} title={next.title} onClick={next.go}><ArrowRight size={20} aria-hidden="true" /></button>}
        <button ref={moreButton} type="button" aria-label="More" aria-expanded={tray} title="More" onClick={() => setTray((v) => !v)}><MoreHorizontal size={20} aria-hidden="true" /></button>
        <button type="button" className="present-ribbon-eye" aria-pressed={answers} disabled={!canAnswer} aria-label={answers ? "Hide answers" : "Show answers"} title={canAnswer ? `${answers ? "Hide" : "Show"} answers · A` : "No answers copy"} onClick={() => setAnswers(!answers)}><Eye size={22} aria-hidden="true" /></button>
      </div>
      {tray && <div ref={trayBox} className="present-ribbon-tray" role="group" aria-label="More">
        {overlays}
        {zoom}
        {print && <button type="button" onClick={() => { setTray(false); print(); }}><Printer size={16} aria-hidden="true" />Print, twice on A4</button>}
      </div>}
    </aside>
  );
}
