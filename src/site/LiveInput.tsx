import { useId, type KeyboardEvent } from "react";
import { useLiveField, type LiveDraftStore } from "../editor-kit/liveField";

/**
 * The one live field component (campaign change 2): an input or textarea on `useLiveField`, for editors that do not
 * lay out their own message. What is typed applies as it is typed; text that cannot be used stays in the field with a
 * teacher-worded message under it after a pause, the drawing keeps its last good version and nothing else is locked.
 * One visit to the field is one undo step, and Escape puts back exactly what the field held when the visit began.
 *
 * - `onType(text)` makes the change and returns the reason in teacher words when the text cannot be used, or null.
 * - `onDone` runs when the visit ends (Enter, leaving the field, or Escape), for a page that keeps its own typing run.
 * - Escape with nothing to put back passes on, so an options box closes; with `escapeCloses` it passes on after
 *   putting the text back too (one press closes the box).
 * - A multiline field takes Shift+Enter as a new line; Enter on its own ends the visit.
 */
export function LiveInput({
  label,
  value,
  onType,
  onDone,
  multiline,
  maxLength,
  placeholder,
  id,
  className,
  disabled,
  inputMode,
  store,
  escapeCloses = true,
}: {
  label: string;
  value: string;
  onType: (text: string) => string | null;
  onDone?: () => void;
  multiline?: boolean;
  maxLength?: number;
  placeholder?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  inputMode?: "decimal" | "text";
  /** Keep the draft in the editor, so a refused value outlives a box that closes. */
  store?: LiveDraftStore;
  escapeCloses?: boolean;
}) {
  const own = useId();
  const field = useLiveField({
    id: id ?? `live-${own}`,
    value,
    store,
    apply: (text) => {
      const error = onType(text);
      if (error) throw Error(error);
    },
  });
  const { onKeyDown, onBlur, ...props } = field.inputProps;
  const key = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (event.key === "Enter" && multiline && event.shiftKey) return;
    if (event.key === "Escape" && field.draft) {
      // Put back what the visit began with; the Escape still reaches an options box so one press closes it.
      const refused = !!field.draft.error;
      const back = field.restore();
      // Telling the page the visit's start text clears its own refusal (a box that stayed open for the refused value
      // can close) and a copy of the typed text it keeps itself. Never the value of a later render, which could be a
      // value typed earlier in the visit or the refused text itself. The document is already back at the start, so
      // this is no change and leaves no step (LiveInput's pages compare documents by content).
      if (back.start !== null && (refused || back.applied)) onType(back.start);
      onDone?.();
      if (!escapeCloses) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    onKeyDown(event as KeyboardEvent<HTMLInputElement>);
    if (event.key === "Enter") onDone?.();
  };
  const shared = {
    ...props,
    id,
    className,
    "aria-label": label,
    disabled,
    maxLength,
    placeholder,
    onKeyDown: key,
    onBlur: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onBlur(event as React.FocusEvent<HTMLInputElement>);
      onDone?.();
    },
  };
  return (
    <>
      {multiline ? (
        <textarea {...shared} rows={3} onChange={(event) => field.change(event.target.value)} />
      ) : (
        <input {...shared} inputMode={inputMode} onChange={(event) => field.change(event.target.value)} />
      )}
      {field.message && (
        <span className="qs-field-error md-live-error" id={field.errorId} role="alert">
          {field.message}
        </span>
      )}
    </>
  );
}
