import { test, expect, type Page } from "./release-fixtures";
import { toolIds } from "../src/site/routes";

/**
 * U25 and USE-55: Start again shows "Started again." with Undo, and Undo restores the resource exactly. A tool on the
 * shared undo toast starts again at once; a tool not yet moved over still asks first.
 */
const saved = (page: Page) =>
  page.evaluate(() =>
    JSON.stringify(
      Object.keys(localStorage)
        .filter((key) => !/pref|hint|annotate|guide|zoom|recent|welcome/i.test(key))
        .sort()
        .map((key) => [key, localStorage.getItem(key)]),
    ),
  );

for (const tool of toolIds) {
  test(`${tool}: Start again offers Undo that restores the resource`, async ({ page }) => {
    await page.goto(`/tools/${tool}`);
    const bar = page.getByRole("group", { name: "Resource utilities", exact: true });
    await expect(bar).toBeVisible();
    // Make a real change first: replace the starter with an example's worked version (one undoable step).
    await page.getByRole("button", { name: "Examples", exact: true }).click();
    const gallery = page.getByRole("dialog");
    // Two-way tables and sample spaces open on their first example (wave B), so its worked version is no change:
    // they take the second example's.
    await gallery.getByRole("button", { name: /worked|answers|complete/i }).nth(["two-way-table", "sample-space"].includes(tool) ? 1 : 0).click();
    await expect(gallery).toHaveCount(0);
    await expect(bar.getByRole("button", { name: "Undo", exact: true })).toHaveAttribute("title", "Undo use worked version (Ctrl+Z)");
    // Wait for the autosave to settle on the worked version.
    let before = "";
    await expect.poll(async () => {
      const now = await saved(page);
      const settled = now === before && now !== "[]";
      before = now;
      return settled;
    }, { intervals: [700] }).toBe(true);

    await bar.getByRole("button", { name: "Start again", exact: true }).click();
    // The notice sits in an always-mounted polite live region.
    const notice = page.locator('[aria-live="polite"] .editor-reset-notice').filter({ hasText: "Started again." });
    const confirm = page.getByRole("dialog").last();
    await expect(notice.or(confirm)).toBeVisible();
    if (await confirm.isVisible()) {
      // A confirmation asks a reset question; its confirm button is the dialog's last action, after Cancel.
      await expect(confirm.getByRole("heading").first()).toHaveText(/^(Reset|Start a (new|fresh))\b/);
      await expect(confirm.getByRole("button", { name: "Cancel", exact: true })).toBeVisible();
      await confirm.getByRole("button").last().click();
    }
    await expect(notice).toBeVisible();
    await expect(bar.getByRole("button", { name: "Undo", exact: true })).toHaveAttribute("title", /^Undo (reset|start a new)/);
    await expect.poll(() => saved(page)).not.toBe(before);

    await notice.getByRole("button", { name: "Undo start again", exact: true }).click();
    await expect(notice).toHaveCount(0);
    await expect.poll(() => saved(page)).toBe(before);
    // Focus stays in the toolbar, and redoing the reset does not bring the notice back.
    await expect(bar.locator(":focus")).toHaveCount(1);
    await bar.getByRole("button", { name: "Redo", exact: true }).click();
    await expect(notice).toHaveCount(0);
  });
}
