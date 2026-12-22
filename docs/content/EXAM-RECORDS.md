# Exam records and shadow papers

An exam record rebuilds one past-paper question in the question engine, so that MathsDock can print:

- a **faithful copy** of the question (the exam's own values, wording and working space), and
- any number of **variants**: the same question with new values and *the same difficulty*.

From a set of records for a whole paper, `scripts/exam-records/records.mjs` prints shadow papers: one per pupil, every
pupil a different paper of the same difficulty, each with its own answers and mark scheme.

The first paper is June 2024 Paper 1H (`1MA1_JUN_2024_1H`, 23 questions, 80 marks), built 22 Dec 2026 as the trial for
"rebuild every bank question in the engine", followed the same day by Papers 2H and 3H (22 and 21 questions).

## Where things live

| What | Where | Why |
| --- | --- | --- |
| Framework (`ExamMaker`, record schema, slot filling, checks) | `packages/resource-core/src/exam-records/` | Public code, no exam text |
| One maker per question (draws values, works the answer two ways, lists the features) | bank `exam-records/makers/<paper>/qNN.ts`, found by `exam-records/makers.ts` | Its comments and ranges describe the exam's values: **private bank only** |
| One record per question (wording template, pinned exam values, official answers, mark-scheme lines) | bank `exam-records/<PAPER>/QNN.json` | Pearson wording: **private bank only** |
| Script (check, render, paper, blind) | `scripts/exam-records/records.mjs` | |
| Suite test | `packages/resource-core/src/exam-records/exam-records.test.ts` | Skips if the bank is not checked out |

A class set is 36 pupils (`paper --pupils 36`, the default), so a maker should give at least 36 different variants
where the question allows it. Every card must fit one printed page (263 mm or less); `check` reports a taller one.

Never put a record, a maker, a template, the pinned values or the official answers in this (public) repository.
Makers import the framework by a relative path from the bank checkout (`../../../../../../packages/...`), and
`tsconfig.app.json` includes the bank's makers folder, so `npm run typecheck` checks them when the bank is present. Original papers and official mark schemes never go in
either repository; the record's `scheme` lines are written by us and checked against the maker.

## The maker

`ExamMaker<V>` (`maker.ts`):

- `draw(random)` draws one set of values `V`. It keeps every feature of the exam question: same number of steps, same
  kinds of number (fractions, negatives, decimals), same traps, same answer form.
- `problems(v)` rejects draws that are not valid (answers too big, a step that cancels, a coincidence that makes it
  easier).
- `answers(v)` gives one answer per part label; `checks(v)` works the same answers a second way (it must not share the
  helper that `answers` uses).
- `features(v)` lists the features the difficulty depends on; every variant must have exactly the exam's feature list.
- `key(v)` names a variant, so that two pupils never get the same one.
- `slots(v)` gives the values the record's template uses: `{{name}}` inside text, `"{{#name}}"` for a whole number.
- `fixed: true` keeps a question as the exam's own copy (no variants), for a question that has no fair variant.
- `minVariants` (default 20) and `maxAnswerShare` (default 0.2) lower the variety checks for a question with few
  fair variants. Say why in the record's `notes`.

## The record

`examRecordSchema` (`record.ts`): `kind: "exam-record"`, `question` (e.g. `1MA1_JUN_2024_1H_Q09`), `paper`, `number`,
`makerVersion` (must equal the maker's `version`), `marks`, `parts` (label, marks, official answer), `pinned` (the exam's
values), `template` (one card, or a list of cards, one per printed page), `columns`, `scheme` (mark-scheme lines with
slots), `fixed`, `notes`.

Raise the maker's `version` and the record's `makerVersion` together whenever the maker's draw changes.

## Checks

`node scripts/exam-records/records.mjs check <question|paper> [--samples 2000]` fails a question when:

- the pinned exam values break the maker's own rules, the two ways of working disagree, the answer differs from the
  official answer, the part marks don't add up, or the cards or scheme don't fill;
- any card of the copy or a variant has a render issue;
- `sampleFamily` finds a failing seed;
- there are fewer distinct variants than `minVariants`, or one answer appears in more than `maxAnswerShare` of them;
- a variant equals the exam itself.

Every new record also goes through a **blind solve** (`blind <paper> <outDir>` prints a paper and a hidden key; a
subagent that has not seen the maker answers it, and every part must agree) and an **independent review** (the reviewer
sees the exam picture and the rendered copy and variants, and checks wording, layout, working space and that difficulty
matches).

## Printing

- `render <question> <outDir> [--variants N]`: PNGs and SVG of the copy (with and without answers) and N variants.
- `paper <paper> <outDir> [--pupils 36] [--seed S]`: `copy.pdf` (+ answers, mark scheme), one paper per pupil in
  `pupils/` (+ answers, mark scheme), and `class-set*.pdf` merged for printing. `set.json` lists which variant each pupil
  got and the seed each question used (that seed alone makes the question again). Pages are A4, questions keep the
  exam's working space, and long questions use the record's page split.
- Class sets (`classSetQuestions` in `record.ts`): no two pupils get the same variant of a question (same maker `key` or
  same answers) while the maker has enough. Pupil p tries `<S>-<p>-Q<n>`, then `.1`, `.2` …; when a maker has fewer
  variants than pupils, repeats are spread evenly and the run prints "only N different variants for P pupils". The same
  seed and pupil count always give the same set.
- Page breaks (`paper-html.ts`): a card never splits, a question's later cards start a new page, and the total line and
  the rule under it sit inside the last card's block, so a total never starts a page alone. Nothing is scaled to fit; a
  card over 263 mm fails `check`.

PNGs come from Chromium with the STIX and Inter fonts embedded (resvg dropped STIX italic text). The paper composer gives
every SVG its own ids, because several SVGs on one HTML page otherwise share clip-path ids.

## Known gaps (from the 1H trial)

Card types MathsDock does not have yet, which the copy fakes or leaves out: centred text; part marks printed as "(3)";
cube-root sign; axes without a grid; Venn diagrams without commas; three diagrams in a row;
answer bars on a histogram. (Short right-aligned answer lines and recurring-decimal dots now exist: see Card
text markup below; 1H Q18 can use `0.dot{1}dot{5}`.)

Added for 2H/3H (22 Dec 2026): a card's `firstPart` (parts on a continuation page carry on at c) instead of a)),
subscripts in maths text (`h_n`, `h_{n+1}`), and `labelAt` on figures points (choose the side a point's name goes).

## Card text markup

Added 22 Dec 2026 (maths notation, which booklet cards use; all optional, old cards print as before):

- Recurring decimal: `0.3dot{4}dot{6}` prints 0.346 with dots over the 4 and the 6 (one `dot{d}` per dotted digit;
  `\dot{4}` also works). Write the dots instead of 0.3464646….
- Vector: `vec{CA}` prints *CA* with one arrow across both letters. Records that already write `*CA*⃗` (combining
  arrow U+20D7) now print the same single arrow, and so does `*A*\u2060*T*⃗`.
- Short right-hand answer line: `{ "type": "answerLine", "suffix": "cm³", "right": true }` puts the prefix, a 40 mm
  line and the suffix at the right margin, as Edexcel prints "............ cm³"; add `"widthMm": 30` (18 to 120) to
  change the line's length. The answers copy prints the red answer on it.
- Column-vector answer: `{ "type": "answerLine", "prefix": "**a** =", "vector": { "top": "3", "bottom": "-2" } }`
  prints two stacked dotted blanks inside tall round brackets, as Edexcel prints "( ...... ) over ( ...... )"; add
  `"right": true` for the right margin. The answers copy prints the two red entries inside. No `answer`, `blanks` or
  `inline` with it.
- Centred text: `{ "type": "text", "text": "Diagram **NOT** accurately drawn", "align": "centre" }`. A table takes
  `"align": "centre"` too, and `"plainHeader": true` for a first row with no shading and no bold.
- Line break inside a text item: `"First line\nSecond line"` or `"First line br{} Second line"` starts a new line at
  normal line spacing (not a paragraph gap). Close bold and italic before the break.
- Square root: `sqrt{43.56}` prints √ with a bar over the whole radicand; also inside fractions, `{sqrt{3}/2}`.
  Radicand up to 24 pieces; powers and subscripts with braces are allowed inside (`sqrt{x_{n}^2 + 1}`).
- Point names: `*ABCD*`, `*AN*`, `*OACB*`, `*ABCDEFGH*` (any italic run of 2 to 10 capitals) print in STIX maths
  italic like single letters; `*AN*` is never read as the word "an".
- Blank column-vector frame: `{ "type": "answerLine", "prefix": "**p** =", "vector": {}, "right": true }` (or
  `"top": null` / `""`) prints the brackets with two empty dotted blanks on both copies; saved entries print only on
  the answers copy. Word gives the same column vector of dots.
- Blank widths: `"blankMm": 12` (10 to 80) on an answer frame (`blanks`) or a `vector` sets every blank's length; a
  blank's own `"widthMm": 30` overrides it: `{ "type": "answerLine", "prefix": "(", "blanks": [{ "widthMm": 30 },
  { "before": "," }], "suffix": ")", "blankMm": 12, "right": true }`. A saved answer can still lengthen a blank.
  `"right": true` puts any frame ("…… , ……", "( …… , …… )") flush with the card's right margin, on worksheet and
  booklet cards and in Word.
- Tables: 1 to 10 columns. `"columnWidthsMm": [10, 25, 15]` (6 to 160 each, one a column) sets the widths exactly; a
  table wider than its card, or a column narrower than its text, is reported (type is never shrunk). A headerless
  table is `rows` only with `"plainHeader": true` (no shaded or bold row).
- Answer box: `"Write <, > or = in the box. 0.5 box{>} 0.45"` prints a square for one symbol; the pupil copy is
  always empty and the saved symbol (up to 3 characters, optional: `box{}`) prints in red on the answers copy, in text,
  table cells or options. The line takes a fraction line's height. Word prints an equation border box.
- Bracketed fraction: `paren{2/3}^2` prints the stacked fraction inside round brackets as tall as it (Word: growing
  equation brackets). `({2/3})` keeps ordinary brackets.

Added 22 Dec 2026 (text and typesetting; SVG/PDF, Word and booklet pages all print these):

- Function names print upright, as Edexcel prints them: `"f(x) = 3x + 2"`, `"Find fg(4)"`, `"gf(x)"`, `"f^-1(x)"`
  print f, g, h, fg upright with an italic *x*. A lone letter is upright too once the same text calls it
  (`"The function f is such that f(x) = 2x"`). `h(h + 3)` (the letter inside its own bracket) and letters you typeset
  (`*f*(*d* + 2)`) stay italic. sin, cos, tan and log are upright everywhere, now inside fractions too
  (`{sin x/cos x}`), and so is any word of four or more letters in a fraction part (`{force/area}`).
- Units print upright: after a number (`5 m`, `40p`), in a rate named with a word (`"30 newtons/m²"`), beside "per"
  (`"80 g per m²"`), in `£000s` and `1990s`, and as an answer line's unit suffix: `{ "type": "answerLine", "suffix": "p" }`,
  `"suffix": "newtons/m²"`, `"suffix": "g per m²"`.
- Upright override: `up{...}` prints its letters upright (bold in bold text) anywhere, in running text, a power, a
  fraction part or a root: `"up{f}(*x*)"`, `"{up{m}/s}"`, `"2^{up{k}}"`. Single algebra letters stay italic without it.
- Stacked fractions take up to 30 pieces a side (was 12 characters) and may hold powers, subscripts and roots:
  `"{(x + 1)(x − 2)(x + 3)/x^2 + 3x − 10}"`, `"{x_1 + x_2/2}"`, `"{x^{1/2}/sqrt{y}}"`. A numerator with a descender
  (g, y) or a subscript sits a little higher, and a denominator with a power a little lower, so neither touches the bar.
- Fractional index: `"27^{2/3}"`, `"8^{-1/3}"`, `"x^{1/n}"` print a small stacked fraction in the exponent (in Word, a
  superscript fraction on its base) at ordinary line height. Power of a power: `"12^{50^2}"` raises the 2 again, smaller.
- Root with an index: `"sqrt[3]{x}"` prints ∛*x* with its bar (Word: a radical with a degree). Root over a fraction:
  `"sqrt{{a + b/c}}"` or `"sqrt[3]{{8 − x/2}}"` draws one radical as tall as the fraction, its bar across all of it.
- Recurring dots (`dot{4}`) now sit centred over their digit: each dotted digit (and each `vec{}`) starts its own text
  element, so kerning earlier in the line can no longer shift the letters from their marks.

Card layout items (22 Dec 2026; all optional, old cards print as before). Each prints the same in the SVG/PDF card,
Word and booklet pages (booklets draw cards with the same layout code):

- Plain bordered box (word box, recipe, scale or offer box): `{ "type": "box", "text": "red br{} blue br{} green",
  "align": "centre", "widthMm": 40 }` prints the text inside a thin black border with no shading, centred on the card.
  Leave out `widthMm` for the card's width and `align` for left-aligned text. A box wider than its card is reported,
  never shrunk. Word: a one-cell table with four thin black borders. (`info` stays the shaded key-fact panel.)
- Three or four items in one row: give each item after the first `"beside": true`, e.g. three diagrams
  `[{diagram}, {diagram, "beside": true}, {diagram, "beside": true}]`. Diagrams and grid paper keep their printed width
  and a row of diagrams spreads its spare width so each sits centred in an equal slot; text shares the room left
  equally. All items sit at the row's top, except an answer line beside a space or diagram (row's foot). At most 4 a
  row; a row too wide is reported. A label under each diagram belongs in the diagram itself (a row cell holds one item).
  Word: one borderless table, a 4 mm gap column between items.
- Part marks: `{ "type": "part", "text": "…", "items": […], "marks": 2 }` prints **(2)** bold at the card's right
  edge on a line of its own under the part's last item, as exam papers print it (1 to 30). The question total is
  printed by the paper under the card, so the two never meet.
- Roman sub-parts: a `part` inside a `part` prints (i), (ii)… at the lettered part's text indent, its own text 10 mm
  further in: `{ "type": "part", "text": "Look at the table.", "items": [{ "type": "part", "text": "Find p.", "items":
  [{ "type": "answerLine", "prefix": "p =", "right": true }], "marks": 1 }, { "type": "part", "text": "Find q.", … }] }`.
  Sub-parts take `marks` too; no third level. Use this in place of no-break spaces before "(i)". The worksheet,
  booklet and starter editors show a sub-part as a note (change it with the AI or in the JSON).
- Tall working space: `{ "type": "space", "kind": "working", "heightMm": 240 }` now goes up to 263 mm (was 200), a
  whole printable card; the 263 mm card check still applies.
