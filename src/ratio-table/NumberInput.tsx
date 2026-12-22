import { useEffect, useId, useRef } from "react";
import { canonicalRatioNumber } from "../../packages/ratio-table-core/src/numbers";
import { useLiveField } from "../editor-kit/liveField";

import { isPupilMark } from "./pupilMarks";

/**
 * A ratio-table number that applies as it is typed (campaign change 2). "?" (or _ or □) makes a pupil space when
 * the field allows one. Text that is not a number stays in the field with its reason beside it; the table keeps its
 * last good value, and nothing else on the page is locked. `onPending` reports only text that cannot be used.
 */
export function NumberInput({
  value,
  label,
  onCommit,
  onPending,
  onPupilSpace,
  inputKey,
  allowEmpty = false,
  onFocus,
  onEnter,
  onVisitStart,
  disabled = false,
}: {
  value: string;
  label: string;
  inputKey: string;
  onCommit: (value: string) => void;
  onPending: (key: string, pending: boolean) => void;
  /** "?" typed: a pupil space. Without it, "?" is refused with a reason. */
  onPupilSpace?: () => void;
  allowEmpty?: boolean;
  onFocus?: () => void;
  /** Runs after Enter on a usable value (for example, to move to the next row). */
  onEnter?: () => void;
  /** A new visit to the field begins: read here what the diagram held before the teacher started typing. */
  onVisitStart?: () => void;
  disabled?: boolean;
}) {
  const id = useId();
  const field = useLiveField({
    id: `${id}-${inputKey}`,
    value,
    onVisitStart,
    apply: (text) => {
      if (isPupilMark(text) && onPupilSpace) return onPupilSpace();
      if (allowEmpty && !text.trim()) return onCommit("");
      let canonical: string;
      try {
        canonical = canonicalRatioNumber(text);
      } catch {
        throw Error(
          onPupilSpace
            ? "Type a number such as 12, 2.5 or 3/4, or ? for a pupil space."
            : allowEmpty
              ? "Type a number such as 2, 2.5 or 3/4, or leave it empty for pupils to fill in."
              : "Type a number such as 2, 2.5 or 3/4.",
        );
      }
      onCommit(canonical);
    },
  });
  const invalid = field.invalid;
  const report = useRef(onPending);
  report.current = onPending;
  useEffect(() => report.current(inputKey, invalid), [inputKey, invalid]);
  useEffect(() => () => report.current(inputKey, false), [inputKey]);
  const { onKeyDown, ...inputProps } = field.inputProps;
  return (
    <label className="ratio-number-field">
      <span className="sr-only">{label}</span>
      <input
        disabled={disabled}
        inputMode="text"
        aria-label={label}
        maxLength={32}
        {...inputProps}
        onFocus={() => {
          inputProps.onFocus();
          onFocus?.();
        }}
        onKeyDown={(e) => {
          onKeyDown(e);
          if (e.key === "Enter" && !field.invalid) onEnter?.();
        }}
      />
      {field.message && (
        <small id={field.errorId} className="field-error">
          {field.message}
        </small>
      )}
    </label>
  );
}
