# Live tools

> **One name: Present (Tim, 14 Dec 2026).** The full-screen teaching mode is called **Present** everywhere a teacher
> sees it: the Resource library, the Present page's own button, the Question Bank, Live tools, Exit Present and the
> help text. Every button that opens it uses the `MonitorPlay` icon and navy (`.qb-present`, `--md-navy`), the colour
> of the ribbon. Older notes below, and names in the code (`DisplayRibbon`, `display` state), still say Display; they
> mean the same mode. Don't bring the word Display back into the interface (the Calculator display tool is unrelated).

Live tools are for working in front of a class, not for printing: a net that folds up off the board, a
straight-line graph that grows from its table. The page is `/live-tools` (`src/live/`), one of the four hubs on Home
and in the top bar (Tim, 5 Dec 2026), with Teaching and Games and quizzes headings. A lesson opens the same tool set up
for its question, over the booklet in Present.

## What Live tools are for (Tim, 20 Dec 2026)

Tim agreed this standard, with all its recommendations, on 20 Dec 2026 (spec:
https://claude.ai/artifact/RucHPBB7dPTjzf5K3Jnv7q). Every new tool is checked against it before it is built.

A Live tool shows maths **changing**, in front of the class, one step at a time, with the teacher deciding what
appears next. Its three jobs, most important first:

1. **Explain**: make a relationship visible (gradient and steepness, coefficients and the curve, nets and solids,
   trials and probability).
2. **Predict, then check**: the class commits to an answer on whiteboards, then the teacher steps or slides to test it.
3. **Settle a disagreement**: "Is it a net?" "Is the dice fair?" The tool behaves like the real thing.

They are not for printing, pupils' independent practice, homework or drawing a worksheet diagram. Pupils don't use
their own devices: the teacher drives the board by touch, mouse or a clicker.

**In a lesson** a Live tool is a 2 to 8 minute moment, opened from the blue chip on a booklet question and closed with
`Back to page n`. A lesson has 0 to 2 chips, only where movement teaches. The moments it serves:

| Moment | Where in the booklet | Example |
| --- | --- | --- |
| Hook and predict | Start of a stage, before the Worked example | "What happens to the line if c is negative?" |
| Explain the why | Beside the Worked example (I do) | Fold the GM2.07 net while pupils watch |
| What if | After Our turn (We do) | Make a negative in the quadratic |
| Settle it | After Your turn, or on a mistake card | "Is net D a net?" "Is it fair?" |

### Which home? Ask in this order

1. Does it only replay a booklet worked example or whiteboard question exactly as printed? **Model board**
   (docs/tools/PRESENT-BOOKLETS.md).
2. Is it a blank surface for the teacher's pen? **Present maths object** (a grid on the pen rail's Maths button).
3. Is the finished picture what matters, at true size, for paper? **Diagram builder.**
4. Is the change, or the order things appear in, what teaches? **Live tool.**
5. Is it a whole-lesson game with teams and a score? **Live tools, Games and quizzes** (below).

The Diagram builder makes a thing (a picture to print, true size is the product). A Live tool makes an event (a
sequence the class watches, scaled to the screen). They share code rather than copy it: a Live tool draws with the same
`packages/*-core` renderers, uses the Model board's frame, buttons and keys, and opens inside Present with its pen.
Live tools never print. A tool with a matching diagram family hands over to it instead ("Open as diagram", later): the
`diagram` field in `src/live/liveToolInfo.ts` names it.

## Rules every live tool follows (Tim, 5 Dec 2026)

1. **Look like the exam.** Start from the diagram tools' drawing: nets use the Nets tool's line weights and
   grey 1 cm squares, graphs are drawn by graph-core exactly as the Graph tool draws them (italic STIX letters,
   crosses, O at the origin, true minus signs).
2. **No extraneous writing or buttons.** No explainer text, no hints, no Clear ink button on the board. Pen and
   eraser are Present's own.
3. **Things behave as expected.** A net folds the way a piece of card would. Nothing jumps.
4. **Only true nets fold.** A fold line inside a loop of faces (the middle of a 2 × 2 block) cannot bend, so
   that part stays flat; faces hanging off it still fold. A face that would close onto a place another face
   already covers stops short (at 0.88 of a right angle) and anything beyond it stays flat against it.
5. **Nets fold towards the class**, so pupils watch the box rise off the board.
6. **Nothing reveals an answer by itself.** Hidden faces and labels never show. Table values, points, the
   line, the gradient triangle and the equation appear only when the teacher asks, one value per click.
7. **Live tool colour is bright blue `#0a72c9`.** Purple means feedback.
8. **Every tool is checked by Tim by hand before it is linked from lessons.** He has preferences.

Rules 4 and 5 are the nets' own version of "behave like the real thing"; every tool states its own (relative
frequency: seeded trials that land like a real dice). Rule 7's colours on the board: run blue, rise green, equation and
answers red.

## More rules (Tim, 20 Dec 2026)

9. **One idea per tool, one tool per topic.** A tool shows one relationship. A new question type in the same topic is
   an option in Set up (two graphs crossing is an option on the graph tools), not a new tool.
10. **At most three controls in Set up** beyond the table's range and Fit (sliders or one picker). More means two
    tools. The predict question box is the board's own and doesn't count. Relative frequency (18 Dec) predates this
    rule and has more; it is trimmed only if Tim's hand check finds Set up crowded.
11. **Everything is a step.** Each step shows one thing; `Step back` undoes exactly one; the clicker keys step it.
12. **The address is the setup.** Set up only changes plain named values in the address (`m=2&c=1`), so a question
    engine family can link to the tool set up for its question. Missing or broken values fall back to the tool's
    starting setup, never an error.
13. **Same address and step, same picture.** Randomness is seeded from the address, so a saved view, Step back and the
    class's ink always line up.
14. **Ink stays on the maths.** The tool is laid out at a fixed size for its setup and scaled to its card.
15. **A revealed result may be labelled; nothing else may.** "Turning point: (1, −4)" in red at its step is the answer,
    so it is allowed. "Watch how the curve moves" is an instruction, so it never appears. The teacher's predict question
    shows only when tapped.
16. **The school's maths rules apply on the board too**: stacked fractions, unsimplified probabilities (N15), digits
    move and the point stays (N54), exact values and the scheme's vocabulary.

Practical limits: it fits a 1366 × 768 laptop with the printed question beside it and a 1920 × 1080 board, touch
targets are at least 44 px, it works with no MCP or network, and its code loads only when the page or a chip opens it.

**When to build one:** only when a booklet question in a unit taught within about four weeks will link it. Ideas wait
in a list until then.

## Build contract

Every Teaching tool is one folder in `src/live/<id>/`, and the board (`LiveBoard.tsx`), Home, the top bar and Present
never name a tool (the Live tools page names only the two games, which have screens of their own):

- **`src/live/liveToolList.ts`** lists every tool once: id, group (`teaching` or `games`), name and short line. It
  imports nothing, so Home and the top bar read it without loading tool code (`registry.ts` `liveToolLinks`).
  **`liveToolInfo.ts`** gives each tool's V3.1 scheme units (`units`, school.json codes) and matching Diagram builder
  tool (`diagram`), kept out of Home's first load.
- **The address** (`LiveAddress` in `liveLinks.ts`): `read(params, hash)` with fallbacks, and `write(setup)`. The
  setup type goes in `Setups`, the codec in `ADDRESSES`.
- **The tool** (`BoardTool` in `src/live/boardTool.ts`, listed in `boardTools.ts`): `startView` (what the class has
  seen, rebuilt from a saved view), `keepView` (after Set up changes the setup), `Tool` (draws the stage and hands the
  board a `LiveFrame`: drawing, fixed size, steps) and `Setup` (the Set up card). Optional `setupLabel` and
  `wideSetup`, and `saveView` when part of the view is for this lesson only (the nets' build mode is never saved).
- A saved view is `{ href, <tool id>: view }`, kept with the class's ink (Present, `live-…` keys).

`boardTools.test.ts` checks that every Teaching tool has a board tool, that each starting setup round-trips through its
address with a predict question, and that a broken saved view opens the starting view.

### Checklist before a tool goes to Tim

- [ ] Passes "Which home?": the change is what teaches.
- [ ] Names the booklet question or question-engine family that will link it, in a unit taught within about 4 weeks.
- [ ] Drawn by an existing `*-core` renderer; if the picture doesn't exist, the diagram family is built first (New
      diagram tool first, Tim 9 Dec 2026).
- [ ] Steps listed in order, each showing one thing, nothing visible before its step.
- [ ] Address documented here with an example link and its fallback.
- [ ] Seeded if it has randomness.
- [ ] No words on the board except labelled results at their step.
- [ ] Fits 1366 × 768 with the printed question beside it; clicker keys step it.
- [ ] Unit tests for the maths and the address; a Playwright test in the `live-tools` project.
- [ ] A section in this file.
- [ ] Independent review, then Tim's hand check (rule 8), then the chip goes into lessons.

## Games and quizzes

Whole-class games (the escape room and puzzle quiz below) sit in Live tools under their own heading, with their own
screen and full screen button, never on the Live board. Lighter rules apply: rules 2 (no explainer text on the screen
beyond the game's own story), 7 (no purple, which means feedback) and 13 (a class code makes the same game every time),
and they may print team packs and teacher sheets.

## Folding nets

- Opens with the cross net of a cube. `Choose net` (Tim, 12 Dec 2026: pictures, never names) shows the lesson
  question's own nets first (opened from a lesson), then the 11 cube nets and a cuboid, three that are not nets, and
  `Draw your own` (one square; tap the grid to add squares, tap a square to take it away). `Add or take away squares`
  edits the net on the board the same way. It still writes only the address's `#nets=` value.
- The steps fold one face each (`Next fold`), and `Back` lays the last one flat. The slider beside the dots folds
  every face together. Drag to turn the net (with the pen out, the rail's Move hand turns it, so a pen stroke never
  does). The board rests at one gentle angle and never turns by itself as the net folds (Tim, 12 Dec 2026);
  double-click puts a turned board back. Tap a face to put a dot on it (tap again to take it off).
- Faces must be the net's printed rectangles (cubes and cuboids). Prism, pyramid and curved nets are shown flat,
  exactly as printed.
- Links: `/live-tools?live=nets#nets=…`, the same envelope the Nets tool saves (`packages/net-core`). A link with
  several nets shows a button for each, named by its caption.
- Code: `src/live/nets/foldModel.ts` decides how far each face may turn (tested in `foldModel.test.ts`);
  `LiveNets.tsx` draws the faces as CSS 3D planes.

## Straight-line graphs

- `y = mx + c` with a table that runs along the page, above the graph. The steps are each value in turn, then
  `Plot`, `Draw line`, `Gradient` (not for a flat line) and `Equation`; `Back` undoes one. Tapping a cell fills or
  empties that cell; the points and line wait for the whole table.
- Set up has `m` and `c` sliders, the table's range and Fit the y-axis; moving a slider keeps what the class has seen,
  so the line moves while they watch. Set up only changes the address's own values (below), never a new format, so a
  question family can link to the tool set up to match (shadow questions thread, 8 Dec 2026).
- Links: `/live-tools?live=graph&m=2&c=1&from=-2&to=3&ymin=-4&ymax=8`. Anything missing or out of range falls
  back to y = 2x + 1 from −2 to 3, with a y-axis that fits the table (at most 26 squares).
- The query key is `live`, never `tool`: `?tool=` is the old diagram-tool link form and is upgraded to
  `/tools/<id>`.

## Quadratic graphs (Tim, 18 Dec 2026)

- `y = ax² + bx + c` with the table along the page, above the graph. The steps are each value in turn, then `Plot`,
  `Draw curve`, `Line of symmetry` and `Turning point` (only when the turning point is inside the table), `Roots`
  (only when the curve crosses or touches the x-axis inside the table) and `Equation`. `Step back` undoes one; tapping
  a cell fills or empties it, as on the straight-line graph.
- Beside the graph, each step writes what it showed: `Line of symmetry: x = 1`, `Turning point: (1, −4)`,
  `Roots: x = −1 and x = 3` (irrational roots to 1 dp with ≈) and the equation in red. Nothing shows before its step.
- Set up: `a` (−3 to 3, never 0), `b` (−10 to 10), `c` (−12 to 12) sliders, the table's range and Fit the y-axis.
  Moving a slider keeps what the class has seen, so the curve moves while they watch.
- Links: `/live-tools?live=quad&a=1&b=-2&c=-3&from=-2&to=4&ymin=-5&ymax=6`. Anything missing or out of range falls
  back to y = x² − 2x − 3 from −2 to 4. Code: `src/live/quad/`.

## Relative frequency (Tim, 18 Dec 2026)

- A dice, a spinner (2 to 8 equal sections numbered from 1) or a bag of red and blue counters, drawn by the Spinners,
  dice and bags tool; the spinner's sections that count are shaded. Each step runs a batch of trials (1, 5, 10, 20 or
  50, set in Set up) and plots a cross at its relative frequency; crosses are joined. After 20 batches, `Probability`
  draws the probability as a dashed line and writes it, unsimplified (N15), in red in the table.
- The table beside the object shows the number of trials, the frequency of the event and the relative frequency as a
  stacked fraction and a decimal.
- Trials come from the seed in the address, so the same link, Step back and the saved view always show the same
  results. `New results` picks a new seed. `Biased: real probability` (`p=`) secretly draws the trials with another
  probability, for "is it fair?" lessons; the dashed line still shows the fair probability.
- Any change in Set up is a new experiment: its trials start again.
- Links: `/live-tools?live=chance&obj=dice&hit=6&batch=10&seed=1`; `obj=spinner&n=4&hit=1-2`;
  `obj=bag&red=3&blue=2`; optional `p=0.3`. Code: `src/live/chance/`.

## Predict question (Tim, 18 Dec 2026)

Any board tool's address may carry `ask=…` (up to 160 characters): one sentence the teacher writes for the class,
such as "What happens to the curve when a is negative?". Set up has a `Predict question` box that writes it into the
address, so a lesson's Live tool link carries it. A `Predict` button then appears on the tool card's heading; the
question shows in a blue band only when the teacher taps it (rule 6: nothing shows by itself). Pupils write a
prediction on mini whiteboards, then the teacher steps the tool or moves a slider to check. With no question, the board
looks exactly as before (rule 2).

## Christmas escape room: Lights Out at the North Pole (Tim, 16 December 2026)

`/live-tools?live=escape`. One screen for the whole class on the touch board, for pairs, about 45 minutes, on the
June 2026 3H topics (Year 11 Higher Mock 2). Pip the elf blew the North Pole fuse; each correct answer lights one
team's bulb on a garland in one of four buildings (three questions each), and the Great Tree fills with light as the
class goes. When every light is on (or the teacher taps Launch the sleigh) Jingle Bells plays and the sleigh flies.

- Set up: class code, 2 to 16 teams, minutes. Print Case Files (a cover with the story, rules and tracker, then each
  building's three repairs with working space) and Print answers (answer and working per team). The class code and
  team order make every team's numbers, so the printed Case Files and the board always agree.
- Two fuse boxes, so two teams can type at once: tap your team, tap the question, type on the keypad, Check.
  Correct: a bell (the Jingle Bells phrase for a whole building). Pip's mistake: "Bzzt!" and what Pip forgot.
  Another team's answer: the board names the team. Anything else: a bonk. Three wrong tries: 20 seconds' cool-down.
- Teacher controls (the cog): pause or start the clock, + 5 minutes, undo, sound, full screen, set up and print,
  new game, and a grid to switch any team's light on or off by hand. The game is kept on the device.
- Questions come from engine families (src/live/escape/lightsOut.ts lists them); the file only puts the numbers in
  Christmas words and names Pip's answers. Every team's answer to a question differs from every other team's by more
  than both tolerances, and never equals one of Pip's answers (lightsOut.test.ts checks 16 teams for several codes).

## Christmas puzzle quiz: The Frozen Window (Tim, 17 December 2026)

`/live-tools?live=frost`. A fun (not maths) tutor-time quiz on the escape room's shell, for a mixed-ability Year 9
tutor group in teams. Pip's enchanted snowball froze the Grotto's great stained-glass window in puzzle frost; every
correct answer melts one pane in the team's colour, light comes through as the window clears, and at the class target
(default 75%) "Let the light in" plays the finale.

- Set up: class code, 2 to 12 teams (default 8), 4 or 5 rounds of 12 puzzles a team, Elf Anagrams or Cracker Jokes
  as round 3, target %, minutes. Print Team Packs (cover, then a page a round) and Print teacher sheets (one page a
  team: answers with the shaded letter, the letters the team types, and Percy's hint to read out when they are stuck).
- Rounds (src/live/frost/puzzles.ts): Emoji Sound-Alikes (The Star), Say What You See (The Tree), Elf Anagrams or
  Cracker Jokes (The Sleigh), Emoji Films and Songs (The Village), and optional Pip's Secret Code (The Snowman). Each
  bank is dealt out by the class code so no two teams share a puzzle while the bank lasts (8 teams never repeat in
  rounds 1 to 4).
- Letter boxes are at least 7.6 x 8.2 mm (Tim, 18 Dec 2026): long answers take another row, and the deal spreads
  answers that need three rows so no team's page gets more than two; each page's twelve run short to long.
- Every answer has one shaded letter box, never a word's first letter. Teams type only their shaded letters (a random
  string) at either of two melting stations, any time, any slots. Each letter is checked on its own; a wrong letter
  frosts that slot for 15 seconds. No try limit.
- The window (windowArt.ts) is a rose and three lancets (plus a snowman panel for round 5), cut into teams x 12 panes
  a panel the way a glazier would (glassCut.ts): the picture is drawn in black lead first, then each part of it and
  the sky round it is cut into panes, so no pane crosses a line of the picture. A melting pane flashes its team's
  colour and keeps a thin rim of it. Light shows through clear glass, blooms over the leading and spills round the frame; the garland's
  bulbs light as the window clears; a finished panel comes alive. Teacher controls: clock, time and target, undo,
  sound, full screen, set up, new game, per-round grid.

## On the board (Tim, 9 December 2026)

A live tool is shown on the **Live board** (`src/live/LiveBoard.tsx`), built on the Model board's frame so a teacher
learns one set of controls:

- No heading (Tim, 9 Dec 2026, docs/tools/PRESENT-BOOKLETS.md "Getting around"): always in colour, `Set up` on the
  tool card's heading, and the way back is the Display ribbon's Back (`Back to page n`) from a lesson. Card feet say
  `Step back`.
- From a lesson, the printed question is a card on the left (as printed, with the class's ink, from the pupil copy)
  and the tool's card, edged in live blue, on the right. The question is the section's cards on the side where its
  heading prints, from the lesson's own plan (`liveToolSpots`); for a unit booklet it runs from the heading to the
  foot of the side.
- The tool's card has `Back`, the next step's name and a dot a step pinned at its foot, and `−` `+` zoom. The arrow
  keys and Page Up/Down step too, so a presenter's clicker works (Space stays with the clock and a focused button, and
  the pen rail keeps its own arrows). On the Live tools page the board takes keys only while it has focus.
- Colour on the board (screen only): the gradient triangle's run blue, its rise green, the equation red.
- Set up is a small card under its button that closes on a click anywhere else, like the ribbon's clock card.
- The tool is laid out at a fixed size for its setup and scaled to the card, and its ink is measured in the same
  units, so the ink stays on the same value or face at any zoom and on any screen.
- With the pen out, the pen draws over everything on the board; the foot's buttons still work. The rail's Move hand
  lets the board be touched (turn a net, tap a cell) without putting the pen away.

The Live tools page shows the same board. Its `Present` button puts it full screen with the pen rail and the Display
ribbon's clock (no pages, no answers); Exit or Escape (pen down) comes back. That ink is kept on the device, one layer
a tool.

## From a lesson

- A booklet section may carry `liveTool: { label, url }` (`packages/resource-core/src/booklet.ts`), a
  `https://mathsdock.co.uk/live-tools?…` address. It prints as a blue "Live tool" chip where the NCETM chip goes, in the
  answers copy only (PDF and Word); the pupil copy never shows it. A heading has one chip: if a section has both, the
  NCETM chip prints and the build reports an issue.
- Present reads the chip from the answers PDF like the NCETM chips. On the pupil copy it is drawn in blue and always
  marked on the question, in Display too (not tied to the NCETM tick). Tapping it opens the Live board over the
  pages, always in Display; the pen rail and Display ribbon stay. The ribbon's Back (`Back to page n`) or Escape (with
  the pen down) returns to the same place.
- The pen draws over the tool. That ink is kept with the class's ink for the build under its own key (`live-…`,
  `liveInkSide` in `src/library/present/teacherNotes.ts`) and saved to the site like page ink
  (`scripts/cloudflare/present-ink.mjs` accepts those keys). What the class saw (the board's address and step) is
  saved in the same record under `live` (`{ "live-…": { href, <tool id>: view } }`), so the tool reopens where the class
  left it. A view whose address is over 20,000 characters (a huge built net) is left out of the save. Changing the
  table's range keeps each value with its own x.
