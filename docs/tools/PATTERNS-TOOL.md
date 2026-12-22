# Patterns

`/tools/patterns` draws growing patterns ("Pattern number 1, 2, 3 ... draw Pattern number 4") and repeating patterns
of shapes. Built 13 December 2026 (Tim: "do the shaded fraction shapes and Patterns tooling now") for ELC repeating
patterns, Y8 A5 sequences from patterns and Y10 A15 quadratic sequences. Algebra strand.

Code: `packages/pattern-core` (schema, layout, SVG, examples, connector adapter in `interchange.ts`), `src/patterns`
(editor). MCP access is the `patterns` kind of the generic connector tools.

## Based on exam questions

- Edexcel June 2022 1F Q9 grey and white squares (`grey-white-squares`); Mock Set 1 3F Q5 and Mock Set 8 1F Q13 draw
  Pattern number 4 on a grid (`grey-border-draw`, `draw-pattern-4`); June 2026 3F Q7 dots (`dot-pattern`); Nov 2017
  3F Q18 counters (`counter-pattern`); Nov 2025 3F Q9 hexagons (`hexagon-pattern`); June 2017 1F Q11 tiles
  (`tile-cross`); matchstick squares (`matchstick-squares`); growing rectangles for quadratics
  (`rectangle-quadratic`).
- Entry Level: repeating patterns, what comes next and fill the gap (`what-comes-next`, `fill-the-gap`).
- Every pattern is labelled "Pattern number n" under it, as Edexcel prints it (the caption can be changed or left
  out).

## How a growing pattern is saved

The file stores the **rule**, not the pictures, so a question family can ask for any pattern number:

- `arms`: a core of cells plus arms that start with `start` cells in pattern 1 and gain `grow` cells each time
  (linear). y counts upward: y = 0 is the bottom row.
- `rectangle`: (a + b n) columns by (c + d n) rows; quadratic when both grow.

Tiles are squares (grey or white), dots, counters, hexagons (joined side to side) or matchsticks (the unique unit
edges of the cells). A step with state `draw` prints blank squared grid, dotty paper or space the size of the answer
plus a cell all round; the pattern itself prints only on the answers copy, in red. Nothing is counted or continued
for pupils; the editor shows counts for the teacher only.

## Repeating patterns

A unit of 1 to 6 shapes (circle, square, triangle, star, hexagon, heart; white, grey or black) repeats along 2 to 16
places. Any place can be a gap (a dashed box) and up to 4 dashed boxes can follow for "what comes next"; their
shapes print only on the answers copy, in their own shade (white, grey or black) with a red outline, so a pattern
that changes only by shade still shows which shape is the answer.

## Editor

Click a pattern to leave it for pupils to draw (click again to draw it); in a repeating pattern click a shape to
make it a gap. The Growing pattern card edits the tiles, the rule and the pattern numbers shown.

## Exam diagram options (22 Dec 2026)

Optional fields on a growing pattern; patterns without them print exactly as before. The connector
takes them in `pattern`; the editor does not offer them yet.

- **Fixed grid to draw on.** `drawGrid: {columns, rows}` gives every "draw" pattern a fixed paper of
  that many cells, as exam papers print a 12 × 7 grid (Mock Set 8, Jun 2022). The answers copy puts
  the answer in the middle, moved to whole cells so square tiles sit on the grid lines. A grid the
  answer does not fit is refused.
- **Gap between patterns.** `gapMm` (2 to 60, default 10) spaces the patterns in a row, as Nov 2017
  3F Q18 spaces its counters widely. Rows still wrap at the 180 mm row width.
- **Flat-topped hexagons.** `hexagons: "flat"` (hexagon tile only) draws hexagons with flat tops in
  columns that share their sloping sides; cell x is the column and odd columns sit half a hexagon
  lower (Nov 2025 3F Q9). Pointed tops in rows stay the default.
