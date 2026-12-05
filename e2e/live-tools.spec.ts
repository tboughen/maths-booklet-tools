import { expect, test } from "@playwright/test";

test("a cube net folds into a box and the graph shows nothing until asked", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/live-tools");
  await expect(page.locator(".live-nets-face")).toHaveCount(6);
  await page.locator(".live-nets-face").first().click();
  await expect(page.getByRole("button", { name: "Take the dot off this face" })).toHaveCount(1);
  await page.getByRole("slider", { name: "Fold" }).fill("100");
  await expect(page.getByRole("button", { name: "Next fold" })).toBeDisabled();
  await page.getByRole("button", { name: "Unfold" }).click();

  await page.getByRole("tab", { name: "Straight-line graphs" }).click();
  await expect(page).toHaveURL(/\/live-tools\?live=graph&m=2&c=1/);
  await expect(page.locator(".live-graph-svg")).not.toContainText("2x");
  await page.getByRole("button", { name: "Next value" }).click();
  await expect(page.getByRole("button", { name: "y is −3 when x is −2" })).toBeVisible();
  await page.getByRole("button", { name: "Draw line" }).click();
  await page.getByRole("button", { name: "Equation" }).click();
  await expect(page.locator(".live-graph-svg")).toContainText("2x");
  expect(errors).toEqual([]);
});

test("a graph link opens its own line and table", async ({ page }) => {
  await page.goto("/live-tools?live=graph&m=-1&c=4&from=0&to=4");
  await expect(page.getByRole("tab", { name: "Straight-line graphs" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".live-graph-table td")).toHaveCount(10);
});
