# Pen latency

Tim (8 Dec 2026) asked for the pen to feel as responsive as OneNote, with numbers rather than only feel. Plan:
[Pen latency: research and benchmarking plan](https://claude.ai/artifact/8k26YDgXvpuRoex9Swhjr5). Order agreed:
benchmark first, then a wet ink layer, then Delegated Ink Trail in Edge and Chrome, measuring after each.

## Pen lab

`/pen-lab` (linked from no menu; `src/bank/PenLab.tsx`) is the shared ink layer on a blank 1100 × 620 page with dashed
tracing guides: a straight line, a zigzag, a circle and a curve. **Busy page** fills it with 240 strokes, like a
booklet side a class has worked on, and `?ink=busy` opens it that way. **Copy results** copies the numbers with the
browser and screen as JSON.

The ink layer reports to the lab through `src/bank/penProbe.ts`, which is unset everywhere else. It reports each freehand
pen event it draws (with its coalesced readings and predicted events) and the moment the live stroke reaches the page
(a layout effect on the draft today; a canvas draw once wet ink exists). `src/bank/penLatency.ts` turns these into:

| Number | Meaning |
|---|---|
| Input to drawn | From the event's time stamp to the live stroke being put on the page |
| Input to frame | To the start of the next frame after that, the frame that paints it. The screen shows it about one refresh later |
| Slow frames | Frames while drawing that took over 25 ms, so at least one 60 Hz refresh was missed. A fixed limit, because headless test browsers pace frames irregularly |
| Prediction | How far ahead the browser's guesses were and how far from the real pen path they landed, in CSS px |

## Automatic benchmark

`npx playwright test --project=pen-lab` draws eight scripted stylus strokes (CDP pen input, about 125 readings a
second) on a blank and a busy page, at full speed and with the CPU slowed 4 times, and prints a table (attached as
`pen-latency.json`). The quick check in the same file runs with every e2e run. Synthetic input skips the digitiser and
the screen, so these numbers are only our share of the delay: compare runs on the same machine, not across machines.

Baseline, 8 Dec 2026, main 0a18dc9 (cloud container, headless Chrome, software canvas):

| Page | CPU | Input to frame p50 / p95 (ms) | Input to drawn p50 / p95 (ms) | Slow frames |
|---|---|---|---|---|
| Blank | 1x | 23.2 / 24.6 | 9.4 / 12.2 | 0% |
| Blank | 4x | 30.0 / 48.0 | 23.2 / 39.7 | 10% |
| Busy | 1x | 22.9 / 24.9 | 11.8 / 22.1 | 1% |
| Busy | 4x | 109.3 / 136.8 | 101.6 / 127.7 | 52% |

Busy at 4x varies a lot between runs (65 to 110 ms median in two runs the same day), so compare several runs.
The busy page on a slow processor is where the pen lags: each pen event re-renders the page's whole ink layer.

## Wet ink

`src/bank/wetInk.ts`, used by `AnnotationLayer.tsx`: the stroke being written is drawn on a canvas over the part of
the page area in view (the margin round the page too, since ink may run off the edge), at the screen's resolution,
instead of re-rendering the page's ink layer for every pen event. It draws the same shape as the finished stroke, in
the same place: the transform comes from the ink layer's own view box over its box, not the zoom alone. The canvas
sits inside the same group as the ink layer (`.qb-ink-stack`), and that group multiplies with the page as a whole, so
inside it the wet stroke covers earlier ink exactly as the finished stroke will, and over paper, print and the
coloured overlay it has the same colour (Tim, 9 Dec 2026: dry ink showed through wet ink when the canvas multiplied on
its own). A highlighter stroke goes under the ink layer, as finished highlighter sits under pen ink; the one difference
left is where a wet highlighter crosses an earlier highlighter, which shows a little of the earlier one until the pen
lifts. Likewise a plain pen or white stroke crossing earlier sparkle ink covers the glitter while wet, and goes under it
once dry (the page draws sparkle ink above plain ink). The magnifier puts the ink picture and the wet canvas together
in the same order and multiplies them with the page as one.

Every pen type uses it (Tim, 9 Dec 2026):

- pens: `penOutline` and the half-pixel edge;
- highlighters: `highlighterChisel` at the highlighter group's 0.9 opacity;
- Rainbow and Galaxy sparkle pens: the stroke's own pixels are filled with the drifting rainbow or galaxy picture at
  that moment, then the grain (`sparklePaint.ts`). The faint twinkling sparkles join when the pen lifts: painting
  them for every pen event made a slow computer drop half its frames;
- white ink, which covers earlier ink inside the group just as it does once dry;
- ruled lines (Shift or the straight-line setting) and strokes that snap to a straight line or a shape while held.

The first pen event of a frame is drawn at once, so it paints in that frame; any more before the frame are drawn
once, together, at its start. The canvas clears only the box the last drawing covered. If the page moves or zooms
during a stroke (pinch, scroll), the canvas is fitted again before the next draw. The magnifier copies the wet canvas
as well as the page's ink. When it empties, the canvas is shrunk to nothing, so pages don't each hold a screen-sized
pixel buffer. The page's own drawing takes over, and the canvas empties in the same render, when the stroke ends or
is dropped (palm or pinch).

The pen lab's **Wet ink on/off** button (`?wet=off`) turns it off, to compare the two on the same computer, and
**Rainbow pen** (`?pen=rainbow`, or `?pen=galaxy`) times a sparkle pen. The benchmark takes `PEN_LAB_PEN` and
`PEN_LAB_WET=off`.

Benchmark after wet ink, same day and machine (three runs, the last after the review fixes):

| Page | CPU | Input to frame p50 / p95 (ms) | Input to drawn p50 / p95 (ms) | Slow frames |
|---|---|---|---|---|
| Blank | 1x | 6.5 / 9.6 | 6.3 / 8.8 | 0% |
| Blank | 4x | 16.5–20 / 25–26 | 16–19.5 / 24–25.5 | 14–17% |
| Busy | 1x | 6.3–6.5 / 9–16 | 6.2–6.4 / 9–16 | 2–4% |
| Busy | 4x | 19–21 / 50–66 | 19–20.5 / 48–64 | 16–19% |

Input to frame drops from about 23 ms to about 6 ms at full speed (the ink now paints in the frame the pen event
arrives in, not the next), and on a busy page with a slow processor from 65–110 ms to about 20 ms.

Every pen type, 9 Dec, wet ink off then on (input to frame p50 / p95 in ms, slow frames):

| Pen | Blank 1x off | Blank 1x on | Busy 4x off | Busy 4x on |
|---|---|---|---|---|
| Pen | 23.2 / 25.7, 0% | 6.6 / 8.0, 0% | 63.6 / 104.6, 45% | 19.2 / 58.2, 17% |
| Highlighter | 23.3 / 24.6, 0% | 6.6 / 9.5, 0% | 72.8 / 113.8, 48% | 20.2 / 57.2, 21% |
| Rainbow | 23.5 / 37.8, 1% | 6.6 / 8.3, 1% | 64.8 / 111.1, 47% | 7.1 / 41.9, 7% |

## System ink trail (Delegated Ink Trail)

Tim, 17 Dec 2026. After each pen event is drawn on the wet ink canvas, `src/bank/delegatedInk.ts` tells the browser
where the ink ends (`navigator.ink.requestPresenter`, `updateInkTrailStartPoint`), and the operating system draws the
last few millimetres from there to the pen on its own fast path, as Windows Ink does for OneNote. Edge and Chrome on
Windows and ChromeOS draw it. Chromium offers `navigator.ink` on other platforms too (macOS, Linux, Android) but draws
no trail there, so the trail is only asked for on Windows and ChromeOS; everywhere else wet ink and the browser's
guesses ahead work as before.

- **Plain pens, freehand only, not white.** White ink only covers earlier ink (the ink multiplies with the page), but
  the trail would paint opaque white over the printed page.
- **Why:** the trail is one flat, opaque colour of one width, so it is not used for highlighters,
  sparkle pens, ruled or snapped lines, or a stroke a ruler or the tracing paper is steering (the trail would go to the
  pen, not the edge).
- **Width:** the pen size times a fast stroke's width share (`TRAIL_WIDTH`, 0.72), in CSS pixels at the current zoom,
  plus the half-pixel edge the outline is drawn with.
- **Starts where the wet ink ends:** only when the pen's own position was captured as the stroke's end, and never from
  an event of an earlier stroke.
- **No predicted points with the trail.** The system draws to the pen itself, so the browser's guesses ahead would
  only overshoot it. Without a trail (other browsers, other pens) the guesses are drawn as before.
- **Clipped** to the wet ink canvas, which covers the part of the page area in view, so it never draws over the rail.
- **Pen lab:** *System trail on/off* button, `?trail=off`; *Copy results* records `systemTrail`. The automatic benchmark
  cannot see the trail (the system draws it after the page's frame), so only the camera test measures its gain.
- e2e: `pen-lab.spec.ts` checks the trail follows a plain pen in its colour and width with trusted events, and is not
  used for the highlighter, Rainbow pen or with `?trail=off`.

## Camera test (graphics tablet)

Tim uses a graphics tablet, so the pen is not on the screen. Windows draws the pointer almost at once (a hardware
cursor), so the gap between the pointer and the end of the ink is close to exactly the delay the app adds. The same
test works for OneNote.

1. **Set up.** Laptop on mains power, its normal power mode, the browser full screen, nothing else open. Phone on a
   stand or a stack of books about 30 cm above the screen, filming straight down, in slow motion (240 fps if offered,
   otherwise the highest). Turn the room lights up so the phone keeps a fast shutter.
2. **MathsDock.** Open `mathsdock.co.uk/pen-lab` in Edge. Press **Busy page**. Start filming. Draw 10 quick strokes
   along the straight guide and 10 along the zigzag, about half a second each. Stop filming. Press **Copy results**
   and paste the numbers into the thread.
3. **OneNote.** Open a page with some ink already on it, the same pen (black, medium). Film 10 quick straight strokes
   and 10 zigzags at the same speed.
4. **Send** the videos (or put them in the project files). Claude steps through them frame by frame: for each stroke,
   at three moments while the pen moves fast, the distance from the pointer to the end of the ink divided by the
   pointer's speed gives the delay in ms. Report: median and spread per app.

Repeat steps 2 to 4 after each change to the pen. Keep the same laptop, browser, page and pen size.
