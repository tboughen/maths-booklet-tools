# Maps

`/tools/map` draws exam-style maps: coastlines, islands, lakes, rivers, roads, footpaths and buildings, with places,
north lines, bearings, loci and shaded regions, at true size with a scale. Built 9 December 2026 for GM8 (map scales
GM8.05, loci on maps GM8.06-07, bearings GM8.12-13) on Tim's go (9 Dec 2026: "build a new tool in Diagram Tools if one
doesn't already exist"). Geometry strand.

Code: `packages/map-core` (schema, wobble, layout, SVG, examples, connector adapter in `interchange.ts`), `src/map`
(editor). MCP access is the `map` kind of the generic connector tools; worksheets and booklets place it through the
diagram registry.

## How a map is saved

A map holds a whole construction drawing (`document.drawing`, the Constructions schema without its caption and
not-accurate note) plus its own parts:

| Field | Meaning |
| --- | --- |
| `drawing` | Places, north lines, segments, bearings, compass constructions, loci and shaded regions. Every Constructions helper and connector operation works on it unchanged. |
| `features` | Up to 24 coast, island, lake, river, road, main-road (two lines), path (dashed) or building features, each with 2-24 control points in cm (3 for closed outlines), `smooth`, `rough` 0-3, a saved `seed`, a name (upright, show / pupil space / leave out), `labelAt` and `role` (an answer feature prints red on the answers copy only). |
| `scale` | `represents` ("Scale: 1 cm represents 2 km"), `ratio` ("Scale 1:30") or `to` ("1 to 25 000"), optional "Scale" prefix, box, under the map or inside it at (x, y), an optional scale bar. A hidden value leaves an 18 mm dotted gap for pupils. |
| `accuracy` | Nothing, "Diagram accurately drawn" or "Diagram NOT accurately drawn", under the map on the right. |
| `crosses` | Plain (0.5 pt, 2.9 mm) or bold place crosses (1.25 pt, 3.8 mm). |

## Exam parity

Measured from the bank (survey of 66 GM8.04-13 parts, 9 Dec 2026): frame and north lines 0.75 pt, coastline about
0.75 pt, bold crosses 1.25 pt with 3.8 mm arms, plain crosses 0.5 pt with 2.9 mm arms, north lines 20-27 mm (the starting map draws 3 cm north lines, the Exam level minimum for measuring a bearing; 22 Dec 2026). Text is
STIX Two at 11 pt; single letters are italic, place names upright. Only two real coastline maps appear in the 2017-2026
papers (Nov 2017 2F Q9, Mock set 2 3H Q11); lakes, rivers and roads are included for older-style and textbook
questions.

- `accuracyAt: [x, y]` (optional, cm) prints "Diagram accurately drawn" (or NOT) inside the map, left-aligned on its
  baseline there, as November 2017 2F Q9 does; absent keeps it under the map on the right. A note that runs outside
  the map is an export issue. Connector: `accuracyAt` in the spec and `set_map` (null puts it back under the map).
- Fixed 22 December 2026: a cross's thin white edge was drawn over the map's lines, so a road or line meeting a place
  along a cross's arm stopped about 1.5 mm short of it. The edge now goes under the lines and only on a grid (where
  it keeps the cross readable), so lines run into their crosses as on Edexcel maps. Maps without a grid no longer draw
  the edge at all.

## Wobble

Natural features (coast, island, lake, river) are a Catmull-Rom curve through the control points with a deterministic
wobble from the saved seed: the same file always prints the same coastline. Roughness 0 is smooth, 2 is the exam look,
3 very wobbly. Open coastlines fade the wobble over their last 3 mm so they meet the frame cleanly. New wobble in the
editor picks another seed (undoable).

## Answers

Answers copies print, in red #cc0000: answer places, segments, bearings and constructions (as in Constructions),
answer features, hidden feature names and the hidden scale value. Nothing is measured or filled implicitly; Measure
writes a length or bearing only when pressed.

## Editor

Maps share the Constructions editor behaviour from 22 December 2026 (see
[Constructions](CONSTRUCTION-TOOL.md#editor-campaign-22-december-2026)): constructions follow a dragged place, places
are named by label, double-click adds a place, a place's box offers Join, Perpendicular bisector, Bearing (reusing a
north line already at the place, and drawing A to B) and a circle of a typed radius. Cards: Map features, Scale,
"On the map" and a folded "More options" (lines and marks, constructions, regions, drawing).

Map features: add a feature, choose it to show its control points on the map (drag, or arrow keys; Shift for 1 cm),
add or remove a point, name it, move its name, change roughness, mark it as an answer, delete it. Scale: wording,
value, pupil space, prefix, box, position, scale bar. Drawing: size, grid, frame, accuracy note, crosses.
