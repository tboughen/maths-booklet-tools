import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { createHistory, pushHistory, undoHistory } from "./history";
import { useDocumentHistory } from "./useDocumentHistory";
import { LIVE_MESSAGE_DELAY, runLiveEdit, useLiveField } from "./liveField";

describe("live typing history", () => {
  it("keeps one typing session as one undo step", () => {
    let h = createHistory(5);
    h = pushHistory(h, 1, { label: "x maximum", merge: "a#1" });
    h = pushHistory(h, 12, { label: "x maximum", merge: "a#1" });
    expect(h.past).toEqual([5]);
    expect(h.present).toBe(12);
    expect(undoHistory(h).present).toBe(5);
    // A new session is a new step.
    h = pushHistory(h, 13, { merge: "a#2" });
    expect(h.past).toEqual([5, 12]);
  });

  it("leaves no step when a session is typed back to where it began", () => {
    let h = createHistory(5);
    h = pushHistory(h, 6, { merge: "a#1" });
    h = pushHistory(h, 5, { merge: "a#1" });
    expect(h.past).toEqual([]);
    expect(h.present).toBe(5);
  });

  it("does not merge into a step another change made", () => {
    let h = createHistory(0);
    h = pushHistory(h, 1, { merge: "a#1" });
    h = pushHistory(h, 2);
    h = pushHistory(h, 3, { merge: "a#1" });
    expect(h.past).toEqual([0, 1, 2]);
  });
});

function Probe({ apply }: { apply?: (n: number) => void }) {
  const doc = useDocumentHistory(5);
  const field = useLiveField({
    id: "max",
    value: String(doc.present),
    apply: (text) => {
      const n = Number(text);
      if (!text.trim() || Number.isNaN(n)) throw Error("Type a number such as 6.");
      if (n < 0) throw Error("Make it 0 or more.");
      apply?.(n);
      doc.commit(n, "x maximum");
    },
  });
  const [other, setOther] = useState("");
  return (
    <div>
      <input aria-label="max" {...field.inputProps} />
      {field.message && <p id={field.errorId}>{field.message}</p>}
      <input aria-label="other" value={other} onChange={(e) => setOther(e.target.value)} />
      <output data-testid="present">{doc.present}</output>
      <output data-testid="steps">{doc.history.past.length}</output>
      <button onClick={doc.undo}>Undo</button>
    </div>
  );
}

describe("useLiveField", () => {
  it("applies as typed, one undo step per visit, and nothing else is locked", () => {
    render(<Probe />);
    const box = screen.getByLabelText("max");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "1" } });
    fireEvent.change(box, { target: { value: "12" } });
    expect(screen.getByTestId("present").textContent).toBe("12");
    expect(screen.getByTestId("steps").textContent).toBe("1");
    expect(screen.getByLabelText("other")).not.toBeDisabled();
    fireEvent.blur(box);
    fireEvent.click(screen.getByText("Undo"));
    expect(screen.getByTestId("present").textContent).toBe("5");
    expect((box as HTMLInputElement).value).toBe("5");
  });

  it("Escape cancels the whole visit, even after clicking away from unusable text, and leaves no step", () => {
    render(<Probe />);
    const box = screen.getByLabelText("max");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "1" } });
    fireEvent.change(box, { target: { value: "1/0" } });
    expect(screen.getByTestId("present").textContent).toBe("1");
    fireEvent.blur(box);
    fireEvent.focus(box);
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.getByTestId("present").textContent).toBe("5");
    expect((box as HTMLInputElement).value).toBe("5");
    expect(screen.getByTestId("steps").textContent).toBe("0");
  });

  it("Enter on a usable value ends the visit, so Escape afterwards keeps it", () => {
    render(<Probe />);
    const box = screen.getByLabelText("max");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "8" } });
    fireEvent.keyDown(box, { key: "Enter" });
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.getByTestId("present").textContent).toBe("8");
    expect(screen.getByTestId("steps").textContent).toBe("1");
  });

  it("keeps unusable text with its message after a pause, and the last good value drawn", () => {
    vi.useFakeTimers();
    render(<Probe />);
    const box = screen.getByLabelText("max");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "-" } });
    expect(screen.queryByText("Type a number such as 6.")).toBeNull();
    act(() => void vi.advanceTimersByTime(LIVE_MESSAGE_DELAY + 10));
    expect(screen.getByText("Type a number such as 6.")).toBeTruthy();
    expect(box).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(box, { target: { value: "-3" } });
    expect(screen.getByText("Make it 0 or more.")).toBeTruthy();
    fireEvent.blur(box);
    expect((box as HTMLInputElement).value).toBe("-3");
    expect(screen.getByTestId("present").textContent).toBe("5");
    fireEvent.keyDown(box, { key: "Escape" });
    expect((box as HTMLInputElement).value).toBe("5");
    vi.useRealTimers();
  });

  it("runLiveEdit restores the outer session", () => {
    expect(runLiveEdit("a", () => runLiveEdit("b", () => 1))).toBe(1);
  });
});

type Cell = { kind: "hidden" | "number" | "empty"; value?: string };
/** A cell that keeps a hidden answer: typing is read from the cell as the visit began (onVisitStart). */
function CellProbe() {
  const doc = useDocumentHistory<Cell>({ kind: "hidden", value: "15" }, { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  const [start, setStart] = useState<Cell | null>(null);
  const field = useLiveField({
    id: "cell",
    value: doc.present.value ?? "",
    onVisitStart: () => setStart(doc.present),
    apply: (text) => {
      const from = start ?? doc.present;
      doc.commit(text ? (from.kind === "hidden" ? { kind: "hidden", value: text } : { kind: "number", value: text }) : { kind: "empty" }, "cell");
    },
  });
  return (
    <div>
      <input aria-label="cell" {...field.inputProps} />
      <output data-testid="cell">{JSON.stringify(doc.present)}</output>
      <output data-testid="steps">{doc.history.past.length}</output>
      <button onClick={doc.undo}>Undo</button>
    </div>
  );
}

describe("live fields keep the state the visit began with", () => {
  it("retyping a cleared hidden answer keeps it hidden, and Escape puts back the exact cell with no step", () => {
    render(<CellProbe />);
    const box = screen.getByLabelText("cell");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "" } });
    expect(screen.getByTestId("cell").textContent).toBe('{"kind":"empty"}');
    fireEvent.change(box, { target: { value: "18" } });
    expect(screen.getByTestId("cell").textContent).toBe('{"kind":"hidden","value":"18"}');
    expect(screen.getByTestId("steps").textContent).toBe("1");
    fireEvent.change(box, { target: { value: "" } });
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.getByTestId("cell").textContent).toBe('{"kind":"hidden","value":"15"}');
    expect(screen.getByTestId("steps").textContent).toBe("0");
  });

  it("Undo while the field has focus ends the run: the next keystroke is a new step", () => {
    render(<Probe />);
    const box = screen.getByLabelText("max");
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "7" } });
    fireEvent.click(screen.getByText("Undo"));
    expect(screen.getByTestId("present").textContent).toBe("5");
    fireEvent.change(box, { target: { value: "8" } });
    expect(screen.getByTestId("present").textContent).toBe("8");
    expect(screen.getByTestId("steps").textContent).toBe("1");
    fireEvent.click(screen.getByText("Undo"));
    expect(screen.getByTestId("present").textContent).toBe("5");
  });
});
