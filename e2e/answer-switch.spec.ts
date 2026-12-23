// The answers switch of the house style (docs/tools/APP-HOUSE-STYLE.md, choice 6A): it sits in the
// action bar, reads "Show answers" in every tool, and turns pink while it is on, with a
// small pink label over the corner of the diagram. Pink means teacher only.
import { test, expect } from "@playwright/test";

// Every tool on the honest answer model keeps its switch in the action bar, even with nothing to show yet.
const copies = ["graph", "value-table-graph", "number-line", "ratio-table", "bar-model", "venn", "charts", "probability-tree", "frequency-tree", "construction", "map", "elevations", "two-way-table", "sample-space", "factor-tree", "function-machine", "bubble-method", "probability-objects", "money", "early-number", "fraction-shapes", "patterns", "calculator-display", "measures", "algebra-tiles", "nets", "written-method", "angles", "area", "figures", "solids"];
const previews = ["expanding-factorising", "triangle"];
// Tools on the honest answer model show the copy in the status line under the preview instead
// of the corner label, and download either copy from the Download menu (APP-HOUSE-STYLE.md).
const chipTools: string[] = [];
const PINK = "rgb(176, 18, 91)";

for (const tool of [...copies, ...previews])
  test(`${tool}: the answers switch is in the action bar and turns pink with a pink label`, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(`/tools/${tool}`);
    const shown = page.locator(".site-page:not([hidden])");
    const stage = shown.locator(".editor-card > .editor-stage");
    await expect(stage).toBeVisible();
    const name = "Teacher copy: show answers";
    const statusTool = !chipTools.includes(tool);
    const input = shown.getByRole("checkbox", { name, exact: true });
    const label = shown.locator(".editor-toolbar .editor-view-actions label.answer-switch");
    await expect(label).toHaveText("Show answers");
    await expect(label.locator("input")).toHaveAccessibleName(name);
    await expect(shown.locator(".editor-foot .answer-switch")).toHaveCount(0);
    // It comes before the copy buttons.
    const copy = (await shown.getByRole("button", { name: "Copy image", exact: true }).boundingBox())!;
    const at = (await label.boundingBox())!;
    expect(at.x + at.width).toBeLessThanOrEqual(copy.x);
    const chip = shown.locator(".answer-chip");
    await expect(chip).toHaveCount(0);
    const before = (await stage.boundingBox())!;

    await input.check();
    await expect(label.locator(".answer-switch-track")).toHaveCSS("background-color", PINK);
    await expect(label).toHaveCSS("color", PINK);
    if (statusTool) {
      const status = shown.getByTestId("copy-status");
      await expect(status).toContainText("Teacher copy · answers showing");
      await expect(chip).toBeHidden();
      await input.focus();
      await page.keyboard.press("Space");
      await expect(input).not.toBeChecked();
      await expect(status).toContainText("Pupil copy");
      expect((await stage.boundingBox())!.height).toBe(before.height);
      return;
    }
    await expect(chip).toContainText("Teacher view: answers showing");
    await expect(chip).toContainText("Downloads show the answers too.");
    await expect(chip).toHaveCSS("pointer-events", "none");
    // The label lies over the top corner of the stage and moves nothing.
    await expect.poll(async () => (await stage.boundingBox())!.y).toBeGreaterThanOrEqual(before.y);
    const now = (await stage.boundingBox())!, box = (await chip.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(now.y);
    expect(box.y + box.height).toBeLessThanOrEqual(now.y + 40);
    expect(box.x + box.width).toBeLessThanOrEqual(now.x + now.width);

    // The keyboard works it too.
    await input.focus();
    await page.keyboard.press("Space");
    await expect(input).not.toBeChecked();
    await expect(chip).toHaveCount(0);
    expect((await stage.boundingBox())!.height).toBe(before.height);
  });

test("on a phone the label wraps inside the card and the switch is a full-height target", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // Every tool now says which copy shows on its status line (wave B, 23 Dec 2026), which stays inside the card.
  await page.goto("/tools/elevations");
  const shown = page.locator(".site-page:not([hidden])");
  await shown.getByRole("checkbox", { name: "Teacher copy: show answers", exact: true }).check();
  await expect(shown.getByTestId("copy-status")).toContainText("Teacher copy");
  const card = (await shown.locator(".editor-card").boundingBox())!, line = (await shown.getByTestId("copy-status").boundingBox())!;
  expect(line.x).toBeGreaterThanOrEqual(card.x);
  expect(line.x + line.width).toBeLessThanOrEqual(card.x + card.width);
  expect((await shown.locator("label.answer-switch").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

// The action bar keeps to one row where the site is mostly used; Examples and Start again give up
// their words first (docs/tools/APP-HOUSE-STYLE.md, "The action bar").
for (const tool of ["venn", "number-line"])
  test(`${tool}: the action bar is one row from a 1920 px window down to 1200 px`, async ({ page }) => {
    for (const width of [1920, 1440, 1280, 1200]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/tools/${tool}`);
      const bar = page.locator(".site-page:not([hidden]) .editor-toolbar");
      await expect(bar).toBeVisible();
      expect((await bar.boundingBox())!.height, `at ${width}`).toBeLessThanOrEqual(60);
      // With or without their words, both buttons keep their names.
      await expect(bar.getByRole("button", { name: "Examples", exact: true })).toBeVisible();
      await expect(bar.getByRole("button", { name: "Start again", exact: true })).toBeVisible();
    }
  });

test("the Worksheet builder's switch turns pink without a label, so nothing beside it moves", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/worksheets");
  const input = page.getByRole("checkbox", { name: "Teacher preview: show answers", exact: true });
  await expect(input).toBeVisible();
  const bar = page.locator(".ws-preview-bar").first();
  const before = await bar.boundingBox();
  await input.check();
  await expect(page.locator("label.answer-switch .answer-switch-track").first()).toHaveCSS("background-color", PINK);
  await expect(page.locator(".answer-chip")).toBeHidden();
  expect(await bar.boundingBox()).toEqual(before);
});
