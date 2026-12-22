import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent } from "react";

/**
 * Live fields (campaign change 2, Dec 2026): a field applies what the teacher types as they type it. Text that
 * cannot be used yet stays in the field with a teacher-worded message under it, the last good diagram stays
 * drawn, and nothing else on the page is locked: the toolbar and the exports carry on with the last good diagram.
 *
 * - `apply(text)` throws an Error whose message is the teacher-worded reason; otherwise the change is made.
 * - Every change one field makes while it has the focus is one undo step (see `History.merge`).
 * - The message waits until the teacher pauses, presses Enter or leaves the field, so "-" on the way to "-5" is
 *   not flagged mid-word.
 * - Escape cancels the visit: the field and the diagram go back to the value they had when the teacher came
 *   into the field, and the visit leaves no undo step. A visit whose text cannot be used lasts until it is fixed
 *   or put back, even if the teacher clicks elsewhere in between.
 */

let session: string | null = null,
  sessions = 0;

/** The live typing session making the present change, if any (read by the shared history). */
export const liveEditSession = () => session;

/** Run `change` as part of a typing session, so the history keeps the session's changes as one step. */
export function runLiveEdit<T>(key: string, change: () => T): T {
  const outer = session;
  session = key;
  try {
    return change();
  } finally {
    session = outer;
  }
}

/** A field's unfinished text. `error` is set when the text cannot be used; `shown` once the teacher has paused. */
export interface LiveDraft {
  text: string;
  error?: string;
  shown?: boolean;
}

/** Where drafts are kept: inside the field, or in the editor so a draft outlives a box that closes. */
export interface LiveDraftStore {
  get: (id: string) => LiveDraft | undefined;
  set: (id: string, draft: LiveDraft | undefined) => void;
}

/** How long typing must pause before an unusable value's message shows. */
export const LIVE_MESSAGE_DELAY = 900;

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export interface LiveFieldOptions {
  /** A stable id: the draft key and the base of the message id. */
  id: string;
  /** The diagram's value, as the field shows it. */
  value: string;
  /** Use the typed text. Throw an Error with the teacher-worded reason when it cannot be used. */
  apply: (text: string) => void;
  store?: LiveDraftStore;
  /** Changing it drops the draft of a field that is not being typed in (a group applied together). */
  resetKey?: unknown;
}

/** The live field behaviour, for any text input. Spread `inputProps` on the input; show `message` under it. */
export function useLiveField({ id, value, apply, store, resetKey }: LiveFieldOptions) {
  const [own, setOwn] = useState<LiveDraft | undefined>();
  const draft = store ? store.get(id) : own;
  const latest = useRef({ draft, store, apply, value });
  latest.current = { draft, store, apply, value };
  const put = useCallback(
    (next: LiveDraft | undefined) => {
      latest.current.draft = next;
      const s = latest.current.store;
      if (s) s.set(id, next);
      else setOwn(next);
    },
    [id],
  );
  const key = useRef<string | null>(null),
    timer = useRef<number | undefined>(undefined),
    focused = useRef(false),
    // The diagram's value when the visit began, which Escape goes back to.
    start = useRef<string | null>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // A good draft that is not being typed in follows the diagram (undo, a drag, another field).
  useEffect(() => {
    if (!focused.current && latest.current.draft && !latest.current.draft.error) put(undefined);
  }, [value, put]);

  useEffect(() => {
    if (!focused.current && latest.current.draft) {
      window.clearTimeout(timer.current);
      put(undefined);
    }
  }, [resetKey, put]);

  const reveal = useCallback(() => {
    window.clearTimeout(timer.current);
    const d = latest.current.draft;
    if (d?.error && !d.shown) put({ ...d, shown: true });
  }, [put]);

  const change = useCallback(
    (text: string) => {
      key.current ??= `${id}#${++sessions}`;
      window.clearTimeout(timer.current);
      try {
        if (text !== latest.current.value || latest.current.draft?.error) runLiveEdit(key.current, () => latest.current.apply(text));
        put({ text });
      } catch (error) {
        const shown = latest.current.draft?.error ? latest.current.draft.shown : false;
        put({ text, error: messageOf(error), shown });
        if (!shown) timer.current = window.setTimeout(reveal, LIVE_MESSAGE_DELAY);
      }
    },
    [id, put, reveal],
  );

  /** Leave the text: a used value shows as the diagram writes it, an unusable one keeps its message. */
  const settle = useCallback(() => {
    const d = latest.current.draft;
    if (!d) return;
    if (d.error) reveal();
    else put(undefined);
  }, [put, reveal]);

  const restore = useCallback(() => {
    window.clearTimeout(timer.current);
    const before = start.current;
    if (key.current && before !== null && before !== latest.current.value) {
      try {
        // In the same session, so the history drops the visit's step rather than adding one.
        runLiveEdit(key.current, () => latest.current.apply(before));
      } catch {
        /* The diagram keeps its last good value. */
      }
    }
    put(undefined);
  }, [put]);

  const errorId = `${id}-live-error`;
  const message = draft?.error && draft.shown ? draft.error : "";
  return {
    draft,
    /** The teacher-worded reason the typed text is not drawn (empty until the teacher pauses). */
    message,
    errorId,
    /** True while the field holds text that is not drawn. */
    invalid: !!draft?.error,
    restore,
    change,
    inputProps: {
      value: draft?.text ?? value,
      "aria-invalid": message ? true : undefined,
      "aria-describedby": message ? errorId : undefined,
      "data-live-invalid": draft?.error ? "true" : undefined,
      onFocus: () => {
        focused.current = true;
        // A visit still holding text that can't be used carries on; otherwise a new visit begins.
        if (!latest.current.draft?.error) {
          key.current = null;
          start.current = latest.current.value;
        }
      },
      onChange: (event: ChangeEvent<HTMLInputElement>) => change(event.target.value),
      onBlur: (_event: FocusEvent<HTMLInputElement>) => {
        focused.current = false;
        settle();
        if (!latest.current.draft?.error) key.current = null;
      },
      onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
          event.preventDefault();
          settle();
          // Enter on a usable value ends the visit: what was typed stays, and Escape no longer takes it back.
          if (!latest.current.draft?.error) {
            key.current = null;
            start.current = latest.current.value;
          }
        }
        if (event.key === "Escape" && latest.current.draft) {
          event.preventDefault();
          event.stopPropagation();
          restore();
        }
      },
    },
  };
}

/** A registry of live drafts kept by the editor, so a page can say when an export uses the last good diagram. */
export function useLiveDrafts() {
  const [entries, setEntries] = useState<Record<string, LiveDraft>>({});
  const current = useRef(entries);
  const set = useCallback((id: string, draft?: LiveDraft) => {
    const next = { ...current.current };
    if (draft) next[id] = draft;
    else delete next[id];
    current.current = next;
    setEntries(next);
  }, []);
  const get = useCallback((id: string) => current.current[id], []);
  const clear = useCallback(() => {
    current.current = {};
    setEntries({});
  }, []);
  const invalid = Object.values(entries).filter((d) => d.error).length;
  return { entries, get, set, clear, invalid };
}

/** The small note beside the exports while some field holds text that is not drawn. */
export const LAST_GOOD_NOTE = "A field above has a value that can't be drawn yet. The diagram, Copy and Download keep the last good version.";
