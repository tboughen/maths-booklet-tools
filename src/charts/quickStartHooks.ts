import { useCallback, useRef, useState } from "react";
import { runLiveEdit } from "../editor-kit/liveField";

/** An SVG as an <img> data address, so many previews on one page never share ids. */
export const svgThumb = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** What the undo note needs of the page's history (`useDocumentHistory().history`). */
export interface NoteHistory {
  pushes?: number;
  past: readonly unknown[];
}

/**
 * The undo note's state: `say(text)` shows it for the step just recorded, `note` is what to show. The note belongs to
 * that one step, as the toolbar's Reset notice does (`resetStep === pushes`): it closes as soon as any other step is
 * recorded, or the step is undone, so its Undo never takes back a later change. A `say` with no new step shows nothing.
 */
export function useUndoNote(history: NoteHistory) {
  const [note, setNote] = useState<{ text: string; from: number; at?: number; depth?: number } | null>(null);
  const latest = useRef(history);
  latest.current = history;
  const pushes = history.pushes ?? 0,
    depth = history.past.length;
  let shown = note;
  if (note && note.at === undefined) {
    // The first render after `say`: the step recorded with it is the latest one.
    if (pushes > note.from) setNote({ ...note, at: pushes, depth });
    else {
      setNote(null);
      shown = null;
    }
  } else if (note && (note.at !== pushes || note.depth !== depth)) {
    setNote(null);
    shown = null;
  }
  const close = useCallback(() => setNote(null), []);
  const say = useCallback((text: string) => setNote({ text, from: latest.current.pushes ?? 0 }), []);
  return { note: shown?.text ?? null, say, close };
}

let runs = 0;

/**
 * Live typing: the first change typed in a field is a new undo step, and later changes typed in the same field join
 * it, so a whole word typed is one undo step. Any other edit, or leaving the field, starts a new step. The shared
 * history does the merging (`runLiveEdit` and `History.merge`), so typing back to where the field began leaves no
 * step (Escape included), and Undo while the field has the focus ends the run: the next keystroke is a new step.
 */
export function useLiveTyping<T>(history: { commit: (next: T, label?: string) => void }) {
  const session = useRef<string | null>(null);
  const run = useRef("");
  const live = useCallback(
    (key: string, next: T, label?: string) => {
      if (session.current !== key) {
        session.current = key;
        run.current = `${key}#${++runs}`;
      }
      runLiveEdit(run.current, () => history.commit(next, label));
    },
    [history],
  );
  const end = useCallback(() => {
    session.current = null;
  }, []);
  return { live, end, session };
}
