import { useMemo } from "react";
import { Keyboard } from "lucide-react";
import { FoldCard } from "../site/CardHelp";
import { activeMasks, type Envelope } from "../../packages/venn-core/src";
import { readStatement, regionsMatch, sortProblem, sortedRegions, type Reading } from "../../packages/venn-core/src/typeTheMaths";
import { LiveField } from "../charts/LiveField";

const EXAMPLES = ["ξ = 1-15, A = prime, B = factors of 12", "A = {1, 2, 3, 6}, B = {2, 4, 6, 8}", "ξ = 1-30, A = even, B = multiples of 3, C = square"];

/**
 * Type the maths (campaign change 4): the teacher types the sets in their own notation; the chips show how it was
 * read, and the circles and definitions are drawn as they type. Nothing goes in a region until the teacher presses
 * the pink "Sort the numbers into regions" (one undo step).
 */
export function VennTypeCard({
  e,
  text,
  disabled,
  onText,
  onDone,
  onSort,
  onAllSpaces,
}: {
  e: Envelope;
  text: string;
  disabled: boolean;
  /** The typed statement changed: draw it (returns an error in teacher words, or null). */
  onText: (text: string, reading: Reading) => string | null;
  onDone: () => void;
  onSort: (reading: Reading) => void;
  onAllSpaces: () => void;
}) {
  const reading = useMemo(() => readStatement(text), [text]);
  const problem = text.trim() ? sortProblem(e, reading) : "Type the sets first.";
  const sorted = !problem && regionsMatch(e, reading);
  const count = reading.universe?.numbers?.length ?? 0;
  const regions = problem ? 0 : [...sortedRegions(e, reading).keys()].length;
  const withContent = activeMasks(e).filter((m) => e.document.regions[m].text.trim() && e.document.regions[m].visibility !== "hidden").length;
  const chips = [
    ...(reading.universe ? [{ key: "ξ", text: reading.universe.chip, ok: !!reading.universe.test }] : []),
    ...reading.sets.map((s) => ({ key: "ABC"[s.index - 1], text: s.chip, ok: !!s.test || !!s.list })),
    ...(reading.sets.length ? [{ key: "", text: `${e.document.sets} ${e.document.sets === 1 ? "circle" : "overlapping circles"}`, ok: true }] : []),
    ...reading.unread.map((u) => ({ key: "?", text: `not read: "${u.slice(0, 24)}"`, ok: false })),
  ];
  const summary = !text.trim() ? "ξ = 1-20, A = multiples of 3, …" : [reading.universe && `ξ ${reading.universe.chip}`, reading.sets.length && `${reading.sets.length} ${reading.sets.length === 1 ? "set" : "sets"}`, sorted && `${count} numbers sorted`].filter(Boolean).join(" · ");
  return (
    <FoldCard
      tool="venn"
      title="Type the maths"
      icon={Keyboard}
      defaultOpen
      summary={summary}
      help="Type the sets as you would write them on the board. MathsDock draws the circles and prints the definitions as you type. Numbers go into regions only when you press Sort."
    >
      <div className="qs-type">
        <LiveField
          label="Type the sets"
          multiline
          value={text}
          maxLength={400}
          placeholder="ξ = 1-20, A = multiples of 3, B = even"
          disabled={disabled}
          onType={(t) => onText(t, readStatement(t))}
          onDone={onDone}
        />
      </div>
      {chips.length > 0 && (
        <>
          <p className="qs-heading">How MathsDock read it</p>
          <ul className="qs-chips" aria-label="How MathsDock read it">
            {chips.map((c, i) => (
              <li key={i} className={`qs-chip${c.ok ? "" : " qs-chip--unread"}`}>
                {c.key && c.key !== "?" && <span>{c.key}</span>}
                <b>{c.text}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      <button type="button" className="qs-teacher" disabled={disabled || !!problem} onClick={() => onSort(reading)}>
        {sorted ? `Sorted: ${count} numbers in ${regions} regions` : "Sort the numbers into regions"}
      </button>
      <p className="qs-teacher-note">
        {problem && text.trim() ? problem : "Teacher only. Nothing is placed until you press it; one undo step."}
      </p>
      <button type="button" className="qs-teacher" disabled={disabled || withContent === 0} onClick={onAllSpaces}>
        Make every region a pupil space
      </button>
      <p className="qs-teacher-note">Keeps the numbers as hidden answers; pupils see empty regions. Or double-click one region.</p>
      <p className="qs-heading">You can also type</p>
      <div className="qs-examples">
        {EXAMPLES.map((x) => (
          <button key={x} type="button" disabled={disabled} onClick={() => {
            onText(x, readStatement(x));
            onDone();
          }}>
            {x}
          </button>
        ))}
      </div>
    </FoldCard>
  );
}
