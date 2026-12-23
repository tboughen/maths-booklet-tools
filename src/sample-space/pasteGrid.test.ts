import { describe, expect, it } from "vitest";
import { cellAt, create, setCell } from "../../packages/sample-space-core/src";
import { pasteGrid, readOutcomes, readPastedTable, setOutcomes } from "./pasteGrid";

describe("setOutcomes", () => {
  it("sizes the event to the typed list and keeps the cells that stay", () => {
    let e = setCell(create(), "r1", "c1", { text: "2", show: "hidden" });
    e = setOutcomes(e, "rows", "1, 2, 3, 4");
    expect(e.document.rows.map((r) => r.heading)).toEqual(["1", "2", "3", "4"]);
    expect(cellAt(e.document, "r1", "c1")).toEqual({ text: "2", show: "hidden" });
    e = setOutcomes(e, "columns", "H T");
    expect(e.document.columns.map((c) => c.heading)).toEqual(["H", "T"]);
  });
  it("keeps outcomes exactly as typed and refuses an empty list", () => {
    expect(readOutcomes("1/2; 0.25 ;3")).toEqual(["1/2", "0.25", "3"]);
    expect(() => setOutcomes(create(), "rows", " ")).toThrow(/down the side/);
  });
});

describe("pasteGrid", () => {
  it("pasted into the corner, becomes the whole diagram", () => {
    const e = pasteGrid(create(), readPastedTable("×\t1\t2\t3\n1\t1\t2\t3\n2\t2\t\t6")!, { r: 0, c: 0 });
    const d = e.document;
    expect(d.corner).toBe("×");
    expect(d.columns.map((c) => c.heading)).toEqual(["1", "2", "3"]);
    expect(d.rows.map((r) => r.cells.map((c) => c.text))).toEqual([["1", "2", "3"], ["2", "", "6"]]);
  });
  it("pasted into a cell, fills from there and keeps a pupil space", () => {
    let e = setCell(create(["1"], ["1"]), "r1", "c1", { text: "2", show: "hidden" });
    e = pasteGrid(e, [["4", "5"]], { r: 1, c: 1 });
    expect(e.document.columns).toHaveLength(2);
    expect(cellAt(e.document, "r1", "c1")).toEqual({ text: "4", show: "hidden" });
  });
});

describe("fillEveryCell", () => {
  it("replaces every cell, keeping pupil spaces and circles, only when asked", async () => {
    const { fillEveryCell } = await import("./fillAll");
    let e = create(["1", "2"], ["1", "3"], "×");
    e = setCell(e, "r1", "c1", { text: "2", show: "hidden" });
    e = setCell(e, "r2", "c2", { text: "5", ring: true });
    const r = fillEveryCell(e, "product");
    expect(r.changed).toBe(4);
    expect(r.envelope.document.rows.map((x) => x.cells.map((c) => c.text))).toEqual([["1", "3"], ["2", "6"]]);
    expect(cellAt(r.envelope.document, "r1", "c1").show).toBe("hidden");
    expect(cellAt(r.envelope.document, "r2", "c2").ring).toBe(true);
  });
});
