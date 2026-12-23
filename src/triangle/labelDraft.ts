import {
  editLabel,
  label,
  getLabel,
  textOf,
  validate,
  point,
  dot,
  sub,
  unit,
  type Envelope,
  type Label,
} from "../../packages/triangle-core/src";
import type { Visibility } from "../editor-kit/visibility";

export type LabelDraft = {
  ref: string;
  value: Label;
  text: string;
  mark: Envelope["document"]["angles"][number]["mark"];
  ticks: number;
  arrows: number;
  dashed: boolean;
  footName: string;
};

export function labelDraft(e: Envelope, ref: string): LabelDraft {
  const l = ref.startsWith("r:")
      ? (e.document.triangles.find((t) => `r:${t.id}` === ref)!.area ??
        label("", "blank", "cm²"))
      : getLabel(e, ref),
    [kind, id] = ref.split(":"),
    angle = e.document.angles.find((a) => a.id === id),
    edge = e.document.edges.find((a) => a.id === id);
  return {
    ref,
    value: structuredClone(l),
    text: textOf(e, l),
    mark: kind === "a" ? angle!.mark : "none",
    ticks: kind === "e" ? edge!.ticks : 0,
    arrows: kind === "e" ? (edge!.arrows ?? 0) : 0,
    dashed: kind === "e" ? edge!.dashed : false,
    footName:
      kind === "h" ? e.document.heights.find((h) => h.id === id)!.footName : "",
  };
}

/** What pupils see of a triangle label (the usability pilot's three words): a given or an unknown shows; a blank
 * or an answer line is a pupil space; a hidden label is left out. Given its ref (and an angle's mark), an untouched
 * label (blank, no saved answer, not made a pupil space this session, and no arc on an angle) reads as left out: it
 * prints nothing on either copy, so it is not a pupil space (audit GEO-01). The saved state is unchanged. */
export const seesOfLabel = (l: Label, ref?: string, mark?: LabelDraft["mark"]): Visibility =>
  l.state === "hidden"
    ? "omit"
    : l.state === "answer-line"
      ? "hidden"
      : l.state === "blank"
        ? ref !== undefined && untouched(l, ref, mark)
          ? "omit"
          : "hidden"
        : "show";
const untouched = (l: Label, ref: string, mark?: LabelDraft["mark"]) =>
  !l.answer && !away.has(ref) && (mark === undefined || mark === "none" || mark === "right");
/** What pupils see of the label at `ref` in a diagram. */
export const seesAt = (e: Envelope, ref: string): Visibility =>
  seesOfLabel(getLabel(e, ref), ref, e.document.angles.find((a) => `a:${a.id}` === ref)?.mark);
// This session's last state of each kind for a label, so Show after a pupil space brings back an unknown x, and a
// pupil space after Show brings back its answer line.
const lastState = new Map<string, Label["state"]>();
/** A new diagram starts with no memory of the last one's labels. */
const away = new Set<string>();
export const forgetLabelStates = () => {
  lastState.clear();
  away.clear();
};
/** The teacher made this label a pupil space (or left it out) this session: typing then never makes it print. */
export const chosenAway = (ref: string) => away.has(ref);
/** The saved state for a new choice of what pupils see. */
export function stateFor(ref: string, l: Label, v: Visibility, mark?: LabelDraft["mark"]): Label["state"] {
  const now = seesOfLabel(l, ref, mark);
  if (v === "show") away.delete(ref);
  else away.add(ref);
  // Leave out on an untouched blank saves it as left out, so it never reads as a pupil space later.
  if (now === v) return v === "omit" ? "hidden" : savedSpace(l.state, l, v, mark);
  lastState.set(`${ref}:${now}`, l.state);
  return v === "omit" ? "hidden" : savedSpace(lastState.get(`${ref}:${v}`) ?? (v === "show" ? "value" : "blank"), l, v, mark);
}
/**
 * A pupil space must be saved, so it lasts beyond this session and Undo reverses it (GEO-01 follow-up): an untouched
 * blank (no text, no saved answer, no arc) reads as left out once this session's memory is gone, so Pupil space saves it as
 * an answer line, which prints a line for pupils on the pupil copy.
 */
const savedSpace = (state: Label["state"], l: Label, v: Visibility, mark?: LabelDraft["mark"]): Label["state"] =>
  v === "hidden" && state === "blank" && !l.answer && !l.text.trim() && (mark === undefined || mark === "none" || mark === "right") ? "answer-line" : state;

/**
 * The state a label takes while its words are typed, from its state when the teacher came into the field (wave B):
 * - an empty label shows what is typed as a given (unless the teacher chose a pupil space for it this session);
 * - an unknown that becomes a number or a length is a given (GEO-04: "6" typed over "c" is no longer "Unknown: 6");
 * - a given typed as a letter alone is an unknown;
 * - a pupil space, an answer line or a left-out label keeps its state whatever is typed.
 * Each step is a visible, undoable change of the "Shows" choice, never an answer worked out.
 */
export function typedState(start: Label["state"], held: boolean, text: string, fixed = false): Label["state"] {
  if (fixed) return start;
  const t = text.trim();
  if (start === "blank") return !held && t ? "value" : "blank";
  if (start === "symbol" && /\d/.test(t)) return "value";
  if (start === "value" && t && !/\d/.test(t)) return "symbol";
  return start;
}

export function labelState(
  draft: LabelDraft,
  state: Label["state"],
): Partial<LabelDraft> {
  return {
    value: { ...draft.value, state },
    text:
      state === "symbol" && !draft.text && !draft.value.shared
        ? "x"
        : draft.text,
  };
}

export function applyLabelDraft(e: Envelope, draft: LabelDraft) {
  let source = e;
  if (
    draft.ref.startsWith("r:") &&
    !e.document.triangles.find((t) => `r:${t.id}` === draft.ref)?.area
  ) {
    source = structuredClone(e);
    const t = source.document.triangles.find((t) => `r:${t.id}` === draft.ref);
    if (!t) throw Error("Choose an existing triangle for this area.");
    t.area = label("", "blank", "cm²");
  }
  const n = editLabel(source, draft.ref, { ...draft.value, text: draft.text }),
    [kind, id] = draft.ref.split(":");
  if (kind === "a")
    n.document.angles.find((a) => a.id === id)!.mark = draft.mark;
  if (kind === "e") {
    const edge = n.document.edges.find((a) => a.id === id)!;
    edge.ticks = draft.ticks;
    // No arrows leaves the field out, so the saved file is unchanged.
    if (draft.arrows) edge.arrows = draft.arrows;
    else delete edge.arrows;
    edge.dashed = draft.dashed;
  }
  if (kind === "h")
    n.document.heights.find((h) => h.id === id)!.footName = draft.footName;
  return validate(n);
}

export function canMarkRight(e: Envelope, ref: string) {
  const a = e.document.angles.find((a) => `a:${a.id}` === ref);
  return (
    !!a &&
    Math.abs(
      dot(
        unit(sub(point(e, a.from), point(e, a.vertex))),
        unit(sub(point(e, a.to), point(e, a.vertex))),
      ),
    ) <= 1e-5
  );
}
