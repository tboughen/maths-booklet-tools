import { useEffect, useId, useImperativeHandle, useRef, type Ref } from "react";
import { useLiveField } from "../editor-kit/liveField";
export type FieldHandle = { apply: () => boolean; cancel: () => void };
/**
 * A cuboid setting that applies as it is typed (campaign change 2, GEO-15): "7 cm" is read as 7 when the unit
 * matches. Text that cannot be drawn stays with its reason under it; the drawing keeps its last good version and
 * nothing else is locked. `pending` reports only text that cannot be used.
 */
export function CuboidField({
  label,
  value,
  onApply,
  pending,
  disabled = false,
  controlRef,
  onApplied,
  onCancelled,
}: {
  label: string;
  value: string | number;
  onApply: (v: string) => void;
  pending: (label: string, dirty: boolean) => void;
  disabled?: boolean;
  controlRef?: Ref<FieldHandle>;
  onApplied?: () => void;
  onCancelled?: () => void;
}) {
  const field = useLiveField({ id: useId(), value: String(value), apply: onApply });
  const invalid = field.invalid;
  const report = useRef(pending);
  report.current = pending;
  useEffect(() => report.current(label, invalid), [label, invalid]);
  useEffect(() => () => report.current(label, false), [label]);
  useImperativeHandle(controlRef, () => ({ apply: () => !field.invalid, cancel: field.restore }));
  const { onKeyDown, ...inputProps } = field.inputProps;
  return (
    <label className="cb-field">
      {label}
      <input
        aria-label={label}
        disabled={disabled}
        {...inputProps}
        onKeyDown={(e) => {
          const wasInvalid = field.invalid;
          onKeyDown(e);
          // Enter on a usable value closes a box beside the drawing; a refused value keeps the focus (GEO-15).
          if (e.key === "Enter" && !wasInvalid) {
            onApplied?.();
            e.currentTarget.blur();
          }
          if (e.key === "Escape" && onCancelled) {
            e.preventDefault();
            onCancelled();
          } else if (e.key === "Escape") e.currentTarget.blur();
        }}
      />
      {field.message && (
        <span id={field.errorId} className="cb-error" role="alert">
          {field.message} <small className="cb-error-keep">The drawing keeps the last good value; Escape puts it back.</small>
        </span>
      )}
    </label>
  );
}
