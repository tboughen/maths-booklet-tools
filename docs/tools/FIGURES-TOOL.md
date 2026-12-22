# Geometry figures

The `figures` diagram family draws general exam-style geometry figures: circles with chords, radii and tangents
(circle theorems), similar and congruent shapes, parallel lines inside shapes, and figures for geometric proof. Added
16 November 2026 as the first of the tools the worked-solution redraws need
(`/mnt/project-files/worked-solutions/tools-needed-for-all-papers.md`: circle theorems 42 question parts, similar
shapes 71).

Code: `packages/figure-core` (schema, constructions, label placement, teacher notes, SVG, examples) and its
`interchange.ts` connector adapter. MCP access is the `figures` kind of the generic tools; figures can be placed in
worksheets and booklets. The website editor is `src/figures/FiguresPage.tsx` at `/tools/figures`, and the connector
returns an editor link to it.

It is one generic family rather than more options on the triangle or angle tools: those draw fixed figures (a
triangle, a set of rays, a polygon), while a bank diagram needs any number of points, lines, circles and marks.

## Document

Everything is built from points. Other objects refer to points by id (lower-case letter then up to 7 letters or
digits). Coordinates are mm with y up, within 150 mm of the origin.

- `points` (1 to 40): `{id, place, name, show, labelAt?}`. `name` is the letter printed beside it (up to 3 characters,
  italic capitals as in the papers); `show` is none, a dot (a circle's centre) or a cross. `labelAt` (optional, added
  22 December 2026) fixes the side the name prints on: a compass side `n`, `ne`, `e`, `se`, `s`, `sw`, `w`, `nw` (`n`
  is up the page) or a number of degrees anticlockwise from the right, as in `on` places (0 to 360). Left out, the
  name goes in the widest gap as before; `auto` is accepted and never saved. Use it where the widest gap is the wrong
  side: an inner shape's vertex names inside that shape (otherwise P prints next to the outer shape's A), or a centre
  O below left of its dot. `place` says where it goes:
  - `free {x, y}`;
  - `on {circle, deg}`: on a circle, deg anticlockwise from the right of its centre;
  - `along {a, b, t}`: on the line through a and b (t = 0 at a, 1 at b; below 0 or above 1 is beyond the ends);
  - `meet {a, b, c, d}`: where line ab meets line cd;
  - `tangent {at, mm}`: mm along the tangent at a point on a circle (positive anticlockwise);
  - `tangents {a, b}`: where the tangents at two points on the same circle meet;
  - `foot {from, a, b}`: the foot of the perpendicular from a point to line ab.
  Points built on others move with them, so a tangent stays a tangent and a point on a chord stays on it. Loops,
  missing points, parallel lines that never meet and tangents at points not on a circle are refused with a message
  naming the point.
- `circles` (up to 4): `{id, centre, r (5 to 90 mm), style}`.
- `segments` (up to 60): `{id, a, b, style, extend [beyond a, beyond b] in mm, ticks 0-3, arrows 0-3, label, side}`.
  Ticks mark equal sides; arrows mark parallel sides and point from a to b. `side` puts the label left or right
  looking from a to b; `auto` puts it outside the shape.
- `angles` (up to 40): `{id, at, from, to, label, mark, shade}`. The angle sweeps anticlockwise from the arm to `from`
  to the arm to `to` (swap them for the other side). `mark` is none, a single, double or triple arc (matching angles in
  similar shapes), or a right-angle square. `shade` greys the sector.
- `fills` (up to 8): grey regions through up to 40 points in order, drawn under every line; `holes` cuts circles out.
- `captions` (up to 8): free text such as "Triangle A", optionally bold.
- `notToScale` ("Diagram NOT accurately drawn", on by default), and the U111 overrides `fontPt` (10 to 14, 11 not saved)
  and `lines` (bold only saved).

## Labels and answers

The label states are the angle and area tools': `value` (given), `symbol` (a letter), `blank` (nothing printed),
`answer-line` and `hidden`. A saved `answer` prints only on the answers copy, in the house answer colour; a `value`
never holds one. Angle labels take a degree sign whether they are numbers or letters (62°, x°), as the papers print
them; side labels print as typed (9 cm). Both copies share one layout sized for the wider text. Nothing is ever
calculated or filled in: the worked versions of the examples copy their answers from the question's mark scheme.

## Drawing (measured against Edexcel papers)

Lines and circles 0.26 mm (0.75 pt), marks 0.2 mm; dashed 1.6/1.1 mm; labels 11 pt STIX Two, point names italic,
"Diagram NOT accurately drawn" 10 pt. Arcs have a 5 mm radius (7 mm under 45°, 9 mm under 25°); a right-angle square
is 2.6 mm. Angle labels sit inside the angle, at the nearest clear spot; side labels sit outside the shape; point
names take the widest gap between the lines meeting at the point, unless `labelAt` chooses the side (the name then
moves at most 20° off that side to clear a line). A label with no clear space is an export issue.

Teacher notes (never printed): a right-angle mark more than 10° from square, and two points with the same name.

## Editing

Click a line, an angle or a point on the preview, or choose it in the Selected object card, which comes first after
the examples. Drag the round handles to move free points, points on circles (they stay on the circle, in 5° steps;
1° with Shift), points on lines and tangent ends; arrow keys move a focused handle. Delete removes the selected object
as one undo step, and also removes everything built on it (the message says how many; Undo restores them). Escape
deselects. A selected point's "Name side" chooses Auto (the widest gap) or one of eight sides. "Add to the figure" adds a line between two points, an angle at a middle point, a circle round a point,
or a new point of any place type. Shading and captions are under their own heading.

Examples (each redrawn from a Question Bank question in the same layout; the question's words stay in the question):
tangent and cyclic quadrilateral, two tangents from a point, angle at the centre, similar right-angled triangles,
parallel lines in a triangle and "which triangles are congruent?".

## Connector

`spec`: `{example?, worked?, points?, circles?, segments?, angles?, fills?, captions?, settings?}`. Labels default
from their text: a digit makes a given value, letters alone a letter, an answer alone a hidden label. Revisions:
`set_point` (`labelAt: "auto"` clears a chosen side; other point edits keep it), `set_circle`, `set_segment`, `set_angle`, `set_fill`, `set_caption`, `remove`, `set_settings`; set
operations merge into an existing object with the same id. Every set operation applies first, in order, then every
`remove`, and the result is checked once, so objects can arrive in any order. `remove` refuses a point or circle that
other objects are built on, naming them (the editor instead removes them too, with a message and Undo).

## Exam diagram features (22 December 2026)

Added so exam records can redraw Edexcel diagrams faithfully. Every field is optional; a figure without them saves
and prints exactly as before (empty lists and default values are never saved). Connector only for now: the editor
keeps these objects and prints them, but has no controls for them yet, and deleting a point in the editor does not
yet remove the dimension lines, arcs, regions or curves built on it (`dependents` lists them).

- Dimension lines, `dimensions` (up to 16): `{id, a, b, label, heads?, offset?, inline?, side?}`. A 0.26 mm line
  with filled 2.5 mm arrowheads (`heads` a, b or both, the default). `offset` (mm, positive to the left looking from
  a to b, up to 60) moves it beside the points, with thin extension lines that leave a 1 mm gap at the figure and run
  1.5 mm past the line. The label goes beside the line, away from the figure (or on `side`); `inline` puts it in a
  gap in the middle of the line. Labels take the five states, so a hidden length prints only on the answers copy.
  Example: `{id:"w", a:"a", b:"b", offset:-8, label:{text:"12 cm"}}`.
- Arrowheads on ordinary lines: a segment's `heads` (a, b or both) puts filled heads on its drawn ends, pointing
  outwards; the line stops inside the head.
- Arcs, `arcs` (up to 12): `{id, centre, from, to, r?, style?, weight?}`, anticlockwise from the direction of
  `from` to the direction of `to`; `r` left out passes through `from`. A semicircle is centre O from B to A.
- Regions, `regions` (up to 8): 25% grey (#bfbfbf), no outline, under every line. `boundary` lists points in order;
  an `{arc: centre, cw?}` step between two points follows the circle round that centre (anticlockwise unless `cw`).
  The circular segment between chord PQ and its arc is `["p", {arc:"o"}, "q"]`; a sector `["o", "a", {arc:"o"}, "b"]`.
  `circle` shades a whole circle instead. An arc step between points at different distances from its centre is
  refused. Hatching is not offered.
- Holes: `holes` (circle ids) on a fill or a region leaves those circles white (even-odd fill): a plate with a hole,
  a ring between two circles.
- Regular polygons: the connector's `regular` spec list and `add_regular` operation
  (`{id (up to 5 characters), centre:{x,y}, sides 3-20, r or side, rotate?, names?, style?}`) add free points
  id1..idN and sides ide1..ideN, so the polygon edits and prints as an ordinary one. Unturned, its bottom side is
  level (corner 1 bottom left, anticlockwise). `regularCorners` in the core gives the corners.
- Curves, `curves` (up to 8): `{id, points, closed?, style?, weight?}`, a smooth curve through the points (the Graph
  tool's Catmull-Rom curve, `smoothCurveSegments` from graph-core).
- Line weight: `weight: "bold"` on a segment, arc or curve draws it 0.52 mm (twice the ordinary line), solid or
  dashed. Dashed and dotted per line were already there (`style`).
- Angles: `radius` (3 to 40 mm) gives a larger arc (shading then reaches the arc); `inside: true` puts the label
  between the vertex and the arc, the nearest clear place to the arc (a teacher note says when it cannot fit, and it
  prints outside as before); `degree: false` prints the label as typed, without the degree sign (x, 2y).
- Tick position: a segment's `tickAt` (0 to 1 along a to b; 0.5 is the middle) moves its equal-side ticks. A tick at a
  point on a side was already there (`show: "tick"`).
- Polygons with many corners: a fill takes up to 80 points (was 12, then 40); a figure takes 80 points and 120 sides,
  and the connector up to 10 regular polygons, so a ring of eight octagons (June 2023 2H Q24) fits.

### Exam features, batch 2 (22 December 2026)

- Ticks on a circle: a point with `show: "tick"` that is on no side but lies on a circle (or an arc) gets its tick
  across the curve, along the radius (November 2017 2H Q3). Before, it printed no tick, with a note.
- Fixed angle label place: an angle's `labelAt: {deg?, mm}` puts the label's middle `mm` from the vertex in direction
  `deg` (anticlockwise from the right); without `deg` it goes on the bisector, so `{mm: 4}` sits the label near the
  vertex. It is kept even when it touches a line, with a teacher note. The connector clears it with `"auto"`.
- Inside labels with no radius: `inside: true` without a `radius` grows the arc (up to 30 mm) until the label fits
  between it and the vertex, and the arc and shading are drawn at that radius. With a `radius`, nothing changes.
- Ticks and arrows on one side: equal-side ticks on a side that also has parallel arrows move back towards a, 1.2 mm
  clear of the arrows (November 2023 2F Q19); before, they printed on top of each other. `tickAt` still places them.

## Not yet supported

Labels on circles and arcs, hatched shading, editor controls for the December 2026 exam features, 3D solids (the
next family), and dragging points placed where lines meet (edit their lines instead).
