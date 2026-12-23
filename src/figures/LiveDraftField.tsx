import { useId, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useLiveField } from "../editor-kit/liveField";
import "./live-draft.css";

/** What a field's `onCommit` says: nothing (or true) when the text was used, else the teacher-worded reason. */
export type CommitResult = boolean | string | void;

/** The reason shown when `onCommit` refuses without saying why. */
const FALLBACK = "That can't be drawn yet.";

/**
 * A settings or options-box field for the geometry tools (angle diagrams, area and perimeter, geometry figures) that
 * applies what is typed as it is typed (campaign change 2, wave B): one undo step per visit to the field, Escape puts
 * back exactly what the diagram held when the teacher came in, and text that cannot be used yet stays in the field
 * with its reason under it while the drawing keeps its last good version. Nothing else on the page is locked.
 *
 * `onVisitStart` runs when a visit begins, so a field whose meaning depends on the label's state (a pupil space
 * retyped stays a pupil space) can read that state then, never from the label as it changes under the typing.
 */
export function LiveDraftField({
  label,
  value,
  onCommit,
  disabled,
  maxLength = 24,
  inputMode,
  onHistory,
  onVisitStart,
  onEnter,
  className,
}: {
  label: string;
  value: string;
  /** Use the text. Return false or a message when it cannot be used (the message is shown beside the field). */
  onCommit: (value: string) => CommitResult;
  disabled?: boolean;
  maxLength?: number;
  inputMode?: "decimal" | "text";
  /** With nothing typed, Ctrl+Z / Ctrl+Y go to the diagram's undo; return true when handled. */
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
  onVisitStart?: () => void;
  /** Enter on a value that was used (a box beside the drawing closes). */
  onEnter?: () => void;
  className?: string;
}) {
  const commit = useRef(onCommit);
  commit.current = onCommit;
  const field = useLiveField({
    id: `live-${useId()}`,
    value,
    onVisitStart,
    apply: (text) => {
      const result = commit.current(text);
      if (typeof result === "string") throw new Error(result);
      if (result === false) throw new Error(FALLBACK);
    },
  });
  const { onKeyDown, ...inputProps } = field.inputProps;
  return (
    <>
      <input
        aria-label={label}
        className={className}
        disabled={disabled}
        maxLength={maxLength}
        inputMode={inputMode}
        {...inputProps}
        onKeyDown={(event) => {
          if (!field.draft && onHistory?.(event)) return;
          const refused = field.invalid;
          onKeyDown(event);
          if (event.key === "Enter" && !refused) onEnter?.();
        }}
      />
      {field.message && (
        <span id={field.errorId} className="geo-live-error" role="alert">
          {field.message} <small>The drawing keeps the last good version; Escape puts it back.</small>
        </span>
      )}
    </>
  );
}
