import { test, expect, type Page } from "@playwright/test";
import { canonical, create, ANSWER_COLOUR, type Envelope } from "../packages/pattern-core/src";
import { examples } from "../packages/pattern-core/src/examples";

const key = "maths-booklet-tools:patterns:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/patterns");
  await expect(art(page)).toBeVisible();
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
const art = (page: Page) => page.getByTestId("patterns-resource").locator(".pt-art svg");
const answers = (page: Page) => page.getByLabel("Teacher copy: show answers");

test("the pattern to draw is blank paper for pupils and drawn on the answers copy", async ({ page }) => {
  await boot(page, create());
  expect(await art(page).innerHTML()).not.toContain(ANSWER_COLOUR);
  // Pupils see patterns 1 to 3 (3 + 5 + 7 squares) and a blank grid; the answers copy also draws pattern 4's 9 squares.
  await expect(art(page).locator('rect[width="7"]')).toHaveCount(15);
  await answers(page).check();
  await expect(art(page).locator('rect[width="7"]')).toHaveCount(24);
});

test("clicking a pattern leaves it for pupils to draw, and undo brings it back", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("button", { name: "Pattern number 3: drawn" }).click();
  expect((await saved(page)).document.pattern.steps[2]).toEqual({ n: 3, state: "draw" });
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.pattern.steps[2]).toEqual({ n: 3, state: "drawn" });
});

test("changes tiles and adds the next pattern without counting for pupils", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("combobox", { name: "Made of" }).selectOption("counter");
  await page.getByRole("button", { name: "Add the next pattern" }).click();
  const p = (await saved(page)).document.pattern;
  expect(p.tile).toBe("counter");
  expect(p.steps.map((s: { n: number }) => s.n)).toEqual([1, 2, 3, 4, 5]);
  await expect(art(page).locator("text", { hasText: /^\d+$/ })).toHaveCount(0);
});

test("a repeating pattern's gap is a dashed box for pupils; a click fills it", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "fill-the-gap")!.make(false));
  await page.getByRole("button", { name: "Place 5: a gap" }).click();
  expect((await saved(page)).document.pattern.gaps).toEqual([7]);
  await page.getByRole("button", { name: "Place 2: a shape" }).click();
  expect((await saved(page)).document.pattern.gaps).toEqual([1, 7]);
});
