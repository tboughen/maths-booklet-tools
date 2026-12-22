import { useState } from "react";
import { Keyboard } from "lucide-react";
import { FoldCard } from "../site/CardHelp";
import { describe, describeExamples, type Reading } from "../../packages/bar-model-core/src/describe";

/**
 * "Type the maths" (campaign change 4): the teacher types the problem in their own notation; chips
 * show how it was read as they type; Draw (or Enter, or an example chip) draws the structure and
 * labels only, as one undoable step. The only route to a worked value is the separate pink,
 * teacher-only button, which the page offers while the drawn sections are still there.
 */
export function TypeTheMaths({
  disabled,
  drawn,
  workOut,
  onDraw,
  onWorkOut,
}: {
  disabled: boolean;
  /** What the last drawing read, for the card's one-line summary. */
  drawn: string;
  /** The pink button, when the last reading has a value to work out and its sections are still drawn. */
  workOut: { button: string; note: string } | null;
  onDraw: (reading: Reading, typed: string) => void;
  onWorkOut: () => void;
}) {
  const [text, setText] = useState("");
  const reading = text.trim() ? describe(text) : "";
  const draw = (typed: string) => {
    const r = describe(typed);
    if (typeof r !== "string") onDraw(r, typed.trim());
  };
  return (
    <FoldCard
      tool="bar-model"
      title="Type the maths"
      icon={Keyboard}
      defaultOpen
      summary={drawn ? `${drawn} · drawn` : "Type a problem, such as share £60 in the ratio 3:2"}
      help="Type the problem as you would write it. MathsDock draws the bars and labels only; it never works out an answer unless you press the pink button."
    >
      <form
        className="bm-type"
        onSubmit={(ev) => {
          ev.preventDefault();
          draw(text);
        }}
      >
        <input
          aria-label="Type the maths"
          value={text}
          maxLength={120}
          disabled={disabled}
          placeholder="share £60 in the ratio 3:2"
          aria-invalid={typeof reading === "string" && !!reading && !reading.startsWith("Not read") ? true : undefined}
          onChange={(ev) => setText(ev.target.value)}
        />
        <button type="submit" className="bm-type-draw" disabled={disabled || typeof reading === "string"}>
          Draw
        </button>
      </form>
      {typeof reading !== "string" ? (
        <div className="bm-chips" aria-label="How MathsDock read it" role="group">
          <span className="bm-chips-title">How MathsDock read it</span>
          {reading.chips.map((c) => (
            <span key={c.name} className={`bm-chip${c.assumed ? " bm-chip--assumed" : ""}`} title={c.assumed ? "A choice MathsDock made; change it on the drawing" : undefined}>
              {c.name} <b>{c.value}</b>
            </span>
          ))}
          <p>Draws the bars and labels only. Press Draw or Enter; Undo puts back your model.</p>
        </div>
      ) : (
        reading && <p className={reading.startsWith("Not read") ? "bm-type-help" : "bm-type-error"} role={reading.startsWith("Not read") ? undefined : "alert"}>{reading}</p>
      )}
      {workOut && (
        <div className="bm-workout">
          <button type="button" className="bm-workout-button" disabled={disabled} onClick={onWorkOut}>
            {workOut.button}
          </button>
          <p>{workOut.note}</p>
        </div>
      )}
      <div className="bm-chips" role="group" aria-label="You can also type">
        <span className="bm-chips-title">You can type</span>
        {describeExamples.map((s) => (
          <button
            key={s}
            type="button"
            className="bm-chip bm-chip--example"
            disabled={disabled}
            onClick={() => {
              setText(s);
              draw(s);
            }}
          >
            {s}
          </button>
        ))}
      </div>
    </FoldCard>
  );
}
