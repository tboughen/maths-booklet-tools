import { test, expect, type Page } from "@playwright/test";
import { canonical, type Envelope } from "../packages/solid-core/src";
import { examples } from "../packages/solid-core/src/examples";
import { chooseExample } from "./example-gallery";

const key = "maths-booklet-tools:solids:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/solids");
  await expect(art(page)).toBeVisible();
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
const art = (page: Page) => page.getByTestId("solids-resource").locator("svg").first();
// Maths runs print as separate text elements, so a label's pieces are joined.
const texts = (page: Page) => art(page).locator("text").evaluateAll((els) => els.map((x) => x.textContent ?? "").join(""));
const example = (id: string) => examples.find((x) => x.id === id)!.make();
const box = (page: Page) => page.locator(".md-options-box");
const fold = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const answers = (page: Page) => page.getByRole("checkbox", { name: /answers/i }).filter({ visible: true }).first();

test("starts as a cuboid with its hidden edges dashed and three lengths given", async ({ page }) => {
  await boot(page);
  expect(await texts(page)).toContain("8 cm");
  expect(await texts(page)).toContain("Diagram NOT accurately drawn");
  expect(await art(page).locator("[stroke-dasharray]").count()).toBeGreaterThan(0);
  await fold(page, "More options");
  await page.getByRole("checkbox", { name: /Dash the hidden edges/ }).uncheck();
  expect(await art(page).locator("[stroke-dasharray]").count()).toBe(0);
  expect((await saved(page)).document.hidden).toBe("none");
});

test("labels a length in its options box, makes it a pupil space for the answers copy and undoes", async ({ page }) => {
  await boot(page);
  // Teacher words, not ids (GEO-12): the length is named by its label, its text box by the corners it joins.
  await page.getByRole("button", { name: "Select length 8 cm" }).click();
  await expect(box(page)).toContainText("Length 8 cm");
  const text = box(page).getByRole("textbox", { name: "Text of length from front corner 1 to front corner 2" });
  await text.fill("12 cm");
  await text.press("Enter");
  await box(page).getByRole("group", { name: "What pupils see" }).getByRole("button", { name: "Pupil space" }).click();
  expect((await saved(page)).document.dims.find((m: { id: string }) => m.id === "w").label).toEqual({ state: "hidden", text: "", answer: "12 cm" });
  expect(await texts(page)).not.toContain("12 cm");
  await answers(page).check();
  expect(await texts(page)).toContain("12 cm");
  await answers(page).uncheck();
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.dims.find((m: { id: string }) => m.id === "w").label.answer).toBe("");
});

test("names a corner, and an angle size takes a degree sign", async ({ page }) => {
  await boot(page, example("triangular-prism"));
  expect(await texts(page)).toContain("35°");
  await page.getByRole("button", { name: /^Select (back corner 3|E)\b/ }).click();
  await expect(box(page)).toContainText("Point E");
  const name = box(page).getByRole("textbox", { name: "Point name" });
  await name.fill("G");
  await name.press("Enter");
  expect((await saved(page)).document.names).toContainEqual({ id: "pb3", text: "G" });
  expect(await texts(page)).toContain("G");
});

test("turns a cylinder's view, and changing a solid's type is one undo step", async ({ page }) => {
  await boot(page, example("cylinder-tank"));
  await fold(page, "More options");
  const tilt = page.getByRole("textbox", { name: "Tilt" });
  await tilt.fill("25");
  await tilt.press("Enter");
  expect((await saved(page)).document.view).toEqual({ type: "turned", turn: 0, tilt: 25 });
  await page.getByRole("region", { name: "Solids and lines" }).getByRole("button", { name: "Cylinder", exact: true }).click();
  // A cone has no top rim, so the point on it and the height arrow to it go too, and say so.
  await box(page).getByRole("combobox", { name: "Solid type" }).selectOption("cone");
  expect((await saved(page)).document.solids[0]).toMatchObject({ type: "cone", r: 16, h: 42, top: 0 });
  expect((await saved(page)).document.points.map((p: { id: string }) => p.id)).toEqual(["b"]);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.solids[0].type).toBe("cylinder");
});

test("removing a point takes the lines and lengths on it, says so, and Undo brings them back", async ({ page }) => {
  await boot(page, example("square-pyramid"));
  await page.getByRole("button", { name: /^Select M\b/ }).click();
  await box(page).getByRole("button", { name: "Remove point" }).click();
  await expect(page.getByRole("status")).toContainText("built on it were removed too");
  const d = (await saved(page)).document;
  expect(d.points.map((p: { id: string }) => p.id)).toEqual(["o"]);
  expect(d.lines.map((l: { id: string }) => l.id)).toEqual(["vo"]);
  expect(d.dims.map((m: { id: string }) => m.id)).toEqual(["h", "ab"]);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.points).toHaveLength(2);
});

test("adds a length, an angle, a midpoint and a second solid from the Add panel", async ({ page }) => {
  await boot(page);
  await fold(page, "Add to the drawing");
  const add = page.getByRole("region", { name: "Add to the drawing" });
  await add.getByRole("combobox", { name: "First point" }).selectOption("p1");
  await add.getByRole("combobox", { name: "Second point" }).selectOption("p3");
  await add.getByRole("button", { name: "Length from first to second" }).click();
  await expect(page.getByRole("button", { name: /^Select length from front corner 1 to front corner 3/, pressed: true })).toBeVisible();
  await add.getByRole("combobox", { name: "Third point" }).selectOption("p2");
  await add.getByRole("button", { name: "Angle at the second point" }).click();
  await expect(page.getByRole("button", { name: /^Select angle at front corner 3/, pressed: true })).toBeVisible();
  await add.getByRole("button", { name: "Midpoint of first and second" }).click();
  await add.getByRole("combobox", { name: "New solid" }).selectOption("cylinder");
  await add.getByRole("button", { name: "Add the solid" }).click();
  const d = (await saved(page)).document;
  expect(d.dims.at(-1)).toMatchObject({ a: "p1", b: "p3", kind: "beside" });
  expect(d.angles.at(-1)).toMatchObject({ at: "p3", from: "p1", to: "p2", mark: "arc" });
  expect(d.points.at(-1).place).toEqual({ type: "along", a: "p1", b: "p3", t: 0.5 });
  expect(d.solids.at(-1)).toMatchObject({ type: "cylinder", r: 12, h: 30 });
});

test("What pupils see: double-click a length for a pupil space, leave every label out, and clear the spaces", async ({ page }) => {
  await boot(page);
  const before = (await saved(page)).document.dims.find((m: { id: string }) => m.id === "w").label;
  await page.getByRole("button", { name: "Select length 8 cm" }).dblclick();
  expect((await saved(page)).document.dims.find((m: { id: string }) => m.id === "w").label).toEqual({ state: "hidden", text: "", answer: before.text });
  await page.keyboard.press("Escape");
  await page.getByRole("group", { name: "Labels", exact: true }).getByRole("button", { name: "Leave out" }).click();
  expect(await texts(page)).not.toContain("cm");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Clear pupil spaces" }).click();
  expect((await saved(page)).document.dims.find((m: { id: string }) => m.id === "w").label).toEqual(before);
});

test("the honest answer model: Type the maths, a pupil-space ghost, the status line and Which copy?", async ({ page }) => {
  await boot(page);
  const typed = page.getByRole("textbox", { name: "Type the maths" });
  await typed.fill("triangular prism 8 cm, 6 cm, length 10 cm");
  await expect(page.getByRole("group", { name: "How MathsDock read it" })).toContainText("Length 10 cm");
  await typed.press("Enter");
  for (const t of ["8 cm", "6 cm", "10 cm"]) expect(await texts(page)).toContain(t);
  // Double-click the 6 cm for a pupil space: its value is kept as the saved answer, nothing is worked out.
  await page.getByRole("button", { name: /^Select length 6 cm/ }).dblclick();
  const status = page.getByTestId("copy-status");
  await expect(status).toContainText("Pupil copy");
  await expect(status).toContainText("1 pupil space (1 with answer)");
  await expect(page.locator(".fig-hit.md-ghost")).toHaveCount(1);
  expect(await texts(page)).not.toContain("6 cm");
  // Download offers both copies; the plain items stay the pupil copy whatever the screen shows.
  await answers(page).check();
  await expect(status).toContainText("Teacher copy · answers showing");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Download SVG", exact: true }).click();
  const svg = await (await (await download).createReadStream()).toArray();
  const text = Buffer.concat(svg).toString("utf8");
  expect(text).not.toContain("6 cm");
  expect(text).toContain("10 cm");
  // The ghost and the hit targets never reach the printed artwork.
  expect(text).not.toContain("md-ghost");
});

test("an example and Start again apply at once with the toolbar's Undo notice, no confirm", async ({ page }) => {
  await boot(page);
  await chooseExample(page, "Triangular prism");
  await expect(page.locator("dialog[open], [role=alertdialog]")).toHaveCount(0);
  await expect(page.locator(".editor-reset-notice")).toContainText("Example loaded: Triangular prism.");
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.locator(".editor-reset-notice")).toContainText("Started again.");
  await page.getByRole("button", { name: /^Undo/ }).first().click();
  expect((await saved(page)).document.solids[0].section).toHaveLength(3);
});
