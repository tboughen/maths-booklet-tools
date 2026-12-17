/**
 * Pen lab (Tim, 8 Dec 2026; docs/tools/PEN-LATENCY.md), at /pen-lab and linked from no menu. The same ink layer as the
 * Question Bank and Present, on a blank page with tracing guides, measuring how quickly the pen's ink appears. It is
 * the fixed place for the camera test (film the pointer and the end of the ink) and for the automatic benchmark
 * (e2e/pen-lab.spec.ts), so every change to the pen comes with before and after numbers.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeading } from "../site/PageHeading";
import { AnnotationLayer, type AnnotationSettings } from "./AnnotationLayer";
import { toolCursor, type Stroke } from "./annotations";
import { setPenProbe } from "./penProbe";
import { createPenRecorder, type PenLatencySummary } from "./penLatency";
import "./pen-lab.css";

const WIDTH = 1100, HEIGHT = 620;
const SETTINGS: AnnotationSettings = { tool: "pen", penColour: "#1b1b1b", highlighterColour: "#fffc00", penSize: 2, highlighterSize: 2, straight: false };

/** A page already busy with ink, like a booklet side a class has worked on: 240 short handwritten-looking strokes. */
function busyInk(): Stroke[] {
  const strokes: Stroke[] = [];
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 240; i++) {
    const x0 = 30 + (i % 20) * 52, y0 = 40 + Math.floor(i / 20) * 48, points: [number, number][] = [];
    for (let k = 0; k < 40; k++) points.push([x0 + k * 1.1 + random() * 2, y0 + Math.sin(k / 3 + i) * 9 + random() * 2]);
    strokes.push({ id: `busy-${i}`, kind: "pen", colour: "#6c808c", size: 1, scale: 1, points });
  }
  return strokes;
}

declare global { interface Window { __penLab?: { summary: () => PenLatencySummary; reset: () => void } } }

type LabPen = "pen" | "highlighter" | "rainbow" | "galaxy";

export default function PenLab({ active }: { active: boolean }) {
  const [strokes, setStrokes] = useState<Stroke[]>(() => new URLSearchParams(location.search).get("ink") === "busy" ? busyInk() : []);
  const [summary, setSummary] = useState<PenLatencySummary>();
  const [copied, setCopied] = useState(false);
  const [tool, setTool] = useState<LabPen>(() => { const p = new URLSearchParams(location.search).get("pen"); return p === "highlighter" || p === "rainbow" || p === "galaxy" ? p : "pen"; });
  // Sparkle ink is the costliest to draw, so the rainbow pen is the third to time (?pen=galaxy for the other).
  const [dry, setDry] = useState(() => new URLSearchParams(location.search).get("wet") === "off");
  // The system ink trail (Edge and Chrome on Windows) can be turned off too (?trail=off), to film with and without it.
  const [noTrail, setNoTrail] = useState(() => new URLSearchParams(location.search).get("trail") === "off");
  const trailSupported = "ink" in navigator && /Windows|CrOS/.test(navigator.userAgent);
  const settings = useMemo(() => tool === "rainbow" || tool === "galaxy" ? { ...SETTINGS, tool: "pen" as const, penColour: tool } : { ...SETTINGS, tool }, [tool]);
  const recorder = useMemo(() => createPenRecorder(), []);
  const frames = useRef(0);

  // The probe and a frame tick run only while the lab is showing.
  useEffect(() => {
    if (!active) return;
    setPenProbe(recorder.probe);
    window.__penLab = { summary: recorder.summary, reset: recorder.reset };
    let frame = requestAnimationFrame(function tick() { recorder.frame(); frames.current++; frame = requestAnimationFrame(tick); });
    const timer = window.setInterval(() => setSummary(recorder.summary()), 500);
    return () => { setPenProbe(undefined); delete window.__penLab; cancelAnimationFrame(frame); clearInterval(timer); };
  }, [active, recorder]);

  const cursor = toolCursor(settings.tool, settings.tool === "pen" ? settings.penColour : settings.highlighterColour, settings.tool === "pen" ? settings.penSize : settings.highlighterSize, 1);
  const s = summary;
  const copy = async () => {
    const report = { when: new Date().toISOString(), browser: navigator.userAgent, screen: `${screen.width}x${screen.height} @${devicePixelRatio}`, strokesOnPage: strokes.length, wetInk: !dry, systemTrail: trailSupported && !noTrail && !dry, ...recorder.summary() };
    try { await navigator.clipboard.writeText(JSON.stringify(report, null, 2)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* Clipboard refused: the numbers are on screen. */ }
  };
  return <div className="pen-lab">
    <PageHeading title="Pen lab" description="Draw quick strokes along the guides. The numbers show how quickly ink appears; for the camera test, film the pointer and the end of the ink." />
    <div className="pen-lab-bar">
      <button type="button" aria-pressed={tool === "pen"} onClick={() => setTool("pen")}>Pen</button>
      <button type="button" aria-pressed={tool === "highlighter"} onClick={() => setTool("highlighter")}>Highlighter</button>
      <button type="button" aria-pressed={tool === "rainbow"} onClick={() => setTool("rainbow")}>Rainbow pen</button>
      <button type="button" aria-pressed={!dry} onClick={() => setDry(d => !d)} title="Wet ink draws the stroke being written on its own canvas; off, the whole ink layer is redrawn for every pen movement, as before">Wet ink {dry ? "off" : "on"}</button>
      <button type="button" aria-pressed={!noTrail} disabled={!trailSupported || dry} onClick={() => setNoTrail(t => !t)} title={trailSupported ? "The operating system draws the last bit of a plain pen stroke up to the pen (Edge and Chrome on Windows)" : "This browser has no system ink trail"}>System trail {noTrail || !trailSupported || dry ? "off" : "on"}</button>
      <button type="button" onClick={() => setStrokes([])}>Clear ink</button>
      <button type="button" onClick={() => setStrokes(busyInk())}>Busy page (240 strokes)</button>
      <button type="button" onClick={() => { recorder.reset(); setSummary(recorder.summary()); }}>Reset numbers</button>
      <button type="button" onClick={copy}>{copied ? "Copied" : "Copy results"}</button>
    </div>
    <div className="pen-lab-main">
      <div className="pen-lab-page qb-stage" style={{ width: WIDTH, height: HEIGHT, cursor }}>
        <svg className="pen-lab-guides" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
          <line x1="60" y1="110" x2="1040" y2="110"/>
          <polyline points="60,330 200,210 340,330 480,210 620,330 760,210 900,330 1040,210" fill="none"/>
          <circle cx="250" cy="480" r="100" fill="none"/>
          <path d="M 450 520 C 560 360, 700 600, 820 440 S 980 420, 1040 520" fill="none"/>
        </svg>
        <AnnotationLayer strokes={strokes} width={WIDTH} height={HEIGHT} scale={1} active={active} settings={settings} onCommit={setStrokes} dryOnly={dry} noTrail={noTrail}/>
      </div>
      <dl className="pen-lab-numbers" aria-live="off">
        <dt>Input to frame</dt><dd>{s ? `${s.inputToFrame.median} ms (95%: ${s.inputToFrame.p95}, worst ${s.inputToFrame.max})` : "draw to measure"}</dd>
        <dt>Input to drawn</dt><dd>{s ? `${s.inputToDrawn.median} ms (95%: ${s.inputToDrawn.p95})` : "–"}</dd>
        <dt>Slow frames</dt><dd>{s ? `${s.frames.slow} over 25 ms (${Math.round(s.frames.slowShare * 100)}% of frames while drawing); frames every ${s.frames.interval} ms` : "–"}</dd>
        <dt>Prediction</dt><dd>{s ? `${s.prediction.lead} ms ahead, off by ${s.prediction.error.median} px (95%: ${s.prediction.error.p95})` : "–"}</dd>
        <dt>Pen events</dt><dd>{s ? `${s.events} in ${s.strokes} strokes, ${s.eventsPerSecond}/s, ${s.readingsPerEvent} readings each` : "–"}</dd>
        <dt>Ink on page</dt><dd>{strokes.length} strokes</dd>
      </dl>
    </div>
  </div>;
}
