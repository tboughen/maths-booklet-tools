# Measures

`/tools/measures` draws the measuring pictures of the Entry Level Certificate Entry 1 measures components: a
true-size centimetre ruler under a line or object, lengths and cube towers to compare, a weighing-scale dial and a
two-pan balance. Built 13 December 2026 (Tim: a new picture type is a proper Diagram Tool, exam and spec based) for
ELC spec 15.1 (measure a line to the whole centimetre) and 16.1 (read simple scales), comparing lengths and heights,
and heavier and lighter. Geometry and measure strand.

Code: `packages/measure-core` (schema, layout, SVG, examples, connector adapter in `interchange.ts`), `src/measures`
(editor). MCP access is the `measures` kind of the generic connector tools. Measures pictures can be placed in
worksheets and booklets through the diagram registry.

## What it draws

- **Ruler**: numbers 0 to n (3 to 20 cm) at each centimetre, half-centimetre ticks, optional millimetre ticks and
  "cm" in the corner. A line (with end bars), pencil, crayon, worm or ribbon sits just above it, starting at 0 or
  further along (`startCm`); lengths are whole or half centimetres. With `ruler: false` only the true-size line or
  object prints, for pupils to measure with their own ruler.
- **Compare**: two or three objects of different lengths (A, B, C down the left, optionally not lined up at the
  start), or towers of 1 to 10 unit cubes (A, B, C underneath).
- **Scale dial**: a round kg or g dial sweeping 300 degrees from 0 (lower left) to the last number (lower right),
  2 to 12 numbered steps, 1, 2, 4, 5 or 10 divisions between numbers, the numbers just inside the rim and the ticks
  inside them so the pointer never covers a number. The pointer sits on a tick.
- **Balance**: a ball, box, tin or cube in each pan; the heavier pan is lower (or the beam is level).

## True size

Every length is a print size in millimetres and the SVG's user unit is the millimetre: one centimetre on the ruler
is exactly 10 mm in SVG, PNG and PDF, and the unit tests check the tick spacing. Nothing is ever shrunk; a 20 cm ruler
is wider than A4 portrait and the editor says so. Preview zoom never changes the print size.

## Answers

- The reading under a ruler or dial is `{text, show}`: empty text is a pupil blank (a dotted line and the unit),
  `hidden` keeps the answer for the answers copy only (red in connector and worksheet answers copies), `omit` prints
  nothing. The tool never measures or reads for pupils; the explicit **Use the drawn value as a hidden answer**
  button writes the drawn length or pointer value as a hidden answer (one undo step). A typed reading that disagrees
  with the picture is kept, with a teacher note (it may be a deliberate mistake to spot).
- Compare and balance letters are ringed on both copies (`ringed`) or on the answers copy only (`answer`).

## Exam and spec basis

The examples follow the ELC Entry 1 component forms (how long is the pencil, not starting at 0, measure the line,
longest and shortest, tallest tower, read the scale in kg and g, heavier and lighter) and the Foundation "measure
the length of the line" question. No Edexcel ruler picture was available in the bank checkout used to build it, so
line weights follow the house style (0.35 mm outlines, 0.3 mm ticks) rather than a traced exam picture.

## Editor

Click a letter to ring it (answers copy only by default); click the reading to change it or make it a pupil space.
The Picture card chooses the picture and its settings; Layout sets the line weight.
