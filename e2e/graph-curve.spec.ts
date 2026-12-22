import { openFolds, startBlank } from "./blank-start";
import { test, expect } from "./release-fixtures";

const key = "maths-booklet-tools:graph-envelope:v1";
const saved = async (page: import("@playwright/test").Page) =>
  JSON.parse((await page.evaluate((k) => localStorage.getItem(k), key)) ?? "null")?.document;

test("a travel graph through points and its reading lines are added, edited, hidden and undone", async ({ page }) => {
  await openFolds(page, "graph", ["More options"]);
  await page.goto("/tools/graph");
  await page.evaluate((k) => localStorage.removeItem(k), key);
  await page.reload();
  await startBlank(page);
  const canvas = page.locator(".graph-canvas");

  await page.getByRole("button", { name: "Graph through points", exact: true }).click();
  await expect(canvas.locator(".graph-curve")).toHaveCount(1);
  const points = page.getByLabel("Graph points", { exact: true });
  await points.fill("(0, 0) (0, 0) (2, 3)");
  await points.press("Enter");
  await expect(page.getByText(/point 1 repeats/)).toBeVisible();
  await points.fill("(-4, -2) (-1, 1) (1, 1) (4, 3)");
  await points.press("Enter");
  await expect.poll(async () => (await saved(page))?.objects[0]?.points).toHaveLength(4);
  await page.getByRole("button", { name: "Smooth curve" }).click();
  await expect.poll(async () => (await saved(page))?.objects[0]?.smooth).toBe(true);

  await page.getByRole("button", { name: "Reading lines", exact: true }).click();
  await expect(canvas.locator(".graph-reading")).toHaveCount(1);
  await page.getByRole("button", { name: "x value" }).click();
  await page.getByRole("button", { name: "On the pupil copy" }).click();
  await expect.poll(async () => (await saved(page))?.objects[1]).toMatchObject({ kind: "reading", read: "x", answerOnly: true });

  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => (await saved(page))?.objects[1]?.answerOnly).toBeUndefined();
});

test("an axis letter such as t prints at the arrow beside the title", async ({ page }) => {
  await openFolds(page, "graph", ["More options"]);
  await page.goto("/tools/graph");
  await page.evaluate((k) => localStorage.removeItem(k), key);
  await page.reload();
  await startBlank(page);
  await page.getByText("Exam-style axes and grid").click();
  const letter = page.getByLabel("x-axis letter", { exact: true });
  await letter.fill("tt");
  await letter.press("Enter");
  await expect(page.getByText("Use one letter, such as t or v.")).toBeVisible();
  await letter.fill("t");
  await letter.press("Enter");
  await expect.poll(async () => (await saved(page))?.axes.x.name).toBe("t");
  await expect(page.locator(".graph-canvas .axis-name--x")).toHaveText("𝑡");
});

test("a tangent and trapezium strips are added to a graph through points as hidden answers, and a circle is drawn", async ({ page }) => {
  await openFolds(page, "graph", ["More options"]);
  await page.goto("/tools/graph");
  await page.evaluate((k) => localStorage.removeItem(k), key);
  await page.reload();
  await startBlank(page);
  const canvas = page.locator(".graph-canvas");

  await page.getByRole("button", { name: "Graph through points", exact: true }).click();
  const points = page.getByLabel("Graph points", { exact: true });
  await points.fill("(0, 0) (1, 1) (2, 4) (3, 9)");
  await points.press("Enter");
  await expect.poll(async () => (await saved(page))?.objects[0]?.points).toHaveLength(4);

  await page.getByLabel("Tangent at x", { exact: true }).fill("9");
  await page.getByRole("button", { name: "Draw tangent" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByLabel("Tangent at x", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Draw tangent" }).click();
  await expect.poll(async () => (await saved(page))?.objects[1]).toMatchObject({ kind: "straight", display: "segment", answerOnly: true });

  await page.getByRole("button", { name: /^Objects/ }).click();
  await page.getByRole("button", { name: /^Select Graph 1:/ }).click();
  await page.getByLabel("Strips from", { exact: true }).fill("0");
  await page.getByLabel("to", { exact: true }).fill("2");
  await page.getByLabel("Strips", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Draw strips" }).click();
  await expect.poll(async () => (await saved(page))?.objects.filter((o: { kind: string }) => o.kind === "polygon")).toHaveLength(2);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => (await saved(page))?.objects.filter((o: { kind: string }) => o.kind === "polygon")).toHaveLength(0);

  await page.getByRole("button", { name: "Add circle", exact: true }).click();
  await expect(canvas.locator(".graph-circle")).toHaveCount(1);
  const radius = page.getByLabel("Circle radius", { exact: true });
  await radius.fill("2");
  await radius.press("Enter");
  await expect.poll(async () => (await saved(page))?.objects.at(-1)).toMatchObject({ kind: "circle", radius: 2 });
});

test("an equation curve is added, retyped, given a tangent and undone", async ({ page }) => {
  await openFolds(page, "graph", ["More options"]);
  await page.goto("/tools/graph");
  await page.evaluate((k) => localStorage.removeItem(k), key);
  await page.reload();
  await startBlank(page);
  const canvas = page.locator(".graph-canvas");

  await page.getByRole("button", { name: "Equation curve", exact: true }).click();
  await expect(canvas.locator(".graph-function")).toHaveCount(1);
  const equation = page.getByLabel("Curve equation", { exact: true });
  await equation.fill("y = sin");
  await equation.press("Enter");
  await expect(page.getByText(/Write a trig graph/)).toBeVisible();
  await equation.fill("y = x² − 2x − 3");
  await equation.press("Enter");
  await expect.poll(async () => (await saved(page))?.objects[0]?.equation).toEqual({ family: "polynomial", a: 1, b: -2, c: -3 });

  await page.getByLabel("Tangent at x", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Draw tangent" }).click();
  await expect.poll(async () => (await saved(page))?.objects[1]).toMatchObject({ kind: "straight", answerOnly: true, start: { x: 0, y: -7 }, end: { x: 4, y: 1 } });
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => (await saved(page))?.objects).toHaveLength(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => (await saved(page))?.objects[0]?.equation).toEqual({ family: "polynomial", a: 1, b: 0, c: 0 });
});
