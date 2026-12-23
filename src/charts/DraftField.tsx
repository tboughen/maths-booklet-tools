import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { cancelLiveEdit, runLiveEdit } from "../editor-kit/liveField";

/** Counts typing runs across every chart field, so each run has its own name. */
let runs = 0;

/**
 * A chart field that applies as it is typed (campaign change 2, 22 Dec 2026): each change is drawn at once, and the
 * whole of one field's typing is one undo step (its changes are made in one live typing session, `runLiveEdit`). An invalid number stays visible with
 * its error, and the chart's exports keep the last good chart. Escape puts back what the field held before typing.
 * Enter ends the step and, in a data table, moves down a column (`onEnter`). A pasted table goes to `onPasteTable`.
 */
export function DraftField({
  id,
  label,
  value,
  onCommit,
  disabled,
  invalid,
  inputMode,
  maxLength,
  className,
  placeholder,
  onEnter,
  onPasteTable,
}: {
  id?: string;
  label: string;
  value: string;
  onCommit: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  inputMode?: "decimal";
  maxLength: number;
  className?: string;
  placeholder?: string;
  onEnter?: () => void;
  /** Text with tabs or line breaks was pasted: the page spreads it over the table. */
  onPasteTable?: (text: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const before = useRef<string | null>(null);
  /** This typing's own name, so typing again after Enter or leaving is a new undo step. */
  const session = useRef("");
  useEffect(() => {
    if (before.current === null) setDraft(value);
  }, [value]);
  const key = id ?? label;
  const end = () => {
    before.current = null;
  };
  return (
    <input
      id={id}
      className={className}
      aria-label={label}
      value={draft}
      disabled={disabled}
      maxLength={maxLength}
      inputMode={inputMode}
      placeholder={placeholder}
      aria-invalid={invalid || undefined}
      onChange={(ev) => {
        if (before.current === null) {
          before.current = value;
          session.current = `draft:${key}#${++runs}`;
        }
        setDraft(ev.target.value);
        const text = ev.target.value;
        runLiveEdit(session.current, () => onCommit(text));
      }}
      onBlur={() => {
        end();
        setDraft(value);
      }}
      onPaste={(ev: ClipboardEvent<HTMLInputElement>) => {
        const text = ev.clipboardData.getData("text/plain");
        if (onPasteTable && /[\t\n]/.test(text.trim())) {
          ev.preventDefault();
          end();
          onPasteTable(text);
        }
      }}
      onKeyDown={(ev: ReactKeyboardEvent<HTMLInputElement>) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          end();
          onEnter?.();
        }
        if (ev.key === "Escape" && before.current !== null) {
          ev.preventDefault();
          ev.stopPropagation();
          const back = before.current;
          setDraft(back);
          // The history drops this typing's step, putting back the exact chart (an axis that grew to fit shrinks back);
          // with no step to drop, the old text is applied again.
          if (!cancelLiveEdit(session.current) && back !== draft) runLiveEdit(session.current, () => onCommit(back));
          end();
        }
      }}
    />
  );
}
