# Live tools

Live tools are for working in front of a class, not for printing: a net that folds up off the board, a
straight-line graph that grows from its table. The page is `/live-tools` (`src/live/`). It is not a home card or a top-bar link: the home cards and the bar
stay as they are (Tim), and a ninth link made the bar overflow at 1366 × 768. Lessons open it, or type the address. A lesson opens the
same tool set up for its question, over the booklet in Present.

## Rules every live tool follows (Tim, 5 Dec 2026)

1. **Look like the exam.** Start from the diagram tools' drawing: nets use the Nets tool's line weights and
   grey 1 cm squares, graphs are drawn by graph-core exactly as the Graph tool draws them (italic STIX letters,
   crosses, O at the origin, true minus signs).
2. **No extraneous writing or buttons.** No explainer text, no hints, no Clear ink button on the board. Pen and
   eraser are Present's own.
3. **Things behave as expected.** A net folds the way a piece of card would. Nothing jumps.
4. **Only true nets fold.** A fold line inside a loop of faces (the middle of a 2 × 2 block) cannot bend, so
   that part stays flat; faces hanging off it still fold. A face that would close onto a place another face
   already covers stops short (at 0.88 of a right angle) and anything beyond it stays flat against it.
5. **Nets fold towards the class**, so pupils watch the box rise off the board.
6. **Nothing reveals an answer by itself.** Hidden faces and labels never show. Table values, points, the
   line, the gradient triangle and the equation appear only when the teacher asks, one value per click.
7. **Live tool colour is bright blue `#0a72c9`.** Purple means feedback.
8. **Every tool is checked by Tim by hand before it is linked from lessons.** He has preferences.

## Folding nets

- Opens with the cross net of a cube. `Net` chooses any of the 11 cube nets or a cuboid; `Build your own` adds
  a square where you tap the grid and takes one away when you tap it.
- The slider folds every face together; `Next fold` folds one more face; `Unfold` lays it flat again.
  Drag to turn the net. Tap a face to put a dot on it (tap again to take it off).
- Faces must be the net's printed rectangles (cubes and cuboids). Prism, pyramid and curved nets are shown flat,
  exactly as printed.
- Links: `/live-tools?live=nets#nets=…`, the same envelope the Nets tool saves (`packages/net-core`). A link with
  several nets shows a button for each, named by its caption.
- Code: `src/live/nets/foldModel.ts` decides how far each face may turn (tested in `foldModel.test.ts`);
  `LiveNets.tsx` draws the faces as CSS 3D planes.

## Straight-line graphs

- `y = mx + c` with a table that runs along the page. `Next value` (or tapping a cell) fills one value;
  `Plot` shows the filled values as crosses; `Draw line`, then `Gradient` and `Equation`.
- The full tool has `m` and `c` sliders and the table's range; moving a slider keeps what the class has seen.
- Links: `/live-tools?live=graph&m=2&c=1&from=-2&to=3&ymin=-4&ymax=8`. Anything missing or out of range falls
  back to y = 2x + 1 from −2 to 3, with a y-axis that fits the table (at most 26 squares).
- The query key is `live`, never `tool`: `?tool=` is the old diagram-tool link form and is upgraded to
  `/tools/<id>`.

## From a lesson

- A booklet section may carry `liveTool: { label, url }` (`packages/resource-core/src/booklet.ts`), a
  `https://mathsdock.co.uk/live-tools?…` address. It prints as a blue "Live tool" chip where the NCETM chip goes, in the
  answers copy only (PDF and Word); the pupil copy never shows it. A heading has one chip: if a section has both, the
  NCETM chip prints and the build reports an issue.
- Present reads the chip from the answers PDF like the NCETM chips. On the pupil copy it is drawn in blue and always
  marked on the question, in Display too (not tied to the NCETM tick). Tapping it opens the tool full screen over the
  pages; the pen rail and Display ribbon stay. `Full tool` shows the tool's settings; `Back to lesson` or Escape (with
  the pen down) returns to the same place.
- The pen draws over the tool. That ink is kept with the class's ink for the build under its own key (`live-…`,
  `liveInkSide` in `src/library/present/teacherNotes.ts`) and saved to the site like page ink
  (`scripts/cloudflare/present-ink.mjs` accepts those keys). It is in screen pixels, so it lines up on the same screen.
- With the pen out, the tool's buttons, net letters and table stay above the ink so they still work.
