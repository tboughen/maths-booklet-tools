# Fraction shapes

`/tools/fraction-shapes` draws shapes cut into equal parts for shading fractions. Built 13 December 2026 (Tim: "do
the shaded fraction shapes and Patterns tooling now"), first of the tools on the upcoming-tooling map, for ELC
fractions, Y7 NP4 fractions of shapes and NP6 hundred squares. Number strand.

Code: `packages/fraction-core` (schema, layout, SVG, examples, connector adapter in `interchange.ts`),
`src/fraction-shapes` (editor). MCP access is the `fraction-shapes` kind of the generic connector tools. Fraction
shapes can be placed in worksheets and booklets through the diagram registry.

## Based on exam questions

- Edexcel June 2023 1F Q2: a regular decagon cut into 10 equal triangles from the centre, 3 shaded, "What fraction
  is shaded?" (example `decagon-shaded`).
- Mock Set 6 2F Q3 and Mock Set 8 2F Q3: shade a fraction of a grid of squares (`shade-a-fifth`,
  `shade-three-quarters`).
- Nov 2023 3F Q4: a rectangle of squares, fraction in its simplest form (`grid-simplest-form`).
- Hundred squares for percentages (NP6), ratio shaded to unshaded (NP5).
- Entry Level (NMA0 spec and sample assessment): halves and quarters of shapes, equal or not equal parts, half of a
  set of objects.

## What it draws

- **Circles** cut into 2 to 24 equal sectors, numbered clockwise from the top.
- **Regular polygons** (3 to 12 sides) cut into equal triangles from the centre, flat side down when even.
- **Rectangles and grids**, 1 to 12 columns and rows, cell width and height 4 to 30 mm (a 10 by 10 hundred square).
- **Groups of objects** (circles, squares, triangles, stars), up to 30, in rows.
- Each part is white, **shaded** (grey) or **shaded on the answers copy only** (hidden shading, red on the answers
  copy). A label under each shape can be shown, a pupil space (hidden answer) or left out; a label such as `3/10`
  prints as a stacked fraction.

Nothing is counted, simplified or shaded for pupils. Shapes print at their saved size: nothing is shrunk.

## Editor

Click a part to shade it, click again to clear it. Ticking "Clicking a part: Pupils shade it" makes clicks hidden shading.
Each shape's settings sit in the Shapes card; Layout sets shapes per row, letters and line weight.
