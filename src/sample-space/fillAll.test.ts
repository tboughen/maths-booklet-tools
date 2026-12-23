import { describe, expect, it } from "vitest";
import { cellAt, create, setCell } from "../../packages/sample-space-core/src";
import { setOutcomes } from "./pasteGrid";
import { fillEveryCell } from "./fillAll";

describe("Work out every cell as pupil spaces", () => {
  it("hides only the cells it writes; a given cell the teacher showed stays shown", () => {
    let e = setOutcomes(setOutcomes(create(), "rows", "1, 2"), "columns", "1, 2");
    const [r1, r2] = e.document.rows.map((r) => r.id),
      [c1, c2] = e.document.columns.map((c) => c.id);
    e = setCell(e, r1, c1, { text: "2" }); // given, and right
    e = setCell(e, r1, c2, { text: "9" }); // wrong: the fill changes it
    const n = fillEveryCell(e, "sum", true).envelope.document;
    expect(cellAt(n, r1, c1)).toEqual({ text: "2", show: "show" });
    expect(cellAt(n, r1, c2)).toEqual({ text: "3", show: "hidden" });
    expect(cellAt(n, r2, c2)).toEqual({ text: "4", show: "hidden" });
  });
});
