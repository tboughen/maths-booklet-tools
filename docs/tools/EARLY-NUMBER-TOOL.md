# Early number

`/tools/early-number` draws the pictures Entry Level 1 number lessons are built on: ten frames, counters and objects
to 20, part-whole models, number tracks and number cards. Built 9 December 2026 for the ELC Entry 1 booklets
(ELC1 Numbers to 20, ELC2 Bonds and adding) on Tim's go for the ELC Entry 1 support plan (9 Dec 2026, 15:54).
Number and proportion strand.

Code: `packages/early-number-core` (schema, layout, SVG, examples, connector adapter in `interchange.ts`),
`src/early-number` (editor). MCP access is the `early-number` kind of the generic connector tools
(`diagram_capabilities`, `create_diagram`, `revise_diagram`); worksheets and booklets place it through the diagram
registry. A short spec for question families is in the project files (`early-number-tool/SPEC.md`).

## Items

A diagram is a row of up to 8 items (`perRow` 1-6 wraps them), each with a label printed under it. Rows are centred; `align: "left"` starts every row at the same place, so two rows of objects line up one-to-one for comparing.

| Item | Fields | Notes |
| --- | --- | --- |
| `frame` | `size` 5, 10 or 20; `cells` | One character a cell, row by row: `.` empty, `a` first colour, `b` second colour, `?` hidden answer counter. 20 is a double ten frame. |
| `objects` | `object` counter, cube, star, ball or pencil; `count` 0-20; `second`; `answer`; `arrange` row, fives or scatter; `box`; `ring`; `seed` | `second` is how many of the drawn objects, at the end, are in the second colour. `answer` objects appear only on the answers copy ("draw 3 more"). `ring` circles the first N (not when scattered). `seed` fixes a scatter. |
| `part-whole` | `whole`, `parts` (2 or 3) | Circles are always drawn; each value is shown, blank or hidden. |
| `track` | `start`, `end` (0-30), `perLine` 5-15, `blank`, `hidden`, `ringed` | Ringed numbers (a start number for one more) print ringed in both copies. A blank square is empty with no stored answer; a hidden square is empty on the pupil copy and red on the answers copy. |
| `card` | `number` 0-20; `digit`, `word` | Each part is show, blank, hidden or omit; never both omitted. |

Every label, circle and card part keeps **shown, blank, hidden and left out** apart: blank is a pupil space with no
answer, hidden is a pupil space holding the answer for the answers copy (always the whole answer, such as `7`),
omit prints nothing in either copy. Nothing is ever counted or filled in for the teacher.

## Size and print

Physical size is fixed: ten frame cells 15 mm, counters 11.2 mm, objects 7.6 mm on an 8.6 mm pitch (8.2 mm in fives, so ten fit a half-width card), track squares
12 mm, cards 36 x 46 mm, part-whole circles 22 mm (whole) and 20 mm (parts), labels in 9 mm answer boxes. Too many
items for the width is an export issue, never a shrink.

`print: "grey"` (default) prints counters dark grey and the second colour white with a dark edge; `print: "colour"`
prints dark blue and amber counters (colour-blind safe, chosen 11 Dec 2026) for the board and the ELC colour booklets (rule N44).

## Editor

Click a frame cell to cycle empty, first colour, second colour, hidden answer. Click a track square to cycle
printed, blank, hidden. Click a card's digits or word to cycle its state. Click a label or circle for its options
box (double-click toggles pupil space). The Items card adds, moves and removes items and holds each item's
settings; Layout sets print, per row, lines and letters. Everything is undoable.

## Cut-out card sheets

`packages/resource-core/src/cut-out-sheet.ts` lays any diagram cards (early number, coins and notes, any family) on
A4 pages with dashed cut lines: colour pages first, then the same cards as a black-and-white spare. Each picture
keeps its printed size; a card too small is refused with a reason. Make a PDF with
`node scripts/resource/cut-out-cards.mjs <sheet.json> [out.pdf]`; example sheet
`scripts/resource/cut-out-examples/ten-frame-cards-0-10.json`.
