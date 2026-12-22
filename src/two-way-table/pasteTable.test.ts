import { describe, expect, it } from "vitest";
import { cellAt, create, setCell } from "../../packages/two-way-table-core/src";
import { pasteTable, readPastedTable } from "./pasteTable";

describe("readPastedTable", () => {
  it("reads tab-separated rows from a spreadsheet, trimming cells", () => {
    expect(readPastedTable("\tA\tB\r\nBoys\t 12\t8\r\n")).toEqual([["", "A", "B"], ["Boys", "12", "8"]]);
  });
  it("reads comma rows only when every row has the same number of commas", () => {
    expect(readPastedTable("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(readPastedTable("1,200\n3")).toEqual([["1,200"], ["3"]]);
  });
  it("leaves a single value to the browser", () => {
    expect(readPastedTable("12")).toBeNull();
    expect(readPastedTable("1,200")).toBeNull();
  });
});

describe("pasteTable", () => {
  it("pasted into the corner, becomes the whole table and keeps empty totals for Complete totals", () => {
    const grid = readPastedTable("\tFootball\tTennis\tSwimming\nBoys\t12\t8\t5\nGirls\t9\t11\t6")!;
    const { envelope } = pasteTable(create(), grid, { r: 0, c: 0 });
    const d = envelope.document;
    expect(d.columns.map((c) => c.heading)).toEqual(["Football", "Tennis", "Swimming"]);
    expect(d.rows.map((r) => r.heading)).toEqual(["Boys", "Girls"]);
    expect(d.rows[1].cells.map((c) => c.text)).toEqual(["9", "11", "6", ""]);
    expect(d.totalRow?.every((c) => c.text === "")).toBe(true);
  });
  it("puts a Total column and row where they belong, values exactly as typed", () => {
    const grid = readPastedTable("\tRed\tBlue\tTotal\nA\t3/20\t6/20\t9/20\nB\t0.2\t0.35\t\nTotal\t\t\t1")!;
    const d = pasteTable(create(), grid, { r: 0, c: 0 }).envelope.document;
    expect(d.totalColumn).toBe(true);
    expect(d.rows[0].cells.map((c) => c.text)).toEqual(["3/20", "6/20", "9/20"]);
    expect(d.totalRow?.map((c) => c.text)).toEqual(["", "", "1"]);
  });
  it("pasted into a cell, fills from there, adds rows, and keeps a pupil space a pupil space", () => {
    let e = setCell(create(), "r1", "c1", "4", "hidden");
    e = pasteTable(e, [["7", "8"], ["9", "10"], ["11", "12"]], { r: 1, c: 1 }).envelope;
    const d = e.document;
    expect(d.rows).toHaveLength(3);
    expect(cellAt(d, "r1", "c1")).toEqual({ text: "7", show: "hidden" });
    expect(cellAt(d, d.rows[2].id, "c2").text).toBe("12");
  });
  it("names the box that cannot take a pasted value", () => {
    expect(() => pasteTable(create(), [["5", "lots"]], { r: 1, c: 1 })).toThrow(/Row 1, column 2/);
  });
});
