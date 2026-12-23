import { test, expect, type Page } from "@playwright/test";
import { canonical, type Envelope } from "../packages/figure-core/src";
import { examples } from "../packages/figure-core/src/examples";

const key = "maths-booklet-tools:figures:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/figures");
  await expect(art(page)).toBeVisible();
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
const art = (page: Page) => page.getByTestId("figures-resource").locator("svg").first();
// Maths runs print as separate text elements, so a label's pieces are joined.
const texts = (page: Page) => art(page).locator("text").evaluateAll((els) => els.map((x) => x.textContent ?? "").join(""));
const example = (id: string, worked = false) => examples.find((x) => x.id === id)!.make(worked);
const box = (page: Page) => page.locator(".md-options-box");
const current = (page: Page) => page.locator(".fig-current");
const answers = (page: Page) => page.getByRole("checkbox", { name: /answers/i }).filter({ visible: true }).first();

test("labels a line in its options box, makes it a pupil space for the answers copy and undoes", async ({ page }) => {
  await boot(page, example("two-tangents"));
  await page.getByRole("button", { name: "Select side AD" }).click();
  await expect(box(page)).toContainText("Line AD");
  const text = box(page).getByRole("textbox", { name: "Text of line AD" });
  // Typing shows at once (wave B); Enter would close the box, so the choice is made with the box still open.
  await text.fill("12 cm");
  await box(page).getByRole("group", { name: "What pupils see" }).getByRole("button", { name: "Pupil space" }).click();
  expect((await saved(page)).document.segments.find((s: { id: string }) => s.id === "ad").label).toEqual({ state: "hidden", text: "", answer: "12 cm" });
  // The pupil copy prints nothing there; the answers copy prints the saved answer.
  expect(await texts(page)).not.toContain("12 cm");
  await answers(page).check();
  expect(await texts(page)).toContain("12 cm");
  await answers(page).uncheck();
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.segments.find((s: { id: string }) => s.id === "ad").label.answer).toBe("");
});

test("an angle size takes a degree sign, and a letter does too", async ({ page }) => {
  await boot(page, example("tangent-cyclic"));
  expect(await texts(page)).toContain("20°");
  await page.getByRole("button", { name: "Select angle ABD" }).click();
  const text = box(page).getByRole("textbox", { name: "Text of angle ABD" });
  await text.fill("y");
  await text.press("Enter");
  expect(await texts(page)).toContain("y°");
  expect((await saved(page)).document.angles.find((a: { id: string }) => a.id === "abd").label).toEqual({ state: "symbol", text: "y", answer: "" });
});

test("dragging a point on a circle keeps it on the circle in one undo step", async ({ page }) => {
  await boot(page, example("tangent-cyclic"));
  const before = (await saved(page)).document.points.find((p: { id: string }) => p.id === "a").place;
  expect(before).toEqual({ type: "on", circle: "c", deg: 145 });
  const handle = page.getByRole("button", { name: "Drag point A" });
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 30, box.y + 40, { steps: 6 });
  await page.mouse.up();
  const after = (await saved(page)).document.points.find((p: { id: string }) => p.id === "a").place;
  expect(after.type).toBe("on");
  expect(after.deg).toBeGreaterThan(150);
  expect(after.deg % 5).toBe(0);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.points.find((p: { id: string }) => p.id === "a").place).toEqual(before);
});

test("arrow keys move a selected handle, and Escape lets go of the selection", async ({ page }) => {
  await boot(page, example("similar-right"));
  const handle = page.getByRole("button", { name: "Drag point B" });
  await handle.focus();
  await page.keyboard.press("ArrowUp");
  expect((await saved(page)).document.points.find((p: { id: string }) => p.id === "b").place).toEqual({ type: "free", x: 28, y: 17 });
  await page.keyboard.press("Escape");
  await expect(current(page)).toHaveCount(0);
});

test("removing a point takes what is built on it, says so, and Undo brings it all back", async ({ page }) => {
  await boot(page, example("two-tangents"));
  await page.getByRole("button", { name: /^(Drag|Select) point A\b/ }).first().click();
  await box(page).getByRole("button", { name: "Remove point" }).click();
  // D is where the tangents at A and C meet, so it goes too, with the lines through A and D.
  await expect(page.getByRole("status")).toContainText("built on it were removed too");
  const d = (await saved(page)).document;
  expect(d.points.map((p: { id: string }) => p.id).sort()).toEqual(["b", "c1", "o"]);
  expect(d.segments.map((s: { id: string }) => s.id)).toEqual(["oc"]);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.points).toHaveLength(5);
});

test("adds a line, an angle and a point on a circle from the Add panel", async ({ page }) => {
  await boot(page, example("centre-angle"));
  // Adding is folded on the first screen (campaign change 3).
  await page.getByRole("button", { name: "Add to the figure", exact: true }).click();
  const add = page.getByRole("region", { name: "Add to the figure" });
  await add.getByRole("combobox", { name: "First point" }).selectOption("b");
  await add.getByRole("combobox", { name: "Second point" }).selectOption("d");
  await add.getByRole("button", { name: "Line from first to second" }).click();
  await expect(page.getByRole("button", { name: /^Select side BD/, pressed: true })).toBeVisible();
  await add.getByRole("combobox", { name: "First point" }).selectOption("a");
  await add.getByRole("combobox", { name: "Second point" }).selectOption("b");
  await add.getByRole("combobox", { name: "Third point" }).selectOption("d");
  await add.getByRole("button", { name: "Angle at the second point" }).click();
  await expect(page.getByRole("button", { name: /^Select angle ABD/, pressed: true })).toBeVisible();
  await add.getByRole("combobox", { name: "Place the new point" }).selectOption("on");
  await add.getByRole("button", { name: "Add the point" }).click();
  const d = (await saved(page)).document;
  expect(d.segments.at(-1)).toMatchObject({ a: "b", b: "d" });
  expect(d.angles.at(-1)).toMatchObject({ at: "b", from: "a", to: "d", mark: "arc" });
  expect(d.points.at(-1).place).toEqual({ type: "on", circle: "c", deg: 45 });
});

test("prints Diagram NOT accurately drawn by default and keeps answers off the pupil copy of a worked example", async ({ page }) => {
  await boot(page, example("similar-right", true));
  expect(await texts(page)).toContain("Diagram NOT accurately drawn");
  expect(await texts(page)).not.toContain("22.5");
  await answers(page).check();
  expect(await texts(page)).toContain("22.5 cm");
  await answers(page).uncheck();
  // Printing lives in the folded More options card (campaign change 3).
  await page.getByRole("button", { name: "More options", exact: true }).click();
  await page.getByRole("checkbox", { name: "Print “Diagram NOT accurately drawn”" }).uncheck();
  expect(await texts(page)).not.toContain("Diagram NOT accurately drawn");
});

test("What pupils see: double-click a label for a pupil space, leave every label out, and clear the spaces", async ({ page }) => {
  await boot(page, example("tangent-cyclic"));
  const before = (await saved(page)).document.angles.find((a: { id: string }) => a.id === "abd").label;
  await page.getByRole("button", { name: "Select angle ABD" }).dblclick();
  expect((await saved(page)).document.angles.find((a: { id: string }) => a.id === "abd").label).toEqual({ state: "hidden", text: "", answer: before.text });
  expect(await texts(page)).not.toContain("20°");
  await page.keyboard.press("Escape");
  await page.getByRole("group", { name: "Labels", exact: true }).getByRole("button", { name: "Leave out" }).click();
  expect(await texts(page)).not.toContain("°");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Clear pupil spaces" }).click();
  expect((await saved(page)).document.angles.find((a: { id: string }) => a.id === "abd").label).toEqual(before);
});

test("vector diagrams: a mid-side arrow and a bold vector letter on a side, and a point dividing a side in a ratio", async ({ page }) => {
  await boot(page, example("two-tangents"));
  await page.getByRole("button", { name: "Select side AD" }).click();
  // The label comes first in the box; the rest of the line's settings fold under it (GEO-10).
  await box(page).getByText("More for this line").click();
  await box(page).getByRole("combobox", { name: "Vector arrow" }).selectOption({ label: "A to D" });
  await box(page).getByRole("combobox", { name: "Label letters" }).selectOption("vector");
  const text = box(page).getByRole("textbox", { name: "Text of line AD" });
  await text.fill("a");
  await text.press("Enter");
  const ad = (await saved(page)).document.segments.find((s: { id: string }) => s.id === "ad");
  expect([ad.direction, ad.vector, ad.label.text]).toEqual(["ab", true, "a"]);
  await expect(art(page).locator("path.vector-arrow")).toHaveCount(1);
  await expect(art(page).locator("text[stroke]")).toHaveText(["a"]);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(art(page).locator("path.vector-arrow")).toHaveCount(0);
  await page.getByRole("button", { name: "Add to the figure", exact: true }).click();
  await page.getByRole("combobox", { name: "Place the new point" }).selectOption("ratio");
  await page.getByRole("button", { name: "Add the point" }).click();
  const added = (await saved(page)).document.points.at(-1);
  expect(added.place).toMatchObject({ type: "ratio", m: 1, n: 1 });
  // An unnamed point is named by its place in the list, never by the file's id (GEO-10).
  await page.getByRole("button", { name: `Select point ${(await saved(page)).document.points.length}` }).click();
  await box(page).getByRole("combobox", { name: "Point mark" }).selectOption("tick");
  expect((await saved(page)).document.points.at(-1).show).toBe("tick");
});

test("wave B: typing in a label's box shows on the figure at once, Escape puts it back exactly, and a visit is one undo step", async ({ page }) => {
  await boot(page, example("tangent-cyclic"));
  await page.getByRole("button", { name: "Select angle ABD" }).click();
  const text = box(page).getByRole("textbox", { name: "Text of angle ABD" });
  await expect(text).toBeFocused();
  await page.keyboard.type("35");
  // Live: the drawing changes before Enter.
  await expect.poll(() => texts(page)).toContain("35°");
  await page.keyboard.press("Escape");
  await expect.poll(() => texts(page)).toContain("20°");
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await page.keyboard.type("4");
  await page.keyboard.type("1");
  await page.keyboard.press("Enter");
  // Enter on a usable value closes the box (GEO-03); the two keystrokes were one step.
  await expect(box(page)).toHaveCount(0);
  expect(await texts(page)).toContain("41°");
  await page.getByRole("button", { name: "Undo" }).click();
  expect(await texts(page)).toContain("20°");
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("wave B: a refused size keeps the last good figure and says why beside the field", async ({ page }) => {
  await boot(page, example("tangent-cyclic"));
  await page.getByRole("button", { name: /^(Drag|Select) point A\b/ }).first().click();
  await box(page).getByText(/^Where it sits/).click();
  const field = box(page).getByRole("textbox", { name: "Direction (°)" });
  await field.fill("400");
  await expect(box(page).getByRole("alert")).toContainText("Type a number from 0 to 360");
  expect((await saved(page)).document.points.find((p: { id: string }) => p.id === "a").place.deg).toBe(145);
  // Nothing else is locked while the field holds text that cannot be drawn.
  await expect(page.getByRole("button", { name: "Download", exact: true })).toBeEnabled();
  await field.fill("150°");
  await expect(box(page).getByRole("alert")).toHaveCount(0);
  expect((await saved(page)).document.points.find((p: { id: string }) => p.id === "a").place.deg).toBe(150);
});

test("wave B: double-click an unlabelled line for a pupil space with no answer yet; the status line flags it", async ({ page }) => {
  await boot(page);
  await page.getByRole("button", { name: "Select side AB" }).dblclick();
  const ab = (await saved(page)).document.segments.find((s: { a: string; b: string }) => [s.a, s.b].sort().join("") === "ab");
  expect(ab.label).toEqual({ state: "hidden", text: "", answer: "" });
  await expect(page.getByText(/1 pupil space has no answer saved/)).toBeVisible();
  // The box asks for the answer beside the place it belongs to.
  await expect(box(page)).toContainText("no answer saved yet");
  const text = box(page).getByRole("textbox", { name: "Text of line AB" });
  await text.fill("9 cm");
  await text.press("Enter");
  expect((await saved(page)).document.segments.find((s: { id: string }) => s.id === ab.id).label).toEqual({ state: "hidden", text: "", answer: "9 cm" });
  expect(await texts(page)).not.toContain("9 cm");
});

test("wave B: Start from loads a plain figure in one press, Undo puts the teacher's back, and no file id shows", async ({ page }) => {
  await boot(page, example("tangent-cyclic"));
  const strip = page.getByRole("region", { name: "Start from an example" });
  await strip.getByRole("button", { name: /Circle with a chord/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Example loaded")).toBeVisible();
  await expect(strip.getByRole("button", { name: /Circle with a chord/ })).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(page.getByRole("button", { name: "Select angle ABD" })).toBeVisible();
  const names = await page.locator(".fig-hit, .fig-handle").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
  expect(names.filter((n) => /\([a-z]+\d*\)/.test(n))).toEqual([]);
  // The first screen is focused: the rarer settings fold into More options.
  await expect(page.getByRole("button", { name: "More options", exact: true })).toHaveAttribute("aria-expanded", "false");
});
