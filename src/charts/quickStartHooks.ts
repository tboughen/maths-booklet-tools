import { useCallback, useRef, useState } from "react";

/** An SVG as an <img> data address, so many previews on one page never share ids. */
export const svgThumb = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** The undo note's state: `say(text)` shows it, `note` is what to show. */
export function useUndoNote() {
  const [note, setNote] = useState<string | null>(null);
  const close = useCallback(() => setNote(null), []);
  return { note, say: setNote, close };
}

/**
 * Live typing: the first change typed in a field is a new undo step, and later changes typed in the same field
 * replace it, so a whole word typed is one undo step. Any other edit, or leaving the field, starts a new step.
 */
export function useLiveTyping<T>(history: { commit: (next: T, label?: string) => void; replace: (next: T) => void }) {
  const session = useRef<string | null>(null);
  const live = useCallback(
    (key: string, next: T, label?: string) => {
      if (session.current === key) history.replace(next);
      else {
        history.commit(next, label);
        session.current = key;
      }
    },
    [history],
  );
  const end = useCallback(() => {
    session.current = null;
  }, []);
  return { live, end, session };
}
