import { useEffect, useRef, useState, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type WheelEvent } from "react";
import { ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Eye, GripVertical, LogOut, Maximize, MessageSquare, MoreHorizontal, Pencil, Printer, Undo2, X } from "lucide-react";
import type { BookletSection } from "./presentModel";
import { clock, lessonStep, QUICK_MINUTES, sectionAt, startsSection, wheelSlots } from "./ribbonParts";
import type { DisplayClock } from "./useDisplayClock";

/**
 * The ribbon down the right of Display (Tim, 3 to 6 Dec 2026), for a silent starter run and for every booklet.
 * Its right-hand column never moves, open or folded: Fold alone at the top; Annotate, Lesson or Starter, ⋯ and Show
 * answers at the foot; then a clear gap with a thin line, and Exit on its own at the very bottom in a soft red, so a
 * tap meant for Fold or Show answers can never leave Display.
 * The ribbon shows only the time. Tapping it opens the clock card beside the ribbon: Timer | Stopwatch, quick lengths,
 * ± a minute, Start and Reset, the chime, and a big clock on the board (one clock only: while it is on the board the
 * ribbon shows a small "Clock on the board" button instead). A booklet has two linked wheels, Lesson and Page, with
 * the booklet's real page numbers and a line between lessons; folded, the ribbon keeps the page number with its
 * lesson above, and a tap opens the wheels beside it. A click anywhere else closes a card or the ⋯ tray. Space starts
 * or pauses the clock (on release, never while dragging). Folded or open is kept on this device.
 * One way round every level (Tim, 9 Dec 2026, docs/tools/PRESENT-BOOKLETS.md "Getting around"): the ribbon is home.
 * Its top names the lesson (A7.03), and with a board open the board's Model and Whiteboards ticks sit indented under
 * it. The wheels are labelled PAGE and LESSON, and rest while a board is open.
 * Back has a fixed place of its own just above the line over Exit (Tim, 15 Dec 2026), shaped like Exit with a white
 * edge: on Model, Whiteboards and live tools it goes up exactly one level (Escape does the same); on a page, with
 * nothing to go back to, the same place shows a faint dashed Back that does nothing, so no button ever appears or
 * disappears under the hand. The pen, ⋯ and Show answers sit above it and never move.
 * Present opens straight from the library (Tim, 15 Dec 2026, docs/tools/PRESENT-BOOKLETS.md): tapping the lesson code
 * opens the lesson card (class, version, teacher notes); tapping the page you're on in the Page wheel opens All pages;
 * a quiet lilac Feedback icon sits well above the pen, past a gap and a line, and opens the feedback card for pinning
 * comments on the page. A small lilac dot on it says comments are waiting to be sent.
 */
const FOLD_KEY = "present-starter-strip";
/** A click on the ribbon leaves focus where it was, so Space next starts the clock rather than pressing that button again. */
const keepFocus = (e: MouseEvent) => { if ((e.target as HTMLElement).closest("button")) e.preventDefault(); };
const readFolded = () => { try { return localStorage.getItem(FOLD_KEY) === "folded"; } catch { return false; } };
type Popup = "tray" | "clock" | "wheel" | "lesson" | "pages" | null;
/** A board open over the page: the way back to it, and the Model board's two ticks (at least one stays on). */
export type RibbonBoard = {
  back: () => void; backLabel: string;
  modes?: { model: boolean; boards: boolean; canModel: boolean; canBoards: boolean; set: (model: boolean, boards: boolean) => void };
};
/** A wheel step waits this long for the wheel to settle before the page moves, so a brushing hand on a board does not
 *  flick through the booklet. A tap on a pill moves at once. */
const SETTLE_MS = 300;

type Props = {
  /** A live tool on its own (from the Live tools page) has no pages and no answers: the ribbon is its clock and Exit. */
  kind: "starter" | "booklet" | "live";
  /** Pages in the file. */
  pages: number;
  /** A starter run: the starter number on each page (page 1 is starter 4 in a run that starts at 4). */
  numbers?: number[];
  /** A unit booklet: its parts (Start, each lesson, End), for the Lesson wheel. */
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
  clock: DisplayClock;
  exit: () => void;
  /** The lesson's code (A7.03, or A7b for a unit booklet), or a live tool's name, at the top. */
  code?: string;
  /** A board open over the page. */
  board?: RibbonBoard;
  /** The lesson card (class, version, teacher notes), opened by tapping the code. */
  lessonCard?: ReactNode;
  /** All pages as small pictures, opened by tapping the page you're on in the Page wheel. */
  allPages?: ReactNode;
  /** Feedback: its card stays open while comments are pinned on the page (a tap on the page drops a pin, never closes
   *  it); `waiting` shows the dot. */
  feedback?: { open: boolean; toggle: () => void; waiting: boolean; card: ReactNode };
  /** Not in full screen (opened from a link, or the browser's Esc): ⋯ offers it again. */
  fullscreen?: { on: boolean; enter: () => void };
  /** Counts up each time something outside asks for the lesson card (the opening note's Change). */
  lessonAsk?: number;
  /** Exit with comments not sent asks once, beside Exit. */
  exitAsk?: ReactNode;
};

type WheelProps = { name: string; count: number; index: number; label: (i: number) => string; aria: (i: number) => string; breakBefore: (i: number) => boolean; pick: (i: number) => void; step: (d: number) => void;
  /** The pill in the middle opens a card (All pages): it carries that card's name, so it toggles the card itself. */
  here?: { popup: string; label: string } };

/** Five pills around the current one, all the same size in both wheels; the wheel or a vertical drag steps it. */
function Wheel({ name, count, index, label, aria, breakBefore, pick, step, here }: WheelProps) {
  const acc = useRef(0), drag = useRef<{ y: number; id: number } | null>(null), dragged = useRef(false);
  const onWheel = (e: WheelEvent) => {
    acc.current += e.deltaY;
    if (Math.abs(acc.current) < 40) return;
    step(acc.current > 0 ? 1 : -1); acc.current = 0;
  };
  const down = (e: ReactPointerEvent) => { dragged.current = false; if (e.pointerType !== "mouse") drag.current = { y: e.clientY, id: e.pointerId }; };
  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    // A finger dragged up moves on, as a wheel turns: one step for each pill's height.
    const steps = Math.trunc((d.y - e.clientY) / 40);
    if (steps) { step(Math.sign(steps)); d.y -= Math.sign(steps) * 40; dragged.current = true; }
  };
  const up = () => { drag.current = null; };
  return <div className="present-wheel" role="group" aria-label={name}>
    <span className="present-wheel-name" aria-hidden="true">{name}</span>
    <div className="present-wheel-pills" onWheel={onWheel} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    {wheelSlots(count, index, breakBefore).map((s) => <div key={s.offset} className="present-wheel-slot">
      {s.offset > -2 && <span className={`present-wheel-gap${s.lineBefore ? " is-line" : ""}`} aria-hidden="true" />}
      {s.index === null
        ? <span className="present-wheel-pill is-empty" data-offset={Math.abs(s.offset)} aria-hidden="true" />
        : <button type="button" className="present-wheel-pill" data-offset={Math.abs(s.offset)} data-long={label(s.index).length > 2 || undefined} aria-pressed={s.offset === 0} aria-label={s.offset === 0 && here ? `${aria(s.index)}. ${here.label}` : aria(s.index)} data-popup={s.offset === 0 && here ? here.popup : undefined} onClick={() => { if (!dragged.current) pick(s.index!); }}>{label(s.index)}</button>}
    </div>)}
    </div>
  </div>;
}

export function DisplayRibbon({ kind, pages, numbers = [], sections, page, goTo, answers, canAnswer, setAnswers, annotating, toggleAnnotate, next, print, printError, overlays, zoom, clock: c, exit, code, board, lessonCard, allPages, feedback, fullscreen, exitAsk, lessonAsk = 0 }: Props) {
  const [folded, setFolded] = useState(readFolded);
  const [popup, setPopup] = useState<Popup>(null);
  const popupBox = useRef<HTMLDivElement>(null);
  const self = useRef<HTMLElement>(null);
  const boardBox = useRef<HTMLDivElement>(null);
  // Where the wheels point while they settle; the page follows SETTLE_MS after the last step.
  const [aim, setAim] = useState<number | null>(null);
  // A print error stays until it is closed or the next print.
  const [closedError, setClosedError] = useState("");
  // The Exit question takes focus, so a keyboard or screen reader reaches its choices.
  const exitAskBox = useRef<HTMLDivElement>(null);
  const asking = !!exitAsk;
  useEffect(() => { if (asking) exitAskBox.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus(); }, [asking]);
  useEffect(() => { if (lessonAsk) { setFolded(false); setPopup("lesson"); } }, [lessonAsk]);
  useEffect(() => { try { localStorage.setItem(FOLD_KEY, folded ? "folded" : "open"); } catch { /* Only a convenience. */ } }, [folded]);
  useEffect(() => {
    if (aim === null) return;
    const id = window.setTimeout(() => { goTo(aim); setAim(null); }, SETTLE_MS);
    return () => window.clearTimeout(id);
  }, [aim, goTo]);
  // A wheel still settling gives way when the page is moved another way (arrows, keys) or the document changes.
  useEffect(() => { setAim(null); }, [page, kind, pages]);
  // A new starter always opens with its answers hidden, so pupils never see the next one's answers.
  // Also when the ribbon turns from a lesson to its starter, since the ribbon stays mounted across the switch.
  useEffect(() => { if (kind === "starter") setAnswers(false); }, [page, kind]); // eslint-disable-line react-hooks/exhaustive-deps
  // A card or the tray closes on a click anywhere else, on the page or on the ribbon (Tim, 4 and 6 Dec 2026).
  // Captured, so the pen layer can't swallow it; a click on the page that closes it leaves no ink there. The button
  // that opens a card (data-popup) toggles it itself.
  useEffect(() => {
    if (!popup) return;
    const away = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (popupBox.current?.contains(t) || t.closest?.(`[data-popup="${popup}"]`)) return;
      // Inside the feedback card (open beside it), a tap is for the feedback card.
      if (t.closest?.(".present-feedback-card")) return;
      setPopup(null);
      if (self.current?.contains(t) || boardBox.current?.contains(t)) return;
      // On the page, the closing tap does nothing else: no ink, no link opened, no pin dropped.
      e.stopPropagation();
      const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", swallow, true), 700);
    };
    // Esc closes the card, unless the overlay colour menu is open: Esc closes that first.
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target as HTMLElement).closest?.(".qb-pen-menu") && !popupBox.current?.querySelector(".qb-pen-menu")) { e.preventDefault(); e.stopImmediatePropagation(); setPopup(null); } };
    window.addEventListener("pointerdown", away, true); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", key, true); };
  }, [popup]);
  // Space starts or pauses the clock when it is let go. Held Space with a drag pans the page while annotating, so a
  // press that dragged leaves the clock alone, and key repeat never toggles it again.
  const toggleRef = useRef(c.toggle); toggleRef.current = c.toggle;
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
      if (!dragged && !ignore(e)) toggleRef.current();
    }
    const move = (e: PointerEvent) => { if (down && e.buttons) dragged = true; };
    const lost = () => { down = false; };
    window.addEventListener("keydown", press); window.addEventListener("keyup", release); window.addEventListener("pointermove", move); window.addEventListener("blur", lost);
    return () => { window.removeEventListener("keydown", press); window.removeEventListener("keyup", release); window.removeEventListener("pointermove", move); window.removeEventListener("blur", lost); };
  }, []);
  // The big clock on the board: dragged by its dots, kept inside the screen, and remembered on this computer.
  const dragBoard = useRef<{ dx: number; dy: number; id: number } | null>(null);
  const [boardAt, setBoardAtState] = useState(c.spot ?? { x: 32, y: 24 });
  const boardNow = useRef(boardAt);
  const setBoardAt = (p: { x: number; y: number }) => { boardNow.current = p; setBoardAtState(p); };
  const inside = (x: number, y: number) => {
    const w = boardBox.current?.offsetWidth ?? 320, h = boardBox.current?.offsetHeight ?? 120;
    const right = (self.current?.getBoundingClientRect().left ?? window.innerWidth) - w - 8;
    return { x: Math.round(Math.max(8, Math.min(right, x))), y: Math.round(Math.max(8, Math.min(window.innerHeight - h - 8, y))) };
  };
  // Kept inside the screen when it appears, when the ribbon folds and whenever the window changes size (full screen).
  useEffect(() => {
    if (!c.board) return;
    const fit = () => setBoardAt(inside(boardNow.current.x, boardNow.current.y));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [c.board, folded]);
  const grab = (e: ReactPointerEvent<HTMLButtonElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); dragBoard.current = { dx: e.clientX - boardAt.x, dy: e.clientY - boardAt.y, id: e.pointerId }; };
  const slide = (e: ReactPointerEvent) => { const d = dragBoard.current; if (d && d.id === e.pointerId) setBoardAt(inside(e.clientX - d.dx, e.clientY - d.dy)); };
  const drop = () => { if (dragBoard.current) { dragBoard.current = null; c.setSpot(boardNow.current); } };

  const starter = kind === "starter";
  const name = c.watch ? "Stopwatch" : "Timer";
  const shown = clock(c.shown);
  const clockLabel = `${name} ${shown}. Set the clock`;
  const shownPage = aim ?? page;
  const togglePopup = (p: Popup) => setPopup((v) => (v === p ? null : p));
  const place = starter ? String(numbers[page - 1] ?? page) : String(shownPage);
  const here = sections ? sectionAt(sections, shownPage) : -1;
  const lesson = here >= 0 ? sections![here] : undefined;
  const aimAt = (p: number) => setAim(Math.max(1, Math.min(pages, p)));
  const jump = (p: number) => { setAim(null); goTo(p); };

  const wheels = <div className="present-wheels">
    {sections && here >= 0 && <Wheel name="Lesson" count={sections.length} index={here} label={(i) => sections[i].label} aria={(i) => sections[i].title}
      breakBefore={() => true} pick={(i) => jump(sections[i].from)} step={(d) => aimAt(lessonStep(sections, shownPage, d))} />}
    <Wheel name="Page" count={pages} index={shownPage - 1} label={(i) => String(i + 1)} aria={(i) => `Page ${i + 1}`}
      breakBefore={(i) => startsSection(sections, i + 1)} pick={(i) => (i + 1 === shownPage && allPages ? togglePopup("pages") : jump(i + 1))} step={(d) => aimAt(shownPage + d)}
      here={allPages ? { popup: "pages", label: "Show all pages" } : undefined} />
  </div>;

  const clockCard = <div ref={popupBox} className="present-ribbon-tray present-clock-card" role="group" aria-label="Clock">
    <div className="present-clock-switch" role="group" aria-label="Timer or stopwatch">
      <button type="button" aria-pressed={!c.watch} onClick={() => c.setWatch(false)}>Timer</button>
      <button type="button" aria-pressed={c.watch} onClick={() => c.setWatch(true)}>Stopwatch</button>
    </div>
    <span className="present-clock-big" data-done={c.done || undefined}>{shown}</span>
    {!c.watch && <>
      <div className="present-clock-quick" role="group" aria-label="Quick lengths">
        {QUICK_MINUTES.map((m) => <button key={m} type="button" aria-pressed={c.minutes === m} onClick={() => c.setMinutes(m)}>{m} min</button>)}
      </div>
      <div className="present-clock-pair">
        <button type="button" disabled={!c.canLess} onClick={() => c.nudge(-1)}>− 1 min</button>
        <button type="button" disabled={!c.canMore} onClick={() => c.nudge(1)}>+ 1 min</button>
      </div>
    </>}
    <div className="present-clock-pair">
      <button type="button" className="present-clock-go" onClick={c.toggle}>{c.done ? "Again" : c.running ? "Pause" : "Start"}</button>
      <button type="button" onClick={c.reset}>Reset</button>
    </div>
    <button type="button" aria-pressed={c.board} onClick={() => c.setBoard(!c.board)}>{c.board ? "Take the clock off the board" : "Put a big clock on the board"}</button>
    <label className="present-clock-chime" onMouseDown={(e) => e.preventDefault()}><input type="checkbox" checked={c.sound} onChange={(e) => c.setSound(e.target.checked)} />Chime when time is up</label>
  </div>;

  const list = kind === "live" ? null : starter
    ? <div className="present-ribbon-numbers" role="group" aria-label="Starters">
        {numbers.map((n, i) => <button key={n} type="button" aria-pressed={i + 1 === page} aria-label={`Starter ${n}`} onClick={() => goTo(i + 1)}>{n}</button>)}
      </div>
    : wheels;
  const modes = board?.modes;
  const tick = (label: string, on: boolean, can: boolean, flip: () => void) => <button type="button" className="present-ribbon-tick" aria-pressed={on} disabled={!can || (on && !(modes!.model && modes!.boards))} onClick={flip}>
    <span className="present-ribbon-box" aria-hidden="true">{on && <Check size={16} strokeWidth={3} />}</span>{label}</button>;

  return (
    <aside ref={self} className={`present-ribbon${folded ? " is-folded" : ""}`} data-done={c.done || undefined} aria-label="Present controls" onMouseDown={keepFocus}>
      {!folded && <div className="present-ribbon-panel">
        {code && (lessonCard
          ? <button type="button" className="present-ribbon-code" data-popup="lesson" aria-expanded={popup === "lesson"} aria-label={`${code}. Class, version and teacher notes`} title="Class, version and teacher notes" onClick={() => togglePopup("lesson")}>{code}<ChevronDown size={16} aria-hidden="true" /></button>
          : <span className="present-ribbon-code">{code}</span>)}
        {modes && <div className="present-ribbon-ticks" role="group" aria-label="Board">
          {tick("Model", modes.model, modes.canModel, () => modes.set(!modes.model, modes.boards))}
          {tick("Whiteboards", modes.boards, modes.canBoards, () => modes.set(modes.model, !modes.boards))}
        </div>}
        {c.board
          ? <button type="button" className="present-ribbon-onboard" data-popup="clock" aria-expanded={popup === "clock"} onClick={() => togglePopup("clock")}><Clock size={18} aria-hidden="true" />Clock on the board</button>
          : <>
            <span className="present-ribbon-mode">{name}</span>
            <button type="button" className="present-ribbon-clock" data-popup="clock" data-long={shown.length > 5 || undefined} data-watch={c.watch || undefined} data-done={c.done || undefined} aria-label={clockLabel} aria-expanded={popup === "clock"} title="Set the clock · Space starts or pauses" onClick={() => togglePopup("clock")}>{shown}</button>
          </>}
        {!board && list}
      </div>}
      {printError && printError !== closedError && <p className="present-ribbon-error" role="alert">{printError}<button type="button" aria-label="Close" title="Close" onClick={() => setClosedError(printError)}><X size={14} aria-hidden="true" /></button></p>}
      <div className="present-ribbon-spine">
        <button type="button" aria-label={folded ? "Show the ribbon" : "Fold the ribbon"} title={folded ? "Show the ribbon" : "Fold the ribbon"} onClick={() => { setPopup(null); setFolded((f) => !f); }}>{folded ? <ChevronLeft size={20} aria-hidden="true" /> : <ChevronRight size={20} aria-hidden="true" />}</button>
        {folded && <>
          <button type="button" className="present-ribbon-mini" data-popup="clock" data-watch={c.watch || undefined} data-done={c.done || undefined} aria-label={c.board ? "Clock on the board. Set the clock" : clockLabel} aria-expanded={popup === "clock"} title="Set the clock · Space starts or pauses" onClick={() => togglePopup("clock")}>{c.board ? <Clock size={18} aria-hidden="true" /> : shown}</button>
          {kind === "live" || board ? null : starter
            ? <span className="present-ribbon-place" aria-label={`Starter ${place}`}>{place}</span>
            : <button type="button" className="present-ribbon-place" data-popup="wheel" aria-expanded={popup === "wheel"} aria-label={`Page ${place}${lesson ? `, ${lesson.title}` : ""}. Choose a page`} onClick={() => togglePopup("wheel")}>
                {lesson && <small>{lesson.label}</small>}{place}
              </button>}
        </>}
        <span className="present-ribbon-gap" />
        {feedback && <>
          <button type="button" className="present-ribbon-feedback" aria-pressed={feedback.open} aria-label={feedback.waiting ? "Feedback, comments waiting to be sent" : "Feedback"} title="Feedback" onClick={feedback.toggle}><MessageSquare size={20} aria-hidden="true" />{feedback.waiting && <span className="present-ribbon-dot" aria-hidden="true" />}</button>
          <span className="present-ribbon-rule is-quiet" aria-hidden="true" />
        </>}
        <button type="button" aria-pressed={annotating} aria-label="Annotate" title="Annotate · P" onClick={toggleAnnotate}><Pencil size={20} aria-hidden="true" /></button>
        {next && <button type="button" aria-label={next.label} title={next.title} onClick={next.go}><ArrowRight size={20} aria-hidden="true" /></button>}
        {(kind !== "live" || overlays) && <button type="button" data-popup="tray" aria-label="More" aria-expanded={popup === "tray"} title="More" onClick={() => togglePopup("tray")}><MoreHorizontal size={20} aria-hidden="true" /></button>}
        {kind !== "live" && <button type="button" className="present-ribbon-eye" aria-pressed={answers} disabled={!canAnswer} aria-label={answers ? "Hide answers" : "Show answers"} title={canAnswer ? `${answers ? "Hide" : "Show"} answers · Shift+A` : board ? "No answers on a board" : "No answers copy"} onClick={() => setAnswers(!answers)}><Eye size={22} aria-hidden="true" /></button>}
        {board
          ? <button type="button" className="present-ribbon-back" aria-label={board.backLabel} title={`${board.backLabel} · Esc`} onClick={board.back}><Undo2 size={18} aria-hidden="true" />Back</button>
          : <button type="button" className="present-ribbon-back is-idle" disabled aria-label="Back (nothing to go back to)" title="Back goes back from a board"><Undo2 size={18} aria-hidden="true" />Back</button>}
        <span className="present-ribbon-rule" aria-hidden="true" />
        <button type="button" className="present-ribbon-exit" aria-label="Exit Present" title="Exit Present · Esc" onClick={exit}><LogOut size={18} aria-hidden="true" />Exit</button>
      </div>
      {popup === "tray" && <div ref={popupBox} className="present-ribbon-tray" role="group" aria-label="More">
        {overlays}
        {zoom}
        {print && <button type="button" onClick={() => { setPopup(null); print(); }}><Printer size={16} aria-hidden="true" />Print, twice on A4</button>}
        {fullscreen && !fullscreen.on && <button type="button" onClick={() => { setPopup(null); fullscreen.enter(); }}><Maximize size={16} aria-hidden="true" />Full screen</button>}
      </div>}
      {popup === "lesson" && lessonCard && <div ref={popupBox} className="present-ribbon-tray present-lesson-card" role="group" aria-label="This lesson">{lessonCard}</div>}
      {popup === "pages" && allPages && <div ref={popupBox} className="present-ribbon-tray present-pages-card" role="group" aria-label="All pages" onClick={(e) => { if ((e.target as HTMLElement).closest(".present-thumb")) setPopup(null); }}>
        <div className="present-card-head"><b>All pages</b><button type="button" aria-label="Close" title="Close" onClick={() => setPopup(null)}><X size={16} aria-hidden="true" /></button></div>
        {allPages}
      </div>}
      {exitAsk && <div ref={exitAskBox} className="present-exit-ask" role="alertdialog" aria-label="Comments not sent">{exitAsk}</div>}
      {feedback?.open && <div className="present-ribbon-tray present-feedback-card" role="group" aria-label="Feedback">{feedback.card}</div>}
      {popup === "clock" && clockCard}
      {popup === "wheel" && <div ref={popupBox} className="present-wheel-card" role="group" aria-label="Lesson and page">{wheels}</div>}
      {c.board && <div ref={boardBox} className="present-board-clock" data-done={c.done || undefined} style={{ left: boardAt.x, top: boardAt.y }} onPointerMove={slide} onPointerUp={drop} onPointerCancel={drop}>
        <button type="button" className="present-board-grip" aria-label="Move the clock" title="Drag to move" onPointerDown={grab}><GripVertical size={22} aria-hidden="true" /></button>
        <button type="button" className="present-board-time" data-popup="clock" data-watch={c.watch || undefined} aria-label={clockLabel} onClick={() => togglePopup("clock")}>{shown}</button>
        <button type="button" className="present-board-close" aria-label="Take the clock off the board" title="Take off the board" onClick={() => { c.setBoard(false); }}><X size={20} aria-hidden="true" /></button>
      </div>}
    </aside>
  );
}
