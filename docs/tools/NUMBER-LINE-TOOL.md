# Number lines

Open https://mathsdock.co.uk/tools/number-line. The website editor works
independently of the optional MCP service.

Choose Point, Interval or Ray and click ticks. Click a circle to switch between
filled (included) and hollow (excluded). The selected endpoint shows its exact
value and type; rays additionally show direction. Tab focuses without changing
type; Enter/Space toggles it. Drag endpoints to ticks or use arrow keys for step
movement. A drag moves once without changing type. Exact decimals/fractions
remain editable. Enter/blur applies valid input; Escape restores it. Invalid
drafts block conflicting actions and exports, and their settings stay open until
corrected/cancelled. Range shortening never silently deletes finite endpoints.

Join existing points: choose Interval and click the two points (or ticks).
Those clicks join without toggling type; other points and their appearance
remain. In Point mode, empty ticks add points and existing circles toggle type.
Select a connecting line and choose Remove interval to retain both endpoints.
A selected point can also carry a ray to the end of the line ("Ray from this point":
left or right), for two-part sets such as x < −1 or x ≥ 2: at most one ray each way,
from the last point that way (optional `rays` on a points solution; connector
`add_point_ray` / `remove_point_ray`). Removing the ray leaves the file as it was.
Removing a point also removes its attached intervals; the button states this,
and Undo restores everything.

Draw and Scale stay visible. More settings groups Labels, Question and answer,
Print size, Manage drawing and Help in closed subsections. Optional contents,
pupil blanks and hidden answers survive closing/reopening. Examples opens one
past-paper chooser with source/scaffold and worked actions. Only the selected
endpoint, tick or variable shows contextual controls.
Past-paper examples offer source/scaffold and explicit worked choices. Read
questions retain their shown drawing with an unanswered response. Nadia's ray
is intentionally incomplete; its corrected version is a separate action.
Changing presentation/print width does not calculate or fill answers.

Editable envelope: schemaVersion 1, rendererVersion number-line-1, styleProfile
examination-v1, kind number-line, document. Document contains axis, solution,
teaching and widthCm. Numeric mathematical inputs are exact strings. axis has
minimum, maximum, step, labelEvery, variable, variableBelow and numberFormat
(decimal where exact, fraction, or mixed). Mixed numbers typed as
"1 1/2" or "1½" are saved as the improper fraction 3/2; numberFormat mixed prints
them as a whole number beside a stacked fraction. A solution is null, an interval, ray or
discrete points. teaching retains labels, solutionVisible, prompt, answer,
answerVisible and responseLines. Labels use canonical rational-value keys.

Arrow markers (optional `markers`, up to 6) are down arrows for "What number is
the arrow pointing to?" questions. Each has a stable id, an exact value (which may
lie between ticks) and an optional label of up to 8 characters: a letter such as A or
P1, or a number such as 3.47, −2.5 or 12 500 (a typed hyphen prints as a minus sign).
A label near either end moves inwards just enough to stay inside the drawing. Markers cannot share
a line with a solution set, must sit inside the axis and must not crowd each other at
the print width. The marker value is the answer, so it never prints; put it in the
answer text. `axis.minorTicks: true` draws labelled ticks across the axis and the
others short, as on exam scales (for example 0 to 1, step 0.1, label every 10).
Both fields are left out of files that do not use them, so older files are unchanged.
Connector operations: add_marker, set_marker (an empty label removes the letter) and
remove_marker.

Jumps (optional `jumps`, up to 12; 9 Dec 2026, for Entry Level counting on and back) are hops drawn above the
line from one value to another, with an arrowhead and an optional label of up to 8 characters such as +3, −2 or
"3 more". A label's `state` is shown (left out), `answer-line` (an 8 mm dotted line for pupils, the label printed
in red on the answers copy) or `hidden` (nothing for pupils, red on the answers copy). Each jump has a stable id;
from and to differ and sit on the axis; labels must not overlap. Jumps cannot share a line with markers, a
solution set or a second scale. The editor's Jumps panel adds a jump one step on from the last. Connector
operations: add_jump, set_jump (state show removes the state) and remove_jump.

Saved-file recovery protects original corrupt/newer-tab data before a fresh
start. Use Copy to clipboard for an image or Copy for Word for physical-size
HTML. Actual browser downloads provide SVG with embedded portable fonts,
verified 600 ppi PNG and editable JSON. Preview zoom changes the view only.
Print size is independent.

Lines are normal or bold (U111, under Print size): bold multiplies every stroke by 1.5 and is
saved as `lines: "bold"`; normal is never saved. A new number line starts with the house
style's lines. Text stays 11 pt in both house presets. The connector takes `spec.lines` and
`set_print {widthCm?, lines?}`. `widthCm` runs from 4 to 18 cm. A narrow line keeps 11 pt
text; tick, second-scale and arrow labels that would sit closer than 1.3 mm are refused with
an error, so widen the line, label fewer ticks or use a coarser step.

This website release does not deploy or refresh the separate MCP service/client.
Publication uses docs/release/RELEASE-PIPELINE.md and its exact qualified artifact.

## Exam diagram options (22 Dec 2026)

Optional saved fields for rebuilding Edexcel questions; a line without them prints exactly as
before. The connector takes them in the spec and in revisions; the editor does not offer them yet.

- **Shaded bar (gauge).** `shade: {from, to}` draws the line as a closed bar from the first tick to
  the last (as the percentage bar) with the section between the two values shaded 25% grey with no
  outline (Jun 2019 3F Q8). Not with markers, jumps or a solution; with a second scale only of
  style `bar`; not with plain ends. Revise with `set_shade {shade | null}`.
- **× markers.** A marker takes `style: "cross"`: a × on the line at its value with the label just
  above (mock 7 2F Q9, mock 8). Arrows stay the default; `set_marker {id, style: "arrow" | "cross"}`
  switches. Spacing checks are the arrows' checks.
- **Ticks above the line.** `axis.ticksAbove: true` draws ticks upwards from the line (with
  `minorTicks`, long labelled and short unlabelled ticks), so a stacked fraction's numerator never
  meets its tick (Nov 2025 1F Q7). The default tick hangs 2 mm below the line and stops about
  0.1 mm above a stacked numerator: they look touching at print size. That default is unchanged
  here (changing it would move every fraction line); a bar's ticks still hang below the bar.
