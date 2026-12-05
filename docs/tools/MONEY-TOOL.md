# Coins and notes

`/tools/money` draws UK coins and notes for money lessons: naming coins, making and paying amounts, totals and
change. Built 5 December 2026 for the Entry Level Certificate money booklets (ELC4.01 and ELC4.02), whose first
build drew its own coins in a one-off script. Tim asked for a proper coin and note family "up to the standard of the
other tools" (5 Dec 2026). Number and proportion strand.

Code: `packages/money-core` (schema, layout, SVG, examples, connector adapter in `interchange.ts`), `src/money`
(editor). MCP access is the `money` kind of the generic connector tools (`diagram_capabilities`, `create_diagram`,
`revise_diagram`). Coins and notes can be placed in worksheets and booklets through the diagram registry.

## Look (decided by Tim, 5 Dec 2026)

- **Level 1, clean.** An outline of the coin's real shape, an inner rim, a ring of beads, the big value and the
  value in words round the top. Struck-metal and lifelike looks were tried and turned down: without embossing and
  real shadows they were harder to read.
- **Black and white print** is the default: bronze coins darker grey, silver pale, the gold of the £1 and the £2
  ring a dotted mid grey. **Colour** (`print: "colour"`) is for the board; a teacher note says so.
- **Heads and tails.** Every coin has a `face`: `value` (the number and words) or `heads` (a plain left-facing
  profile of our own and the year, no value and no wording). The editor's All value side / All heads / Mix heads
  and tails buttons turn every coin at once. Booklets use the value side throughout (Tim, 5 Dec 2026: the black
  and white sheets lose too much for heads to be read).
- **Notes are our own plain design**: a tinted rounded rectangle, a wave pattern, a rosette with the value, £N in
  the corner and the value in words. No portrait, window, Bank of England wording or real artwork.

## Size

Physical size is the point of the tool. Coins always print at actual size (diameters in mm): 1p 20.3, 2p 25.9,
5p 18.0, 10p 24.5, 20p 21.4 and 50p 27.3 (Reuleaux heptagons, measured across), £1 23.43 (twelve-sided, measured
across the corners) and £2 28.4. Notes print at actual size (£5 125 x 65, £10 132 x 69, £20 139 x 73, £50 146 x 77
mm) or, with `notes: "small"`, at 60% with "Not actual size" printed under the row. Rows wrap at 180 mm (an A4
page's width) or after `perRow` items; nothing is ever shrunk to fit, and a row over 270 mm blocks export.

## Document

- `items` (1 to 12), left to right: `coin` `{ coin, face, label }`, `note` `{ note, label }` or `space`
  `{ sizeMm 16-32, answer }` (a dashed circle for pupils to draw a coin in, which may hold a hidden answer).
- `letters`: A, B, C ... under each item. `total`: a line under the items, `{ word, value }` ("Total ....").
- `print` `grey` or `colour`; `notes` `actual` or `small`; `perRow` 1 to 8 or left out; `lines: "bold"` from the
  house style.

## Blanks and answers

Every label, space answer and total is `{ text, show }` (at most 12 characters). `show` is `show`, `hidden` (a pupil
space: pupils see a dotted blank, the answers copy prints the text in red) or `omit` (nothing prints in either
copy). Empty shown text is a pupil blank; a blank cannot be hidden. New coins and notes start with their label left
out. Nothing is ever calculated: the total is the teacher's own typed answer, and "Label it 10p" fills a label only
when the teacher presses it.

## Reproduction rules (checked 5 Dec 2026)

- Bank of England: an image of a note must be an exact copy or bear no resemblance. Exact copies need no permission
  if one-sided, at least 25% smaller or larger than the real note, and marked SPECIMEN in digital files. So the tool
  never draws a realistic note at true size; our plain design bears no resemblance.
- Royal Mint: its coin images need written permission. Our coins draw only shape, size, value and words, with our
  own profile on heads.
- Commercial UK play money (Learning Resources and others) is HM Treasury approved; we have no such approval.
- A request to the Bank of England about a classroom note design waits for samples from this tool.
