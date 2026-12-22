# Constructions, loci and bearings

The `construction` diagram family draws ruler-and-compasses constructions, loci, scale drawings, maps and
bearings at true size, for Hanley unit GM8 "Visualising and constructing" (GM8.01-07 and GM8.10-13). Tim asked for
it on 14 November 2026 ("work on GM8's drawing tools now in parallel"). Plans and elevations (GM8.08-09) are the
separate [elevations family](ELEVATIONS-TOOL.md).

Code: `packages/construction-core` (schema, geometry, explicit construction helpers, layout, SVG, examples) and
`packages/construction-core/src/interchange.ts` (connector adapter). MCP access is the `construction` kind of the
generic connector tools (see [the diagram registry](DIAGRAM-REGISTRY.md)); drawings can be placed in worksheets and
booklets. The website editor is `src/construction/ConstructionPage.tsx` at `/tools/construction`: drag or nudge
points, add lines and marks, add the seven ruler-and-compass constructions (saved as answers by default), shaded
regions, measure on request, and choose the drawing size, grid, border and caption. The connector returns an editor
link to it.

### Editor (campaign, 22 December 2026)

- **Constructions follow their points (GEO-20).** Dragging or nudging a point rebuilds every construction that uses
  it (`movePointWithConstructions` in `packages/construction-core/src/follow.ts`). How a saved group was built is
  inferred by rebuilding it from candidate inputs and comparing the parts (`recipeOf`), so old files need no new
  fields. Roles, label text, marks, dashes and a perpendicular bisector's line length are kept; a default compass
  radius is re-chosen. A move that would make a construction impossible is refused with the reason and the point
  stays where it was. The drag shows the redrawn constructions live; one drop is one undo step, and the status line
  says what was redrawn ("Moved B; perpendicular bisector of AB redrawn. Undo puts it back.").
- **Teacher names, never ids (GEO-24).** Lists and messages name constructions as "Perpendicular bisector of AB",
  "Locus 3 cm from C" or "Bisector of angle PVQ" (`src/construction/constructionNames.ts`); points by their label.
  Teacher notes give the advice without rule codes.
- **Draw from a point (GEO-22).** Double-click empty paper to add a point there. A selected point's box starts with
  its label, then "Draw from P": choose a second point (the nearest by default) and Join, Perpendicular bisector,
  Bearing of Q from P, or a circle round P of a typed radius. These are answers by default (a tick turns that off).
  Exact position and the mark sit under "Position and mark".
- **Bearings reuse the north line (GEO-23).** `addBearing` uses a north line already at the first point instead of
  drawing a second, and adds the line from A to B if it is missing (with the bearing's role). The label starts empty:
  nothing is measured until Measure is pressed. The connector does the same when `northLine` is left out (a bearing
  with no north object at its start still draws its own).
- **Settings column.** Cards: What pupils see, Points, "On the drawing" (lines, marks, constructions and regions in
  the drawing) and a folded "More options" with Lines and marks, Ruler and compass constructions, Shaded regions and
  Drawing. A Start from strip offers the examples.
- **Diagram NOT accurately drawn (GEO-27).** `drawnMismatches` lists shown given "N cm" lengths and "N°" angles that
  disagree with the true-size drawing (hidden labels are never measured). The editor then offers one button to print
  the note; nothing changes until it is pressed.

## Physical size

Coordinates are centimetres, y upwards, origin at the bottom-left of the drawing area (`width` × `height`, 2-26 by
2-30 cm). One document centimetre prints as one centimetre, so pupils can measure and construct on the sheet. The
whole drawing area is always printed, whatever it contains, so there is room to construct; worksheets never shrink
it (a too-wide drawing is an issue that names widthCm). `grid: "cm"` adds centimetre squares; `border` frames the
area; `caption` prints in a box underneath ("Scale: 1 cm represents 4 km."), as on Edexcel papers.

## Document

- `points`: crosses (or dots, or nothing) with italic labels placed automatically away from their lines, or at a
  chosen compass position.
- `notAccurate` prints "Diagram NOT accurately drawn" under the drawing on the right (11 pt, the tool's text size),
  for bearings and angle diagrams that are not to scale. Only `true` is saved.
- `objects`: `segment` (with `extend` beyond each end for lines and rays, dashed, a label such as "7 cm"), `arc`
  (centre, radius, start and sweep in degrees anticlockwise from east; 360 is a circle), `angle` (arc or right-angle
  mark with a label; one arm can be a `north` object at the vertex, for the angle from north in parallel-lines bearings
  questions, GM8.11 and GM8.13; a single-letter label such as x prints in italic), `north` (north line with arrow and N), `bearing` (clockwise arc from north with a label such
  as "070°", optionally with its own north line), `polygon`, `text` and `region`.
- A `region` shades the points meeting every rule: within or beyond a distance of a point,
  segment or polygon (a polygon measures from its whole outline, so "within 2 m of the fence" round a garden is one
  rule); closer to one point (or segment) than another; inside or outside a polygon; or `either` of 2 to 4 of those
  rules ("within 3 km of A or within 2 km of B"). `pattern` is `solid` by default: plain light grey `#bfbfbf`, no
  outline, drawn under the grid, lines, crosses and labels, so it never covers a label. That is how Edexcel 1MA1 papers
  print a shaded region (bank check 10 Dec 2026: 25% black fill with no stroke, under the grid and the cross label, in
  Jun 2025 2F Q23/2H Q4, Nov 2022 2H Q16, Nov 2025 2H Q15); mark schemes accept "any consistent shading" (Mock set 3
  3H Q3). Crosses drop their white edge on a shaded drawing, as on the papers. The fill is one path of thin trapezoids
  built row by row at 1 mm, so it needs no SVG clipping. `hatch` (diagonal lines at 2.5 mm) and `cross` remain for
  drawings that ask for them.
- Every point and object has `role`: `given` prints on both copies; `answer` is a saved answer printed only on the
  answers copy. Labels also have `show`/`hidden`, so a given segment can keep its length as a hidden answer. Blank
  (empty shown label) and hidden stay distinct.

## Exam options (22 December 2026)

All optional; a drawing without them is saved and drawn as before. The map family takes the same fields.

- Segment `arrow`: `start`, `end` or `both` draws filled arrowheads at the drawn ends (after any extension), as for a
  ray or a direction; absent means none. Connector: `arrow` in `add_object` and `set_object` (`none` removes it).
- Polygon `fill: true` shades the shape 25% grey (#bfbfbf) under its outline. Connector: `fill` (false removes it).
- Point `upright: true` prints its label upright (roman), for a word such as "Port" beside italic letters (June 2019
  3H Q22). Connector: `upright` on a point in `add_point` and `set_point`.
- North `letterAt`: `left` or `right` puts the letter N beside the arrow's tip instead of above it (June 2022).
  Connector: `letterAt` (`above` restores the default).
- Lines, arcs and points shown only on the answers copy were already possible: `answer: true` (role `answer`).

## Explicit actions only

Nothing is constructed, measured or shaded implicitly. The helpers add one group each (removable as a group) and
default to `answer`, so the pupil copy shows only the starting lines:

- perpendicular bisector (four compass arcs and the line; the default radius is shortened so the arcs stay in the
  drawing), angle bisector, perpendicular from a point to a line, perpendicular at a point on a line;
- locus a fixed distance from a point (circle) or a segment (parallel lines and semicircles);
- locus a fixed distance from a polygon's outline (`locus-polygon`, outside, inside or both): a line parallel to every
  side, with compass arcs round the convex corners (outside) or the reflex corners (inside), meeting sharply at the
  others. Every piece is checked to be exactly the distance from the outline; a distance too large for a narrow part
  is refused with the side named;
- point by bearing and distance;
- measure a segment (in a scale's units), an angle or a bearing into its label.

A construction that reaches outside the drawing is an export issue naming the group.

## Examples

`perpendicular-bisector`, `angle-bisector`, `perpendicular-from-point`, `perpendicular-at-point`,
`locus-segment`, `loci-pond` (the locus 1.5 m round a rectangular pond and the shaded path, added 28 November 2026),
`bearings-parallel` (north lines at A and B, the 60° bearing and the angle x at B; not to scale), `map-equidistant` (June 2017 2F Q16, `1MA1_JUN_2017_2F_Q16`), `bearings-port` (November 2019 1H
Q8, `1MA1_NOV_2019_1H_Q8`) and `loci-garden`. Each has a pupil copy and a worked copy, frozen in
`src/gates/corpus/2026-11-14/constructions/`.
