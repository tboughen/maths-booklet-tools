import { switchTool } from "./tool-switcher";
import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { canonical, create, layout, type Envelope } from "../packages/probability-tree-core/src";
import { examples } from "../packages/probability-tree-core/src/examples";
import { printRasterSize, verifyPrintBytes } from "../packages/graph-core/src/png-bytes";
import { clickResourceAction } from "./resource-actions";

const report = resolve(process.env.TREE_REPORT_DIR ?? "test-results/probability-tree-artifacts");
mkdirSync(report, { recursive: true });
const key = "maths-booklet-tools:probability-tree:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/probability-tree");
  await expect(page.getByTestId("tree-resource").locator("svg")).toBeVisible();
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);

test("edits a probability from the tree, makes it a pupil space and undoes", async ({ page }) => {
  await boot(page, create())  // the plain tree, without the path-end working;
  const target = page.getByRole("button", { name: "Edit probability for Red, Blue" });
  await target.click();
  // The click opens the options box beside the label with the cursor in its text, selected: typing replaces it.
  const box = page.getByRole("dialog", { name: "Probability for Red, Blue" });
  const field = box.getByRole("textbox", { name: "Text of probability for Red, Blue" });
  await expect(field).toBeFocused();
  expect((await saved(page)).document.branches[2].probability.show).toBe("show");
  await page.keyboard.type("4/7");
  await page.keyboard.press("Enter");
  expect((await saved(page)).document.branches[2].probability).toEqual({ text: "4/7", show: "show" });
  await expect(page.getByRole("textbox", { name: "Probability for Red, Blue", exact: true })).toHaveValue("4/7");
  // Moving straight from one label to another selects the new label's text, so typing replaces it.
  await page.getByRole("button", { name: "Edit probability for Blue", exact: true }).click();
  await page.keyboard.type("1/2");
  await page.keyboard.press("Enter");
  expect((await saved(page)).document.branches.find((b: { probability: { text: string } }, i: number) => i === 3)?.probability.text).toBe("1/2");
  // With nothing typed, Ctrl+Z in the box undoes the tree.
  await page.keyboard.press("Control+z");
  expect((await saved(page)).document.branches[3].probability.text).toBe("5/8");
  // Typing, then pressing somewhere else, keeps what was typed (one undo step).
  await target.click();
  await page.keyboard.type("3/7");
  await page.getByRole("button", { name: "Examples", exact: true }).hover();
  await page.mouse.down();
  await page.mouse.up();
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  expect((await saved(page)).document.branches[2].probability.text).toBe("3/7");
  await page.getByRole("button", { name: "Undo" }).click();
  await target.dblclick();
  await expect(box.getByRole("button", { name: "Pupil space" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("tree-resource").locator("svg line[stroke-dasharray]")).toHaveCount(1);
  await page.getByLabel("Teacher copy: show answers").check();
  await expect(page.getByTestId("tree-resource").locator("svg line[stroke-dasharray]")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("textbox", { name: "Probability for Red, Blue", exact: true })).toHaveValue("5/8");
});

test("what pupils see: double-click, typing first, leave out, the kind switches and clearing pupil spaces, each one undo step", async ({ page }) => {
  await boot(page, create());
  const art = page.getByTestId("tree-resource").locator(".pt-art svg");
  const shows = async () => (await saved(page)).document.branches.map((b: { probability: { show: string } }) => b.probability.show);
  const undoName = () => page.getByRole("button", { name: "Undo" }).getAttribute("title");
  // Double-click: a pupil space, the box stays open; again brings the value back.
  const target = page.getByRole("button", { name: "Edit probability for Red, Blue" });
  await target.dblclick();
  expect((await shows())[2]).toBe("hidden");
  await expect(page.getByRole("dialog", { name: "Probability for Red, Blue" })).toBeVisible();
  await expect(target).toHaveAccessibleName("Edit probability for Red, Blue, pupil space");
  expect(await undoName()).toContain("pupil space on 5/8");
  await target.dblclick();
  expect((await shows())[2]).toBe("show");
  // Typing comes first: the letter H types into the label's text (there is no H shortcut).
  await target.click();
  await page.keyboard.type("H");
  await page.keyboard.press("Enter");
  expect((await saved(page)).document.branches[2].probability).toEqual({ text: "H", show: "show" });
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect((await saved(page)).document.branches[2].probability.text).toBe("5/8");
  await target.dblclick();
  expect((await shows())[2]).toBe("hidden");
  // Leave out keeps the text and prints nothing; undo brings it back.
  await target.click();
  const box = page.getByRole("dialog", { name: "Probability for Red, Blue" });
  await box.getByRole("button", { name: "Leave out" }).click();
  expect((await saved(page)).document.branches[2].probability).toEqual({ text: "5/8", show: "omit" });
  await page.getByLabel("Teacher copy: show answers").check();
  expect((await art.innerHTML()).match(/>5</g)?.length ?? 0).toBe(2);
  await page.getByLabel("Teacher copy: show answers").uncheck();
  // A press elsewhere closed the box; Escape closes it and hands focus back to the label.
  await expect(box).toHaveCount(0);
  await target.click();
  await expect(box.getByRole("textbox")).toBeFocused();
  // Escape with something typed undoes the typing; with nothing typed it closes the box.
  await page.keyboard.type("9/9");
  await page.keyboard.press("Escape");
  await expect(box.getByRole("textbox")).toHaveValue("5/8");
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await expect(target).toBeFocused();
  expect((await saved(page)).document.branches[2].probability).toEqual({ text: "5/8", show: "omit" });
  // The close button also hands focus back to the label.
  await target.click();
  await box.getByRole("button", { name: "Close options" }).click();
  await expect(box).toHaveCount(0);
  await expect(target).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await shows())[2]).toBe("hidden");
  // A kind switch sets them all as one step, and shows Mixed when they differ.
  const probabilities = page.getByRole("group", { name: "Probabilities" });
  await expect(probabilities).toContainText("Mixed");
  await probabilities.getByRole("button", { name: "Pupil space" }).click();
  expect(await shows()).toEqual(Array(6).fill("hidden"));
  expect(await undoName()).toContain("pupil space on all probabilities");
  await expect(page.locator(".pt-hint")).toContainText("6 so far");
  await page.getByRole("button", { name: "Clear pupil spaces" }).click();
  expect(await shows()).toEqual(Array(6).fill("show"));
  expect(await undoName()).toContain("clear 6 pupil spaces");
  await page.getByRole("button", { name: "Undo" }).click();
  expect(await shows()).toEqual(Array(6).fill("hidden"));
  // The folded More options row says what is set, and its stepper takes a typed size.
  await expect(page.locator(".md-fold").filter({ hasText: "More options" })).toContainText("32 mm branches · 14 mm spacing");
  await page.getByRole("button", { name: "More options" }).click();
  const length = page.getByRole("textbox", { name: "Branch length (mm)" });
  await length.fill("30");
  await length.press("Enter");
  expect((await saved(page)).document.branchMm).toBe(30);
  await page.getByRole("button", { name: "More branch length" }).click();
  expect((await saved(page)).document.branchMm).toBe(32);
  // A size out of range is refused and named; the next press replaces it.
  await length.fill("99");
  await length.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Type a whole number from 12 to 50." })).toBeVisible();
  await page.getByRole("button", { name: "More branch length" }).click();
  await expect(length).toHaveValue("36 mm");
  await expect(page.getByRole("alert").filter({ hasText: "Type a whole number" })).toHaveCount(0);
  // No box, highlight or marker reaches an export.
  await target.click();
  const svgPromise = page.waitForEvent("download");
  await clickResourceAction(page, "Download SVG");
  const svg = readFileSync((await (await svgPromise).path())!, "utf8");
  expect(svg).not.toMatch(/md-options|pt-hit|pt-hidden-answer|pt-omitted|What pupils see/);
});

test("the Branches list grows the tree: + Branch at each point and + Stage, each one undo step", async ({ page }) => {
  await boot(page, create());
  const card = page.getByRole("region", { name: "Branches" });
  await card.getByRole("button", { name: "+ Branch after Red" }).click();
  expect((await saved(page)).document.branches).toHaveLength(7);
  await expect(card.getByRole("textbox", { name: /^Outcome for Red, / })).toHaveCount(3);
  await card.getByRole("button", { name: "+ Branch at the start" }).click();
  expect((await saved(page)).document.branches).toHaveLength(8);
  await card.getByRole("button", { name: "+ Stage" }).click();
  expect((await saved(page)).document.branches.length).toBeGreaterThan(8);
  await card.getByRole("button", { name: "Remove last stage" }).click();
  expect((await saved(page)).document.branches).toHaveLength(8);
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.branches).toHaveLength(6);
  // × removes the branch you choose; a point keeps its fewest branches, so the first stage has no ×.
  await expect(card.getByRole("button", { name: /^Remove Red$/ })).toHaveCount(0);
  await card.getByRole("button", { name: "Remove Red, Red" }).click();
  await expect(card.getByRole("button", { name: "+ Branch after Red" })).toBeFocused();
  expect((await saved(page)).document.branches.map((b: { outcome: { text: string } }) => b.outcome.text)).toEqual(["Red", "Blue", "Blue", "Red", "Blue"]);
  await expect(card.getByRole("button", { name: "Remove Red, Blue" })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.branches).toHaveLength(6);
});

test("grows an unequal tree, fills from a bag and calculates a given-that answer only on request", async ({ page }) => {
  await boot(page);
  await page.getByRole("button", { name: "Edit outcome for Red, Red" }).click();
  await page.getByRole("button", { name: "Add branches after this" }).click();
  expect((await saved(page)).document.branches).toHaveLength(8);
  // The rarer groups are folded into one row each; pressing the row opens it.
  await page.getByRole("button", { name: "Fill probabilities" }).click();
  // The bag starts empty (STA-15) and filling asks nothing: Undo takes it back (STA-18).
  await page.getByRole("textbox", { name: "Items in the bag, in branch order" }).fill("5, 3");
  await page.getByRole("button", { name: "Fill from bag" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await saved(page)).document.branches.map((b: { probability: { text: string } }) => b.probability.text)).toEqual([
    "5/8", "4/7", "3/6", "3/6", "3/7", "3/8", "5/7", "2/7",
  ]);
  await page.getByRole("button", { name: 'Questions and "given that"' }).click();
  await page.getByRole("button", { name: "Add question" }).click();
  await page.getByText("Paths for calculating").click();
  await page.getByLabel("Blue, Red is in the event").check();
  await page.getByLabel("Blue, Red is in the condition").check();
  await page.getByLabel("Blue, Blue is in the condition").check();
  expect((await saved(page)).document.questions[0].answer.text).toBe("");
  await page.getByRole("button", { name: "Calculate answer" }).click();
  expect((await saved(page)).document.questions[0].answer).toEqual({ text: "5/7", show: "hidden" });
});

test("exports a 600 ppi PNG and an SVG at the stated physical size", async ({ page }) => {
  const e = examples.find((x) => x.id === "without-replacement")!.make(false);
  await boot(page, e);
  const g = layout(e);
  const pngPromise = page.waitForEvent("download");
  await clickResourceAction(page, "Download PNG (600 ppi)");
  const path = resolve(report, "tree-600ppi.png");
  await (await pngPromise).saveAs(path);
  const size = printRasterSize(g.width / 10, g.height / 10);
  verifyPrintBytes(new Uint8Array(readFileSync(path)), size.width, size.height);
  const svgPromise = page.waitForEvent("download");
  await clickResourceAction(page, "Download SVG");
  const svgPath = resolve(report, "tree.svg");
  await (await svgPromise).saveAs(svgPath);
  const svg = readFileSync(svgPath, "utf8");
  expect(svg).toContain(`width="${g.width}mm"`);
  expect(svg).not.toMatch(/pt-hit|button|5\/14/);
});

test("work survives leaving the page and reloading", async ({ page }) => {
  await boot(page);
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByLabel("Stage 1 title").fill("Bag A");
  await page.getByLabel("Stage 1 title").press("Enter");
  await switchTool(page, "Venn diagrams");
  await switchTool(page, "Probability trees");
  await expect(page.getByLabel("Stage 1 title")).toHaveValue("Bag A");
  await page.reload();
  await expect(page.getByLabel("Stage 1 title")).toHaveValue("Bag A");
});

test("bold lines are saved, printed and undoable; normal lines are not saved (U111)", async ({ page }) => {
  await boot(page);
  const art = page.getByTestId("tree-resource").locator("svg").first();
  const first = async () => Number((await art.innerHTML()).match(/stroke-width="([\d.]+)"/)![1]);
  const normal = await first();
  await page.getByRole("button", { name: "More options" }).click();
  const lines = page.getByLabel("Lines", { exact: true });
  await lines.selectOption("bold");
  await expect.poll(async () => (await saved(page))?.document.lines).toBe("bold");
  // The preview is the printed SVG: every stroke is 1.5 times as heavy.
  await expect.poll(first).toBeCloseTo(normal * 1.5, 3);
  await lines.selectOption("normal");
  await expect.poll(async () => JSON.stringify(await saved(page))).not.toContain('"lines"');
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => (await saved(page))?.document.lines).toBe("bold");
});

test("hover hint at once, a faint value for a left-out label, and Undo / Redo words on a wide screen (21 Nov scoring)", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await boot(page);
  const target = page.getByRole("button", { name: "Edit probability for Red, Blue" });
  await target.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Click to type a new value · double-click for a pupil space");
  await page.mouse.move(5, 5);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await target.click();
  await page.getByRole("dialog").getByRole("button", { name: "Leave out" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".pt-ghost")).toHaveText("5/8");
  // On screen only: nothing of it is in the drawing.
  expect(await page.getByTestId("tree-resource").locator("svg").evaluate((s) => s.outerHTML.includes("5/8"))).toBe(false);
  const toolbar = page.locator(".editor-toolbar").first();
  await expect(toolbar.getByRole("button", { name: "Undo", exact: true })).toContainText("Undo");
  await expect(toolbar.getByRole("button", { name: "Redo", exact: true })).toContainText("Redo");
  await expect(page.locator(".pt-branches")).not.toContainText("path end");
});

test("a new tree opens with path names, working and a pupil space for each path probability; the answer copy works it out", async ({ page }) => {
  await boot(page);
  const art = page.getByTestId("tree-resource").locator(".pt-art svg");
  const d = (await saved(page)).document;
  expect(d.endColumn).toBe("working");
  expect(d.branches.filter((b: { endProbability: { show: string; text: string } }) => b.endProbability.show === "hidden" && !b.endProbability.text)).toHaveLength(4);
  const html = await art.innerHTML();
  for (const name of ["Red, Red", "Red, Blue", "Blue, Red", "Blue, Blue"]) expect(html).toContain(`>${name}<`);
  expect(html.match(/>×</g)?.length).toBe(4);
  expect(html.match(/>=</g)?.length).toBe(4);
  // Pupil copy: no products anywhere.
  expect(html).not.toContain(">64<");
  // A renamed outcome flows into the path names.
  await page.getByRole("textbox", { name: "Outcome for Red", exact: true }).fill("Green");
  await page.keyboard.press("Enter");
  await expect(art).toContainText("Green, Red");
  expect((await saved(page)).document.branches[0].endOutcome.text).toBe("");
  // Show answers works out each product from the current values; nothing is saved.
  await page.getByLabel("Teacher copy: show answers").check();
  await expect(art.locator("text", { hasText: /^64$/ })).toHaveCount(4);
  expect((await saved(page)).document.branches.every((b: { endProbability: { text: string } }) => !b.endProbability.text)).toBe(true);
});
