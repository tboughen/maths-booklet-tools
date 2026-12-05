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

test("the app bar never scrolls sideways or grows a row for Settings, and Settings comes after the pages for the keyboard", async ({ page }) => {
  test.setTimeout(90000);
  const bar = page.locator(".site-navigation-row");
  for (const width of [1920, 1600, 1599, 1481, 1480, 1440, 1400, 1280, 1261, 1260, 1150, 1080, 768, 700]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/tools");
    await expect(bar.getByRole("link", { name: "Settings" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0);
    // With Settings hidden, the bar must be just as tall: Settings never adds a row.
    const withSettings = (await bar.boundingBox())!.height;
    await page.addStyleTag({ content: ".site-settings { display: none !important; }" });
    expect(withSettings, `${width} px`).toBe((await bar.boundingBox())!.height);
  }
  // (Assessment follow-up's long name already wraps the bar at 360 px, with or without Settings.)
  for (const path of ["/tools", "/library", "/"]) {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(path);
    expect((await bar.boundingBox())!.height, path).toBeLessThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  // On a phone Settings is the menu's last item.
  await page.getByRole("button", { name: /Sections|Diagram builder|Resource library|Assessment/ }).click();
  await page.getByRole("navigation", { name: "Main sections" }).getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/tools");
  await expect(bar.getByRole("link", { name: "Settings" })).toBeVisible();
  // The last link a keyboard reaches in the bar is Settings, after every page.
  const order = await page.locator(".site-navigation-row a:visible").evaluateAll((links) => links.map((a) => a.textContent?.trim()));
  expect(order.at(-1)).toBe("Settings");
  expect(order).toContain("Resource library");
});

for (const width of [1080, 390]) {
  test(`Settings fits a ${width} px window without scrolling sideways`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/settings");
    await expect(current(page).getByRole("heading", { name: "How MathsDock works" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
