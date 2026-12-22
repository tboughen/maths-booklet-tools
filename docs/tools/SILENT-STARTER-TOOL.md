# Silent starter tool

A silent starter is the short printed task pupils do as they come into the lesson. It is cut out
and stuck in their books, so they can look back at earlier ones. The tool makes a **run of six**
starters at once. Each question slot keeps its type for the whole run: question 3 is the same kind
of question in every starter, and only its numbers or difficulty move a little from one starter to
the next (Tim, 18 November 2026). Design page with mock-ups:
https://claude.ai/artifact/Fp4FYqJk7zQaxxUEoxS5ZZ

Code: `packages/resource-core/src/starter.ts` (the file format), `starter-render.ts` (layout and
PDF pages) and `starter-docx.ts` (Word).

## Decisions

- **Print comes first.** Each starter is an A5 landscape card (210 × 148 mm). The print sheet is A4
  portrait with two copies of the same card and a dashed cut line, so one cut gives two pupils a
  half-page each. Text is the house 11 pt and is never shrunk; maths uses the worksheet typesetting
  and stacked fractions.
- **The board comes second.** The board view shows the same card filling the height of a
  1920 × 1080 screen, with a side strip for the starter number, the topic, a timer and the pink
  answers switch. It is not re-laid for 16:9, so pupils see exactly what is on their sheet.
- **Templates.** `four`: four questions two by two, numbered in reading order (Years 7 and 8).
  `six`: six questions in three columns, numbered down the columns (1 2 | 3 4 | 5 6) for Key
  Stage 4. `core-extension`: the same six with the third column marked as extension by a 1.3 mm
  bar, a black "EXTENSION" band and a light grey tint (option C, chosen by Tim). Questions 5 and 6
  are always the extension column.
- **Year 7 and 8 question types.** Each slot has a type name (not printed) and an icon printed in
  its corner: pencil, speech bubbles, book and puzzle piece, as on Tim's Year 8 starters. Tim will
  name the four types later; fill them in `YEAR_7_8_SLOTS` in `starter.ts` when he does.
- **Logo.** A run may hold a small PNG or JPEG logo, printed at the right of the header. It is kept
  inside the saved file and never committed to the repository (the app repository is public).
  A damaged image (wrong PNG or JPEG start or end bytes) is rejected when the file is read.
  The pelican logo was not found on 18 November 2026, so none is set by default.

## The file

`kind: "starter-run"` in the shared resource schema (`tool: "resource"`, `schemaVersion: 1`):
title and group (for the editor and file names), the printed topic, the template, `notation`
(`maths` by default), one slot per question (`name`, `icon`), one to six starters, each holding
one question card per slot, and an optional logo. A card's title is the question's instruction,
printed in bold after its green number; its items are the worksheet and booklet items (text,
answer lines, tables, choices, spaces and any MathsDock diagram).

## Layout

- 7 mm margins (a cutting allowance), a 12 mm header ("Silent starter", "On your sheet", the run
  tracker with today's number boxed, the topic and the logo), then the slots.
- Slots are 98 × 61 mm (four) or 65 × 61 mm (six). Spare height goes to working spaces, as on
  worksheets. A question that does not fit is reported with its starter and question number,
  as are a topic too long for the header, a fraction in an instruction and a stage band.
- On the grey extension column a diagram's own white background is left out, so the tint shows.
- MathsDock diagrams print at their true size, so a starter needs small ones. A diagram wider
  than its slot is reported ("Draw it smaller in its tool"); nothing is scaled down. The area
  tool, for example, can draw a shape at any size while its labels stay at full size.
- **Double slots** (Tim, 14 Dec 2026): a slot's `span` makes it a tall double (a top-row slot joins the slot below)
  or a wide double (joins the slot to its right; never across the extension bar). One question gets both slots'
  room and the gap between; the joined slot prints nothing (its questions are kept, so making the slot single again
  brings them back), and the questions are numbered 1, 2, 3 in reading order. Word merges the cells (vMerge for
  tall, gridSpan for wide). An ordinary slot saves no `span`, so older files are unchanged. In a double, the
  question engine adds a part (b), a second question from the same family and level, where it fits (`made.b`);
  New numbers makes both again. Fit (`scripts/engine/starter-fit.mjs --double tall|wide`, 545 family levels,
  14 Dec 2026): one slot 275 fit six-question pages and 11 more only four-question pages; a tall double 407 and
  67 (266 with a part (b)); a wide double 318 and 0 (21 with a part (b)). Ratio tables: a tall double holds them
  on Year 7 and 8 pages, and with narrow columns most of them on six-question pages. Frequency trees fit no double
  (Tim chose no 2 × 2 block), so they stay out of starters.
- File names: `[title]_Silent-starters.pdf`, `..._Answers.pdf`; one starter adds `_[n]`.

## Word

`writeStarterDocx` writes one A4 portrait page per starter (or one starter with `only`), with two
copies of the card and a dashed cut line, at the PDF's sizes. The header (title, run tracker, topic,
logo) is a picture so it prints exactly as on the PDF; each slot is a table cell with exact row
height, holding the number, instruction and items as editable Word text, native equations for
stacked fractions, tables and diagram pictures. Icons are small pictures in the slot corner. The
PDF layout's problems are reported with the Word file. The service helper is `starterDocx` in
`services/graph-mcp/worksheet-docx.ts`.

## The Starter builder page

`/starters` (`src/starter/StarterPage.tsx`, a seventh page in the top bar after Worksheet builder).
Above the card is the run grid: one row per question slot, one column per starter, each cell the
question's instruction and first text. Choosing a starter previews its A5 card at print size
(Actual size and Calibrate as on every page) and opens its questions in the side panel, edited
with the worksheet field editors. Per question: **Copy to every starter** (the same question in
that slot of every starter, ready for the numbers to change) and **Copy from starter n-1**. Per
starter: move earlier or later, add a copy after it (up to six), remove. Run settings: name,
year, topic, template (a template with fewer slots drops the last slots; Undo brings them back),
maths printing, logo (PNG or JPEG kept in the file) and each slot's type name and icon. Every
change is one undo step; the run autosaves on the device like the worksheet. Downloads: Word
(the main button: every starter, two copies on each A4 sheet), Word for one starter, the answers
Word, and the same three as PDF; a download is refused while a question does not fit. Steps are
in `src/starter/edit.ts`; browser checks in `e2e/starters.spec.ts` (`--project=starters`).

**Questions from the engine** (Tim, 12 Dec 2026): each question has **Question from the engine…** (find a family by
objective or words, pick a level, put it here or in every starter) and, on a card the engine made, its level with
Easier, New numbers, Harder and New numbers in every starter. A card goes in only when it fits its slot in both copies,
with the family's starter form first (13 Dec 2026: GM2 shape sketches marked "Diagram NOT accurately drawn", NP3
rounding and ordering laid out for the slot; NP3.03 decimal number lines read at an arrow drawn 6 cm long), then its least help; docs/content/QUESTION-ENGINE.md "Questions in the builders".

## Save to my library

File > **Save to my library…** (Tim, 29 Nov 2026) sends the run, with the classes it is for and an optional note, to
the site (`src/starter/library.ts`). The site keeps it and tells Tim; once built it is the teacher's own run in the
Resource library, opened in Present with the class's starter for the day (docs/content/RESOURCE-LIBRARY.md
"Silent starter runs").

## Board view

**Board** on the Starter builder toolbar (`src/starter/StarterBoard.tsx`, Tim 18 Nov: "same card,
big"): the selected starter's card as large as the screen allows, full screen where the browser
lets it, with a navy strip on the right: a countdown timer (5 minutes to start, 1 to 30, start,
pause, reset; it stops at 0:00 and turns red), "Starter n of N" with previous and next, and the
pink answers switch (teacher only; a pink Answers tag sits over the card's corner while it is on).
Keys: left and right arrows change starter, space starts or pauses, Shift+A shows answers, Escape
closes and returns to the Board button. The board never changes the run.

## Still to build

A connector tool to draft a run. Compact starter forms for families whose cards are booklet-sized (true-size
drawings, 8 cm number lines, ratio tables).
