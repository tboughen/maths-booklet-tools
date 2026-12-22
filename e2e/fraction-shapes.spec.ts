import { test, expect, type Page } from "@playwright/test";
import { canonical, create, ANSWER_COLOUR, SHADE, type Envelope } from "../packages/fraction-core/src";
import { examples } from "../packages/fraction-core/src/examples";

const key = "maths-booklet-tools:fraction-shapes:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/fraction-shapes");
  await expect(art(page)).toBeVisible();
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
const art = (page: Page) => page.getByTestId("fraction-shapes-resource").locator(".pt-art svg");
const answers = (page: Page) => page.getByLabel("Teacher copy: show answers");

test("shades a part with a click, clears it with a second click, and undoes", async ({ page }) => {
  await boot(page, create());
  const part = page.getByRole("button", { name: /^Part 2 of shape A \(circle in 4 parts\)/ });
  await part.click();
  expect((await saved(page)).document.items[0].shaded.sort()).toEqual([0, 1]);
  await page.getByRole("button", { name: /^Part 2 of shape A/ }).click();
  expect((await saved(page)).document.items[0].shaded).toEqual([0]);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.items[0].shaded.sort()).toEqual([0, 1]);
});

test("parts pupils shade stay white on the pupil copy and show on the answers copy", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("checkbox", { name: "Pupils shade it (answers copy only)" }).check();
  await page.getByRole("button", { name: /^Part 3 of shape A/ }).click();
  expect((await saved(page)).document.items[0].answer).toEqual([2]);
  const shaded = () => art(page).locator(`[fill="${SHADE}"]`);
  expect(await art(page).innerHTML()).not.toContain(ANSWER_COLOUR);
  await expect(shaded()).toHaveCount(1);
  await answers(page).check();
  // The teacher copy on screen matches the answers download: the part pupils shade is drawn in answer red (USE-17).
  await expect(shaded()).toHaveCount(1);
  await expect(art(page).locator(`[fill="${ANSWER_COLOUR}"]`)).toHaveCount(1);
});

test("a hidden fraction label is a blank for pupils and prints stacked on the answers copy", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "decagon-shaded")!.make(false));
  await expect(art(page).locator("text", { hasText: /^10$/ })).toHaveCount(0);
  await answers(page).check();
  await expect(art(page).locator("text", { hasText: /^3$/ })).toHaveCount(1);
  await expect(art(page).locator("text", { hasText: /^10$/ })).toHaveCount(1);
});

test("changes a circle to a grid and keeps print size in millimetres", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("combobox", { name: "Shape A: type" }).first().selectOption("rectangle");
  expect((await saved(page)).document.items[0]).toMatchObject({ type: "rectangle", columns: 4, rows: 1 });
  const svg = await art(page).evaluate((s) => ({ width: s.getAttribute("width"), viewBox: s.getAttribute("viewBox") }));
  expect(svg.width).toMatch(/mm$/);
  expect(Number.parseFloat(svg.width!)).toBeCloseTo(Number(svg.viewBox!.split(" ")[2]), 3);
});
