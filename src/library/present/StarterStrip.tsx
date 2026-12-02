import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Eye, Minus, Pause, Pencil, Play, Plus, Printer, RotateCcw, X } from "lucide-react";

/**
 * The starter board inside Display (Tim, 2 Dec 2026): a silent starter run shows the Starter tool's board look, with the
 * card as tall as the screen and a navy strip down the right holding the timer, the starter's place in the run, Show
 * answers and the Display controls (so no dock sits over the card). The strip folds to a slim tab to give the card the
 * whole width; the choice is kept on this device. The A5 card is narrower than 16:9, so on a 16:9 screen the strip sits
 * in width the card cannot use and the questions stay the same size either way.
 * Keys: space starts or pauses the timer (arrows change starter, A answers, L lesson, as everywhere in Present).
 */
const MINUTE = 60;
const FOLD_KEY = "present-starter-strip";
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const readFolded = () => { try { return localStorage.getItem(FOLD_KEY) === "folded"; } catch { return false; } };

type Props = {
  /** The starter number on each page (page 1 is starter 4 in a run that starts at 4). */
  numbers: number[];
  page: number;
  goTo: (page: number) => void;
  answers: boolean;
  canAnswer: boolean;
  setAnswers: (on: boolean) => void;
  annotating: boolean;
  toggleAnnotate: () => void;
  lesson?: { label: string; go: () => void };
  print?: () => void;
  exit: () => void;
};

export function StarterStrip({ numbers, page, goTo, answers, canAnswer, setAnswers, annotating, toggleAnnotate, lesson, print, exit }: Props) {
  const [folded, setFolded] = useState(readFolded);
  const [length, setLength] = useState(5 * MINUTE);
  const [left, setLeft] = useState(5 * MINUTE);
  const [running, setRunning] = useState(false);
  useEffect(() => { try { localStorage.setItem(FOLD_KEY, folded ? "folded" : "open"); } catch { /* Only a convenience. */ } }, [folded]);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  useEffect(() => { if (left === 0) setRunning(false); }, [left]);
  // A new starter always opens with its answers hidden, so pupils never see the next one's answers.
  useEffect(() => { setAnswers(false); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key !== " " || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).closest("button, input, select, textarea, [contenteditable='true']")) return;
      e.preventDefault();
      setRunning((r) => (left === 0 ? r : !r));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [left]);
  const setMinutes = (m: number) => { const s = Math.min(30, Math.max(1, m)) * MINUTE; setLength(s); setLeft(s); setRunning(false); };
  const number = numbers[page - 1] ?? page;
  const timer = <span className="present-strip-timer" data-done={left === 0 || undefined} aria-live="off">{clock(left)}</span>;

  if (folded) return (
    <aside className="present-strip is-folded" aria-label="Starter controls">
      <button type="button" title="Show the starter strip" aria-label="Show the starter strip" onClick={() => setFolded(false)}><ChevronLeft size={18} aria-hidden="true" /></button>
      <button type="button" className="present-strip-mini" aria-label={running ? "Pause the timer" : "Start the timer"} title="Start or pause · Space" onClick={() => setRunning((r) => !r)} disabled={left === 0}>{timer}</button>
      <span className="present-strip-mini-place">{number}</span>
    </aside>
  );
  return (
    <aside className="present-strip" aria-label="Starter controls">
      <div className="present-strip-row present-strip-top">
        <button type="button" title="Fold the strip away" aria-label="Fold the strip away" onClick={() => setFolded(true)}><ChevronRight size={18} aria-hidden="true" /></button>
        <button type="button" onClick={exit} title="Leave Display · Esc"><X size={18} aria-hidden="true" />Exit</button>
      </div>
      {timer}
      <div className="present-strip-row">
        <button type="button" aria-label={running ? "Pause" : "Start"} title="Start or pause · Space" disabled={left === 0} onClick={() => setRunning((r) => !r)}>{running ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}</button>
        <button type="button" aria-label="Reset the timer" title="Reset" onClick={() => { setLeft(length); setRunning(false); }}><RotateCcw size={18} aria-hidden="true" /></button>
      </div>
      <div className="present-strip-row">
        <button type="button" aria-label="One minute less" onClick={() => setMinutes(length / MINUTE - 1)}><Minus size={16} aria-hidden="true" /></button>
        <span className="present-strip-minutes">{length / MINUTE} min</span>
        <button type="button" aria-label="One minute more" onClick={() => setMinutes(length / MINUTE + 1)}><Plus size={16} aria-hidden="true" /></button>
      </div>
      <div className="present-strip-numbers" role="group" aria-label="Starters">
        {numbers.map((n, i) => <button key={n} type="button" aria-pressed={i + 1 === page} aria-label={`Starter ${n}`} onClick={() => goTo(i + 1)}>{n}</button>)}
      </div>
      <div className="present-strip-place">
        <span>Starter {number} of {Math.max(6, numbers[numbers.length - 1] ?? 6)}</span>
        <div className="present-strip-row">
          <button type="button" aria-label="Previous starter" disabled={page <= 1} onClick={() => goTo(page - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
          <button type="button" aria-label="Next starter" disabled={page >= numbers.length} onClick={() => goTo(page + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
      </div>
      <div className="present-strip-tools">
        <button type="button" aria-pressed={annotating} title="Annotate · P" onClick={toggleAnnotate}><Pencil size={16} aria-hidden="true" />Annotate</button>
        {lesson && <button type="button" title="Go to the lesson · L" onClick={lesson.go}><ArrowRight size={16} aria-hidden="true" />{lesson.label}</button>}
        {print && <button type="button" title="Print this starter, twice on A4" onClick={print}><Printer size={16} aria-hidden="true" />Print</button>}
        <button type="button" className="present-strip-answers" aria-pressed={answers} disabled={!canAnswer} title={canAnswer ? "Show answers · A" : "This run has no answers copy"} onClick={() => setAnswers(!answers)}><Eye size={16} aria-hidden="true" />{answers ? "Hide answers" : "Show answers"}</button>
      </div>
    </aside>
  );
}
