import { AlertTriangle, Eye } from "lucide-react";
import { ResourceSize } from "./ResourceSize";
import { missingAnswerWords, openFirstMissingAnswer, pupilSpaceWords, type PupilSpaceCount } from "./pupilSpaces";

/**
 * The foot strip's status line: which copy is showing, the pupil spaces and the print size. It takes the place of
 * `ResourceSize` and keeps its words, so the print size still reads "Prints at …, whatever the zoom".
 */
export function CopyStatus({
  teacher,
  count,
  width,
  height,
  pending,
  error,
  onAddAnswer,
  noAnswerModel,
}: {
  /** Show answers is on: the screen shows the teacher copy. */
  teacher: boolean;
  count: PupilSpaceCount;
  width?: number;
  height?: number;
  pending?: boolean;
  error?: boolean;
  /** What "Add one" does. By default it opens the first flagged pupil space on the drawing. */
  onAddAnswer?: () => void;
  /** For a tool that cannot save answers for its pupil spaces: said in place of the flag, with no "Add one". */
  noAnswerModel?: string;
}) {
  const missing = noAnswerModel && count.spaces > count.answered ? "" : missingAnswerWords(count);
  return (
    <>
      <span className={`md-copy-status${teacher ? " md-copy-teacher" : ""}`} data-testid="copy-status">
        <Eye size={15} aria-hidden="true" />
        <b>{teacher ? "Teacher copy" : "Pupil copy"}</b>
        {teacher && <span className="md-copy-part">answers showing</span>}
        <span className="md-copy-part">{pupilSpaceWords(count)}</span>
        {noAnswerModel && count.spaces > count.answered && <span className="md-copy-part">{noAnswerModel}</span>}
      </span>
      <ResourceSize width={width} height={height} pending={pending} error={error} />
      {missing && (
        <span className="md-copy-missing" role="status">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>{missing}</span>
          <button
            type="button"
            className="md-copy-add"
            title="Opens the pupil space so you can type its answer. Nothing is filled in for you."
            onClick={(event) => {
              if (onAddAnswer) onAddAnswer();
              else openFirstMissingAnswer(event.currentTarget);
            }}
          >
            Add one
          </button>
        </span>
      )}
    </>
  );
}

