import { test, expect } from "./release-fixtures";

const current = (page: import("@playwright/test").Page) => page.locator(".site-page:not([hidden])");

test("Settings opens from the right of the app bar and shows How MathsDock works", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/tools");
  const link = page.locator(".site-navigation-row").getByRole("link", { name: "Settings" });
  const bar = await page.locator(".site-navigation-row").boundingBox();
  const box = await link.boundingBox();
  expect(box!.x + box!.width).toBeGreaterThan(bar!.x + bar!.width - 40);
  await link.click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(link).toHaveAttribute("aria-current", "page");
  await expect(current(page).getByRole("heading", { name: "How MathsDock works" })).toBeVisible();
  for (const lane of ["A new lesson", "A change to a lesson", "Cover", "An idea"])
    await expect(current(page).getByRole("heading", { name: new RegExp(`^${lane}`) })).toBeVisible();
  await expect(current(page).getByRole("table")).toContainText("About 15 minutes");
});

test("Suggest an improvement shares an idea naming its step", async ({ page }) => {
  let sent: unknown = null;
  await page.route("**/api/library/ideas", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { number: 9 } });
  });
  await page.goto("/settings?section=how-it-works");
  await current(page).getByRole("button", { name: "Suggest an improvement to Two reviewers" }).click();
  await current(page).getByLabel(/Your idea about/).fill("Show me what the reviewers found");
  await current(page).getByRole("button", { name: "Share idea" }).click();
  await expect(current(page).getByRole("status")).toContainText("Ideas column");
  expect(sent).toEqual({ action: "suggest", tag: "process", step: "A new lesson › Two reviewers", text: "Show me what the reviewers found" });
});

for (const width of [1080, 390]) {
  test(`Settings fits a ${width} px window without scrolling sideways`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/settings");
    await expect(current(page).getByRole("heading", { name: "How MathsDock works" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
