import { describe, expect, it } from "vitest";
import { cellVisibility, withCellVisibility, typedCell } from "./cellVisibility";

describe("ratio cell visibility", () => {
  it("reads every cell state as one of the three", () => {
    expect(cellVisibility({ kind: "number", value: "4" })).toBe("show");
    expect(cellVisibility({ kind: "hidden", value: "4" })).toBe("hidden");
    expect(cellVisibility({ kind: "hidden", value: "4", line: true })).toBe("hidden");
    expect(cellVisibility({ kind: "answer-line" })).toBe("hidden");
    expect(cellVisibility({ kind: "empty" })).toBe("omit");
    expect(cellVisibility({ kind: "empty", value: "4" })).toBe("omit");
  });
  it("keeps the value through every change, and never invents one", () => {
    expect(withCellVisibility({ kind: "number", value: "4" }, "hidden")).toEqual({ kind: "hidden", value: "4" });
    expect(withCellVisibility({ kind: "number", value: "4" }, "omit")).toEqual({ kind: "empty", value: "4" });
    expect(withCellVisibility({ kind: "empty", value: "4" }, "show")).toEqual({ kind: "number", value: "4" });
    expect(withCellVisibility({ kind: "hidden", value: "4", line: true }, "show")).toEqual({ kind: "number", value: "4" });
    // A pupil space needs no answer (NUM-14): an empty cell becomes an answer line.
    expect(withCellVisibility({ kind: "empty" }, "hidden")).toEqual({ kind: "answer-line" });
    expect(withCellVisibility({ kind: "answer-line" }, "show")).toBe("Type the value first, then show it.");
    expect(withCellVisibility({ kind: "answer-line" }, "omit")).toEqual({ kind: "empty" });
  });
});

describe("typedCell: typing is read from the cell as the visit began", () => {
  const hidden = { kind: "hidden", value: "15" } as const;
  it("keeps a hidden answer hidden when it is cleared and retyped", () => {
    // Backspace to "" then type 18: each keystroke is read from the cell at the start of the visit.
    expect(typedCell(hidden, "")).toEqual({ kind: "empty" });
    expect(typedCell(hidden, "1")).toEqual({ kind: "hidden", value: "1" });
    expect(typedCell(hidden, "18")).toEqual({ kind: "hidden", value: "18" });
    expect(typedCell({ kind: "hidden", value: "15", line: true }, "")).toEqual({ kind: "answer-line" });
    expect(typedCell({ kind: "hidden", value: "15", line: true }, "18")).toEqual({ kind: "hidden", value: "18", line: true });
  });
  it("keeps a left-out value left out, and an answer line's value becomes its hidden answer", () => {
    expect(typedCell({ kind: "empty", value: "4" }, "6")).toEqual({ kind: "empty", value: "6" });
    expect(typedCell({ kind: "answer-line" }, "6")).toEqual({ kind: "hidden", value: "6", line: true });
    expect(typedCell({ kind: "empty" }, "6")).toEqual({ kind: "number", value: "6" });
    expect(typedCell({ kind: "number", value: "3" }, "")).toEqual({ kind: "empty" });
  });
});
