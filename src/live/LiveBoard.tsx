/**
 * A live tool in front of the class (Tim, 9 December 2026; docs/tools/LIVE-TOOLS.md "On the board"). It is laid out
 * like the Model board, so a teacher learns one set of controls: the section's heading with Colour, Set up and the exit,
 * then the printed question as a card beside the tool's card. Back and Next step are pinned to the foot of the tool's
 * card, with a dot a step, and − and + zoom it.
 * - The tool is drawn at a fixed size and scaled to its card, and its ink is measured in the same units, so the ink
 *   stays on the same line or face at any zoom and on any screen.
 * - What the class has seen (the step, the net, the setup) is a `LiveView`: Present keeps it with the class's ink.
 * - Set up only changes the address's own named values (m, c, from, to, ymin, ymax; the net), so the address always
 *   opens what is on the board.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { LogOut, ZoomIn, ZoomOut } from "lucide-react";
import { AnnotationLayer, type AnnotationSettings } from "../bank/AnnotationLayer";
import type { Stroke } from "../bank/annotations";
import { CUBE_NET_NAMES, makeNet, type Envelope } from "../../packages/net-core/src/index";
import { LiveGraph } from "./graph/LiveGraph";
import { axesFor, fitGraphView, readSetup, type GraphSetup, type GraphView } from "./graph/liveGraph";
import { LiveNets } from "./nets/LiveNets";
import { fitNetsView, netsStart, type NetsView } from "./nets/netsView";
import { liveStateHref, oneSquare, readLiveState, type LiveState } from "./liveLinks";
import type { LiveFrame } from "./liveFrame";
import "./live.css";

/** What the class has seen on a live tool: its address (the setup) and its step. */
export type LiveView = { href: string; graph?: GraphView; nets?: NetsView };

const ZOOMS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.25, 1.5, 1.75, 2];
/** Shared with the Model board: one Colour setting for the board. */
const COLOUR_KEY = "present-model-colour";
const colourPreference = () => { try { return localStorage.getItem(COLOUR_KEY) !== "off"; } catch { return true; } };

const stateOf = (href: string): LiveState => {
  const u = new URL(href, "https://mathsdock.co.uk/live-tools");
  return readLiveState({ search: u.search, hash: u.hash });
};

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
  /** The way back (the lesson's page, or Live tools); none on the Live tools page itself. */
  exitLabel?: string;
  onClose?: () => void;
  /** The class's ink on the tool; none on the Live tools page, which has no pen. */
  ink?: { strokes: Stroke[]; onCommit: (s: Stroke[]) => void; active: boolean; /** Drawing, not the Move hand: the ink takes the board's taps. */ drawing: boolean; settings: AnnotationSettings };
  /** Where the board sits: over Present (`overlay`) or in the Live tools page. */
  inPage?: boolean;
  cursor?: string;
  tint?: string;
};

export function LiveBoard({ title, url, saved, onView, question, exitLabel, onClose, ink, inPage = false, cursor, tint }: Props) {
  const [state, setState] = useState<LiveState>(() => stateOf(saved?.href ?? url));
  const [graph, setGraph] = useState<GraphView>(() => (state.tool === "graph" ? fitGraphView(state.setup, saved?.graph) : fitGraphView(readSetup(new URLSearchParams()), null)));
  const [nets, setNets] = useState<NetsView>(() => fitNetsView(saved?.nets, state.tool === "nets" ? state.envelope.document.nets.length : 1));
  const [build, setBuild] = useState(false);
  const [colour, setColour] = useState(colourPreference);
  useEffect(() => { try { localStorage.setItem(COLOUR_KEY, colour ? "on" : "off"); } catch { /* A device preference only. */ } }, [colour]);
  const [setup, setSetup] = useState(false);
  const [zoom, setZoom] = useState(1);

  const href = liveStateHref(state);
  const report = useRef(onView);
  report.current = onView;
  useEffect(() => { report.current?.({ href, ...(state.tool === "graph" ? { graph } : { nets }) }); }, [href, graph, nets, state.tool]);

  const changeGraph = (s: GraphSetup) => {
    const before = state.tool === "graph" ? state.setup.from : s.from;
    setState({ tool: "graph", setup: s });
    setGraph((v) => fitGraphView(s, v, before));
  };
  const changeNets = (e: Envelope, fresh = false) => { setState({ tool: "nets", envelope: e }); if (fresh) setNets((v) => netsStart(v.net)); };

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
    return <ToolCard frame={frame} zoom={zoom} setZoom={setZoom} ink={ink} tint={tint} />;
  };

  return (
    <div className={`present-model present-live-board${colour ? " is-colour" : ""}${inPage ? " is-in-page" : ""}`} style={{ cursor }} role={inPage ? "region" : "dialog"} onKeyDown={inPage ? stepKey : undefined} aria-modal={inPage ? undefined : true} aria-label={`Live tool: ${title}`}>
      <div className="present-model-sheet">
        <div className="present-model-head">
          <h2>{title}</h2>
          <span className="present-launch-gap" />
          <button type="button" className="present-model-button" aria-pressed={colour} onClick={() => setColour(!colour)}>{colour ? "Colour on" : "Colour off"}</button>
          <button type="button" className={`present-model-button${setup ? " is-on" : ""}`} data-popup="setup" aria-expanded={setup} onClick={() => setSetup(!setup)}>Set up</button>
          {exitLabel && onClose && <button type="button" className="present-model-button is-exit" onClick={onClose} title={`${exitLabel} · Esc`}><LogOut size={18} aria-hidden="true" />{exitLabel}</button>}
          {setup && <div ref={setupBox} className="live-setup" role="group" aria-label="Set up">
            {state.tool === "graph" ? <GraphSetupCard setup={state.setup} onSetup={changeGraph} /> : <NetsSetupCard envelope={state.envelope} netIndex={nets.net} build={build} setBuild={setBuild} onEnvelope={changeNets} />}
          </div>}
        </div>
        <div className={`present-model-cards is-live${question ? "" : " is-alone"}`}>
          {question && <section className="present-model-card">
            <div className="present-model-card-head"><h3>{question.title}</h3>{question.from && <span className="present-model-from">{question.from}</span>}</div>
            <div className="present-model-bodywrap"><div className="present-model-body live-question">{question.body}</div></div>
          </section>}
          {state.tool === "graph"
            ? <LiveGraph setup={state.setup} view={graph} onView={setGraph}>{card}</LiveGraph>
            : <LiveNets envelope={state.envelope} view={nets} onView={setNets} build={build} onEnvelope={(e) => changeNets(e)}>{card}</LiveNets>}
        </div>
      </div>
    </div>
  );
}

/** The tool's card: its drawing scaled to fit (then zoomed), the class's ink over it, and the steps at its foot. */
function ToolCard({ frame, zoom, setZoom, ink, tint }: { frame: LiveFrame; zoom: number; setZoom: (z: number) => void; ink: Props["ink"]; tint?: string }) {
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
      <div className="present-model-card-head"><h3>Live tool</h3>{frame.head && <><span className="present-launch-gap" />{frame.head}</>}</div>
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
        <button type="button" className="present-model-button" disabled={steps.at === 0} onClick={steps.back}>Back</button>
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

function GraphSetupCard({ setup, onSetup }: { setup: GraphSetup; onSetup: (s: GraphSetup) => void }) {
  // A box being cleared to type a new number is empty, not 0: the table waits for a whole number.
  const table = (from: number, to: number) => {
    if (!Number.isInteger(from) || !Number.isInteger(to) || to <= from || from < -8 || to > 8) return;
    onSetup({ ...setup, from, to });
  };
  const num = (v: string) => (v.trim() === "" ? NaN : +v);
  return <>
    <label className="live-setup-row"><i>m</i><input type="range" min={-5} max={5} step={0.5} value={setup.m} onChange={(e) => onSetup({ ...setup, m: +e.target.value })} /><output>{String(setup.m).replace("-", "−")}</output></label>
    <label className="live-setup-row"><i>c</i><input type="range" min={-10} max={10} step={1} value={setup.c} onChange={(e) => onSetup({ ...setup, c: +e.target.value })} /><output>{String(setup.c).replace("-", "−")}</output></label>
    <div className="live-setup-row">
      <label>Table from <input type="number" min={-8} max={setup.to - 1} defaultValue={setup.from} key={`f${setup.from}`} onChange={(e) => table(num(e.target.value), setup.to)} /></label>
      <label>to <input type="number" min={setup.from + 1} max={8} defaultValue={setup.to} key={`t${setup.to}`} onChange={(e) => table(setup.from, num(e.target.value))} /></label>
    </div>
    <button type="button" onClick={() => onSetup({ ...setup, ...axesFor(setup) })}>Fit the y-axis</button>
  </>;
}

function NetsSetupCard({ envelope, netIndex, build, setBuild, onEnvelope }: { envelope: Envelope; netIndex: number; build: boolean; setBuild: (b: boolean) => void; onEnvelope: (e: Envelope, fresh?: boolean) => void }) {
  const net = envelope.document.nets[netIndex] ?? envelope.document.nets[0];
  return <>
    <label className="live-setup-row">Net
      <select value="" onChange={(e) => {
        const v = e.target.value;
        if (!v) return;
        setBuild(false);
        onEnvelope(v === "cuboid" ? makeNet(envelope, net.id, { type: "cuboid", length: 3, width: 1, height: 2 }) : makeNet(envelope, net.id, { type: "cube", net: +v, side: 1 }), true);
      }}>
        <option value="">Choose a net…</option>
        <optgroup label="Cube">{CUBE_NET_NAMES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</optgroup>
        <option value="cuboid">Cuboid</option>
      </select>
    </label>
    <button type="button" aria-pressed={build} onClick={() => setBuild(!build)}>Build your own</button>
    {build && <button type="button" onClick={() => onEnvelope(oneSquare(envelope, netIndex), true)}>Start from one square</button>}
  </>;
}
