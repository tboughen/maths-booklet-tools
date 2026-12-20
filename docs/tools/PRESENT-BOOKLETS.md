# Present a booklet

> **One name: Present (Tim, 14 Dec 2026).** The full-screen teaching mode is called **Present** everywhere a teacher
> sees it: the Resource library, the Present page's own button, the Question Bank, Live tools, Exit Present and the
> help text. Every button that opens it uses the `MonitorPlay` icon and navy (`.qb-present`, `--md-navy`), the colour
> of the ribbon. Older notes below, and names in the code (`DisplayRibbon`, `display` state), still say Display; they
> mean the same mode. Don't bring the word Display back into the interface (the Calculator display tool is unrelated).

> **Straight into Present (Tim, 15 Dec 2026).** The in-between lesson page (header, settings column, foot bar) is
> gone: the library's Present button opens the full-screen ribbon at once, with the pen out. Mock-ups and Tim's
> choices: https://claude.ai/artifact/Rh523wf4zKt5FsWMu77t6Y (rounds 1 to 4). Where older sections below describe the
> settings column, its parts now live in the ribbon:
>
> - **"Tap what's there."** Tap the lesson code at the top of the ribbon (a small ▾ beside it) for the **lesson card**:
>   Class (My classes, recent, type a class, Go to where we stopped, ⚑ We stopped here, Change class), Version and
>   Teacher notes on this page with their ticks. The class is never shown on the bar.
> - **All pages:** tap the page you're on in the Page wheel; each page is a small picture with its ink and the flag.
> - **Feedback:** a quiet lilac speech-bubble icon on the bar, well above the pen with a gap, a thin line and a gap.
>   No fill (a purple fill was far too distracting while teaching); a small lilac dot while comments wait to be sent.
>   A tap opens the feedback card ready to pin: the next tap on a page pins a comment there, even with the pen out.
>   Pins show only while the card is open. N still drops a quick note.
> - **Fixed Back slot:** always just above the line over Exit, so nothing appears, disappears or moves. On a plain
>   page it is a faint dashed outline that does nothing; on a Model board, Whiteboards or a Live tool it is the
>   white-edged Back. Answers (eye), ⋯, the pen and the feedback icon sit above it. Live tools' own Present has the
>   idle slot too.
> - **Opening:** every lesson opens where the class stopped, with a five-second note at the top ("Teaching 9T ·
>   opened where you stopped, page 3 · Change"). With no class chosen the note stays: "Which class? Ink stays in this
>   browser until you choose. Choose a class".
> - **Leaving:** only Exit leaves Present (back to the library); Escape puts the pen down, closes a board or a card,
>   and never leaves. With comments not sent, Exit asks first: Send and exit, Look first, Exit without sending.
> - Full screen is asked for on opening; where the browser refuses (a shared link), ⋯ has **Full screen**.
> - The Pupil PDF download moved off Present: the library row has the PDFs.

Tim's idea (28 Nov 2026): teach straight from a Resource library booklet instead of downloading the PDF and
putting it into OneNote. He chose option A of the mock-ups (https://claude.ai/artifact/96Gav9V7F23nRYkby7jJ1t):
one scrolling column of sides with the Question Bank's tools and a settings column on the right.

## What it does now (first pull request)

- **Present** is a navy link beside the PDF links on every library lesson, unit booklet, search result and earlier
  build that has a pupil PDF. It opens over the library at `/library?…&present=<resource id>` (`&at=<updated>` for an
  earlier build), so Back and a shared link both work.
- The sides are the delivered PDFs drawn by pdf.js, exactly as printed. Nothing is re-laid-out. Sides draw when
  they come near the view and stay stretched while a zoom redraws them sharp.
- **Pupil | Answers** (key A) swaps the copy underneath. The answers copy has the pupil copy's layout, so one ink
  layer per side serves both. If the two copies have different side counts the column says so.
- **Version** lists the same booklet in every version (Main first) and each one's earlier builds from its history.
- The surround is light grey (`#eef1f5`), not white or dark, and is writable: a pen-down beside a side draws on the
  nearest side, as in the Question Bank.
- The pen is one shared component with the Question Bank: `src/bank/usePen.ts` holds the pen's state, settings,
  undo and redo, pointer and keys, and both pages draw with `AnnotationBar.tsx`, `AnnotationLayer.tsx`,
  `inkShape.ts` and `inkSnap.ts`. Change the pen there, never in one page. Pens and highlighters work as in
  OneNote (Tim, 28 Nov 2026): each is its own coloured icon on the rail that remembers its own colour and one of six
  sizes in printed millimetres (pens 0.3 to 3 mm, highlighters 3 to 15 mm); the chosen one drops down with an
  outline, and tapping it again opens its pop-up (preview, thickness, recent colours, palette, More colours, Delete);
  + adds a copy of the chosen one; number keys pick a pen. Rainbow and Galaxy sparkle pens (`sparkle.tsx`) reveal one
  glitter picture under the page through all their strokes, so going over the same place never stacks, with a faint
  twinkle that stays still under reduced motion. The rail starts with the eight pen colours, the two sparkle pens and four
  highlighters, and is remembered on the computer (`qb-pens`). Highlighters are an upright chisel band, one even
  colour where they overlap. Select (S, Tim 29 Nov 2026): tap a stroke or drag a box round some to choose them (Shift adds), then drag to move,
  turn by the round handle (level and upright within 5°, with a "Turned 90° clockwise" readout) or resize from the
  corner keeping the shape; Delete removes them; each change is one undo step (`inkSelect.ts`). Shapes (Tim 29 Nov 2026, `inkShapes.ts`): lines (line,
  arrow, double arrow); triangles (any, equilateral, isosceles, right-angled, obtuse); quadrilaterals (square,
  rectangle, parallelogram, rhombus, kite, trapezium, isosceles and right-angled trapezium, arrowhead, any); polygons
  (regular pentagon to decagon, irregular pentagon and hexagon, each button showing its number of sides; circle, ellipse); maths (a ratio table drawn as the Diagram Builder draws it (two 15 mm columns, a 10 mm heading band and three 10 mm rows, inside rules only), and grids for expanding a single or double
  bracket drawn as the Diagram Builder draws them: 15 mm cells, inside lines only, × in the corner). Each drops at
  printed size in the middle of the view in the line chosen at the top of the Shapes menu (thickness from the pen's six, colour from the pen palette; black and Medium 0.8 mm unless changed, kept with the pens), already chosen with Select, and moves,
  turns and resizes as one. A chosen shape with corners shows a yellow dot on each movable corner: dragging one moves
  that corner and the shape keeps its kind (a parallelogram stays a parallelogram, a rectangle keeps its right angles,
  an isosceles triangle stays isosceles; a right-angled triangle's sharp corners slide along their sides). The corners
  are kept on the strokes (`Stroke.shape`) and follow every move, turn and resize; each drag is one undo step.
  Coordinate grids come from the Maths button instead, as maths objects the eraser leaves alone, and the hand is **Move page**: a mouse drag moves the booklet (`PRESENT-MATHS-OBJECTS.md`).
  Also eraser, laser,
  move, straight lines, shape snapping, level and upright within 5°,
  stylus-end erase, and undo and redo across sides. Maths tools (`MathsTools.tsx`, geometry in
  `mathsToolsGeometry.ts`): a 15 cm ruler, a 180° protractor and compasses drawn at printed size with the page (so they
  grow and shrink with zoom), each moved by its body and turned by its blue handle (level and upright snap within 5°). The ruler turns about its pink centre of rotation, which the teacher drags anywhere on the ruler along its 0 to 15 cm scale (whole mm, catching on the measuring edge and the starting line; it is picked up only inside the ruler, so a pen beside it still rules along the edge; the readout says "Turns about 4.3 cm"); dragged past an edge it slides along that edge.
  The ruler and protractor are solid: ink that reaches them is pushed to the nearest edge through `inkGuide.ts`. The
  compasses' needle moves them, the pencil leg sets the radius to the nearest mm, and swinging the top draws an arc
  with the chosen pen. A magnifier (beside the eraser on the rail) follows the pointer anywhere over the question area, whatever tool is in hand; it is off until the teacher turns it on, and its arrow sets its size (a slider, 120 to 400 px) and zoom (2× to 4×), kept with the pens. The spotlight (`Spotlight.tsx`, beside the laser; Tim, 9 Dec 2026) darkens the question area only, never the rail or controls, except a circle or a strip: held it follows a mouse on a deep shadow, a click puts it down (a ring ripples out) and shows the Select tool's white resize square and a ×; drag inside to move it, click inside to pick it up again; on touch it starts put down in the middle. A pen leaves it on so the teacher can write inside it. It goes off with its button (while it is the tool in use), Escape or the ×; its arrow sets circle or strip, size and dim or black, and "Use as my default" keeps them with the pens. Tracing paper
  (`TracingPaper.tsx`) is a 120 × 90 mm see-through sheet: ink that starts on it stays on the paper and moves with it, and the pen keeps its own pointer over it;
  slide it by its tab, turn it by its handle (quarter turns snap, the readout says "Turned 90° clockwise"); add a centre
  of rotation (on the paper only, snapping to line ends within 2.5 mm; dragged past an edge it slides along that edge) to pin it and turn about that point; flip it over
  (about the centre if set); copy what is underneath in graphite; clear it. Ctrl+Z undoes the paper's last change when
  that was the last ink drawn. Tools are screen only. Fist erase works only on boards that report contact size to the browser; Tim's SMART
  board does not (tested with CueCurve, Nov 2026), so it is not promised.
- Coloured overlays sit in the foot bar as squares with no names (Off, then the teacher's colours, starting Yellow,
  Blue, Green, Lilac), the same control as the Question Bank's (`OverlaySquares.tsx`). Tap the chosen colour again to
  alter it (pale palette or More colours) or remove it; + adds one, up to 12 (Tim, 29 Nov 2026). The choice and the
  list are kept on this computer (`qb-overlay`, `qb-overlays`) and shared with the Question Bank.
- Zoom: Fit width (default), Fit page, steps from 50% to 400%, Ctrl + wheel or pinch; a zoom, a fit, folding or opening the Display ribbon and resizing the window all keep the same spot of the same side under the middle of the screen (Tim, 5 Dec 2026).
  The same zoom controls (out, the zoom (tap to go back to fit), in, Fit width, Fit page) are in the foot bar and in
  the Display dock (Tim, 29 Nov 2026). Zoomed in, the Question Bank's overview map shows the page in view with a box for
  the part on screen; click or drag in it to move. Shown or hidden is shared with the Question Bank (`qb-overview`).
- **Display** goes full screen with only the pages, the rail and a dock (page number, Pupil | Answers, Annotate,
  Exit Display). Display opens with the pen tools out, ready to write (Tim, 2 Dec 2026). Escape puts the pen down
  first, then leaves Display. The current page stays at the top.
- The right column's cards fold: Pages (a small picture of each page with its ink, drawn as it scrolls into view) and one small "Pen and keys" info card,
  the default pattern for help (Tim, 29 Nov 2026). Under 1,100 px wide the column hides.
- Ink never reaches a download or link.

## Classes and where you got to (second step)

- The Class card (top of the column, foldable; the teal pill in the top bar opens it) asks "Teaching which class?"
  with My classes (Settings) as buttons first, then recent classes not among them. If a teacher shares a class there, colleagues see the booklet and side it stopped at, never the ink (`docs/tools/SETTINGS-PAGE.md`). A class is a short label of letters and digits (`9 x` becomes `9X`, `10x-Ma` becomes
  `10XMA`), never pupil data. Ink drawn before a class is chosen goes with the class.
- With a class chosen, its ink and place are saved for that exact build (`src/library/present/presentStore.ts`):
  in this browser at once (key `present-ink|<teacher>|<class>|<resource id>@<updated>.<tag>`, where the tag comes from the
  pupil file so two builds published on the same day keep apart) and on the site ten seconds later, or
  as soon as the teacher leaves Present or the page closes. Another class has its own ink.
- The place follows the current side; **⚑ We stopped here** pins it by hand and shows a flag on that side's thumbnail.
  Next time, "Last time … You stopped at side N" offers **Go to where we stopped** (never forced).
- If the class has ink on a different build of this booklet, the card says so and offers to open that build, so a
  rebuilt booklet never moves a class's ink.
- Present opens with the class this teacher last taught from the booklet (any build; `present-last-class|<teacher>|<resource id>`),
  so ink written in Display is there when the lesson is opened again. A class carried over from a starter (L and S)
  counts too. With none remembered, a Year 7 to 11 booklet opens with the teacher's only class in that year in
  Settings › My classes (`10T` for an NP17 lesson when it is their only Year 10 class; Tim, 10 Dec 2026); with two or
  more there, or ink in this browser's draft for the build, Present still asks. **Change class** forgets the booklet's
  class, so next time it opens on the only class again (or asks); the class picked is remembered as before. Opening a booklet on a class leaves its place alone until
  the teacher moves to another page, so a quick look never moves where the class got to.
- Without a class, ink is kept in this browser as the teacher's draft for that build (`present-draft|<teacher>|<build>`),
  shown again next time, and goes with the class when one is chosen (the draft is then removed). It is not on the site.
- This browser's copies (ink, drafts, recent classes, remembered class) are labelled with the signed-in teacher: a
  short hash of the email from the site's settings answer (`<teacher>` is empty with no sign-in); once known it stays
  the same until Present closes. Two teachers sharing a
  browser on a classroom computer never see or save over each other's ink (Tim, 8 Dec 2026). Nothing is read or saved
  until the site has answered (ink drawn meanwhile stays on screen and is kept). Copies saved before 8 Dec without a label are not read; the site copy
  brings a class's ink back.
- The site copy follows the teacher between computers. When a class opens, Present reads the site copy and keeps
  whichever copy is newer, adding any ink drawn while it waited; nothing is saved until that is settled (at most 4 s),
  and opening a class saves nothing, only new ink or a new place does. Ink drawn just before closing is saved as
  Present closes. When the site cannot be
  reached (or on a preview without sign-in) the card says "saved in this browser" and carries on; a failed site save
  is tried again every 30 seconds.

### Site store

- `/api/present/ink` in the site Worker (`scripts/cloudflare/present-ink.mjs`), behind the same Cloudflare Access
  sign-in as the library. It reuses the existing private R2 bucket (`BANK`), so there is nothing to switch on.
- One JSON object per teacher, class and build: `present-ink/<first 32 hex of SHA-256 of the signed-in email>/<class>/<build>.json`.
  Addresses never appear in object names. Only the signed-in teacher reads or writes their own records.
- `GET ?class=9X&build=<id>@<updated>` returns `{record}` (or `null`); `GET ?class=9X` lists that class's builds
  (newest first, at most 200); `PUT` takes JSON `{class, build, record}` only (a cross-site form cannot write), up to
  1.5 MB, and checks the record's shape. Class labels are `A-Z0-9`, at most 12; build keys match the library ids.
- Writes are debounced to one every ten seconds while drawing, well inside R2's free monthly operations.
- Nothing clears old records yet; a yearly clear-out of `present-ink/` is a later step if Tim wants one.

### My classes in the library (Tim, 15 Dec 2026)

Mock-ups https://claude.ai/artifact/KqyjeX47LrqrX54Jk9UCPM (Tim chose A, the library strip); round 3 after his
feedback on the live strip https://claude.ai/artifact/4Ckmfmzr8VxK2JsrPjJaAR (Tim: "both", with a switch). Code:
`src/library/myClasses.ts` and `src/library/MyClassesStrip.tsx`.

- A **My classes** strip sits at the top of the Resource library, under the heading and above the search bar (round 4,
  https://claude.ai/artifact/LAhGmnsAuBPCQTn3wgM8PU, Tim chose A; the page has no subtitle now), in the Shelves view, for the classes the teacher has for this
  school year in Settings › My classes (none for guest teachers). With no classes it is folded to one line with
  **Open Settings**; with classes it is open. **Fold away** is remembered in the browser (`mathsdock.myClassesFolded`).
- Two views, switched by **Table | Class tabs** and remembered (`mathsdock.myClassesView`, the tab in
  `mathsdock.myClassesTab`): the **Table** has a row per class, laid out like a class tab (the class pill, then the
  Silent starter and Booklet lesson side by side under small labels, no table lines), so the whole day shows at once,
  each with a **PDF ▾** menu; **Class tabs** show one class (the selected tab filled navy) with
  every PDF as its own button. Buttons sit beside the starter or lesson they open, in the library's own styles.
- Each class reads the same places Present saves (this browser's copy and the site's, the newer wins): one list call
  and at most two record reads a class, again each time Present closes. Nothing new is stored on the site and no one
  else can see it.
- **Silent starter**: the class's newest run and the starter Present opens on today (the next starter on a new day,
  the same one again on the day it was used). **Present** opens today's starter for the class; a button per starter
  opens that exact starter (today's navy, used ones grey). A run whose last starter was used on an earlier day is
  finished; then, or with no run, the newest run on the class's year shelf for that class (or every class) is offered
  as **New run**. PDFs: today's starter twice on A4, all the starters two a sheet, the answers, and **Go to the run in
  Silent starters ›**.
- **Booklet lesson**: the newest booklet the class saved a place on, its lesson and plan title and the side it stopped
  at ("of N" once Present saved the side count, `stopped.of`). **Present** opens that exact build at that side.
  **Next** opens the next plan lesson that has a booklet, in the same version or Main.
- Teaching from a **unit booklet** (NP14a): Present also saves the booklet section the class stopped in
  (`stopped.lesson`, "L3" from the "Lesson 3" badges) and the next section and its first side (`nextLesson`,
  `nextFrom`). The row reads "NP14a NP14.03 … · side 23 of 44" (L3 is the unit's lesson numbered 3), and **Next**
  opens the same booklet at the next lesson's first side. Its PDF menu lists the whole booklet first, then the lesson on
  its own; from a lesson booklet, the lesson first, then the whole unit booklet that holds it (its part).
- PDFs follow the teacher's pinned copy (Your version) where they chose one.
- The class's unit card on the shelves gets a blue chip, "9T · A7.04, side 6", beside any colleagues' grey chips.

## Teacher notes on both copies (third step)

- `src/library/present/teacherNotes.ts` reads each answers side's NCETM chips (its web links, named by the words
  inside each chip) and its Watch for / Ask band (the text in the misconception band of the footer, whose place
  matches `MISCONCEPTION` in `booklet-render.ts`; a unit test keeps the two in step).
- The band is read piece by piece (`packages/resource-core/src/teacher-notes-read.ts`): a smaller piece is a raised
  power, a larger one a maths letter, and the gaps between pieces say where the spaces are, so Present shows 10³,
  (*x* + 5)² and cm³ as printed, never "10 3" or "( x + 5) 2" (Tim, 16 Dec 2026). The note is kept as text marked
  `*x*` and `^{3}` and drawn with a raised power and the maths serif.
- Build check N34R (`teacherNoteProblems` in `teacher-notes.ts`): the booklet builders (build-booklet.mjs and
  build-unit.mjs in the project's a3-worksheets/tools folder) read every note back
  from the written answers PDF this same way and fail the build when it differs from what the source prints.
  `integration/teacher-notes-library.test.ts` runs the same check over every current Resource library booklet.
- On the pupil copy, Present draws those notes on screen where the answers copy prints them, at their printed size
  (8 pt), in the side panel's colours: green NCETM chip, orange Watch for box, grey Ask box (Tim, 29 Nov 2026). They
  are redrawn rather than cut from the answers page, so older builds printed in other colours match too. If the
  screen font sets the words a little wider than the PDF, they are eased down to fit the printed box.
- Each note in the "Teacher notes on this page" card has its own tick on the left (NCETM, Watch for, Ask); a tick
  covers that kind on every page and is remembered in the browser. T turns them all off, or all back on, and works
  from a tick box too.
- Chips are clickable on both copies, and the click area lies exactly over the chip. While the pen is out the chip
  takes ink, and a small green arrow at its end opens the link. An unticked NCETM chip leaves no link on the page.
- A link to a live tool (`/live-tools`) is a blue "Live tool" chip instead: always drawn, in Display too, and it opens
  the tool over the lesson rather than in a new tab (see [Live tools](LIVE-TOOLS.md#from-a-lesson)).
- On screen Present says pages, not sides, to match the page numbers printed in each footer (Tim, 29 Nov 2026).
- Booklets without notes (older builds) simply show none; no rebuild is needed.

## Feedback while looking or teaching

- The "Feedback on this booklet" card (folded until used): **Pin a comment**, then tap a spot on a side; each pin has
  its own box. **Send** posts one comment to the library feedback for that lesson (or unit booklet part), naming the
  build and each pin's side and place, through the library's own feedback route.
- In a lesson, N drops a quick-note flag on the side under the pointer (or the current side) and nothing else
  happens. Leaving Display with quick notes shows one line, "Send N notes as feedback?", with Send and Not now.
- Display has no feedback or version controls.

## Movable pen rail

- In Present the rail has a grip at the top (`AnnotationBar`'s optional `movable`). Drag it anywhere over the pages.
  While dragging only a dashed outline moves (no relayout, so no jerk); it has the upright shape the rail takes when
  let go. As soon as the outline touches a side (for the bottom, the moment the bottom of the pen tools touches it), it turns into a solid blue band along that side to show where the rail will dock (`dropPlace` in
  `railPlace.ts`; Tim, 29 Nov 2026).
  Along the top or bottom it is one horizontal bar of the same tools; pen pop-ups open below or above it, and with
  the bar at the bottom the Display dock moves to the top. Double-click the grip to put it back on the right; Enter on
  the grip moves it round the edges (right, bottom, left, top).
- A finger or stylus shows no pointer while it touches, so the eraser is drawn under it while it rubs out (Tim,
  30 Nov 2026; `EraserMark` in `AnnotationLayer.tsx`); a mouse keeps its eraser pointer.
- Pens and highlighters drag to a new place in their row (Tim, 30 Nov 2026; `movePen`); a finger holds one for a
  moment first, so a swipe still scrolls a crowded rail; Alt + arrows move the focused one a place. The chosen one stays chosen, a drag never picks a pen up, and the order is kept with the pens.
- One pen setup everywhere (Tim, 30 Nov 2026): the pens and highlighters, where the rail was left and the shapes'
  line are kept together (`SavedPens`: `rail`, `shapeLine`) on this device (`qb-pens`) and on the site behind staff
  sign-in (`/api/pens`, `scripts/cloudflare/pen-settings.mjs`), so Present and the Question Bank open the pen the
  same way on any computer. The older separate keys (`present-rail`, `qb-rail`, `qb-shape-pen`) are read once.
- Touch (Tim, 30 Nov 2026, laptop touch screen; `touchScroll.ts`): with the pen closed a finger scrolls the booklet
  as usual and two fingers pinch to zoom. While the pen draws, one finger draws, and two fingers scroll and pinch to zoom, as in OneNote; once a
  stylus is in use one finger scrolls too, except a touch that lands while the stylus is down or within 1.5 s of it (a resting palm).
  Momentum (Tim, 30 Nov): every scroll Present does itself glides on after a flick and slows to a stop (time constant 325 ms,
  read up to the lift, ignored after an 80 ms pause), as the browser's one-finger scroll does; fingers held still, a pinch, or reduced motion do
  not glide, and a new touch, stylus or wheel stops it, as does anything else moving the booklet (a page jump, zoom or the scroll bar). Touches are followed on the element they landed on, because the booklet
  redraws its pages while it scrolls and a replaced page's touches never reach the stage again; a finger outside the booklet is
  never half of a pinch, and a pinch never takes over a one-finger scroll the browser has already started.

Open questions answered with the recommended option unless Tim says otherwise: ink saved on the site behind staff
sign-in (built: reuses the private R2 bucket), private to each teacher, teacher notes on by default,
kept for the school year, spare working space later, older booklets work without rebuilds.

## Silent starters and the lesson that follows

Tim, 29 Nov 2026. A silent starter run (a library one-off with `starter: true`, docs/content/RESOURCE-LIBRARY.md)
opens in Present like a booklet: pen, zoom, overlays, thumbnails, class ink and feedback pins.

- It shows the run's `board` copy, one card a page, when it has one; the Pupil PDF button still downloads the print
  copy (two cards on each sheet).
- For a class it opens on that class's starter: the page it was on, again on the same day, or the next page on a
  later day (`starterPage` in `presentModel.ts`). Present already saves the page each class is on.
- **Lesson** (key L) on a starter opens the booklet this class last had open in Present (by the class's saved
  records here and on the site, `classNext`), at the page it was on. **Starter** (key S) on a booklet goes back.
  Both stay in the same Present window, so the class, Display, pen and overlay carry over. L only works with the pen
  down (it picks the line pen while drawing).
- A number on the run's library row opens Present at that starter's page (`?present=<id>&page=<n>`), and that starter
  becomes the class's starter for today.
- **Display ribbon (Tim, 3 Dec 2026, the calm version).** Display shows a navy ribbon down the right for every booklet
  and starter run (`DisplayRibbon.tsx`); the old white dock at the bottom is gone. Pupils see a large clock and the place:
  starter numbers 1 to 6 down the ribbon, page numbers for a lesson booklet, or for a unit booklet its parts (Start, each
  lesson read from the "Lesson N" badge at the top of its pages, End) with the current lesson's sides open underneath.
  The teacher's controls are borderless icons at 60% until the mouse is over them: Show answers (eye), Annotate, Lesson
  or Starter, and ⋯, which opens a small tray (Print for a starter; zoom and Fit for a booklet; Fold; Exit Display).
  Tap the clock to set it: Timer (the default every time, − and + a minute) or Stopwatch (counts up). Space starts and
  pauses it on release. Folded, the ribbon is a slim tab with the clock, the place and Show answers.
- **Ribbon tweaks (Tim, 4 Dec 2026).** The ribbon keeps one width whatever the clock does. Its right-hand column is
  the folded ribbon, so its buttons never move: Fold and Exit at the top; Annotate, Lesson or Starter, ⋯ and Show
  answers at the foot. The clock is set in place (option C from the mock-up): the Timer or Stopwatch word above it
  switches the two, tapping the clock starts or pauses it, and a faint − start reset + row under it brightens under the
  mouse. ⋯ opens a tray beside the ribbon with the coloured overlays, zoom and fit, and Print; a click anywhere else
  closes it, and a click on the page that closes it leaves no ink. Option A (a clock card beside the ribbon with quick
  times) is the fallback if C proves too busy.
- **Ribbon rethink (Tim, 6 Dec 2026; supersedes the clock and list parts above).** Mock-up:
  https://claude.ai/artifact/6jXumpFhCiHtBzpvm3jBvQ.
  - *Exit* sits alone at the very bottom of the right-hand column, after a 56 px gap with a thin line, with its word
    and a soft red edge, so a tap meant for Fold or Show answers never leaves Display. Fold is alone at the top. For 8
    seconds after leaving Display (Exit, Esc or leaving full screen), a "Back to Display" button at the top of Present
    returns to it on the same page, with the clock still running (`useDisplayClock.ts` keeps the clock in Present);
    any other way into Display starts afresh on a stopped 5-minute timer with no board clock. The clock is worked out
    from the computer's time, so it never drifts. In full screen the browser itself takes Esc to leave full screen, so
    there Esc leaves Display even with a card open; Back to Display undoes it.
  - *Clock*: the ribbon shows only the time. Tapping it opens the clock card beside the ribbon (closed by a click
    anywhere else or Esc): Timer | Stopwatch, quick lengths 1, 2, 5, 10, 20 and 50 minutes, − 1 min and + 1 min (1 to
    60 minutes; on a timer that has started they change the time left in place and it keeps running or stays
    paused, never taking the last minute away; Tim, 8 Dec 2026), Start/Pause (Again when time is up), Reset, "Put a big clock on the board" and "Chime when time is up"
    (off by default, kept on this computer). The timer always opens on 5 minutes. Space still starts and pauses.
  - *Big clock on the board*: one clock only. While it is on, the ribbon shows a small "Clock on the board" button in
    place of the time. The board clock is dragged by its six dots (kept inside the screen and remembered on this
    computer), tapping its time opens the card, and its cross takes it off. It is never printed and the pen never
    writes on it.
  - *Time up*: the clock turns red and the ribbon's edge (and the board clock's) pulses red five times; with reduced
    motion it stays red.
  - *Lesson and Page wheels* replace the lesson list with sides 1 to 8: the booklet's real page numbers (the number
    printed in each page's footer is its page in the file). Five fully rounded pills each, the middle one largest and
    the outer ones smaller and fainter, exactly the same sizes in both wheels; a lesson break is a line alone in the gap between two pills, and every gap is the same height so the
    wheels line up. The mouse wheel or a finger dragged up or down steps a wheel, and the page moves once it has
    settled for 0.3 s; a tap on a pill moves at once. The page wheel runs through the whole booklet, so the lesson wheel
    follows it; a lesson pill goes to that lesson's first page. A lesson booklet has only the Page wheel; a starter run
    keeps its starter numbers. Folded, the ribbon keeps the page number with the lesson above it, and a tap opens the
    wheels beside the ribbon. The wide ribbon is at least 212 px so the two 64 px wheels fit at 1366 × 768.
- **Starter board (Tim, 2 Dec 2026).** In Display a starter run shows the Starter tool's board look: the card fitted
  to the screen height (Fit page), and a navy strip on the right (`StarterStrip.tsx`) with the timer (space starts and
  pauses), the starter numbers, Starter n of 6, Annotate, Lesson, Print (this starter twice on A4) and Show answers. The
  Display dock is not shown, so nothing sits over the card. The A5 card is narrower than 16:9, so on a 1920 × 1080
  screen it is about 1490 × 1050 pixels with or without the strip. The strip folds to a slim tab with the timer
  (kept on this device as `present-starter-strip`). The pen rail keeps its saved place, and ink is saved per class and
  per starter as on booklet pages.
  Tim, 3 Dec 2026: the board shows one starter at a time and never scrolls (the numbers, arrows and keys change
  starter), and the timer row is − Start/Pause Reset + with no minutes label (the clock shows the length).

## Model board (I do, We do, whiteboards)

A lesson's source file (the library file with role `source`, the lesson's `x.json`) may carry a
top-level `launches` list beside `booklet`. Each launch names the first question of a skill's Your
turn (`lesson`, `section`, `card`) and holds 1 to 10 `youDo` cards: normal booklet cards with the
question's form, new numbers and hidden answers (the whiteboard questions). `iDo` and `weDo` are still
in the schema but the board no longer shows them. The printed booklet never reads `launches`, so PDFs
and Word files are unchanged (`packages/resource-core/src/booklet-launch.ts`, `booklet-model.ts`).

Tim's design (6 Dec 2026): the board ties into the booklet's own Worked example (I do) and Our turn
(We do), and the whiteboards are the You do.

- **Way in.** Present puts a navy outlined "Model" button on the heading row of the Worked example
  and the Our turn of the launched question's stage: its own section when it is a worked one, otherwise
  the nearest worked section before it, passing over that stage's First steps, Your turn, multiple choice
  and mistake sections (10 Dec 2026, GM8.12); a stage's end banner, a start banner on a section that is
  not worked, a Check in or a Challenge stops the search (`modelSection`), from `renderBooklet`'s card places. Only when the PDF has as many sides as
  the lesson; hidden in print. From Our turn the worked example opens in full beside it.
- **Size and layout** (Tim, 15 Dec 2026). The board spends the screen on the drawings: a 6 px grey rim,
  a thin white page margin and a 14 px gap between the cards. Zoom 1 fits each drawing to its card and
  the card never scrolls then, so no scroll bar can come and go (the room is measured from the card's
  wrap, rounded down; fitting to the body's own box once looped on screens with display scaling).
  Cards sit side by side unless one above the other shows the smaller drawing at least 10% bigger
  (`chooseRows`, `src/library/present/modelLayout.ts`): page-wide worked examples then stack, each card
  as tall as its drawing needs, at one scale like the page, with its heading and step buttons on one
  line. Beside the Working paper the cards always sit side by side. Handwriting space in a drawing is
  never cropped.
- **Layout** (Tim, 9 Dec 2026; see "Getting around" below). Two equal cards, content at the top, and no
  heading or buttons above them: each card names itself. The board always opens in Display, and the ribbon
  holds its controls. Model and Whiteboards are two ticks indented under the lesson code; at least one stays
  on. Model alone: the Worked example beside Our turn. Both: a Worked example | Our turn switch on the
  left card beside "Whiteboard · like Q1 · n of 10" (whiteboard icon, never a question number).
  Whiteboards alone: the whiteboard beside a squared **Working** card (centimetre squares, 1 cm on the maths tools' ruler at any zoom, on a 170 mm wide paper,
  endless downwards: always a screen of fresh squares below the lowest ink and as far as anyone scrolled;
  − and + and a pinch zoom it; its ink is in the paper's units). The launched question carries a navy
  "Whiteboards" button on its heading that opens the whiteboards alone. Back in the ribbon returns to the
  page the board opened from.
- **The booklet's own layout** (Tim, 7 Dec 2026, the rule for every lesson): each card is drawn exactly as
  it prints, steps, graph, table and answer in their printed places. The booklet's layout is condensed to
  fit, and pupils follow along because they know where things are. Never move or re-flow a card's parts
  for the board. Zoom 1 fits the whole card in its space.
- **Steps.** Every frame is the card drawn by the booklet renderer in the pupil copy, so nothing moves
  under the ink. A worked example opens blank: its points and dashed steps come off the graph, its ratio
  table cells are hidden, its scaling arrows are left off (`quietScaling`) and a bold written answer
  ("**Gradient = 3**") reads "Gradient =" until the last step. Our turn and the whiteboards open as
  printed and fill a row of hidden cells each step, then write the answer in (`given`). The card's own
  numbered steps light in place (`lightSteps`: later steps grey, the step now highlighted). Step back / Next
  step (Show next on a whiteboard) and dots are pinned to the bottom of each card. Space and the left and
  right arrows step the card last used.
- **Unit booklets** (Tim, 8 Dec 2026): presenting a unit booklet shows the Model boards of every lesson of its
  unit that has launches. A unit booklet has no source of its own, so Present reads its lessons' current sources
  and finds each lesson's sides in the unit PDF by the first printed words of its Worked example, Our turn and
  launched question (`unitLaunches.ts`): at least two must be found, each on one page, all the same distance in.
  A unit printed from another version of a lesson gets no Model buttons for that lesson. Ink keys use
  `L<lesson number × 5 + launch>`, so a lesson gaining launches never moves another lesson's ink; whiteboards-only
  launches use `L<1000 + lesson number × 60 + launch>` (`unitInk`), and the lesson's place is found from its own
  launches first, since check in and retrieval questions can repeat elsewhere in the unit.
- **Whiteboards on every engine question** (Tim, 12 Dec 2026): a launch with `whiteboards: true` is one the build
  added to an engine-made question (`engine-boards.ts`, docs/content/QUESTION-ENGINE.md). Its question carries the
  navy "Whiteboards" button and its board offers Easier, Harder, Another one and, where the family has help levels,
  Less help (docs/content/QUESTION-ENGINE.md "Levels on a Model board"); it puts no Model button anywhere
  (`launchSpots` gives it no `model`), so the worked section's Model still opens the skill's own launch. The library's
  Model board count leaves these out.
- **Parts and working lines** (Tim, 8 Dec 2026, every lesson): in print order. A worked example's
  opening text up to the one that asks is the question; every later text line is working, left off the
  drawing until its step, and a part's working comes back part by part; the last line is the answer
  (red). A question's answers (in parts, answer frames with blanks, working spaces, choices, and
  diagrams drawn only on the answers copy) are written in one item a step, drawn from the answers copy,
  which has the pupil copy's layout, so nothing moves (`hide` / `show` on a frame, marked groups
  `data-item`). Steps light by stage order except the gradient method's four.
- **Colour** (screen only, always on since Tim, 9 Dec 2026; no Colour button): the marks a step added are painted
  (`src/library/present/modelColour.ts`, by comparing frames): points pink, right blue, up green, x
  column blue, y column green, scaling pink, answer red.
- **Tall cards** scroll inside the card with a white fade at the top or bottom; − and + zoom buttons
  (0.4 to 2, 1 fits the whole card) appear when a card needs scrolling or is zoomed. Each card's ink is in
  the card's own units, so it scrolls and zooms with the question.
- **The pen writes anywhere on the board** (Tim, 8 Dec 2026): a stroke belongs where it starts. Started on
  a card's question it is the card's ink; started anywhere else (gaps, headings, round the sheet) it is the
  board's ink, drawn over everything in a board 1600 units wide, and kept for the board as it is (the two
  cards, or the whiteboard showing). Buttons stay pressable with the pen out. To rub out board ink that runs
  over a card, start the eraser off the card (or use Select).
- Ink is class ink under keys `<build>|L<n>e` (worked example), `L<n>o` (Our turn), `L<n>y1..y10`, and the
  board's `L<n>b` (two cards) and `L<n>by1..by10` (with that whiteboard); the Working paper beside whiteboard n is
  `L<n>w1..w10`, and the board's own ink with the whiteboard and its paper `L<n>bw1..bw10`; the ink Worker accepts
  them. While the board is open, the pen bar's Clear clears the cards on the board;
  Clear all clears sides and board cards. Escape puts the pen away, then closes the board (Display stays).

### Construction tools (Tim, 12 Dec 2026)

A construction drawn with the Construction tool steps the way a pupil draws it, and the maths tools draw each step.

- **Stepping**: the drawing is marked part by part (`renderSvg(…, { marks: true })` in construction-core: `data-part`
  on every arc, line, point and label, and `data-cframe` giving the drawing's frame). `modelCard` (booklet-model.ts)
  adds one frame per step from `toolSteps()` (construction-core `tool-moves.ts`): arcs grouped by centre and radius in
  drawing order, then the lines, then the marked points. A worked example's construction (`worked: true`) builds from
  nothing; an Our turn writes the answers copy's construction in. Frames hide parts with keys `<item>#<part>`.
  The step text lights with the frame (the "compasses" or "radius" step lights with the first arcs).
- **The tools**: between two frames the ruler, compasses and a pencil do what the step needs
  (`src/library/present/constructionTools.ts`, drawn by `ToolsOverlay.tsx` over the board in Present's own
  element): the ruler is laid with 0 on the centre and the compasses opened against it to the width (with a cm
  label), each arc is swung with the needle on its centre, the compasses always upright (turned over as the pen's
  flip does), the ruler laid through a line's ends and the pencil drawn along it, and points marked. The ruler slides
  off the drawing after setting the width and after the last step, so the construction shows. Everything is at the
  drawing's size on screen. Screen only: nothing reaches ink, prints or exports.
- **One compasses drawing** (Tim, 14 Dec 2026): the animated compasses are the toolbar's own (`CompassesBody` in
  MathsTools.tsx), so they never change type when a step hands them to the pen. After the last step both the ruler
  and the compasses slide off the drawing. Closing the board (leaving Model) puts the pen's ruler and compasses back
  as they were before its first animated step (`toolsBeforeBoard`), so nothing the steps brought out stays behind.
- **After a step** the tools stay put by default: with the pen out they become the pen's own ruler and compasses
  (drag them, draw with them), otherwise they stay over the board until the next step. Settings > Preferences >
  Present: "Construction tools after each step" Stay put / Hide, and "Tool speed" Normal / Slow / No motion
  (`modelTools`). Step back never animates; the system's reduce-motion setting means No motion. Next step during a
  step carries on from where the tools are.
- **Tools ready** on a whiteboard with a construction sets the compasses to the first width against the ruler and
  turns them to the first arc, then leaves the drawing to the teacher.
- Arc style (one long arc or two short ones) comes from the drawing; GM8 is moving to one long arc (Tim, 12 Dec).
- **One tool, belonging to the step** (Tim, 19 Dec 2026; review https://claude.ai/artifact/VmyRAR4Mo8uuj5byp11RZy):
  - *One look*: the compasses carry a radius tag beside the swing handle (`compassesTagAt`, `RadiusTag`) while a step
    plays and in the teacher's hand, everywhere the pen's compasses are used, in the same place, so nothing jumps at
    the hand-over; only the handles appear, fading in (`.qb-tool-handle`). The nib is the colour it draws.
  - *Held inside the card*: a step's tools are clipped to the card they work on, and the ruler is laid (and slid
    along the line) so as much of it as possible stays inside the card (`rulerOverflow`).
  - *Pen up or down*: after a step the tools are always the pen's own (`useBoardTools().handed`). With the pen down,
    Present shows just the ruler and compasses on the board: they move, turn and open, and the swing handle ("Pick up
    the pen to draw an arc") picks the pen up, since an arc is ink.
  - *Put away by the steps*: stepping back on a construction, another card or whiteboard and closing the board put
    back the teacher's own tools from before the first step (`toolsBeforeSteps`, `toolsBeforeBoard`).
  - *Rail*: while a step plays the rail shows the ruler and compasses out; pressing one ends the step at once and puts
    that tool away. **Put tools away** on the rail puts the ruler, protractor and compasses away together.
  - *By hand, the animation's way*: the compasses' needle snaps to a Model drawing's marked points and the ruler's 0
    within 3 mm; with the needle on the ruler's 0 the pencil lies along the ruler's edge when opened near it.
- The Model card's drawing keeps one `dangerouslySetInnerHTML` object per frame: a new object each render made React
  set the HTML again, wiping the step lighting on every frame of a tool step and whenever the pen opened.

## Getting around (Tim, 9 Dec 2026)

One way round every level of Present, Display, the Model board and the Live board. Plan, audit and the clickable
A7.03 prototype Tim agreed: https://claude.ai/artifact/PYD45aLJtqNm9RNyqS2Tvb.

- **The ribbon is home.** Its top names the lesson (`A7.03`; `A7b` for a unit booklet; a live tool's name on the
  Live tools page). No "You are here" label, no page crumb (the wheel has it) and no explanatory text.
- **Wheels** are labelled PAGE and LESSON; "Page n of N" under them is gone. While a board is open they rest (hidden),
  and nothing below the board moves.
- **Back** is in the ribbon's right-hand column just above the pen, the same shape as Exit with a white edge
  ("Back", full name "Back to page n"). It goes up exactly one level, to the page the board opened from; Escape with
  the pen down does the same. Card feet say **Step back**, so "Back" means one thing.
- **Exit** stays alone at the ribbon's foot and leaves Display altogether, closing any board.
- **Boards open in Display.** A Model, Whiteboards or Live tool button pressed outside Display enters Display first.
- **No "Back to Display" offer** after leaving: the Display button is beside where it was. Display pressed within 8
  seconds of leaving keeps the clock as it was.
- **One name.** Full screen is "Display" everywhere (the Live tools page button too). Display from the Live tools
  page has one level, so it has Exit and no Back.

## Checks

`npx playwright test --project=library` runs `e2e/present.spec.ts` with made-up three-side PDFs; unit tests are in
`src/library/present/*.test.ts`; the site store's tests are in `scripts/cloudflare/site-worker.test.mjs`.
