import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { canonical, create, ANSWER_COLOUR, type Envelope } from "../packages/measure-core/src";
import { examples } from "../packages/measure-core/src/examples";

const key = "maths-booklet-tools:measures:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/measures");
  await expect(art(page)).toBeVisible();
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
const art = (page: Page) => page.getByTestId("measures-resource").locator(".pt-art svg");
const answers = (page: Page) => page.getByLabel("Teacher copy: show answers");
const settings = (page: Page) => page.getByRole("complementary", { name: "Measures settings" });

test("the ruler prints true size: centimetre ticks 10 mm apart in a millimetre SVG", async ({ page }) => {
  await boot(page, create());
  const svg = await art(page).evaluate((s) => ({ width: s.getAttribute("width"), viewBox: s.getAttribute("viewBox") }));
  expect(svg.width).toMatch(/mm$/);
  expect(Number.parseFloat(svg.width!)).toBeCloseTo(Number(svg.viewBox!.split(" ")[2]), 3);
  const numbers = await art(page).locator("text").evaluateAll((ts) => ts.filter((t) => /^\d+$/.test(t.textContent ?? "")).map((t) => Number(t.getAttribute("x"))));
  expect(numbers).toHaveLength(11);
  numbers.slice(1).forEach((x, k) => expect(x - numbers[k]).toBeCloseTo(10, 6));
});

test("changing the object's length is one undo step and the ruler grows only when asked", async ({ page }) => {
  await boot(page, create());
  await settings(page).getByRole("combobox", { name: "Object length (cm)" }).selectOption("9");
  expect((await saved(page)).document.picture.objectCm).toBe(9);
  await settings(page).getByRole("combobox", { name: "Starts at (cm)" }).selectOption("3");
  // 3 + 9 runs past the 10 cm ruler: refused with a reason, nothing saved.
  await expect(page.getByText(/runs past the end of the 10 cm ruler/).first()).toBeVisible();
  expect((await saved(page)).document.picture.startCm).toBe(0);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.picture.objectCm).toBe(7);
});

test("a hidden reading is a dotted line for pupils and prints on the answers copy", async ({ page }) => {
  await boot(page, create());
  await settings(page).getByRole("button", { name: "Use the drawn value as a hidden answer" }).click();
  expect((await saved(page)).document.picture.reading).toEqual({ text: "7", show: "hidden" });
  expect(await art(page).innerHTML()).not.toContain(ANSWER_COLOUR);
  await expect(art(page).locator("line[stroke-dasharray]")).toHaveCount(1);
  await answers(page).check();
  // The answers copy prints the reading over the line (7 appears twice: the ruler's 7 and the reading).
  await expect(art(page).locator("text", { hasText: /^7$/ })).toHaveCount(2);
  await expect(art(page).locator("line[stroke-dasharray]")).toHaveCount(0);
});

test("clicking a letter rings it on the answers copy only; undo clears it", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "balance-heavier")!.make(false));
  await page.getByRole("button", { name: "Letter B: not ringed" }).click();
  expect((await saved(page)).document.picture.answer).toEqual([0, 1]);
  await expect(art(page).locator("circle[r='3.2']")).toHaveCount(0);
  await answers(page).check();
  await expect(art(page).locator("circle[r='3.2']")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.picture.answer).toEqual([0]);
});

test("switches to a scale dial and moves the pointer onto a tick", async ({ page }) => {
  await boot(page, create());
  await settings(page).getByRole("combobox", { name: "Picture" }).selectOption("dial");
  await settings(page).getByRole("combobox", { name: "Pointer at (kg)" }).selectOption("7.5");
  expect((await saved(page)).document.picture).toMatchObject({ type: "dial", unit: "kg", value: 7.5 });
});

test("the PNG and PDF downloads keep the ruler's true size", async ({ page }, info) => {
  await boot(page, create());
  const svg = await art(page).evaluate((s) => Number.parseFloat(s.getAttribute("width")!));
  const save = async (label: string, name: string) => {
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: label, exact: true }).click();
    const path = process.env.MEASURES_PROOF ? `${process.env.MEASURES_PROOF}/${name}` : info.outputPath(name);
    await (await download).saveAs(path);
    return readFileSync(path);
  };
  const png = await save("Download PNG (600 ppi)", "ruler.png");
  // PNG width in pixels at 600 ppi is the millimetre width exactly (to the pixel).
  expect(Math.abs(png.readUInt32BE(16) - (svg / 25.4) * 600)).toBeLessThanOrEqual(1);
  const pdf = await save("Download PDF (actual size)", "ruler.pdf");
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
});

test("an empty reading says it is a blank, and a new picture announces the answer it replaces (GEO-26)", async ({ page }) => {
  await boot(page, create());
  // The default blank prints a dotted line with nothing saved: said in words, not counted as a pupil space.
  await expect(page.getByTestId("copy-status")).toContainText("no pupil spaces yet");
  await expect(settings(page).getByText("Nothing typed: pupils see a dotted line, and the answers copy matches the pupil copy.")).toBeVisible();
  await settings(page).getByRole("button", { name: "Use the drawn value as a hidden answer" }).click();
  await expect(page.getByTestId("copy-status")).toContainText("1 pupil space (1 with answer)");
  await expect(settings(page).getByText(/^Nothing typed/)).toHaveCount(0);
  // A new picture starts with its own blank: the old answer is announced, not dropped silently.
  await settings(page).getByRole("combobox", { name: "Picture" }).selectOption("dial");
  await expect(page.getByText("The saved reading 7 cm went with the old picture. Undo brings it back.")).toBeVisible();
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  expect((await saved(page)).document.picture.reading).toEqual({ text: "7", show: "hidden" });
});

test("the object's length steps on the drawing, one undo step each, and a stale answer is flagged, never changed", async ({ page }) => {
  await boot(page, create());
  await settings(page).getByRole("button", { name: "Use the drawn value as a hidden answer" }).click();
  await page.getByRole("button", { name: "Longer by 0.5 cm" }).click();
  expect((await saved(page)).document.picture).toMatchObject({ objectCm: 7.5, reading: { text: "7", show: "hidden" } });
  await expect(page.getByText(/^Teacher note: The reading says 7 but the picture shows 7.5 cm/)).toBeVisible();
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  expect((await saved(page)).document.picture.objectCm).toBe(7);
  // The steps are editor furniture: never in the artwork.
  expect(await art(page).locator("button").count()).toBe(0);
  await expect(page.getByTestId("measures-resource").locator(".measures-steps")).toBeVisible();
});

test("the reading applies as it is typed and Escape puts back exactly what was there", async ({ page }) => {
  await boot(page, create());
  const field = settings(page).getByRole("textbox", { name: "Reading" });
  const before = await saved(page);
  await field.fill("7");
  expect((await saved(page)).document.picture.reading.text).toBe("7");
  await field.press("Escape");
  expect(await saved(page)).toEqual(before);
});
