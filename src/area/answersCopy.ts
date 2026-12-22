import { renderSvg, type Envelope } from "../../packages/area-core/src";
import { answerArt } from "../export/worked";

/** The answers copy would print nothing more than the pupil copy: no pupil space has a saved answer (audit GEO-29). */
export function answersMatchPupil(e: Envelope) {
  try {
    return answerArt(renderSvg(e, "answer"), e, true) === renderSvg(e, "pupil");
  } catch {
    return false;
  }
}
/** The answers switch's note when the answers copy would match the pupil copy, in place of "Downloads show the answers too". */
export const noAnswersNote = (spaces: number) =>
  spaces === 0
    ? "Nothing is left for pupils, so downloads match the pupil copy."
    : `No answer is saved for the pupil ${spaces === 1 ? "space" : "spaces"}, so downloads match the pupil copy. Click ${spaces === 1 ? "it" : "one"} and type the answer.`;
