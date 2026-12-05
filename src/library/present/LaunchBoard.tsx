/**
 * The launch board (Tim, 5 December 2026; docs/tools/PRESENT-BOOKLETS.md "Launches"): the first question of a skill
 * opens over the booklet as an I do / We do / You do board. Never more than two halves, so nothing gets small: first
 * I do | We do; after You do, the left half keeps the I do (nothing moves) with tabs to switch to the We do, and the
 * right half shows the You do questions one at a time for mini whiteboards. Either half can fill the board.
 * Each card is the booklet's own drawing at a fixed size for its half, and its ink is fixed to the card, so switching
 * tabs or filling the board never moves the writing. The ink is the class's, saved with the booklet's.
 */
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X } from "lucide-react";
import { AnnotationLayer, type AnnotationSettings } from "../../bank/AnnotationLayer";
import type { Stroke } from "../../bank/annotations";
import type { Launch, LaunchSource } from "../../../packages/resource-core/src/booklet-launch";
import { prefixSvgIds } from "../../../packages/resource-core/src/svg-ids";
import type { Card } from "../../../packages/resource-core/src/schema";

/** Millimetres to the PDF points the pen measures in, so ink widths match the booklet's sides. */
const PT = 72 / 25.4;
/** The board's gaps and each half's heading, in screen pixels. */
const GAP = 16, HEAD = 52;
/** The card's inset from its half's corner, in points, so it scales with the card and its ink. */
const INSET = 12;

export type LaunchPicture = (launch: Launch, card: Card, view: "pupil" | "answers") => { svg: string; width: number; height: number } | null;
type Panel = "i" | "w" | "y";

type Props = {
  source: LaunchSource; launch: Launch; index: number; label: string; picture: LaunchPicture;
  /** The ink key for one card of this launch: "i", "w", or "y1" to "y10". */
  inkKey: (card: string) => string; strokes: (key: string) => Stroke[]; onCommit: (key: string, strokes: Stroke[]) => void;
  active: boolean; settings: AnnotationSettings; tint?: string; onClose: () => void;
  /** The pen's pointer, as on the sides. */
  cursor?: string;
  /** The ink keys of the cards on the board now, so the pen bar's Clear clears what the teacher sees. */
  onShowing?: (keys: string[]) => void;
};

export function LaunchBoard({ launch, label, picture, inkKey, strokes, onCommit, active, settings, tint, onClose, cursor, onShowing }: Props) {
  const board = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1200, height: 700 });
  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const [you, setYou] = useState(0);
  const [left, setLeft] = useState<"i" | "w">("i");
  const [full, setFull] = useState<Panel | null>(null);
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const total = launch.youDo.length;
  // Escape goes back to the booklet, unless the pen is out: then it puts the pen away first, as on the sides.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select")) return;
      // The arrow and page keys step the You do questions here, never the booklet's sides behind the board.
      if (/^(Arrow(Right|Left|Up|Down)|Page(Up|Down))$/.test(e.key)) {
        e.preventDefault(); e.stopPropagation();
        const step = e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown" ? 1 : -1;
        setYou((n) => (n === 0 ? n : Math.min(total, Math.max(1, n + step))));
        return;
      }
      if (e.key !== "Escape" || active) return;
      e.preventDefault(); e.stopPropagation(); onClose();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [active, onClose, total]);

  const youKey = `y${you}`;
  const halves: Panel[] = you === 0 ? ["i", "w"] : [left, "y"];
  const visible = full ? halves.filter((p) => p === full) : halves;
  // Each card keeps the size it has in its half, filled or not, so its ink never moves.
  const half = { width: (size.width - 3 * GAP) / 2, height: size.height - 2 * GAP };
  const card = (p: Panel) => (p === "i" ? launch.iDo : p === "w" ? launch.weDo : launch.youDo[you - 1]);
  const cardKey = (p: Panel) => (p === "y" ? youKey : p);
  const showingKeys = visible.map((p) => inkKey(cardKey(p))).join("\n");
  useEffect(() => { onShowing?.(showingKeys.split("\n")); }, [showingKeys, onShowing]);

  return (
    <div className="present-launch-board" style={{ cursor }} role="dialog" aria-label={`I do, We do, You do for question ${label}`}>
      <div className="present-launch-top">
        <button type="button" className="qb-button qb-primary" onClick={onClose} title="Back to the booklet · Esc"><ChevronLeft size={16} aria-hidden="true" />Back to {label}</button>
        {launch.skill && <span className="present-launch-skill">{launch.skill}</span>}
        <span className="present-launch-gap" />
        {you === 0
          ? <button type="button" className="qb-button" onClick={() => { setYou(1); setLeft("i"); setFull(null); }}>You do</button>
          : <button type="button" className="qb-button" onClick={() => { setYou(0); setFull(null); }}><X size={16} aria-hidden="true" />Close You do</button>}
      </div>
      <div ref={board} className="present-launch-halves" style={{ gridTemplateColumns: visible.length > 1 ? "1fr 1fr" : "1fr" }}>
        {visible.map((p) => {
          const k = cardKey(p);
          const answers = !!shown[k];
          return (
            <section key={p} className={`present-launch-half is-${p}`} onDoubleClick={(e) => { if ((e.target as HTMLElement).closest("button")) return; setFull(full ? null : p); }}>
              <div className="present-launch-head">
                {p !== "y" && you > 0
                  ? <div className="qb-segment" role="group" aria-label="I do or We do">
                      <button type="button" className="qb-button" aria-pressed={left === "i"} onClick={() => setLeft("i")}>I do</button>
                      <button type="button" className="qb-button" aria-pressed={left === "w"} onClick={() => setLeft("w")}>We do</button>
                    </div>
                  : <span className={`present-launch-badge is-${p}`}>{p === "i" ? "I do" : p === "w" ? "We do" : `You do ${you} of ${total}`}</span>}
                {launch.instruction && <span className="present-launch-instruction">{launch.instruction}</span>}
                <span className="present-launch-gap" />
                {p === "y" && <>
                  <button type="button" className="qb-button" aria-label="Previous You do" disabled={you <= 1} onClick={() => setYou(you - 1)}><ChevronLeft size={16} aria-hidden="true" /></button>
                  <button type="button" className="qb-button" aria-label="Next You do" disabled={you >= total} onClick={() => setYou(you + 1)}><ChevronRight size={16} aria-hidden="true" /></button>
                </>}
                <button type="button" className="qb-button" aria-pressed={answers} onClick={() => setShown((s) => ({ ...s, [k]: !answers }))}>{answers ? "Hide answer" : p === "i" ? "Show working" : "Show answer"}</button>
                <button type="button" className="qb-button" aria-label={full ? "Back to two halves" : "Fill the board"} title={full ? "Back to two halves" : "Fill the board"} onClick={() => setFull(full ? null : p)}>{full ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}</button>
              </div>
              <LaunchCard key={k} launch={launch} card={card(p)} view={answers ? "answers" : "pupil"} picture={picture} room={{ width: half.width - 2 * GAP, height: half.height - HEAD - GAP }}
                space={{ width: (full ? size.width - 2 * GAP : half.width) - 2, height: half.height - HEAD }} strokes={strokes(inkKey(k))} onCommit={(s) => onCommit(inkKey(k), s)} active={active} settings={settings} tint={tint} />
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** One card at the size that fits its half, on a writable area as big as the half (or the board, when filled). */
const LaunchCard = memo(function LaunchCard({ launch, card, view, picture, room, space, strokes, onCommit, active, settings, tint }: {
  launch: Launch; card: Card; view: "pupil" | "answers"; picture: LaunchPicture; room: { width: number; height: number }; space: { width: number; height: number };
  strokes: Stroke[]; onCommit: (s: Stroke[]) => void; active: boolean; settings: AnnotationSettings; tint?: string;
}) {
  // Two cards share a page: each card's ids (clip paths, arrowheads) get their own prefix, so neither uses the other's.
  const prefix = `launch${useId().replace(/[^a-zA-Z0-9]/g, "")}-`;
  const pupil = useMemo(() => picture(launch, card, "pupil"), [picture, launch, card]);
  const shown = useMemo(() => (view === "pupil" ? pupil : picture(launch, card, "answers")), [view, pupil, picture, launch, card]);
  if (!pupil || !shown) return <p className="present-warning" role="alert">This question could not be drawn.</p>;
  // The scale comes from the pupil copy, so showing the answers never resizes the card under the ink.
  const w = pupil.width * PT, h = pupil.height * PT;
  const scale = Math.max(0.5, Math.min(room.width / (w + INSET), room.height / (h + INSET)));
  const width = Math.max(space.width, w * scale) / scale, height = Math.max(space.height, h * scale) / scale;
  return (
    <div className="present-launch-card" style={{ width: width * scale, height: height * scale }}>
      <div className="present-launch-picture" style={{ left: INSET * scale, top: (INSET / 2) * scale, width: w * scale, height: h * scale }} dangerouslySetInnerHTML={{ __html: prefixSvgIds(shown.svg, prefix).replace(/width="[\d.]+mm" height="[\d.]+mm"/, `width="${w * scale}" height="${h * scale}"`) }} />
      {tint && <div className="qb-coloured-overlay" aria-hidden="true" style={{ backgroundColor: tint }} />}
      <AnnotationLayer strokes={strokes} width={width} height={height} scale={scale} active={active} settings={settings} onCommit={onCommit} />
    </div>
  );
});

