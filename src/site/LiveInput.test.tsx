import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { useDocumentHistory } from "../editor-kit/useDocumentHistory";
import { useLiveTyping } from "../editor-kit/liveField";
import { LiveInput } from "./LiveInput";

/** A page like charts: its own typing run (useLiveTyping), and a mirror of the typed text it keeps itself. */
function Page() {
  const doc = useDocumentHistory("Apples");
  const typing = useLiveTyping(doc);
  const [mirror, setMirror] = useState("Apples");
  return (
    <div>
      <LiveInput
        label="Category label"
        value={doc.present}
        onType={(t) => {
          if (!t.trim()) return "Type a label.";
          typing.live("label", t, "edit a category label");
          return null;
        }}
        onDone={typing.end}
      />
      <LiveInput
        label="Type the data"
        multiline
        value={mirror}
        onType={(t) => {
          setMirror(t);
          if (!/\d/.test(t)) return "Type a name and a number.";
          typing.live("data", t, "type the data");
          return null;
        }}
        onDone={typing.end}
      />
      <output data-testid="present">{doc.present}</output>
      <output data-testid="steps">{doc.history.past.length}</output>
    </div>
  );
}

describe("LiveInput Escape", () => {
  it("after a refused value puts back exactly the visit's start and leaves no step", () => {
    render(<Page />);
    const box = screen.getByLabelText("Category label") as HTMLInputElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "Apple" } });
    expect(screen.getByTestId("present").textContent).toBe("Apple");
    fireEvent.change(box, { target: { value: "" } });
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.getByTestId("present").textContent).toBe("Apples");
    expect(screen.getByTestId("steps").textContent).toBe("0");
    expect(box.value).toBe("Apples");
    expect(box.getAttribute("data-live-invalid")).toBeNull();
  });
  it("a box mirroring its own text shows the visit's start again, not the refused text", () => {
    render(<Page />);
    const box = screen.getByLabelText("Type the data") as HTMLTextAreaElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "Apples 3" } });
    fireEvent.change(box, { target: { value: "Apples" } });
    fireEvent.change(box, { target: { value: "Pears" } });
    expect(box.getAttribute("data-live-invalid")).toBe("true");
    fireEvent.keyDown(box, { key: "Escape" });
    expect(box.value).toBe("Apples");
    expect(box.getAttribute("data-live-invalid")).toBeNull();
    expect(screen.getByTestId("steps").textContent).toBe("0");
  });
});
