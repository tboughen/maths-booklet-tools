/**
 * A live tool in front of the class (Tim, 9 December 2026; docs/tools/LIVE-TOOLS.md "On the board"). It is laid out
 * like the Model board, so a teacher learns one set of controls: the printed question as a card beside the tool's card,
 * always in colour, with Set up on the tool card's heading; the way back is the Display ribbon's Back (Tim, 9 Dec 2026). Step back and Next step are pinned to the foot of the tool's
 * card, with a dot a step, and − and + zoom it.
 * - The tool is drawn at a fixed size and scaled to its card, and its ink is measured in the same units, so the ink
 *   stays on the same line or face at any zoom and on any screen.
 * - What the class has seen (the step, the net, the setup) is a `LiveView`: Present keeps it with the class's ink.
 * - Set up only changes the address's own named values (m, c, from, to, ymin, ymax; the net), so the address always
 *   opens what is on the board.
 * - Each tool is a `BoardTool` in its own folder (boardTool.ts, boardTools.ts); the board never names a tool.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { AnnotationLayer, type AnnotationSettings } from "../bank/AnnotationLayer";
import type { Stroke } from "../bank/annotations";
import { BOARD_TOOLS } from "./boardTools";
import type { BoardTool } from "./boardTool";
import { ASK_MAX, liveStateHref, readLiveState, startSetup, type BoardState, type BoardToolId } from "./liveLinks";
import type { LiveFrame } from "./liveFrame";
import "./live.css";

/**
 * What the class has seen on a live tool: its address (the setup) and its step, under the tool's id
 * (`{ href, graph: {…} }`), as Present saves it with the class's ink.
 */
export type LiveView = { href: string } & Partial<Record<BoardToolId, unknown>>;

const ZOOMS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.25, 1.5, 1.75, 2];

/** What a board can show: a game is a page of its own, never on a board, so its address opens the nets. */
const stateOf = (href: string): BoardState => {
  const u = new URL(href, "https://mathsdock.co.uk/live-tools");
  const s = readLiveState({ search: u.search, hash: u.hash });
  return "setup" in s ? s : startSetup("nets");
};
/** The board works through the tool's contract only (boardTool.ts), whichever tool it is. */
const toolOf = (s: BoardState) => BOARD_TOOLS[s.tool] as BoardTool<unknown, unknown>;

type Props = {
  /** The section's heading, or the tool's name. */
  title: string;
  /** The address the lesson links to. */
  url: string;
  /** What the class saw last time, if anything. */
  saved?: LiveView;
  onView?: (v: LiveView) => void;
  /** The printed question, beside the tool. */
  question?: { title: string; from?: string; body: ReactNode };
  /** The class's ink on the tool; none on the Live tools page, which has no pen. */
  ink?: { strokes: Stroke[]; onCommit: (s: Stroke[]) => void; active: boolean; /** Drawing, not the Move hand: the ink takes the board's taps. */ drawing: boolean; settings: AnnotationSettings };
  /** Where the board sits: over Present (`overlay`) or in the Live tools page. */
  inPage?: boolean;
  cursor?: string;
  tint?: string;
};

export function LiveBoard({ title, url, saved, onView, question, ink, inPage = false, cursor, tint }: Props) {
  const [state, setState] = useState<BoardState>(() => stateOf(saved?.href ?? url));
  const tool = toolOf(state);
  const [view, setView] = useState<unknown>(() => tool.startView(state.setup, saved?.[state.tool]));
  /** The predict question on show (it never shows by itself: rule 6). */
  const [asking, setAsking] = useState(false);
  const [setup, setSetup] = useState(false);
  const [zoom, setZoom] = useState(1);
  /** What the lesson's link opens: its nets lead the picker, so the board's link to the page is plain. */
  const origin = useMemo(() => stateOf(url), [url]);

  const href = liveStateHref(state);
  const report = useRef(onView);
  report.current = onView;
  useEffect(() => {
    report.current?.({ href, [state.tool]: tool.saveView ? tool.saveView(view) : view });
  }, [href, view, state.tool, tool]);

  const ask = state.ask;
  /** A new setup from Set up (or the tool itself): what the class has seen is kept where it still fits. */
  const changeSetup = (next: unknown, nextView?: unknown) => {
    const before = state.setup;
    setState((st) => ({ ...st, setup: next }) as BoardState);
    setView((v: unknown) => (nextView !== undefined ? nextView : tool.keepView(next, before, v)));
  };
  const changeAsk = (a: string) => {
    const clean = a.slice(0, ASK_MAX);
    setState((st) => {
      const rest = { ...st };
      delete rest.ask;
      return clean.trim() ? { ...rest, ask: clean } : rest;
    });
    if (!clean.trim()) setAsking(false);
  };

  // The board's steps follow the keys a presenter's clicker sends: the arrows and Page Up and Down. Space stays with
  // the clock and with a focused button; the pen rail keeps its own arrows. On the Live tools page the board takes
  // keys only while it has focus, so the page still scrolls.
  const steps = useRef<LiveFrame["steps"] | null>(null);
  const stepKey = useCallback((e: KeyboardEvent | ReactKeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t?.closest("input, select, textarea, [contenteditable='true'], .qb-annotate-bar") || e.ctrlKey || e.metaKey || e.altKey) return;
    const go = e.key === "ArrowRight" || e.key === "PageDown" ? 1 : e.key === "ArrowLeft" || e.key === "PageUp" ? -1 : 0;
    if (!go || !steps.current) return;
    e.preventDefault();
    e.stopPropagation();
    if (go > 0) steps.current.next(); else steps.current.back();
  }, []);
  useEffect(() => {
    if (inPage) return;
    window.addEventListener("keydown", stepKey, true);
    return () => window.removeEventListener("keydown", stepKey, true);
  }, [inPage, stepKey]);

  // Set up closes on a click anywhere else, as the ribbon's cards do.
  const setupBox = useRef<HTMLDivElement>(null);
  const setupButtonRef = useRef<HTMLButtonElement>(null);
  /** After a choice, focus goes back to the button, so the clicker's keys still reach the board. */
  const closeSetup = () => { setSetup(false); requestAnimationFrame(() => setupButtonRef.current?.focus()); };
  useEffect(() => {
    if (!setup) return;
    const away = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (setupBox.current?.contains(t) || t.closest("[data-popup='setup']")) return;
      setSetup(false);
    };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [setup]);

  const card = (frame: LiveFrame) => {
    steps.current = frame.steps;
    const setupButton = <button ref={setupButtonRef} type="button" className={`present-model-button${setup ? " is-on" : ""}`} data-popup="setup" aria-expanded={setup} onClick={() => setSetup(!setup)}>{tool.setupLabel ?? "Set up"}</button>;
    const askButton = ask?.trim() ? <button type="button" className={`present-model-button${asking ? " is-on" : ""}`} aria-pressed={asking} onClick={() => setAsking(!asking)}>Predict</button> : null;
    return <ToolCard frame={frame} zoom={zoom} setZoom={setZoom} ink={ink} tint={tint} setup={<>{askButton}{setupButton}</>} ask={asking && ask?.trim() ? ask : undefined} />;
  };
  const { Tool, Setup } = tool;

  return (
    <div className={`present-model present-live-board is-colour${inPage ? " is-in-page" : ""}`} style={{ cursor }} role="region" onKeyDown={inPage ? stepKey : undefined} aria-label={`Live tool: ${title}`}>
      <div className="present-model-sheet">
        {setup && <div ref={setupBox} className={`live-setup${tool.wideSetup ? " is-nets" : ""}`} role="group" aria-label={tool.setupLabel ?? "Set up"}>
          <Setup setup={state.setup} view={view} onView={setView} onSetup={changeSetup} lesson={question && origin.tool === state.tool ? origin.setup : null} close={closeSetup} />
          <AskField ask={ask ?? ""} onAsk={changeAsk} />
        </div>}
        <div className={`present-model-cards is-live${question ? "" : " is-alone"}`}>
          {question && <section className="present-model-card">
            <div className="present-model-card-head"><h3>{question.title}</h3>{question.from && <span className="present-model-from">{question.from}</span>}</div>
            <div className="present-model-bodywrap"><div className="present-model-body live-question">{question.body}</div></div>
          </section>}
          <Tool setup={state.setup} view={view} onView={setView} onSetup={(next) => changeSetup(next)}>{card}</Tool>
        </div>
      </div>
    </div>
  );
}

/** The tool's card: its drawing scaled to fit (then zoomed), the class's ink over it, and the steps at its foot. */
function ToolCard({ frame, zoom, setZoom, ink, tint, setup, ask }: { frame: LiveFrame; zoom: number; setZoom: (z: number) => void; ink: Props["ink"]; tint?: string; setup: ReactNode; ask?: string }) {
  const body = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 1, height: 1 });
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const measure = () => setRoom({ width: Math.max(1, el.clientWidth), height: Math.max(1, el.clientHeight) });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { w, h } = frame.size;
  const fit = Math.min(room.width / w, room.height / h);
  const scale = fit * zoom;
  const zi = ZOOMS.indexOf(zoom);
  const { steps } = frame;
  const dots = useMemo(() => Array.from({ length: steps.count }, (_, i) => i), [steps.count]);
  const zoomTo = useCallback((z: number) => setZoom(z), [setZoom]);
  return (
    <section className="present-model-card is-live">
      <div className="present-model-card-head"><h3>Live tool</h3><span className="present-launch-gap" />{frame.head}{setup}</div>
      {ask && <p className="live-ask" role="note"><span>Predict</span>{ask}</p>}
      <div className="present-model-bodywrap">
        <div ref={body} className="present-model-body live-body">
          <div className="live-scaled" style={{ width: w * scale, height: h * scale }}>
            <div className="live-stage" style={{ width: w, height: h, transform: `scale(${scale})` }}>{frame.stage}</div>
            {tint && <div className="qb-coloured-overlay" aria-hidden="true" style={{ backgroundColor: tint }} />}
            {ink && <div className="present-model-ink" style={{ pointerEvents: ink.drawing ? "auto" : "none" }}>
              <AnnotationLayer strokes={ink.strokes} width={w} height={h} scale={scale} active={ink.active && ink.drawing} settings={ink.settings} onCommit={ink.onCommit} />
            </div>}
          </div>
        </div>
      </div>
      <div className="present-model-foot">
        <button type="button" className="present-model-button" disabled={steps.at === 0} onClick={steps.back}>Step back</button>
        <button type="button" className="present-model-button is-solid" disabled={steps.at >= steps.count} onClick={steps.next}>{steps.nextName}</button>
        <span className="present-model-dots" role="img" aria-label={steps.at === 0 ? "Not started" : `Step ${steps.at} of ${steps.count}`}>{dots.map((i) => <i key={i} className={i < steps.at ? "is-on" : undefined} />)}</span>
        {steps.extra}
        <span className="present-launch-gap" />
        <span className="present-model-zoom" role="group" aria-label="Zoom">
          <button type="button" className="present-model-button is-icon" aria-label="Zoom out" title="Zoom out" disabled={zi <= 0} onClick={() => zoomTo(ZOOMS[zi - 1])}><ZoomOut size={20} aria-hidden="true" /></button>
          <button type="button" className="present-model-button is-icon" aria-label="Zoom in" title="Zoom in" disabled={zi >= ZOOMS.length - 1} onClick={() => zoomTo(ZOOMS[zi + 1])}><ZoomIn size={20} aria-hidden="true" /></button>
        </span>
      </div>
    </section>
  );
}

/**
 * The predict question (Tim, 18 Dec 2026): one sentence the teacher writes for the class, such as "What happens to the
 * curve when a is negative?". Pupils write their prediction on whiteboards before the teacher moves the tool. It goes
 * in the address, so the link in a lesson carries it; the board shows it only when the teacher taps Predict.
 */
function AskField({ ask, onAsk }: { ask: string; onAsk: (a: string) => void }) {
  return <label className="live-setup-ask">Predict question<textarea rows={2} maxLength={ASK_MAX} value={ask} placeholder="What will happen when…?" onChange={(e) => onAsk(e.target.value)} /></label>;
}
