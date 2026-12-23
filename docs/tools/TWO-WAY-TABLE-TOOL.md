# Two-way tables

Route `/tools/two-way-table`, code in `src/two-way-table/` and `packages/two-way-table-core/`. A table of row and
column categories with an optional Total column and Total row. Cells hold numbers, decimals or fractions kept
exactly as typed (6/50 stays 6/50); fractions print stacked. Each cell has What pupils see: Show, Pupil space
(saved `hidden`, the answers copy shows it) or Leave out. An empty cell is a blank with no answer.

## Explicit actions only

**Complete totals** adds each empty total whose parts are all entered, exactly, and by default makes the totals it
fills pupil spaces. Nothing is filled until it is pressed, and it is one undo step. Totals that disagree with their
parts raise a teacher note unless the table is marked as having a deliberate error.

## Wave B usability (22 Dec 2026)

Editor only; the document, exports and the MCP service are unchanged.

- **First screen.** With nothing saved the tool opens on the plain "Two-way table, 3 by 2" (travel to school, every
  cell given). Start again still gives the empty 2 × 2 table. A Start from strip shows the three plain tables and the
  three exam examples.
- **Paste a table** from Excel, Google Sheets, Word or a mark book into any box of the entry grid
  (`src/two-way-table/pasteTable.ts`). Into the corner, the block is the whole table: its first row the column
  headings, its first column the row headings, and a last column or row headed "Total" goes into the Total column or
  row. Anywhere else it fills from that box and adds rows and columns as needed. One undo step; cells keep their
  What pupils see; a value the table cannot read names its row and column. Values are never simplified or worked out.
- **Live fields** (`LiveText`): every heading and cell applies as typed, one undo step per visit, Escape puts back the
  visit's start, and a refused value keeps its reason under its box. A cell retyped keeps the What pupils see it had
  when the box was entered, so a pupil space never turns into a shown value while the teacher types.
- **Next-step chip**: "Complete the 5 empty totals as pupil spaces" appears when totals can be completed. It runs
  Complete totals; nothing happens until it is pressed.
- The headings and the corner on the drawing are click targets that take the cursor to their box in the grid.
- **Layout** is now **More options**. Every step has a name in Undo.
