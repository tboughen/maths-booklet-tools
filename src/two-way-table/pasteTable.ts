import { MAX_CATEGORIES, addColumn, addRow, removeColumn, removeRow, setCell, setHeading, setTotals, type Envelope } from "../../packages/two-way-table-core/src";

/**
 * Paste a table (campaign change 4): a block copied from Excel, Google Sheets, Word or a mark book arrives as rows
 * of tab-separated text. Comma-separated rows are read too when every row has the same number of commas. A single
 * value is not a table, so it pastes into the box as usual (returns null). Values are kept exactly as copied:
 * nothing is worked out, simplified or filled.
 */
export function readPastedTable(text: string): string[][] | null {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  let rows: string[][];
  if (text.includes("\t")) rows = lines.map((l) => l.split("\t"));
  else if (lines.length > 1 && lines.every((l) => l.includes(",")) && new Set(lines.map((l) => l.split(",").length)).size === 1)
    rows = lines.map((l) => l.split(","));
  else if (lines.length > 1) rows = lines.map((l) => [l]);
  else return null;
  rows = rows.map((r) => r.map((c) => c.trim()));
  if (rows.length === 1 && rows[0].length === 1) return null;
  return rows;
}

/** A place in the entry grid: row 0 holds the headings, column 0 the row headings; the totals come last. */
export type GridAt = { r: number; c: number };
const isTotal = (t: string | undefined) => /^totals?$/i.test((t ?? "").trim());

/**
 * Spreads a pasted block over the two-way table from the box it was pasted into, as one change.
 * - Pasted into the corner, the block is the whole table: its first row the column headings, its first column the
 *   row headings. A last column or row headed "Total" goes into the Total column or row (switched on if needed);
 *   otherwise the table keeps its Total settings, with empty totals for Complete totals.
 * - Pasted anywhere else, it fills from that box, adding rows and columns as needed. Cells keep their What pupils see.
 */
export function pasteTable(e: Envelope, grid: string[][], at: GridAt): { envelope: Envelope; rows: number; columns: number } {
  let n = e;
  const d = () => n.document;
  let block = grid;
  if (at.r === 0 && at.c === 0 && grid.length >= 2 && grid[0].length >= 2) {
    const header = grid[0];
    const totalColumn = header.length > 2 && isTotal(header[header.length - 1]);
    const totalRow = grid.length > 2 && isTotal(grid[grid.length - 1][0]);
    const columns = header.length - 1 - (totalColumn ? 1 : 0),
      rows = grid.length - 1 - (totalRow ? 1 : 0);
    if (columns > MAX_CATEGORIES || rows > MAX_CATEGORIES)
      throw Error(`The pasted table has ${rows} rows and ${columns} columns of categories. A two-way table takes up to ${MAX_CATEGORIES} of each.`);
    n = setTotals(n, { column: totalColumn || d().totalColumn, row: totalRow || !!d().totalRow });
    while (d().columns.length < columns) n = addColumn(n);
    while (d().columns.length > columns) n = removeColumn(n, d().columns[d().columns.length - 1].id);
    while (d().rows.length < rows) n = addRow(n);
    while (d().rows.length > rows) n = removeRow(n, d().rows[d().rows.length - 1].id);
    // Lay the block out over the whole entry grid, totals in their own places, everything else emptied.
    const width = 1 + columns + (d().totalColumn ? 1 : 0),
      height = 1 + rows + (d().totalRow ? 1 : 0);
    block = Array.from({ length: height }, () => Array.from({ length: width }, () => ""));
    grid.forEach((line, i) => {
      const r = totalRow && i === grid.length - 1 ? height - 1 : i;
      line.forEach((text, j) => {
        const c = totalColumn && j === header.length - 1 ? width - 1 : j;
        if (r < height && c < width) block[r][c] = text;
      });
    });
  } else {
    // Grow the categories the block runs past (never the totals, which stay last).
    const columnsNeeded = at.c <= d().columns.length ? at.c + Math.max(...grid.map((l) => l.length)) - 1 : 0;
    const rowsNeeded = at.r <= d().rows.length ? at.r + grid.length - 1 : 0;
    if (columnsNeeded > MAX_CATEGORIES) throw Error(`That paste needs ${columnsNeeded} columns. A two-way table takes up to ${MAX_CATEGORIES}.`);
    if (rowsNeeded > MAX_CATEGORIES) throw Error(`That paste needs ${rowsNeeded} rows. A two-way table takes up to ${MAX_CATEGORIES}.`);
    while (d().columns.length < columnsNeeded) n = addColumn(n);
    while (d().rows.length < rowsNeeded) n = addRow(n);
  }
  const columnIds = [...d().columns.map((c) => c.id), ...(d().totalColumn ? ["total"] : [])];
  const rowIds = [...d().rows.map((r) => r.id), ...(d().totalRow ? ["total"] : [])];
  block.forEach((line, i) =>
    line.forEach((text, j) => {
      const r = at.r + i,
        c = at.c + j;
      if (r > rowIds.length || c > columnIds.length) return;
      if (r === 0 && c === 0) n = setHeading(n, "corner", text);
      else if (r === 0) {
        if (columnIds[c - 1] !== "total") n = setHeading(n, columnIds[c - 1], text);
      } else if (c === 0) {
        if (rowIds[r - 1] !== "total") n = setHeading(n, rowIds[r - 1], text);
      } else {
        try {
          n = setCell(n, rowIds[r - 1], columnIds[c - 1], text);
        } catch (error) {
          throw Error(`Row ${r}, column ${c}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    }),
  );
  return { envelope: n, rows: d().rows.length, columns: d().columns.length };
}
