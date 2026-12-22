import { useLiveDrafts } from "../editor-kit/liveField";

/**
 * The graph editor's field drafts (campaign change 2): fields apply as typed, so a draft is only text that cannot
 * be drawn yet. Drafts belong to the editor, not to an input that selection could unmount. Nothing is locked by a
 * draft: `pending` only says that the diagram and its exports are the last good version.
 */
export function useGraphDrafts() {
  const drafts = useLiveDrafts();
  return {
    ...drafts,
    /** Put back one field's text (Escape, Close). */
    cancel: (id: string) => drafts.set(id),
    hasPending: () => Object.values(drafts.entries).some((d) => d.error),
    pending: drafts.invalid > 0,
  };
}
export type GraphDrafts = ReturnType<typeof useGraphDrafts>;
