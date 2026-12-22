import { useCallback, useRef, useState } from "react";

/** What the undo note needs of the page's history (`useDocumentHistory().history`). */
export interface NoteHistory {
  pushes?: number;
  past: readonly unknown[];
}

/**
 * The step note (campaign change 1): after an undoable step that used to ask "Are you sure?" (separating two sets,
 * pasting rows), the toolbar's notice says what happened, with Undo, in place of a confirm dialog. `say(text)` names
 * the step just recorded; pass `note` to `EditorToolbar` as `stepNote`. The note belongs to that one step, as the
 * Start again and example notice does (`History.resetStep`): it closes as soon as any other step is recorded or the
 * step is undone, so its Undo never takes back a later change. A `say` with no new step shows nothing.
 * Start again and examples need no `say`: the toolbar's own notice covers them (`isNoticeStep`).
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
  const text = shown?.text ?? null;
  return { note: text, say, close, stepNote: text ? { text, onClose: close } : undefined };
}
