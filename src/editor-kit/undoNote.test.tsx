import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useDocumentHistory } from "./useDocumentHistory";
import { useLiveTyping } from "./liveField";
import { useUndoNote } from "./undoNote";

function useEditor() {
  const doc = useDocumentHistory<string>("start");
  const typing = useLiveTyping(doc);
  const note = useUndoNote(doc.history);
  return { doc, typing, note };
}

describe("useLiveTyping on the shared history", () => {
  it("one field's typing is one step, and typing back to the start leaves no step (Escape)", () => {
    const { result } = renderHook(useEditor);
    act(() => result.current.typing.live("title", "s", "edit title"));
    act(() => result.current.typing.live("title", "st", "edit title"));
    expect(result.current.doc.history.past).toEqual(["start"]);
    expect(result.current.doc.present).toBe("st");
    // Escape puts the old text back through the same field: no empty undo step is left.
    act(() => result.current.typing.live("title", "start", "edit title"));
    expect(result.current.doc.history.past).toEqual([]);
    expect(result.current.doc.canUndo).toBe(false);
  });

  it("Undo while the field still has the focus ends the run: the next keystroke is a new step", () => {
    const { result } = renderHook(useEditor);
    act(() => result.current.typing.live("title", "a", "edit title"));
    act(() => result.current.doc.undo());
    act(() => result.current.typing.live("title", "ab", "edit title"));
    expect(result.current.doc.history.past).toEqual(["start"]);
    expect(result.current.doc.history.future).toEqual([]);
    act(() => result.current.doc.undo());
    expect(result.current.doc.present).toBe("start");
  });
});

describe("useUndoNote", () => {
  it("belongs to its own step: the next step or an undo closes it", () => {
    const { result } = renderHook(useEditor);
    act(() => {
      result.current.doc.commit("example", "use example A");
      result.current.note.say("A loaded");
    });
    expect(result.current.note.note).toBe("A loaded");
    act(() => result.current.doc.commit("edited", "edit"));
    expect(result.current.note.note).toBeNull();
    // Undo now reverses "edit", and the note does not come back to offer a second Undo.
    act(() => result.current.doc.undo());
    expect(result.current.note.note).toBeNull();
  });

  it("closes when its step is undone from the toolbar, and shows nothing for a say with no new step", () => {
    const { result } = renderHook(useEditor);
    act(() => {
      result.current.doc.commit("example", "use example A");
      result.current.note.say("A loaded");
    });
    act(() => result.current.doc.undo());
    expect(result.current.note.note).toBeNull();
    act(() => result.current.note.say("nothing happened"));
    expect(result.current.note.note).toBeNull();
  });
});
