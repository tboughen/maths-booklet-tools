/**
 * The novice benchmark: every diagram tool, from fresh storage, at 1920x1080 and 1366x768.
 *
 *   npx playwright test --project=usability-benchmark          # all tools, both screens
 *   npx playwright test --project=usability-benchmark -g venn  # one tool
 *
 * Each test measures and writes raw results; it fails only if the page crashes or will not load.
 * Pass/fail per check, the proxy score and the report are made afterwards by the
 * usability-benchmark-report teardown (tools/usability-benchmark/). See docs/tools/USABILITY-BENCHMARK.md.
 */
import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { toolIds, type ToolId } from "../../src/site/routes";
import { Novice, StepFailed, grabExports, svgText, svgShapeCount, viewports, type ViewportName, type Exports } from "./kit";
import { measureFirstScreen, measureExamples, readPrintSize, undoState } from "./measure";
import { tasks } from "./tasks";
import { rawDir } from "../../tools/usability-benchmark/paths";

const only = process.env.USABILITY_BENCH_TOOLS?.split(",").filter(Boolean);
const tools = (only?.length ? toolIds.filter((t) => only.includes(t)) : [...toolIds]) as ToolId[];

function exportSummary(e: Exports) {
  const pupil = e.pupilSvg ? svgText(e.pupilSvg) : null;
  const answers = e.answersSvg ? svgText(e.answersSvg) : null;
  return {
    menu: e.menu,
    menuText: e.menuText,
    error: e.error,
    pupil: pupil && { printed: pupil.printed, meta: pupil.meta, shapes: svgShapeCount(e.pupilSvg!), bytes: e.pupilSvg!.length },
    answers: answers && { printed: answers.printed, meta: answers.meta, shapes: svgShapeCount(e.answersSvg!), via: e.answersVia, identical: e.answersSvg === e.pupilSvg },
  };
}

test.describe.configure({ mode: "parallel" });

const sizes = process.env.USABILITY_BENCH_VIEWPORTS?.split(",").filter(Boolean);
for (const vp of (Object.keys(viewports) as ViewportName[]).filter((v) => !sizes?.length || sizes.includes(v))) {
  for (const tool of tools) {
    test(`${tool} @${vp}`, async ({ page, browser, baseURL }) => {
      test.setTimeout(120000);
      await page.setViewportSize(viewports[vp]);
      // Nothing may wait for long: a missing control is a finding (or a stale script), never a hang.
      page.setDefaultTimeout(5000);
      const url = new URL(`/tools/${tool}`, baseURL).href;
      const t0 = Date.now();
      await page.goto(url);
      await expect(page.getByRole("button", { name: "Download", exact: true })).toBeVisible({ timeout: 30000 });
      await page.waitForTimeout(600);
      const loadMs = Date.now() - t0;
      const result: Record<string, unknown> = { tool, viewport: vp, loadMs, measuredAt: new Date().toISOString() };

      const phases: Record<string, number> = { load: loadMs };
      let mark = Date.now();
      const lap = (name: string) => {
        phases[name] = Date.now() - mark;
        mark = Date.now();
      };
      result.phases = phases;
      result.firstScreen = await measureFirstScreen(page);
      lap("firstScreen");
      // The default exports and the Examples flow are the same at any screen size: measured at 1920 only.
      if (vp === "1920") result.defaultExports = exportSummary(await grabExports(page));
      lap("defaultExports");

      const task = tasks[tool];
      if (task) {
        const n = new Novice(page);
        const started = Date.now();
        let error: string | null = null;
        try {
          await task.run(n);
          await n.page.waitForTimeout(300);
          if (task.verify) {
            const problem = await task.verify(n).catch((e) => `verify failed: ${String((e as Error).message).split("\n")[0]}`);
            if (problem) error = `result wrong: ${problem}`;
          }
        } catch (e) {
          error = e instanceof StepFailed ? e.message : `script error: ${String((e as Error).message).split("\n")[0]}`;
        }
        if (await page.getByRole("menu").count()) await page.keyboard.press("Escape");
        result.task = {
          card: task.card,
          source: task.source,
          budget: task.budget,
          auditActions: task.auditActions,
          hiddenAnswer: task.hiddenAnswer ?? null,
          hasHidden: !!(task.hiddenAnswer || task.hasHidden),
          pupilHas: task.pupilHas ?? [],
          pupilLacks: task.pupilLacks ?? [],
          error,
          actions: n.actions,
          steps: n.steps,
          confirms: n.confirms,
          ms: Date.now() - started,
        };
        lap("task");
        result.undo = await undoState(page);
        result.printSizeAfterTask = await readPrintSize(page);
        result.taskExports = exportSummary(await grabExports(page, { answers: vp === "1920" }));
        lap("taskExports");
      }
      if (vp === "1920") result.examples = await measureExamples(browser, url, viewports[vp]);
      lap("examples");

      const dir = rawDir();
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `${tool}@${vp}.json`), JSON.stringify(result, null, 2));
    });
  }
}
