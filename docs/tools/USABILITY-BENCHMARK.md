# Novice benchmark (automated usability proxy)

A repeatable, scripted check of every diagram tool from a novice's point of view, so a tool can be
re-scored after each change without a person. It was built for the December 2026 diagram-tools campaign
(goal: every tool ≥ 80 on the audit rubric, flagships ≥ 85). It measures what a script can measure; it
does **not** replace the human audit.

## Run it

Start a dev server (or let Playwright start one on `MATHSDOCK_DEV_PORT`), then:

```
npx playwright test --project=usability-benchmark                 # 34 tools × 2 screens, 3 workers, about 10 min
USABILITY_BENCH_TOOLS=venn,charts npx playwright test --project=usability-benchmark   # some tools
USABILITY_BENCH_VIEWPORTS=1920 npx playwright test --project=usability-benchmark      # one screen size
USABILITY_BENCH_SITE=http://127.0.0.1:5183 npx playwright test --project=usability-benchmark  # a running site
npx playwright test --project=usability-benchmark-report          # rebuild the report from the raw files only
```

It is on demand only: no pull-request or release workflow runs it. The tests fail only if a page crashes
or will not load; every usability result is written to the report instead.

Output (default `test-results/usability-benchmark/`, or `USABILITY_BENCH_OUT`):

- `raw/<tool>@<1920|1366>.json`: everything measured, including every task step.
- `report.json` and `report.md`: pass/fail per check per tool, the proxy score per criterion, and why each
  check failed. Raw files are merged, so re-running one tool updates the full report. Delete the folder for
  a clean run.

`USABILITY_BENCH_WORKERS` changes the worker count (default 3).

## What it measures

For each tool in `src/site/routes.ts` (`toolIds`), at 1920×1080 and 1366×768, from fresh storage:

| Area | Measured |
|---|---|
| First screen (R2, R7, R11, R12) | exports on with no edits; the default pupil SVG has real content (≥ 4 distinct printed words or numbers, or a picture of ≥ 6 shapes); settings controls visible above the fold (card headers and help left out); the settings column's height in screens; a visible "Start from" strip; a folded "More options" card; "What pupils see" card; Show answers switch; a status line ("Pupil copy · … · prints …"); the hint line under the preview |
| Task (R1, R5, R6, R9) | one scripted task per tool from the audit's task cards, counting actions; whether it finished correctly (values on the pupil copy, optional on-screen check); actions against a budget; whether each control was already on screen; whether typed text showed on the drawing before Enter (liveness); whether any step disabled Download or Examples (a page lock), and whether typing alone did |
| Exports (R3) | the printed size fits an A4 portrait page (18 × 26.7 cm); the pupil SVG and the answers SVG (its own menu item, else from the ZIP); the task's hidden answer must not print on the pupil copy or sit in its hidden text, and must print on the answers copy; the answers copy must differ; no editor wording in exports |
| Examples (R2, R10, R11) | the gallery opens with ≥ 4 examples; the open verbs used; whether choosing one asks a confirm question or shows an undo notice instead |
| Undo (R10) | Undo is on after the task and names the action |
| Download menu (R11) | Pupil copy / Answers copy / Both |

Values are matched as whole tokens; values of 3+ characters also match inside the printed text run with
spaces removed (written methods print one digit per square).

### Actions

One click, double-click, select, tick, key press or typed value (into one field) is one action, so a label
edit on the drawing is usually three (click, type, Enter). When an options box covers the next target the
novice closes it first, and that costs an action noted "covered"; when a click on a label does not open it
(the old box stays), the novice closes the box and clicks again, also counted. Confirm dialogs cost an action and are
listed. Counts are therefore higher than the audit's hand counts for the same route.

### Budgets

Each task has a budget in these actions. For tools the audit rated R1 ≥ 4 it is the cleanest route known
today (a regression guard). For tools rated R1 ≤ 3 it is the campaign target: the shortcut or typed route
the audit found or the report proposes. Do not raise a budget to make a tool pass.

## The proxy score

`tools/usability-benchmark/rubric.ts` maps every check to a rubric criterion. A criterion's score is
1 + 4 × (share of its applicable checks passed). The proxy is the weighted sum over R1, R2, R3, R5, R6,
R7, R9, R10, R11 and R12 with the rubric weights, renormalised to 0-100; if R3 < 3 the proxy is capped
at 50 (the audit's gate). **R4 (edit what you see), R8 (teacher's language) and R13 (delight) are judged
by people and are left out**; the report shows indicators for them (click targets on the diagram,
developer words seen) for information only. The proxy is a regression and progress signal: a rise
should come with a better human score, and a tool can pass every check and still be awkward.

Check names start with their criterion (`R11.download-pupil-answers-both`), so a failing check says which
shared change (report changes 1-6) turns it green. Thresholds are in `thresholds` in `rubric.ts`.

## Updating a task script

Tasks live in `e2e/usability/tasks/<strand>.ts`, one `ToolTask` per tool (`types.ts`):

- Use only what a person sees: `getByRole` with the accessible name, `getByLabel`, `getByText`. Never CSS
  classes or test ids. Drive the page through the `Novice` methods (`click`, `dblclick`, `type`,
  `typeHere`, `key`, `select`, `check`, `paste`, `openFold`, `confirmIfAsked`) so every action is counted;
  use `n.has(...)` (not counted) to choose a route.
- When a tool gains a quicker route, add it as the first branch (`if (await n.has(typeTheMaths)) …`) and
  keep today's route as the fallback. Several scripts already try the future route first (Type the maths
  in bar model and solids, pasting a table in charts and the two-way table).
- If a step fails, the report names it: `step 7 (Ratio groups 3:2): locator.fill: Timeout`. Usually a
  label changed: open the tool, find the new visible name, and update the locator. If the control has gone
  because the tool now does the job differently, script the new route.
- Keep `card`, `source` and `budget` unless the task itself changes; record why in the commit.
- `hiddenAnswer` is a value the task saves as a hidden answer; `hasHidden` marks tasks whose hidden part
  is not one printable string (a bar, a stacked fraction); `pupilHas`/`pupilLacks` list printed values;
  `verify` checks the on-screen state when the export text cannot show it.

Steps wait at most 4 s for a control (`STEP_TIMEOUT` in `kit.ts`), so a stale script fails fast.

## Files

- `e2e/usability/novice.bench.ts`: the tests (not matched by the `e2e` project's `*.spec.ts`).
- `e2e/usability/kit.ts`, `measure.ts`: the novice driver, export reader and first-screen measures.
- `e2e/usability/tasks/`: the task scripts.
- `e2e/usability/report.teardown.ts`: runs after the tests and writes the report.
- `tools/usability-benchmark/`: rubric mapping, proxy score and report writer.
