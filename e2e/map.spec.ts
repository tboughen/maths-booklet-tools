import { test, expect, type Page } from "@playwright/test";
import { canonical, create, type Envelope } from "../packages/map-core/src";
import { examples } from "../packages/map-core/src/examples";

const key = "maths-booklet-tools:map:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/map");
  await expect(art(page)).toBeVisible();
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
const art = (page: Page) => page.getByTestId("map-resource").locator("svg");
const answers = (page: Page) => page.getByLabel("Teacher copy: show answers");
const answerRed = (page: Page) => art(page).evaluate((s) => s.outerHTML.toLowerCase().includes("#cc0000"));

test("adds a lake, names it, drags a point and undoes each step", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("combobox", { name: "New feature type" }).selectOption("lake");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  let d = (await saved(page)).document;
  expect(d.features.map((f: { type: string }) => f.type)).toEqual(["island", "lake"]);
  const name = page.getByRole("textbox", { name: "Feature name" });
  await name.fill("Lake Arden");
  await name.press("Enter");
  await expect(art(page).locator("text", { hasText: "Lake Arden" })).toHaveCount(1);
  const before = (await saved(page)).document.features[1].points[0];
  const handle = page.getByRole("button", { name: /^Lake point 1 at/ });
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2 + 30, { steps: 5 });
  await page.mouse.up();
  d = (await saved(page)).document;
  expect(d.features[1].points[0]).not.toEqual(before);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.features[1].points[0]).toEqual(before);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.features).toHaveLength(1);
});

test("a hidden scale leaves a gap for pupils and prints in red only on the answers copy", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("button", { name: "Scale", exact: true }).click();
  await page.getByRole("group", { name: "Scale value: what pupils see" }).getByRole("button", { name: "Pupil space" }).click();
  expect((await saved(page)).document.scale.value).toEqual({ text: "1 km", show: "hidden" });
  await expect(art(page).locator("text", { hasText: "1 km" })).toHaveCount(0);
  expect(await answerRed(page)).toBe(false);
  await answers(page).check();
  await expect(art(page).locator("tspan", { hasText: "1 km" })).toHaveCount(1);
  expect(await answerRed(page)).toBe(true);
});

test("the accuracy note and crosses are map settings, and the example keeps its bank source", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "towns-in-a-box")!.make(false));
  await page.getByRole("button", { name: "More options", exact: true }).click();
  await page.getByRole("combobox", { name: "Accuracy note" }).selectOption("not-accurate");
  await expect(art(page).locator("text", { hasText: "Diagram NOT accurately drawn" })).toHaveCount(1);
  await page.getByRole("combobox", { name: "Place crosses" }).selectOption("plain");
  const d = (await saved(page)).document;
  expect(d).toMatchObject({ accuracy: "not-accurate", crosses: "plain" });
  expect(d.drawing).not.toHaveProperty("caption");
});

test("draws the artwork in millimetres, one unit to a millimetre", async ({ page }) => {
  await boot(page, create());
  const svg = await art(page).evaluate((s) => ({ width: s.getAttribute("width"), viewBox: s.getAttribute("viewBox") }));
  expect(svg.width).toBe("143mm");
  expect(Number.parseFloat(svg.width!)).toBeCloseTo(Number(svg.viewBox!.split(" ")[2]), 3);
});
