/**
 * One undo/redo history for every editor (improvement item U7).
 *
 * The history holds whole documents. `done` and `undone` hold the names of the changes, aligned with the end of
 * `past` and the start of `future`, so the toolbar can say "Undo add row" (item U8). Labels are optional:
 * an unnamed change has the empty string.
 */
import { isNoticeStep } from "./labels";

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** done[i] names the change that turned past[i] into the next state. */
  done?: string[];
  /** undone[i] names the change that turns the state before future[i] into future[i]. */
  undone?: string[];
  /** How many steps have been recorded, so each new step has its own number. */
  pushes?: number;
  /**
   * Set only while the latest event was a newly recorded Reset step (U25): that step's number. Undo, redo and any
   * other recorded step clear it (selection and other `replacePresent` changes keep it), so the toolbar's "Resource reset" notice follows the event, not the step's name.
   */
  resetStep?: number;
  /**
   * Live typing (campaign change 2): the typing session that recorded the latest step. A further step from the
   * same session replaces that step's result instead of adding another, so typing "12" in a field is one undo step.
   * Undo, redo and any other step clear it.
   */
  merge?: string;
}

/** One limit for every editor. Older steps fall off the start of the history. */
export const EDITOR_HISTORY_LIMIT = 100;

export interface PushOptions<T> {
  /** Name of the change, for "Undo …" (U8). */
  label?: string;
  /** This step loads a whole resource (Start again or an example) and gets the Undo notice. Defaults to `isNoticeStep(label)`. */
  reset?: boolean;
  /** Changes equal to the present are not recorded. Defaults to `Object.is`. */
  equals?: (a: T, b: T) => boolean;
  limit?: number;
  /** The live typing session making this change (see `History.merge`). */
  merge?: string;
}

const labels = (list: string[] | undefined, length: number, from: "end" | "start") => {
  const source = list ?? [];
  if (source.length === length) return source;
  if (source.length > length) return from === "end" ? source.slice(source.length - length) : source.slice(0, length);
  const padding = Array<string>(length - source.length).fill("");
  return from === "end" ? [...padding, ...source] : [...source, ...padding];
};

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [], done: [], undone: [] };
}

/** Record `next` as a new step and clear redo. */
export function pushHistory<T>(history: History<T>, next: T, options: PushOptions<T> = {}): History<T> {
  const equals = options.equals ?? Object.is;
  if (equals(history.present, next)) return history;
  if (options.merge && history.merge === options.merge && history.past.length) {
    // The same typing session: the step it recorded now ends at `next`. A session typed back to where it began
    // leaves no step at all.
    const before = history.past[history.past.length - 1];
    if (equals(before, next)) return undoToStart(history);
    return { ...history, present: next, future: [] };
  }
  const limit = Math.max(1, options.limit ?? EDITOR_HISTORY_LIMIT);
  const past = [...history.past, history.present];
  const done = [...labels(history.done, history.past.length, "end"), options.label ?? ""];
  const drop = Math.max(0, past.length - limit);
  const pushes = (history.pushes ?? 0) + 1;
  const reset = options.reset ?? isNoticeStep(options.label);
  return { past: past.slice(drop), present: next, future: [], done: done.slice(drop), undone: [], pushes, resetStep: reset ? pushes : undefined, ...(options.merge ? { merge: options.merge } : {}) };
}

/**
 * Cancel the live typing session `merge` (Escape): its step is dropped without being kept for redo, so the
 * document is exactly what it was before the session. Any other history is returned unchanged.
 */
export function cancelMerge<T>(history: History<T>, merge: string): History<T> {
  return history.merge === merge && history.past.length ? undoToStart(history) : history;
}

/** Drop the latest step without keeping it for redo (a typing session that ended where it began). */
function undoToStart<T>(history: History<T>): History<T> {
  const done = labels(history.done, history.past.length, "end");
  return { past: history.past.slice(0, -1), present: history.past[history.past.length - 1], future: [], done: done.slice(0, -1), undone: [], pushes: history.pushes };
}

export function undoHistory<T>(history: History<T>): History<T> {
  if (!history.past.length) return history;
  const done = labels(history.done, history.past.length, "end");
  const undone = labels(history.undone, history.future.length, "start");
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future],
    done: done.slice(0, -1),
    undone: [done[done.length - 1], ...undone],
    pushes: history.pushes,
  };
}

export function redoHistory<T>(history: History<T>): History<T> {
  if (!history.future.length) return history;
  const done = labels(history.done, history.past.length, "end");
  const undone = labels(history.undone, history.future.length, "start");
  return {
    past: [...history.past, history.present],
    present: history.future[0],
    future: history.future.slice(1),
    done: [...done, undone[0]],
    undone: undone.slice(1),
    pushes: history.pushes,
  };
}

/** Change the present without making an undo step (selection, recovery). */
export function replacePresent<T>(history: History<T>, present: T): History<T> {
  return history.present === present ? history : { ...history, present };
}

/** The name of the step Undo would reverse, or "" when it has none. */
export const undoLabel = <T,>(history: History<T>) => (history.past.length ? (labels(history.done, history.past.length, "end").at(-1) ?? "") : "");
/** The name of the step Redo would restore, or "" when it has none. */
export const redoLabel = <T,>(history: History<T>) => (history.future.length ? (labels(history.undone, history.future.length, "start")[0] ?? "") : "");
