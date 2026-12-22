import { pageHref } from "../site/routes";
import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { equationFromPoints, parseNumericInput } from "../domain/equations";
import type { LineEquation } from "../domain/equations";
import type { StraightObject } from "../domain/types";
import { parseLineInput } from "./lineInput";
import { formatEquation } from "../domain/equations";

interface EquationPanelProps {
  editing?: StraightObject;
  onSubmit: (equation: LineEquation, showEquation: boolean) => void;
  onClose: () => void;
  /** Told when the form holds an equation not yet drawn (optional: an unfinished form locks nothing). */
  onPending?: (pending: boolean) => void;
  /** Told the line the form would draw, as it is typed (null while it cannot be drawn), for a preview on the graph. */
  onPreview?: (equation: LineEquation | null) => void;
  disabled?: boolean;
  persistent?: boolean;
}

export function EquationPanel({
  editing,
  onSubmit,
  onClose,
  onPending = () => {},
  onPreview,
  disabled = false,
  persistent = false,
}: EquationPanelProps) {
  const existing = editing
    ? equationFromPoints(editing.start, editing.end)
    : null;
  const [mode, setMode] = useState<"slope" | "vertical">(
    existing?.kind ?? "slope",
  );
  const [slope, setSlope] = useState(
    existing?.kind === "slope" ? String(existing.slope) : "1",
  );
  const [intercept, setIntercept] = useState(
    existing?.kind === "slope" ? String(existing.intercept) : "0",
  );
  const [verticalX, setVerticalX] = useState(
    existing?.kind === "vertical" ? String(existing.x) : "0",
  );
  const [showEquation, setShowEquation] = useState(
    editing?.equationVisible ?? false,
  );
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [inputMethod, setInputMethod] = useState<"structured" | "typed">(
    "typed",
  );
  const [typed, setTyped] = useState(
    formatEquation(existing ?? { kind: "slope", slope: 1, intercept: 0 }),
  );
  // The panel opens only when asked for, so put the cursor in the equation, ready to type over.
  const typedInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (persistent) return;
    typedInput.current?.focus();
    typedInput.current?.select();
  }, [persistent]);
  const changed = () => {
    setPending(true);
    onPending(true);
    setError("");
  };

  useEffect(() => {
    const next = editing
      ? equationFromPoints(editing.start, editing.end)
      : null;
    setMode(next?.kind ?? "slope");
    if (next?.kind === "slope") {
      setSlope(String(next.slope));
      setIntercept(String(next.intercept));
    } else if (next?.kind === "vertical") setVerticalX(String(next.x));
    setShowEquation(editing?.equationVisible ?? false);
    setTyped(formatEquation(next ?? { kind: "slope", slope: 1, intercept: 0 }));
    setPending(false);
    setError("");
  }, [editing]);

  // Live preview (campaign change 2): the line the form would draw, as it is typed. Nothing is saved until Enter.
  useEffect(() => {
    if (!onPreview) return;
    if (!pending) return onPreview(null);
    let next: LineEquation | null = null;
    try {
      if (inputMethod === "typed") next = parseLineInput(typed);
      else if (mode === "vertical") {
        const x = parseNumericInput(verticalX);
        next = x === null ? null : { kind: "vertical", x };
      } else {
        const m = parseNumericInput(slope),
          c = parseNumericInput(intercept);
        next = m === null || c === null ? null : { kind: "slope", slope: m, intercept: c };
      }
    } catch {
      next = null;
    }
    onPreview(next);
  }, [onPreview, pending, inputMethod, typed, mode, verticalX, slope, intercept]);
  useEffect(() => () => onPreview?.(null), [onPreview]);

  function submit() {
    if (disabled) return;
    if (inputMethod === "typed") {
      try {
        const equation = parseLineInput(typed);
        onPending(false);
        onSubmit(equation, showEquation);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
      return;
    }
    if (mode === "vertical") {
      const x = parseNumericInput(verticalX);
      if (x === null) {
        setError("Enter a valid number or fraction for x.");
        return;
      }
      onPending(false);
      onSubmit({ kind: "vertical", x }, showEquation);
      return;
    }
    const parsedSlope = parseNumericInput(slope);
    const parsedIntercept = parseNumericInput(intercept);
    if (parsedSlope === null || parsedIntercept === null) {
      setError("Enter valid numbers or fractions for m and c.");
      return;
    }
    onPending(false);
    onSubmit(
      { kind: "slope", slope: parsedSlope, intercept: parsedIntercept },
      showEquation,
    );
  }

  return (
    <section
      className="panel-card equation-panel"
      aria-labelledby="equation-panel-title"
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          submit();
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{editing ? "EDIT SELECTED" : "ADD OBJECT"}</p>
          <h2 id="equation-panel-title">
            {editing ? "Edit line equation" : "Line by equation"}
          </h2>
        </div>
        {!persistent && (
          <button
            className="icon-button"
            aria-label="Close equation panel"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        )}
      </div>
      <div
        className="segmented equation-input-method"
        role="group"
        aria-label="Equation entry method"
      >
        <button
          disabled={disabled || pending}
          aria-pressed={inputMethod === "typed"}
          onClick={() => setInputMethod("typed")}
        >
          Type equation
        </button>
        <button
          disabled={disabled || pending}
          aria-pressed={inputMethod === "structured"}
          onClick={() => setInputMethod("structured")}
        >
          Use m and c
        </button>
      </div>
      {inputMethod === "typed" ? (
        <div className="quick-input-panel">
          <label>
            Line equation
            <input
              ref={typedInput}
              aria-label="Line equation"
              aria-describedby={
                error
                  ? "graph-equation-help graph-equation-error"
                  : "graph-equation-help"
              }
              value={typed}
              maxLength={161}
              aria-invalid={!!error}
              disabled={disabled}
              onChange={(event) => {
                setTyped(event.target.value);
                changed();
              }}
            />
          </label>
          <p id="graph-equation-help">For example y = 2x + 1 or x = -3.</p>
          <details>
            <summary>Other graphs</summary>
            <a href={pageHref("value-table-graph")}>Open Plotting quadratics</a>
          </details>
        </div>
      ) : (
        <>
          <div
            className="segmented equation-modes"
            role="group"
            aria-label="Equation form"
          >
            <button
              className={mode === "slope" ? "active" : ""}
              disabled={disabled || pending}
              onClick={() => setMode("slope")}
            >
              y = mx + c
            </button>
            <button
              className={mode === "vertical" ? "active" : ""}
              disabled={disabled || pending}
              onClick={() => setMode("vertical")}
            >
              x = a
            </button>
          </div>
          {mode === "slope" ? (
            <div className="equation-fields">
              <span className="math-prefix">y =</span>
              <label>
                <span className="sr-only">Gradient m</span>
                <input
                  value={slope}
                  aria-invalid={!!error}
                  aria-describedby={error ? "graph-equation-error" : undefined}
                  disabled={disabled}
                  onChange={(event) => {
                    setSlope(event.target.value);
                    changed();
                  }}
                  inputMode="decimal"
                  aria-label="Gradient m"
                />
                <small>m</small>
              </label>
              <span className="math-symbol">x +</span>
              <label>
                <span className="sr-only">Intercept c</span>
                <input
                  value={intercept}
                  aria-invalid={!!error}
                  aria-describedby={error ? "graph-equation-error" : undefined}
                  disabled={disabled}
                  onChange={(event) => {
                    setIntercept(event.target.value);
                    changed();
                  }}
                  inputMode="decimal"
                  aria-label="Intercept c"
                />
                <small>c</small>
              </label>
            </div>
          ) : (
            <div className="equation-fields equation-fields--vertical">
              <span className="math-prefix">x =</span>
              <label>
                <span className="sr-only">Value a</span>
                <input
                  value={verticalX}
                  aria-invalid={!!error}
                  aria-describedby={error ? "graph-equation-error" : undefined}
                  disabled={disabled}
                  onChange={(event) => {
                    setVerticalX(event.target.value);
                    changed();
                  }}
                  inputMode="decimal"
                  aria-label="Value a"
                />
                <small>a</small>
              </label>
            </div>
          )}
        </>
      )}
      <label className="check-row">
        <input
          type="checkbox"
          checked={showEquation}
          disabled={disabled}
          onChange={(event) => {
            setShowEquation(event.target.checked);
            changed();
          }}
        />
        <span>Show equation on the diagram</span>
      </label>
      {error && (
        <p id="graph-equation-error" className="field-error" role="alert">
          {error}
        </p>
      )}
      <button
        disabled={disabled}
        className="primary-panel-button"
        onClick={submit}
      >
        <Plus size={17} />
        {editing ? "Update selected line" : "Add line"}
      </button>
      {(!persistent || pending) && (
        <button
          className="secondary-panel-button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClose}
        >
          Cancel equation edit
        </button>
      )}
    </section>
  );
}
