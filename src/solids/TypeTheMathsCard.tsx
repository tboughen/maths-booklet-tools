import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Keyboard } from "lucide-react";
import { FoldCard } from "../site/CardHelp";
import { useLiveField } from "../editor-kit/liveField";
import "./type-the-maths.css";

/** What a reader made of the typed text: chips to show, or the teacher-worded reason it cannot be drawn. */
export type TypedReading = { chips: { name: string; value: string }[] } | string;

/**
 * "Type the maths" for the geometry tools (campaign change 4; 3D solids, nets and cuboids): the teacher types the
 * shape and its lengths in their own words, and it is drawn as they type (campaign change 2): one undo step for the
 * whole visit, Escape puts back exactly what was there, and text that cannot be drawn yet keeps its reason under the
 * field while the drawing stays as it was. Chips show how it was read. The reader runs in the browser and reads
 * structure only: nothing is calculated or filled in.
 */
export function TypeTheMathsCard({
  tool,
  disabled,
  placeholder,
  examples,
  read,
  onDraw,
  help,
  document,
}: {
  tool: string;
  disabled: boolean;
  placeholder: string;
  examples: string[];
  read: (text: string) => TypedReading;
  /** Draw what was typed. Returns false when it could not be drawn (its reason is shown by the page). */
  onDraw: (text: string) => boolean;
  help: string;
  /**
   * The page's present document. When its shape changes other than by this card's own drawing (toolbar Undo, a
   * field, a drag), the text last drawn no longer describes the drawing, so the card forgets it. What pupils see
   * (every `show`) is not part of the shape: making faces or labels pupil spaces keeps the text.
   */
  document: unknown;
}) {
  // The text last drawn: the field shows it once the teacher leaves, and Escape goes back to the visit's start.
  const [drawn, setDrawn] = useState("");
  const start = useRef("");
  // Set when this card draws (or puts back) in an event, so the render that follows knows the new document is its own.
  const shape = useMemo(() => JSON.stringify(document, (key, v) => (key === "show" ? undefined : v)), [document]);
  const own = useRef(false),
    seen = useRef(shape);
  useEffect(() => {
    if (seen.current !== shape && !own.current) setDrawn("");
    seen.current = shape;
  }, [shape]);
  // After every render: a draw that left the document as it was must not claim the next change.
  useEffect(() => {
    own.current = false;
  });
  const field = useLiveField({
    id: `${tool}-type-${useId()}`,
    value: drawn,
    onVisitStart: () => void (start.current = drawn),
    apply: (text) => {
      const reading = read(text);
      if (typeof reading === "string") throw Error(reading);
      own.current = true;
      if (!onDraw(text.trim())) throw Error("That cannot be drawn. The drawing keeps its last good version.");
      setDrawn(text);
    },
  });
  const text = field.draft?.text ?? drawn;
  const reading = text.trim() ? read(text) : "";
  const { onKeyDown, ...inputProps } = field.inputProps;
  return (
    <FoldCard tool={tool} title="Type the maths" icon={Keyboard} defaultOpen summary={drawn.trim() ? `${drawn.trim()} · drawn` : `Type a shape, such as ${placeholder}`} help={help}>
      <div className="md-type">
        <input
          aria-label="Type the maths"
          maxLength={120}
          disabled={disabled}
          placeholder={placeholder}
          {...inputProps}
          aria-describedby={`${tool}-type-read`}
          onKeyDown={(ev) => {
            if (ev.key === "Escape" && field.draft) {
              own.current = true;
              setDrawn(start.current);
            }
            onKeyDown(ev);
          }}
        />
      </div>
      <div id={`${tool}-type-read`} aria-live="polite">
        {typeof reading !== "string" ? (
          <div className="md-type-chips" role="group" aria-label="How MathsDock read it">
            <span className="md-type-chips-title">How MathsDock read it</span>
            {reading.chips.map((c) => (
              <span key={c.name} className="md-type-chip">
                {c.name} <b>{c.value}</b>
              </span>
            ))}
            <p>Drawn as you type. Escape puts back what was there; Undo too.</p>
          </div>
        ) : (
          field.message && (
            <p id={field.errorId} className="md-type-error" role="alert">
              {field.message}
            </p>
          )
        )}
      </div>
      <div className="md-type-chips" role="group" aria-label="You can type">
        <span className="md-type-chips-title">You can type, for example</span>
        {examples.map((s) => (
          <button key={s} type="button" className="md-type-chip md-type-example" disabled={disabled} onClick={() => {
              // One step each, like an example: drawn at once, Undo puts back what was there.
              own.current = true;
              if (typeof read(s) !== "string" && onDraw(s)) setDrawn(s);
            }}>
            {s}
          </button>
        ))}
      </div>
    </FoldCard>
  );
}
