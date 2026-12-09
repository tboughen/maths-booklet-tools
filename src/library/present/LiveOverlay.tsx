/**
 * A live tool over the lesson in Present (docs/tools/LIVE-TOOLS.md; Tim, 5 and 9 December 2026): the Live board, laid
 * out like the Model board, with the printed question as a card beside the tool so the class never loses which
 * question it is. The pen rail and the Display ribbon stay. "Back to page n" (or Escape with the pen down) returns to
 * the same place in the booklet.
 */
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { AnnotationLayer, type AnnotationSettings } from "../../bank/AnnotationLayer";
import type { Stroke } from "../../bank/annotations";
import { renderPdfPage } from "../../bank/pdf";
import type { LiveToolSpot } from "../../../packages/resource-core/src/booklet-launch";
import type { LiveView } from "../../live/LiveBoard";
import { liveTitle, questionBox, type Box, type LiveOpen } from "./liveQuestion";
export type { LiveOpen } from "./liveQuestion";

const LiveBoard = lazy(() => import("../../live/LiveBoard").then((m) => ({ default: m.LiveBoard })));


type Props = {
  open: LiveOpen; spot?: LiveToolSpot; pdf: PDFDocumentProxy | null; page: { width: number; height: number };
  /** The class's ink on the question's side, shown on the question card. */ pageStrokes: Stroke[];
  saved?: LiveView; onView: (v: LiveView) => void;
  strokes: Stroke[]; active: boolean; drawing: boolean; settings: AnnotationSettings; onCommit: (s: Stroke[]) => void; cursor?: string; tint?: string;
  onClose: () => void;
};

export function LiveOverlay({ open, spot, pdf, page, pageStrokes, saved, onView, strokes, active, drawing, settings, onCommit, cursor, tint, onClose }: Props) {
  const box = questionBox(open, page, spot);
  return (
    <Suspense fallback={<p className="qb-view-status" role="status">Opening the live tool…</p>}>
      <LiveBoard title={liveTitle(open, spot)} url={open.url} saved={saved} onView={onView} exitLabel={`Back to page ${open.side}`} onClose={onClose} cursor={cursor} tint={tint}
        question={pdf ? { title: spot?.label ?? "Question", from: `from page ${open.side}`, body: <QuestionCrop pdf={pdf} side={open.side} page={page} box={box} strokes={pageStrokes} /> } : undefined}
        ink={{ strokes, onCommit, active, drawing, settings }} />
    </Suspense>
  );
}

/** The question as printed, with the class's ink on it, as wide as its card (it scrolls if it is tall). */
function QuestionCrop({ pdf, side, page, box, strokes }: { pdf: PDFDocumentProxy; side: number; page: { width: number; height: number }; box: Box; strokes: Stroke[] }) {
  const holder = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = holder.current?.parentElement;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // As wide as the card, but never more than twice print size: a short question stays a sensible size.
  const scale = width ? Math.min(width / box.w, 2.4) : 0;
  useEffect(() => {
    if (!scale) return;
    const controller = new AbortController();
    void renderPdfPage(pdf, side, scale * Math.min(window.devicePixelRatio || 1, 3), controller.signal).then((canvas) => {
      if (controller.signal.aborted || !host.current) return;
      canvas.style.width = `${page.width * scale}px`; canvas.style.height = `${page.height * scale}px`;
      canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", `The question on page ${side}`);
      host.current.replaceChildren(canvas);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [pdf, side, scale, page.width, page.height]);
  return (
    <div ref={holder} className="live-question-crop" style={{ width: box.w * scale, height: box.h * scale }}>
      <div className="live-question-page" style={{ width: page.width * scale, height: page.height * scale, left: -box.x * scale, top: -box.y * scale }}>
        <div ref={host} />
        <div className="live-question-ink"><AnnotationLayer strokes={strokes} width={page.width} height={page.height} scale={scale || 1} active={false} settings={NO_PEN} onCommit={() => undefined} /></div>
      </div>
    </div>
  );
}
const NO_PEN: AnnotationSettings = { tool: "hand", penColour: "#000", highlighterColour: "#ff0", penSize: 1, highlighterSize: 1, straight: false };
