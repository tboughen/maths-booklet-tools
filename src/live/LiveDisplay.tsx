/**
 * Display from the Live tools page (Tim, 9 December 2026): the same board as a lesson opens, full screen, with
 * Present's pen rail and the Display ribbon's clock, for a lesson that has no Live tool chip yet. Exit (or Escape with
 * the pen down) goes back to the page: one way out, as the tool is the only level (Tim, 9 Dec 2026). The ink is kept on this device for each tool.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { AnnotationBar } from "../bank/AnnotationBar";
import { MathsTools } from "../bank/MathsTools";
import { OverlaySquares } from "../bank/OverlaySquares";
import { overlayColour, overlayPreference, type Overlay } from "../bank/overlays";
import { usePen } from "../bank/usePen";
import { annotationReducer, hasInk, layerOf, type AnnotationAction, type AnnotationState, type Stroke } from "../bank/annotations";
import { DisplayRibbon } from "../library/present/DisplayRibbon";
import { useDisplayClock } from "../library/present/useDisplayClock";
import "../library/present/present.css";
import { LiveBoard, type LiveView } from "./LiveBoard";
import type { LiveToolId } from "./liveToolList";

const INK_KEY = "live-tools-ink";
const readInk = (): AnnotationState => {
  try {
    const raw = JSON.parse(localStorage.getItem(INK_KEY) ?? "{}") as Record<string, Stroke[]>;
    const out: AnnotationState = {};
    for (const [k, strokes] of Object.entries(raw)) if (Array.isArray(strokes)) out[k] = { strokes, past: [], future: [] };
    return out;
  } catch {
    return {};
  }
};

export function LiveDisplay({ tool, title, view, onView, onExit }: { tool: LiveToolId; title: string; view: LiveView; onView: (v: LiveView) => void; onExit: () => void }) {
  const [ink, dispatchInk] = useReducer((s: AnnotationState, a: AnnotationAction) => annotationReducer(s, a), undefined, readInk);
  useEffect(() => {
    try {
      const out: Record<string, Stroke[]> = {};
      for (const [k, layer] of Object.entries(ink)) if (layer.strokes.length) out[k] = layer.strokes;
      localStorage.setItem(INK_KEY, JSON.stringify(out));
    } catch {
      // Only a convenience on this device.
    }
  }, [ink]);
  const pen = usePen(ink, dispatchInk);
  const clock = useDisplayClock();
  const [overlay, setOverlay] = useState<Overlay>(overlayPreference);
  const root = useRef<HTMLDivElement>(null);
  const key = `live|${tool}`;
  const mine = useCallback((k: string) => k === key, [key]);

  // Full screen with the pen out, as Display opens; leaving full screen by the browser's own Escape leaves too.
  useEffect(() => {
    clock.fresh();
    if (!pen.annotating) pen.toggle();
    void root.current?.requestFullscreen?.().catch(() => undefined);
    const left = () => { if (!document.fullscreenElement) onExit(); };
    document.addEventListener("fullscreenchange", left);
    return () => { document.removeEventListener("fullscreenchange", left); if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, select, textarea")) return;
      if (e.key === "Escape") { if (pen.now.current.annotating) pen.close(); else onExit(); return; }
      pen.handleKey(e, mine);
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [pen, mine, onExit]);

  const strokes = layerOf(ink, key).strokes;
  return (
    <div ref={root} className="present is-display has-ribbon live-display" role="region" aria-label={`Present ${title}`}>
      <div className="present-body">
        <div className="qb-stage-frame present-frame">
          <div className="present-stage-wrap">
            <LiveBoard title={title} url={view.href} saved={view} onView={onView} cursor={pen.cursor(1)} tint={overlayColour(overlay)}
              ink={{ strokes, onCommit: (s) => pen.commit(key, s), active: pen.annotating, drawing: pen.drawing, settings: pen.settings }} />
          </div>
          {pen.annotating && <AnnotationBar preferences={pen.prefs} onChange={pen.setPrefs} canUndo={pen.canUndo(mine)} canRedo={pen.canRedo(mine)} hasInk={strokes.length > 0} anyInk={hasInk(ink)}
            onUndo={() => pen.undo(mine)} onRedo={() => pen.redo(mine)} onClear={() => pen.clear([key])} onClearAll={() => pen.clear(Object.keys(ink))} onClose={pen.close}
            mathsTools={{ on: (t) => (t === "loupe" ? pen.mathsTools.loupe : !!pen.mathsTools[t]), onToggle: pen.toggleMathsTool, onPutAway: pen.putAwayMathsTools, loupeDown: !!pen.mathsTools.loupeDown }} />}
          {pen.annotating && <MathsTools state={pen.mathsTools} onChange={pen.setMathsTools} settings={pen.settings} paperUndo={pen.paperUndo} loupeSettings={pen.prefs.loupe} />}
        </div>
        <DisplayRibbon kind="live" pages={1} page={1} goTo={() => undefined} answers={false} canAnswer={false} setAnswers={() => undefined}
          annotating={pen.annotating} toggleAnnotate={pen.toggle} clock={clock} exit={onExit} code={title} overlays={<OverlaySquares value={overlay} onChange={setOverlay} size={30} />} />
      </div>
    </div>
  );
}
