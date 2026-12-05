/**
 * A live tool over the lesson in Present (docs/tools/LIVE-TOOLS.md; Tim, 5 Dec 2026): full screen over the pages, with
 * the pen rail still there. The pen draws over the tool as it does over a page, and the ink is kept with the class's
 * ink for this build. "Back to lesson" (or Escape with the pen down) returns to the same place in the booklet;
 * "Full tool" shows the tool's settings.
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { AnnotationLayer, type AnnotationSettings } from "../../bank/AnnotationLayer";
import type { Stroke } from "../../bank/annotations";

const LiveEmbed = lazy(() => import("../../live/LiveEmbed"));

export function LiveOverlay({ url, strokes, active, settings, onCommit, onClose }: { url: string; strokes: Stroke[]; active: boolean; settings: AnnotationSettings; onCommit: (s: Stroke[]) => void; onClose: () => void }) {
  const [full, setFull] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1, height: 1 });
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ width: Math.max(1, e.contentRect.width), height: Math.max(1, e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="present-live" role="dialog" aria-label="Live tool">
      <div className="present-live-bar">
        <button type="button" className="qb-button" onClick={onClose} title="Back to lesson · Esc"><ChevronLeft size={16} aria-hidden="true" />Back to lesson</button>
        <button type="button" className="qb-button" aria-pressed={full} onClick={() => setFull(!full)}>Full tool</button>
      </div>
      <div ref={area} className="present-live-area">
        <Suspense fallback={<p className="qb-view-status" role="status">Opening the live tool…</p>}>
          <LiveEmbed url={url} full={full} />
        </Suspense>
        <div className="present-live-ink" style={{ pointerEvents: active ? "auto" : "none" }}>
          <AnnotationLayer strokes={strokes} width={size.width} height={size.height} scale={1} active={active} settings={settings} onCommit={onCommit} />
        </div>
      </div>
    </div>
  );
}
