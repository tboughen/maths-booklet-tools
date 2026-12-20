# Maths objects on the board

Tim, 19 Dec 2026 (design pages: v2 Maths menu and v3 writing on grids, thread "Rethink maths tools on the Present
toolbar"). The pen rail keeps its shape. **Shapes** stays for ink shapes the eraser can rub out; a new **Maths** button
drops maths objects: real diagrams that the eraser never touches. There are six: coordinate grid, number line,
squares and dots (squared, 5 mm, dotty and isometric paper), table, bar model and Venn diagram (Tim's go for the
last five, 20 Dec 2026). They all follow the grid's rules below.

Code: `src/bank/mathsKinds.ts` (one entry per kind: default, presets, spec check, renderer, size, More settings
fields, snapping), `mathsObjects.ts` (shared model and rules), `ObjectOptions.tsx` (presets and More settings),
`AnnotationLayer.tsx` (drawing, Select, the object's card), `AnnotationBar.tsx` (Maths button). Renderers come from
the Diagram Builder's cores (`graph-core`, `number-line-core`, `two-way-table-core`, `bar-model-core`,
`venn-core`) through `mathsCoreLazy.ts`, loaded the first time an object is needed; paper is drawn directly.
To add a kind: add it to `KINDS` in `mathsKinds.ts`, an icon in `AnnotationBar.tsx`, and its name to `objectKinds`
in `scripts/cloudflare/present-ink.mjs`.

## Storage

A maths object is a stroke with `kind: "object"` on the same ink layer, so undo, saving per class (`presentStore.ts`,
`scripts/cloudflare/present-ink.mjs`), Clear and copying work unchanged. Its `points` are its box corners in page
units; `object: { kind, spec, origin }` holds the settings and the measuring point (where a grid's axes cross; the first
dot or crossing on paper; otherwise the top-left). Writing that belongs to an object carries `on: <object id>`.
The Worker accepts a grid's full spec and, for the other kinds, a flat spec of at most 12 short values.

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

## The other objects

Each drops at printed size with the same card (Settings, Copy, Clear writing, Delete, Use as my default) and the
same writing, eraser and Clear rules. Defaults and presets:

- **Number line**: −5 to 5, 14 cm. Presets −5 to 5, 0 to 10, 0 to 20 (numbered in 2s, 18 cm), 0 to 1 in tenths,
  0 to 100 in tens, No numbers. Settings: from, to, each step, number every, numbers on or off, length 4 to 18 cm.
- **Squares and dots**: 1 cm squares 12 by 10. Presets 1 cm squares, 5 mm squares, 1 cm dots, isometric dots.
  Straight lines snap to crossings or dots.
- **Table**: two-way table 2 by 2 with totals. Presets two-way 3 by 2, 3 by 3, table of values (5 columns).
- **Bar model**: 5 equal parts. Presets 10 equal parts, one bar, compare 5 and 3, ratio 3 : 5.
- **Venn diagram**: two sets; one or three in the presets.

## Move page

The hand tool is **Move page**. In Present a mouse drag moves the booklet (`useMouseGrab` in
`src/library/present/touchScroll.ts`), as the Question Bank's drag does when zoomed. Touch already scrolls under the
finger.
