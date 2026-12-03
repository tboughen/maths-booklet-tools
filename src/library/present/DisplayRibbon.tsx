import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ArrowRight, ChevronLeft, Eye, LogOut, Minus, MoreHorizontal, PanelRightClose, Pause, Pencil, Play, Plus, Printer, RotateCcw } from "lucide-react";
import type { BookletSection } from "./presentModel";

/**
 * The navy ribbon down the right of Display (Tim, 3 Dec 2026, the calm version): for a silent starter run and for every
 * booklet. Pupils see a large clock and where the class is (the starter numbers, or the lesson and its sides); the
 * teacher's controls are quiet icons at the foot (Show answers, Annotate, Lesson or Starter, ⋯), brightening under the
 * mouse, and the settings changed once a lesson sit behind them: tap the clock to set it (Timer or Stopwatch, − and +),
 * and ⋯ opens a small tray (Print, zoom and fit, fold, Exit). The ribbon folds to a slim tab with the clock, the place and
 * Show answers; the choice is kept on this device. Space starts or pauses the clock (on release, never while dragging).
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
  /** A booklet's zoom and fit controls, in the tray. */
  zoom?: ReactNode;
  exit: () => void;
};

export function DisplayRibbon({ kind, pages, numbers = [], sections, page, goTo, answers, canAnswer, setAnswers, annotating, toggleAnnotate, next, print, printError, zoom, exit }: Props) {
  const [folded, setFolded] = useState(readFolded);
  const [setting, setSetting] = useState(false);
  const [tray, setTray] = useState(false);
  // Display always opens on the timer (Tim, 3 Dec 2026); the stopwatch counts up from 0:00.
  const [watch, setWatch] = useState(false);
  const [length, setLength] = useState(5 * MINUTE);
  const [left, setLeft] = useState(5 * MINUTE);
  const [up, setUp] = useState(0);
  const [running, setRunning] = useState(false);
  const self = useRef<HTMLElement>(null);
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
  // The tray and the clock settings close on a click anywhere else.
  useEffect(() => {
    if (!tray && !setting) return;
    const away = (e: PointerEvent) => { if (!self.current?.contains(e.target as Node)) { setTray(false); setSetting(false); } };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [tray, setting]);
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
  const choose = (stopwatch: boolean) => { if (stopwatch !== watch) { setRunning(false); setWatch(stopwatch); } };
  const reset = () => { setRunning(false); if (watch) setUp(0); else setLeft(length); };
  const shown = clock(watch ? up : left);
  const starter = kind === "starter";
  const place = starter ? String(numbers[page - 1] ?? page) : String(page);
  const eye = <button type="button" className="present-ribbon-eye" aria-pressed={answers} disabled={!canAnswer} aria-label={answers ? "Hide answers" : "Show answers"} title={canAnswer ? `${answers ? "Hide" : "Show"} answers · A` : "No answers copy"} onClick={() => setAnswers(!answers)}><Eye size={22} aria-hidden="true" /></button>;

  if (folded) return (
    <aside ref={self} className="present-ribbon is-folded" aria-label="Display controls" onMouseDown={keepFocus}>
      <button type="button" aria-label="Show the ribbon" title="Show the ribbon" onClick={() => setFolded(false)}><ChevronLeft size={20} aria-hidden="true" /></button>
      <button type="button" className="present-ribbon-mini" data-watch={watch || undefined} data-done={done || undefined} aria-label={running ? "Pause the clock" : "Start the clock"} title="Start or pause · Space" disabled={done} onClick={() => setRunning((r) => !r)}>{shown}</button>
      <span className="present-ribbon-place" aria-label={starter ? `Starter ${place}` : `Page ${place}`}>{place}</span>
      {eye}
    </aside>
  );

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
    <aside ref={self} className="present-ribbon" aria-label="Display controls" onMouseDown={keepFocus}>
      <button type="button" className="present-ribbon-clock" data-watch={watch || undefined} data-done={done || undefined} aria-expanded={setting} aria-label={`${watch ? "Stopwatch" : "Timer"} ${shown}. Set the clock`} title="Set the clock · Space starts and stops" onClick={() => setSetting((v) => !v)}>{shown}</button>
      {setting && <div className="present-ribbon-set">
        <div className="present-ribbon-seg" role="group" aria-label="Clock">
          <button type="button" aria-pressed={!watch} onClick={() => choose(false)}>Timer</button>
          <button type="button" aria-pressed={watch} onClick={() => choose(true)}>Stopwatch</button>
        </div>
        <div className="present-ribbon-row">
          {!watch && <button type="button" aria-label="One minute less" title="One minute less" disabled={length <= MINUTE} onClick={() => setMinutes(length / MINUTE - 1)}><Minus size={18} aria-hidden="true" /></button>}
          <button type="button" aria-label={running ? "Pause" : "Start"} title="Start or pause · Space" disabled={done} onClick={() => setRunning((r) => !r)}>{running ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}</button>
          <button type="button" aria-label="Reset the clock" title="Reset" onClick={reset}><RotateCcw size={18} aria-hidden="true" /></button>
          {!watch && <button type="button" aria-label="One minute more" title="One minute more" disabled={length >= 30 * MINUTE} onClick={() => setMinutes(length / MINUTE + 1)}><Plus size={18} aria-hidden="true" /></button>}
        </div>
      </div>}
      {list}
      {!starter && <span className="present-ribbon-hint">Page {page} of {pages}</span>}
      {printError && <p className="present-ribbon-error" role="alert">{printError}</p>}
      <div className="present-ribbon-foot">
        {eye}
        <button type="button" aria-pressed={annotating} aria-label="Annotate" title="Annotate · P" onClick={toggleAnnotate}><Pencil size={20} aria-hidden="true" /></button>
        {next && <button type="button" aria-label={next.label} title={next.title} onClick={next.go}><ArrowRight size={20} aria-hidden="true" /></button>}
        <button type="button" aria-label="More" aria-expanded={tray} title="More" onClick={() => setTray((v) => !v)}><MoreHorizontal size={20} aria-hidden="true" /></button>
      </div>
      {tray && <div className="present-ribbon-tray" role="group" aria-label="More">
        {zoom}
        {print && <button type="button" onClick={() => { setTray(false); print(); }}><Printer size={16} aria-hidden="true" />Print, twice on A4</button>}
        <button type="button" onClick={() => { setTray(false); setFolded(true); }}><PanelRightClose size={16} aria-hidden="true" />Fold the ribbon</button>
        <button type="button" onClick={exit}><LogOut size={16} aria-hidden="true" />Exit Display <kbd>Esc</kbd></button>
      </div>}
    </aside>
  );
}
