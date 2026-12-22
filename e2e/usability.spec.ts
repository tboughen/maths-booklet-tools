import { startBlank } from "./blank-start";
import { switchTool } from "./tool-switcher";
import { test, expect, type Page } from "./release-fixtures";
import { readFile } from "node:fs/promises";
import { clickResourceAction } from "./resource-actions";

const tools = [
  [
    "graph",
    "maths-booklet-tools:graph-envelope:v1",
    ".graph-canvas",
    ".graph-stage",
    null,
  ],
  [
    "ratio-table",
    "maths-booklet-tools:ratio-table-envelope:v1",
    ".ratio-paper",
    ".ratio-stage",
    null,
  ],
  [
    "value-table-graph",
    "mathsdock:value-table-graph:v1",
    ".vg-paper",
    ".vg-scroll",
    null,
  ],
  [
    "cuboids",
    "maths-booklet-tools:cuboids:v1",
    "[data-testid=cuboid-resource]",
    ".cb-scroll",
    null,
  ],
  [
    "number-line",
    "maths-booklet-tools:number-line:v1",
    "[data-testid=number-line-resource]",
    ".nl-scroll",
    null,
  ],
  [
    "venn",
    "maths-booklet-tools:venn:v1",
    "[data-testid=venn-resource]",
    ".vn-scroll",
    // Venn loads an example at once with Undo, like every tool on the shared undo toast (campaign change 2).
    null,
  ],
  [
    "triangle",
    "maths-booklet-tools:triangle:v1",
    ".tr-resource",
    ".tr-scroll",
    null,
  ],
  [
    "expanding-factorising",
    "maths-booklet-tools:algebra-grid:v1",
    ".ag-resource",
    ".ag-scroll",
    null,
  ],
] as const;
const saved = (page: Page, key: string) =>
  page.evaluate((key) => localStorage.getItem(key), key);

test("overview search matches teaching vocabulary, handles no results and retains all destinations", async ({
  page,
}) => {
  await page.goto("/tools");
  await expect(page.locator(".overview-tool-card")).toHaveCount(34);
  expect(await page.locator(".overview-tool-card").evaluateAll(cards => cards.map(card => card.getAttribute("href")).sort())).toEqual([...tools.map(([tool]) => `/tools/${tool}`), "/tools/bar-model", "/tools/charts", "/tools/probability-tree", "/tools/frequency-tree", "/tools/construction", "/tools/map", "/tools/elevations", "/tools/two-way-table", "/tools/sample-space", "/tools/factor-tree", "/tools/function-machine", "/tools/bubble-method", "/tools/probability-objects", "/tools/money", "/tools/fraction-shapes", "/tools/patterns", "/tools/calculator-display", "/tools/measures", "/tools/early-number", "/tools/nets", "/tools/algebra-tiles", "/tools/written-method", "/tools/angles", "/tools/area", "/tools/figures", "/tools/solids"].sort());
  await page.getByRole("searchbox", { name: "Search tools" }).fill("sharing");
  await expect(page.locator(".overview-tool-card")).toHaveAttribute("href", "/tools/bar-model");
  await page
    .getByRole("searchbox", { name: "Search tools" })
    .fill("Pythagoras");
  await expect(page.locator(".overview-tool-card")).toHaveCount(1);
  await expect(page.locator(".overview-tool-card")).toHaveAttribute(
    "href",
    "/tools/triangle",
  );
  await page.getByRole("searchbox").fill("inequalities");
  expect(await page.locator(".overview-tool-card").evaluateAll((cards) => cards.map((card) => card.getAttribute("href")))).toEqual(["/tools/number-line", "/tools/bubble-method"]);
  await page.getByRole("searchbox").fill("not-a-teaching-tool");
  await expect(page.getByRole("status")).toContainText("No tools found");
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.locator(".overview-tool-card")).toHaveCount(34);
  await page.getByRole("link", { name: "Maths Dock home" }).click();
  await expect(page.locator(".home-hub")).toHaveCount(4);
});

for (const [tool, key, resource, stage, confirm] of tools) {
  for (const width of [1280, 768, 320])
    test(`${tool}: whole resource fit, fixed controls and preview-only zoom at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`/?tool=${tool}`);
      const zoom = page.getByRole("combobox", {
        name: "Preview zoom",
        exact: true,
      });
      await expect(zoom).toHaveValue("0");
      await expect.poll(() => saved(page, key)).not.toBeNull();
      const before = await saved(page, key);
      const paper = page.locator(resource).first(),
        viewport = page.locator(stage).first();
      await expect(paper).toBeVisible();
      const box = await paper.boundingBox(),
        view = await viewport.boundingBox();
      expect(box!.width).toBeGreaterThan(20);
      expect(box!.height).toBeGreaterThan(8);
      expect(box!.x).toBeGreaterThanOrEqual(view!.x - 1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(
        view!.x + view!.width + 1,
      );
      expect(box!.y + box!.height).toBeLessThanOrEqual(
        view!.y + view!.height + 1,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await zoom.selectOption("1.5");
      await expect.poll(() => saved(page, key)).toBe(before);
      await zoom.selectOption("0");
      await expect.poll(() => saved(page, key)).toBe(before);
      if (tool === "expanding-factorising" && width === 320) {
        expect(
          (await page.locator(".editor-foot").boundingBox())!.height,
        ).toBeLessThan(240);
      }
      if (width === 320) {
        await page.getByRole("button", { name: "Edit settings ↓" }).click();
        await expect(page.locator(".inspector-stack")).toBeFocused();
        await page.getByRole("button", { name: "↑ Return to diagram" }).click();
        await expect(page.locator(".editor-card")).toBeFocused();
      }
    });

  test(`${tool}: real gallery, safe replacement, Undo and immediate worked replacement`, async ({
    page,
  }) => {
    await page.goto(`/?tool=${tool}`);
    await expect.poll(() => saved(page, key)).not.toBeNull();
    const before = await saved(page, key);
    const launch = page.getByRole("button", {
      name: "Examples",
      exact: true,
    });
    await launch.click();
    const gallery = page.getByRole("dialog", {
      name: "Start from an example",
      exact: true,
    });
    await expect(gallery).toBeVisible();
    const card =
      tool === "value-table-graph"
        ? gallery.locator('[data-example-id="quadratic-1MA1_NOV_2018_3H_Q3"]')
        : // Plain shapes come first, so take the first exam-style card (it has a worked version).
          gallery
            .locator("article")
            .filter({ has: page.getByRole("button", { name: "Use worked version" }) })
            .first();
    await expect
      .poll(() =>
        card
          .locator("img")
          .evaluate(
            (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
          ),
      )
      .toBe(true);
    await card
      .getByRole("button", {
        name: "Use this example",
      })
      .click();
    if (confirm) {
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      expect(await saved(page, key)).toBe(before);
      await launch.click();
      await card
        .getByRole("button", {
          name: "Use this example",
        })
        .click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: confirm, exact: true })
        .click();
    } else {
      // Undo, not "Are you sure?" (USE-55): the example loads at once with a notice offering Undo.
      await expect(page.locator(".editor-reset-notice")).toContainText("Example loaded:");
    }
    await expect.poll(() => saved(page, key)).not.toBe(before);
    const scaffold = await saved(page, key);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => saved(page, key)).toBe(before);
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await expect.poll(() => saved(page, key)).toBe(scaffold);
    await launch.click();
    // The first Ratio teaching example deliberately offers no automatic calculation.
    const workedCard = gallery
      .locator("article")
      .filter({
        has: page.getByRole("button", {
          name: "Use worked version",
          exact: true,
        }),
      })
      .first();
    const pagesBefore = page.context().pages().length;
    await workedCard
      .getByRole("button", { name: "Use worked version", exact: true })
      .click();
    await expect(gallery).not.toBeVisible();
    await expect.poll(() => saved(page, key)).not.toBe(scaffold);
    const worked = await saved(page, key);
    expect(page.context().pages()).toHaveLength(pagesBefore);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => saved(page, key)).toBe(scaffold);
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await expect.poll(() => saved(page, key)).toBe(worked);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => saved(page, key)).toBe(scaffold);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => saved(page, key)).toBe(before);
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await expect.poll(() => saved(page, key)).toBe(scaffold);
    const downloadPromise = page.waitForEvent("download");
    await clickResourceAction(page, "Save editable file");
    const raw = await readFile((await (await downloadPromise).path())!, "utf8");
    // Graph's saved canonical envelope excludes transient selection; other tools agree directly.
    expect(JSON.parse(raw)).toEqual(JSON.parse(scaffold!));
  });
}

test("number-line quick input preserves teaching state, offers an explicit widening when a drawing does not fit, cancels replacement and undoes atomically", async ({
  page,
}) => {
  await page.goto("/tools/number-line");
  // From a blank line: the opening example already has a drawing.
  await startBlank(page);
  const key = "maths-booklet-tools:number-line:v1";
  await expect.poll(() => saved(page, key)).not.toBeNull();
  const original = await saved(page, key);
  await page
    .getByRole("textbox", { name: "Inequality or value", exact: true })
    .fill("-3 < x <= 1");
  // Nothing locks while the input is being typed (campaign change 2): copies use the current diagram.
  await expect(
    page.getByRole("button", { name: "Copy image", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Apply drawing", exact: true })
    .click();
  await expect(
    page.getByText("Drawing: -3 < x ≤ 1", { exact: false }),
  ).toBeVisible();
  const first = await saved(page, key);
  await page
    .getByRole("textbox", { name: "Inequality or value", exact: true })
    .fill("x >= 8");
  await page
    .getByRole("button", { name: "Apply drawing", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("visible range");
  // The axis is never widened silently: the error offers an explicit, previewed widening.
  expect(await saved(page, key)).toBe(first);
  const widen = page.getByRole("button", {
    name: "Widen the line to fit (first tick -5, last tick 9)",
    exact: true,
  });
  await widen.click();
  await expect(page.getByRole("dialog")).toContainText("widened axis range");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  expect(await saved(page, key)).toBe(first);
  await expect(
    page.getByRole("textbox", { name: "Inequality or value", exact: true }),
  ).toHaveValue("x >= 8");
  await widen.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Replace current drawing", exact: true })
    .click();
  await expect
    .poll(
      async () => JSON.parse((await saved(page, key))!).document.axis.maximum,
    )
    .toBe("9");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => saved(page, key)).toBe(first);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => saved(page, key)).toBe(original);
});

test("invalid notation survives tool navigation; Escape restores exports and modal keys cannot undo background work", async ({
  page,
}) => {
  await page.goto("/tools/number-line");
  await startBlank(page);
  const field = page.getByRole("textbox", {
    name: "Inequality or value",
    exact: true,
  });
  await field.fill("x != 2");
  await field.press("Enter");
  await expect(page.getByRole("alert")).toContainText("not supported");
  await switchTool(page, "Triangles");
  await switchTool(page, "Number lines");
  await expect(field).toHaveValue("x != 2");
  // An unusable draft locks nothing (campaign change 2): copies use the last good line.
  await expect(
    page.getByRole("button", { name: "Copy for Word", exact: true }),
  ).toBeEnabled();
  await field.press("Escape");
  await expect(field).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Copy for Word", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Point", exact: true }).click();
  await page.getByRole("button", { name: "Tick 1", exact: true }).click();
  const key = "maths-booklet-tools:number-line:v1";
  const before = await saved(page, key);
  await page
    .getByRole("button", { name: "Examples", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .press("Control+z");
  expect(await saved(page, key)).toBe(before);
});

test("typed straight-line input edits existing models, rejects nonlinear drafts and leaves other objects unchanged", async ({
  page,
}) => {
  await page.goto("/tools/graph");
  // From a blank graph: the opening example already has a line.
  await startBlank(page);
  const key = "maths-booklet-tools:graph-envelope:v1";
  await expect.poll(() => saved(page, key)).not.toBeNull();
  const before = await saved(page, key);
  await page
    .getByRole("button", { name: "Line by equation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Type equation", exact: true })
    .click();
  const field = page.getByRole("textbox", {
    name: "Line equation",
    exact: true,
  });
  await field.fill("y=x^2");
  await field.press("Enter");
  await expect(page.getByRole("alert")).toContainText("not supported");
  // An unusable draft locks nothing (campaign change 2): copies use the last good graph.
  await expect(
    page.getByRole("button", { name: "Copy image", exact: true }),
  ).toBeEnabled();
  await field.fill("y = 1/2x - 2");
  await field.press("Enter");
  await expect
    .poll(
      async () => JSON.parse((await saved(page, key))!).document.objects.length,
    )
    .toBe(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => saved(page, key)).toBe(before);
});

test("number-line: on a blank line, Widen the line to fit draws and widens in one undoable step", async ({
  page,
}) => {
  await page.goto("/tools/number-line");
  await startBlank(page);
  const key = "maths-booklet-tools:number-line:v1";
  await expect.poll(() => saved(page, key)).not.toBeNull();
  const original = await saved(page, key);
  const input = page.getByRole("textbox", {
    name: "Inequality or value",
    exact: true,
  });
  await input.fill("-7 < x <= 2");
  await page
    .getByRole("button", { name: "Apply drawing", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("visible range");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  expect(await saved(page, key)).toBe(original);
  await page
    .getByRole("button", {
      name: "Widen the line to fit (first tick -7, last tick 5)",
      exact: true,
    })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect
    .poll(async () => JSON.parse((await saved(page, key))!).document.axis)
    .toMatchObject({ minimum: "-7", maximum: "5", step: "1" });
  expect(JSON.parse((await saved(page, key))!).document.solution).toMatchObject(
    { kind: "interval", lower: "-7", upper: "2" },
  );
  await expect(
    page.getByRole("button", { name: /^Widen the line to fit/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(() => saved(page, key)).toBe(original);
});

test("number-line: a Scale change after the offer withdraws it, so old axis settings are never reapplied", async ({
  page,
}) => {
  await page.goto("/tools/number-line");
  const key = "maths-booklet-tools:number-line:v1";
  await expect.poll(() => saved(page, key)).not.toBeNull();
  await page
    .getByRole("textbox", { name: "Inequality or value", exact: true })
    .fill("-7 < x <= 2");
  const apply = page.getByRole("button", { name: "Apply drawing", exact: true });
  await apply.click();
  await expect(page.getByRole("alert")).toContainText(
    "Or use Widen the line to fit, below.",
  );
  const widen = page.getByRole("button", { name: /^Widen the line to fit/ });
  await expect(widen).toHaveText(
    "Widen the line to fit (first tick -7, last tick 5)",
  );
  const last = page.getByRole("textbox", { name: "Last tick", exact: true });
  await last.fill("6");
  await last.press("Enter");
  await expect(widen).toHaveCount(0);
  expect(JSON.parse((await saved(page, key))!).document.axis).toMatchObject({
    minimum: "-5",
    maximum: "6",
  });
  // Asking again offers a widening worked out from the new axis.
  await apply.click();
  await expect(widen).toHaveText(
    "Widen the line to fit (first tick -7, last tick 6)",
  );
});

test("the House style menu on the Diagram builder list keeps its title inside its panel", async ({ page }) => {
  for (const width of [1920, 700, 520, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/tools");
    await page.locator(".house-style-menu > summary").click();
    const group = page.getByRole("group", { name: "House style for new diagrams", exact: true });
    await expect(group).toBeVisible();
    const panel = (await group.boundingBox())!;
    const title = (await group.getByText("House style for new diagrams", { exact: true }).boundingBox())!;
    expect(title.y, `the title starts inside the panel at ${width} px`).toBeGreaterThanOrEqual(panel.y + 8);
    expect(title.x).toBeGreaterThanOrEqual(panel.x + 8);
    expect(title.x + title.width).toBeLessThanOrEqual(panel.x + panel.width);
    // The title has a line to itself, above the first field's own label.
    expect(title.y + title.height).toBeLessThanOrEqual((await group.locator("label").first().boundingBox())!.y);
    expect(panel.x, `the panel stays in the window at ${width} px`).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(width);
    const field = (await group.getByRole("combobox").first().boundingBox())!;
    expect(field.height).toBeGreaterThanOrEqual(width < 768 ? 44 : 32);
  }
});
