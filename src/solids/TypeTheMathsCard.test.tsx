import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useDocumentHistory } from "../editor-kit/useDocumentHistory";
import { TypeTheMathsCard } from "./TypeTheMathsCard";

function Page() {
  const doc = useDocumentHistory("start");
  return (
    <div>
      <TypeTheMathsCard
        tool="t"
        disabled={false}
        placeholder="cube 3"
        examples={["cube 4"]}
        read={(text) => (/^cube \d+$/.test(text.trim()) ? { chips: [{ name: "Cube", value: text.trim().slice(5) }] } : "Type cube and a side.")}
        onDraw={(text) => {
          doc.commit(text, "type");
          return true;
        }}
        help=""
        document={doc.present}
      />
      <button onClick={doc.undo}>Undo</button>
      <button onClick={() => doc.commit("other", "edit")}>Edit</button>
      <output data-testid="present">{doc.present}</output>
    </div>
  );
}

describe("geometry Type the maths card", () => {
  it("keeps the text it drew, and forgets it when the drawing changes from outside the card", () => {
    render(<Page />);
    const box = screen.getByRole("textbox", { name: "Type the maths" }) as HTMLInputElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "cube 3" } });
    fireEvent.blur(box);
    expect(screen.getByTestId("present").textContent).toBe("cube 3");
    expect(box.value).toBe("cube 3");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByTestId("present").textContent).toBe("start");
    expect(box.value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "cube 4" }));
    expect(box.value).toBe("cube 4");
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(box.value).toBe("");
  });
});
