import { test, expect } from "./release-fixtures";

const key = "maths-booklet-tools:graph-envelope:v1";
const saved = async (page: import("@playwright/test").Page) =>
  JSON.parse((await page.evaluate((k) => localStorage.getItem(k), key)) ?? "null")?.document;

test("a journey typed as stages draws a distance–time graph, then a speed–time graph, undoably", async ({ page }) => {
  await page.goto("/tools/graph");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/tools/graph?mode=travel");
  await expect(page).toHaveURL(/\/tools\/graph$/);
  const card = page.getByRole("dialog", { name: "Distance–time and speed–time" });
  const open = page.getByRole("button", { name: "Distance–time or speed–time", exact: true });
  const draw = card.getByRole("button", { name: "Draw graph", exact: true });

  // The example journey on clock times: an empty graph is drawn straight away, and the dialog closes.
  await draw.click();
  await expect(card).toHaveCount(0);
  await expect.poll(async () => (await saved(page))?.objects).toHaveLength(3);
  const first = await saved(page);
  expect(first.axes.x).toMatchObject({ origin: 540, format: "time", title: "Time" });
  expect(first.axes.y).toMatchObject({ title: "Distance from home (km)" });
  expect(first.grid).toBe("2mm");
  await expect(page.locator(".graph-canvas")).toContainText("Distance from");

  await open.click();
  await card.getByRole("button", { name: "Speed–time", exact: true }).click();
  await card.getByLabel("Time in").selectOption("seconds");
  await card.getByLabel("Stage 1 time taken").fill("abc");
  await draw.click();
  await expect(card.getByRole("alert")).toContainText("Stage 1: type the time taken as a number");
  await card.getByLabel("Stage 1 time taken").fill("10");
  await card.getByLabel("Stage 1 speed at end").fill("20");
  await card.getByLabel("Stage 2 speed at end").fill("20");
  await card.getByLabel("Stage 2 shade area").check();
  await card.getByLabel("Stage 3 pupils draw").check();
  await draw.click();

  // A drawn graph is only replaced after confirming, and the replacement is one undo step.
  const dialog = page.getByRole("dialog", { name: "Replace this graph with the journey?" });
  await dialog.getByRole("button", { name: "Draw graph" }).click();
  await expect.poll(async () => (await saved(page))?.axes.y.title).toBe("Speed (m/s)");
  const second = await saved(page);
  expect(second.objects.map((o: { kind: string }) => o.kind)).toEqual(["polygon", "straight", "straight", "straight"]);
  expect(second.objects[3].answerOnly).toBe(true);
  await page.getByRole("button", { name: /^Undo/ }).click();
  await expect.poll(async () => (await saved(page))?.axes.y.title).toBe("Distance from home (km)");

  // Escape closes the dialog; a link followed later in the visit, while the Graph tool stays mounted, opens it again.
  await open.click();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await page.getByRole("link", { name: "Diagram builder" }).first().click();
  await expect(page).toHaveURL(/\/tools$/);
  await page.evaluate(() => {
    (window as unknown as { stayed: boolean }).stayed = true;
    history.pushState({}, "", "/tools/graph?mode=travel");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(draw).toBeVisible();
  await expect(page).toHaveURL(/\/tools\/graph$/);
  expect(await page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true);
});
