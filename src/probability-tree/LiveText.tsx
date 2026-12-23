import { useId, type ClipboardEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useLiveField } from "../editor-kit/liveField";
import "./probability-quick.css";

/**
 * A text field that applies as it is typed (campaign change 2), for the probability tools (trees, two-way tables,
 * sample spaces, spinners): one undo step per visit, Escape puts back exactly what the visit began with, and text
 * that cannot be used stays in the field with its reason under it while the drawing keeps its last good version.
 * `apply` throws an Error worded for teachers when the text cannot be used.
 */
export function LiveText({
  id,
  label,
  value,
  apply,
  maxLength,
  className,
  inputMode,
  disabled,
  placeholder,
  onFocus,
  onVisitStart,
  onHistory,
  onPaste,
}: {
  id: string;
  label: string;
  value: string;
  apply: (text: string) => void;
  maxLength: number;
  className?: string;
  inputMode?: "decimal" | "numeric" | "text";
  disabled?: boolean;
  placeholder?: string;
  onFocus?: () => void;
  /** A new visit begins: read what the diagram held before typing (a pupil space retyped stays a pupil space). */
  onVisitStart?: () => void;
  /** With nothing being typed, Ctrl+Z / Ctrl+Y go to the diagram's undo; return true when handled. */
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
  /** A pasted table: return true when it was used, so the browser does not paste it into this one box. */
  onPaste?: (text: string) => boolean;
}) {
  const field = useLiveField({ id, value, apply, onVisitStart });
  const { onKeyDown, onFocus: startVisit, ...inputProps } = field.inputProps;
  return (
    <span className="lt-field">
      <input
        id={id}
        className={className}
        aria-label={label}
        maxLength={maxLength}
        inputMode={inputMode}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete="off"
        {...inputProps}
        onFocus={() => {
          startVisit();
          onFocus?.();
        }}
        onPaste={(event: ClipboardEvent<HTMLInputElement>) => {
          if (onPaste?.(event.clipboardData.getData("text/plain"))) event.preventDefault();
        }}
        onKeyDown={(event) => {
          if (!field.draft && onHistory?.(event)) return;
          onKeyDown(event);
        }}
      />
      {field.message && (
        <span id={field.errorId} className="lt-error" role="alert">
          {field.message}
        </span>
      )}
    </span>
  );
}

/**
 * `LiveText` with the props of the shared `TypingField`, so a tool's settings fields and options box move to live
 * typing in one line. `onCommit` runs on every keystroke inside one undo step; to show a reason under the field it
 * throws (the trees' commit throws while `liveEditSession()` is set).
 */
export function LiveTypingField({
  id,
  onCommit,
  ...rest
}: {
  id?: string;
  label: string;
  value: string;
  onCommit: (value: string) => void;
  disabled?: boolean;
  maxLength: number;
  className?: string;
  inputMode?: "decimal" | "numeric" | "text";
  onHistory?: (event: ReactKeyboardEvent<HTMLInputElement>) => boolean;
}) {
  const own = useId();
  return <LiveText id={id ?? `lt${own.replace(/:/g, "")}`} apply={onCommit} {...rest} />;
}
