import { startBlank } from "./blank-start";
import { test, expect } from "./release-fixtures";
import { createGraph } from "../packages/graph-core/src/interchange";

const key = "maths-booklet-tools:graph-envelope:v1";
const SHOTS = process.env.GRAPH_EDEXCEL_SHOTS;
const travel = createGraph({
  axes: {
    x: { negativeSquares: 0, positiveSquares: 15, unitsPerSquare: 10, origin: 720, labelEvery: 3, format: "time", title: "Time of day" },
    y: { negativeSquares: 0, positiveSquares: 6, unitsPerSquare: 5, labelEvery: 2, title: "Distance from home (km)" },
  },
  grid: "2mm",
  objects: [
    { kind: "segment", id: "out", start: { x: 720, y: 0 }, end: { x: 765, y: 25 }, name: "L" },
    { kind: "point", id: "back", position: { x: 840, y: 0 }, name: "B", answerOnly: true },
  ],
});
const saved = async (page: import("@playwright/test").Page) =>
  JSON.parse((await page.evaluate((k) => localStorage.getItem(k), key)) ?? "null")?.document;

test("a saved Edexcel-style graph shows its titles, times, fine grid, names and answers in the editor", async ({ page }) => {
  await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key, raw: JSON.stringify(travel) });
  await page.goto("/tools/graph");
  const canvas = page.locator(".graph-canvas");
  await expect(canvas.locator(".axis-title")).toHaveText(["Time of day", "Distance fromhome (km)"]);
  await expect(canvas.locator(".axis-number text").first()).toHaveText("12 00");
  await expect(canvas.locator(".axis-name")).toHaveCount(0);
  await expect(canvas.locator(".grid-lines--fine line")).toHaveCount(15 * 4 + 6 * 4);
  await expect(canvas.locator(".object-name")).toHaveCount(2);
  await expect(canvas.locator(".object-name--answer")).toHaveCount(1);
  await expect(canvas.locator(".graph-point--answer")).toHaveCount(1);
  if (SHOTS) await page.locator(".graph-stage").screenshot({ path: `${SHOTS}/editor-travel.png` });
});

test("exam-style axis, grid, name and answer-only controls are undoable edits", async ({ page }) => {
  await page.goto("/tools/graph");
  await startBlank(page);
  await page.getByRole("button", { name: "Line by equation", exact: true }).click();
  await page.getByRole("button", { name: "Add line", exact: true }).click();
  // A typed line is drawn with its box shut, so it can be seen (ALG-07); clicking it opens the box.
  await expect(page.locator(".md-options-box")).toHaveCount(0);
  await page.getByRole("button", { name: /^Objects 1/ }).click();
  await page.getByRole("button", { name: /^Select / }).first().click();

  await page.getByLabel("Name printed beside the line").fill("l1");
  await page.getByLabel("Name printed beside the line").press("Enter");
  await expect(page.getByRole("alert")).toContainText("capital letter");
  await page.getByLabel("Name printed beside the line").fill("L1");
  await page.getByLabel("Name printed beside the line").press("Enter");
  await page.getByRole("button", { name: "On the pupil copy" }).click();
  await expect(page.locator(".graph-canvas .object-name--answer")).toHaveCount(1);

  await page.getByText("Exam-style axes and grid").click();
  await page.getByRole("group", { name: "Grid squares" }).getByRole("button", { name: "2 mm" }).click();
  // O is the default origin mark, as on Edexcel papers.
  await expect(page.getByRole("group", { name: "Origin label" }).getByRole("button", { name: "O" })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("x-axis title").fill("Time (s)");
  await page.getByLabel("x-axis title").press("Enter");
  await page.getByLabel("y-axis units per square").fill("10");
  await page.getByLabel("y-axis units per square").press("Enter");
  await page.getByLabel("y-axis numbering").selectOption("2");

  await expect(page.locator(".graph-canvas .axis-title")).toHaveText(["Time (s)"]);
  await expect(page.locator(".graph-canvas .axis-number--origin")).toHaveCount(0);
  await expect.poll(async () => (await saved(page))?.axes.y.labelEvery).toBe(2);
  const doc = await saved(page);
  expect(doc.grid).toBe("2mm");
  expect(doc.originLabel).toBeUndefined();
  expect(doc.axes.x.title).toBe("Time (s)");
  expect(doc.axes.y).toMatchObject({ unitsPerSquare: 10, labelEvery: 2 });
  expect(doc.objects[0]).toMatchObject({ name: "L1", answerOnly: true });

  // Each change is one undo step; undoing the numbering keeps the new scale.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => (await saved(page))?.axes.y).toEqual({ negativeSquares: 5, positiveSquares: 5, unitsPerSquare: 10 });

  // Times of day are typed as clock times.
  await page.getByRole("group", { name: "x-axis number format" }).getByRole("button", { name: "Times of day" }).click();
  await page.getByLabel("x-axis value where the axes cross").fill("09:00");
  await page.getByLabel("x-axis value where the axes cross").press("Enter");
  await expect.poll(async () => (await saved(page))?.axes.x.origin).toBe(540);
  expect((await saved(page)).axes.x).toMatchObject({ format: "time", origin: 540, title: "Time (s)" });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/editor-controls.png`, fullPage: true });
});

test("sketch axes show no grid or numbers, with the line's labels in the answer colour", async ({ page }) => {
  const sketch = createGraph({
    grid: "none",
    originLabel: "O",
    axes: { x: { negativeSquares: 3, positiveSquares: 4, unitsPerSquare: 1 }, y: { negativeSquares: 3, positiveSquares: 4, unitsPerSquare: 1 } },
    objects: [{ kind: "line", id: "l", equation: { kind: "slope", slope: -1.5, intercept: 3 }, answerOnly: true, labels: [{ at: { x: 0, y: 3 }, text: "3" }, { at: { x: 2, y: 0 }, text: "2" }] }],
  });
  await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key, raw: JSON.stringify(sketch) });
  await page.goto("/tools/graph");
  const canvas = page.locator(".graph-canvas");
  await expect(canvas.locator(".point-label--answer text:not(.text-halo)")).toHaveText(["3", "2"]);
  await expect(canvas.locator(".grid-lines line")).toHaveCount(0);
  // The only axis mark left is the italic O.
  await expect(canvas.locator(".axis-number text")).toHaveText(["𝑂"]);
  if (SHOTS) await page.locator(".graph-stage").screenshot({ path: `${SHOTS}/editor-sketch.png` });

  // The grid control turns sketch axes back into a numbered grid, as one undoable edit.
  await page.getByText("Exam-style axes and grid").click();
  await page.getByRole("group", { name: "Grid squares" }).getByRole("button", { name: "1 cm" }).click();
  await expect(canvas.locator(".grid-lines line")).toHaveCount(7 + 1 + 7 + 1);
  await expect.poll(async () => (await saved(page))?.grid).toBeUndefined();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => (await saved(page))?.grid).toBe("none");
  expect((await saved(page)).objects[0].labels).toHaveLength(2);
});

test("No axes leaves a plain centimetre grid for transformations, as one undoable edit", async ({ page }) => {
  await page.goto("/tools/graph");
  const canvas = page.locator(".graph-canvas");
  await expect(canvas.locator(".graph-axes")).toHaveCount(1);
  await page.getByText("Exam-style axes and grid").click();
  const axes = page.getByRole("group", { name: "Axes" });
  await axes.getByRole("button", { name: "No axes" }).click();
  await expect.poll(async () => (await saved(page))?.axesHidden).toBe(true);
  await expect(canvas.locator(".graph-axes")).toHaveCount(0);
  await expect(canvas.locator(".axis-number, .axis-name")).toHaveCount(0);
  await expect(canvas.locator(".grid-lines line")).toHaveCount(11 + 11);
  // Sketch axes need their axes, so the choice that would leave a blank page is off.
  await expect(page.getByRole("group", { name: "Grid squares" }).getByRole("button", { name: "Sketch" })).toBeDisabled();
  if (SHOTS) await page.locator(".graph-stage").screenshot({ path: `${SHOTS}/editor-plain-grid.png` });
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => "axesHidden" in ((await saved(page)) ?? {})).toBe(false);
  await expect(canvas.locator(".graph-axes")).toHaveCount(1);
});

test("a point prints its coordinates or a pupil blank, as an undoable edit", async ({ page }) => {
  const envelope = createGraph({ objects: [{ kind: "point", id: "p", position: { x: 2, y: -3 }, name: "A" }] });
  const raw = JSON.stringify(envelope);
  await page.addInitScript(({ key, raw }) => localStorage.setItem(key, raw), { key, raw });
  await page.goto("/tools/graph");
  // The selection is editor state (U35) and is never saved, so select the point in the Objects list.
  await page.locator(".objects-toggle").click();
  await page.getByRole("button", { name: /^Select Point 1:/ }).click();
  const canvas = page.locator(".graph-canvas");
  const select = page.getByLabel("Coordinates printed after the point");
  await select.selectOption("show");
  await expect(canvas.locator(".point-coordinates text:not(.text-halo)")).toHaveText(["(2, −3)"]);
  await expect.poll(async () => (await saved(page))?.objects[0].coordinates).toBe("show");
  await select.selectOption("blank");
  await expect(canvas.locator(".point-coordinates text:not(.text-halo)")).toHaveText(["( ……… , ……… )"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => (await saved(page))?.objects[0].coordinates).toBe("show");
  // Undo is a press away from the box beside the graph, so the box closes; the list opens it again.
  await page.getByRole("button", { name: /^Select Point 1:/ }).click();
  await select.selectOption("none");
  await expect(canvas.locator(".point-coordinates text")).toHaveCount(0);
  await expect.poll(async () => "coordinates" in ((await saved(page))?.objects[0] ?? {})).toBe(false);
});

test("bold lines are saved, drawn heavier and undoable; the grid keeps its weight (U111)", async ({ page }) => {
  await page.goto("/tools/graph");
  await page.getByText("Exam-style axes and grid").click();
  const canvas = page.locator(".graph-canvas");
  const width = (selector: string) => canvas.locator(selector).first().evaluate((el) => parseFloat(getComputedStyle(el).strokeWidth));
  const axes = await width(".graph-axes"),
    grid = await width(".grid-lines");
  await page.getByRole("group", { name: "Lines" }).getByRole("button", { name: "Bold" }).click();
  await expect.poll(async () => (await saved(page))?.lines).toBe("bold");
  await expect.poll(() => width(".graph-axes")).toBeCloseTo(axes * 1.5, 2);
  expect(await width(".grid-lines")).toBeCloseTo(grid, 3);
  await page.getByRole("group", { name: "Lines" }).getByRole("button", { name: "Normal" }).click();
  await expect.poll(async () => JSON.stringify(await saved(page))).not.toContain('"lines"');
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => (await saved(page))?.lines).toBe("bold");
});
