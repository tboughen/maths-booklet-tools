import { expect, type Page } from "@playwright/test";

/**
 * Tools open on a finished plain example when nothing is saved (campaign change 3).
 * Tests that build a resource from nothing press Start again first, as a teacher would.
 */
export async function startBlank(page: Page) {
  await page.getByRole("button", { name: "Start again", exact: true }).click();
  // Most tools ask first; one still on its untouched example has nothing to lose and resets at once.
  const confirm = page.getByRole("dialog").last();
  const asked = await confirm.waitFor({ state: "visible", timeout: 2000 }).then(() => true, () => false);
  if (asked) {
    // The confirm button is the dialog's last action, after Cancel.
    await confirm.getByRole("button").last().click();
  }
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

/** Opens a tool's folded cards ("More options" and the like) for tests that use the rarer tools. */
export async function openFolds(page: Page, tool: string, titles: string[]) {
  await page.addInitScript(
    ({ tool, titles }) => {
      for (const title of titles) localStorage.setItem(`mathsdock:fold:${tool}:${title}`, "open");
    },
    { tool, titles },
  );
}
