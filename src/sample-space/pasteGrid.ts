import { MAX_OUTCOMES, addColumn, addRow, cell, removeColumn, removeRow, setCell, setHeading, validate, type Envelope } from "../../packages/sample-space-core/src";
import { matchPrior } from "../editor-kit/matchPrior";

export { readPastedTable } from "../two-way-table/pasteTable";

/** A place in the entry grid: row 0 holds the outcomes across the top, column 0 the outcomes down the side. */
export type GridAt = { r: number; c: number };

/** Makes one event's outcomes exactly this many, keeping what is already typed in the rows or columns that stay. */
function resize(e: Envelope, side: "rows" | "columns", count: number): Envelope {
  let n = e;
  const list = () => n.document[side];
  if (count < 1 || count > MAX_OUTCOMES) throw Error(`Use 1 to ${MAX_OUTCOMES} outcomes for each event.`);
  while (list().length < count) n = side === "rows" ? addRow(n) : addColumn(n);
  while (list().length > count) n = side === "rows" ? removeRow(n, list()[list().length - 1].id) : removeColumn(n, list()[list().length - 1].id);
  return n;
}

/** Splits a typed outcome list: "1, 2, 3", "H T" or "red; blue". Outcomes are kept exactly as typed. */
export function readOutcomes(text: string): string[] {
  const t = text.trim();
  if (!t) return [];
  const parts = /[,;]/.test(t) ? t.split(/[,;]/) : t.split(/\s+/);
  return parts.map((p) => p.trim()).filter(Boolean);
}

/**
 * Type the maths (campaign change 4): the outcomes of one event as a list ("1, 2, 3, 4"). The number of rows or
 * columns follows the list. Each typed outcome continues the row or column with the same outcome first, then the
 * one in the same place (matchPrior), and its cells, with what pupils see of them, go with it: typing 0 in front of
 * 1, 2, 3 adds an empty row for 0 rather than moving every row's cells up one. Nothing is filled in.
 */
export function setOutcomes(e: Envelope, side: "rows" | "columns", text: string): Envelope {
  const outcomes = readOutcomes(text);
  if (!outcomes.length) throw Error(`Type the outcomes ${side === "rows" ? "down the side" : "across the top"}, such as 1, 2, 3, 4 or H, T.`);
  if (outcomes.length > MAX_OUTCOMES) throw Error(`Use 1 to ${MAX_OUTCOMES} outcomes for each event.`);
  const n = structuredClone(e);
  const d = n.document;
  const old: { id: string; heading: string }[] = d[side];
  const priors = matchPrior(old, outcomes, (x) => x.heading);
  const taken = new Set([...d.rows, ...d.columns].map((x) => x.id));
  const freshId = (prefix: "r" | "c") => {
    let i = 1;
    while (taken.has(`${prefix}${i}`)) i++;
    taken.add(`${prefix}${i}`);
    return `${prefix}${i}`;
  };
  if (side === "rows") {
    d.rows = outcomes.map((heading, i) => {
      const p = priors[i] as (typeof d.rows)[number] | undefined;
      return p ? { ...p, heading } : { id: freshId("r"), heading, cells: d.columns.map(() => cell()) };
    });
  } else {
    const at = priors.map((p) => (p ? old.indexOf(p) : -1));
    d.columns = outcomes.map((heading, i) => (at[i] >= 0 ? { ...d.columns[at[i]], heading } : { id: freshId("c"), heading }));
    for (const r of d.rows) r.cells = at.map((j) => (j >= 0 ? r.cells[j] : cell()));
  }
  return validate(n);
}

/**
 * Spreads a pasted block over the diagram from the box it went into, as one change. Pasted into the corner, the
 * block is the whole diagram (the corner sign, the outcomes across its first row and down its first column, then
 * the cells), and the diagram takes its size. Anywhere else it fills from that box, adding outcomes as needed.
 * Cells keep their What pupils see; text is kept exactly as copied.
 */
export function pasteGrid(e: Envelope, grid: string[][], at: GridAt): Envelope {
  let n = e;
  const width = Math.max(...grid.map((l) => l.length));
  if (at.r === 0 && at.c === 0 && grid.length >= 2 && width >= 2) {
    n = resize(resize(n, "columns", width - 1), "rows", grid.length - 1);
    grid = grid.map((l) => [...l, ...Array.from({ length: width - l.length }, () => "")]);
  } else {
    const columns = at.c + width - 1,
      rows = at.r + grid.length - 1;
    if (columns > n.document.columns.length) n = resize(n, "columns", columns);
    if (rows > n.document.rows.length) n = resize(n, "rows", rows);
  }
  const d = () => n.document;
  grid.forEach((line, i) =>
    line.forEach((text, j) => {
      const r = at.r + i,
        c = at.c + j;
      if (r === 0 && c === 0) n = setHeading(n, "corner", text);
      else if (r === 0) n = setHeading(n, d().columns[c - 1].id, text);
      else if (c === 0) n = setHeading(n, d().rows[r - 1].id, text);
      else {
        try {
          n = setCell(n, d().rows[r - 1].id, d().columns[c - 1].id, { text });
        } catch (error) {
          throw Error(`Row ${r}, column ${c}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    }),
  );
  return n;
}
