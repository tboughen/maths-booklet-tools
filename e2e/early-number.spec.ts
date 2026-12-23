import { test, expect, type Page } from "@playwright/test";
import { canonical, create, type Envelope } from "../packages/early-number-core/src";
import { examples } from "../packages/early-number-core/src/examples";

const key = "maths-booklet-tools:early-number:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/early-number");
  await expect(art(page)).toBeVisible();
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
const art = (page: Page) => page.getByTestId("early-number-resource").locator("svg");
const answers = (page: Page) => page.getByLabel("Teacher copy: show answers");
const answerRed = (page: Page) => art(page).evaluate((s) => s.outerHTML.toLowerCase().includes("#cc0000"));

test("a click cycles a ten frame cell through counter, second colour and hidden answer, and undoes", async ({ page }) => {
  await boot(page, create());
  expect((await saved(page)).document.items[0].cells).toBe("aaaaaaa...");
  const cell = () => page.getByRole("button", { name: /^A cell 8:/ });
  await cell().click();
  await cell().click();
  await cell().click();
  expect((await saved(page)).document.items[0].cells).toBe("aaaaaaa?..");
  // A hidden answer counter is an empty cell for pupils and a red counter on the answers copy.
  expect(await answerRed(page)).toBe(false);
  await answers(page).check();
  expect(await answerRed(page)).toBe(true);
  await answers(page).uncheck();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.items[0].cells).toBe("aaaaaaa...");
});

test("types the frame's label, hides it for pupils and shows it only on the answers copy", async ({ page }) => {
  await boot(page, create());
  const target = page.getByRole("button", { name: /^Edit the label of item A \(ten frame\)/ });
  await target.click();
  await page.keyboard.type("7");
  await page.keyboard.press("Enter");
  await expect(art(page).locator("text", { hasText: /^7$/ })).toHaveCount(1);
  await target.dblclick();
  expect((await saved(page)).document.items[0].label).toEqual({ text: "7", show: "hidden" });
  await expect(art(page).locator("text", { hasText: /^7$/ })).toHaveCount(0);
  await answers(page).check();
  await expect(art(page).locator("text", { hasText: /^7$/ })).toHaveCount(1);
});

test("number track squares cycle printed, blank and hidden, keeping the two states apart", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "missing-numbers")!.make(false));
  const square = () => page.getByRole("button", { name: /^A square 2:/ });
  await square().click();
  let track = (await saved(page)).document.items[0];
  expect(track.blank).toContain(2);
  expect(track.hidden).not.toContain(2);
  await square().click();
  track = (await saved(page)).document.items[0];
  expect(track.blank).not.toContain(2);
  expect(track.hidden).toContain(2);
});

test("adds every kind of item from the Items card", async ({ page }) => {
  await boot(page, create());
  for (const name of ["Add counters or objects", "Add part-whole model", "Add number track", "Add number card"]) await page.getByRole("button", { name }).click();
  expect((await saved(page)).document.items.map((i: { type: string }) => i.type)).toEqual(["frame", "objects", "part-whole", "track", "card"]);
  await page.getByRole("button", { name: "More options", exact: true }).click();
  await page.getByRole("combobox", { name: "Print", exact: true }).selectOption("colour");
  expect((await saved(page)).document.print).toBe("colour");
});

test("draws the artwork in millimetres, one unit to a millimetre", async ({ page }) => {
  await boot(page, create());
  const svg = await art(page).evaluate((s) => ({ width: s.getAttribute("width"), viewBox: s.getAttribute("viewBox") }));
  expect(svg.width).toMatch(/mm$/);
  expect(Number.parseFloat(svg.width!)).toBeCloseTo(Number(svg.viewBox!.split(" ")[2]), 3);
});

test("adds a position scene, changes where the object is, and hides the position word only when asked", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("button", { name: "Add position scene" }).click();
  let scene = (await saved(page)).document.items[1];
  expect(scene).toMatchObject({ type: "scene", object: "ball", place: "box", position: "on", label: { text: "", show: "show" } });
  await page.getByRole("combobox", { name: "Item B: place" }).selectOption("table");
  await page.getByRole("combobox", { name: "Item B: position" }).selectOption("under");
  await page.getByRole("combobox", { name: "Item B: scene object" }).selectOption("teddy");
  scene = (await saved(page)).document.items[1];
  // Changing the picture never fills in the answer.
  expect(scene).toMatchObject({ object: "teddy", place: "table", position: "under", label: { text: "", show: "show" } });
  // A table never offers "in": only the positions that read one way are listed.
  await expect(page.getByRole("combobox", { name: "Item B: position" }).locator("option", { hasText: /^In$/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Hide “under” as the answer" }).click();
  expect((await saved(page)).document.items[1].label).toEqual({ text: "under", show: "hidden" });
  await expect(art(page).locator("text", { hasText: /^under$/ })).toHaveCount(0);
  await answers(page).check();
  await expect(art(page).locator("text", { hasText: /^under$/ })).toHaveCount(1);
  await answers(page).uncheck();
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.items[1].label).toEqual({ text: "", show: "show" });
});

test("the Items card opens one item at a time and uses the shared What pupils see words (NUM-22, NUM-24)", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("button", { name: "Add part-whole model" }).click();
  // The new item is open; the ten frame folds to one line.
  await expect(page.getByRole("button", { name: "A: ten frame" })).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("button", { name: /^B: part-whole/ })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("Click a circle to type its number; double-click it for a pupil space.")).toBeVisible();
  const label = page.getByRole("group", { name: "Item B: what pupils see of the label" });
  await expect(label.getByRole("button")).toHaveText(["Show", "Pupil space", "Leave out"]);
  await page.getByRole("button", { name: "A: ten frame" }).click();
  await expect(page.getByRole("combobox", { name: "Item A: pupil space counters" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^B: part-whole/ })).toHaveAttribute("aria-expanded", "false");
});
