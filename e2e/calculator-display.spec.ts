import { test, expect, type Page } from "@playwright/test";
import { canonical, create, ANSWER_COLOUR, type Envelope } from "../packages/calculator-core/src";
import { examples } from "../packages/calculator-core/src/examples";

const key = "maths-booklet-tools:calculator-display:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/calculator-display");
  await expect(art(page)).toBeVisible();
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
const art = (page: Page) => page.getByTestId("calculator-resource").locator(".pt-art svg");
const answers = (page: Page) => page.getByLabel("Teacher copy: show answers");
const ex = (id: string) => examples.find((x) => x.id === id)!.make(false);

test("a hidden result is a blank box for pupils and red on the answers copy, at a true-size 60 mm panel", async ({ page }) => {
  await boot(page, ex("fraction-display"));
  expect(await art(page).getAttribute("width")).toBe("62mm");
  expect(await art(page).innerHTML()).not.toContain("2.625");
  expect(await art(page).innerHTML()).not.toContain(ANSWER_COLOUR);
  await answers(page).check();
  await expect(art(page).locator("text", { hasText: "2.625" })).toHaveAttribute("fill", ANSWER_COLOUR);
});

test("clicking the power leaves it for pupils, and undo brings it back", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("button", { name: "Power of 10 12: shown" }).click();
  expect((await saved(page)).document.display.result.exponent).toEqual({ text: "12", state: "hidden" });
  await expect(art(page).locator("text", { hasText: /^12$/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.display.result.exponent).toEqual({ text: "12", state: "shown" });
});

test("typing a key sequence makes true-size keys; a key can be left for pupils", async ({ page }) => {
  await boot(page, create());
  const field = page.getByRole("textbox", { name: "Key sequence" });
  await field.fill("2.5 ×10^x (-) 4 =");
  await field.press("Enter");
  const keys = (await saved(page)).document.keys;
  expect(keys.map((k: { key: string }) => k.key)).toEqual(["2", ".", "5", "×10^x", "(-)", "4", "="]);
  await expect(art(page).locator('rect[width="9"][height="6.5"]')).toHaveCount(7);
  await page.getByRole("button", { name: "Key 5 (−): shown" }).click();
  expect((await saved(page)).document.keys[4]).toEqual({ key: "(-)", state: "hidden" });
});

test("an invalid result keeps the draft with its reason and saves nothing", async ({ page }) => {
  await boot(page, create());
  const field = page.getByRole("textbox", { name: "Result's number" });
  await field.fill("3.2.1");
  await field.press("Enter");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/decimal such as 3.2/).first()).toBeVisible();
  expect((await saved(page)).document.display.result.mantissa.text).toBe("1.312");
});

test("retyping the key sequence keeps hidden keys that did not change; a blank key needs a key before it is shown", async ({ page }) => {
  await boot(page, create());
  const field = page.getByRole("textbox", { name: "Key sequence" });
  await field.fill("2.5 ×10^x (-) 4 =");
  await field.press("Enter");
  await page.getByRole("button", { name: "Key 5 (−): shown" }).click();
  await field.fill("2.5 ×10^x (-) 7 =");
  await field.press("Enter");
  const keys = (await saved(page)).document.keys;
  expect(keys[4]).toEqual({ key: "(-)", state: "hidden" });
  expect(keys[5]).toEqual({ key: "7", state: "shown" });
  await page.getByLabel("Key 2: pupils see").selectOption("blank");
  expect((await saved(page)).document.keys[1]).toEqual({ key: "", state: "blank" });
  await page.getByLabel("Key 2: pupils see").selectOption("shown");
  await expect(page.getByText("Key 2 is blank. Choose a key first.").first()).toBeVisible();
  expect((await saved(page)).document.keys[1]).toEqual({ key: "", state: "blank" });
  await page.getByLabel("Key 2", { exact: true }).selectOption(".");
  expect((await saved(page)).document.keys[1]).toEqual({ key: ".", state: "hidden" });
});
