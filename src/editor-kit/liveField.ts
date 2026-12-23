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
/** Every typing session open now, outermost first: a page's own run can sit inside a field's visit. */
const open: string[] = [];

/** The live typing session making the present change, if any (read by the shared history). */
export const liveEditSession = () => session;
/** Every live typing session open now, outermost first, so Escape on the field can drop a page's own run inside it. */
export const liveEditSessions = (): readonly string[] => [...open];

/** Run `change` as part of a typing session, so the history keeps the session's changes as one step. */
export function runLiveEdit<T>(key: string, change: () => T): T {
  const outer = session;
  session = key;
  open.push(key);
  try {
    return change();
  } finally {
    open.pop();
    session = outer;
  }
}

/**
 * How Escape takes a visit back: the history that recorded a session's step registers how to drop it, so Escape
 * puts back the exact document the visit began with (a hidden answer stays hidden), rather than re-applying the
 * old text through the field, which could read it differently.
 */
const cancellers = new Map<string, () => boolean>();
/** Called by the shared history: `cancel` drops the session's step and says whether it did. */
export function registerLiveEditCancel(key: string, cancel: () => boolean) {
  cancellers.set(key, cancel);
  return () => {
    if (cancellers.get(key) === cancel) cancellers.delete(key);
  };
}
/** Drop the step a typing session recorded, if it is still the latest step. Returns false when there is none. */
export function cancelLiveEdit(key: string) {
  const cancel = cancellers.get(key);
  return cancel ? cancel() : false;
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
  /**
   * A new visit begins (focus, or Enter on a usable value). A field whose typing depends on what the diagram held
   * before the visit (a hidden answer retyped stays hidden) reads it here, not from the live diagram.
   */
  onVisitStart?: () => void;
}

/** The live field behaviour, for any text input. Spread `inputProps` on the input; show `message` under it. */
export function useLiveField({ id, value, apply, store, resetKey, onVisitStart }: LiveFieldOptions) {
  const [own, setOwn] = useState<LiveDraft | undefined>();
  const draft = store ? store.get(id) : own;
  const latest = useRef({ draft, store, apply, value, onVisitStart });
  latest.current = { draft, store, apply, value, onVisitStart };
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

  /**
   * Escape: put back the visit's start. Returns that start text and whether the diagram was put back here (the
   * visit's step dropped, or the start applied again), so a caller that keeps its own refusal can clear it with the
   * start text, never with a value from a later render.
   */
  const restore = useCallback((): { start: string | null; applied: boolean } => {
    window.clearTimeout(timer.current);
    const before = start.current;
    let applied = false;
    // The history drops the visit's step, putting back the exact document the visit began with.
    if (key.current && cancelLiveEdit(key.current)) {
      applied = true;
    } else if (key.current && before !== null && before !== latest.current.value) {
      try {
        // In the same session, so the history drops the visit's step rather than adding one.
        runLiveEdit(key.current, () => latest.current.apply(before));
        applied = true;
      } catch {
        /* The diagram keeps its last good value. */
      }
    }
    put(undefined);
    return { start: before, applied };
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
          latest.current.onVisitStart?.();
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
            latest.current.onVisitStart?.();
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

let runs = 0;

/**
 * Live typing for a page that makes its own changes as a field is typed in (Venn, charts): the first change typed in
 * a field is a new undo step, and later changes typed in the same field join it, so a whole word typed is one undo
 * step. Any other edit, or `end()` (the field's visit ends), starts a new step. The shared history does the merging
 * (`runLiveEdit` and `History.merge`), so typing back to where the field began leaves no step, and Undo while the
 * field has the focus ends the run: the next keystroke is a new step.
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

/* Kept here, in the module every live editor already loads, so it adds no chunk of its own to the site's first load. */
/**
 * Which old item each newly typed item continues, so what pupils see (a pupil space, a left-out label) follows the
 * text rather than the position. Typing "7 → +1 → ×4 → +3 → ?" over "7 → ×4 → +3 → ?" (with +3 a pupil space) keeps
 * +3 a pupil space; deleting the first of two items does not hand its states to the second.
 *
 * 1. Each typed text takes an unused old item with the same text, the nearest one first.
 * 2. Optionally (`similar`), an unmatched item takes the unused old item it most resembles (score above 0).
 * 3. Any other item takes the old item at the same place relative to its matched neighbours, if that is unused and
 *    lies between them. An item with no matched neighbour falls back to its own position.
 *
 * Returns, for each typed text, the old item it continues, or undefined for a new item.
 */
export function matchPrior<T>(
  old: readonly T[],
  texts: readonly string[],
  textOf: (item: T) => string,
  similar?: (item: T, text: string) => number,
): (T | undefined)[] {
  const map: (number | undefined)[] = texts.map(() => undefined);
  const used = new Set<number>();
  // 1. Same text, nearest first.
  texts.forEach((text, i) => {
    if (!text) return;
    let best: number | undefined;
    old.forEach((item, j) => {
      if (used.has(j) || textOf(item) !== text) return;
      if (best === undefined || Math.abs(j - i) < Math.abs(best - i)) best = j;
    });
    if (best !== undefined) {
      map[i] = best;
      used.add(best);
    }
  });
  // 2. Most alike.
  if (similar)
    texts.forEach((text, i) => {
      if (map[i] !== undefined || !text) return;
      let best: number | undefined,
        score = 0;
      old.forEach((item, j) => {
        if (used.has(j)) return;
        const s = similar(item, text);
        if (s > score || (s === score && s > 0 && best !== undefined && Math.abs(j - i) < Math.abs(best - i))) {
          best = j;
          score = s;
        }
      });
      if (best !== undefined) {
        map[i] = best;
        used.add(best);
      }
    });
  // 3. Position, relative to matched neighbours (computed from the matches so far, so the order of filling is stable).
  const anchors = [...map];
  texts.forEach((_, i) => {
    if (map[i] !== undefined) return;
    let p = i - 1;
    while (p >= 0 && anchors[p] === undefined) p--;
    let q = i + 1;
    while (q < texts.length && anchors[q] === undefined) q++;
    const lo = p >= 0 ? anchors[p]! : -1,
      hi = q < texts.length ? anchors[q]! : old.length;
    const cand = p >= 0 ? lo + (i - p) : q < texts.length ? hi - (q - i) : i;
    if (cand > lo && cand < hi && cand >= 0 && cand < old.length && !used.has(cand)) {
      map[i] = cand;
      used.add(cand);
    }
  });
  return map.map((j) => (j === undefined ? undefined : old[j]));
}
