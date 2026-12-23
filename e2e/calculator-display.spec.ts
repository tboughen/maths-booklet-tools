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

test("double-clicking the power leaves it for pupils, and undo brings it back", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("button", { name: "Power of 10 12: shown" }).dblclick();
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
  await page.getByRole("button", { name: "Key 5 (−): shown" }).dblclick();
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
  await page.getByRole("button", { name: "Key 5 (−): shown" }).dblclick();
  await field.fill("2.5 ×10^x (-) 7 =");
  await field.press("Enter");
  const keys = (await saved(page)).document.keys;
  expect(keys[4]).toEqual({ key: "(-)", state: "hidden" });
  expect(keys[5]).toEqual({ key: "7", state: "shown" });
  // A key's settings live in its options box (NUM-21): an empty key saves no key.
  await page.getByRole("button", { name: "Key 2 .: shown" }).click();
  const box = page.getByRole("dialog", { name: "Key 2" });
  await box.getByRole("button", { name: "Empty key, no answer" }).click();
  expect((await saved(page)).document.keys[1]).toEqual({ key: "", state: "blank" });
  await box.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page.getByText("Key 2 is empty. Choose a key first, then show it.").first()).toBeVisible();
  expect((await saved(page)).document.keys[1]).toEqual({ key: "", state: "blank" });
  await box.getByLabel("Key 2", { exact: true }).selectOption(".");
  expect((await saved(page)).document.keys[1]).toEqual({ key: ".", state: "hidden" });
});

test("a click opens the part's box; typing applies live as one undo step, Escape puts back the exact part", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("button", { name: "Result's number 1.312: shown" }).dblclick();
  expect((await saved(page)).document.display.result.mantissa).toEqual({ text: "1.312", state: "hidden" });
  const box = page.getByRole("dialog", { name: "Result's number" });
  const value = box.getByRole("textbox", { name: "Value of the result's number" });
  await expect(value).toBeFocused();
  // Clearing and retyping a pupil space keeps it a pupil space: the state is read when the visit began.
  await value.fill("");
  await value.fill("2.5");
  expect((await saved(page)).document.display.result.mantissa).toEqual({ text: "2.5", state: "hidden" });
  await value.press("Escape");
  expect((await saved(page)).document.display.result.mantissa).toEqual({ text: "1.312", state: "hidden" });
  await value.fill("4.");
  await value.fill("4.2");
  await value.press("Enter");
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  expect((await saved(page)).document.display.result.mantissa).toEqual({ text: "1.312", state: "hidden" });
});

test("keys that type a different sum from the input line get a quiet note; nothing changes", async ({ page }) => {
  await boot(page, create());
  const field = page.getByRole("textbox", { name: "Key sequence" });
  await field.fill("2.5 ×10^x 4 × 3 =");
  await field.press("Enter");
  await expect(page.getByText("The keys and the input line show different sums.")).toBeVisible();
  expect((await saved(page)).document.display.input.text).toBe("3.2×10^5×4.1×10^6");
  await field.fill("3.2 ×10^x 5 × 4.1 ×10^x 6 =");
  await field.press("Enter");
  await expect(page.getByText("The keys and the input line show different sums.")).toHaveCount(0);
});
