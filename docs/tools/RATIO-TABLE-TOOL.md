# Ratio tables — human editor and shared MCP renderer

Open the human editor at /tools/ratio-table under the normal website base path.
Use the shared navigation to switch between Graph tool, Ratio tables and Question bank.
Human editing and exports use the browser; the MCP service is not required.

## Design and scope

One to three columns and one to six data rows, plus headings. The ratio-lesson-v1 profile
uses a 3 cm table body, 1 cm rows, 12 pt bundled STIX text and 2.25 pt centre/header
rules at Standard size; fraction parts and operation labels print at 10 pt, the house
minimum. Large is 120%. There is no smaller size: Compact (80%) printed text below the
10 pt minimum and was removed (Tim, 14 Nov 2026). Lines are normal or bold (U111): bold multiplies
every stroke by 1.5 and is saved as `lines: "bold"`; normal is never saved. A new table
starts with the house style's lines. The exported size includes
margins and scaling annotation gutters. Preview zoom changes screen size only.
There is a divider between each pair of columns and one rule under the headings;
there is no outer box or printed row grid. Two-column diagrams keep the original
layout exactly. A three-column diagram reserves a scaling lane beside each
column so its arrows and factors explicitly include the middle column. Default headings are italic x/right-arrow and y/up-arrow.
Custom headings accept up to 16 letters, digits, spaces, underscores, hyphens,
slashes, brackets, %, £ or °, so real-context units such as "Time (min)", "Distance (km)",
"Speed (m/s)" and "Temperature (°C)" fit, with or without an arrow. A long heading widens
every column equally (2 mm clear of the rules each side); type never shrinks. Tables whose
headings fit 1.5 cm keep their exact layout. % and £ always print upright. Curved scaling arrows are vector paths
with explicit oriented arrowheads. Fractions are stacked with a fraction bar.

## Cells and scaffolds

Value prints the specified integer, decimal or fraction. Empty leaves clear
space; Answer line prints a writing line. These are distinct from the value 0.
Values, blanks and answer lines are never changed by switching presentation.
Simple hides all scaling annotations but retains the saved steps. With scaling
arrows enables annotations; Show arrows and Show operation labels can then fade
each separately. Editing guides are optional and never appear in any export.

Scaling steps connect adjacent rows and apply one factor to every column. Choose
Multiply or Divide, enter a factor and deliberately press Fill next row if the
answers should be supplied. If any target contains a value, confirmation is
required. Filling requires all source values and a valid operation. Row deletion
removes only its connected steps; insertion removes a step across the new row.
Every change and confirmed example/file/link replacement is undoable.

### Hidden answers, down arrows and the compact form (11 Nov 2026)

Booklets and worksheets need ratio tables in place of plain tables, so the table has
the same answer states as the plain table item:

- **Hidden answer** (`{kind:"hidden", value}`) is a saved answer. The pupil copy leaves the
  cell blank; with `line: true` it shows an answer line instead. The answers copy prints the
  value in the answer colour (#cc0000). The tool never fills or calculates it, and
  Fill next row asks before replacing one.
- **Hidden operation** (`hidden: true` on a transition) draws the curved arrows in both copies;
  the pupil copy has an answer line where the operation label goes and the answers copy prints
  the label on it. The label slot is never shorter than a cell's answer line.
- **Down arrow** headings (`direction: "down"`, typed as `y ↓`) are available, but never for
  a gradient: a gradient table is always `y ↑`, and a line going down has a negative movement
  (5 down to 1 is `-4`, so `2 | -4`, `÷ 2`, `1 | -2`). Tim, 15 November 2026.

Both copies have exactly the same size, so a worksheet or booklet reserves one layout for
both. The editor shows hidden answers in the answer colour; Download answers SVG and PNG
appear in the downloads menu when the table has any. Saved files without the new states
render byte for byte as before.

The **compact form** builds the same envelope from a much shorter request (about a third of
the full spec), for booklets with many tables:

```json
{"columns": ["x →", "y ↑"], "table": [["2", "-4"], ["1", "[-2]"]], "steps": ["[÷ 2]"]}
```

A heading ending in →, ↑ or ↓ gets that arrow; with no arrow it prints plain, so `"x"` and `"y"`
give a proportion table x | y. A single letter prints italic. For direct and inverse proportion
(NP17, Tim, 16 November 2026) `"x^2"` (or `"x²"`) and `"x^3"` print a true superscript and
`"1/x"` or `"1/x^2"` a stacked fraction, with the letter italic and digits upright; superscripts
stay at the 10 pt house minimum. A stacked fraction heading (1/x, 1/x²) makes the heading row 3 mm taller so the
fraction clears the heading rule; other tables keep their exact layout. Plain headings and units such as m/s print exactly as before. A cell is
`"3"`, `"-1/2"`, `""` (empty), `"_"` (answer line), `"[3]"` (hidden) or `"[3]_"` (hidden on an
answer line). A step is `""`, `"× 2"` or `"÷ 2"` (`x`, `*` and `/` also work), in brackets to
hide it; any step turns the arrows on. In a two-column table `"left: × 2"` or `"right: [÷ 2]"`
prints the step on that side only (saved as `side` on the transition; omitted means both sides),
and the unused side takes no room. A hidden step leaves pupils a 13 mm answer line at standard
size, room to write the sign and factor (Tim, A7 marking, 16 November 2026). Rows are numbered
`row-1`, `row-2` for revisions.

### Faded tables: hidden headings and answers-only tables (17 Nov 2026)

Booklet lessons fade the ratio table from cycle to cycle (booklet rule N8, Tim, 17 November
2026): first the full empty table, then only the cross with pupils writing the headings, then
no table at all. Two settings print those steps, and both keep the table's exact size in both
copies:

- **Hidden heading** (`hidden: true` on a heading; compact `"[x →]"`, the whole heading with
  its arrow in square brackets). The pupil copy prints neither the heading nor its arrow; the
  cross and every cell stay. The answers copy prints the heading and its arrow in the answer
  colour. The column keeps the width the heading needs. Editor: **Hidden heading (answers copy
  only)** under each heading.
- **Answers-only table** (`answerOnly: true` on the document or the spec; revision
  `set_answer_only {answerOnly}`). The pupil copy is blank paper of exactly the table's size,
  with no cross, headings, cells, arrows or operations, so the space stays for pupils to draw
  their own table. The answers copy prints the whole table in the answer colour. Editor:
  **Answers copy only** in the table settings; the preview is blank until "Teacher preview: show answers" is on.

Only `true` is ever saved. With a hidden heading, blank (`""`), hidden and answer-line cells
keep their own meanings. In an answers-only table the pupil sees nothing at all, so its answer
lines print on the answers copy only. Worked solutions draw the pupil copy, so an answers-only
table or a hidden heading prints blank there; use them in worksheets and booklets. The answer-leak check treats a hidden heading, and every value of an
answers-only table, as a hidden answer.

### Narrow columns (13 Dec 2026)

Tim asked for a compact ratio table for silent starters (A5 slots of about 6 cm). **Narrow
columns** (`narrow: true` on the document or the spec; revision `set_narrow {narrow}`; editor:
**Narrow columns (small slots)** in the table settings) keeps the exam-style cross and packs only
the white space:

- each column is as wide as its heading or widest number needs, with the same 1.2 mm clear of the
  rules each side as a 1.5 cm column, and never wider than the lesson layout would make it; a
  column holding a cell pupils write in (hidden, empty or answer line, or any cell of an
  answers-only table) stays at least 1 cm wide;
- the operation label starts 3.8 mm beyond the table (5.2 mm in the lesson layout), just past the
  curved arrow, and the table's white edge is 0.2 mm instead of 1.5 mm.

Type (12 pt, 10 pt labels), the 1 cm rows, answer lines and the 13 mm line for a hidden step keep
their size, so nothing a pupil writes in gets smaller. A two-column table headed with letters
(x | y, x | x^2) keeps its lesson layout whatever the setting. Headings such as "Hours", "km",
"£" or "%" print as typed. A two-column table with a hidden step goes from 7.26 cm to 6.2 cm wide.
Only `true` is saved; it is off for every saved table, link and file.

## Direct editing and controls

A new table, and Reset, open on a small scaffold: 3 → 12 given and 5 → an answer
line (improvement list U18). Nothing is calculated. Saved tables, links, files
and recovery are unchanged; a table that needs recovery still opens blank, and
an MCP request without rows still makes a blank table.

The toolbar matches Graph tool: Edit, Add arrow and Edit headings, then history,
Reset and Copy for Word. Lower-emphasis structural actions are grouped separately.
Click a heading or cell and type; Enter applies, Escape restores and Tab moves
through the fields. In a table cell, Enter applies a valid value and moves down
to the same column in the next row, like a spreadsheet; on the last row focus
stays put and no row is added. An invalid value keeps focus with its error. The default heading fields contain editable Unicode x → and
y ↑. Backspace/delete removes the arrow; typing → or ↑ at the end restores it.
The legacy text/direction representation preserves untouched saved diagrams.
Clicking away clears all diagram selection, including arrow-source highlighting;
invalid panel drafts remain mounted for correction without selection highlights. Selected-cell settings distinguish Value, Empty and Answer
line. Clearing an answer-line cell preserves its scaffold until its type changes.
Add row and Remove row sit together below the diagram; Remove column sits below
Add column at its right edge. These controls appear only on the diagram.
Visible Remove row and Remove column actions use the selected item
or the last one when nothing is selected. At least one row and one column remain.
Removal is immediate and undoable, and removes affected steps. A new column contains empty cells and never infers pupil answers.
Choose Add arrow and click a source row followed by the row immediately below,
or select the rows and operation in the settings. The initial arrow is multiply
by 2; edit its operation/factor in the contextual panel. Click the number beside
any arrow to edit the factor directly. Enter or clicking away applies a valid
factor; Escape restores it. Decimals and fractions are supported. Every copy of
the same step stays synchronized, including all three columns. Values stay
unchanged until an explicit Fill next row. Invalid drafts remain visible, block
exports and cannot be overwritten through another copy or the side-panel factor.
Click the curved arrow to open its settings. Selected source/target rows
are highlighted only in the editor. Invalid drafts remain visible when moving
between cells and disable structural changes and exports.
Fit to screen is the initial preview zoom; it keeps text at least at 100% and
uses bounded horizontal scrolling when a three-column table does not fit. On
small screens both pairs of structure controls sit below the table.
IBM Carbon button hierarchy, grouping and focus guidance informed the controls;
the editor reuses Graph tool's classes without adding a Carbon dependency.
https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines

## Numbers and validation

Enter strings such as -3, 0.125 or 2/3. Decimals retain decimal presentation;
fractions are reduced and negative denominators are normalized. Arithmetic uses
exact bounded rationals, including explicit fills. No expressions or exponents.
Input: 32 characters, six decimal places; reduced absolute numerator at most
1,000,000,000, denominator at most 1,000,000 and absolute value at most 1,000,000.
Numbers and headings must also fit the fixed print font; a shorter value/fraction
may be needed. The editor will report overflow rather than shrinking the text.
Invalid or unfinished input stays visible and disables exports until applied or
cancelled. Enter applies it, Escape returns to the last committed value.
Invalid input is not written into the saved draft.

Operation and proportionality disagreements produce editor/MCP warnings while
keeping the entered values. This supports deliberate mistake questions. Warnings
and corrected answers are not added to the pupil diagram. Structural failures,
unknown IDs, duplicate/nonadjacent steps and division by zero refuse the change.
All-zero complete rows do not determine a unique ratio. No gradient/equation is
automatically printed or inferred.

## Saving, sharing and recovery

The ratio draft uses maths-booklet-tools:ratio-table-envelope:v1, independent of
all graph keys. Save editable table downloads the complete JSON envelope. Every table is
schemaVersion 2 / ratio-2, whatever its shape; schema 1 files are no longer read
(Tim, 14 Nov 2026: no backwards compatibility). Removing a column is immediate and
undoable.
Open saved table and ratio links first show a confirmation preview. Cancel leaves
the current table unchanged; a confirmed opening is one undoable change.
Share links, including those from the MCP service, use /tools/ratio-table#ratio-table=... (older ?tool=ratio-table links still redirect); the fragment stays in the browser.
Anyone holding that link can open the entered values. Oversized links use JSON.
Files are limited to 64 KiB; canonical envelopes to 8 KiB. Unknown versions and
foreign graph files refuse. Corrupt device data is preserved until a recovery
copy is downloaded and the user confirms starting fresh. A changed draft in
another tab refuses that recovery replacement. Storage failure is shown clearly;
use the editable file to retain work when device storage is unavailable.

## Word and print exports

Copy for Word prepares a CRC/density/dimension-verified 600 ppi PNG and copies
image HTML with physical width and height in centimetres. If copying is blocked,
download PNG and insert it into Word instead. Keep the aspect ratio and compare
Word's image size with the print size displayed beneath the preview.
The pasted table is an image. Edit values through the website's editable file.
PNG downloads have a white background and 600 ppi metadata. Browser SVG includes
bundled fonts; MCP SVG outlines glyphs, declares physical centimetre dimensions
and needs no installed font. Exports contain only the chosen pupil-visible table.

## Examples and checks

docs/ratio-table-examples contains seven editable JSON, outlined SVG and verified
600 ppi PNG examples: simple, worked, fraction scaffold/completed, negative, empty,
and six rows. review-preview.png compares the two principal reference styles.
verification.json records the canonical content hashes and print dimensions.
Regenerate examples with node scripts/render-ratio-examples.mjs.
Regenerate font advances with Python scripts/ratio-font-metrics.py; it reads the
bundled OpenType hmtx/cmap tables without an external package. Native visual
tests independently qualify actual glyph ink and arrow pixels.

## Qualification commands

```
npm run lint
npm test
npm run typecheck
npm run build
npm run test:e2e
```

The service pretest/build is included. See [RATIO-TABLE-MCP.md](RATIO-TABLE-MCP.md) for the protocol,
Docker memory smoke, release dependency and actual live/account acceptance.
