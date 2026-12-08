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
