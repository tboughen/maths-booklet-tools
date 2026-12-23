import { houseVisibility, type HouseLabel } from "../editor-kit/houseLabelVisibility";

/**
 * The words a label holds after `typed` is typed into its field, worked out from the label as it was when the
 * teacher came into the field (never from the label as it changes under the typing): a pupil space stays a pupil
 * space and keeps the words as its saved answer, a letter stays a letter, and a number on an empty place is given.
 * Shared by the house-label tools: geometry figures, angle diagrams, and area and perimeter.
 */
export function typedLabel<L extends HouseLabel>(before: L, typed: string): L {
  const l: L = { ...before };
  const x = typed.trim();
  const space = houseVisibility(before) === "hidden" && before.state !== "symbol";
  if (space) {
    l.answer = x;
    // Clearing a saved answer leaves the place out, as before; a pupil space made with no answer stays one.
    if (!x && before.answer) l.state = "blank";
    return l;
  }
  l.text = x;
  if (!x && (l.state === "value" || l.state === "symbol")) l.state = l.answer ? "hidden" : "blank";
  else if (x && l.state === "blank" && !before.text) l.state = /\d/.test(x) && !l.answer ? "value" : "symbol";
  else if (x && l.state === "value" && !/\d/.test(x)) l.state = "symbol";
  else if (x && l.state === "symbol" && /\d/.test(x) && !l.answer) l.state = "value";
  return l;
}
