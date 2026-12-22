# Graph tools for exam questions

Started 16 November 2026. Tim (11:57) asked for the missing tools to be built before worked
solutions go to every paper in the Question Bank. This file records the graph part of that list
(`/mnt/project-files/worked-solutions/tools-needed-for-all-papers.md`): transformations on the
Graph tool (101 parts), real-life and travel graphs (120) and curve work in Plotting quadratics
(148). Each upgrade is its own small pull request.

## Shared with the worked-solution engine

The worked-solution engine (`packages/worked-core`) draws over the printed question in graph
units. To keep one copy of the geometry and the look, graph-core holds the shared pieces and
worked-core imports them:

| Piece | Where | What |
|---|---|---|
| `transformPoint`, `transformVertices`, `imageObjects`, `enlargementRays`, `describeTransformation`, `parseMirrorLine` | `packages/graph-core/src/transform.ts` | Exact images under translation, reflection (any line y = mx + c or x = k), rotation (90°, 180°, 270° either way about any centre) and enlargement (any nonzero scale factor, fractional or negative). Corner i maps to corner i. |
| `smoothCurveSegments`, `smoothCurvePath` | `packages/graph-core/src/curve.ts` | A smooth curve through every given point (uniform Catmull-Rom as cubic Béziers), in any units. |
| `arrowheadPath`, `arrowTip`, `arrowheadCorners` | `packages/graph-core/src/arrow.ts` | Filled arrowheads at the end or centred on the middle of a segment. |
| `VECTOR_ARROWHEAD_POINTS`, `READING_ARROWHEAD_POINTS`, `WORKING_DASH_POINTS` | `packages/graph-core/src/graphStyle.ts` | Vector heads 7 pt long and 6 pt wide; reading-line heads 6 pt by 5.2 pt; working dashes 4 pt on, 3 pt off. |

Nothing here runs by itself. An image, a vector or a construction is drawn only when a teacher
or a caller asks for it, so a pupil's answer is never drawn for them.

## Transformations and vectors (Graph tool)

- **Images.** Select a shape and use *Draw an image of this shape*: translate (across, up),
  reflect (type the mirror line as printed, such as `y = x`, `x = 2` or `y = −x + 1`), rotate
  (centre, 90°/180°/270°, clockwise or anticlockwise) or enlarge (centre and scale factor, such
  as 2, 1/2 or −2, with optional dashed rays from the centre). The image is added as an ordinary
  shape with exact corners, named A′ after A (or the next free letter), shaded like the original,
  and hidden on the pupil copy unless the teacher unticks *Answer only*. Undo removes it in one
  step. It does not follow later edits to the original.
- **Connector.** `{kind: "image", of, transformation, name?, shaded?, answerOnly?, rays?}` in a
  spec or an `add_object` revision makes the same polygon (and rays). The saved file holds only
  the result: there is no "image" kind in a saved graph. Rays are saved as `<image id>-ray-n`
  segments; replacing the image with `replace_object` removes them.
- **Vectors.** A segment takes `arrow: "end" | "middle"`, pointing from its start to its end.
  The middle head is centred on the part of the segment that prints, as exam vector diagrams
  print it. An end head needs the end point on the grid; otherwise it is left off and the
  connector warns. Arrowheads scale
  with bold lines and print in the answer colour on hidden answers. Full lines cannot carry one.
- **Centres and mirror lines** use what was already there: a named point prints as a cross, and
  a mirror line is a line, with its equation printed only when the question prints it.

The connector's graph capabilities budget rose from 26,900 to 32,400 bytes for these schemas
(see `services/graph-mcp/catalogue-budget.json`).

## Real-life and travel graphs (Graph tool)

- **Graphs through points.** *Graph through points* adds a `curve` object: 2 to 40 points in
  order, joined by straight pieces (a travel graph, a conversion graph) or, with *Smooth curve*,
  a smooth curve through every point (a velocity–time graph, a printed curve read off a paper,
  a sketch of y = f(x)). It can be dashed, named (C) and hidden as an answer, so "complete the
  travel graph" is a visible curve plus an answer-only curve. Arrow keys move the whole graph.
- **Reading lines.** *Reading lines* adds a `reading` object at a point: dashed legs to the axes
  (to where the axes cross, so a travel graph starting at 13 00 reads to its own axis) with a
  filled head where the value is read. "y value" goes up from the x-axis and across to the
  y-axis; "x value" goes the other way; "Both" drops to each axis with two heads. It has no name.
- **Axis letters.** An axis takes `name`, one letter such as t or v, printed in italic at the
  arrow. Unlike a title, it does not replace the letter; with both, the letter sits at the
  arrow and the title beside the axis, as velocity–time graphs print them.
- **Y title above the axis.** `axes.y.titleAbove: true` (editor: *Title above the axis*, shown
  once the y-axis has a title) prints the title on one line above the axis, starting at the
  left edge of the y numbers, as many Edexcel graphs print it. The graph gains height and loses
  the 2 to 4 cm the title took beside the axis, so a titled graph fits beside a ratio table in a
  third-width worksheet column. It wraps only if wider than the graph. Graphs without it are
  unchanged (16 Nov 2026).
- **Connector.** `{kind: "curve", points, smooth?, strokeStyle?, name?, answerOnly?}`,
  `{kind: "reading", at, read: "x" | "y" | "both", answerOnly?}` and `axes.x.name`. The graph
  capabilities budget rose to 35,400 bytes (measured 33,724).

## Curve working and circles (Graph tool)

For tangents and gradients, area under a graph and circles x² + y² = r², drawn on a graph
through points. Each is added as ordinary saved objects in one undo
step, and the editor ticks "Answer only" by default, so nothing appears on a pupil copy unless
the teacher unticks it.

- **Tangents.** With a graph through points selected, *Working on this graph* takes an x value
  and *Draw tangent* adds a segment touching the graph there, reaching 2 squares each side. The
  gradient comes from the curve itself: the slope of the straight piece (the right-hand piece at
  a corner) or of the smooth curve at x. A tangent is a normal segment, so it takes a gradient
  triangle with values or blank labels.
- **Trapezium strips.** *Draw strips* adds 1 to 10 equal-width trapezia from one x value to
  another, down to the x-axis (where the axes cross), as shaded shapes (the connector names them
  `…-strip-n`). Their top corners sit on the graph, so the strip tops are chords, as pupils draw
  them. A strip whose ends sit either side of the x-axis, or that lies along it, is refused with
  the reason.
- **Circles.** *Add circle* adds a `circle` with a centre and a radius in x units. It is drawn
  true to both scales (an ellipse when the axes use different scales), can be dashed, named and
  hidden as an answer, and moves with the arrow keys. A circle partly off the grid gets a warning.
- **Connector.** `{kind: "circle", centre, radius, strokeStyle?, name?, answerOnly?}` is saved;
  `{kind: "tangent", of, x, run?, gradientTriangle?, answerOnly?}` is resolved into a segment and
  `{kind: "strips", of, from, to, count, shaded?, answerOnly?}` into polygons when the graph is
  created or revised, so saved files only hold ordinary objects. The graph capabilities budget
  rose to 39,000 bytes (measured 37,159).

## Equation curves (Graph tool)

For questions that print or ask for an equation curve: graphical solving, estimating a gradient
or an area, trig graphs and graph transformations. The Graph tool now draws equation curves
exactly, so every Graph tool feature (lines, readings, tangents, strips, names, answer-only
objects, fine grids) works with them. A table of values with its plotted graph stays in
Plotting quadratics.

- **Equation curve.** *Equation curve* adds a `function` object, y = x² to start. Type any
  equation that Plotting quadratics reads (y = 2x² − 3x + 1, y = x³ − 4x, y = 6/x + 1, y = 3 × 2ˣ),
  or a trig graph in degrees (y = sin x, y = 2cos(x + 30) − 1, y = tan 2x). From x and To x
  limit the curve; leave them blank to draw it across the grid. A curve can be dashed, named and
  hidden as an answer. Arrow keys leave it where it is, because its equation fixes its place.
- **Drawing.** The curve is joined cubic Bézier pieces that match its value and gradient at each
  joint (about 160 across the grid). Branches break at asymptotes (x = 0 for k/x, every 180° for
  tan) and where the curve goes far off the grid, so no line joins across an asymptote.
- **Trig graphs** need an x-axis scale such as 30 or 45 units per square (`unitsPerSquare`) and a
  y-axis scale such as 0.5.
- **Working.** Tangents use the curve's exact gradient. Strips use its exact values and are
  refused across an asymptote. Straight lines stay straight-line objects (an equation curve needs
  an x² or x³ term, k/x, a power or a trig function). Graph
  transformations are several curves, for example y = x² and y = (x − 2)², typed expanded as
  y = x² − 4x + 4.
- **Connector.** `{kind: "function", equation: {family: "polynomial", a?, b?, c?, cubic?} |
  {family: "reciprocal", k, c?} | {family: "exponential", coefficient?, base, c?} |
  {family: "trig", fn: "sin" | "cos" | "tan", amplitude?, multiplier?, shift?, c?}, from?, to?,
  strokeStyle?, name?, answerOnly?}`. Omitted terms are 0, and amplitude, multiplier and
  coefficient are 1. `tangent` and `strips` take an equation curve as `of`. The graph
  capabilities budget rose to 43,200 bytes (measured 41,132).

## Distance–time and speed–time mode (7 Dec 2026)

Tim asked for travel graphs to be easier than setting the axes by hand. The Graph tool's
**Distance–time or speed–time** button in the Drawing tools card opens a dialog. It replaced that
card's note (which repeated the hint under the graph), so the settings column still fits 1920 × 1080
and the shared action bar keeps its standard buttons (release checks, 8 Dec). The dialog takes the kind of graph, the time unit (seconds, minutes,
hours or clock times from a start time), the units, and the journey as stages: each stage's time
taken and the distance from the start, or the speed, at its end. **Draw graph** builds the graph
with `buildTravelGraph` (`packages/graph-core/src/travel.ts`):

- Edexcel axes: titles such as "Distance from home (km)", "Speed (m/s)" or "Velocity (m/s)",
  "Time (minutes)" or "Time" for clock times, origin O, a 2 mm grid, and the smallest scale from a
  fixed list of exam scales that fits 16 by 10 squares. A clock axis starts on the half hour at or
  before the start time and numbers every half hour or hour; it stops before midnight.
- One segment per stage, so each stays editable. **Pupils draw** makes the stage answer-only.
  **Speed triangle** (distance–time) adds a gradient triangle with blank sides; **Shade area**
  (speed–time) adds a grey shape under the stage, drawn before the lines.
- Nothing is calculated for pupils. A drawn graph is replaced only after a confirmation, as one
  undo step whenever the graph differs from a new one (axes included). The form is kept on the
  device when changed, read back field by field; it is a starting point, not a live link.
- `/tools/graph?mode=travel` opens the Graph tool with the dialog open, also when the tool is
  already mounted from earlier in the visit. The form is saved only once the teacher changes it. The Diagram builder finds
  the Graph tool for "distance-time", "speed-time", "velocity" and "travel".
- The connector already draws these graphs from `axes`, `grid` and segments (see the graph
  createGuide's travel example); it has no separate journey request.

## Exam diagram options (22 Dec 2026)

For rebuilding Edexcel 1MA1 questions as engine records that draw faithful copies of the
printed diagrams. Every option is an optional saved field; a graph without it prints exactly as
before (the output goldens did not change). The connector takes the same fields in the spec;
`set_grid` takes `originPosition`, `squareMm` (null restores 10) and `halos`, and `set_texts` and
`set_caption` replace the free texts and the caption. The editor does not offer these yet, and its
preview does not draw free text or the caption (saved files load: `isDiagramDocument` accepts them).

- **Axis with no numbers.** `axes.y.numbersHidden: true` prints no numbers on that axis, as a
  histogram with no frequency density scale (Nov 2025 2H Q17). The origin mark still prints.
  `labelEvery` now goes up to 26 (the longest axis).
- **Rich axis titles.** A title may hold up to 3 lines separated by `\n` (`"Frequency\ndensity"`),
  and `*t*` prints t in italic (`"Time (*t* seconds)"`, Nov 2025 2H Q16). `**B**` prints bold.
  Runs print as Unicode mathematical italic and bold letters (`rich-text.ts`), as names already
  do, so every copy shows the same glyphs from the bundled STIX fonts.
- **Name styles.** Any named object takes `nameStyle: "bold" | "italic" | "upright"` (bold shape
  names, Nov 2025 3H Q11). Omitted keeps lines bold, points italic and shapes upright.
- **Free text.** `texts: [{at, text, side?, style?: "italic" | "bold", answerOnly?}]` on the
  graph (not an object, so editor code that walks objects is unaffected): up to 20 one-line texts
  of up to 60 characters, centred on `at` or on a `side` of it, such as a label beside a curve.
  `*x*` and `**B**` runs work inside. Answer-only texts print only on the answers copy, in pink.
- **Caption.** `caption` prints one line (up to 120 characters) centred under the graph, such as
  "Diagram **NOT** accurately drawn"; the artwork gains the height.
- **Origin mark.** `originPosition: "below-left" | "below-right" | "above-left" | "above-right"`
  places the O at that corner of the crossing. Omitted keeps the Edexcel placement. Sketch axes
  (grid `none`) already put the origin anywhere through `negativeSquares` and `positiveSquares`;
  four sketches where y = x runs through O use, for example, 1 negative square on each axis and
  `originPosition: "below-right"` so the line misses the O.
- **Nothing cut off at the edge (fix).** Line labels, free text, a caption, point names and
  coordinates on a chosen side and vector arrowheads that reach past the grid now widen the
  artwork on that side (Nov 2025 1F Q12). Both copies take their size from the whole drawing,
  answers included, so the pupil and answers copies stay the same size. An arrowhead that would
  cross the plot's edge is drawn outside the plot clip; every other head is where it was.
- **Longer labels.** Line labels take up to 60 characters (was 16). A hyphen in a line label
  still prints as a minus sign; use free text for words such as "y-axis".
- **Halos off.** `halos: false` drops the white boxes behind axis numbers and the white outline
  round names, labels and texts, so grid and plotted lines run through them.
- **Square size.** `squareMm` (4 to 20, to 0.1 mm; omitted is 10) prints each grid square at that
  size, such as 8 for exam grids (Nov 2025 2H Q15, mock 7 2F Q13 and Q17). Type, crosses, line
  weights and gaps keep their physical sizes; fine grids divide the square (8 mm with `2mm` gives
  1.6 mm lines); `unitsPerSquare` still counts squares. Print facts report the pitch.
- **Point name and coordinate sides.** A point takes `nameSide` (any label side) for its name and
  `coordinatesSide` to print its coordinates apart from the name (mock 7 1H Q21: name above,
  coordinates below). A chosen side is kept at the grid's edge instead of being pulled back over
  the cross (the misplacement reported for mock 7 2F Q16, where the clamp inside the plot put a
  right-side name on its cross). An explicit `namePosition` is still kept inside the plot.
- **Straight lines as equation curves.** Not possible by design: a `function` needs an x² or x³
  term, k/x, a power or a trig function, and refuses y = mx + c with a message pointing to a
  line. Use `{kind: "line", equation: {kind: "slope", slope, intercept}}`.

The graph capabilities budget rose to 49,500 bytes (measured 47,177).

## Exam diagram options, batch 2 (22 Dec 2026)

Optional saved fields, as above; graphs without them print exactly as before. The connector takes
the same fields; `set_grid` also takes `fineMm` and `gridWeights` (null removes either). The editor
does not offer them yet, and its preview still draws crosses on unmarked points, ignores `fineMm`
and `gridWeights`, and numbers axes automatically (saved files load).

- **Named grid points with no cross.** A point takes `marker: "none"`: its name (and coordinates)
  print, the cross does not (Nov 2017, Jun 2019 3H Q8). Set `namePosition` to the point to centre
  the letter on the grid crossing, or `nameSide` to put it beside.
- **Chosen axis numbers.** An axis takes `numbers: [{at, text?}]` (1 to 30): only these numbers
  print, each at its value, which need not be on a 1 cm line; `text` (up to 12 characters) prints
  in place of the value (Nov 2018 2H Q2). Not with `numbersHidden`; each value must be on the axis
  and appear once. The shared origin mark still replaces a number at the origin. Numbering every
  5th line was already possible: `labelEvery: 5` (Jun 2023 1H Q9).
- **Fine grid pitch.** `fineMm` sets the fine lines' pitch on a `5mm` or `2mm` grid; it must split
  the square into 2 to 10 equal parts. `squareMm: 20, grid: "2mm", fineMm: 2` is 2 mm paper ruled
  in 2 cm squares (Jun 2023 3H Q19). Print facts report both pitches.
- **Grid weights.** `gridWeights: 2` prints a fine grid in two weights, fine lines and heavy square
  lines, without the heavier lines every 2 squares; `gridWeights: 1` prints every line at the 1 cm
  grid's weight, a plain grid of small squares (a 5 mm grid with no bolder 1 cm lines, Jun 2019 3H
  Q8: `grid: "5mm", gridWeights: 1`). Omitted keeps the three Edexcel weights.
- **Sums of curves.** An equation curve takes `{family: "sum", terms: [...]}` with 2 to 4 terms of
  the other families, such as y = x² + 1/x (Jun 2023 3H Q17):
  `{family: "sum", terms: [{family: "polynomial", a: 1}, {family: "reciprocal", k: 1}]}`. A
  polynomial term may be linear inside a sum (y = x + 1/x). Values, gradients and asymptotes add,
  so tangents, strips and readings work on it; it prints as "y = x² + 1/x" in descriptions.
- **Already possible.** Points print italic by default; line names print bold by default and take
  `nameStyle: "italic"` for papers that print them italic (Nov 2017 1H Q7, Q19); line labels take
  `*A*` for italic. Lines run over the axis numbers with `halos: false` (Nov 2019): plotted lines
  are drawn after the numbers, and without the white boxes nothing hides them.
