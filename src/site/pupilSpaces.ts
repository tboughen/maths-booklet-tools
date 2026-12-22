/**
 * The honest answer model (diagram usability campaign, change 1, Dec 2026), the same in every tool:
 *
 * - `CopyStatus`: the status line in the foot strip. It always says which copy the screen shows, how many pupil
 *   spaces there are and how many have a saved answer, and the print size: "Pupil copy · 2 pupil spaces (1 with
 *   answer) · Prints at 12.0 × 8.4 cm". With Show answers on it turns pink, "Teacher copy · answers showing". A
 *   pupil space with no saved answer is flagged in amber with "Add one", which opens that space's options box.
 * - `pupilSpaceGhost`: the pink dashed, teacher-only box drawn round every pupil space on the drawing (amber when no
 *   answer is saved), the pattern Nets and Measures started. It is a class on the tool's own click target, so like
 *   handles and focus rings it is never part of an export.
 *
 * Nothing here calculates or fills an answer: "Add one" only opens the box for the teacher to type it.
 */
import "./pupil-spaces.css";

export interface PupilSpaceCount {
  /** Every place pupils are expected to write or draw something. */
  spaces: number;
  /** How many of them have a saved answer, so the answers copy shows something there. */
  answered: number;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "2 pupil spaces (1 with answer)", or "no pupil spaces yet". */
export function pupilSpaceWords({ spaces, answered }: PupilSpaceCount): string {
  if (spaces <= 0) return "no pupil spaces yet";
  return `${plural(spaces, "pupil space")} (${answered} with answer${answered === 1 ? "" : "s"})`;
}

/** "1 pupil space has no answer saved", or "" when every pupil space has one. */
export function missingAnswerWords({ spaces, answered }: PupilSpaceCount): string {
  const missing = Math.max(0, spaces - answered);
  if (!missing) return "";
  return missing === 1 ? "1 pupil space has no answer saved" : `${missing} pupil spaces have no answer saved`;
}

/** The note for the Download menu's answers copy when it would look the same as the pupil copy. */
export function answersCopyNote(count: PupilSpaceCount): string | undefined {
  if (count.spaces <= 0) return "No pupil spaces yet, so it matches the pupil copy.";
  if (count.answered <= 0) return "No answers saved yet, so it matches the pupil copy.";
  if (count.answered < count.spaces) return `${missingAnswerWords(count)}.`;
  return undefined;
}

/** Opens the options box of the first pupil space with no saved answer, where the teacher can type it. */
export function openFirstMissingAnswer(from: Element | null) {
  const card = from?.closest(".editor-card") ?? document;
  const target = card.querySelector<HTMLElement | SVGElement>("[data-missing-answer]") as HTMLElement | null;
  if (!target) return false;
  target.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  // An SVG target (a triangle's angle wedge) has no click(): send the same keyboard-style click a button gets.
  if (typeof target.click === "function") target.click();
  else target.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
  return true;
}

/**
 * Props for a tool's click target over a pupil space: the pink dashed teacher-only ghost, or amber when no answer
 * is saved (which "Add one" in the status line finds). Not a pupil space: no class at all.
 */
export function pupilSpaceGhost(space: boolean, answered = true): { className: string; "data-missing-answer"?: "" } {
  if (!space) return { className: "" };
  return answered ? { className: "md-ghost" } : { className: "md-ghost md-ghost-missing", "data-missing-answer": "" };
}

/** Counts a list of labels: pupil spaces are `hidden`, answered when their text is not empty. */
export function countPupilSpaces<T>(items: readonly T[], isSpace: (item: T) => boolean, hasAnswer: (item: T) => boolean): PupilSpaceCount {
  let spaces = 0,
    answered = 0;
  for (const item of items)
    if (isSpace(item)) {
      spaces++;
      if (hasAnswer(item)) answered++;
    }
  return { spaces, answered };
}
