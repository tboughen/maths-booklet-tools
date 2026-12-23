import { test, expect, type Page } from "@playwright/test";
import { canonical, create, type Envelope } from "../packages/money-core/src";
import { examples } from "../packages/money-core/src/examples";

const key = "maths-booklet-tools:money:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/money");
  await expect(art(page)).toBeVisible();
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
const art = (page: Page) => page.getByTestId("money-resource").locator("svg");
const answers = (page: Page) => page.getByLabel("Teacher copy: show answers");

test("types a coin's label, makes it a pupil space, and undoes", async ({ page }) => {
  await boot(page, create());
  const target = page.getByRole("button", { name: /^Edit the label of item B \(2p coin\)/ });
  await target.click();
  await expect(page.getByRole("textbox", { name: "Text of the label of item B (2p coin)" })).toBeFocused();
  await page.keyboard.type("2p");
  await page.keyboard.press("Enter");
  await expect(art(page).locator("text", { hasText: /^2p$/ })).toHaveCount(1);
  await target.dblclick();
  expect((await saved(page)).document.items[1].label).toEqual({ text: "2p", show: "hidden" });
  await expect(art(page).locator("text", { hasText: /^2p$/ })).toHaveCount(0);
  await answers(page).check();
  await expect(art(page).locator("text", { hasText: /^2p$/ })).toHaveCount(1);
  await answers(page).uncheck();
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.items[1].label).toEqual({ text: "", show: "show" });
});

test("turns coins to heads, mixes heads and tails, swaps a coin for a note and labels it only on request", async ({ page }) => {
  await boot(page, create());
  // A coin's own settings live in its box on the drawing; the whole-set sides sit in More options (NUM-23).
  await page.getByRole("button", { name: "Edit item A (1p coin)" }).click();
  await page.getByRole("combobox", { name: "Side of item A (1p coin)" }).selectOption("heads");
  expect((await saved(page)).document.items[0].face).toBe("heads");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "More options", exact: true }).click();
  await page.getByRole("button", { name: "All heads" }).click();
  expect((await saved(page)).document.items.map((i: { face: string }) => i.face)).toEqual(["heads", "heads", "heads", "heads"]);
  await page.getByRole("button", { name: "Mix heads and tails" }).click();
  expect((await saved(page)).document.items.map((i: { face: string }) => i.face)).toEqual(["value", "heads", "value", "heads"]);
  await page.getByRole("button", { name: "All value side" }).click();
  // A click on the coin opens its box: swap it for a note.
  await page.getByRole("button", { name: "Edit item D (10p coin)" }).click();
  await page.getByRole("combobox", { name: "What item D (10p coin) is" }).selectOption("note:£10");
  const d = (await saved(page)).document;
  expect(d.items[3]).toMatchObject({ type: "note", note: "£10", label: { text: "", show: "show" } });
  // Nothing is labelled for the teacher until they press the button.
  await page.getByRole("button", { name: "Label it £10" }).click();
  expect((await saved(page)).document.items[3].label).toEqual({ text: "£10", show: "show" });
  await page.getByRole("button", { name: "Add a space" }).click();
  expect((await saved(page)).document.items.at(-1)).toMatchObject({ type: "space", answer: { text: "", show: "show" } });
});

test("a total line keeps a typed, hidden answer out of the pupil copy and is never worked out", async ({ page }) => {
  await boot(page, create());
  // The total line sits with Add a coin, in the first card (NUM-23).
  await page.getByRole("checkbox", { name: "Total line" }).check();
  expect((await saved(page)).document.total).toEqual({ word: "Total", value: { text: "", show: "show" } });
  const answer = page.getByRole("textbox", { name: "Total answer" });
  await answer.fill("18p");
  await answer.press("Enter");
  await page.getByRole("group", { name: "Total" }).getByRole("button", { name: "Pupil space" }).click();
  expect((await saved(page)).document.total.value).toEqual({ text: "18p", show: "hidden" });
  await expect(art(page).locator("text", { hasText: /18p/ })).toHaveCount(0);
  await answers(page).check();
  await expect(art(page).locator("text", { hasText: /18p/ })).toHaveCount(1);
});

test("draws the artwork in millimetres, one unit to a millimetre, so coins keep their actual size", async ({ page }) => {
  await boot(page, create());
  const svg = await art(page).evaluate((s) => ({ width: s.getAttribute("width"), viewBox: s.getAttribute("viewBox") }));
  expect(svg.width).toMatch(/mm$/);
  expect(Number.parseFloat(svg.width!)).toBeCloseTo(Number(svg.viewBox!.split(" ")[2]), 3);
});

test("hiding a whole group never turns a left-out blank into a printed blank", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "how-much")!.make(false));
  await page.getByRole("group", { name: "Coin and note labels" }).getByRole("button", { name: "Pupil space" }).click();
  expect((await saved(page)).document.items.map((i: { label: { show: string } }) => i.label.show)).toEqual(["omit", "omit", "omit", "omit"]);
});

test("typed coins draw in order as one undo step; a coin that stays keeps its label, and nothing is added up", async ({ page }) => {
  await boot(page, create());
  await page.getByRole("button", { name: /^Edit the label of item B \(2p coin\)/ }).click();
  await page.getByRole("textbox", { name: "Text of the label of item B (2p coin)" }).fill("2p");
  await page.keyboard.press("Enter");
  const typed = page.getByRole("textbox", { name: "Type the coins" });
  await typed.fill("1p 2p 35p");
  await typed.press("Enter");
  await expect(page.getByText('"35p" is not a UK coin or note.', { exact: false })).toBeVisible();
  await typed.fill("1p 2p £1 ?");
  await typed.press("Enter");
  const d = (await saved(page)).document;
  expect(d.items.map((i: { type: string; coin?: string }) => i.coin ?? i.type)).toEqual(["1p", "2p", "£1", "space"]);
  expect(d.items[1].label).toEqual({ text: "2p", show: "show" });
  expect(d.items[2].label).toEqual({ text: "", show: "show" });
  expect(d.total).toBeUndefined();
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  expect((await saved(page)).document.items.map((i: { coin?: string }) => i.coin)).toEqual(["1p", "2p", "5p", "10p"]);
});
