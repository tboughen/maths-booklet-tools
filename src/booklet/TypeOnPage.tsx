import { useEffect, useRef } from "react";
import { fromHtml, toHtml, type PageField } from "./onPage";

/**
 * A box over the words on the page, so a teacher types where the words are (booklet edit view). Enter keeps the
 * change (Shift+Enter starts a new line in a list), Escape leaves the words as they were, and clicking away keeps
 * it. Ctrl+I (Cmd+I) makes a maths letter italic. A screen control only: exports never hold it.
 */
export function TypeOnPage({ field, box, fontPx, onCommit, onCancel }: { field: PageField; box: { left: number; top: number; width: number; height: number }; fontPx: number; onCommit: (value: string) => boolean; onCancel: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  /** Only real typing commits: opening and leaving the box never rewrites words the teacher did not change. */
  const dirty = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    done.current = false;
    dirty.current = false;
    el.innerHTML = toHtml(field.value);
    el.focus();
    // The caret goes at the end of the words.
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [field]);
  const keep = () => {
    if (done.current || !ref.current) return;
    const value = fromHtml(ref.current);
    if (!dirty.current || value === field.value) {
      done.current = true;
      onCancel();
      return;
    }
    if (onCommit(value)) done.current = true;
    else ref.current.focus();
  };
  return (
    <div className="bk-type" style={{ left: box.left, top: box.top, minWidth: Math.max(box.width, 180), minHeight: box.height }}>
      <div
        ref={ref}
        className="bk-type-box"
        role="textbox"
        aria-label={field.name}
        aria-multiline={field.lines}
        contentEditable="true"
        suppressContentEditableWarning
        spellCheck
        style={{ fontSize: Math.max(13, fontPx) }}
        onInput={() => (dirty.current = true)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") {
            e.preventDefault();
            done.current = true;
            onCancel();
          } else if (e.key === "Enter" && !(e.shiftKey && field.lines)) {
            e.preventDefault();
            keep();
          } else if (e.key.toLowerCase() === "i" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            document.execCommand("italic");
            dirty.current = true;
          }
        }}
        onPaste={(e) => {
          // Plain words only: pasted styling never comes in.
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
          dirty.current = true;
        }}
        onBlur={keep}
      />
      <span className="bk-type-hint">{field.lines ? "Enter keeps it · Shift+Enter new line" : "Enter keeps it"} · Esc undoes · Ctrl+I maths letter</span>
    </div>
  );
}
