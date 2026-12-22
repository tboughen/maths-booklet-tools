import { useEffect, useId, useRef } from "react";
import { useLiveField } from "../editor-kit/liveField";
/**
 * A setting that applies as it is typed (campaign change 2). Text that cannot be used stays in the field with its
 * reason under it, the diagram keeps its last good version, and nothing else on the page is locked.
 * `onPending` reports only whether the field holds text that is not drawn.
 */
export function Field({
  label,
  value,
  onCommit,
  onPending,
  autoFocus = false,
}: {
  label: string;
  value: string;
  onCommit: (value: string) => void;
  onPending: (pending: boolean) => void;
  autoFocus?: boolean;
}) {
  const id = useId();
  const field = useLiveField({ id, value, apply: onCommit });
  const invalid = field.invalid;
  const report = useRef(onPending);
  report.current = onPending;
  useEffect(() => report.current(invalid), [invalid]);
  useEffect(() => () => report.current(false), []);
  return (
    <div className="vg-field">
      <label>
        <span>{label}</span>
        <input aria-label={label} autoFocus={autoFocus} {...field.inputProps} />
      </label>
      {field.message && (
        <span id={field.errorId} className="vg-field-error" role="alert">
          {field.message} <small className="vg-field-keep">The diagram keeps the last good value; Escape puts it back.</small>
        </span>
      )}
    </div>
  );
}
