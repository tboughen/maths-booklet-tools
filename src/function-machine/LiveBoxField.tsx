import { useEffect, useRef, type KeyboardEvent } from "react";
import { useLiveField } from "../editor-kit/liveField";

/**
 * A text field in an options box that applies as it is typed (campaign change 2): one undo step per visit, Escape
 * puts back exactly what the visit began with, and unusable text keeps a specific message under the field while the
 * drawing keeps its last good version. Escape on a changed draft also closes the box. Enter on usable text calls `onEnter` (the box moves on to the next item).
 */
export function LiveBoxField({
  id,
  label,
  value,
  maxLength,
  disabled,
  inputMode,
  apply,
  onEnter,
  onVisitStart,
  onInvalidChange,
}: {
  id: string;
  label: string;
  value: string;
  maxLength: number;
  disabled?: boolean;
  inputMode?: "decimal" | "text";
  /** Use the text; throw an Error with a teacher-worded reason when it cannot be used. */
  apply: (text: string) => void;
  onEnter?: () => void;
  onVisitStart?: () => void;
  /** Told when the text becomes unusable or usable again, so a box can stay open over unusable text. */
  onInvalidChange?: (invalid: boolean) => void;
}) {
  const field = useLiveField({ id, value, apply, onVisitStart });
  const told = useRef(onInvalidChange);
  told.current = onInvalidChange;
  useEffect(() => {
    told.current?.(field.invalid);
  }, [field.invalid]);
  const { onKeyDown, ...rest } = field.inputProps;
  return (
    <>
      <input
        {...rest}
        aria-label={label}
        maxLength={maxLength}
        disabled={disabled}
        inputMode={inputMode}
        spellCheck={false}
        autoComplete="off"
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          // Escape over a changed draft puts the visit back and closes the box in one press, as a box always has.
          const undoing = event.key === "Escape" && !!field.draft;
          const box = event.currentTarget.closest(".md-options-box");
          onKeyDown(event);
          if (undoing) told.current?.(false);
          if (undoing) box?.querySelector<HTMLButtonElement>(".md-options-close")?.click();
          if (event.key === "Enter" && !field.invalid && onEnter) onEnter();
        }}
      />
      {field.message && (
        <span id={field.errorId} className="md-live-error" role="alert">
          {field.message}
        </span>
      )}
    </>
  );
}
