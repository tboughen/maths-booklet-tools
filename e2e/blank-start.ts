import { expect, type Page } from "@playwright/test";

/**
 * Tools open on a finished plain example when nothing is saved (campaign change 3).
 * Tests that build a resource from nothing press Start again first, as a teacher would.
 */
export async function startBlank(page: Page) {
  await page.getByRole("button", { name: "Start again", exact: true }).click();
  const confirm = page.getByRole("dialog").last();
  await expect(confirm).toBeVisible();
  // The confirm button is the dialog's last action, after Cancel.
  await confirm.getByRole("button").last().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
