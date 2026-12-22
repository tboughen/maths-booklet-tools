import { parseNumericInput } from "../domain/equations";
import { useLiveField } from "../editor-kit/liveField";
import type { GraphDrafts } from "./useGraphDrafts";
/**
 * A graph setting that applies as it is typed (campaign change 2). Text that cannot be drawn stays in the field
 * with its reason under it; the graph keeps its last good version and nothing else is locked.
 */
export function GraphDraftField({
  id,
  label,
  displayLabel,
  value,
  drafts,
  onApply,
  onApplyText,
  parse,
  inputMode = "decimal",
  hint,
  disabled = false,
}: {
  id: string;
  label: string;
  displayLabel?: string;
  value: string;
  drafts: GraphDrafts;
  onApply?: (value: number) => void;
  /** Text fields (names, titles) take the typed text; the handler throws a specific error. */
  onApplyText?: (text: string) => void;
  /** Reads the typed text, such as a time of day, before onApply. */
  parse?: (text: string) => number | null;
  inputMode?: "decimal" | "text";
  hint?: string;
  disabled?: boolean;
}) {
  const field = useLiveField({
    id,
    value,
    store: drafts,
    apply: (text) => {
      if (onApplyText) return onApplyText(text);
      const parsed = (parse ?? parseNumericInput)(text);
      if (parsed === null) throw Error(text.trim() ? "Type a number such as 4, -2.5 or 1/2." : "Type a number here.");
      onApply?.(parsed);
    },
  });
  return (
    <div className="graph-draft-field">
      <label className="coordinate-input">
        <span>{displayLabel ?? label}</span>
        <input
          aria-label={label}
          inputMode={inputMode}
          {...field.inputProps}
          aria-describedby={field.message ? field.errorId : hint ? `${id}-hint` : undefined}
          disabled={disabled}
        />
      </label>
      {hint && !field.message && (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      )}
      {field.message && (
        <>
          <p id={field.errorId} className="field-error" role="alert">
            {field.message}
          </p>
          <p className="field-hint">The graph keeps the last good value. Copy and Download use it. Escape puts it back.</p>
        </>
      )}
    </div>
  );
}
