# Question engine

Plan: [Plan: shadow questions in MathsDock](https://claude.ai/artifact/PtdBASQQ9amGuUFmuVMcp9) (Tim accepted every
recommendation on 8 December 2026). Code: `packages/resource-core/src/engine/`.

Every new-numbers question MathsDock makes should come from one engine: Question Bank shadows, Model board
whiteboards, booklet practice and retrieval, silent starter slots and the "Another one" button. Claude writes a
**question family** once; code makes every question after that.

## Question families

A family is one skill written as a small, tested code file (never text the browser runs from the bank). It holds:

- `levels`: numbered 1, 2, 3 ... easiest first. Each level is a named mix of features that make the maths harder
  (sign, fractions, axis scale, more steps), not just bigger numbers. **Every level stays inside the family's
  objective** (no later objectives): A7.03 is positive gradients only, so no A7.03 level has a negative gradient.
  Claude drafts levels from the scheme objective; Tim agrees them. They are a first guess until pupils' results check them.
- `draw`: values for a level from a seeded random source. Never `Math.random`.
- `problems`: every value rule the values break, in plain words (not neat, out of range, a hidden cue).
- `answer` and `check`: the answer worked out two separate ways. The engine refuses any draw where they disagree.
  Answers are exact (`engine/fraction.ts`): stacked fractions as `{3/4}`, never rounded decimals.
- `key`: what makes two questions the same question.
- `features`: what a set varies and covers.
- `card`: the booklet card for the values. Given a template (for example the booklet's own Q1) it keeps that card's
  layout exactly and only changes values, as Tim's Model board rule needs (7 December 2026). Families that draw
  true-size pictures make their own card; a template can still pick its form (gm8.11's sketch form).
- `version`: goes up whenever a change could alter the question a seed makes.

## Seeds and saved questions

`makeQuestion(family, level, seed)` always makes the same question for the same family version, level and seed.
A saved question keeps its full card, as now, plus its reference (`{ family, version, level, seed }`). Opening a
saved booklet, starter or Model board never makes a question again; editing a family makes a new version and old
questions keep their saved cards (`remakeQuestion` refuses another version). Seed codes (`newSeed`) avoid 0/O and
1/I/L so they can be read off a board.

## Planned sets

`makeSet(family, { levels, seed, avoid, locked })` builds whiteboards, a starter run or a practice stage as a set:

- `levels` is the ramp, one level per question (for example `[1, 1, 2, 2, 2, 3]` for a starter run's core slots);
- no repeats, nothing from `avoid` (the booklet's own questions, the original exam question);
- next-door questions never share an answer and change as few features as they can;
- feature values not used yet are preferred, so the set covers the cases its levels allow;
- `locked` questions (Lock) stay exactly where they are.

Each question in a set records its own seed, so Re-roll and Lock work on one question at a time. A question that
had to avoid another (`makeQuestionAvoiding`) records the seed it moved to, so its ref alone always makes it again.

## Checks every family passes before it goes live

The engine enforces the value rules, the two answers and the set rules. The rest below is each family's own tests:

`sampleFamily` makes samples and reports failures, distinct questions, the most common answer's share (to catch
answers that cluster) and how often each feature value comes up. Each family's tests run, at least:

1. 10,000 samples per level: no failures, the value rules kept, the two answers agree.
2. Hidden cues: the most common answer stays a small share; every feature value appears.
3. Fit: the card renders at printed size, with nothing shrunk, on the longest wording and widest numbers each level
   allows, plus 200 samples (the full 10,000 nightly).
4. The automated sign-off below, recorded in `signoffs.json`. Tim no longer checks sample sheets (12 Dec 2026).

Pull requests run only the tests a change affects, so these run when a family or the engine changes.

## Sign-off (automated, replaces Tim's sample-sheet check)

Tim, 12 Dec 2026: "don't actually think it's sustainable for me to check a sample sheet". A new family, or a family
whose `version` goes up, goes live once its sign-off is recorded. Nobody asks Tim to look at a sheet; only what the
reviewer cannot settle reaches him. Code: `packages/resource-core/src/families/signoff.ts`.

```
node scripts/engine/engine.mjs signoff <family> <dir> --year 9      # 1. free checks + the two sheets (~5 s)
#   then a cheap model answers <dir>/solver/questions.pdf blind      # 2. blind solver
node scripts/engine/engine.mjs signoff-compare <dir>                 #    compares with the hidden key
#   then one reviewer reads report.md + review-sheet.pdf             # 3. review
node scripts/engine/engine.mjs signoff-record <dir>                  #    writes signoffs.json, or says what blocks it
```

`--year` also sets the year group on the covers of both sheets. `--blind-seed <prefix>` gives a later round's blind solver new questions (seeds `<prefix>-<level>-<n>`
instead of `blind-…`), so a solver never meets the questions an earlier round settled.

**Other card forms** (18 Dec 2026). A family may list `forms`: other cards it makes from a template option (GM13's
`size: "compact"`, gm13.02's `help: "frame"`), each with the section columns its cards print in and the levels it
offers. The sign-off checks each form's levels as it does the family's own (seeds `signoff-<form>-N`, findings named
"<form> card: …"), prints a section of each on the review sheet, and adds each form's cards to the blind sheet in
sections of the form's columns (seeds `<prefix>-<form>-<level>-<n>`). A family whose template option changes what fits
reads the template in `draw(random, level, template)` and keeps what it needs in the values.

1. **Free checks** (`signOffChecks`, no model): 3,000 samples a level (no failures, the two answers agree);
   the same seed makes the same card twice; variety (fewer than 20 different questions a level, an answer that
   clusters, a feature value that almost never comes up: flags); every printed string (NaN, undefined, floating-point
   leftovers: failures; 1*x*, 0*x*, powers of 1, minus zero, long decimals: flags); every compass arc and locus at
   least 2.5 cm; the 40-a-level sheet rendered at printed size in both copies with no renderer issue (overflow,
   clipping, shrinking); and the booklet script checks that judge one card (N43 line lengths at `--year`, P9, N47,
   M9; P10 as a flag). Writes `report.md`, `report.json`, `solver/questions.pdf` (5 a level, pupil copy, numbered Q1
   to Qn with no level, seed or answer), `solver-key.json` (kept out of `solver/`) and `review-sheet.pdf` (10 a
   level, answers showing). A failure stops here: fix the family and run it again.
2. **Blind solver**: one Sonnet subagent, given only the `solver/` folder (copy it somewhere on its own) and
   `solver/PROMPT.md`, writes `answers.json`. `signoff-compare` matches it with the engine's answers (spaces, minus
   signs, `{3/4}` against 3/4, units and degree signs forgiven) and adds every mismatch to `report.md`.
3. **One reviewer**: one Opus subagent with `REVIEW-PROMPT.md` reads `report.md` and `review-sheet.pdf` and judges
   correctness, the objective and Edexcel style, the level ramp, the teaching rules and the flags; it settles every
   solver mismatch by seed and writes `review.json` with `pass`, `fix` or `tim`. `fix` means change the family and
   start again. `tim` only for a teaching decision no scheme, exam board or maths can settle: those items go in the
   record's `forTim`, and the thread asks Tim them in one line each. Nothing else is sent to Tim.

`signoff-record` refuses a failed check, a missing solver result or review, a `fix` verdict and any mismatch the
review leaves unsettled. `signoff.test.ts` fails when a family has no record or its record is for an older version,
so a version bump without a new sign-off cannot merge. The 55 families on main on 12 Dec 2026 were recorded with the
free checks only (all passed; `note` says so); each gets the solver and review at its next version.

Cost, measured on `gm8.13-bearing-angles` (3 levels): checks about 5 seconds; solver about 70k subagent tokens
(Sonnet, 15 questions, 15 agreed); reviewer about 95k (Opus, 30 cards). It found six real problems on a family
already live (labels on the north line, a level that never needs subtracting 180, a level name that does not match).
The v2 fix took three solver and reviewer rounds (each round about 170k tokens) before the reviewer passed it. The
solver prompt now gives the number of questions: a first solver read only 10 of 15 pages.
`signoff all <dir> --no-pdf` runs the free checks on every family in about 2 minutes.

## Families so far (pilot, A7)

Code: `packages/resource-core/src/families/` (registry `index.ts`; a family is live once its sign-off is recorded in
`signoffs.json`, below).

| Family | Objective | Levels | Replaces |
| --- | --- | --- | --- |
| `a7.03-gradient-grid` | A7.03 | 1 Whole-number gradients · 2 Points away from O · 3 Fraction gradients · 4 Scaled axes | A7.03 Model board whiteboards (launches.py) |
| `a7.10-section-rate` | A7.10 | 1 Going up · 2 Going down | A7.10 "The rate of a section" whiteboards (make_launches.py) |
| `a7.10-conversion-graph` | A7.10 | 1 Read across · 2 Read back · 3 Beyond the graph · 4 Beyond the graph, the other way | new (A7 real-life graphs, Year 9 Foundation, 15 Dec 2026; graph tool, 2 mm grid, origin O; NOV 2024 3F Q11, NOV 2022 3F Q14, JUN 2024 2F Q16, JUN 2017 2F Q11, NOV 2020 3F Q18): the exam's rounded rates (5 miles = 8 km, 1 oz = 28 g, £5 = 6 euros, £4 = $5, 5 kg = 11 lb, 2 gallons = 9 litres, 2 in = 5 cm) so every value given or read is a grid crossing on the line; euros in words in the question (the worksheet font has no €), "euros (€)" on the graph axis (its serif font has €); lines run to near the top-right corner (leave at least 85% of the way along the top or up the side); each context and value as likely as any other; reading lines on the answers copy only; `help` full (small-square value; past the graph a ratio table with only the value the question states, the point read and the multiplier blank) / frame (table headings only) / none (blank paper of the table's size); no starter form (graphs do not fit even a tall double); 16 Dec sign-off fixes, still v1 (never live) |
| `a7.11-travel-graph` | A7.11 | 1 Read the stop · 2 Read a point · 3 Speed, whole hours · 4 Speed, minutes | new (15 Dec 2026; the graph tool's travel-mode titles and clock axes, every journey one `travelGraphProblems` accepts, 4 to 6 squares across to fit a column; NOV 2022 3F Q19, JUN 2023 3F Q13, NOV 2019 1F Q16, NOV 2024 2F Q14, NOV 2025 3F Q10, JUN 2025 2F Q16): stop length, distance to the place, arrival time, first stage; distance at a 1 cm-line time or the time at a distance on one leg; speeds in km/h or miles per hour through 60 minutes (full help: a ratio table with the headings and the 60-minute row, the minutes and distance read from the graph and the multipliers blank; frame headings only; none blank paper; no table for a one-hour stage); clock axes numbered every 2 cm (20 or 30 minutes, 1 or 2 hours: clock times on 1 cm lines touch); places matched to distance (shops, park, library up to 6 km; beach, castle, coast, lake from 8 km) and driving at 40 to 100 km/h or 30 to 70 mph; "Write down the distance from … to …"; 16 Dec sign-off fixes, still v1; no starter form |
| `a7.10-real-life-gradient` | A7.10 | 1 Where it starts · 2 The rate · 3 Beyond the graph · 4 Beyond the graph, backwards | new (15 Dec 2026; NOV 2018 1F Q12, JUN 2018 3H Q12, JUN 2022 3H Q8, JUN 2023 2F Q10, MOCK SET 04 1H Q3): taxi, delivery, plumber, car hire, spring, tank filling, tank emptying, candle; the intercept and gradient asked as numbers with units (never "explain what it represents"); level 2 includes the difference for k more units; level 4 for a tank or candle is when it runs out; full help draws a gradient triangle with blank legs; questions wrap on their own (only a number keeps its unit); 16 Dec sign-off fixes, still v1; no starter form |
| `gm8.01-perpendicular-bisector` | GM8.01 | 1 Level line · 2 Slanted line | new (engine-first GM8, 9 Dec); v2 10 Dec: lengths in 2 mm steps; 13 Dec: template `help: "aided"` (arcs from A drawn, radius named), no version change |
| `gm8.02-angle-bisector` | GM8.02 | 1 One arm level · 2 Both arms slant · 3 In a triangle | new; v3 10 Dec: even angles; v4 13 Dec (GM8 audit): level 3 bisect angle ABC of a triangle, measure AD; `help: "aided"` (first arc with X, Y drawn; the arc stops at the arms) |
| `gm8.05-map-scale` | GM8.05 | 1 1 cm represents … · 2 Measure the map · 3 Ratio scales · 4 Real to map · 5 Draw to scale · 6 Mark a point | new; v3 12 Dec: level 2 draws on the Map tool (island, bold place crosses, scale and accuracy note under the map); v4 13 Dec: level 5 draw a rectangle to scale on a cm grid, level 6 mark a place on a road at a real distance (1 to 5 km a cm or ratios); sample sheets of 6-level families use 16-card sections; template option `map: "short"` (level 2, no new version): a flatter island at most 3 cm tall, for booklets with several maps |
| `gm8.10-measure-bearing` | GM8.10 | 1 Under 180° · 2 Over 180° · 3 From the other end | new |
| `gm8.11-back-bearing` | GM8.11 | 1 Under 180° · 2 Over 180° | new; 10 Dec: a template with a sketch gets Q1's sketch form (angle *x*, reason, bearing back) |
| `gm8.12-bearing-drawing` | GM8.12 | 1 1 cm to 1 km · 2 Other scales | new; see also `gm8.10-draw-bearing` (13 Dec): draw a line on a bearing, 1 Under 180° · 2 Over 180°, no scale |
| `gm8.03-perpendicular` | GM8.03 | 1 From a point, level line · 2 At a point on a line · 3 From a point, slanted line | new (GM8 gaps, 10 Dec); v2 12 Dec: fits a booklet column (6 to 7.5 cm lines), P above or below, template `help: "aided"` prints the first arc and X, Y (construction tool `firstStep`) |
| `gm8.04-locus-distance` | GM8.04, GM8.06 | 1 Exactly, from a point · 2 Less or more, from a point · 3 Exactly, from a line · 4 Less or more, from a line · 5 With a scale · 6 Inside a rectangle | new; v2 10 Dec: radii 2.5 cm or more; v3 12 Dec: "more than" leaves a 6 mm band (not 1.5 cm), level 4 makes level segments too (`where tilt`), feature `fit` = column or wide; v4 13 Dec: level 6 a segment inside a rectangle, shade less/more than, "Is N in the region?" |
| `gm8.07-loci-regions` | GM8.07 | 1 Two conditions · 2 Three conditions · 3 Other scales · 4 Two points | new; v2 12 Dec: triangles too (`where shape`), closer to one side (wall, hedge, fence) than another, 1 cm to 2, 4, 5 or 10 m at level 3, answers copy draws every locus with its construction arcs; v3 13 Dec: level 4 two points and no shape; `help: "loci drawn"` prints every locus on both copies |
| `gm8.08-plans-elevations` | GM8.08 | 1 Front elevation · 2 Side elevation · 3 Plan · 4 Prism · 5 Prism to a scale | new (elevations tool); v2 12 Dec: cubes joined face to face, front/side arrows on plans, grids one square taller than the solid; v3 13 Dec: prism views (L-shape, trapezium, right triangle) on a cm grid, level 5 at 2 cm to 1 m, 1 cm to 2 m or 5 m |
| `gm8.09-sketch-from-views` | GM8.09 | 1 Plan and both elevations · 2 Front and side only · 3 With a scale | new 13 Dec (elevations tool): cuboid, cylinder or prism from its views on exam grids (a square all round), sketch space beside the elevations when width + length ≤ 5 (feature `fit` row, else below); answer sketch labels outline edges, writes "height ..." on triangle and house faces (no Pythagoras), cylinders d = / h =; template `help: "aided"` adds a help line, `name: true` a "Name of the solid" answer line |
| `gm8.09-cubes-from-views` | GM8.09 (stage 1) | 1 Two rows, low · 2 Two rows, taller · 3 Bigger solid | new 13 Dec (elevations tool): plan, front and side elevations of a cube solid that only one solid fits (no closed-in empty plan square); pupils draw it on isometric dot paper and count the cubes; card says the plan's bottom is the front and the side is from the left; full width; template `help: "heights"` (front row heights) or `"table"`. No Edexcel isometric question: scheme stage before gm8.09-sketch-from-views |
| `gm8.06-map-constructions` | GM8.06 (stage 2) | 1 Equidistant from two points · 2 Equidistant from two sides · 3 Ratio scale | new 13 Dec: perpendicular or angle bisector on an accurate scale map, mark where it meets a fence/road/railway, then the real distance; `help: "aided"` |
| `gm8.12-two-leg-route` | GM8.12 | 1 1 cm to 1 km · 2 Other scales | new; v2 12 Dec: some ask the way back (bearing of A from C, `where back: toA`), answers copy draws the north lines at B (and C) |
| `gm8.13-bearing-angles` | GM8.13 (GM8.11) | 1 Angle anticlockwise from north · 2 Bearing back · 3 Angle at B · 4 Angle between two bearings · 5 Bearing from an angle · 6 Triangle from two bearings | new; v2 12 Dec (first full automated sign-off): level 1 bearings over 180° too, labels clear of lines and arcs, plain angle labels; v3 12 Dec: compact sketch that fits a column, two GM8.11 levels; **v2 level 1 is now 2, levels 2 and 3 are now 4 and 5**; v4 13 Dec: level 6 bearings of B and C from A with AB = AC or angle ACB; find the bearing of C from B |
| `gm8.13-locate-by-bearings` | GM8.13 | 1 North of AB · 2 South of AB · 3 Bearing and distance | new; v2 13 Dec: level 3 C a distance from A (arc) and on a bearing from B, with a scale |
| `elc1.read-number` | ELC1.01 | 1 To 5 · 2 To 10 · 3 To 20 | new (ELC1 engine-first, pictures from the early number tool) |
| `elc1.write-number` | ELC1.01 | 1 To 5 · 2 To 10 · 3 To 20 | new |
| `elc1.count` | ELC1.03 | 1 To 5, in a row · 2 To 10, in a row · 3 To 20, scattered | new |
| `elc1.order` | ELC1.04 | 1 To 10 · 2 To 20 | new |
| `elc1.one-more-less` | ELC1.05 | 1 To 10 · 2 To 20 | new |
| `elc1.compare-rows` | ELC1.05 | 1 To 10 · 2 How many more | new |
| `elc2.add` | ELC2.01 | 1 Count them all · 2 Count on, bigger first · 3 Count on, smaller first · 4 Stories | new (ELC2 engine-first, 19 Dec 2026, replaces the ELC2.01 hand Your turns and boards: pictures `pic_card`, number lines `line_card`, the cars story); every number 0 to 10, the total drawn evenly; pictures from the early number tool in colour, a blank 0 to 10 number line (8.5 cm) pupils draw jumps on; starter form (number line levels): a 6.2 cm line and the sum on the answer line |
| `elc2.bonds-to-10` | ELC2.02 | 1 Ten frame · 2 Part-whole model · 3 Missing number | new (replaces ELC2.02 `fill_card`, the part-whole cards and `missing`); 11 bonds, so few questions a level by design |
| `elc2.take-away` | ELC2.03 | 1 Ring and count · 2 Count back · 3 Stories | new (replaces ELC2.03 `take_card`, `line_card` and the birds story); what is left drawn evenly, all of them go about 1 in 12 (6 − 6 = 0); starter form as `elc2.add` |
| `elc2.fact-family` | ELC2.04 | 1 Four facts · 2 Use the add fact · 3 Missing part | new (replaces ELC2.04 `fam_card` and `link_card`); level 1 a part-whole model and four answer frames (two different parts) |
| `elc2.how-many-more` | ELC2.05 | 1 Match the rows: more · 2 Match the rows: fewer · 3 Count on along a line · 4 Stories | new (replaces ELC2.05 `more_card` and `gap_card`); named rows lined up from the left, the gap drawn evenly from 1 to 7; starter form on levels 3 and 4 |
| `elc2.add-or-take` | ELC2.06 | 1 Picture stories · 2 Word stories · 3 Add, take away or compare | new (replaces ELC2.06 `story_card` and `words_card`); the answer is the number sentence (compare written bigger − smaller); names, never pronouns; picture take-away rows hold at most 9 (a ringed 10 is wider than a column); starter form on levels 2 and 3 |
| `elc3.shade-half` | ELC3.01 | 1 Two or four parts · 2 Six, eight or ten parts · 3 Is half shaded? | new (ELC3 Halves and patterns, spec 3.1, 19 Dec 2026; fraction shapes tool: circles, squares and hexagons 45 mm, rectangles of 14 mm squares; the answers copy shades one half); small by design (7 and 10 shapes); sign-off round 1 (19 Dec, still v1, never live): a 2 by 2 grid of squares is called "the square", not "the rectangle" |
| `elc3.half-of-set` | ELC3.02 | 1 In two rows · 2 Not in two rows · 3 Sharing stories | new (spec 3.1, 7.1; fraction shapes tool's objects, "Half of 8 is ...."); level 2 lays 4 to 6 out in a row or 4 to 10 in rows of 3, 4 or 5 that never show the half |
| `elc3.pattern-next` | ELC3.03 | 1 What comes next? · 2 The next two · 3 Fill the gaps | new (spec 13.2; patterns tool, repeating mode, 14 mm shapes, 12 mm when a row has 10 places; full width); pieces differ by shape, shade or both; answers name each hidden piece ("grey star"); no starter form (a row is wider than any slot); sign-off round 1 (19 Dec, still v1): the answers copy draws each answer shape in its own shade with a red outline (the patterns tool), so shade-only patterns are clear |
| `sp3.03-list-outcomes` | SP3.03 | 1 Cards and dice faces · 2 Spinners and bags · 3 Outcomes for an event | new (engine-first SP3, 10 Dec; pictures from the probability-objects tool) |
| `sp3.03-outcome-table` | SP3.03 | 1 Outcomes given · 2 Make the whole table · 3 Missing count | new |
| `sp3.03-systematic-list` | SP3.03 | 1 Two choices · 2 Orders and numbers | new |
| `sp3.06-not-event` | SP3.06 | 1 Decimals · 2 Fractions · 3 Backwards | new (never simplified, N15) |
| `sp3.06-sum-to-one` | SP3.06 | 1 One missing, decimals · 2 One missing, fractions · 3 Equal missing, decimals · 4 Equal missing, fractions | new |
| `sp3.07-frequency-tree` | SP3.07 | 1 Fill the gaps · 2 From the words · 3 From a part total | new (frequency-tree tool, one column) |
| `sp3.07-tree-probability` | SP3.07 | 1 One end · 2 One first group · 3 Two ends added | new |
| `np17.14-pressure` | NP17.14 | 1 Under the legs · 2 A face of a cuboid · 3 Weight from pressure · 4 Areas in cm² | new (engine-first NP17, unit-headed ratio tables) |
| `np17.15-speed` | NP17.15 | 1 Two parts, two speeds · 2 Times in minutes · 3 A part from the average | new |
| `np17.01-convert-units` | NP17.01 | 1 m/s to m/min · 2 m/s to km/h · 3 km/h to m/s · 4 km/h to m/min | new (NP17.01 to .06 engine-first, Year 10 review of NP12 and NP15, 10 Dec; unit-headed ratio tables) |
| `np17.02-speed` | NP17.02 | 1 Find the speed · 2 Find the distance · 3 Find the time | new; speeds and times believable for each mover |
| `np17.02-density` | NP17.02 | 1 Find the density · 2 Find the mass · 3 Find the volume | new; real materials' densities, pieces up to 6 kg |
| `np17.02-pressure` | NP17.02 | 1 Find the pressure · 2 Find the force · 3 Find the area | new; weights and base areas believable for each object |
| `np17.03-journey-time` | NP17.03 | 1 Arrival time · 2 Decimal hours · 3 Latest set-off time | new |
| `np17.03-shape-measures` | NP17.03 | 1 Density of a cuboid · 2 Mass of a cuboid · 3 Pressure on a rectangle · 4 A missing length | new |
| `np17.04-direct-graph` | NP17.04 | 1 Beyond the graph · 2 Work backwards | new (graph tool: a line through O and a grid crossing) |
| `np17.04-inverse-graph` | NP17.04 | 1 Between the grid lines · 2 Work backwards | new (graph tool's reciprocal curve; x × y the same, never k) |
| `np17.04-proportion-table` | NP17.04 | 1 Direct: find y · 2 Direct: find x · 3 Inverse: find y · 4 Inverse: find x | new |
| `np17.05-scale-rate` | NP17.05 | 1 Rates of pay · 2 Costs of items · 3 Recipes · 4 Work backwards | new; pence headings when the pounds are not whole |
| `np17.05-best-buy` | NP17.05 | 1 Packs of items · 2 Masses and volumes · 3 Different units | new; the smaller pack wins about half the time |
| `np17.06-ratio-total` | NP17.06 | 1 Angles in a triangle · 2 Angles in a quadrilateral · 3 Rectangle perimeter · 4 Rectangle area | new |
| `np17.06-similar-sides` | NP17.06 | 1 From a ratio · 2 Work backwards · 3 From matching sides | new (no picture: the similar-shape sketch stays in hand-written cards) |
| `np17.07-direct-formula` | NP17.07 | 1 Find the formula · 2 Find y · 3 Find x | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `np17.07-direct-context` | NP17.07 | 1 The question’s letters · 2 Work backwards | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `np17.08-power-formula` | NP17.08 | 1 Squares: find y · 2 Squares: find x · 3 Cubes: find y · 4 Cubes: find x · 5 Square roots | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none); square roots print “Square root first: √x =” and no ratio table (the ratio table tool takes no √ heading) |
| `np17.08-power-context` | NP17.08 | 1 Squares and cubes: a value · 2 Squares and cubes: work backwards · 3 Square roots | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `np17.09-inverse-formula` | NP17.09 | 1 Find the formula · 2 Find y · 3 Find x | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `np17.09-inverse-context` | NP17.09 | 1 The question’s letters · 2 Work backwards | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `np17.10-inverse-power-formula` | NP17.10 | 1 Squares: find y · 2 Squares: find x · 3 Cubes: find y · 4 Cubes: find x · 5 Square roots | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `np17.10-inverse-power-context` | NP17.10 | 1 Squares: a value · 2 Squares: work backwards · 3 Cubes and square roots | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `np17.11-choose-model` | NP17.11 | 1 Direct or inverse · 2 Squares and cubes · 3 Work backwards | new (NP17.07 to NP17.13 engine-first, 14 Dec 2026); the cross is empty (headings hidden): pupils choose the model from the words; no help option |
| `np17.11-change-effect` | NP17.11 | 1 Direct or inverse · 2 Squares and cubes · 3 Work out the new value | new (NP17.07 to NP17.13 engine-first, 14 Dec 2026; no table, no help); levels 1 and 2 are small (14 and 24 questions) |
| `np17.11-which-model` | NP17.11 | 1 Direct or inverse · 2 Squares and cubes | new (NP17.07 to NP17.13 engine-first, 14 Dec 2026; a table of values, every model tried on every pair; no help) |
| `np17.12-rest-in-ratio` | NP17.12 | 1 A percentage, then a ratio · 2 A fraction, then a ratio · 3 The whole from a part · 4 A percentage: the whole from a part | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `np17.12-share-spend` | NP17.12 | 1 Share, then spend · 2 How much more is left · 3 Work backwards | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `np17.13-mixture-density` | NP17.13 | 1 Two volumes · 2 Volumes in a ratio · 3 Two masses · 4 Work backwards | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `np17.13-mixture-mass` | NP17.13 | 1 Mass from two volumes · 2 A volume ratio · 3 Volume from two masses · 4 A mass ratio | new (NP17.07 to NP17.13 engine-first, Year 10 Higher, 14 Dec 2026; ratio tables x \| y, x² \| y, 1/x \| y scaled to 1, help full/headings/none) |
| `a2.01-expand-integer` | A2.01 | 1 Tiles · 2 A letter and a number · 3 A number in front of the letter · 4 Subtraction in the bracket · 5 Two letters · 6 A negative number outside | new (engine-first A2, Year 7, 14 Dec 2026): level 1 one row of Algebra tiles (tiles tool) for each lot, then the grid; `help` full (grid edges printed, products hidden) / frame (empty grid) / none, `form` card/part |
| `a2.01-expand-simplify` | A2.01 | 1 Add two brackets · 2 A bracket and a term · 3 Subtraction in the brackets · 4 Take away a bracket | new; one grid a bracket, then collect like terms (A1.08) |
| `a2.04-expand-term` | A2.04 | 1 A letter outside · 2 A different letter inside · 3 A number and a letter outside · 4 Subtraction in the bracket · 5 Expand and simplify | new; x × x = x² only (no later index laws), letters in a term alphabetical (b(a + 2) = ab + 2b) |
| `a4.00-negatives-powers` | A4.00 | 1 Powers with and without brackets · 2 Powers in the order of operations · 3 Add and subtract negatives · 4 Multiply with negatives · 5 Square a negative number | new (engine-first A4, 11 Dec 2026; A4 cards take `help` full/frame/none and `form` card/part, see `a4-helpers.ts`) |
| `a4.01-index-form` | A4.01 | 1 One letter repeated · 2 Two letters · 3 Multiply the numbers · 4 Three letters | new |
| `a4.01-squared-not-doubled` | A4.01 | 1 Squared or doubled · 2 A number in front | new |
| `a4.01-division-fraction` | A4.01 | 1 Divide a letter · 2 Divide a bracket · 3 Decimal coefficients | new |
| `a4.02-collect-terms` | A4.02 (A4.00) | 1 One letter · 2 Two letters and numbers · 3 ab and ba · 4 Squared terms · 5 a²b and ab² | new |
| `a4.03-factorise` | A4.03 | 1 Take out a common factor · 2 Factorise fully · 3 Three terms | new (number HCF only, school ruling) |
| `a4.04-multiply-powers` | A4.04 | 1 Powers of a number · 2 Powers of a letter · 3 Coefficients | new |
| `a4.05-divide-powers` | A4.05 | 1 Powers of a number · 2 Powers of a letter · 3 Coefficients · 4 Every letter cancels | new (a⁰ = 1) |
| `a4.06-power-of-power` | A4.06 | 1 A power of a power · 2 A number in the bracket · 3 Then multiply or divide | new |
| `a4.07-substitute` | A4.07 | 1 Positive numbers · 2 Negative numbers · 3 Negative numbers squared | new |
| `a4.08-change-subject` | A4.08 | 1 Add or subtract · 2 Multiply · 3 Divide | new (bubble method, house bubbles) |
| `a4.09-change-subject-two-step` | A4.09 | 1 Multiply, then add · 2 Add, then divide · 3 Letters as well as numbers | new |
| `a13.04-expand-dots` | A13.04 | 1 (x + a)(x − a) · 2 A number in front of x · 3 The number first · 4 Two letters | new (engine-first A13.04, Year 10, 14 Dec 2026; the grid method, `help` full/frame/none and `form` card/part as A4) |
| `a13.04-factorise-dots` | A13.04 | 1 x² − a² · 2 A number in front of x² · 3 The number first · 4 Two letters · 5 Common factor first | new (14 Dec 2026; factorising grid with the corners filled at `help: "full"`; answers (F + S)(F − S); level 5 "Factorise fully", common factor 2, 3, 5, 6, 7 or 10, never square) |
| `gm2.01-name-triangle` | GM2.01 | 1 Equal-side marks · 2 Side lengths · 3 Right angles | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.01-mark-triangle` | GM2.01 | 1 One fact · 2 Two facts or three equal sides | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.01-triangle-notation` | GM2.01 | 1 Equal sides · 2 The right angle · 3 The angle at a vertex | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.01-measure-triangle` | GM2.01 | 1 Whole centimetres · 2 Half centimetres | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.02-name-quadrilateral` | GM2.02 | 1 Right angles · 2 Parallel sides · 3 Equal sides · 4 Any of the six, turned | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.02-mark-quadrilateral` | GM2.02 | 1 Square and rectangle · 2 Kite and trapezium · 3 Rhombus and parallelogram | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.02-quadrilateral-notation` | GM2.02 | 1 Parallel sides · 2 Equal sides · 3 Both | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.02-quadrilateral-words` | GM2.02 | 1 In words · 2 In notation | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.02-measure-kite` | GM2.02 | 1 Whole centimetres · 2 Half centimetres | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.03-parallel-perpendicular-lines` | GM2.03 | 1 Straight across and up · 2 Slanting lines · 3 Near misses and doubles | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.03-parallel-perpendicular-sides` | GM2.03 | 1 Four sides, square on · 2 Five sides, square on · 3 Tilted shapes | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.03-draw-parallel` | GM2.03 | 1 Straight across or up · 2 Slanting up · 3 Slanting down | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.04-name-solid` | GM2.04 | 1 Standing as usual · 2 Lying down or tall | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.04-name-prism-pyramid` | GM2.04 | 1 Prisms · 2 Pyramids · 3 Prism or pyramid | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.04-name-from-words` | GM2.04 | 1 What am I? · 2 End or base named · 3 Sides counted | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.05-vertex-edge-face` | GM2.05 | 1 Cubes and cuboids · 2 Prisms and pyramids | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.05-count-faces-edges-vertices` | GM2.05 | 1 Cuboids and triangular prisms · 2 Other prisms · 3 Pyramids | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.06-check-euler` | GM2.06 | 1 Prisms · 2 Pyramids · 3 Prisms with new ends | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.06-euler-missing` | GM2.06 | 1 Find E · 2 Find V · 3 Find F | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.06-prism-pyramid-counts` | GM2.06 | 1 Prism from its end · 2 Pyramid from its base · 3 Work backwards from the edges | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.07-name-net` | GM2.07 | 1 Boxes and prisms · 2 Pyramids and cylinders | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.07-cube-net` | GM2.07 | 1 Which is a net · 2 Which is not a net | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.07-opposite-face` | GM2.07 | 1 A long row · 2 Other nets · 3 No straight line · 4 Opposite pairs | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.08-triangle-lengths` | GM2.08 | 1 Missing side · 2 Perimeter · 3 Side from the perimeter · 4 Two possible perimeters | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.08-name-triangle` | GM2.08 | 1 Three lengths · 2 Mixed units · 3 From notation · 4 From a quadrilateral | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.09-polygon-name` | GM2.09 | 1 Five, six or eight sides · 2 Seven, nine or ten sides · 3 Concave polygons | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.09-regular-perimeter` | GM2.09 | 1 Perimeter · 2 Side from the perimeter · 3 Name from the perimeter | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.10-quadrilateral-from-facts` | GM2.10 | 1 Sides and angles · 2 Diagonals · 3 Sides and diagonals · 4 Two possible shapes | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.10-true-false` | GM2.10 | 1 Sides and angles · 2 Diagonals | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `gm2.10-quadrilateral-lengths` | GM2.10 | 1 Perimeter from the name · 2 Diagonals · 3 Side from the perimeter | new (engine-first GM2, Year 7, 12 Dec 2026; pictures by the construction, solids and nets tools; automated sign-off) |
| `np3.01-digit-value` | NP3.01 | 1 Integers to a million · 2 Integers to ten million · 3 Decimals · 4 Name the place | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.01-partition` | NP3.01 | 1 Parts of an integer · 2 Place-value words · 3 Parts of a decimal · 4 The missing part | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.01-wrong-step` | NP3.01 | 1 Integers · 2 Decimals · 3 Missing zeros | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.02-number-line` | NP3.02 | 1 Read the arrows · 2 Mark the numbers · 3 Use symmetry about 0 | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.02-order-integers` | NP3.02 | 1 Positive numbers · 2 Mixed signs · 3 All negative · 4 Find the mistake | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.02-symmetry` | NP3.02 | 1 The number opposite · 2 Further from 0 · 3 Work backwards | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.03-number-line` | NP3.03 | 1 Read tenths · 2 Read hundredths · 3 Mark the numbers · 4 Other intervals | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.03-order-decimals` | NP3.03 | 1 One decimal place · 2 Two decimal places · 3 The same digits | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.04-compare` | NP3.04 | 1 Whole numbers · 2 Negative numbers · 3 Decimals · 4 Fractions (extension) | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.04-correct-sign` | NP3.04 | 1 Negative numbers · 2 Decimals | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.04-signs` | NP3.04 | 1 Not equal to · 2 Or equal to · 3 At least, at most | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.05-chain` | NP3.05 | 1 Three whole numbers · 2 With negatives · 3 With decimals · 4 Four numbers | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.05-missing` | NP3.05 | 1 The integer in the gap · 2 The decimal in the gap · 3 Every integer in the gap · 4 Find the mistake | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.06-correct-order` | NP3.06 | 1 Same whole number · 2 Up to 3 dp · 3 Different whole numbers | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.06-largest-smallest` | NP3.06 | 1 Tenths and hundredths · 2 Up to 3 dp · 3 Zeros as place holders | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.06-order-decimals` | NP3.06 | 1 Same whole number · 2 Different whole numbers · 3 Zeros in the number · 4 3 dp against 1 dp | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.07-largest-smallest` | NP3.07 | 1 Positive integers and decimals · 2 Negative decimals · 3 Both signs | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.07-missing-number` | NP3.07 | 1 Integer missing, positive · 2 Integer missing, negative · 3 One decimal place missing | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.07-order-mixed` | NP3.07 | 1 Positive integers and decimals · 2 Negative decimals · 3 Both signs | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.08-round` | NP3.08 | 1 Nearest 10 · 2 Nearest 100 · 3 Nearest 1000 · 4 Halfway and across a boundary · 5 Decimals to the nearest 10 or 100 | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.08-rounds-to` | NP3.08 | 1 Nearest 10 · 2 Nearest 100 · 3 Nearest 1000 · 4 Halfway numbers | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.08-wrong-step` | NP3.08 | 1 Lost zeros or the wrong place · 2 The wrong way or rounded twice · 3 Halfway and across a boundary | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.09-round` | NP3.09 | 1 One decimal place · 2 Two decimal places · 3 Halfway and up to the next ten | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.09-rounds-to` | NP3.09 | 1 Which numbers round to it · 2 Two decimal places and halfway · 3 The missing digit | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.10-midpoint` | NP3.10 | 1 Even gap · 2 Odd gap · 3 Decimals | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.10-midpoint-line` | NP3.10 | 1 Ones · 2 Steps of 2, 5 or 10 · 3 Tenths | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.10-other-end` | NP3.10 | 1 Other number larger · 2 Other number smaller · 3 Decimals | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.11-round` | NP3.11 | 1 One decimal place · 2 Two decimal places · 3 Keep the zero · 4 Three decimal places | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.11-rounds-to` | NP3.11 | 1 One decimal place · 2 Two decimal places · 3 The missing digit | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.11-wrong-step` | NP3.11 | 1 The wrong way or the wrong place · 2 Rounded twice · 3 Keep the zero | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.12-round` | NP3.12 | 1 Whole numbers · 2 Decimals over 1 · 3 Decimals under 1 · 4 Up to the next power of ten | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.12-rounds-to` | NP3.12 | 1 Whole numbers · 2 Decimals | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.12-wrong-step` | NP3.12 | 1 Whole numbers · 2 Rounded twice · 3 Decimals under 1 | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.13-check-answer` | NP3.13 | 1 Products · 2 Dividing by a whole number · 3 Two steps | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.13-estimate` | NP3.13 | 1 Products · 2 Dividing by a whole number · 3 Two steps · 4 A number under 1 | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `np3.13-wrong-step` | NP3.13 | 1 Products · 2 Dividing by a whole number · 3 Two steps | new (engine-first NP3, Year 7, 12 Dec 2026; number lines by the number line tool; automated sign-off) |
| `sp1.03-range` | SP1.03 | 1 Whole numbers · 2 Longer lists · 3 Negative numbers · 4 Decimals · 5 Find a missing value | new (engine-first SP1, Year 7, 13 Dec 2026; lists and ungrouped card tables, no charts (SP2 later); `help` full/frame/none; free sign-off checks passed, blind solver and review to run; round 1 review fixes, 13 Dec: darts are three-dart totals, goals and car tables weighted believably, total questions leave the total out, list gaps print evenly (N47, renderer `keepTogether` and `wrap` keep a comma's wide gap)); starter form |
| `sp1.04-mean` | SP1.04 | 1 Whole-number mean · 2 Decimal mean · 3 Decimal values · 4 Find a missing value · 5 One more value | new (engine-first SP1, Year 7, 13 Dec 2026; lists and ungrouped card tables, no charts (SP2 later); `help` full/frame/none; free sign-off checks passed, blind solver and review to run); starter form |
| `sp1.05-mode` | SP1.05 | 1 Numbers · 2 Words · 3 One mode, two modes or none | new (engine-first SP1, Year 7, 13 Dec 2026; lists and ungrouped card tables, no charts (SP2 later); `help` full/frame/none; free sign-off checks passed, blind solver and review to run); starter form |
| `sp1.06-median` | SP1.06 | 1 Odd number, in order · 2 Odd number, not in order · 3 Even number · 4 Even number, a half · 5 Decimals and negatives | new (engine-first SP1, Year 7, 13 Dec 2026; lists and ungrouped card tables, no charts (SP2 later); `help` full/frame/none; free sign-off checks passed, blind solver and review to run); starter form |
| `sp1.07-frequency-table` | SP1.07 | 1 Tally to frequency · 2 From a list of data · 3 Read the table · 4 A missing frequency | new (engine-first SP1, Year 7, 13 Dec 2026; lists and ungrouped card tables, no charts (SP2 later); `help` full/frame/none; free sign-off checks passed, blind solver and review to run); level 2 with tallies to draw prints full width (25-stroke tally room) |
| `sp1.08-mean-frequency` | SP1.08 | 1 The total · 2 Whole-number mean · 3 Decimal mean | new (engine-first SP1, Year 7, 13 Dec 2026; lists and ungrouped card tables, no charts (SP2 later); `help` full/frame/none; free sign-off checks passed, blind solver and review to run); full and frame add a product column and print full width |
| `sp1.09-mode-frequency` | SP1.09 | 1 Numbers · 2 Tally marks and words · 3 After more results | new (engine-first SP1, Year 7, 13 Dec 2026; lists and ungrouped card tables, no charts (SP2 later); `help` full/frame/none; free sign-off checks passed, blind solver and review to run) |
| `sp1.10-range-spread` | SP1.10 | 1 Who is more consistent? · 2 Range from a frequency table · 3 Decimals and times | new (engine-first SP1, Year 7, 13 Dec 2026; lists and ungrouped card tables, no charts (SP2 later); `help` full/frame/none; free sign-off checks passed, blind solver and review to run) |
| `sp1.11-compare-data` | SP1.11 | 1 Compare given averages and ranges · 2 Work out, then compare · 3 Which average? | new (engine-first SP1, Year 7, 13 Dec 2026; lists and ungrouped card tables, no charts (SP2 later); `help` full/frame/none; free sign-off checks passed, blind solver and review to run); comparisons asked as a choice of group, so each has one answer |
| `sp1.12-median-frequency` | SP1.12 | 1 An odd total · 2 An even total · 3 Middle values in two rows | new (engine-first SP1, Year 7, 13 Dec 2026; lists and ungrouped card tables, no charts (SP2 later); `help` full/frame/none; free sign-off checks passed, blind solver and review to run); frame adds a running-total column and prints full width |
| `gm13.01-transformations` | GM13.01 (review of GM5) | 1 Reflect and translate · 2 Diagonal mirrors and rotations · 3 Enlarge · 4 Describe: reflection or translation · 5 Describe: rotation or enlargement | new (engine-first GM13, Year 10 Foundation, 17 Dec 2026; the Graph tool's polygons and `image` objects on a −5 to 5 by −4 to 4 grid, one card across, two a page, the question beside the grid): draws "On the grid, reflect shape A in the line x = 2." (the axes by name), translate by a column vector (`[3;−2]`, new renderer markup), rotate 90° or 180° about a point, enlarge by 2 or 3 from a centre (each as likely, sign-off round 1); the image is `answerOnly` with its working (mirror line, centre, rays, arrow); "Describe fully" levels use shapes with no symmetry and refuse any pair that more than one move of the four kinds (any mirror of slope 0, ±1 or vertical, any 90°/180° centre, any translation or positive enlargement) maps, so each has one answer, found again by search; shape A (and a printed B) stays in one quadrant clear of the axis numbers. 18 Dec (lesson reviews, still v1, never live): no corner of A or its image and no centre on the grid's outer lines (P9; an outer line that is an axis is fine, so O stays); `size: "compact"` at levels 1 to 3 (a −3 to 4 by −3 to 4 grid, the question below it, half-width, four a side; scale factor 2 only at level 3; describe levels have no compact card: their answer line leaves too little height for both shapes) |
| `gm13.02-enlarge-fraction` | GM13.02 | 1 Centre (0, 0), rays drawn · 2 Centre (0, 0) · 3 Centre not at O · 4 Other scale factors ({1/4}, {3/2}) | new (GM13, 17 Dec 2026; first-quadrant grid 0 to 12 by 0 to 8): "On the grid, enlarge shape A by scale factor {1/2}, centre (2, 1)."; shape A is a small shape times the denominator so every image corner is a grid crossing; level 1 prints dashed rays from O to A's corners; the answers copy draws the image, rays and centre. 18 Dec (still v1, never live): P9 outer lines as gm13.01; `size: "compact"` at every level (0 to 7 by 0 to 6, the question below, half-width, four a side; level 4 with {3/2} only, a quarter does not fit); `help` "full" (rays at any level) / "frame" (the first corner's move from the centre written, "Its image: ___ right, ___ up." with hidden answers; a compact frame card uses a 0 to 7 by 0 to 5 grid) / "none"; without `help` level 1 has the rays as before |
| `gm13.03-scale-factor` | GM13.03 | 1 Unit fractions · 2 Other fractions ({2/3}, {3/4}) · 3 Bigger than 1 ({3/2}, {4/3}, {5/2}) | new (GM13, 17 Dec 2026): two shaded shapes A and B, "Shape B is an enlargement of shape A. Write down the scale factor of the enlargement."; a genuine enlargement whose centre may lie off the grid (never asked); the two shapes stand at least one square apart (sign-off round 1, also GM13.04); the answer is a level's few scale factors, so one answer has up to half a level (signed off as inherent). 18 Dec (still v1, never live): P9 outer lines; `size: "compact"` at level 1 only, with {1/2} or {1/3} (0 to 7 by 0 to 6): with a clear square between the shapes a compact grid holds only {2/3} at level 2 and {3/2} at level 3, one answer every time |
| `gm13.04-find-centre` | GM13.04 | 1 One line drawn · 2 Draw the lines · 3 Other scale factors ({1/4}, {2/3}, {3/2}) | new (GM13, 17 Dec 2026): "Shape B is an enlargement of shape A with scale factor {1/2}. Find the coordinates of the centre of the enlargement." (worded so it wraps beside the grid with no word alone, sign-off round 2) with a ( ____ , ____ ) frame; the centre is a grid crossing outside both shapes, checked by intersecting the lines through matching corners in exact fractions; level 1 prints one dashed line through a pair of matching corners; the answers copy draws three rays and the centre. 18 Dec (still v1, never live): P9 outer lines (the centre too); `size: "compact"` at levels 1 and 2 (0 to 7 by 0 to 5, the question and its coordinates frame below); level 3's factors leave no clear square between the shapes on a compact grid |

SP1.01 (the data handling cycle, hypotheses, types of data, asking good questions) and SP1.02 (population and sample)
have no family: they are discussion and project objectives whose answers are explanations, not drill (13 Dec 2026).
The SP1 frequency-table families do not fit a four-question Year 7 starter slot (a six-row table is too tall); the
list families (SP1.03 to SP1.06) have starter forms that do.
| `a13.01-expand-factorise` | A13.01 | 1 Expand a number times a bracket · 2 A letter outside the bracket · 3 Expand and simplify · 4 Factorise: a letter in common · 5 Factorise fully | new (engine-first A13, Year 10, 13 Dec 2026; review of A8; the school's grid as a table, any letter); sign-off fix 13 Dec: factorising levels leave the common factor blank at every help |
| `a13.02-expression-words` | A13.02 | 1 Expression or equation · 2 Formulae too · 3 Identities too | new (engine-first A13): four statements a) to d), one word each; the check sorts each statement again by testing it |
| `a13.02-identity-or-equation` | A13.02 | 1 A number times a bracket · 2 A letter times a bracket · 3 Two brackets | new (18 Dec 2026; replaces A13.02's hand-written "give a reason" cards): "Is … an identity or an equation? Give a reason."; the school's grid per bracket (full: headings, frame: empty, none: space); equations are made from misconceptions (first term only multiplied, a sign slip, a small change, a subtracted bracket's sign kept) so both kinds look alike; answers copy prints the word and "both sides are …" / "… and … are different"; check works both sides out at test values; automated sign-off (solver mismatches were wording only) |
| `a13.02-identities` | A13.02 | 1 Show that: two brackets added · 2 Show that: a bracket subtracted · 3 Find a number inside a bracket · 4 Find the number outside a bracket | new (18 Dec 2026; replaces A13.02's hand-written stage 2): "Show that … ≡ …" (answer: the expanded line = the right side) and "… ≡ …. Find the value of *a*." (grid written with *a*); check puts each whole *a* from −20 to 20 back and needs exactly one to hold; automated sign-off |
| `a13.03-quadratics` | A13.03 | 1 Expand: both numbers added · 2 Expand: negative numbers · 3 Expand a square · 4 Factorise: all added · 5 Factorise: negative numbers | new (engine-first A13, Year 10, 13 Dec 2026; grids in x by the expanding and factorising grid tool) |
| `a13.04-difference-of-squares` | A13.04 | 1 x^2 minus a square number · 2 A number in front of x^2 · 3 Two letters · 4 A common factor first | new (engine-first A13); help prints the brackets' frame |
| `a13.05-shape-expressions` | A13.05 | 1 Perimeter of a rectangle · 2 Area: a number times a bracket · 3 Area: two brackets · 4 Area of a triangle · 5 A shaded area | new (engine-first A13; pictures by the area tool, not to scale); sign-off fix 13 Dec: full help prints the working line with every length blank, frame help only what to do; area tool labels keep their spaces (x + 8) |
| `a13.06-change-subject` | A13.06 | 1 A fraction to clear · 2 A bracket, then add · 3 A square · 4 Letters as well as numbers | new (engine-first A13; bubble method, three bubbles; starter form) |
| `a13.07-add-fractions` | A13.07 | 1 Letter terms on top · 2 Brackets on top, added · 3 Subtracting a top · 4 Letters in the bottom | new (engine-first A13; one simplest form; a bottom product of brackets prints without spaces, (x+3)(x−2), to fit the renderer's 12 characters a side) |
| `a13.08-multiply-fractions` | A13.08 | 1 Multiply · 2 Divide · 3 A bracket that cancels · 4 Divide with a bracket | new (engine-first A13; no factorising, which is A13.15's; dividing multiplies by the reciprocal) |
| `a13.09-three-binomials` | A13.09 | 1 All numbers added · 2 Negative numbers · 3 A squared bracket · 4 A number in front of x | new (engine-first A13, Year 10, 13 Dec 2026; grids in x by the expanding and factorising grid tool); two grids; sign-off fix 13 Dec: no (x − 1)²(x − 1), no level 4 bracket with its own common factor |
| `a13.10-surd-brackets` | A13.10 | 1 Both surds added · 2 A minus sign · 3 A bracket squared · 4 A number times the surd · 5 The surds cancel | new (engine-first A13; one surd √2 to √11 a question, the school's grid as a table) |
| `a13.11-factorise-prime-a` | A13.11 | 1 All added · 2 b negative, c positive · 3 c negative | new (engine-first A13, Year 10, 13 Dec 2026; grids in x by the expanding and factorising grid tool); full help fills the corners; levels 2 and 3 swapped at sign-off (13 Dec: a pair with a difference is harder), no version change (never live) |
| `a13.12-factorise-composite-a` | A13.12 | 1 All added · 2 b negative, c positive · 3 c negative · 4 A common factor first | new (engine-first A13, Year 10, 13 Dec 2026; grids in x by the expanding and factorising grid tool); v2 13 Dec: levels 2 and 3 swapped with a13.11 |
| `a13.13-common-bracket` | A13.13 | 1 A bracket in common · 2 With minus signs · 3 Four terms · 4 Four terms with minus signs | new (engine-first A13; four terms in the school's grid); sign-off fix 13 Dec: ±1 before a bracket prints as + (n + 6) |
| `a13.14-single-bracket-fractions` | A13.14 | 1 Can you cancel as written? · 2 Which part to factorise? · 3 A number factor in one part · 4 Factorise both parts · 5 Letter factors · 6 Take out a minus sign | new (20 Dec 2026, Tim: lesson 14 spots when to factorise, then factorises into a single bracket only; two-bracket quadratics stay `a13.15-simplify-fraction`; replaces A13.14's hand-written stage 1 cards): levels 1 and 2 four fractions with Yes / No or top / bottom / both / neither beside each (one of each at level 2), the answer read from the printed fractions and checked from the values; levels 3 to 6 "Simplify fully, if you can." with about 1 in 12 at levels 3 to 5 "does not simplify" (checked by no common number, x or rational root); level 6 takes out −k (6 − 3x = −3(x − 2)); no fraction at any level has a top equal to (or minus) its bottom; `help` full ("Write the top and the bottom as products (factorise where you can), then cancel." and "Top = ____", "Bottom = ____" on every card, each part as a product a hidden answer, so the help never shows which cards simplify) / frame (the same two lines) / none; review 20 Dec 2026 fixes (level 2 "both" rows use different number factors; level 1 hint reworded; Top and Bottom on every card); the answer is one form (3(3x − 4), not 9x − 12: the engine has no accepted-forms list); free sign-off checks passed, blind solver and review to run |
| `a13.15-simplify-fraction` | A13.15 (A13.14) | 1 Factorise the top · 2 Factorise the bottom · 3 Factorise both · 4 a is not 1 · 5 A common factor first | new (engine-first A13; the levels name which part needs factorising, A13.14's skill; the question's quadratics print without spaces, x²+3x−10, to fit 12 characters a side); sign-off fix 13 Dec: about 19 mm in each full-help bracket; v2 20 Dec 2026: level 5 takes out a common factor first, a number on the top ((2x² − 18) over (x² + x − 12), A13.15 stage 2 Q15) or x on either part ((x² + 5x) over (x² + 2x − 15), Q16); full help's "Top = (____)(____)" is an answer frame whose blanks hold the factors as hidden answers (the answers copy prints them); levels 1 to 4 draw as v1 did (the engine's random stream is keyed by version, so seeds give new questions) |
| `a13.16-subject-twice` | A13.16 | 1 Letters on both sides · 2 A bracket · 3 A fraction | new (engine-first A13; collect, factorise, divide; starter form); sign-off fix 13 Dec: answer lines no longer stack a digit pair inside a braced fraction ({4w + 2/5 − w}, text.ts `stackAnswerText`); v2 20 Dec 2026: the full and frame help's "x(____) = ____" is an answer frame holding the factorised line (the answer's own bottom and top) as hidden answers |
| `a13.17-proofs` | A13.17 | 1 Sums of consecutive numbers · 2 Products · 3 Squares · 4 Given expressions | new (20 Dec 2026; replaces A13.17's hand-written proofs Q2 to Q4 and Q9 to Q12): levels 1 to 3 "Prove algebraically that the sum of any three consecutive integers is a multiple of 3.", "… is odd", "… is 1 more (less, 2 more) than a multiple of 8", level 4 "Prove that (n + 5)² − (n + 1)² is a multiple of 8 for all positive integer values of n" ((n + a)² or (2n + a)² with a odd); every claim is true and the strongest natural one (review 20 Dec 2026): f(n) ≡ r (mod K) found by brute force, the claim states K (or the gcd of the values when r is not 0, 1, K − 1 or 2; "odd" only when the values share no factor, so (n + 7)² − n² is a multiple of 7, never just odd), so 2n(2n + 2) is a multiple of 8, consecutive multiples of 3 give 18, the sum of squares of two consecutive odd numbers is 2 more than a multiple of 8; refused: multiples the numbers make anyway (a sum of multiples of 5), odd or even from parity alone, and claims the factorised line cannot show (it takes out the coefficients' factor, or half of K leaving n(n + a), a odd, "n(n + a) is even"); the check finds the polynomial again from values at n = 0 to 4, tests every n from −60 to 60 and finds the strongest claim again; answer the factorised line (3(n + 1), 4(n + 1) + 2, 4n(n + 1) + 1, 8 × n); `help` full (the booklet's four steps, "Numbers:", "where n is an integer", "Sum =", "First square =" / "Second square =" (neutral labels, the expressions only in the hidden answers), "= 3(____)" and the two conclusion lines, every blank a hidden answer; numbers written naturally (4n − 1, not 4n + 3); the school's grid with every edge and product hidden for squares and products) / frame (the lines, no steps, grids or factor) / none (working space with model working on the answers copy, "=" and the conclusion lines, as Q4); levels 1 to 3 hold every statement of their kind that passes (44, 34 and 41 questions, small by nature); no always / sometimes / never form (no single answer to check: Q5 stays hand-written); free sign-off checks passed, blind solver and review to run |
| `np5.08-share-ratio` | NP5.08 | 1 Two parts · 2 Three parts · 3 The difference given | new (Year 9 starter run 4, 14 Dec 2026: retrieval of high-value Foundation skills; one labelled answer line a person; automated sign-off, 2 rounds) |
| `np5.01-write-ratio` | NP5.01 | 1 Shaded squares · 2 From the words · 3 Three amounts · 4 The rest of a total | new (engine-first NP5, Year 7 (taught from 9 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (full: labelled count lines, hidden; frame: what to count or write first); NOV 2019 3F Q6, MOCK SET 04 2F Q3, NOV 2022 3F Q12): a grid of 6 to 24 squares by the Fraction shapes tool (6 mm squares in a starter); two counts or two lengths (rods, ribbons, planks, paths), three counts, or a total and one group; every ratio already in its simplest form (simplifying is NP5.02), all amounts different, the order asked changed about half the time; starter form at every level (level 1 fits a four-question slot only); sign-off round 1 fixes 19 Dec 2026, still v1 (never live): the full-help lines follow the order the sentence gives the amounts (shaded, unshaded; A, B), not the order asked, so the pupil still reorders; levels 2 and 3 counts at least 2 (no "1 lorries") |
| `np5.02-simplify-ratio` | NP5.02 | 1 One small common factor · 2 A larger common factor · 3 From a story · 4 Different units | new (engine-first NP5, Year 7 (taught from 9 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio table: the two amounts, ÷ the highest common factor hidden, the simplest form hidden; headings First \| Second, the groups, or the small unit); MOCK SET 05 2F Q2, NOV 2018 3F Q16, NOV 2024 2F Q9, JUN 2024 1F Q10, MOCK SET 02 1F Q13): factors 2, 3, 4, 5, 10, then 6 to 25 (numbers to 200), stories to 300; level 4 cm and m, g and kg, p and £, minutes and hours, ml and litres, the small amount one people write (95p, not 175p), the simplest form's parts at most 12, full help "2 m = … cm" with that amount hidden in the table too; check cancels by primes; starter form; sign-off round 1 fixes 19 Dec 2026, still v1 (never live): level 4's "1.5 kg = … g" line sits under the question, above the ratio table |
| `np5.03-share-bar` | NP5.03 | 1 A ratio 1 : n · 2 A ratio a : b · 3 How much more? | new (engine-first NP5, Year 7 (taught from 9 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (full: the bar-model tool, one named bar per share, equal blank boxes on one shared unit width (10 to 12 mm: the bars have 65 mm of a half-width column; a bar of 7 or more boxes is drawn at 12 mm on a full-width (`wide`) card; sign-off round 1, 19 Dec 2026, replaced 5 mm boxes), "Total: £40" under it, then "Number of boxes:" and "One box:" with hidden answers; frame: what to draw); NOV 2017 1F Q18, MOCK SET 04 2F Q19, BM01): money to £300 or things to 150, at most 13 boxes; one labelled answer line a person (levels 1 and 2), the difference (level 3); three parts and a difference given stay `np5.08-share-ratio`; starter form at every level |
| `np5.04-ratio-one-value` | NP5.04 | 1 From one part · 2 Find the other amount · 3 Find the total | new (engine-first NP5, Year 7 (taught from 9 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (full: the bar model with a brace over the bar given, its amount, and "?" over the other, or "Total: ?"; "One box:" hidden); JUN 2023 3F Q15, MOCK SET 01 1F Q14): beads in a bag, a café's cakes and scones, a club, a car park, a rescue centre's cats and dogs, or two people sharing money; level 1 gives the 1 part of a 1 : n ratio; totals believable for each context (club 60, café 200); starter form at every level; sign-off round 1 fixes 19 Dec 2026, still v1: bar widths as `np5.03-share-bar` (10 to 12 mm boxes, a full-width card for 7 or more) |
| `np5.06-multiplier` | NP5.06 (NP5.05) | 1 Multiply up · 2 Divide down · 3 Down, then up · 4 Amounts in halves | new (engine-first NP5, Year 7 (taught from 9 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio table kg \| £, Pens \| £, m \| £, Litres \| £, the £ column `twoPlaces`; frame headings only and none blank paper ask the pupil to set the table up, NP5.05); JUN 2018 1F Q8, JUN 2026 3F Q16, NOV 2017 3F Q12, MOCK SET 06 1F Q16): late-2026 prices (potatoes 70p to £1.30 a kg, cheese £8 to £13 a kg, pens 50p to £1.50, cinema tickets £7 to £12, petrol £1.36 to £1.52 a litre, fabric £4 to £12 a metre); level 3 goes through the common factor (or 1), level 4 through 0.5 (2.5 kg to 3.5 kg; kg and metres only); every price in the table whole pence, both prices at least £1; starter form at every level |
| `np5.09-compare-ratio` | NP5.09 | 1 Times as many · 2 Three people · 3 The same ratio? | new (engine-first NP5, Year 7 (taught from 9 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (labelled lines "Give Amir 1 part.", the simplest forms hidden); NOV 2022 3F Q12, NOV 2021 1F Q12): "6 times as many" or "half (a third, a quarter) as many" in either order; three people (1 : 6 : 3); two groups (drama groups, bags of counters, coaches, rescue centres) of 10 to 70, Yes or No circled with the two simplest forms as the reason, a "No" from a near ratio within a quarter; levels 1 and 2 are small by design (24 and 21 questions); starter form (level 2 drops its first sentence; level 3 fits no Year 7 slot); sign-off round 1 fixes 19 Dec 2026, still v1 (never live): levels 1 and 2 label the answer line "Ratio:" (naming no one) so the parts lines read as working |
| `np5.11-recipe` | NP5.11 | 1 Times as many · 2 Not a whole number of times · 3 Every ingredient · 4 The greatest number | new (engine-first NP5, Year 7 (taught from 9 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio table Flapjacks \| g with the step hidden; level 3 the multiplier as a hidden line; level 4 the amount for 1); JUN 2023 1F Q16, JUN 2022 1F Q18, JUN 2024 3F Q17, NOV 2025 1F Q18, JUN 2026 1F Q15, JUN 2018 2F Q17): flapjacks, shortbread, scones, pancakes, cookies, pizzas and smoothies with believable amounts (eggs and bananas counted, at least 2); the recipe box an Amount \| Ingredient table; multipliers in halves (× 1.5, × 2.5), ÷ a whole number or ÷ 1.5, make 2 to 60 and at most 3 times the recipe; level 4 one ingredient runs short, never exactly, so the answer rounds down; no starter form (the recipe box is taller than a Year 7 slot); sign-off round 1 fixes 19 Dec 2026, still v1 (never live): "how many eggs" for counted ingredients; level 4's amount for one is a whole number up to 12 or a multiple of 5, or 2.5 or 12.5, so the division is non-calculator friendly |
| (NP5 served by other families) | NP5.05, NP5.07, NP5.08, NP5.10, NP5.12 | | Checked 19 Dec 2026 for Year 7 level. NP5.05 (set up a ratio table): `np5.06-multiplier` at frame and no help, and `np17.05-scale-rate` levels 1 and 2. NP5.07: `np15.10-fraction-ratio` levels 1 and 2 (ratio to fraction, fraction to ratio; levels 3 and 4 are NP15). NP5.08: `np5.08-share-ratio`, used as it is (NP5.03 adds the bar model). NP5.10: `np15.06-mixing` levels 1 and 2 (one amount given, the total given; levels 3 and 4 are NP15). NP5.12: `np5.12-unit-pricing` (exam-first batch 3, Year 7), also `np17.05-best-buy` levels 1 and 2 and `np17.05-scale-rate` level 2. Too hard for Year 7: `np17.04-proportion-table` (algebraic *x* and *y*, inverse), `np17.06-ratio-total` (angles and perimeters), `np17.12-*` (a percentage or fraction then a ratio), `np15.08-offers` (special offers, three sizes) |
| `np2.10-metric-units` | NP2.10 | 1 Into a smaller unit · 2 Into a bigger unit · 3 Decimals into a smaller unit · 4 Small answers · 5 Hours and minutes | new (Year 9 starter run 4; digit strings against exact division; automated sign-off, 2 rounds) |
| `np6.09-percent-change` | NP6.09 | 1 Multiples of 10% · 2 With 5% · 3 With 1% | new (Year 9 starter run 4; the multiplier against the 10%, 5%, 1% pieces; automated sign-off, 2 rounds) |
| `gm7.10-polygon-angles` | GM7.10 | 1 Triangle · 2 Quadrilateral · 3 Isosceles triangle | new (Year 9 starter run 4; construction-tool sketch with the angles it states, not accurately drawn; no two angle labels closer than 10 mm, 9.5 mm on a quadrilateral, which keeps its booklet size in a starter; automated sign-off, 3 rounds) |
| `a6.09-form-equation` | A6.09 | 1 Perimeter of a triangle · 2 Perimeter of a rectangle · 3 Angles in a triangle · 4 Angles in a quadrilateral | new (Year 9 starter run 4; the context in words, no picture; automated sign-off) |
| `np9.09-mixed-calculate` | NP9.09 (NP9.05, NP9.07) | 1 Add mixed numbers · 2 Subtract mixed numbers · 3 Multiply mixed numbers | new (engine-first NP9.13/NP9.14, Year 7, 15 Dec 2026; retrieval for the check ins; `help` full (improper fractions line, hidden working) / frame / none, `form` card/part; every card says "as a mixed number" or "in its simplest form") |
| `np9.13-reciprocal` | NP9.13 (NP9.11) | 1 Reciprocal of a fraction · 2 Mixed to improper · 3 Reciprocal of a mixed number | new (15 Dec 2026); answers stay improper ({5/3}): the step before multiplying |
| `np9.13-divide-mixed` | NP9.13 (NP9.10 to NP9.12) | 1 Proper ÷ proper · 2 Mixed ÷ proper · 3 Mixed ÷ mixed · 4 Mixed ÷ mixed, cancelling · 5 Work backwards · 6 How many pieces | new (15 Dec 2026); multiply by the reciprocal (school method), full help prints "= {9/4} ÷ {5/3}" and "= {9/4} × {3/5}" on the answers copy only; check by a common denominator; level 6 ribbon, shelves, flour, juice, films with believable sizes |
| `np9.14-fraction-shape` | NP9.14 | 1 Perimeter · 2 Area · 3 A side from the area · 4 A side from the perimeter | new (15 Dec 2026); Area and perimeter tool rectangle ("5 1/2 m" labels, not to scale): garden, patio, rug, notice board, photo |
| `np9.14-fraction-mean` | NP9.14 | 1 Mean of fractions · 2 Mean of mixed numbers · 3 A missing value | new (15 Dec 2026); parcels (kg), planks (m), bottles (litres); a unit after a stacked fraction now prints upright (typeset.ts) |
| `np4.01-fraction-shaded` | NP4.01 | 1 Count the equal parts · 2 A grid shaded anywhere · 3 Not shaded | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; Fraction shapes tool: circles, regular polygons cut from the centre, bars and grids; June 2023 1F Q2, Nov 2023 3F Q4): question above a shape, "Here is a grid of squares." above a grid; sign-off round 1 fixes 19 Dec 2026, still v1: the old level 3 "In its simplest form" (NP4.03) became "What fraction of the grid is not shaded?" (answer line "Not shaded:"); every level shades a fraction already in its simplest form so the count is the only answer; the check counts the parts of the tool's built envelope; starter form (shapes drawn smaller: pupils count, never measure) |
| `np4.01-shade-fraction` | NP4.01 | 1 As many parts as the bottom · 2 A unit fraction of a grid · 3 Any fraction of a grid | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; Mock Set 6 2F Q3, Mock Set 8 2F Q3): the shading is hidden shading on the answers copy (whole rows first); answer "3 of the 8 parts"; no answer line; levels 2 and 3 are small (31 and 35 questions); no starter form: its least-help card fits a slot as it is |
| `np4.01-number-line` | NP4.01 | 1 Read the arrow · 2 More parts · 3 Mark a fraction | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; Number line tool, 0 to 1 in steps of 1/d, labelled at 0 and 1): each fraction as likely as another; the check reads the tick under the arrow or dot; starter form (a 6 cm line, the answer line "At the arrow:") |
| `np4.02-equivalent` | NP4.02 | 1 A new denominator · 2 A missing top or bottom · 3 The one that is not equivalent · 4 A common denominator | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; June 2018 1F Q4, June 2025 3F Q4): level 3's odd one out adds the same number to top and bottom; level 4 "Use the lowest denominator you can" (neither denominator a multiple of the other, LCM at most 40); no cancelling (NP4.03 comes after); starter form |
| `np4.03-simplify` | NP4.03 | 1 One small common factor · 2 A large common factor · 3 Not fully simplified | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; Nov 2019 1F Q4 {28/70}, Mock Set 4 1F Q5): check cancels by primes one at a time; level 3 "Mia says that … is wrong"; no starter form: its least-help card fits a slot as it is |
| `np4.04-mixed-improper` | NP4.04 | 1 Mixed to improper · 2 Improper to mixed · 3 Bigger numbers · 4 A missing number | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; Nov 2025 2F Q10a): check counts in the bottom's steps; full help prints "9 × 8 =" or "74 ÷ 9 = … remainder …" with hidden answers; no starter form: its least-help card fits a slot as it is |
| `np4.05-tenths-hundredths` | NP4.05 | 1 Tenths · 2 Hundredths · 3 Zeros as place holders · 4 Over 1 | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; June 2018 3F Q1, Mock Set 4 1F Q2, June 2024 2F Q3, Nov 2020 2F Q1, Nov 2018 2F Q5): both ways; a decimal turned into a fraction never cancels (its top shares no factor with 10), so {37/100} is the only answer; full help is NP3's place-value table (1 . 0.1 0.01; sign-off round 1 fixes 19 Dec 2026, still v1: over 100 it always has both the 0.1 and 0.01 columns, so the headings never give away 0.5 against 0.05); no starter form: its least-help card fits a slot as it is |
| `np4.06-fifths-quarters` | NP4.06 | 1 Under 1 · 2 Mixed numbers · 3 Improper fractions | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; Nov 2022 3F Q3, June 2025 1F Q2, Mock Set 8 3F Q3 0.75): via tenths or hundredths ({3/5} = {6/10}); simplest form asked; level 1 is small by nature (14 questions, flagged); no starter form: its least-help card fits a slot as it is |
| `np4.07-fraction-of` | NP4.07 | 1 Numbers · 2 In its simplest form · 3 Different units · 4 The rest of a group | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; Nov 2021 2F Q10, June 2026 3F Q10, June 2022 3F Q12, June 2018 3F Q11): minutes of hours, cm of metres, pence of pounds, grams of kilograms, mm of cm, hours of days; believable group sizes (sign-off round 1 fixes 19 Dec 2026, still v1: level 4 each context has a size range and a range for the part's share: a class of 20 to 32, roughly a third to two thirds boys; chocolate boxes in shop sizes); starter form |
| `np4.08-terminating` | NP4.08 | 1 Small denominators · 2 Larger denominators · 3 Simplify first | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; no Edexcel question asks only this: the scheme's wording): "Will {7/40} be a terminating decimal or a recurring decimal?" circle one, "Give a reason" on two ruled answer lines below the working space with a model reason (the bottom's prime factors, then what they show) on the answers copy (sign-off round 1 fixes 19 Dec 2026, still v1: level 1 picks evenly from its 45 fractions, so {1/2} is about 1 in 45); check by short division remembering remainders; two answers, so each about half (inherent); fits a tall double starter slot only |
| `np4.09-decimal-fraction` | NP4.09 | 1 Cancel by 2 · 2 Cancel by 4 or 5 · 3 Thousandths · 4 Over 1 | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; the scheme's 0.42: Edexcel Foundation papers ask hundredths that need no cancelling, Nov 2018 2F Q5 0.31, so the wording follows those): never a half, quarter, fifth or tenth (NP4.06); thousandths cancel by 4 or more; check by cancelling 2s and 5s; no starter form: its least-help card fits a slot as it is |
| `np4.11-order-fractions` | NP4.11 | 1 Same denominator · 2 Which is larger? · 3 Order four or five | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; June 2019 1F Q8): level 3's denominators all divide the largest; sign-off round 1 fixes 19 Dec 2026, still v1: full and frame help at levels 2 and 3 give a working blank beside each fraction for it over the common denominator; starter form (two answer rows) |
| `np4.12-order-fractions` | NP4.12 | 1 Compare two · 2 Order three · 3 Order four | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; Nov 2018 2F Q6, June 2017 2F Q4, Nov 2021 2F Q15): no denominator a multiple of another, common denominator at most 60 (120 for four), two of the fractions within 0.1; sign-off round 1 fixes 19 Dec 2026, still v1: level 1 picks evenly from its pool of pairs, either first, < and > about even; full and frame help give a working blank beside each fraction for it over the common denominator; starter form |
| `np4.13-order-mixed` | NP4.13 | 1 Compare two · 2 Order four · 3 Proper fractions too | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; NP4.13 is an extension objective): <, > or = (an equal pair about one in seven); two numbers share a whole part; sign-off round 1 fixes 19 Dec 2026, still v1: full and frame help give a working blank beside each improper fraction for its mixed number; starter form |
| `np4.14-order-numbers` | NP4.14 | 1 Fractions and decimals · 2 Integers and mixed numbers too · 3 Negative numbers too | new (engine-first NP4, Year 7, 19 Dec 2026; free sign-off checks passed, blind solver and review to run; June 2022 1F Q5 and Nov 2023 3F Q14 without percentages, which are NP6): fractions with easy decimals (bottoms 2, 4, 5, 8, 10, 20, 25); two numbers within 0.1; sign-off round 1 fixes 19 Dec 2026, still v1: full and frame help give a working blank beside each fraction and mixed number for its decimal; level 1's help names fractions only; starter form |
| (NP4 not drilled) | NP4.10 | | Recurring dot notation: the booklet card renderer has no recurring-dot markup (worked-core's `dot{}` is for worked solutions only), so no family until the renderer prints a dot over a digit in SVG, PDF and Word |
| `np15.01-direct-or-inverse` | NP15.01 | 1 From the words · 2 From a table · 3 What happens | new (engine-first NP15, Year 9 (taught from 3 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio tables or labelled help lines), starter form the question and its answer lines (fits a tall double slot); JUN 2017 3F Q14b, NOV 2021 3H Q9b, NOV 2018 1F Q23b): 16 situations (8 direct, 8 inverse), at least one of each in level 1; level 2 tables are direct, inverse or neither (a starting value, or going down) in equal shares, the reason with *y* ÷ *x* or *x* × *y*; level 3 is small by design (96 questions); level 1 has no starter form (no working space to take away) |
| `np15.03-proportion-formula` | NP15.03 | 1 Match the equations · 2 Write the formula | new (engine-first NP15, Year 9 (taught from 3 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio tables or labelled help lines), starter form the question and its answer lines (fits a tall double slot); NOV 2025 2H Q10): one direct, one inverse and two of *y* = a*x* + b, b − a*x*, a*x*² in A to D; level 2 stories (tickets, pay, trays; taxi, gym and plumber with a fixed charge; sharing, a journey, hen feed) |
| `np15.04-inverse-problems` | NP15.04 | 1 Find the time · 2 Find how many · 3 Hours and minutes · 4 How many more | new (engine-first NP15, Year 9 (taught from 3 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio tables or labelled help lines), starter form the question and its answer lines (fits a tall double slot); NOV 2021 3H Q9a, MOCK SET 06 3H Q8, NOV 2019 2H Q8, NOV 2018 1F Q23a): builders, people cleaning cars, printers, pumps, taps, painters, hen feed; help is "1 builder would take ... days" (the ratio table tool prints one step a gap, so an inverse table, × on one side and ÷ on the other, cannot be drawn) |
| `np15.05-pay` | NP15.05 | 1 Two rates of pay · 2 Overtime · 3 Who is paid more? | new (engine-first NP15, Year 9 (taught from 3 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio tables or labelled help lines), starter form the question and its answer lines (fits a tall double slot); JUN 2018 3F Q10, NOV 2017 2F Q13, MOCK SET 02 1F Q7a): every basic, by-the-item and implied hourly rate £12.75 to £18 (National Living Wage £12.71 from April 2026; sign-off round 1, still v1); time and a half or double time; the second person paid by the hour, by the item (30p to 95p) or by a yearly salary in whole pounds; rates 10p to £1.50 apart. Simple pay scaled through 1 hour is `np17.05-scale-rate` level 1 |
| `np15.05-exchange-rate` | NP15.05 | 1 Pounds to another currency · 2 Back into pounds · 3 Where is it cheaper? · 4 The most notes | new (engine-first NP15, Year 9 (taught from 3 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio tables or labelled help lines), starter form the question and its answer lines (fits a tall double slot); JUN 2017 3F Q14, NOV 2017 3F Q20, JUN 2019 3F Q21, MOCK SET 05 2H Q3, MOCK SET 08 2F Q17): euros 1.12 to 1.20, US dollars 1.25 to 1.38, Canadian, Australian, Swiss francs, yen; currencies in words (no € or bare $); ratio table £ \| Euros (or Dollars, Francs, Yen), its columns `twoPlaces` (the ratio table tool's heading option, 19 Dec 2026): decimals print to 2 places as the question writes them (1.90, 820.60) and whole amounts whole (sign-off round 1, still v1) |
| `np15.06-mixing` | NP15.06 | 1 One amount given · 2 The total given · 3 The greatest amount · 4 Change the mix | new (engine-first NP15, Year 9 (taught from 3 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio tables or labelled help lines), starter form the question and its answer lines (fits a tall double slot); NOV 2018 1F Q15, MOCK SET 06 1F Q18, NOV 2019 2F Q23): paint, squash, fizzy drink, mortar (by mass), plant food; ratio tables Blue \| Yellow or Parts \| ml; level 3 help asks how much of one is needed for all of the other; level 3 amounts roughly in the ratio (the scarce one half to nine tenths of what the other needs, more of the ingredient with more parts, at least 20 ml or 2 kg each and 200 ml or 8 kg made; sign-off round 1, still v1) |
| `np15.07-combine-ratios` | NP15.07 | 1 Scale one ratio · 2 Scale both ratios · 3 Then an amount · 4 As a fraction | new (engine-first NP15, Year 9 (taught from 3 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio tables or labelled help lines), starter form the question and its answer lines (fits a tall double slot); JUN 2018 1F Q20, MOCK SET 08 3F Q19, JUN 2017 1H Q14): at most 40 parts and a common middle number up to 24; help lines a : b and b : c with the middle numbers matched; levels 1 and 2 are smaller (270 and 206 questions) |
| `np15.08-offers` | NP15.08 | 1 Special offers · 2 Percentage off or extra · 3 Three sizes | new (engine-first NP15, Year 9 (taught from 3 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio tables or labelled help lines), starter form the question and its answer lines (fits a tall double slot); MOCK SET 06 1F Q6, NOV 2018 1F Q18, MOCK SET 08 3F Q17, NOV 2020 3F Q15, NOV 2019 2F Q14): "n for £x", "buy n, get 1 free" and "x% off" at two shops; grams (ml) for £1 with a percentage off against a percentage extra; three sizes compared by the price of 100 g (ml), one in kg or litres, in pence below £1 (21.5p) and pounds from £1 (£1.04, whole pence), each answer line's unit following its value (sign-off round 1, still v1). Two packs by unit price is `np17.05-best-buy` |
| `np15.10-fraction-ratio` | NP15.10 | 1 Ratio to fraction · 2 Fraction to ratio · 3 A fraction, then a ratio · 4 Linked shares | new (engine-first NP15, Year 9 (taught from 3 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (ratio tables or labelled help lines), starter form the question and its answer lines (fits a tall double slot); JUN 2018 1F Q17, JUN 2017 3F Q5, NOV 2020 2F Q19): answers stacked fractions in their simplest form; "in the form 1 : *n*" when the fraction is a unit fraction; levels 1, 2 and 4 are small by design (108, 88, 44) |
| (NP15 served by NP17 families) | NP15.02, NP15.04, NP15.05, NP15.08, NP15.09 | | NP15.02 graphs: `np17.04-direct-graph` (a line through O) and `np17.04-inverse-graph` (x × y the same); no family matches sketches to direct and inverse proportion (four sketch graphs do not fit a half-width card, and Edexcel asks it on Higher papers, JUN 2018 2H Q12, NOV 2023 2H Q11). NP15.04 without a story: `np17.04-proportion-table` levels 3 and 4. NP15.05 simple pay: `np17.05-scale-rate` levels 1 and 4. NP15.08 two packs: `np17.05-best-buy`. NP15.09: `np17.06-similar-sides` (from a ratio, backwards, from matching sides), used as it is |
| `a5.03-next-missing-term` | A5.03 (A5.01, A5.02) | 1 Next term, going up · 2 Next term, going down · 3 A missing term · 4 Missing terms in a row | new (engine-first A5 Pattern sniffing, Year 8 (taught from 4 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (full: a frame the pupil fills, every value a hidden answer; frame: one line on what to do first); JUN 2018 3F Q4a, JUN 2022 3F Q8a, NOV 2025 3F Q9a, NOV 2023 3F Q8, MOCK SET 08 1F Q13c): "Here are the first four terms of a sequence. … Write down the next term in the sequence."; levels 3 and 4 say "arithmetic sequence"; level 4 gives only the first and last terms (two or three missing), so the difference is shared out; terms from −20 to 150; starter form (the instruction, the terms, the answer line beside them) fits a Y8 four-question slot at every level |
| `a5.07-find-rule` | A5.07 (A5.01, A5.05) | 1 Which is arithmetic? · 2 Arithmetic? Give a reason · 3 The term-to-term rule · 4 Multiply rules | new (engine-first A5 Pattern sniffing, Year 8 (taught from 4 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; sign-off round 1 fixes 19 Dec 2026, still v1 (never live); `help` full/frame/none (full: a frame the pupil fills, every value a hidden answer; frame: one line on what to do first); NOV 2023 3F Q8a, JUN 2018 3F Q4a(ii), NOV 2022 3F Q10): level 1 one arithmetic sequence among doubling, trebling, square, Fibonacci-type and growing-difference ones (letters A to C, each as likely); level 2 Yes/No circled and a reason that states the conclusion ("No: the differences 2, 4, 8, 16 are not all the same") on two ruled lines; answers "add 7", "subtract 6"; level 4 "multiply by 2", "multiply by 3" or "multiply by 0.5" (the scheme's ×0.5; the answers copy notes that "divide by 2" or "halve" is also right) and the next term (26 questions, small by nature); starter form at every level |
| `a5.09-use-rule` | A5.09 (A5.04, A5.06, A5.08) | 1 From the first term and rule · 2 A later term · 3 Multiply rules · 4 Two-step rules | new (engine-first A5 Pattern sniffing, Year 8 (taught from 4 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; sign-off round 1 fixes 19 Dec 2026, still v1 (never live); `help` full/frame/none (full: a frame the pupil fills, every value a hidden answer; frame: one line on what to do first); JUN 2019 3F Q13, JUN 2018 3F Q4b, NOV 2017 1F Q5): level 1 the rule as 'add 4' or "Each term is 4 more than the term before" (A5.04), next three terms (four answer blanks do not fit a column); level 2 the 8th to 15th term; level 3 ×2, ×3 or ×0.5 from a first term that keeps every term whole (34 questions); level 4 "multiply the previous term by 2 and then add 1", 4th or 5th term, check by the closed form; starter form at every level (levels 1 and 3 in a four-question slot only) |
| `a5.10-nth-term-terms` | A5.10 | 1 The first three terms · 2 A later term · 3 Rules that go down | new (engine-first A5 Pattern sniffing, Year 8 (taught from 4 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; sign-off round 1 fixes 19 Dec 2026, still v1 (never live); `help` full/frame/none (full: a frame the pupil fills, every value a hidden answer; frame: one line on what to do first); JUN 2025 3F Q12a, JUN 2017 2F Q25b, NOV 2020 3F Q12b, NOV 2022 2F Q20): "The *n*th term of a sequence is 4*n* + 1"; full help "1st term: 4 × 1 + 1 =" (hidden) on first-three-terms cards only; a later term never prints the substitution on the pupil copy (full help "Put *n* = 7 into the rule.", answer line "7th term =", the substitution as model working on the answers copy); level 3 rules written number first (20 − 3*n*), some terms negative; check adds the difference on from the first term; starter form the question and answer line |
| `a5.12-find-nth-term` | A5.12 (A5.11) | 1 Going up, add a number · 2 Going up, subtract or nothing · 3 Going down · 4 Going down past zero | new (engine-first A5 Pattern sniffing, Year 8 (taught from 4 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (full: a frame the pupil fills, every value a hidden answer; frame: one line on what to do first); NOV 2022 2F Q20a, JUN 2023 1F Q19, JUN 2024 1F Q20, NOV 2020 1F Q20, MOCK SET 04 3F Q21b): "Find an expression, in terms of *n*, for the *n*th term of this sequence."; full help: the difference (hidden) and a table *n* / Term / the times table row with its label and values hidden; answers 3*n* + 2, 4*n* − 3, 5*n*, 30 − 4*n*; check from the last two terms only; objective A5.12 because levels 3 and 4 go down (levels 1 and 2 are A5.11); starter form at every level |
| `a5.13-is-it-a-term` | A5.13 | 1 From the nth term · 2 From the terms · 3 Going down · 4 Terms going down | new (engine-first A5 Pattern sniffing, Year 8 (taught from 4 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; `help` full/frame/none (full: a frame the pupil fills, every value a hidden answer; frame: one line on what to do first); JUN 2025 3F Q12b, NOV 2022 2F Q20b, NOV 2023 3F Q8c, JUN 2019 3F Q13b): "Is 75 a term of this sequence? You must show how you get your answer." (nth term given) or "…a number in this sequence? You must give a reason for your answer." (terms given); Yes/No circled, then the algebraic reason on ruled lines (the scheme asks algebraic): "*n*th term = 6*n* + 3", "6*n* + 3 = 63", "*n* = 10, so 63 is the 10th term" or "*n* = 15{3/4}, not a whole number"; yes and no equally likely; the check writes the terms out until it passes the number; no starter form (the reason lines are 5 to 9 mm too tall for a four-question slot, 19 Dec 2026) |
| `a5.14-special-sequences` | A5.14 | 1 Name the sequence · 2 The next two terms · 3 A later term | new (engine-first A5 Pattern sniffing, Year 8 (taught from 4 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; sign-off round 1 fixes 19 Dec 2026, still v1 (never live); `help` full/frame/none (full: a frame the pupil fills, every value a hidden answer; frame: one line on what to do first); NOV 2019 3F Q8, NOV 2021 1F Q13b, JUN 2017 1F Q11): level 1 four or five terms in a row (from the 1st to the 8th square or triangular number, cubes from the 1st to the 3rd), tick square, cube or triangular numbers and write the next term; level 2 not named; level 3 "the sequence of triangular numbers" (as levels 1 and 2), the 5th to 20th term (cubes to the 12th), a plain answer line "13th term =" with the difference table as full help and the method (13 × 13, 1 + 2 + ... + 14) as model working on the answers copy only; small by nature (26 to 45 questions a level); check builds each sequence by adding; starter form at every level (level 1 circles square, cube or triangular, four-question slot only) |
| `a5.17-fibonacci` | A5.17 (A5.15, A5.16) | 1 The next two terms · 2 Work backwards · 3 Terms in letters · 4 Find a | new (engine-first A5 Pattern sniffing, Year 8 (taught from 4 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; sign-off round 1 fixes 19 Dec 2026, still v1 (never live); `help` full/frame/none (full: a frame the pupil fills, every value a hidden answer; frame: one line on what to do first); JUN 2019 2F Q28, NOV 2021 3F Q25, NOV 2021 3H Q5, JUN 2025 2F Q29): level 1 includes 1 1 2 3 5 (about 1 in 8); level 2 "...... ...... 11 18 29: work out the first two terms"; level 3 first terms *a* *b* (answer 2*a* + 3*b*) or two multiples of *a*, "Simplify your answer", the answer line labelled with the term asked ("5th term =") and the 3rd term as a first working step; level 4 *a* 2*a* 3*a* with the 5th or 6th term or the sum of the first five given, *a* from 2 to 20; checks by Binet's formula and by trying each *a*; starter form at every level |
| `a5.11-growing-pattern` | A5.11 (A5.02, A5.03, A5.08) | 1 Draw the next pattern · 2 A later pattern · 3 Work backwards · 4 The nth pattern | new (engine-first A5 Pattern sniffing, Year 8 (taught from 4 Feb 2027), 19 Dec 2026; free sign-off checks passed (0 failures, 0 flags), blind solver and review to run; sign-off round 1 fixes 19 Dec 2026, still v1 (never live); `help` full/frame/none (full: a frame the pupil fills, every value a hidden answer; frame: one line on what to do first); Patterns tool, growing mode, full width (`columns: 1`); JUN 2026 3F Q7, MOCK SET 08 1F Q13, JUN 2022 1F Q9, NOV 2025 3F Q9, NOV 2017 3F Q18, JUN 2017 1F Q11): 13 designs (L, row, T and cross of squares, a long cross of grey squares, two rows of squares, T and V of dots, counters in two rows, hexagons, matchstick squares in one or two rows, a matchstick L), each arm lengthened by 0 to 2 cells; level 1 Pattern number 4 drawn on grid or dotty paper (the answers copy draws it in red) and counted; level 2 Pattern number 6 to 20; level 3 "Which pattern number has 43 squares?" or "In Pattern number 100 there are 203 grey squares. Find the number of grey squares in Pattern number 99" (backwards only: the forwards Pattern number 51 ask was dropped); level 4 the expression; full help a table of pattern numbers 1 to 4 with every count hidden; the check counts what the Patterns tool draws; objective A5.11 so level 4 stays inside it; no starter form (the patterns are 108 to 168 mm wide; a slot is 62 or 95 mm) |
| (A5.01 in every family) | A5.01 | | The language of sequences (term, term-to-term rule, arithmetic, ascending and descending, *n*th term) is used in every A5 family's wording, as Edexcel uses it; no Edexcel question asks only the words, so no family of its own (19 Dec 2026) |

**Help that fades (B12).** The NP17.01 to NP17.06 ratio-table families take `help` through the template:
`eng.card(family, level, seed, template={"title": "", "items": [], "help": "headings"})`. `"full"` (the default, and
what a card with no template prints) shows the headings, the numbers given and the steps; `"headings"` shows only the
headings, every number and step left for the pupil; `"none"` leaves blank paper of the table's size and prints the
whole table on the answers copy only, so the pupil draws their own. The values, key and answer of a seed never change,
and the working space and answer line stay as they are. `np17.04-inverse-graph` has no table; `np17.05-best-buy`
always has pupils draw their own tables.

The construction and bearing families draw at true size with the construction tool's spec form; a construction's
arcs and line, or the point B a pupil marks, are the drawing's answer and print only on the answers copy. A family
whose own card is a big drawing says `columns: 1`, and its sample sheet prints one card across.

Every compass arc a family draws, in the question or its answer, has a radius of at least 2.5 cm, Edexcel's smallest
(June 2017 2F Q16; Tim, 10 Dec 2026). `gm8-families.test.ts` checks every arc. A template printed full width (`wide`) keeps every card the family makes full width, on a board or in a
booklet build, so a family that draws its own card never comes out half width (10 Dec 2026). A card that cannot hold a draw's values (a template too narrow, say) is a reason to draw again, so a template's own
layout is never squeezed to fit. One exception, chosen by Tim (9 Dec 2026): A7.03 levels 2 and 3 move a too-narrow
grid to the wider Q9 form (6 squares, table below), because the Q1 grid (3 squares) holds only 9 level 2 and 4 level 3
questions. Level 1 always keeps Q1's grid, and a question with a different y scale (the scaled-axes question) never
changes.

### June 2026 3H families (escape room, 16 December 2026)

Made for Lights Out at the North Pole (docs/tools/LIVE-TOOLS.md), each with tests in
`families/mock-3h-families.test.ts`: np10.06-calculate-3sf, np9.11-reciprocal (NP9.11, Tim's choice 17 Dec),
gm6.06-volume-units, sp4.05-grouped-mean, sp10.08-cf-between, sp10.11-cf-iqr (the Charts tool's cumulative frequency
graph; the quartiles' running totals land on class ends, so the reading is exact on any curve), np17.12-formula-change,
np17.13-density-two, gm10.11-distance-points and np13.08-reverse-percent. The escape room also uses np17.01-convert-units
(level 3) and np17.09-inverse-context. They are not yet in FAMILIES: each goes in once its automated sign-off is recorded.

### Exam-first families (20 December 2026)

Tim, 20 Dec 2026: build families exam-first, so the work booklets will need anyway is done before it is needed. These
25 cover the scheme objectives that the most Edexcel exam parts practise and that had no family (3,703 unique tagged
parts on 488 objectives: families covered 32% of parts, these take it to about 51%). Each family names its exam parts
in its comment and makes a one-question card in the retrieval form (`help` full/frame/none, `form` card/part, most
with a starter form), shared through `families/exam-helpers.ts` (`examFamily`). Tests: `families/exam-families.test.ts`
(every family: variety, fit, help forms, sets, plus Edexcel parts worked by hand; `EXAM_ONLY=<ids>` runs a few).
All 25 are signed off (blind Sonnet solver + one Opus reviewer; 15 needed fixes, two or three rounds).

- Number (`exam-number.ts`): np6.05-fdp, np6.07-fraction-of, np6.08-percent-of, np3.08-round-whole, np1.01-multiples,
  np2.12-written-division, np2.13-order-of-operations, np5.07-ratio-fraction (overlaps `np15.10-fraction-ratio` levels
  1 and 2; level 4, the form *n* : 1, is a question for Tim), np16.07-fractional-indices, np18.03-growth-decay.
- Algebra (`exam-algebra.ts`): a1.07-notation, a1.08-collect-like-terms, a2.02-substitute, a2.03-function-machine,
  a3.02-one-step-equations, a13.17-proof.
- Statistics, probability, time (`exam-stats.ts`): sp3.04-probability, sp9.02-product-rule, gm1.02-clock-times
  (digital times only: no clock tool yet), sp7.07-dependent-trees, sp2.01-pictogram, sp8.07-pie-chart-angles,
  sp10.05-box-plot, sp11.05-histogram (Charts tool), a22.06-graph-transformations.
- Rules the reviews settled: help lines never print the step the objective teaches (the substituted formula, the
  working, the second branch): such a step is a labelled answer line, filled only in the answer copy. Every context has
  believable values (bacteria grow by the hour, apples weigh 80 to 250 g, cinema ages stop at 80). Sweets have
  flavours, not colours. A fraction index is written `^{2/3}`: `text.ts` raises a braced fraction after `^` whole
  instead of stacking it.
- Shadows: 270 more Question Bank links (1,030 in all) to these families, matched from tag reasons by the rule below
  and checked by an independent reviewer (11 dropped: timetable reads, multi-step parts).

Batch 2 (same day, Tim "merge, then continue with the next 25"): 23 new families plus three escape-room families now
registered (np13.08-reverse-percent, sp7.04-independent-tree, sp10.11-cf-iqr). Counted on 4,601 unique tagged parts
(deduped by tag reason, no KS2), registered families covered 45.2% of parts before and 57.1% after. Tests:
`families/exam2-families.test.ts`. All 26 signed off (6 passed first time, 15 after one round of fixes, 5 after two).

- Number (`exam2-number.ts`): np13.07-compound-interest, np13.11-percent-change, np10.08-standard-form-large,
  np10.09-standard-form-small, np10.02-prime-factors, np1.10-lcm, np1.13-powers, np1.04-factors, np16.13-rationalise.
- Algebra (`exam2-algebra.ts`): a3.03-two-step-equations, a3.04-bracket-equations, a7.01-table-of-values,
  a12.08-quadratic-table, a8.10-form-expression, a10.02-inequality-number-line, a20.02-composite-functions,
  a20.04-inverse-functions.
- Geometry and statistics (`exam2-geostats.ts`): gm10.12-pythagoras, gm7.11-polygon-angles, sp6.03-correlation,
  sp6.04-line-of-best-fit (Charts scatter; the hidden line of best fit is the least-squares line of the printed points),
  sp8.05-stem-and-leaf, sp5.06-expected-outcomes.
- Left out: NP18.06 recurring decimals (the worksheet font has no recurring dots), A17.10, SP3.02.
- Rules the reviews settled: every context keeps its own believable range (prices per item, walks under 50 minutes, a
  ladder's foot at most a third of its length, test-mark axes stop at 100); scatter points sit on grid lines so an
  outlier can be read exactly; graph labels sit on the 10 mm major lines, so a small square is 1, 2 or 5 × 10^k (the
  cumulative frequency graph changed for this, and the Lights Out room still makes 16 answers); a `check` reads the
  printed question back or uses a different formula, never the answer's helper; "to the nearest penny" always prints
  pence; levels get harder in order (counting before the median, one end before two).
- Shadows: 295 more links (1,325 in all), matched from tag reasons and checked by an independent reviewer (4 dropped:
  multi-step profit, a cubed composite, a derive part). Matching was strict: most scatter, Pythagoras and
  cumulative-frequency parts ask more than one family level and stay unlinked.

Batch 3 (same day, Tim "merge then continue"): 13 new families plus 12 older families now registered
(gm10.11-distance-points, gm6.06-volume-units, np7.01-temperature-change, a4.05-multiply-divide-powers,
np6.10-compare-discounts, gm7.07-isosceles-ratio, np10.06-calculate-3sf, np17.12-formula-change, np17.13-density-two,
np9.11-reciprocal, sp4.05-grouped-mean, sp10.08-cf-between). On the same 4,601 parts, coverage went from 57.1% to
62.6%. Tests: `families/exam3-families.test.ts`. All 25 signed off (14 first time, 8 after one round of fixes, 2 after
two, 1 after three).

- Number (`exam3-number.ts`): np5.12-unit-pricing (Year 7 cost of one, better value, per 100 g), np8.09-calculator-order,
  np1.06-primes, np1.12-special-numbers.
- Geometry and algebra (`exam3-geoalg.ts`): gm3.10-cuboid-volume, gm11.08-trig-side, gm11.10-trig-angle,
  gm5.04-midpoint, gm17.15-area-sine, a19.05-turning-point, a12.12-cubic-table, a12.13-reciprocal-table,
  sp10.10-cf-quartiles.
- Dropped: np15.09-similar-ratio (it repeated np17.06-similar-sides, which already serves NP15.09).
- Older families changed by the reviews: np7.01 v2 (level 2 finds the new temperature after a fall; changes at most
  18 degrees), a4.05 v2 (the dividing power is never one of the multiplied powers), np6.10 v4 (the answer names the
  shop; shop B within 30% of shop A; about half the cards have the dearer price cheaper in the sale; each item has a
  believable price range; Lights Out keeps only the price), np9.11 v3 (level 3 decimals have at most 3 places, and
  numbers needing long division are left out), np17.13 v2 (the mass relation is a sentence).
- Rules the reviews settled: a card table holds at most five *x* values (so a cubic table out to ±3 runs −3 to 1 or
  −1 to 3); a "Primes in a list" list mixes traps (1, 2, an even number, an odd number that looks prime); "is it
  prime?" is about half yes, half no; 3 significant figures keeps a trailing zero (27.0); "between" never uses a prime
  end number; a rounding level always hides a value that needs rounding.
- Shadows: 152 more links (1,477 in all), matched from tag reasons and checked by an independent reviewer (2 dropped,
  13 moved to another level). Most density, cumulative-frequency-table and percentage-change parts ask more than one
  family level and stay unlinked.

Batch 4 (same day, Tim "merge and continue"): 18 new families for the next most-practised objectives that a card can
ask (plotting, drawing, iteration and subscript objectives left for later). On the same 4,601 parts, coverage went from
62.6% to 67.7%. Tests: `families/exam4-families.test.ts`. All 18 signed off (7 first time, 11 after one round of fixes).

- Number (`exam4-number.ts`): np2.11-long-multiplication, np2.14-decimal-multiply, np6.06-percentage-of,
  np16.06-negative-index, np16.05-bounds-calculation, np16.14-bounds-accuracy.
- Geometry and algebra (`exam4-geoalg.ts`): gm16.03-vector-scalar, gm14.10-scale-factors, gm3.07-triangle-area,
  gm3.02-perimeter, gm6.09-composite-circle, a21.02-quadratic-inequality, a18.02-perpendicular-line.
- Statistics (`exam4-stats.ts`): sp7.05-at-least-one, sp9.04-two-way-table, sp10.01-capture-recapture,
  sp10.06-compare-box-plots (two Charts box plots on one scale), sp5.03-venn-regions.
- Rules the reviews settled: a value given "correct to 1 decimal place" prints its final zero (13.0); a measure to
  the nearest 10 is a multiple of 10; similar solids must be able to exist (surface area 7 to 14 times volume^(2/3));
  bounds in a working line are cut, not rounded, and end in "…"; "at least one of these days" names the days; set
  notation (∩, ∪, ′) is printed by the worksheet font; a two-way table level that only reads one cell is too easy, so
  level 3 completes a part-filled table first.

Batch 5 (same day, Tim "continue with the next ~125 objectives"): 25 new families, the first with graphs, charts,
number lines and Venn diagrams drawn by the tools. On the same 4,601 parts, coverage went from 67.7% to 74.1%; with
shadow links counted too (parts whose objective has no family of its own but an existing family under another code
practises the skill, such as transformations under GM5), 75.6%. Tests: `families/exam5-families.test.ts`. All 25
signed off (14 first time, 6 after one round of fixes, 5 after two).

- Number and algebra (`exam5-number.ts`): np10.03-hcf-prime-factors, np1.14-square-roots, np6.02-simple-percentages,
  a6.05-brackets-both-sides, a15.06-quadratic-nth-term, a21.04-simultaneous-quadratic.
- Graphs (`exam5-graphs.ts`): gm5.01-coordinates-first-quadrant, gm5.02-coordinates-four-quadrants,
  gm5.05-parallel-axes-lines, a12.10-turning-point-graph, a12.11-roots-from-graph, a16.04-region-inequalities,
  a17.10-area-under-graph.
- Geometry (`exam5-geo.ts`): gm3.01-rectilinear-area, gm6.01-circle-parts, gm7.01-angles-at-point, gm10.03-sector-area,
  gm17.05-line-plane-angle, gm17.09-sine-rule-side.
- Statistics (`exam5-stats.ts`): sp3.02-probability-scale, sp2.02-bar-chart, sp2.06-comparative-bar-chart,
  sp8.04-frequency-polygon, sp4.04-median-class, sp5.05-venn-probability.
- Rules the reviews settled: frequency-polygon grids are 2 mm a frequency so every point is on a grid line; a
  probability scale has plain ends labelled 0, ½, 1; a region's label never sits on a grid line; coordinate letters
  just under the x-axis move clear of the scale numbers; a chord is "a straight line joining two points on the
  circumference" (a diameter is a chord); GM6.01 is only centre, radius, diameter, circumference and chord (tangent,
  arc, sector and segment are GM10.01); sale reductions at most 50%; when a level picks from a few words, the
  extreme ones (impossible, certain) come up rarely.
- Shadows: 117 more links (1,594 in all), checked by an independent reviewer (1 moved to another level). Composite
  circle shapes and perimeters of compound shapes in the papers are bigger problems than one card and stay unlinked.

Batch 6 (same day): 25 more families. Coverage on the same 4,601 parts went from 74.1% to 78.3% (80.0% counting shadow
links). Tests: `families/exam6-families.test.ts`. All 25 signed off (17 first time, 8 after one round of fixes).

- Number (`exam6-number.ts`): np2.16-decimal-divide, np2.04-subtract-decimals, np10.07-estimate,
  np9.02-multiply-fractions, np9.04-add-fractions, np9.06-subtract-fractions, np1.08-hcf, np13.04-simple-interest.
- Algebra (`exam6-algebra.ts`): a7.06-line-equation, a20.01-function-notation, a14.13-sign-change,
  a11.06-simultaneous-linear, a10.03-linear-inequality, a10.04-inequality-both-sides, a15.04-quadratic-terms,
  a14.03-solve-factorising, a18.05-circle-tangent, a8.03-expand-binomials.
- Geometry and statistics (`exam6-geostats.ts`): gm14.03-surface-area, gm16.02-add-vectors, sp10.09-cf-table,
  sp2.04-vertical-line-chart, sp7.02-multiplication-law, sp3.01-probability-words, gm6.04-prism-volume.
- Rules the reviews settled: a calculation or a coordinate pair is joined with no-break spaces so it never splits
  across lines; HCF levels include co-prime pairs (NP1.08); a constant term of 0 is never printed ("−x ≤ −9", not
  "0 − x ≤ −9"); a "subtract to eliminate" level never has opposite terms; each probability object has its own verb
  (throw a dice, flip a coin, spin a spinner) and two spinners never share a card; the mode from a chart is the bare
  category.
- Shadows: 137 more links (1,935 in all), checked by an independent reviewer; 5 inequalities with a fractional x term
  were left out, because no level puts a fraction in front of x. New cross links: NP13.10 to np13.11-percent-change and
  GM10.09 to gm10.12-pythagoras.

Batch 7 (same day): 25 more families. Coverage on the same 4,601 parts went from 78.3% to 81.5% (83.2% counting shadow
links). Tests: `families/exam7-families.test.ts`. All 25 signed off (13 first time, 10 after one round of fixes, 2 after
two).

- Number (`exam7-number.ts`): np9.07-subtract-mixed, np2.02-written-subtract, np5.10-mixing-ratio,
  np16.11-surd-brackets, np13.05-percent-multiplier.
- Algebra (`exam7-algebra.ts`): a22.01-exponential-graph, a18.04-circle-equation, a11.08-simultaneous-both,
  a8.02-expand-simple, a10.01-integer-solutions, a12.04-parallel-lines, a15.05-nth-term-ax2b, a8.05-factorise-common.
- Geometry and statistics (`exam7-geostats.ts`): sp8.02-time-series, gm14.05-composite-solid, gm3.04-polygon-symmetry,
  sp11.02-histogram-draw, gm3.11-cuboid-surface, gm10.02-arc-length, sp5.04-set-notation, sp9.08-conditional,
  sp10.04-iqr-list, gm14.04-volume-solids, gm17.12-cosine-rule-side, gm3.08-trapezium-area.
- Rules the reviews settled: answers to 3 significant figures keep their zeros (8.60 cm, 30.0 cm); level descriptions
  avoid characters the worksheet font lacks (superscript 4, the cube-root sign); labels passed to the Area tool are
  plain text (it sets single letters in italic itself); a histogram for pupils to draw puts every class edge and every
  frequency density on a 2 mm line (x axis 10 units or 25 units per 20 mm); contexts stay believable (pay rises 2% to
  12%, whole-percentage sale reductions, weddings counted in a town, not one hotel); a set-notation question with B′
  always has A and B sharing a member, and an A′ question prints no set B.
- Shadows: 88 more links (2,023 in all), with 7 levels corrected by an independent reviewer from the worked solutions
  (subtracting mixed numbers with and without an exchange, an obtuse cosine-rule angle). New cross links: A5.08 to
  a5.09-use-rule and A20.03 to a20.02-composite-functions.

Batch 8 (21 Dec 2026): 19 more families. Coverage on the same 4,601 parts went from 81.5% to 83.7% (85.6% counting
shadow links). Tests: `families/exam8-families.test.ts`. All 19 signed off (10 first time, 8 after one round of fixes,
1 after two).

- Number and algebra (`exam8-numalg.ts`): np5.05-ratio-table, np2.01-written-add, np16.12-rationalise,
  a14.04-rearrange-factorise, a21.01-quadratic-inequality, a11.09-derive-simultaneous, a19.01-complete-square,
  a10.07-double-inequality, a14.09-fraction-quadratic.
- Geometry and statistics (`exam8-geostats.ts`): a22.02-sin-graph, a22.03-cos-graph, sp8.03-compound-bar,
  sp9.03-venn-sort, gm11.06-calculator-trig, gm3.13-paint-surface, gm17.10-sine-rule-angle, gm11.04-exact-trig,
  gm1.07-angle-types, gm7.02-straight-line.
- Rules the reviews settled: a blind solver catches a printed equation that disagrees with the values (a14.04 printed
  x(x − k) for x(x + k)), so `check` must never be trusted to catch display bugs; stacked fractions set every letter in
  italic, so trigonometry on a calculator is written flat with ÷; a value given "correct to 3 decimal places" keeps its
  zeros (0.940) and an exact tenth prints as it is (0.5); trig graphs on 0 to 720 use 1 cm = 45° so every number is a
  multiple of 90; GM11.04 is sin and cos only (tan is GM11.05); right-angled triangles in words are always ABC with the
  right angle at B; a labelled angle a pupil only names (not measures) is marked "not accurately drawn"; paint problems
  use sizes believable for each object, in half metres.
- Shadows: 65 more links (2,088 in all), 2 levels corrected by an independent reviewer (angles named from a diagram).
  New cross links: A11.07 to a11.06, A8.04 to a8.02, GM5.09 to gm13.01 (translation vectors), SP5.07 to sp5.06,
  GM14.08/GM14.11 to gm14.10.

Batch 9 (21 Dec 2026): 6 more families, the last that suit a single-step family (the objectives left are mostly
multi-step problems, proofs and iteration). Coverage on the same 4,601 parts went from 83.7% to 84.3% (86.6% counting
shadow links). Tests: `families/exam9-families.test.ts`. All 6 signed off (4 first time, gm14.07 after one round of
fixes, a12.15 after two).

- `exam9-mixed.ts`: a12.15-graph-shapes, np15.02-proportion-graphs, a22.04-tan-graph, np2.03-add-money,
  gm14.07-tank-volume, gm17.13-cosine-rule-angle.
- Rules the reviews settled: exponential graphs (y = 2^x) are A22.01, later than A12.15, so graph-shape questions
  stop at cubics and reciprocals; a sketched line stops clear of the axis arrowheads; fish tanks are never taller than
  they are long; a three-quarters depth can end on a half centimetre, so a layer-counting check uses half-centimetre
  layers. Graph coordinates are rounded to 4 decimal places (no float tails like 4.6000000000000005).
- Shadows: 32 more links (2,120 in all), 3 levels corrected by an independent reviewer. New cross links: A5.02 to
  a5.03, A12.14 to a12.15, SP7.06 to sp7.07, GM11.09 to gm11.08, NP9.10 to np9.11 (other cross candidates for A8.06,
  NP10.04, A12.07 and A12.02 were all left out: bigger numbers or a different step).

## Levels on a Model board

Since 8 Dec 2026, Tim's rule is that every board tells the teacher which level a whiteboard is at. A board counts only
the levels its question's layout can make (Tim, 9 Dec 2026), so the numbers are the board's own: "Level 2 of 3". The
family's level number and name are in the tooltip. Easier and Harder move between those levels. Another one never
repeats a whiteboard made on the board until every question that level can make has been shown; then they come round
again and the board says "All used: starting again".

**Less help** (Tim, 17 Dec 2026). A whiteboard opens as the booklet printed its question. Where the family takes `help`
"full", "frame" and "none" and they print differently on the board's layout (`launchHelps` in `engine-launch.ts`),
the foot has Less help: it makes the question showing again with headings only, then with no help, added after the
last whiteboard like Another one. The numbers stay the same when the engine saved the whiteboard's seed; a whiteboard
written by hand (no seed) gets a new question at its level instead. At no help the button reads Full help and puts the
booklet's own help back. Another one, Easier and Harder keep the help chosen. Families without help levels (a7.03's
grid, constructions) show no Less help. Ink on these whiteboards is board-only, as for Another one.

Levels each live board offers (distinct questions in brackets, counted from 3,000 seeds):

| Lesson | Board (launch) | Board levels | Family levels |
| --- | --- | --- | --- |
| A7.03 | Q1 Whole-number gradients | 2 (taught so far) | 1 (42), 2 (28, Q9 grid) |
| A7.03 | Q9 Fraction gradients | 3 | 1 (52), 2 (28), 3 (80) |
| A7.03 | Q17 Scaled axes | 1 | 4 (57) |
| A7.10 | The rate of a section | 2 | 1 Going up (1,128), 2 Going down (1,121) |

The saved ten whiteboards keep their hand-written cards, so only their level is recorded (`made.youDo[].level`, no
seed). A board offers only levels taught so far in the lesson (Tim, 9 Dec 2026): `made.maxLevel` is the highest level
taught by that point, so the Q1 board stops at level 2 and fraction gradients wait for the Q9 board. Sample sheets: `SAMPLE_SHEETS_OUT=<folder> npx vitest run
packages/resource-core/src/families/sample-sheets.test.ts` writes one PDF a family (40 samples a level, answers
showing, each card headed with its level and seed).

## Whiteboards on every engine question

Tim, 12 Dec 2026: every question the engine made in a booklet opens Whiteboards in Present, not only the first question
of each skill (N51), and this is the standard for every engine-first lesson, past and future. A lesson's `made` refs say
which questions the engine made but not where they printed, so `engine-boards.ts` finds each one and adds a
**whiteboards-only launch** (`whiteboards: true`) to every card holding one that has no launch yet:

    node scripts/engine/engine.mjs boards <source.json> [out.json]

- **Finding a question.** The ref is made again and matched to a card, or a part a), b) ... of a card, by its hidden
  answers; else its words with its answer (a part whose instruction moved to the card, help that adds or drops steps);
  else its words with only its own answers (help lines cut to fit); else, on a check-in card that prints two questions
  as (i) and (ii), its words and answer (both share the card's board); else its layout with the card as its own
  template; else the same drawing holding one of its answers (words moved to the section); else the same answer lines,
  words beside each blank and answer ("−14 ...... −11" with no words); else its words item for item. Drawings are
  compared built, as the saved booklet holds them (envelopes), and a leading "(i)" or "a)" is ignored in words
  (18 Dec 2026: this placed 21 of the 25 library questions missed before). A question changed by hand past all of
  these is reported under `missing` and gets no board; so is one found only in a Worked example or Our turn, which
  is the Model and never a board. Refs from a family version the app no longer has are reported too.
- **Template options.** A question made with template options (`help: "aided"`, `help: "loci drawn"`, `map: "short"`)
  saves them in its ref as `options` (`engine.py` does this from the template it was given). The ref is remade with
  them, its board's whiteboards use them, and the launch keeps them as `made.options`, so Another one on the board
  makes the same form (13 Dec 2026: before this, aided cards were not found and boards made plain cards).
- **The board.** Twelve cards from the question's family at its level (the card itself is the layout when the question is
  the whole card; a part's board uses the family's own card), never repeating a booklet question or another board's
  whiteboard; a level with few questions (numbers to 5) gets fewer cards, then may repeat the other boards' ones.
  `maxLevel` is the highest level of that family printed so far in the lesson (levels taught so far). A card with a
  hand-chosen launch keeps it; running the command again adds nothing.
- **No Model.** These launches put no Model button on any worked section, so the Model on a Worked example still opens
  the skill's own launch. A Present from before 12 Dec 2026 cannot read the flag and leaves these launches out.
- **Builds.** `build-booklet.mjs` runs the command on the lesson's `source.json` before its checks and lists what it
  could not place as a warning, so every lesson built from now on gets the boards with nothing more to write.

## Questions in the builders

Tim, 12 Dec 2026 (option 1 of the engine audit): every MathsDock tool that holds questions takes them from the engine.
Code: `packages/resource-core/src/engine-cards.ts` (loaded only when a teacher uses these controls) and
`src/engine/EngineQuestion.tsx`.

- **A card keeps where it came from.** A card the engine made saves `made: { family, version, level, seed, key, help }` (card
  schema, never printed): `key` is the question it holds (a layout template can change which values a seed gives, so
  the seed alone is not enough to avoid repeats) and `help` the help it asked for, asked for again by New numbers.
  Opening a saved card never makes it again; a hand edit keeps the ref.
- **On a card the engine made:** "Level n of N: name", Easier, New numbers and Harder. New numbers is a new seed at the
  same level and never repeats the card (nor, in a starter, the same slot in another starter). The card is its own
  template, so a card made from a booklet's Q1 keeps that layout; its stage band and tall layout stay as the teacher set
  them. Every change is one undo step.
- **Question from the engine…** on any card: find a family by objective or words (A4.05, bearings), pick a level, and
  the family's card replaces the question (undoable).
- **Starter builder (silent starters).** Starters ask each family for its least help first (`help: "none"`, then
  `"frame"`, then the family's own card), and a card goes in only when it fits its A5 slot in both copies; otherwise
  the engine tries other seeds and then says no question fits. Nothing is shrunk. "Put it in every starter" and "New
  numbers in every starter" fill a slot across the run as one planned set (no repeats; each starter keeps its level;
  New numbers changes only the starters whose question there is from that family).
  On 12 Dec 2026 about a third of family levels fit a six-question slot (all of A4, most of NP3); true-size drawings
  (GM8 constructions, number lines 8 cm long, ratio tables) are booklet-sized and do not.
  **Starter forms** (Tim, 13 Dec 2026). A family with `starterForm: true` lays its card out for an A5 slot when the
  template carries `starter: true` (with `help: "none"`); `starter: "beside"` may put a short answer line beside the
  picture (a wide four-question slot). Starters try `starter-beside`, then `starter`, then the least help as before,
  and save `made.help` as `"starter"` or `"starter-beside"` so New numbers asks for the same. A starter form never
  changes a seed's values, key or answer (`families/starter-forms.test.ts`), so it needs no new version or sign-off.
  Tim decided that a shape pupils name (never measure) may be drawn smaller in a starter, marked "Diagram NOT
  accurately drawn"; shapes pupils measure or draw on stay true size. First forms: GM2 naming and notation (triangles
  and quadrilaterals, sketched no taller than 1.3 cm, the question in the card's header strip); NP3 rounding (numbers
  on one line, no working space), rounding mistakes (the claim in one line) and ordering (answer boxes three to a row).
  Year 9 run 4 (14 Dec 2026) added starter forms to the five families above and to `np17.02-speed` (the question and
  its answer line, no ratio table: pupils draw their own in the working space).
  Fit after these (every card also checked against the card schema, so it reopens): 168 family levels fit a six-question slot and 11 more fit only a four-question slot (was 133 and 18).
  Second forms (Tim asked for ratio tables, number lines and frequency trees, 13 Dec 2026): NP3.03 decimal number lines
  where pupils read an arrow (levels 1, 2 and 4) draw the line 6 cm long instead of 8.5 cm when it has at most 10
  intervals (still more than 4 mm an interval, labels at 11 pt; pupils count intervals, never measure), with the
  question in one line. A line pupils mark (NP3.02 level 2, NP3.03 level 3) and a line of 20 intervals (NP3.02 levels 1
  and 3, NP3.10 midpoint lines, NP3.03 level 4 at 0.05 an interval) keep their true size: shortened, an interval would be
  about 2 mm. Ratio tables do not fit even with narrower columns (tried 13 Dec: 7.26 to 6.2 cm wide, not merged):
  every NP17 ratio-table card is also 25 to 45 mm too tall for any slot (its question, 8 mm of working and the
  table's blank paper, which is handwriting space), so narrowing alone fits none. Frequency trees cannot fit either:
  three columns of 2 cm ovals pupils write in, with the shortest branches, are 11 cm wide, and four 11 mm ovals stacked
  are taller than a slot. Count with `node scripts/engine/starter-fit.mjs [familyPrefix] [--list] [--why]` (the Starter
  builder's own `fitsSlot` and `engineCard`, slot 1 of the Year 9 and Year 8 fixtures; `--why` names each misfit's first
  layout issue). On 13 Dec 2026 (main 4c8a4c0 plus these forms) it counts 168 family levels that fit a six-question slot
  and 10 more that fit only a four-question slot (165 and 10 before; its seeds and Year 8 icons differ slightly from the
  count above). Still too big: NP17 ratio-table questions, frequency trees, number lines of 20 intervals, constructions,
  nets and long multi-part questions.
  **Double slots** (Tim, 14 Dec 2026, docs/tools/SILENT-STARTER-TOOL.md): the NP17 families' starter form draws its
  ratio tables with narrow columns (the ratio table tool's `narrow`, now merged; upright unit headings such as N | m^2
  pack too) and drops a single answer line's "Average speed =" words (a dotted line and its unit, as on a paper), so a
  tall double holds 30 NP17 levels on six-question pages and 12 more on four-question pages
  (`starter-fit.mjs np17 --double tall`). `withPartB` adds a part (b) to a double's card where it fits: a second
  question from the same family, level and help, saved as `made.b` (its seed); `rerollCard` makes both again.
- **Worksheet builder.** Every question (not reminder cards) has the same controls; New numbers never repeats another
  engine question on the sheet.
- **Booklet builder.** Every card has them. A lesson source's saved refs (`made`, engine.py) are found on their cards
  with `placeEngineQuestions` (as `engine.mjs boards` does), once, on the booklet as opened (a card is then known by
  its items, so moving cards keeps their refs), so an engine-first library lesson opened with Edit offers
  New numbers, Easier and Harder on its engine cards; the card is its own template, so it keeps the lesson's layout.
  Saving (Save lesson source file, Save to library) writes `made` in step with the edits: the saved refs still found on
  the page or never found there (an older family version, a part), then each card's own `made`, so a rebuild's
  Whiteboards follow the new numbers. A card edited by hand no longer offers its saved ref.
- **Assessment Follow-Up skill sheets.** A bank skill card can name a family and level (`engine`) instead of a fixed
  card, so each student's sheet has numbers of its own (docs/tools/ASSESSMENT-FOLLOW-UP.md). The Year 8 bank still uses
  fixed cards: moving its skills onto families is bank work, skill by skill, where a family exists.
- **MCP connector** (Tim, 13 Dec 2026). The `question_engine` tool (`services/graph-mcp/engine-tools.ts`): with `search`
  it lists the families for an objective code or words, with their levels; with `family` and `levels` (one per
  question) it returns a planned set of cards (`engineSet`: no repeats, no two neighbours sharing an answer) with `made`
  saved, to put into `create_worksheet` or `create_booklet` unchanged. `help: "none"` or `"frame"` asks for less
  scaffolding where the family offers it (only that help is tried: a family with no help option ignores it and the card
  saves no `help`; one that needs its own layout refuses, and the tool says to call again without help); `seed` repeats a
  set. The server instructions and the connector skill say to use a family wherever one covers the objective and write
  by hand only where none does. Live after a Render deploy (manual).
- **Cover lessons** (Tim, 13 Dec 2026). A cover build uses the engine wherever a family covers an objective it revises,
  and writes the rest by hand: it never adds a family (an unattended 15-minute build cannot), unlike a library lesson
  build (N49). See docs/content/COVER-REQUESTS.md.

## Exam records

A past-paper question rebuilt as a faithful copy plus same-difficulty variants, for shadow papers and class sets,
is an exam record, not a family: see `EXAM-RECORDS.md`.

## Shadow questions in the Question Bank

Tim, 10 Dec 2026. A **Shadow question** switch sits first in the Question Bank's answer controls, in the same order on the
normal screen and in Present: Shadow question (with ‹ Level n › and new numbers), Question | Worked solution, Mark scheme,
then ⋯ or Exit Present. The level and new-numbers controls keep their place while hidden, so switching on moves no
button. The switch shows only on a question the bank links to a family; nowhere else, never greyed out.

- Links: the private bank's `schemes/shadow-families.json` (named `shadows` in `bank/schemes.json`), keyed by
  `question-tags.json` part keys, each `{ family, level }`: the family that makes the same kind of question and the level
  nearest the exam part. A matched part (topic search) wins, else the question's first linked part. The first 107 links
  (91 questions: SP3.03/.06/.07, GM8 and three A7.03 gradients) were matched from each part's tag reason on 10 Dec 2026.
  On 18 Dec 2026 653 more were matched the same way against every family on main (760 links, 100 families, 626
  questions): a part is linked only when the family asks its main task. Multi-step problems, find-the-mistake,
  explain and draw-a-graph parts stay unlinked; where the reason does not say which level fits, the link takes the level
  most exam parts of that kind match. `src/bank/shadows.test.ts` checks every link names a real part, family and level,
  and draws each family level once.
- Switched on, the question pane shows the family's card (no template: the family's own card) at print size fitted to
  the pane, with a green edge and a "Shadow question" tag; the worked solution pane shows the same card with its answers;
  the mark scheme pane shows the answer. Easier, Harder and the dice make a new question (a new seed) each time.
- Ink on a shadow is its own layer for that question made (`shadow|…` keys), never the exam item's. Copy image and PNG
  are off while a shadow shows, and zoom leaves the card at fit.
- Code: `packages/resource-core/src/bank-shadow.ts` (`makeShadow`, loaded on first use), `src/bank/shadows.ts`,
  `src/bank/ShadowView.tsx`; tests `src/bank/shadows.test.ts`, `e2e/question-bank-shadow.spec.ts`.

**Random** beside Next opens another question from the current results, never the one showing.

## Engine-first booklets

Booklet rule N49 (Tim, 9 Dec 2026): where a family exists for a lesson's objective, the lesson's drill questions come
from the engine. The writer's `source.py` asks for cards instead of typing them, through
`/mnt/project-files/a3-worksheets/tools/engine.py`, which runs this repo's command line:

```
node scripts/engine/engine.mjs list                      # families, versions and levels
node scripts/engine/engine.mjs make < request.json        # cards for questions and sets
node scripts/engine/engine.mjs sheet <family> <out.pdf> [perLevel] [templates.json]
```

A request holds `questions` ({family, level, seed, where?, template?, avoid?}) and `sets` ({family, levels, seed,
where?, template?}). `where` pins features (for example `{"from": "B"}`), so a spine's "include zero once" is a pinned
question rather than luck. Within one request nothing repeats, and next-door questions in a set never share an answer;
`engine.py` carries the keys from call to call, so a whole lesson never repeats a question. Each card comes back with
its ref, and `source["made"]` saves every ref beside the booklet, so a rebuild prints the same questions and the Model
board can make more of the same kind. A family without a sign-off record for its version is signed off (above) before the
lesson is delivered; no sample sheet goes to Tim.

**A missing family is added, never hand-written** (Tim, 9 Dec 2026 23:36; N49 in booklet standard 0.4.21). When a
booklet build (a lesson, a nightly library run or a unit booklet) needs a drill question type that has no family, the
build adds the family here first: levels, a `check` by a second method, a version, tests over 3,000 seeds a level and
the automated sign-off, with every picture drawn by a Diagram Tool (a picture no tool draws gets a new tool first).
The family goes in its own pull request with its sign-off record; the lesson is built from that branch, delivered, and
rebuilt from main once the pull request is reviewed and merged. Worked examples, Our turns, mistake cards, multiple
choice, Challenges and problem-solving questions stay hand-written.
