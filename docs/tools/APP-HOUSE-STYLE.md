# MathsDock app house style

The look of the website itself: its bars, buttons, text and icons. It does not cover diagrams,
worksheets, booklets or anything that is exported or printed. Those keep their own fonts, colours
and sizes, and nothing here may change a diagram, an export, a saved file or a print size.

Agreed with Tim on 15 November 2026. It is being built in small steps, and each section below says
whether it is in the site yet. Implementation, merge and website release are separate stages.

## What it is for

- The content is the point. The diagram, question or sheet gets the space, and controls stay quiet.
- The site is usually used at 1920 × 1080, so design and measure for that first. A portrait
  monitor (1080 × 1920) comes second, then narrower windows and phones.
- Keep the warm background: the page colour, with soft blue behind the work. Never flat grey.
- Things sit in the same obvious place on every page.

## Named values (in the site)

Every value lives in `src/site/house-style.css` as a custom property. Use the name, not the number,
in new or changed styles, and move old styles over as each area is rebuilt. Until then the older
names in `src/site/site.css` (`--ink`, `--line`, `--blue-soft` and the rest) still style the areas
that have not moved, and the two sets are not yet the same values. Do not add to the older set.

| Use | Names |
| --- | --- |
| Words | `--md-ink`, `--md-ink-2` (secondary), `--md-ink-3` (hints) |
| Surfaces | `--md-page`, `--md-stage` (soft blue behind the work), `--md-paper`, `--md-line`, `--md-line-strong` |
| Brand | `--md-navy`, `--md-blue`, `--md-blue-soft` |
| Meaning | `--md-green` (done), `--md-amber` (check), `--md-red` (error), `--md-pink` (teacher only) |
| App bar | `--md-bar`, `--md-bar-ink`, `--md-bar-ink-2`, `--md-bar-accent`, `--md-bar-height` (44 px) |
| Text sizes | `--md-text-2xs` 11 (key hints only), `--md-text-xs` 12, `--md-text-sm` 13, `--md-text-md` 14, `--md-text-lg` 18, `--md-text-xl` 20 |
| Controls | `--md-control` (32 px high), `--md-radius` (6 px), `--md-radius-card` (8 px), `--md-radius-key` (4 px, key hints), `--md-radius-pill` (chips), `--md-shadow-pop` (a panel that opens over the page) |

Pink means one thing: the teacher's view, with hidden answers showing. Do not use it for anything else.

## Font (in the site)

The interface uses Inter, shipped with the site as the family "MathsDock UI" (`--md-font`).
`src/assets/fonts/README.md` records the files. Diagrams keep STIX Two.

## Icons (in the site)

`src/site/MathsDockIcons.tsx` is the MathsDock icon bank: one icon for each page, each diagram tool
and the maths actions that general icon sets lack.

- 24 × 24 grid, 2 px line, round ends and joins, so they sit beside Lucide icons. Lucide stays for
  general actions such as undo, copy and download.
- Each icon draws its diagram in the text colour and one part, the maths idea, in the accent colour
  (`--md-icon-accent`, blue by default, pale blue on the navy bar).
- A selected or current item is one colour all over.
- Always show an icon with its label. An icon is never the only name for something.
- A new tool gets a new icon in the same style, added to the bank and to `src/site/registry.ts`.

## App bar (in the site)

One navy bar, 44 px high, on every page: the logo, then the seven pages. The current page is white
with a white underline. Up to 1,200 px wide the links lose their icons (seven names with icons
need about 1,185 px, and an upright monitor is 1,080 px wide), below about 1,010 px they fold
onto a second line, and on a phone they sit behind the Menu button. A page added to the bar needs
this width checked again: `editor-frame.spec.ts` fails if a 1,080 px window scrolls sideways.
**Settings** sits at the right end of the bar, after the pages and last in the keyboard order ([SETTINGS-PAGE.md](SETTINGS-PAGE.md)).
It shows its name from 1,600 px wide; narrower, it is the one item on the bar shown as its icon alone (its name stays as
the tooltip and for screen readers), because the pages need the room. The page links drop their icons up to 1,480 px
and fold onto a second line below about 1,150 px (between 621 and 680 px wide Settings can take a third line). On a phone Settings is the last item in the Menu. `e2e/settings.spec.ts`
fails if Settings makes the bar scroll sideways or adds a row at the widths it checks.

## Moving between tools (in the site)

A diagram tool's page heading is "Diagram builder ›" and then the tool's name. The name is a button
that opens the tool switcher (`src/site/ToolSwitcher.tsx`): a search by tool or teaching topic,
the teacher's favourite tools, and every tool grouped by strand. There is no row of tool links.

- The strands are the four of the school's scheme of learning: Number and proportion, Algebra,
  Geometry and measure, Statistics and probability (`src/site/toolCatalogue.ts`), one column each
  in that order. Graph tools are Algebra. The Diagram builder page uses the same four.
- `PageHeading` adds the switcher by itself on every registered tool's page. A tool does nothing.
- The switcher's code, styles and search words load with a tool's page (`toolPage` in
  `src/site/toolPage.ts`), not with the site's first load. If they cannot be fetched the page
  still opens with a plain heading.
- Up and down arrows move through the tools, Enter opens one, and Escape closes the switcher and
  returns focus to the name. While searching, Enter opens the first tool found.
- While the switcher is open its keys are its own: none reaches the editor behind it, so arrows,
  Delete and Escape never change the diagram.
- The open switcher sits above the editor and below the app bar.
- The star beside the name adds the tool to favourites. Favourites are kept in the browser and
  shared with the Diagram builder page (`src/site/favouriteTools.ts`).
- Clicking the tool's name no longer moves focus harmlessly, so browser tests that need a neutral
  click use `clickAway` from `e2e/tool-switcher.ts`, and move between tools with `switchTool`.

**The same finder on the Diagram builder page** (Tim's choice, 17 November 2026). A click in the
page's search box, the `/` key, typing in the box or the down arrow drops the finder down under it:
the favourites line and every tool in the four strand columns. Tab into the box does not open it,
so the keyboard's way through the page is not through every tool. What the finder holds is one
component (`src/site/ToolFinder.tsx`), and its keys and the ways it closes are shared too
(`src/site/toolFinderBehaviour.ts`), so it looks and works the same in both places.

- The page's search box is the finder's search box. There is no second box, and one search cuts
  down the finder and the pictures behind it together. The page says how many tools were found
  once, in its own status line.
- The arrows move through the tools and Enter opens the first tool found, as in a tool. Tab passes
  the finder by (its links are reached with the arrows), so Tab still goes from the box to Clear
  search and the views. A screen reader hears how to use the finder when it opens.
- The finder always has every strand. The strand buttons choose which pictures the page shows.
- Escape closes the finder and keeps the search and the focus, so the pictures behind are the ones
  the search found. A click elsewhere, Tab out of it, or choosing a tool closes it too. Clear
  search empties the box and puts the focus back in it.
- Pictures, Compact, Topics, the strand buttons, Favourite tools and House style are unchanged.
- Tests: `e2e/tool-switcher.spec.ts`. A test that fills the search box and then clicks a picture
  closes the finder first (Escape).

## The editor frame

On a screen window at least 768 px wide and 800 px high a diagram tool fills the window under the
app bar and the page itself does not scroll (`src/site/editor-frame.css`):

- The card with the diagram and the settings column share the height the heading leaves.
- Inside the card, the bars keep their own height and the diagram's stage takes all the rest.
- The settings column scrolls on its own.
- The foot strip sits straight under the stage (see below).
- If a tool's own rows under the diagram leave the stage less than 280 px, the card scrolls
  instead of squeezing the diagram.
- From 1,500 px wide the tool's name and its one-line description share a row.

Narrower or shorter windows, and print, keep the stacked page that scrolls, with the stage heights
each tool had before.

### A tall window

On a tall window, such as a portrait monitor (at least 1,000 px wide and 1,200 px high, and no
wider than four fifths of its height), the settings go underneath the work so that the diagram
keeps the full width:

- The card with the diagram takes two thirds of the height, whatever the settings hold, so
  nothing done in the settings resizes the diagram.
- The settings sit under it in three columns, each read from top to bottom. A settings card is
  never split between two columns. The browser balances the columns, so a card can change column
  when another grows.
- Settings longer than the last third scroll underneath the card. The card stays where it is, so
  the diagram is in view while a setting changes. The scroll bar sits at the window's edge and
  takes no width from the diagram.
- The action bar has the whole width, so it keeps its words for longer (see The action bar).

A tool needs nothing of its own for this. Its settings cards must be direct children of
`.inspector-stack`. The Graph tool and Ratio tables keep theirs inside groups that have no box of
their own, and `editor-frame.css` names those two groups. Script that scrolls the settings must
scroll `.workspace` as well, because that is what scrolls on a tall window.

A new tool gets the frame by using the shared shell (`.booklet-editor`, `.workspace`,
`.editor-card`, `.inspector-stack`), giving the element that scrolls the diagram the class
`editor-stage` as a direct child of the card, and putting an `EditorFoot` straight after it. A tool
that fits its diagram in script must measure the stage element, not the window.

The frame changes screen furniture only. Preview zoom still never changes print size.

## The foot strip

Every diagram tool has one strip straight under its stage (`EditorFoot` in
`src/site/EditorFoot.tsx`, styled by `src/site/editor-foot.css`, 36 px high as `--md-foot-strip`
when it fits on one row). It replaces the preview bar above the diagram, the hint banner under it
and the separate status line. From the left:

- **Zoom.** Minus, the "Preview zoom" list and plus. Fit says the size the diagram is drawn at
  ("Fit · 245%"), and the steps start from that size. The list keeps one width, so nothing beside
  it moves when the zoom changes.
- **Actual size.** Shows the diagram at 100%, its print size; pressing it again returns to Fit.
- **The print size.** "Prints at 12.00 × 8.50 cm, whatever the zoom" (`ResourceSize`).
- **View-only switches.** Editing guides, the number line's "Finish drawing". Anything that
  changes the resource belongs in the settings, and the answers switch is in the action bar.
- **The note, at the right.** The tool's hint (`EditorHint`) or its drawing prompt ("Choose the
  other endpoint") at the far right, and the latest message ("Image copied", a failed copy, a
  protected draft) beside it. Room is kept for the message, so when one arrives the hint does not
  move. Neither hides the other.

The strip's height follows the width of the card, not what the note says. Room is always kept
for a message and for a hint of up to two lines, so a message arriving, or a drawing prompt taking
the tip's place, does not resize the diagram. Text is never cut off: a rare longer message grows
the strip.

- A card at least 1,500 px wide (a 1920 px window) keeps everything on one row.
- From 700 to 1,499 px the note always has a row of its own under the controls.
- Under 700 px the message has its own line above the hint, and the controls wrap.
- Under 1,200 px the print size drops ", whatever the zoom".

Touch screens and windows under 768 px get 44 px controls. On a window too short for the editor
frame the stage is sized so that the strip still ends inside the window; rows a tool keeps
under it follow on. The Graph tool still
shows its messages in its own toast.

The strip is in the page in the same place it is drawn, straight after the stage, so the
keyboard and screen readers meet it in the order the eye does. Rows a tool keeps under its diagram
(an entry grid, a cuboid's notes, a pending note) follow the strip. A tool passes its message as
`status` and never draws a status line of its own. The "Edit settings" jump for keyboards follows
the action bar, so one press still skips the diagram; it shows over the corner of the stage, so
nothing moves when it appears.

## The action bar

The bar above the diagram is the same in every tool (`EditorToolbar`). From the left: Undo, Redo,
**Examples**, **Start again**. At the right: the answers switch where a tool has hidden answers,
then Copy image, Copy for Word, **Download** and **File**.

- **Examples** opens the "Start from an example" gallery. It used to be a wide button at the top
  of the settings column, which now starts with the tool's own settings.
- **Start again** is the reset. In a tool on the honest answer model (below) it happens at once and a notice
  under Undo says "Started again." with **Undo**; tools not yet moved over still ask first.
- **Download** holds what leaves as a picture: SVG, PNG, PDF and, where a tool has them, the
  answers copies and the ZIP of both. **File** holds the editable file: Title and note, Worked
  notes, Save, Open, Copy editable link, Keyboard shortcuts, and the first-time Word setup. `diagramFileMenu`
  (`src/site/fileMenu.ts`) decides which menu lists an item; a tool passes one list.
- Where the bar would not fit on one row it gives up room in two steps. First Examples and Start
  again show their icons only: up to 1,279 px wide in every tool, and up to 1,500 px in a tool
  with an answers switch. Then the copy, Download and File buttons show their words only: up to
  1,180 px, and up to 1,365 px in a tool with an answers switch. On a tall window, where the bar
  has the whole width, only a tool with an answers switch gives up room: icons only up to
  1,172 px wide, words only up to 1,037 px.
- On a phone the four buttons at the right sit two by two.
- The two copy buttons explain themselves on hover: Copy image is "a picture for slides or the
  board", Copy for Word "pastes into Word at the real print size".
- A new message from a copy, download or file (the one the foot strip shows) is also repeated for
  a moment just under the copy buttons, where the teacher is looking (`StatusFlash` in
  `EditorFoot.tsx`). It is for the eye only; the foot strip keeps the message and announces it.
- **Keyboard shortcuts.** Pressing ? outside a text field, or choosing Keyboard shortcuts in the
  File menu, opens one small card listing the keys every editor shares (`ShortcutsCard`, mounted
  by `EditorToolbar`): undo and redo, Delete, arrow nudges, Tab, Enter and Escape.

## Diagram targets

Every part of a diagram that a click reaches gets a soft blue highlight and a pointer cursor on
hover (`.pt-hit` in `probability-tree.css`, shared by the tools that use the `pt-` classes); a
target that is a hidden answer keeps a pink tint. Like handles and focus rings, it is never part
of an export.

### What pupils see, and the options box (pilot: probability trees, 21 Nov 2026)

One vocabulary for every label on a diagram (`src/editor-kit/visibility.ts`): **Show** prints the
value, **Pupil space** (saved as `hidden`) leaves a space and the answers copy shows the value, and
**Leave out** (saved as `omit`) prints nothing in either copy but keeps the value. "Answer line"
stays the builders' word for the line after a question.

- A click on a label opens the small options box beside it (`src/site/OptionsBox.tsx`): the What
  pupils see switch (`VisibilitySwitch`), the label's text and the object's own actions. It is
  live (no Apply or Cancel), one box at a time, never over its label, inside the window, and
  closes on Escape or a press elsewhere. This replaces the 14 Nov "no floating editors" rule for
  small boxes; a large floating form with Apply and Cancel is still out.
- The box opens with the cursor in its text field, text selected: typing replaces the value (typing first, 21 Nov
  2026). Escape undoes typing, then closes the box. No single-letter shortcuts in the box.
- A double-click on a label toggles a pupil space.
- A "What pupils see" card sets a whole kind at once, shows Mixed when labels differ, counts the
  pupil spaces and offers "Clear pupil spaces" (never "Show all", which reads like "Show answers").
- Card help sits behind a (?) beside the heading (`CardHeading` in `src/site/CardHelp.tsx`), and a
  number setting with a few sensible values is a − / + stepper (`NumberStepper`).
- Targets say what they are to a screen reader ("Edit probability for Red, Blue, pupil space"),
  and use `touch-action: manipulation` and no text selection, so a double-tap on a board neither
  zooms nor selects. Tools move to this pattern one group at a time; until then the U21 rule (the
  selected object's card comes first) still applies to them.
- The shared parts live in `src/site/LabelTargets.tsx` (`LabelHit`, `TypingField`, `QuickTip`, `StateTag`,
  `PupilSpaceHint`) and `src/site/labelTargetHooks.ts` (`useQuickTip`, `useTargetReach`, `useCoarsePointer`).
  A tool on the pattern drops its Hide ticks, its "Selected …" card and its Show all button.
- On the pattern (22 Nov 2026, wave 1a): probability, frequency and factor trees, sample space diagrams and
  two-way tables. Tables keep their entries grid under the drawing for typing many cells in a row.
- Wave 1b (22 Nov 2026): spinners, dice and bags; function machines; the bubble method; written methods. A written
  method's small digits live in its row's options box, with their own What pupils see.
- Wave 1c (22 Nov 2026): algebra tiles; angle diagrams; area and perimeter; geometry figures. The geometry tools keep
  their five label states and read them as three (`src/editor-kit/houseLabelVisibility.ts`): a given value or a
  letter is Show; hidden or an answer line is Pupil space (a tick in the box picks the answer line); blank is Leave
  out, with what was typed kept. A function machine box left out keeps its outline (Tim, 22 Nov 2026), so an open
  "make your own machine" task still has its box.
- Wave 1d (22 Nov 2026): 3D solids; plans and elevations; nets; constructions and loci. Solids list their solids
  and lines in a card, since they have no click target. An elevations panel is a click target: Pupil space leaves
  an empty grid for pupils, Leave out an empty grid on both copies. Nets: a face, its letter and its mark each have
  their own switch in the face's box, and double-click makes the face a pupil space (pupils draw it). Constructions:
  double-click a point for a pupil space on its label; points, lines and constructions keep their Answer tick
  (answers copy only), which is a different thing from a label's pupil space. The MCP interchange does not take
  Leave out yet for these tools (a follow-up, with a service redeploy).

### Folding cards and the scroll fade (Tim, 22 Nov 2026)

- Every card in a one-column settings stack folds. The main cards (What pupils see, Branches) use
  `FoldCard defaultOpen` and start open; rarer groups start folded. A folded card shows a one-line summary
  ("4 pupil spaces", "2 stages · 6 branches"). The browser remembers each teacher's choice.
- A longer list pushes the cards below it down; the drawing zooms to fit and its print size never changes.
- The stack scrolls on its own. `useMoreBelow` (`src/site/useMoreBelow.ts`) sets `data-more` while there is
  more below, and the kit draws a soft fade at the foot of the column.
- Settings stay on the right, as in Office, Material, Carbon and Figma: the left is for moving between things,
  the right for the properties of what is open (Tim, 22 Nov 2026).

## The answers switch

A tool with hidden answers has one switch in the action bar, before the copy buttons. It reads
"Show answers" in every tool (`AnswerPreviewToggle` and `AnswerCopyToggle` in
`src/site/AnswerPreviewToggle.tsx`, styled by `answer-switch.css`). The Worksheet and Booklet
builders use the same switch, without the label.

- Off, it is a plain grey switch.
- On, the switch and its words turn pink, and a small pink label appears over the top corner of
  the diagram: "Teacher view: answers showing", then what a download will hold. A teacher preview
  says "Screen only: downloads keep the pupil version." A teacher copy says "Downloads show the
  answers too."
- The label lies over the stage and lets clicks through, so nothing moves when it appears. It is
  never part of an export.
- The switch's full name for screen readers still says which kind it is ("Teacher preview: show
  answers" or "Teacher copy: show answers"). It read "Show hidden answers" until 21 Nov 2026,
  when the usability review settled on the words Show / Pupil space / Leave out.

A tool passes its switch to `EditorToolbar` as `answers`. In a tool on the honest answer model (below) the switch
changes only the screen and the copy buttons, the status line says which copy is showing, and the corner label is
hidden; Triangles and Expanding and factorising moved from the preview switch to the copy switch then.

## The honest answer model (campaign change 1, 22 Dec 2026)

One answer model in every diagram tool, so the screen always says what a download will hold. Built once in the
shared shell; a tool adopts it with a few lines. Pink is teacher only; red #cc0000 is the answers copy only.

- **Status line** (`CopyStatus` in `src/site/CopyStatus.tsx`, in place of `ResourceSize` in the foot strip): "Pupil
  copy · 2 pupil spaces (1 with answer) · Prints at 12.00 × 8.42 cm". With Show answers on it is pink, "Teacher copy ·
  answers showing". A pupil space with no saved answer raises an amber flag, "1 pupil space has no answer saved",
  with **Add one**, which opens that space's options box (`openFirstMissingAnswer`). It never fills anything in. A tool
  that cannot save answers passes `noAnswerModel` ("answers are not saved here") and gets no flag. With the status line
  the foot strip's note always has a row of its own, so the flag never resizes the diagram, and the pink corner chip
  of Show answers is hidden (the line says it).
- **Count** (`src/site/pupilSpaces.ts`): `countPupilSpaces(items, isSpace, hasAnswer)` returns `{ spaces, answered }`.
  A pupil space is what What pupils see calls one (saved `hidden`, or an answer line in the geometry tools); blanks a
  tool prints for pupils by default are not counted. Triangles also count a letter such as x with a saved answer.
- **Ghost**: every pupil space on the drawing wears a pink dashed, teacher-only box (`pupilSpaceGhost(space, answered)`
  gives the class `md-ghost`, plus `md-ghost-missing` and `data-missing-answer` in amber when no answer is saved).
  `LabelHit` does this by itself (its `answered` defaults to "the text is not empty"); other targets add the class.
  SVG targets (a triangle's angle wedge) get a dashed stroke. Like handles, it is never part of an export.
- **Download menu**: `diagramFileMenu` with `answers: { svg, png, pdf, note }` lays the menu out as "Which copy?":
  **Pupil copy** (SVG, PNG, PDF), **Answers copy** in red marked ANSWERS, and **Both (ZIP)**. The items keep their
  names for screen readers and tests ("Download SVG", "Download answers SVG", "Download pupil and answers (ZIP)").
  With `answers` the plain items are always the pupil copy, whatever the screen shows; `note` (from
  `answersCopyNote`) says when the answers copy would match the pupil copy. Copy image and Copy for Word copy what
  the screen shows. A tool without `answers` keeps the old flat menu until it adopts.
- **Answers copy colour**: red #cc0000 in every copy, the ZIP too: the `forView(e, "answer", true)` family passes
  `mark`, the others render their answer view.
- **Undo, not "Are you sure?"**: loading an example and Start again commit at once. Name the step
  `exampleStep(title)` ("use example …") or `stepName("Reset …?")`; `isNoticeStep` marks both, and the action bar shows
  "✓ Example loaded: Missing hypotenuse. Undo" or "✓ Started again. Undo" over the top corner of the stage. Opening a
  file or a link still shows its preview first. Every example card says **Use this example** (Tim, 14 Nov 2026).
- **Words**: What pupils see is always Show / Pupil space / Leave out (NUM-24); a variant says so in brackets
  ("Pupil space (no answer)").

Bar model, Venn, charts, constructions, maps, the graph, number lines, ratio tables and Plotting quadratics are on it
(wave B, 22 Dec 2026), and so are 3D solids and Plans and elevations. The graph, number lines, ratio tables
and Plotting quadratics gained the Show answers switch then: off, the graph draws what pupils draw as a pink dashed
ghost; on, in answer red. Plotting quadratics saves no answers, so its answers copy is the worked version made on the
fly (`workedVersion` in `src/value-graph/export.ts`: each pupil-space y value from the equation, the table plotted,
the curve drawn), never saved; the pupil table keeps its blanks. The number line draws a typed inequality at once
(the step note names it), with no "Replace current drawing?".

- **Step note** (`useUndoNote` in `src/editor-kit/undoNote.ts`): any other undoable step that used to ask "Are you
  sure?" (Venn's Separate, charts' pasted rows, Plotting quadratics' Fill over typed values) says what it did in the
  toolbar's notice with **Undo this step**: `const note = useUndoNote(history)`, `note.say("Pasted 5 rows")` after the
  commit, and `stepNote={note.stepNote}` on `EditorToolbar`. It closes on the next step.
- **Copy note**: the Download menu's last line says Copy image and Copy for Word copy the copy on screen. A tool whose
  copy buttons ignored the screen would pass its own `copyNote` to `EditorDownloadMenu`; every tool now copies the screen.

**Adopting it in a tool** (every diagram tool is on it after wave B):
1. `import { CopyStatus } from "../site/CopyStatus"` and `{ answersCopyNote, countPupilSpaces, pupilSpaceGhost }` from
   `../site/pupilSpaces`; compute `const tally = countPupilSpaces(…)`.
2. Foot strip: `size={<CopyStatus teacher={view === "answer"} count={tally} width={…} height={…} />}`.
3. Download: pupil `svg/png/pdf` always render the pupil copy; add
   `answers: { note: answersCopyNote(tally), svg, png, pdf }` and `both`.
4. Targets: `LabelHit` needs nothing; other buttons spread `pupilSpaceGhost(isSpace, hasAnswer)` into their class
   and `data-missing-answer`.
5. Examples and Start again: commit straight away with `exampleStep(title)` / the reset step name, and clear the
   selection as the old confirm did. Update e2e tests that clicked through the confirm.


## Live fields and Start from (campaign changes 2 and 3)
- **Live fields**: `useLiveField` (`src/editor-kit/liveField.ts`) for a field the page lays out itself; `LiveInput`
  (`src/site/LiveInput.tsx`) for a ready input or textarea with its message under it (`onType` returns the teacher-worded
  reason or null; `onDone` when the visit ends). One visit is one undo step; Escape puts back the visit's start. A
  page that makes its own changes per keystroke uses `useLiveTyping` from the same file. Charts' data grid keeps its own
  `DraftField` (paste a table, Enter moves down) on the same shared history.
- **Start from**: `StartFromStrip` (`src/examples/StartFromStrip.tsx`) shows gallery examples by id, and `lead` starts
  that are not in the gallery (a tool's own opening diagram, bar model's plain shapes) drawn in the page. One press is
  one undo step named `exampleStep(title)`, so the toolbar's notice offers Undo.
## Home

Home is the start page (`src/site/Home.tsx`, styled by `home.css`). Its code loads when Home is
the page opened, like every other page, so a tool's first load does not carry it. From the top:

- **"What do you need today?"** and one search box. It finds the pages by name or by what
  they do, and diagram tools by name or teaching topic (`searchHome` in `homeSearch.ts`, using
  the Diagram builder's search words). A Sparx code, a letter and three digits, is offered
  as a link to that code in the Question bank; Home cannot tell whether the code has questions. `/` moves to the box, Down moves into what it found, Enter
  opens the first, Escape clears. It does not search exam questions: the bank's catalogue is too
  large to load on Home.
- **Four hubs** (Tim, 5 Dec 2026), one column each, as tall as the tallest: Question bank, Resource
  library, Diagram builder and Live tools, the pages used most. Each has a large icon, its name, one
  line on what it does and a navy "Open …" button, then the pages that belong with it
  (`siteHubs` in `registry.ts`): Paper builder and Assessment follow-up under the Question bank;
  Booklet, Worksheet and Starter builder under the Resource library as "Make your own", because
  what they make ends up there; the teacher's starred diagram tools as small picture cards under the
  Diagram builder (stars are added in the Diagram builder and the tool switcher); and the live tools
  under Live tools, which uses the live-tool blue `#0a72c9`, never purple. Four to a row from
  1,200 px wide, two below that, one on a phone. A 1,366 x 768 laptop shows the search and all four
  hubs without scrolling; there a Carry on card is one link without its button.
- **Carry on.** The last three places where the teacher changed something on this device, newest
  first, each saying when. A place is recorded when a change is made, never for only opening a
  page, and the row is left out until there is one. `recentWork.ts` keeps a place and a time,
  never the work. The site shell gives each diagram tool and builder a recorder for its own page
  (`DocumentChangeContext` in the editor kit, `workRecorder` in `recentWork.ts`), and the shared
  document history tells it about every new step, undo and redo. Undoing every step puts back
  what the row said before. The Question bank records the paper being built when the teacher
  changes its codes or questions, not when a newer catalogue reconciles it, and drops it when
  the paper is cleared.

The top bar (`SiteHeader.tsx`) shows the same four hubs. A hub's name goes straight to its page and
the arrow beside it opens a menu of the pages that belong with it; one menu is open at a time, and
Escape or a click elsewhere closes it. The hub of the page being shown is underlined. A new page
joins a hub, so the bar never grows past four names (it overflowed at 1,366 px with nine). On a
phone, Sections lists every hub with its pages underneath.

Card size carries meaning: a bigger card lets you do more, so a hub is much larger than a
favourite. Small words that sit straight on the page colour use `--md-ink-2`, because
`--md-ink-3` is too pale there.

## Question bank: question switch and mark scheme toggle (in the site)

The viewer's question header has two kinds of control (`src/bank/QuestionBank.tsx`; each pane's
views, fit, zoom and pan are `usePane` in `src/bank/usePane.ts`):

- **Question | Worked solution** is one joined two-part switch. At most one part shows, because
  the worked solution already holds the question; the part that is showing is filled navy.
  Choosing the other part swaps them. With the mark scheme on, clicking the lit part turns it
  off and leaves the mark scheme by itself.
- **Mark scheme** is a separate on/off toggle with the house switch track, set a little apart. It
  turns the mark scheme on or off beside whichever part is showing (M does the same).

That gives five views: question, worked solution, either with the mark scheme beside it, or the
mark scheme alone.

- Whatever is on sits side by side, the question or worked solution on the left and the mark
  scheme on the right; switching one off lets the other grow. One pane always stays on: the
  question by itself cannot be switched off, and switching off the last answer brings the
  question back.
- A question opens by itself. Another question, a filter or a reload shows only the question
  again, so answers are never on screen by accident, and links never carry an answer.
- With two panes on, each has a small header with its icon and name. A pane by itself
  has none, so the page gets the room. The worked solution's header also holds its own options,
  Mark notes and Step by step, so using them never moves the page.
- Each pane has its own zoom and place. An answer opens afresh at fit each time it is switched on.
  A zoomed pane keeps the same part of the page at its top left when a neighbour is switched on or
  off, and the question comes back where it was left. The fit mode (Fit view, Fit width) is shared,
  so choosing one puts every pane back at fit.
- The footer (zoom, fit, Whole question, Copy image, PNG, Previous and Next) and the keys act on
  the pane last used: the one last switched on, clicked, touched, pinched or tabbed to. Its header
  has a blue line, and the footer names it beside the view count.
- The browser's Back within one question keeps the panes; Back to another question shows only the
  question. Pane headers never print.
- M switches the mark scheme. Annotations work on every pane on screen, and undo follows the
  order they were drawn in.
- On a window that is upright or under 1,000 px wide the panes stack, each at the full width.
- Tests: `e2e/question-bank-panes.spec.ts`, with the helpers `paneSwitch`, `pane` and `showOnly`
  in `e2e/question-bank-panes.ts` for any test that shows an answer.

## Paper builder: your paper beside the codes (in the site)

The Paper builder has two parts side by side (`src/bank/TopicPaperBuilder.tsx`,
`src/bank/PaperSummary.tsx`, styles in `src/bank/paper-builder.css`, which loads with the page and
stays out of the first-load stylesheet).

- **The codes, on the left.** One row of filters with no labels above them (each option says what
  it is, and the name is in the tooltip and for screen readers), one line of counts, and the table
  of Sparx codes with 32 px rows. A ticked row is blue.
- **Your paper, on the right.** The counts and the ticked codes at the top, then one row for each
  question with a picture of the top of the question, its paper, tier, calculator, the codes that
  matched and its marks. The cross removes that one question, and "Restore removed" brings back
  everything removed. Clear paper and Review paper stay at the bottom.
- The picture keeps one scale, so the question can be read. A narrower panel shows less of its
  width. Pictures load only when their row comes near the screen.
- An upright window, or one under 1,000 px wide, puts your paper under the codes. On a phone the
  codes scroll as one page and your paper, with its Review button, stays in view.
- The order of the questions, the page layout and the downloads stay in Review paper.
- The Question bank keeps the short "Your paper" bar under the question.
- Tests: `e2e/paper-builder.spec.ts`.

## The settings kit

One look for the buttons, fields, notes and cards in a tool's settings column, in
`src/site/settings-kit.css`. A tool opts in: it puts the class `md-kit` on its `.inspector-stack`
and imports the file itself, so the kit loads with the tools that use it and stays out of the
first-load stylesheet. Bar modelling is the first (`src/bar-model/LessonBarModelPage.tsx`),
Statistical charts the second (`src/charts/ChartsPage.tsx`), Probability trees, Frequency trees
and Factor trees the next three, Plans and elevations the sixth, then Two-way tables, Sample
space diagrams and Spinners, dice and bags, then Algebra tiles, Bubble method, Function
machines and Written methods, then Angle diagrams, Area and perimeter and Geometry figures, and
then Constructions and loci, Nets of 3D shapes and 3D solids. The older tools, with settings
classes of their own, follow: Expanding and factorising, then Venn diagrams and Number lines,
then Cuboids. The rest move over a few at a time, and each one drops its own button and field
styles as it does.

- The kit changes how the settings look, never what they do. Every control keeps its name, its
  behaviour and its place in its card, so saved work, links and tests are untouched. A whole card
  may move when the two columns need it, and the tool's entry below says so.
- Text is 13 px, with 12 px labels and notes. Buttons, fields and lists are 32 px high
  (`--md-control`), and 44 px for a finger or a window under 768 px wide, like the foot strip.
- A card's heading keeps the shared 17 px, and fields keep the shared outline (`--field-line`).
- The kit styles what is inside a card (`.site-panel` or `.panel-card`) and nothing else. A dialog
  or a skip link in the same column keeps its own look. A `.panel-card` stacks what is in it with
  one 8 px gap.
- In a group of choices the one that is on (`aria-pressed="true"`) has a blue outline on soft blue.
  A field whose value cannot be used (`aria-invalid="true"`) is outlined in red.
- A table of values keeps its own field widths. The tool sets them with one more class than the
  kit's rule, because the kit would stretch each field across its cell.
- A list starts its words where a text field does (4 px of its own padding, because a list has an
  inset already). Beside a label that takes two lines, a field keeps its height and sits level with
  its neighbour.
- A button that is off is grey on the page colour at full strength, never faded as well.
- A named group inside a card (one tree of several, one data set) is a `fieldset` with the class
  `md-kit-group`: a thin outline, its name in the outline, and the same 8 px gap as a card.
- What a part that opens (`details`) holds is spaced like the rest of a card: rows, tables and
  buttons 8 px apart, paragraphs 6 px. Its name (`summary`) is 13 px at weight 500 with a
  pointer, so it reads as something to press; the rule weighs nothing (`:where`), so a tool's own
  summary keeps its look.
- In the tools that share the `pt-` settings, two fields side by side (`.pt-fields`) share the row
  evenly, and a field on its own takes the whole row. So does a field with the class `pt-wide`.
- A message that says what went wrong (`role="alert"`) is red and 13 px, never a quiet grey note.
- In a card, headings, notes, fields and lists take the full width. Buttons sit in rows at their
  own width, so three short buttons take one line and not three.
- A name with buttons that belong to it (a section, an example) has a line to itself, with its
  buttons under it.
- **Two columns on a wide window.** From 1,800 px wide (and landscape, at least 800 px high) the
  settings column is about a third of the window and the cards sit in two fixed columns. The tool
  wraps its cards in `.md-kit-cards` with one `div` for each column. The columns are fixed, not
  balanced, so a card stays where it is when another card opens, closes or grows. Everywhere else
  the two groups have no box of their own and the cards run in the one order. A third `div` sits
  under the first column: it holds a card that comes last in the settings (Printing) but fits the
  shorter column, so the cards keep their order wherever there is one column. On a wide window
  the keyboard reaches that card last too, after the right column.
- Beside two columns the diagram's card is about 1,230 px wide at 1920 × 1080. The foot strip
  under it still keeps to one row: the note shares the row, and a long hint takes two lines. The
  message keeps at least 220 px there (280 px elsewhere), which leaves the longest hint, 116
  characters in Geometry figures, its two lines.
- At 1920 × 1080 Bar modelling's settings were 3,369 px long in a 967 px column. They are now
  1,065 px, so nearly everything is in view without scrolling.
- **Statistical charts.** Every chart type has a data card and one or more cards of settings. The
  chart type and the data are the left column, and the settings (axes, key, readings, help) are the
  right. A card component for a chart type takes `part="data"` or `part="rest"`, so the page can
  put each part in its column. At 1920 × 1080 the settings were 1,432 px long in a 944 px column
  and are now all in view for most chart types.
- **The tree tools.** The left column is what is on the tree (the selected branch, group or
  number, then the list of them). The right column is what is done with it (fill or work out,
  questions, layout). A Hide tick sits under its field with a 3 px gap. The list of branches
  scrolls inside its card from 460 px, but not in a window under 768 px wide, where it is as long
  as it needs to be. With something selected, the settings at 1920 × 1080 were 1,597 px (Probability trees),
  1,531 px (Frequency trees) and 1,157 px (Factor trees) long in a 967 px column. All three
  are now in view.
- **The shared `pt-` classes.** Seventeen tools use the settings classes in
  `src/probability-tree/probability-tree.css` (`pt-panel`, `pt-row`, `pt-fields` and the rest).
  All seventeen are on the kit, so inside a card that file no longer gives a button, a field or a
  heading its look: the kit does. What stays there is layout (a row, two fields sharing a row, a
  field that may be narrower than its words) and the buttons of the "Protect saved data" card
  (`.pt-recovery`), which sits outside the kit. A row or a pair of fields can also sit outside the
  settings, under a diagram (Two-way tables, Sample space diagrams), so a row keeps its own space
  above with `:where(:not(.md-kit *))` and the kit itself knows nothing of `pt-`.
- **Plans and elevations.** The solid is the left column, the list of panels is the right, and
  Printing is the third group under the solid, so in one column Printing still comes last. The grid of
  heights stays a small grid at the left of its card (`justify-self: start`, because a card is a
  grid and would stretch it), and a square with cubes on it keeps its blue mark (`--md-blue-soft`) with one
  more class in its selector than the kit's rule. Six columns of heights, the most there can be,
  fit the card at the narrowest two-column window. At 1920 × 1080 the settings were 1,693 px long in a
  967 px column and are now 997 px with the usual four panels.
- **Two-way tables, Sample space diagrams, and Spinners, dice and bags.** The selected cell or
  label is the left column, and what is done with the diagram and its layout are the right. In
  Spinners, dice and bags the list of objects is the right column on its own and Layout is the
  third group under the selected label, so Layout stays in view however many objects there are and
  still comes last in one column. Each object is a `md-kit-group`. With their starting diagrams all
  three are in view at 1920 × 1080 (Spinners, dice and bags was 1,168 px long in a 967 px column).
- **Algebra tiles, Bubble method, Function machines and Written methods.** The selected item is
  the left column (with Tiles in Algebra tiles and Machines in Function machines), and what is
  worked out and the layout are the right. In Bubble method the list of steps is the right column
  on its own and Layout is the third group under the selected item, as in Spinners, dice and bags: eight steps
  are longer than the screen, and Layout stays in view. The other three are in view at
  1920 × 1080 even when they are full (16 terms, three machines of five boxes, twelve digits);
  Algebra tiles was 1,111 px long and Written methods 1,182 px in a 967 px column. A step, a
  machine and the small digits of a number are each a `md-kit-group`. The two columns
  of `.pt-fields` are equal (`minmax(0, 1fr)`), so two lists side by side never overlap; in
  Written methods a small digit keeps its narrow field.
  Bubble method's own classes now start `bub-`: they started `bm-`, which is Bar modelling's
  prefix, so Bar modelling's rules stacked every tick above its words and made the Show hidden
  answers switch differ from every other tool's.
- **Angle diagrams, Area and perimeter and Geometry figures.** The selected angle, label or
  object is the left column and the figure itself is the right: Figure and Point names; Shape,
  Hole and shading and Point names; Add to the figure and Shading and captions. Printing is a
  third group: it stays last in the settings, and on a wide window it sits under the selected
  card. With their folded parts shut all three are in view at 1920 × 1080 (they were 1,026, 1,072
  and 1,293 px long in a 967 px column). Area and perimeter's table of corners has five columns
  and used to run out of its card: it now fills the card, with the numbers 18% of the table
  each, the side taking what is left (its full name is its tooltip) and "Right angle" on two
  lines. A short field in a row keeps its place beside its button with one more class than the
  kit's rule (`.md-kit .pt-row.ang-ray input`). "Print every saved answer on the pupil copy"
  keeps its name, so in a narrow column it takes two lines; the test names it as the one button
  that may.
- **Constructions and loci, Nets of 3D shapes and 3D solids.** Constructions and loci has six
  cards, four of them lists that grow, so it cannot fit one screen: the points and the lines are
  the left column, and the constructions, the shaded regions and the drawing's own settings are
  the right. Its settings were 2,025 px long in a 967 px column and are now 1,132 px. The three
  parts of a scale ("1 cm represents 5 km") sit on one line. In Nets the selected face and Shape
  are the left column, the list of nets is the right column on its own, and Paper is the third
  group under Shape. In 3D solids the selected object and View are the left column, and Add to
  the drawing and Printing the right. Nets and 3D solids are in view at 1920 × 1080 (they were
  1,136 and 1,530 px long). A net is a `md-kit-group`, and the point that is selected in
  Constructions and loci is marked as the choice that is on (`aria-pressed`), where it had its
  own colours. A list with long choices beside a short
  field takes the whole row with the class `pt-wide` (the grid of a net's paper, the kind of
  construction, the condition of a shaded region); Geometry figures and 3D solids used their own
  `fig-wide` for this and now use `pt-wide` too.
- **Expanding and factorising.** The first tool on the kit that has its own settings classes
  (`ag-`) and not the shared `pt-` ones. Teaching resource is the left column and Print size the
  right. "Notation and help" was a card of its own that opened; it is now the last thing in the
  Print size card, as the help is in the other tools. The three sizes (Compact, Default, Larger)
  stay two-line choices with their millimetres underneath. The four buttons under the task keep
  their own width; they used to stretch across the card. The tool's stylesheet no longer styles
  the settings: its rules for labels, fields and buttons are for the diagram's own controls and
  the box that opens on a cell, and each is written `:where(:not(.md-kit *))`, so the kit's look
  never depends on which stylesheet loads last. At 1920 × 1080 the settings were 1,337 px long in a 967 px column
  and are now all in view.
- **Venn diagrams.** Diagram tools, Diagram and Print size are the left column and Region
  contents, or Region shading in Shade mode, is the right, so the Tab key meets the cards in the
  order they are seen. Print size was a part that opened inside the Diagram card and is now a
  card after it, as in the other tools. The help was a card of its own and now closes the right
  column's card; it stays open when the mode changes. Edit and Shade sit beside the number of
  sets; the three arrangements are two-line choices in one row, a picture over its name. A row for
  a region, a label or a definition is one line, its name on the left and what it holds on the
  right (they were two lines). The `vn-layout-tools`, `vn-inspector` and `vn-check` classes and
  their rules are gone, with the tool's rules in `refinement.css`; `vn-view-note` stays as a name
  for tests only. At 1920 × 1080 the settings were 1,060 px long in a 967 px column and are now
  all in view, even with three sets and the labels open.
- **Number lines.** The selected item, Draw and Scale are the left column, with More settings
  under them as the third group, and Second scale has the right column to itself, because it is
  the card that grows (a label for every tick). The names of the parts that open (More settings
  and the six inside it) are rows as tall as a control, 32 px and 44 px for a finger, since they
  are how a teacher finds a setting. The way of drawing that is on is marked as the kit marks a
  choice; it was a filled dark blue button. The typed inequality (`NotationPanel`) takes the
  kit's field and buttons. The tool's own rules for cards, labels, fields, buttons and notes are
  gone, with `nl-compact-card`, `nl-actions` and `nl-note`. A field keeps its place at the top of
  its label (`nl-field`), so three fields in a row stay level when one shows what is wrong.
- **Cuboids.** Shape is the left column, and Labels, Shading and Print settings the right. A
  click on a label or a face still brings its card to the top: the top of the left column, where
  the other tools show what is selected, and Shape goes to the right. With more than one cuboid,
  the list that picks one runs across both columns, over the cards. The cards share one parent
  and are placed by `cuboid.css` (the card on top takes the left column), so a card is never
  rebuilt when it changes column and keeps its open parts and anything typed in it.
  The list of units and the list of views each share a row with the tick or button that goes
  with them, and the two lists of the Labels card share a row. The tool's own card, label, field
  and button rules are gone, with `cb-settings`, `cb-action`, `cb-quick-cubes` and `cb-note` in
  the settings; `cb-field` keeps its look in the box that opens on a label.
- **Triangles.** Selected object is the left column, and Worked version, Start a new triangle
  and Print size the right. More tools and Editing help, the two parts that stay folded, share
  one card that comes last and sits under the left column. The box that edits a label opens at
  the top of the left column, over what is selected; it is a card on the kit like the others,
  its choices as tall as a control (32 px, and 44 px for a finger), and it stays a column whose
  middle scrolls. The names of the parts that open are rows as tall as a control, and the lines
  between them are gone. A button with a row to itself ("Use worked version") is as wide as its
  words. The tool's own label, field and button rules now reach only the strip under the diagram
  and the dialogs (`:where(:not(.md-kit *))`), and the unused `tr-modes` and `tr-tabs` rules are
  gone. The kit has no filled button and no look for a `role="status"` error yet, so
  `tr-primary` and `tr-error` carry them in the settings; they belong in the kit once a second
  tool needs them.
- **Ratio tables.** What is selected and Table tools are the left column, and Table settings
  the right, with any warning card under it. The group that is switched off during recovery
  (`fieldset.ratio-settings`) is itself the kit's pair of columns, and `RatioInspector` puts
  its cards in the two groups. The three tools keep their icons and sit in a row, the one that
  is on with the kit's mark (from `aria-pressed`; the toolbar's `tool-button--active` class
  is not used in the settings); the two headings keep their small icons, and "Remove arrow"
  stays red. The tool's own field, button, label and summary rules are gone from the
  settings. The cards are the stack's own rows now, so the stack sizes each row to its card
  (`grid-auto-rows: max-content`): the card for what is selected has a least height, and a
  full stack would otherwise squeeze it to that.
- **Table of values (Plotting quadratics).** The card that edits what is selected is the left
  column, with a short hint holding its place when nothing is selected, and Table and graph,
  the tools that open it, the right. The tool's own heading, button, field, tick and summary
  rules now stop at the settings (`:where(:not(.md-kit *, .tool-switcher *))`), because the
  same classes edit a value on the diagram. They also stop at the page name and its list of
  tools, which this tool alone drew as a boxed button with a navy star. "Add point or segment" takes two lines in the narrow column and its
  neighbour matches it.
- **Graph tool.** What is selected is the left column, with a short hint holding its place
  when nothing is, and the list of objects under it; Drawing tools, Axis scale and Print
  settings are the right. The list is a third group, last in the settings, so one column
  keeps the order it always had. Every card for one object fits the window at 1920 x 1080
  beside the tools that made it. The tool's settings rules moved out of the first-load
  stylesheets into `src/graph-settings.css`, which loads with the tool: it lays out what is
  inside a card and leaves the look to the kit. A group of choices (`segmented`,
  `scale-options`) is a row of the kit's buttons with the kit's mark; an axis scale keeps its
  two lines; the drawing tools use `aria-pressed`, not the toolbar's `tool-button--active`;
  the list of objects opens from a row that reads as the card's heading. No page uses
  `tool-button--active` in its settings any more, so its rules are gone. The hint under the
  diagram is 122 characters, the longest that still keeps the strip to one row beside two
  columns of settings.
- **Worksheet, Booklet and Starter builders.** The sheet is the content, so on a wide window
  the settings stay in ONE narrow column beside it, and in a narrower window they go under
  the sheet as they always did: the pages put `md-kit` on the stack and do not wrap the cards
  in `md-kit-cards`. (The kit's wide settings track is for a tool page,
  `site-page--tool`, so a builder keeps its own.) The three share `src/worksheet/worksheet.css`.
  The kit gives the cards, fields, buttons, ticks and notes their look, and the builders' own
  text sizes are gone. What the builders keep, each with one more class than the kit: a box of
  several lines (`textarea`) drawn as a field; the short number field; the arrows that move a
  question, as 32 px squares; the filled button that makes the sheet; a button written as a
  link (as tall as a control under a finger); a problem note written as the kit writes an
  alert; and a table cell's pink outline for a hidden answer and grey for a blank, so the
  three states of a cell stay apart (a refused change is red in any of them). The cells of a table row stand on one
  line however many lines their names take, and beside a box of several lines a field keeps
  to the top.
- **Assessment follow-up.** The page keeps to the shared page margins (its heading starts
  where every other page's does) and its cards take the width of the window, with Class
  settings in a 316 px column on the right as in the builders. `md-kit` is on `af-workspace`,
  so the kit styles what is inside the cards; the page's own buttons (the bar at the top and
  "Generate class pack") stay a size up, at 38 px. "Generate class pack" follows step 2, the
  second of the two steps it needs, and "Download class PDF", "Try example" and "Reset and
  clear data" stay in the bar at the top. A button that is off is plain, not faded. The box
  that marks are pasted into keeps a font whose columns line up. Test: `e2e/assessment.spec.ts`.
- The diagram's own buttons ("+ Section", "− Section") are not settings and keep their 44 px.
- Tests: `e2e/settings-kit.spec.ts`.
