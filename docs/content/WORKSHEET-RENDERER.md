# Worksheet renderer (wave 3, step 1)

`packages/resource-core` turns a finalised question set into a two-sided A3 landscape worksheet:
the shape of Tim's own PLAN / FINALISE / PRODUCE sheets (November 2026). It is the first step of the
approved wave 3 plan: chat produces the finalised set, MathsDock renders it the same way every time.
The MCP tool (step 2), a small browser editor (step 3) and A4 booklets (step 4) build on it.

## The document

`resource` schema 1, `kind: "worksheet-a3"` (see `src/schema.ts`):

- Header: title, objective code and full objective, group (year or tier), optional Name line.
- Exactly two sides. Each side has an optional instruction line, a `layout` and its strand
  columns. A column heading names the progression stage (for example Read and compare, Complete
  paired bars, Organise and interpret).
- Layouts (widths in thirds of the page, so columns line up from side to side): `three` (the
  default: three 131.3 mm columns), `two` (two 199.5 mm), `wide-narrow` (267.7 + 131.3 mm),
  `narrow-wide` and `one` (full-width 404 mm cards). Cards are as wide as their column, so a
  quadratic graph can have one large card instead of three small ones. The number of columns must
  match the layout.
- A card with `stage` starts a new stage band above it, inside its column, with the next letter.
  Stage letters run in reading order across both sides (column headings and stage bands), so three
  plain columns a side are still A to F. A stage on a column's first card is reported: that card
  sits under the column heading.
- `score: n` on a side prints "Score ____ / n" in the header beside "Side 1 of 2" (one mark per
  answer). Leave it `null` (the default) for no score box.
- `working` on a card or a part stores a hidden worked solution (up to 3000 characters, several
  lines). It is never printed, in the pupil or the answers copy; it lets a reviewer or teacher check
  the saved answers.
- Columns hold titled question cards. Numbers are computed, running across both sides.
- Card items: `text`, `info` (pale card), `claim` (a pupil's statement), `bullets`, `table`
  (cells supplied, blank or hidden; omit `columns` and the first row becomes the shaded heading
  row with the same cell states, for a table of values along the page whose x row has blanks or
  hidden answers, P11, 16 Nov 2026; a table keeps its natural width with cells at least 14 mm,
  every cell centred, as in booklets, and only stretches to the column when it needs the room; a
  cell with `tally: true` holds its count, a whole number from 0 to 40, and prints it as tally
  marks: Edexcel five-bar gates (four strokes crossed by a fifth from bottom left to top right),
  a gap, then the strokes left over, in the table's ink, sized from the table's text and
  left-aligned 2.5 mm into the cell. Supplied prints the marks on both copies, blank leaves the
  usual answer-row space for the pupil's tallies (its count may be left empty), hidden prints the
  marks in the answer colour on the answers copy only. A tally column keeps room for the largest
  count saved in it, or for 25 strokes when none of its cells has a count, so pupils have room to
  draw. A count of 0 has no marks: a given 0 stays empty, and a hidden 0 is written as 0 in the
  answer style on the answers copy, so it never looks like a blank. Word draws the same strokes as
  a small inline picture. A tally wider than its column is reported, never shrunk (SP1.07, Dec 2026)), `choice` (circle one or tick one), `answerLine` (prefix,
  suffix, inline groups, and a saved answer of up to 160 characters, printed only on the answers copy;
  raised from 60 on 14 November 2026 at Tim's choice, R27. An answer wider than its line is still
  reported, so the maker shortens it or gives it a longer line rather than letting it run past;
  `blanks: [{before, answer}]` (two to four) in place of `answer` prints an answer frame: short
  20 mm blanks on one left-aligned line with fixed text before, between and after them, such as
  "( ____ , ____ )" or "y = ____ x + ____", each blank's saved answer centred on it in the answers
  copy only (Tim, A7.05 marking, 16 November 2026)), `space` (working or drawing room), `paper` (blank squared, dotted or graph paper at its printed
  size, optionally with blank axes: arrows, *x*, *y* and *O* but no numbers, so pupils choose the
  scale), `diagram` (a full editable Charts or Probability tree envelope) and `part` (a, b, c… holding further items).
- `beside: true` on an item prints it to the right of the item before it, in one row (Tim,
  15 November 2026): for example a small graph with its ratio table beside it. Two items a row, or up to four (each after the first with beside; see EXAM-RECORDS.md "Card layout items").
  A diagram or grid paper keeps its printed width and text takes the rest; two text items share
  the row equally. Not on the first item, after a part, or with inline answer lines. Word lays
  the row out as a borderless table of two cells. A row too wide for its card is reported. An answer line beside a working space sits at the bottom of the row, level with the
  space's end, as it does under a space (16 Nov 2026).
- Text is plain Unicode with `**bold**` and `*italic*` only. Nothing is evaluated. A sheet with
  `notation: "maths"` (default `"plain"`, so saved sheets print as before) also prints `{3/4}` in
  question text as a stacked fraction, and `2{1/2}` as a mixed number; see
  [Word output](WORD-OUTPUT.md#stacked-fractions). Fractions on worksheets are always stacked, so
  new sheets use `notation: "maths"`; a question whose flowing text has a fraction typed inline
  (`1/2`, `½`, or `{1/2}` on a plain sheet) gets a note naming it. The note is advice, not a layout
  issue, and the text is never rewritten for the author.
- With `notation: "maths"`, `[3;−2]` prints as a column vector: the two entries stacked in tall round
  brackets, as exam papers print a translation (17 Dec 2026, GM13 transformations). Each entry is a
  number (up to three digits, up to two decimal places) or a single letter, each with an optional minus
  sign, so other square brackets ([see;also], [ab;cd]) never stack. It works inside `**bold**` too. It
  takes a fraction's line height; Word gets a bracketed fraction with no bar. On a plain sheet the vector
  prints as typed and gets a note like an inline fraction's.
- With `notation: "maths"`, `dot{4}` prints the digit 4 with a recurring-decimal dot centred above it
  (`0.3dot{4}dot{6}` is 0.3464646…), and `vec{CA}` (one to four letters) prints the letters as maths
  letters with one arrow across them all; a typeset `*CA*` followed by the combining arrow U+20D7 prints
  the same. A leading backslash (`\dot{4}`, `\vec{CA}`) is allowed. Word gets equation accents (U+0307,
  U+20D7). Neither counts straight after a letter; on a plain sheet both print as typed (22 Dec 2026).
- `answerLine` `right: true` prints Edexcel's right-hand answer line: prefix, a 40 mm line (`widthMm`
  18 to 120 to change it; longer only if the saved answer needs it) and suffix together at the right
  margin, on a row of their own, in the SVG, PDF and Word files. The answers copy writes the red
  answer on it as usual. Lines without `right` print exactly as before (22 Dec 2026).
- Column-vector answer: `{ "type": "answerLine", "prefix": "**a** =", "vector": { "top": "3", "bottom": "-2" } }`
  prints the prefix, two 16 mm dotted blanks stacked inside tall round brackets (a 21 mm row) and the suffix;
  add `"right": true` to put the frame at the right margin. `top` and `bottom` are the saved entries (a hyphen
  prints as a minus), printed in red centred on their blanks only in the answers view (in ink with `given`).
  Not with `answer`, `blanks` or `inline`. Word gets a column-vector equation (no-bar fraction in brackets)
  holding dots on the pupil copy and the red entries on the answers copy (22 Dec 2026).
- `"align": "centre"` on a `text` item centres every line (Word: a centred paragraph); on a `table` it centres
  the table at its natural width. `"plainHeader": true` on a table prints its first row as an ordinary row:
  no shading and not bold (22 Dec 2026).
- Line break: a newline (`"\n"` in JSON, allowed in a `text` item's text) or `br{}` (also `\br{}`, not straight
  after a letter) starts a new line at the paragraph's own line spacing, not a paragraph gap; spaces either side
  are dropped. Close `**bold**`/`*italic*` before a break. Word gets `<w:br/>` (22 Dec 2026).
- With `notation: "maths"`, `sqrt{43.56}` (also `\sqrt{…}`; radicand 1 to 16 characters, no braces) prints a
  drawn radical sign with a bar across the whole radicand; letters in it are maths letters and `^2` is raised.
  It works inside a stacked fraction's parts (`{sqrt{3}/2}`, `{5/sqrt{7}}`; no slash in the radicand there).
  Word gets an equation radical (`m:rad`, degree hidden). On a plain sheet it prints as typed (22 Dec 2026).
- An italic run of two to five capitals (`*AN*`, `*ABCD*`, `*OACB*`) always prints in the maths italic as a point
  name, never as a prose word (22 Dec 2026).
- On a `notation: "maths"` sheet, an answer line's prefix, suffix and saved answer print fractions
  stacked too: `1/3`, `2 1/2`, `2½` and `{1/3}` all stack (a mixed number as the whole number beside
  a stacked fraction). A row holding one is 1.8 mm taller in both copies, and a saved fraction answer
  is raised so its denominator clears the line. Table cells and table headings stack the same way, in
  rows 9.3 mm high, and circle-one options in an 11 mm row with a taller ring. Plain sheets print
  exactly as before.
- Saved answers (hidden table cells, answer-line answers, choice answers, hidden diagram values)
  print only in the answers view, in dark pink. Blank and hidden stay distinct.

## Website editor

The Worksheets page edits a sheet without the AI or the JSON. Every change is one undoable step.

- **Layout** (each side): picking fewer columns moves each removed column's questions to the end
  of the column before it, and the first of them starts a stage band named by the removed heading,
  so the stage letters read as before. Picking more columns splits the side's last stage band off
  into a new column (its label becomes the heading), or adds an empty column. Three, one, then three
  again gives back the same side. A change that would put more than six questions in a column is
  refused with the reason.
- **Score box** (each side): ticking it starts the total at one mark per answer space on that side
  (answer lines, choices, and blank or hidden table cells); the teacher can change it.
- **Stage band** (each question): a label starts a new band above the question; empty removes it.
  A band on a column's first question is flagged, since that question sits under the heading.
- **Tally marks** (each table cell): a tick box beside the cell's state makes its text a tally
  count, printed as five-bar gates in the preview and every export. One undoable step; a cell whose
  text is not a whole number from 0 to 40 is refused with that message. A first row holding a tally
  cannot become printed headings.
- **Hidden working** (each question and part): several lines, closed until used. Never printed.
- **Grid paper**: Add grid paper puts squared paper as wide as the card (whole centimetres) and
  60 mm tall before the card's closing answer lines. Style, width, height and blank axes (origin and
  labels) can be changed, and the paper removed. The booklet editor shares the grid paper and hidden
  working controls; booklets do not print stages.

## Layout rules

- 420 × 297 mm pages, 8 mm margins, 5 mm gutters, columns in thirds of the page (three 131.3 mm by default), one fixed type scale (11 pt body
  and card titles, 20 pt title, nothing below 10 pt) in Inter. Diagrams keep their own STIX fonts and native size.
- Cards never split. Diagrams are never shrunk; one may use its card's padding. Grid paper wider
  than its card is reported. A stage band takes 9.5 mm of its column. An instruction longer than
  one header line is reported.
- A short answer line sits on the question's last line, which grows to a full 9 mm writing row.
- Spare column height goes to working and drawing spaces; with none, the last card reaches the foot.
- Too much content is reported per column (`issues`), never fixed by shrinking text. Too-wide
  tables, diagrams and short answer lines are reported too; a too-wide diagram's issue names the
  setting that makes it fit (a number line, Venn diagram or triangle's `widthCm`, a tree's
  `branchMm`, or a wider column layout).
- Text is plain Unicode: `<` and `>` are ordinary characters (inequalities need them) and are
  escaped on every page and in Word. Set notation (∈ ∉ ∩ ∪ ⊂ ⊃ ⊆ ⊇ ≡) prints from glyphs added to
  the Inter subsets. A character the worksheet font does not hold (for example ℝ or ∀) is reported
  as an issue naming the question, because it would print as a gap.
- Pupil and answers views share one layout (diagrams reserve the larger of their two sizes).
- A saved answer wider than its answer line is reported: it would run past the line in the
  answers copy.
- File names follow the guide: `[code]_[full objective]_A3.pdf`, `_Answers` before `_A3`. Word
  files use the same name with `.docx` ([Word output](WORD-OUTPUT.md)).

## MathsDock style, and the evidence behind it

One style, `mathsdock`, taken from the website: Inter (the site's interface font), logo navy
`#173c65` for titles and headings, solid navy number and stage tiles, a soft blue for info
cards and the group label, and white cards with a mid-grey frame and rounded corners like the home-page cards.
Body text uses the site's ink `#262720`; saved answers use dark pink in the answers view only.

Each rule has a reason. Treat the research as general findings about learning materials, not
trials of these worksheets.

| Rule | Why |
| --- | --- |
| A question's diagram, table, working space and answer lines sit inside its card. Cards never split across columns or sides. | Split attention: learning is weaker when material that must be read together is physically separated. Ginns's 2006 meta-analysis found a large effect (d = 0.85), strongest for complex material ([Frontiers in Education, 2019](https://doi.org/10.3389/feduc.2019.00086)). |
| No pictures, logos or decorative colour on pupil pages. Colour marks structure only. | The coherence principle and seductive-details research (Mayer; Harp and Mayer, 1998): interesting but irrelevant additions take attention from the task. The design guide says the same. |
| Each column has a stage tile (A to F across both sides) and a heading. Each question has a number tile and a short title in the same place. | Signalling: consistent cues for structure help readers find and organise content (Mayer). The tiles show the progression from familiar to independent at a glance. |
| Inter at 11 pt with 1.4 line spacing, left-aligned and ragged right. Italic only for variables; bold sparingly. | A sans-serif with a large x-height (Inter 0.55 em) reads larger than its point size. Dyslexia style guides favour sans-serif, left alignment, extra line spacing and little italic. |
| Columns hold about 70 characters a line. | Readability studies of line length generally favour moderate lengths over very long lines (Dyson, 2004, review). |
| More space between cards than inside them; parts are indented under their question. | Proximity (Gestalt): items close together are read as a group. |
| Working space is sized by task, and spare height goes to working and drawing space. | The design guide: allocate space by the work pupils must do, and use the full page. |
| Card frames are mid-grey at 0.45 mm, number and stage tiles are solid navy with white numbers, and info cards have a navy edge. Text stays near-black. | Questions must stay clearly separated on a black-and-white printer (the design guide asks for a monochrome check). Pale tints alone fade out in greyscale. |

Body size (Tim, 9 Nov 2026): 11 pt, with nothing smaller than 10 pt. His earlier A3 sheets ranged
from 8.7 pt to 14.3 pt main text. At 12 pt the golden sheets no longer fit two sides without
moving questions; at 11 pt they fit with small wording trims. Dyslexia guidance often asks for
12 pt, so a larger-print setting (fewer questions a side) stays a later option.

## PDF

`services/graph-mcp/worksheet-pdf.ts` writes the PDF with PDFKit and svg-to-pdfkit: one page per
rendered SVG at its own millimetre size, text kept as text with subset embedded fonts (Inter for
the sheet, STIX Two for diagrams), no raster images. It needs no browser, so the free Render
service can run it. The Inter files are TrueType because the PDF writer cannot subset WOFF2.

Every worksheet and booklet PDF, from the connector and from the website, is re-opened and audited
before it is offered (`packages/resource-core/src/pdf-audit.ts`, improvement item W30): the page
count and each page's size and orientation match the drawn SVG pages (within 0.1 mm), no page holds
more raster images than its artwork drew (bank question images are allowed, so text and diagrams
cannot have been rasterised), every font is embedded and has a text map, and every page that drew
text has selectable text. A failed audit is an error naming the page and the problem, never a
silent download.

Worksheet and booklet PDFs then get a rendered-page check (`packages/resource-core/src/page-check.ts`,
improvement item W31). pdf.js reads the written file back, so each run of text is placed where it
actually landed, measured with the embedded fonts' real glyph widths. Each run is then checked
against the page's trim and against the boxes the page SVG draws: every card frame and every
diagram box. Text within 5 mm of the paper's edge (`SAFE_EDGE_MM`, what printers leave unprinted) is
named, and so is text that crosses a card's frame or a diagram's box instead of sitting wholly
inside or outside it: a word running out of its card, a diagram label cut off at its edge, or
question text running into a diagram.
- **Website:** a failed check refuses the download with the first problems, naming the side or
  page (`pagesPdf(pages, title, "Side" | "Page")`).
- **Connector:** `create_worksheet` and `create_booklet` write both copies of a sheet that
  otherwise fits and return each problem as a layout issue, by side and column or by lesson and page
  (`services/graph-mcp/page-check.ts`). The sheet is then not print-ready.

Every worksheet and booklet fixture passes the check in both views
(`services/graph-mcp/page-check.test.ts`).

The worksheet and booklet editors can show their pages at actual size (improvement item W31).
"Actual size" sets each page to its printed width on screen, so type and writing space look as
pupils will see them. The page list then scrolls sideways. Browsers assume 96 pixels to the inch,
which few screens match, so "Calibrate…" asks the teacher to match a bar to a bank card (85.6 mm).
The calibration is stored on that device in device pixels (`src/site/printSizeData.ts`), so it still
holds after the browser is zoomed. It changes only the screen view, never a download.

The question-bank paper builder (`src/bank/export.ts`) checks both of its papers the same way
before offering them (`auditPaperPdf`, improvement item L23): page count, every page's MediaBox
(A4 portrait questions, A4 landscape mark schemes) with no page rotation, no raster image drawn
directly on a page (each source question or scheme page stays a vector form with its own
artwork), every font the paper writes with embedded or one of the standard 14, and every
question heading present in the text layer, in order. A failure stops the export with the
problem named; no incomplete paper is produced.

Invalid drafts stay visible (improvement item W12). In the worksheet and booklet editors a text
field whose change the page refuses keeps what was typed, marked invalid, beside the page's
specific message; Escape restores the saved text. A diagram block that cannot be drawn stays on
the page as a dashed box holding its problem, at least 24 mm tall, and its issue blocks every
export. With maths notation on, fraction markup that did not parse (an unmatched brace, or braces
round a slash that is not a fraction) is reported even in text without a stacked fraction; set
notation such as {1, 2, 3} stays allowed there.

## MCP tools

`worksheet_capabilities` lists the layout, item types and limits. `create_worksheet` takes a whole
resource document (the PRODUCE step from a finalised question set; diagrams are the exact envelopes
from `create_chart` or `create_probability_tree`) and returns:

- a screen preview of each side (pupil view);
- signed links to the pupil PDF, the answers PDF, the pupil and answers Word files (`.docx`, see
  `WORD-OUTPUT.md`) and the editable JSON, named by the guide's convention. In production the document is saved for 8 days in the
  Workers KV document store (one write per call) and each link, valid 7 days, names its sha256, so
  links stay about 300 characters; without a durable store, or if the write fails, the worksheet
  travels deflated inside the link, and files are embedded in the reply when a link would be too long;
- `notes` naming any column more than a third blank (advice; the sheet stays print-ready). New
  worksheets set `document.spareSpace: "share"`, which shares a column's spare height between its
  cards; sheets without it keep the old layout (last card reaches the foot), and the tool never
  adds the field itself;
- `printReady` and the layout issues. Overflow is reported, never fixed by shrinking: the client
  revises the document and calls `create_worksheet` again;
- a `contentHash` of the document.

The PDFs, Word files and previews run in the service's render worker, so they share its queue, timeout and
daily output quota. `services/graph-mcp/worksheet-tools.test.ts` covers the round trip.

## Samples and checks

`node scripts/resource/samples.mjs [outDir]` renders the golden fixtures (Tim's comparative bar
charts and tree diagrams sheets, `src/fixtures.ts`) in both views to SVG and to vector PDF with the
service's PDF writer. `npx vitest run packages/resource-core` checks two sides, no layout issues,
no answers in pupil pages, identical placement across views, JSON round trips, overflow reports
and file names.

Known gaps for later steps: the Charts y-axis title is horizontal, which makes dual charts wide in
a 131 mm column. The editor cannot yet add or remove other kinds of item.
