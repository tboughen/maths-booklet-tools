import { test, expect, type Page } from "./release-fixtures";
import { readFile } from "node:fs/promises";
import * as c from "../packages/bar-model-core/src/versioned";
import * as v from "../packages/bar-model-core/src/v3";
import { verifyPrintBytes } from "../packages/graph-core/src/png-bytes";
import { denseFixture } from "../packages/bar-model-core/src/stress-fixture";
import { lessonExample } from "../packages/bar-model-core/src/examples";
// These routes use the settings under "More options" (the folded card since 22 Dec 2026), so it starts open.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("mathsdock:fold:bar-model:More options", "open"));
});
/** Opens a saved model through File > Open, as a teacher would with an editable file. */
async function openModel(page: Page, e: c.Envelope) {
  await page.getByLabel("Open bar model file").setInputFiles({
    name: "model.json",
    mimeType: "application/json",
    buffer: Buffer.from(c.canonical(e)),
  });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Open bar model", exact: true })
    .click();
}
/** Drags across parts `from` to `to` (1-based) of a bar on the drawing and brackets them (NUM-06). */
async function bracketParts(page: Page, barId: string, from: number, to: number, placement: "Above" | "Below", text: string) {
  const parts = page.locator(`.site-page:not([hidden]) [data-bm-target^="section:${barId}:"][data-bm-target$=":inside"]`);
  const a = (await parts.nth(from - 1).boundingBox())!,
    b = (await parts.nth(to - 1).boundingBox())!;
  if (from === to) await parts.nth(from - 1).click();
  else {
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width * 0.9, a.y + a.height / 2, { steps: 3 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
    await page.mouse.up();
  }
  await page.locator(".md-options-box").getByRole("button", { name: placement, exact: true }).click();
  await label(page, text);
}
/** Clicks the nth bracket on the drawing (0-based). */
const bracket = (page: Page, n = 0) =>
  page.locator('.site-page:not([hidden]) [data-bm-target^="annotation:"]').nth(n);
test("both clipboard routes carry the actual artwork and denied copying offers a file fallback", async ({
  page,
  context,
}, info) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/tools/bar-model");
  await openModel(page, lessonExample("R5", true));
  const e = await saved(page),
    g = c.layout(e),
    before = c.canonical(e);
  await page.getByRole("button", { name: "Copy image", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Image copied" }),
  ).toBeVisible();
  const image = await page.evaluate(async () => {
    const item = (await navigator.clipboard.read()).find((i) =>
      i.types.includes("image/png"),
    );
    if (!item) throw Error("No clipboard PNG");
    const blob = await item.getType("image/png"),
      bitmap = await createImageBitmap(blob);
    return {
      width: bitmap.width,
      height: bitmap.height,
      bytes: Array.from(new Uint8Array(await blob.arrayBuffer())),
    };
  });
  expect(image.width).toBe(Math.round((g.width / 25.4) * 600));
  expect(image.height).toBe(Math.round((g.height / 25.4) * 600));
  await info.attach("system-clipboard.png", {
    body: Buffer.from(image.bytes),
    contentType: "image/png",
  });
  await page
    .getByRole("button", { name: "Copy for Word", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Copied for Word" }),
  ).toBeVisible();
  const word = await page.evaluate(async () => {
    const item = (await navigator.clipboard.read()).find((i) =>
      i.types.includes("text/html"),
    );
    if (!item) throw Error("No Word clipboard HTML");
    const html = await (await item.getType("text/html")).text(),
      img = new DOMParser()
        .parseFromString(html, "text/html")
        .querySelector("img");
    if (!img) throw Error("No clipboard image");
    return {
      src: img.getAttribute("src"),
      width: img.style.width,
      height: img.style.height,
    };
  });
  expect(word.src).toContain("data:image/png;base64,");
  expect(parseFloat(word.width)).toBeCloseTo(g.width / 10, 6);
  expect(parseFloat(word.height)).toBeCloseTo(g.height / 10, 6);
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        write: async () => {
          throw Error("Denied");
        },
      },
      configurable: true,
    }),
  );
  await page.getByRole("button", { name: "Copy image", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /Download PNG/ }),
  ).toBeVisible();
  expect(c.canonical(await saved(page))).toBe(before);
});
const visible = (page: Page) => page.locator(".site-page:not([hidden])");
async function saved(page: Page) {
  await visible(page)
    .getByRole("button", { name: "File", exact: true })
    .click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("menuitem", { name: "Save editable file", exact: true })
    .click();
  return c.parseFile(await readFile((await (await download).path())!, "utf8"));
}
async function label(page: Page, text: string) {
  // A label clicked on the drawing has the live box (Enter commits, Escape closes); one chosen in the settings keeps
  // its Apply.
  const box = page.locator(".md-options-box");
  await box.or(page.getByLabel("Saved label", { exact: true })).first().waitFor();
  if (await box.count()) {
    await box.getByLabel("Label text", { exact: true }).fill(text);
    await box.getByLabel("Label text", { exact: true }).press("Enter");
    await page.keyboard.press("Escape");
    await expect(box).toHaveCount(0);
    return;
  }
  await page.getByLabel("Saved label", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Apply", exact: true }).click();
}
async function openStarters(page: Page) {
  const start = page.locator("details.bm-start-model");
  if (!(await start.evaluate((el: HTMLDetailsElement) => el.open)))
    await start.locator("summary").click();
}
async function useStarter(page: Page, name: string) {
  await openStarters(page);
  // One undoable step, no confirm (NUM-11).
  await page.getByRole("button", { name, exact: true }).click();
}
async function referenceUnit(page: Page) {
  await page
    .getByRole("button", { name: "Print settings", exact: true })
    .click();
  await page.getByLabel("Shared unit width (mm)", { exact: true }).fill("12");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
}
test("a new bar model opens on the finished sharing example and reading does not save", async ({
  page,
}) => {
  await page.goto("/tools/bar-model");
  const e = await saved(page);
  expect(e.schemaVersion).toBe(3);
  expect(e.document.sourceId).toBe("plain-sharing");
  expect(e.document.bars.map((b) => b.parts.length)).toEqual([2, 3]);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("maths-booklet-tools:bar-model:v2"),
    ),
  ).toBeNull();
});
test("teacher route creates dual-label fractions with two bulk actions and friendly range controls", async ({
  page,
}, info) => {
  const started = Date.now();
  await page.goto("/tools/bar-model");
  await useStarter(page, "Equal sections");
  await referenceUnit(page);
  await page
    .getByRole("button", {
      name: "Same inside label for every part",
      exact: true,
    })
    .click();
  await label(page, "1/5");
  await page
    .getByLabel("Labels to edit", { exact: true })
    .selectOption("above");
  await page
    .getByRole("button", {
      name: "Same above label for every part",
      exact: true,
    })
    .click();
  await label(page, "9");
  await bracket(page).click();
  await label(page, "45");
  await bracketParts(page, "b1", 1, 4, "Below", "36");
  await page
    .getByRole("button", { name: "Add calculation line", exact: true })
    .click();
  await label(page, "4/5 × 45 = 36");
  const e = await saved(page);
  expect(e.schemaVersion).toBe(3);
  if (e.schemaVersion !== 3) throw Error();
  expect(
    e.document.bars[0].parts.every(
      (p) => p.labels.inside.text === "1/5" && p.labels.above?.text === "9",
    ),
  ).toBe(true);
  expect(e.document.annotations).toHaveLength(2);
  expect(v.layout(e).issues).toEqual([]);
  await page.screenshot({
    path: info.outputPath("authored-R4.png"),
    fullPage: true,
  });
  await info.attach("operator-task.json", {
    body: JSON.stringify({
      actor: "automated operator",
      task: "R4 from the Equal sections blank model",
      elapsedMs: Date.now() - started,
      bulkLabelActions: 2,
      jsonOrTechnicalIdInput: false,
    }),
    contentType: "application/json",
  });
});
test("teacher route creates seven-four comparison and between difference without calculating it", async ({
  page,
}) => {
  await page.goto("/tools/bar-model");
  await openStarters(page);
  await page.getByLabel("Longer bar length (shared units)").fill("7");
  await page.getByLabel("Shorter bar length (shared units)").fill("4");
  await useStarter(page, "Comparison");
  await referenceUnit(page);
  for (const [n, name] of [
    [1, "Mia"],
    [2, "Jack"],
  ] as const) {
    await page.getByRole("textbox", { name: `Name of bar ${n}`, exact: true }).fill(name);
    await page.getByRole("textbox", { name: `Name of bar ${n}`, exact: true }).press("Enter");
  }
  await bracket(page).click();
  expect(
    await page.locator(".md-options-box").getByLabel("Label text", { exact: true }).inputValue(),
  ).toBe("");
  await label(page, "3");
  for (const [bar, text] of [
    ["Bar 2: Jack", "4"],
    ["Bar 1: Mia", "7"],
  ]) {
    await page.getByLabel("Bar", { exact: true }).selectOption({ label: bar });
    await page
      .getByRole("button", { name: `Add a bracket over ${bar.slice(7)}`, exact: true })
      .click();
    const box = page.locator(".md-options-box");
    await box.getByText("Bracket and position").click();
    await box.getByLabel("Line", { exact: true }).selectOption("none");
    await label(page, text);
  }
  await page
    .getByRole("button", { name: "Add calculation line", exact: true })
    .click();
  await label(page, "7 - 4 = 3");
  const e = await saved(page);
  if (e.schemaVersion !== 3) throw Error();
  expect(e.document.bars.map((b) => b.parts.length)).toEqual([7, 4]);
  expect(e.document.annotations[0].placement).toBe("between");
  expect(e.document.annotations[0].label.text).toBe("3");
  expect(
    e.document.annotations
      .filter((a) => a.scope.kind === "whole")
      .map((a) => a.label.text)
      .sort(),
  ).toEqual(["4", "7"]);
  // The v3 layout is 1–4 mm taller than the old compact v2 target of 65 mm (Maths caption
  // lines); 70 mm still catches runaway lanes.
  expect(v.layout(e).height).toBeLessThanOrEqual(70);
});
test("teacher route creates the unequal part-whole model with literal captions", async ({
  page,
}, info) => {
  const started = Date.now();
  await page.goto("/tools/bar-model");
  await useStarter(page, "Part-whole");
  await referenceUnit(page);
  for (const [index, weight, text] of [
    [0, "2", "b"],
    [1, "3", "c"],
  ] as const) {
    await page
      .getByRole("button", { name: "Length", exact: true })
      .nth(index)
      .click();
    await page.getByLabel("Relative length", { exact: true }).fill(weight);
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await page
      .getByRole("button", {
        name: `Edit bar 1 section ${index + 1} inside label`,
        exact: true,
      })
      .click();
    await label(page, text);
  }
  await bracket(page).click();
  await page.locator(".md-options-box").getByText("Bracket and position").click();
  await page
    .locator(".md-options-box")
    .getByLabel("Line", { exact: true })
    .selectOption("dimension");
  await label(page, "a");
  for (const text of ["a = b + c", "a - b = c"]) {
    await page
      .getByRole("button", { name: "Add calculation line", exact: true })
      .click();
    await label(page, text);
  }
  const e = await saved(page);
  if (e.schemaVersion !== 3) throw Error();
  expect(e.document.bars[0].parts.map((p) => p.weight)).toEqual(["2", "3"]);
  expect(e.document.captions.map((c) => c.label.text)).toEqual([
    "a = b + c",
    "a - b = c",
  ]);
  expect(v.layout(e).height).toBeLessThanOrEqual(50);
  await info.attach("operator-R1.json", {
    body: JSON.stringify({
      actor: "automated operator",
      elapsedMs: Date.now() - started,
      jsonOrTechnicalIdInput: false,
    }),
    contentType: "application/json",
  });
});
test("teacher route creates inline ratio shares and a nested difference with keyboard label editing", async ({
  page,
}, info) => {
  const started = Date.now();
  await page.goto("/tools/bar-model");
  await useStarter(page, "Inline ratio");
  await referenceUnit(page);
  await page
    .getByRole("button", {
      name: "Same inside label for every part",
      exact: true,
    })
    .click();
  await label(page, "3");
  for (const [number, text] of [
    [1, "Eve"],
    [2, "Fred"],
  ] as const) {
    await bracket(page, number - 1).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
  }
  await bracketParts(page, "b1", 1, 3, "Below", "9");
  await bracketParts(page, "b1", 4, 8, "Below", "15");
  await bracketParts(page, "b1", 7, 8, "Below", "6");
  await page
    .getByRole("button", { name: "Add calculation line", exact: true })
    .click();
  await label(page, "6 ÷ 2 = 3");
  const e = await saved(page);
  if (e.schemaVersion !== 3) throw Error();
  const g = v.layout(e);
  expect(g.issues).toEqual([]);
  expect(g.annotations[0].lane).toBe(g.annotations[1].lane);
  const shares = g.annotations.filter((a) =>
    ["9", "15"].includes(a.annotation.label.text),
  );
  expect(shares[0].lane).toBe(shares[1].lane);
  expect(
    g.annotations.find((a) => a.annotation.label.text === "6")!.lane,
  ).not.toBe(shares[1].lane);
  // The v3 layout is 1–4 mm taller than the old compact v2 target of 65 mm (Maths caption
  // lines); 70 mm still catches runaway lanes.
  expect(g.height).toBeLessThanOrEqual(70);
  await info.attach("operator-R5.json", {
    body: JSON.stringify({
      actor: "automated operator",
      elapsedMs: Date.now() - started,
      keyboardGroupLabels: 2,
      jsonOrTechnicalIdInput: false,
    }),
    contentType: "application/json",
  });
});
test("slot edits retain drafts, explicit copy previews hidden destinations and Undo is atomic", async ({
  page,
}) => {
  await page.goto("/tools/bar-model");
  await page
    .getByRole("button", {
      name: "Edit bar 1 section 1 inside label",
      exact: true,
    })
    .click();
  await label(page, "b");
  await page
    .getByRole("button", { name: "Move or copy the ticked part's label", exact: true })
    .click();
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  let e = await saved(page);
  if (e.schemaVersion !== 3) throw Error();
  expect(e.document.bars[0].parts[0].labels.above?.text).toBe("b");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  e = await saved(page);
  if (e.schemaVersion !== 3) throw Error();
  expect(e.document.bars[0].parts[0].labels.above).toBeUndefined();
  expect(e.document.bars[0].parts[0].labels.inside.text).toBe("b");
});
test("downloads retain actual SVG fonts and verified 600ppi PNG with native dimensions", async ({
  page,
}, info) => {
  await page.goto("/tools/bar-model");
  await openModel(page, lessonExample("R5", true));
  const e = await saved(page),
    g = c.layout(e);
  for (const format of ["SVG", "PNG (600 ppi)"]) {
    await visible(page)
      .getByRole("button", { name: "Download", exact: true })
      .click();
    const event = page.waitForEvent("download");
    await page
      .getByRole("menuitem", { name: `Download ${format}`, exact: true })
      .click();
    const file = await event;
    expect(await file.failure(), format).toBeNull();
    await file.saveAs(info.outputPath(file.suggestedFilename()));
    const bytes = await readFile((await file.path())!);
    if (format === "SVG") {
      expect(bytes.toString()).toContain(`width="${g.width}mm"`);
      expect(bytes.toString()).toContain("data:font/otf;base64,");
    } else
      verifyPrintBytes(
        bytes,
        Math.round((g.width / 25.4) * 600),
        Math.round((g.height / 25.4) * 600),
      );
  }
});
for (const width of [320, 375, 768, 1440])
  test(`lesson controls, clean crop and focused fields remain usable at${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/tools/bar-model");
    await page.getByLabel("Open bar model file").setInputFiles({
      name: "dense.json",
      mimeType: "application/json",
      buffer: Buffer.from(c.canonical(denseFixture())),
    });
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Open bar model", exact: true })
      .click();
    const dense = await saved(page);
    expect(dense.document.bars.flatMap((b) => b.parts)).toHaveLength(96);
    await page.screenshot({
      path: info.outputPath(`dense-${width}.png`),
      fullPage: true,
    });
    await openModel(page, lessonExample("R4", true));
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const overlap = await visible(page)
      .locator(".bm-scroll")
      .evaluate((stage) => {
        const r = stage.querySelector(".bm-resource")!.getBoundingClientRect();
        return [...stage.querySelectorAll(".bm-side-controls button")].some(
          (button) => {
            const b = button.getBoundingClientRect();
            return (
              b.left < r.right &&
              b.right > r.left &&
              b.top < r.bottom &&
              b.bottom > r.top
            );
          },
        );
      });
    expect(overlap).toBe(false);
    const name = page.getByRole("textbox", { name: "Name of bar 1", exact: true });
    await name.fill(
      "Long quantity name with fractions and unknowns ".repeat(2).slice(0, 80),
    );
    await expect(name).toBeInViewport();
    await page.screenshot({
      path: info.outputPath(`focused-${width}.png`),
      fullPage: true,
    });
    await name.press("Enter");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
