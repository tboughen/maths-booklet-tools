# Maths objects on the board

Tim, 19 Dec 2026 (design pages: v2 Maths menu and v3 writing on grids, thread "Rethink maths tools on the Present
toolbar"). The pen rail keeps its shape. **Shapes** stays for ink shapes the eraser can rub out; a new **Maths** button
drops maths objects: real diagrams that the eraser never touches. The first object is the coordinate grid; number
lines, squared paper, tables, bar models and Venn diagrams may follow in the same way.

Code: `src/bank/mathsObjects.ts` (model and rules), `GridOptions.tsx` (presets and More settings),
`AnnotationLayer.tsx` (drawing, Select, the grid's card), `AnnotationBar.tsx` (Maths button). The grid is drawn by
graph-core's `renderDiagramSvg` (the Diagram Builder's Graph tool), loaded the first time a grid is needed.

## Storage

A maths object is a stroke with `kind: "object"` on the same ink layer, so undo, saving per class (`presentStore.ts`,
`scripts/cloudflare/present-ink.mjs`), Clear and copying work unchanged. Its `points` are its box corners in page
units; `object: { kind: "grid", spec, origin }` holds the settings and where the axes cross. Writing that belongs to
a grid carries `on: <grid id>`.

## Coordinate grid

- **Default** (Tim): square, −5 to 5 on both axes, 1 cm squares, x and y labelled, O at the origin (graph-core's
  default document). Tap Maths, then Coordinate grid, to drop it in the middle of the view at printed size. The card
  stays shut when a grid drops.
- **Presets** behind the arrow: Four quadrants, First quadrant 0 to 10, −10 to 10 in 2s, Sketch axes (no squares),
  Plain 1 cm squares. **More settings** sets each axis's range, what each square is worth, the squares (1 cm, 5 mm,
  2 mm, none), axes on or off and O or 0. **Use as my default** keeps it with the pens, so it follows the teacher's
  sign-in (`pen-settings.mjs` checks it).
- **Writing**: a stroke that starts on a grid belongs to it and moves, copies and goes with it. Moving writing off
  a grid on its own lets it go. Straight lines (hold to straighten, Shift) snap their ends to the nearest half
  square within 2 mm; handwriting never snaps.
- **Changing the range** keeps the axes where they cross, so writing keeps its coordinates. **Changing what a square
  is worth** leaves the writing exactly as drawn, with no note: the teacher knows what that means (Tim).
- **The grid's card** (Select, tap the grid): Settings, Copy (an exact copy with its writing, beside the grid, else
  below), Clear writing, Delete (takes its writing), Use as my default. Ctrl+C and Ctrl+V copy grids and ink, also onto
  another page or board. A grid has no turn or resize handles: its printed size is part of it.
- **Eraser and Clear**: the eraser rubs out writing only. The rail's Clear takes the writing and keeps the grids; a
  Clear with only grids left takes them too. Every step is undoable.

## Move page

The hand tool is **Move page**. In Present a mouse drag moves the booklet (`useMouseGrab` in
`src/library/present/touchScroll.ts`), as the Question Bank's drag does when zoomed. Touch already scrolls under the
finger.
