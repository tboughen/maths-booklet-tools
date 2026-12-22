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
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { AnnotationLayer, type AnnotationSettings } from "../bank/AnnotationLayer";
import type { Stroke } from "../bank/annotations";
import { addSquare, CUBE_NET_NAMES, makeNet, type Envelope } from "../../packages/net-core/src/index";
import { LiveGraph } from "./graph/LiveGraph";
import { axesFor, fitGraphView, readSetup, type GraphSetup, type GraphView } from "./graph/liveGraph";
import { LiveNets } from "./nets/LiveNets";
import { LiveQuad } from "./quad/LiveQuad";
import { fitQuadView, quadAxesFor, readQuad, A_RANGE, B_RANGE, QC_RANGE, type QuadSetup, type QuadView } from "./quad/liveQuad";
import { LiveChance } from "./chance/LiveChance";
import { BATCHES, chanceStart, fewerSections, fitChanceView, type ChanceSetup, type ChanceView } from "./chance/liveChance";
import { fitNetsView, netsStart, type NetsView } from "./nets/netsView";
import { ASK_MAX, liveStateHref, oneSquare, readLiveState, startNet, type LiveState } from "./liveLinks";
import type { LiveFrame } from "./liveFrame";
import "./live.css";

/** What the class has seen on a live tool: its address (the setup) and its step. */
export type LiveView = { href: string; graph?: GraphView; nets?: NetsView; quad?: QuadView; chance?: ChanceView };

const ZOOMS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.25, 1.5, 1.75, 2];

/** What a board can show: the escape room is a page of its own, never on a board. */
type BoardState = Exclude<LiveState, { tool: "escape" } | { tool: "frost" }>;
const stateOf = (href: string): BoardState => {
  const u = new URL(href, "https://mathsdock.co.uk/live-tools");
  const s = readLiveState({ search: u.search, hash: u.hash });
  return s.tool === "escape" || s.tool === "frost" ? { tool: "nets", envelope: startNet() } : s;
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
  /** The class's ink on the tool; none on the Live tools page, which has no pen. */
  ink?: { strokes: Stroke[]; onCommit: (s: Stroke[]) => void; active: boolean; /** Drawing, not the Move hand: the ink takes the board's taps. */ drawing: boolean; settings: AnnotationSettings };
  /** Where the board sits: over Present (`overlay`) or in the Live tools page. */
  inPage?: boolean;
  cursor?: string;
  tint?: string;
};

export function LiveBoard({ title, url, saved, onView, question, ink, inPage = false, cursor, tint }: Props) {
  const [state, setState] = useState<BoardState>(() => stateOf(saved?.href ?? url));
  const [graph, setGraph] = useState<GraphView>(() => (state.tool === "graph" ? fitGraphView(state.setup, saved?.graph) : fitGraphView(readSetup(new URLSearchParams()), null)));
  const [nets, setNets] = useState<NetsView>(() => fitNetsView(saved?.nets, state.tool === "nets" ? state.envelope.document.nets.length : 1));
  const [quad, setQuad] = useState<QuadView>(() => fitQuadView(state.tool === "quad" ? state.setup : readQuad(new URLSearchParams()), state.tool === "quad" ? saved?.quad : null));
  const [chance, setChance] = useState<ChanceView>(() => (state.tool === "chance" ? fitChanceView(saved?.chance) : chanceStart()));
  /** The predict question on show (it never shows by itself: rule 6). */
  const [asking, setAsking] = useState(false);
  const [build, setBuild] = useState(false);
  const [setup, setSetup] = useState(false);
  const [zoom, setZoom] = useState(1);
  /** What the lesson's link opens: its nets lead the picker, so the board's link to the page is plain. */
  const origin = useMemo(() => stateOf(url), [url]);

  const href = liveStateHref(state);
  const report = useRef(onView);
  report.current = onView;
  useEffect(() => {
    report.current?.({ href, ...(state.tool === "graph" ? { graph } : state.tool === "quad" ? { quad } : state.tool === "chance" ? { chance } : { nets }) });
  }, [href, graph, nets, quad, chance, state.tool]);

  const ask = state.ask;
  const keepAsk = ask ? { ask } : {};
  const changeGraph = (s: GraphSetup) => {
    const before = state.tool === "graph" ? state.setup.from : s.from;
    setState({ tool: "graph", setup: s, ...keepAsk });
    setGraph((v) => fitGraphView(s, v, before));
  };
  const changeQuad = (s: QuadSetup) => {
    const old = state.tool === "quad" ? state.setup : s;
    setState({ tool: "quad", setup: s, ...keepAsk });
    setQuad((v) => fitQuadView(s, v, old.from, old));
  };
  /** A new object, event or seed is a new experiment: its trials start again. */
  const changeChance = (s: ChanceSetup) => {
    setState({ tool: "chance", setup: s, ...keepAsk });
    setChance(chanceStart());
  };
  const changeNets = (e: Envelope, fresh = false) => { setState({ tool: "nets", envelope: e, ...keepAsk }); if (fresh) setNets((v) => netsStart(v.net)); };
  const changeAsk = (a: string) => {
    const clean = a.slice(0, ASK_MAX);
    setState((st) => {
      const rest = { ...st } as BoardState & { ask?: string };
      delete rest.ask;
      return (clean.trim() ? { ...rest, ask: clean } : rest) as BoardState;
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
    const setupButton = <button ref={setupButtonRef} type="button" className={`present-model-button${setup ? " is-on" : ""}`} data-popup="setup" aria-expanded={setup} onClick={() => setSetup(!setup)}>{state.tool === "nets" ? "Choose net" : "Set up"}</button>;
    const askButton = ask?.trim() ? <button type="button" className={`present-model-button${asking ? " is-on" : ""}`} aria-pressed={asking} onClick={() => setAsking(!asking)}>Predict</button> : null;
    return <ToolCard frame={frame} zoom={zoom} setZoom={setZoom} ink={ink} tint={tint} setup={<>{askButton}{setupButton}</>} ask={asking && ask?.trim() ? ask : undefined} />;
  };

  return (
    <div className={`present-model present-live-board is-colour${inPage ? " is-in-page" : ""}`} style={{ cursor }} role="region" onKeyDown={inPage ? stepKey : undefined} aria-label={`Live tool: ${title}`}>
      <div className="present-model-sheet">
        {setup && <div ref={setupBox} className={`live-setup${state.tool === "nets" ? " is-nets" : ""}`} role="group" aria-label={state.tool === "nets" ? "Choose net" : "Set up"}>
          {state.tool === "graph" ? <GraphSetupCard setup={state.setup} onSetup={changeGraph} /> : state.tool === "quad" ? <QuadSetupCard setup={state.setup} onSetup={changeQuad} /> : state.tool === "chance" ? <ChanceSetupCard setup={state.setup} onSetup={changeChance} /> : <NetsPicker envelope={state.envelope} netIndex={nets.net} lesson={question && origin.tool === "nets" ? origin.envelope : null} build={build}
            onPick={(e, net = 0, drawing = false) => { setBuild(drawing); changeNets(e); setNets(netsStart(net)); closeSetup(); }} onBuild={(b) => { setBuild(b); closeSetup(); }} />}
          <AskField ask={ask ?? ""} onAsk={changeAsk} />
        </div>}
        <div className={`present-model-cards is-live${question ? "" : " is-alone"}`}>
          {question && <section className="present-model-card">
            <div className="present-model-card-head"><h3>{question.title}</h3>{question.from && <span className="present-model-from">{question.from}</span>}</div>
            <div className="present-model-bodywrap"><div className="present-model-body live-question">{question.body}</div></div>
          </section>}
          {state.tool === "graph"
            ? <LiveGraph setup={state.setup} view={graph} onView={setGraph}>{card}</LiveGraph>
            : state.tool === "quad"
            ? <LiveQuad setup={state.setup} view={quad} onView={setQuad}>{card}</LiveQuad>
            : state.tool === "chance"
            ? <LiveChance setup={state.setup} view={chance} onView={setChance}>{card}</LiveChance>
            : <LiveNets envelope={state.envelope} view={nets} onView={setNets} build={build} onEnvelope={(e) => changeNets(e)}>{card}</LiveNets>}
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

/**
 * The predict question (Tim, 18 Dec 2026): one sentence the teacher writes for the class, such as "What happens to the
 * curve when a is negative?". Pupils write their prediction on whiteboards before the teacher moves the tool. It goes
 * in the address, so the link in a lesson carries it; the board shows it only when the teacher taps Predict.
 */
function AskField({ ask, onAsk }: { ask: string; onAsk: (a: string) => void }) {
  return <label className="live-setup-ask">Predict question<textarea rows={2} maxLength={ASK_MAX} value={ask} placeholder="What will happen when…?" onChange={(e) => onAsk(e.target.value)} /></label>;
}

/** Signed numbers on a slider's readout, with a true minus sign. */
const signed = (v: number) => String(v).replace("-", "−");

function QuadSetupCard({ setup, onSetup }: { setup: QuadSetup; onSetup: (s: QuadSetup) => void }) {
  const table = (from: number, to: number) => {
    if (!Number.isInteger(from) || !Number.isInteger(to) || to <= from || from < -8 || to > 8) return;
    onSetup({ ...setup, from, to });
  };
  const num = (v: string) => (v.trim() === "" ? NaN : +v);
  // a is never 0: the slider steps over it, so a quadratic stays a quadratic.
  const setA = (v: number) => onSetup({ ...setup, a: v === 0 ? (setup.a > 0 ? -1 : 1) : v });
  return <>
    <label className="live-setup-row"><i>a</i><input type="range" min={A_RANGE.min} max={A_RANGE.max} step={1} value={setup.a} onChange={(e) => setA(+e.target.value)} /><output>{signed(setup.a)}</output></label>
    <label className="live-setup-row"><i>b</i><input type="range" min={B_RANGE.min} max={B_RANGE.max} step={1} value={setup.b} onChange={(e) => onSetup({ ...setup, b: +e.target.value })} /><output>{signed(setup.b)}</output></label>
    <label className="live-setup-row"><i>c</i><input type="range" min={QC_RANGE.min} max={QC_RANGE.max} step={1} value={setup.c} onChange={(e) => onSetup({ ...setup, c: +e.target.value })} /><output>{signed(setup.c)}</output></label>
    <div className="live-setup-row">
      <label>Table from <input type="number" min={-8} max={setup.to - 1} defaultValue={setup.from} key={`f${setup.from}`} onChange={(e) => table(num(e.target.value), setup.to)} /></label>
      <label>to <input type="number" min={setup.from + 1} max={8} defaultValue={setup.to} key={`t${setup.to}`} onChange={(e) => table(setup.from, num(e.target.value))} /></label>
    </div>
    <button type="button" onClick={() => onSetup({ ...setup, ...quadAxesFor(setup) })}>Fit the y-axis</button>
  </>;
}

const DICE_EVENTS: { label: string; hit: number[] }[] = [
  { label: "A 6", hit: [6] }, { label: "An even number", hit: [2, 4, 6] }, { label: "1 or 2", hit: [1, 2] }, { label: "More than 4", hit: [5, 6] },
];
function ChanceSetupCard({ setup, onSetup }: { setup: ChanceSetup; onSetup: (s: ChanceSetup) => void }) {
  const max = setup.obj === "dice" ? 6 : setup.n;
  const toggleHit = (h: number) => {
    const hit = setup.hit.includes(h) ? setup.hit.filter((x) => x !== h) : [...setup.hit, h].sort((a, b) => a - b);
    if (hit.length && hit.length < max) onSetup({ ...setup, hit });
  };
  const obj = (o: ChanceSetup["obj"]) => onSetup({ ...setup, obj: o, hit: o === "dice" ? [6] : [1] });
  return <>
    <div className="live-setup-row" role="group" aria-label="Object">
      {(["dice", "spinner", "bag"] as const).map((o) => <button key={o} type="button" aria-pressed={setup.obj === o} onClick={() => obj(o)}>{o === "dice" ? "Dice" : o === "spinner" ? "Spinner" : "Bag"}</button>)}
    </div>
    {setup.obj === "dice" && <label className="live-setup-row">Success
      <select value={DICE_EVENTS.findIndex((d) => d.hit.join() === setup.hit.join())} onChange={(e) => onSetup({ ...setup, hit: DICE_EVENTS[+e.target.value].hit })}>
        {DICE_EVENTS.findIndex((d) => d.hit.join() === setup.hit.join()) < 0 && <option value={-1}>{setup.hit.join(", ")}</option>}
        {DICE_EVENTS.map((d, i) => <option key={d.label} value={i}>{d.label}</option>)}
      </select>
    </label>}
    {setup.obj === "spinner" && <>
      <label className="live-setup-row">Sections<input type="range" min={2} max={8} step={1} value={setup.n} onChange={(e) => onSetup({ ...setup, n: +e.target.value, hit: fewerSections(setup.hit, +e.target.value) })} /><output>{setup.n}</output></label>
      <div className="live-setup-row" role="group" aria-label="Sections that count">
        {Array.from({ length: setup.n }, (_, i) => i + 1).map((h) => <button key={h} type="button" aria-pressed={setup.hit.includes(h)} onClick={() => toggleHit(h)}>{h}</button>)}
      </div>
    </>}
    {setup.obj === "bag" && <>
      <label className="live-setup-row">Red<input type="range" min={1} max={10} step={1} value={setup.red} onChange={(e) => onSetup({ ...setup, red: +e.target.value })} /><output>{setup.red}</output></label>
      <label className="live-setup-row">Blue<input type="range" min={1} max={10} step={1} value={setup.blue} onChange={(e) => onSetup({ ...setup, blue: +e.target.value })} /><output>{setup.blue}</output></label>
    </>}
    <label className="live-setup-row">Trials a step
      <select value={setup.batch} onChange={(e) => onSetup({ ...setup, batch: +e.target.value })}>{BATCHES.map((b) => <option key={b} value={b}>{b}</option>)}</select>
    </label>
    <label className="live-setup-row">Biased: real probability
      <input type="number" min={0.01} max={0.99} step={0.01} placeholder="fair" defaultValue={setup.p ?? ""}
        onChange={(e) => { const v = e.target.value.trim() === "" ? undefined : +e.target.value; if (v === undefined) { const fair = { ...setup }; delete fair.p; onSetup(fair); } else if (v > 0 && v < 1) onSetup({ ...setup, p: Math.round(v * 100) / 100 }); }} />
    </label>
    <button type="button" onClick={() => onSetup({ ...setup, seed: 1 + Math.floor(Math.random() * 999999) })}>New results</button>
  </>;
}

/**
 * Nets that are not nets of a cube, for "will it fold?": each folds on the board until two faces meet, so the class
 * sees it fail (review USE-08). A 2 by 3 block was dropped: every hinge sits in a loop, so it never folded at all.
 */
const NOT_NETS: [number, number][][] = [
  [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [3, 1]],
  [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1]],
];
/** Where each not-net goes among the twelve cube-net pictures, so nothing on the board sorts them for the class. */
const NOT_NET_PLACES = [2, 6, 10];

/** One net of an envelope drawn small, from its faces' corners, so every kind of net has a picture. */
function NetPicture({ envelope, index }: { envelope: Envelope; index: number }) {
  const faces = (envelope.document.nets[index] ?? envelope.document.nets[0]).faces.filter((f) => f.show === "show");
  const pts = faces.flatMap((f) => f.points);
  if (!pts.length) return <svg viewBox="0 0 80 56" aria-hidden="true" />;
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs),
    y0 = Math.min(...ys),
    w = Math.max(...xs) - x0 || 1,
    h = Math.max(...ys) - y0 || 1;
  const u = Math.min(76 / w, 52 / h),
    ox = (80 - w * u) / 2,
    oy = (56 - h * u) / 2;
  return (
    <svg viewBox="0 0 80 56" aria-hidden="true">
      {faces.map((f) => <polygon key={f.id} points={f.points.map(([x, y]) => `${(ox + (x - x0) * u).toFixed(1)},${(oy + (y - y0) * u).toFixed(1)}`).join(" ")} />)}
    </svg>
  );
}

function cellsNet(e: Envelope, netIndex: number, cells: readonly (readonly [number, number])[]): Envelope {
  let n = oneSquare(e, netIndex);
  const id = n.document.nets[netIndex].id;
  for (const [x, y] of cells.slice(1)) n = addSquare(n, id, 1 + x - cells[0][0], 1 + y - cells[0][1]);
  return n;
}

/**
 * Choose net (Tim, 12 Dec 2026: the old Set up was "quite obtuse"): pictures, never names. A lesson's own nets come
 * first, then one numbered set: the eleven cube nets and a cuboid with some that are not nets mixed in, and drawing one
 * from a single square. The picker opens on the board, so it never says which are nets (review USE-08): no headings,
 * no names under the pictures and no colour for the not-nets. Only the buttons' accessible names say what each is.
 */
function NetsPicker({ envelope, netIndex, lesson, build, onPick, onBuild }: { envelope: Envelope; netIndex: number; lesson: Envelope | null; build: boolean; onPick: (e: Envelope, net?: number, drawing?: boolean) => void; onBuild: (b: boolean) => void }) {
  const at = envelope.document.nets[netIndex] ? netIndex : 0;
  const id = envelope.document.nets[at].id;
  const presets = useMemo(
    () => [
      ...CUBE_NET_NAMES.map((name, i) => ({ name, e: makeNet(envelope, id, { type: "cube", net: i + 1, side: 1 }) })),
      { name: "Cuboid", e: makeNet(envelope, id, { type: "cuboid", length: 3, width: 1, height: 2 }) },
    ],
    [envelope, id],
  );
  const notNets = useMemo(() => NOT_NETS.flatMap((c) => {
    try {
      return [cellsNet(envelope, at, c)];
    } catch {
      return [];
    }
  }), [envelope, at]);
  const mixed = useMemo(() => {
    const out: { key: string; name: string; e: Envelope }[] = presets.map((o) => ({ key: o.name, name: o.name, e: o.e }));
    notNets.forEach((e, i) => out.splice(Math.min(NOT_NET_PLACES[i] ?? out.length, out.length), 0, { key: `not${i}`, name: `Not a net ${i + 1}`, e }));
    return out;
  }, [presets, notNets]);
  const pick = (key: string, label: string, name: string, e: Envelope, index: number, onClick: () => void) => (
    <button key={key} type="button" className="live-pick" aria-label={name} onClick={onClick}>
      <NetPicture envelope={e} index={index} />
      <small>{label}</small>
    </button>
  );
  return <>
    {lesson && <>
      <h4>This question</h4>
      <div className="live-picks">{lesson.document.nets.map((n, i) => pick(n.id, String.fromCharCode(65 + i), `This question's net ${String.fromCharCode(65 + i)}`, lesson, i, () => onPick(lesson, i)))}</div>
    </>}
    {lesson && <h4>More shapes</h4>}
    <div className="live-picks">{mixed.map((o, i) => pick(o.key, String(i + 1), o.name, o.e, at, () => onPick(o.e, at)))}</div>
    <div className="live-setup-row">
      <button type="button" onClick={() => onPick(oneSquare(envelope, at), at, true)}>Draw your own</button>
      <button type="button" aria-pressed={build} onClick={() => onBuild(!build)}>Add or take away squares</button>
    </div>
  </>;
}
