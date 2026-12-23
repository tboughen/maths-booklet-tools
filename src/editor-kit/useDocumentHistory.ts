import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { cancelMerge, createHistory, pushHistory, redoHistory, redoLabel, replacePresent, undoHistory, undoLabel, type History } from "./history";
import { handleUndoKeys } from "./shortcuts";
import { DocumentChangeContext } from "./documentChange";
import { liveEditSession, liveEditSessions, registerLiveEditCancel } from "./liveField";

export interface DocumentHistoryOptions<T> {
  /** Treat a change equal to the present as no change (no undo step). */
  equals?: (a: T, b: T) => boolean;
  limit?: number;
  /** Start from an existing history instead of a single document (tests, restored sessions). */
  from?: History<T>;
}

/**
 * The shared undo/redo history for an editor's document (improvement item U7). `commit` records a change,
 * `replace` changes the present without an undo step, and `setHistory` is there for whole-history moves such as
 * loading a file that the page has already turned into one undoable step.
 */
export function useDocumentHistory<T>(initial: T | (() => T), options: DocumentHistoryOptions<T> = {}) {
  const [history, setHistory] = useState<History<T>>(() => options.from ?? createHistory(typeof initial === "function" ? (initial as () => T)() : initial));
  const settings = useRef(options);
  settings.current = options;
  const latest = useRef(history);
  latest.current = history;
  // The live typing session this history may drop on Escape (see `cancelLiveEdit`).
  const unregister = useRef<(() => void) | null>(null);
  useEffect(() => () => unregister.current?.(), []);
  const commit = useCallback((next: T, label?: string) => {
    // A change made while a live field applies what is being typed joins that field's one undo step.
    const merge = liveEditSession();
    if (merge) {
      unregister.current?.();
      const cancel = () => {
        if (latest.current.merge !== merge || !latest.current.past.length) return false;
        setHistory(h => cancelMerge(h, merge));
        return true;
      };
      // Under every open session's key: a field whose page records its own typing run inside the field's visit
      // (charts, Venn) drops that run's step on Escape, putting back the exact document the visit began with.
      const offs = [...new Set([...liveEditSessions(), merge])].map(key => registerLiveEditCancel(key, cancel));
      unregister.current = () => offs.forEach(off => off());
    }
    setHistory(h => pushHistory(h, next, { ...settings.current, label, ...(merge ? { merge } : {}) }));
  }, []);
  const undo = useCallback(() => setHistory(undoHistory), []);
  const redo = useCallback(() => setHistory(redoHistory), []);
  const replace = useCallback((next: T) => setHistory(h => replacePresent(h, next)), []);
  const changed = useContext(DocumentChangeContext);
  // Every recorded step, undo and redo makes a new `past`; `replace` keeps it.
  const steps = useRef(history.past);
  useEffect(() => {
    if (steps.current === history.past) return;
    steps.current = history.past;
    changed?.(history.past.length ? "changed" : "undone");
  }, [history.past, changed]);
  return useMemo(
    () => ({
      history,
      setHistory,
      present: history.present,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      undoLabel: undoLabel(history),
      redoLabel: redoLabel(history),
      commit,
      undo,
      redo,
      replace,
    }),
    [history, commit, undo, redo, replace],
  );
}

/** Listen for the shared undo keys while the editor is the active page. */
export function useUndoKeys(active: boolean, actions: { undo: () => void; redo: () => void; blocked?: boolean }) {
  const latest = useRef(actions);
  latest.current = actions;
  useEffect(() => {
    if (!active) return;
    const listener = (event: KeyboardEvent) => {
      handleUndoKeys(event, latest.current);
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [active]);
}
