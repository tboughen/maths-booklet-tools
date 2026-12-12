import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnnotationLayer, type AnnotationSettings } from "./AnnotationLayer";
import type { Stroke } from "./annotations";

// A shadow question's card in a Question Bank pane (docs/content/QUESTION-ENGINE.md "Shadow questions"): the engine's
// booklet card, drawn as it prints, fitted to the pane, with the pen layer over it. A green edge and a small tag mark it
// as a shadow question, so nobody takes it for the exam item.

const PT_PER_MM = 72 / 25.4;
/** Space kept round the card in the pane, in pixels. */
const PAD = 24;
/** The card is never drawn more than this many times its printed size. */
const MOST = 3;

export const SHADOW_GREEN = "#1b7a4d";
const tagStyle = { position: "absolute", top: 10, right: 12, zIndex: 3, padding: "2px 10px", borderRadius: 10, background: "#e6f4ec", border: "1px solid #b9dcc8", color: SHADOW_GREEN, font: "600 13px Inter, system-ui, sans-serif" } as const;

type Picture = { svg: string; width: number; height: number };
type Props = { picture: Picture; strokes: Stroke[]; active: boolean; settings: AnnotationSettings; onCommit: (strokes: Stroke[]) => void };

export function ShadowView({ picture, strokes, active, settings, onCommit }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current?.parentElement;
    if (!el) return;
    const measure = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const width = picture.width * PT_PER_MM, height = picture.height * PT_PER_MM;
  const scale = room ? Math.max(0.2, Math.min(MOST, (room.w - 2 * PAD) / width, (room.h - 2 * PAD) / height)) : 0;
  return <div ref={box} className="qb-shadow" style={{ position: "absolute", inset: 0, boxShadow: `inset 5px 0 0 ${SHADOW_GREEN}`, display: "grid", placeItems: "center", overflow: "hidden" }}>
    <span style={tagStyle}>Shadow question</span>
    {scale > 0 && <div className="qb-canvas-surface" style={{ position: "relative", width: width * scale, height: height * scale, background: "white" }}>
      <div aria-label="Shadow question card" role="img" style={{ width: "100%", height: "100%" }} dangerouslySetInnerHTML={{ __html: picture.svg.replace(/width="[\d.]+mm" height="[\d.]+mm"/, 'width="100%" height="100%"') }}/>
      <AnnotationLayer strokes={strokes} active={active} settings={settings} onCommit={onCommit} width={width} height={height} scale={scale}/>
    </div>}
  </div>;
}

/** The answer as the booklet writes it, for the mark scheme pane: "{3/4}" stacks, *x* is italic. */
export function ShadowAnswer({ answer }: { answer: string }) {
  const parts: ReactNode[] = [];
  const re = /\{(-?\d+)\/(\d+)\}|\*([^*]+)\*/g;
  let at = 0;
  for (let m = re.exec(answer); m; m = re.exec(answer)) {
    if (m.index > at) parts.push(answer.slice(at, m.index));
    parts.push(m[3] !== undefined
      ? <i key={m.index} style={{ fontFamily: '"STIX Two Text", serif' }}>{m[3]}</i>
      : <span key={m.index} style={{ display: "inline-flex", flexDirection: "column", verticalAlign: "middle", textAlign: "center", lineHeight: 1.05, margin: "0 2px" }}><span style={{ borderBottom: "2px solid currentColor", padding: "0 3px" }}>{m[1]}</span><span>{m[2]}</span></span>);
    at = m.index + m[0].length;
  }
  if (at < answer.length) parts.push(answer.slice(at));
  return <div className="qb-shadow" style={{ position: "absolute", inset: 0, padding: PAD, boxShadow: `inset 5px 0 0 ${SHADOW_GREEN}`, overflow: "auto" }}>
    <p style={{ margin: "0 0 8px", font: "600 15px Inter, system-ui, sans-serif", color: "#253e59" }}>Answer</p>
    <p style={{ margin: 0, color: "#cc0000", fontWeight: 700, fontSize: 26, lineHeight: 1.4 }}>{parts}</p>
  </div>;
}
