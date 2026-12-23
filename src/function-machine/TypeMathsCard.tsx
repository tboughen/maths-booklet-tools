import type { ReactNode } from "react";
import { Keyboard } from "lucide-react";
import { FoldCard } from "../site/CardHelp";
import { useLiveField } from "../editor-kit/liveField";
import "../charts/quick-start.css";

export interface TypeChip {
  key: string;
  text: string;
  ok: boolean;
}

/**
 * Type the maths (campaign change 4) for the algebra strand: one live field that reads what the teacher types into
 * the diagram's structure as they type (one undo step per visit, Escape puts the diagram back, unusable text keeps a
 * message under the field and the last good drawing). The chips say how the text was read. Nothing is worked out:
 * a teacher-only pink button (children) does that, only when pressed.
 */
export function TypeMathsCard({
  tool,
  id,
  label,
  value,
  placeholder,
  examples,
  summary,
  help,
  chipsOf,
  disabled,
  onApply,
  onVisitStart,
  children,
}: {
  tool: string;
  id: string;
  label: string;
  /** The diagram as typed text. */
  value: string;
  placeholder: string;
  examples: string[];
  summary: string;
  help: ReactNode;
  /** How a text reads, for the chips. */
  chipsOf: (text: string) => TypeChip[];
  disabled?: boolean;
  /** Draw the text; throw an Error with a teacher-worded reason when it cannot be drawn. */
  onApply: (text: string) => void;
  onVisitStart?: () => void;
  children?: ReactNode;
}) {
  const field = useLiveField({ id, value, apply: onApply, onVisitStart });
  const text = field.draft?.text ?? value;
  const chips = text.trim() ? chipsOf(text) : [];
  return (
    <FoldCard tool={tool} title="Type the maths" icon={Keyboard} defaultOpen summary={summary} help={help}>
      <div className="qs-type">
        <label className="md-type-label">
          {label}
          <input {...field.inputProps} aria-label={label} placeholder={placeholder} disabled={disabled} maxLength={200} spellCheck={false} autoComplete="off" />
        </label>
        {field.message && (
          <p id={field.errorId} className="qs-field-error" role="alert">
            {field.message}
          </p>
        )}
      </div>
      {chips.length > 0 && (
        <>
          <p className="qs-heading">How MathsDock read it</p>
          <ul className="qs-chips" aria-label="How MathsDock read it">
            {chips.map((c, i) => (
              <li key={i} className={`qs-chip${c.ok ? "" : " qs-chip--unread"}`}>
                {c.key && <span>{c.key}</span>}
                <b>{c.text}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      {children}
      {/* Folded, so the first screen keeps to the field and its chips (change 3). */}
      <details className="md-type-more">
        <summary className="qs-heading">You can also type</summary>
        <div className="qs-examples">
        {examples.map((x) => (
          <button
            key={x}
            type="button"
            disabled={disabled}
            onClick={() => {
              try {
                onVisitStart?.();
                onApply(x);
              } catch {
                /* The examples always draw. */
              }
            }}
          >
            {x}
          </button>
        ))}
        </div>
      </details>
    </FoldCard>
  );
}
