# Calculator display

`/tools/calculator-display` draws the display panel and keys of a generic modern scientific calculator (no brand
name or logo). Built 13 December 2026 (Tim chose a proper Diagram Tool before NP14.04 was rebuilt engine-first:
every picture comes from a Diagram Tool). Number strand; Year 9 NP14.04 "Use standard form on a scientific
calculator, including interpreting the standard-form display".

Code: `packages/calculator-core` (schema, natural-display layout, SVG, examples, connector adapter in
`interchange.ts`), `src/calculator-display` (editor). MCP access is the `calculator-display` kind of the generic
connector tools; displays can be placed in worksheets, booklets and question-engine cards through the diagram
registry (`np14.04-*` families).

## Purpose and scope

- **Teacher task:** worked examples, "what does this display mean?", "what would the display show?" and key
  sequences for typing standard form, in booklets, worksheets and on the board.
- **Pupil task:** read a display (standard form, an ordinary number or E notation), write it in standard form, fill in
  a result, a power or a key.
- **First release:** a display panel (input line and result line) and/or one key strip. A whole-calculator outline
  is outside this release (not needed). Nothing is calculated, rounded or filled: the teacher types what the
  calculator shows.
- **Constraints:** true size. The panel is at least 60 mm wide (40 to 120 mm) and about 18 mm tall for two lines; it
  grows wider to hold a long line and never shrinks text. Keys are 9 mm × 6.5 mm with 1.6 mm gaps, 16 to a row (168 mm, inside 180 mm)
  (up to 24 keys). STIX Two Text: input line 11 pt, result line 14 pt, indicators and key words (Ans, DEL) 10 pt;
  powers at 70 % as every MathsDock power. Preview zoom never changes the print size.

## Reference outputs (based on exam questions)

Edexcel asks pupils to work out standard form on a calculator and give the answer in standard form; it does not
print displays, so the examples are teaching versions of real questions:

| Example | Source | Pupil output |
| --- | --- | --- |
| `standard-form-display` | June 2017 2F Q15 (b) | (2.4 × 10³) × (9.5 × 10⁵) and the display 2.28 × 10⁹ |
| `fraction-display` | Nov 2025 3F Q21 (a) | 8.4 × 10⁴ over 3.2 × 10⁵ stacked; result number and power for pupils |
| `ordinary-number-display` | June 2018 3F Q18 form | a division showing 400000 |
| `round-the-display` | June 2018 3H Q9 (a) form | 21612903.23 to round to 3 significant figures |
| `e-notation`, `e-notation-padded` | unit plan misconception | 4.7E6; 3.2E−05 with D and Math indicators |
| `power-to-fill` | | 3.5 × 10 with the power for pupils |
| `key-sequence`, `type-a-number` | | key strips with ×10ˣ and (−) keys for pupils |

## Content model and states

- `display`: `input` (maths markup: × or *, ÷ or /, `^5`, `^-3`, `^{2n}`, `{top/bottom}` stacked fractions, brackets;
  `-` prints as a true minus) and `result`: `{format: "standard", mantissa, exponent}`, `{format: "e", mantissa,
  exponent, pad}` (pad prints E−05) or `{format: "decimal", value}`; `indicators` (D, Math; default off); `widthMm`.
- `keys`: `[{key, state}]`, keys `0`–`9 . × ÷ + - ( ) ×10^x x^2 x^y ^ (-) = S<>D Ans DEL AC`.
- Every part (input, mantissa, exponent, value) and every key is `shown`, `hidden` (a dashed box for pupils; the saved
  answer prints only on the answers copy, in the answer colour) or `blank` (a dashed box, nothing saved). A shown 0 is
  a value. A worked copy turns hidden parts into shown ones.
- Teacher notes (never printed): a result that is not between 1 and 10 (kept as typed, for error spotting); a
  display that grew wider than its saved width.

## Editor

Click a line, the result's number, its power or a key to leave it for pupils (click again to show it). The Display
card edits the lines, the result format and the indicators; the Keys card takes a typed sequence
("6.3 ×10^x 8 ÷ 1.4 ×10^x (-) 3 =", numbers split into digit keys) and each key's state. Edits are undoable; an invalid
draft stays in its field with the reason and saves nothing. Downloads (SVG, 600 ppi PNG, PDF actual size, editable
JSON, editor link, both copies) follow the shared editor contract.

## Checks (13 Dec 2026)

`packages/calculator-core/src/index.test.ts`; golden corpus, answer slots, answer canary, saved-file and contract
gates; connector diagram and worksheet tests; `npx playwright test --project=calculator-display`. Real Word
insertion was not checked (the export path is the shared one).
