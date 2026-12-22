/**
 * Small pieces the Venn and charts editors share for the 22 Dec 2026 campaign (changes 1-4). They live here, in a
 * tool folder, so the shared shell (src/site) is untouched; the lead can move them into the shell later.
 *
 * - `StartFrom`: a strip of real example previews under the toolbar; one click opens one (one undo step).
 * - `UndoNote`: what happened and Undo, in place of a confirm dialog for an undoable step; it belongs to that one step
 *   (an example uses the toolbar notice instead). HOOK: the shell's shared
 *   undo toast replaces this when it lands.
 * - `useLiveTyping`: fields apply as they are typed, and one field's typing is one undo step.
 * - `svgThumb`: an SVG as an <img> data address, so many previews never share ids.
 */
import { useEffect, useState } from "react";
import { svgThumb } from "./quickStartHooks";
import { Check, Undo2, X } from "lucide-react";
import "./quick-start.css";


export type StartItem = { id: string; title: string; svg: () => string; use: () => void };

/** "Start from": real previews of plain examples; the current one is marked. */
export function StartFrom({ items, current, disabled, label = "Start from" }: { items: StartItem[]; current?: string | null; disabled?: boolean; label?: string }) {
  return (
    <nav className="qs-start" aria-label={label}>
      <span className="qs-start-label">{label}</span>
      <div className="qs-start-items">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="qs-start-item"
            aria-pressed={current === item.id}
            disabled={disabled}
            title={`Open ${item.title} (one undo step)`}
            onClick={item.use}
          >
            <Thumb svg={item.svg} />
            <span>{item.title}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

/** A preview drawn once, when it first shows. */
function Thumb({ svg }: { svg: () => string }) {
  const [src] = useState(() => {
    try {
      return svgThumb(svg());
    } catch {
      return "";
    }
  });
  return src ? <img src={src} alt="" aria-hidden="true" /> : <span className="qs-thumb-blank" aria-hidden="true" />;
}

/** The note after an undoable step that used to ask "Are you sure?": what happened, and Undo. */
export function UndoNote({ text, onUndo, onClose }: { text: string; onUndo: () => void; onClose: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onClose, 9000);
    return () => window.clearTimeout(t);
  }, [text, onClose]);
  return (
    <div className="qs-undo-note" role="status">
      <Check size={16} aria-hidden="true" />
      <span>{text}</span>
      <button
        type="button"
        aria-label="Undo this step"
        onClick={() => {
          onUndo();
          onClose();
        }}
      >
        <Undo2 size={14} aria-hidden="true" /> Undo
      </button>
      <button type="button" className="qs-undo-close" aria-label="Dismiss" onClick={onClose}>
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

