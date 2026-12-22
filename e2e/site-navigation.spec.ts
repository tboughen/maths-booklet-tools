import { switchTool } from "./tool-switcher";
import { test, expect, type Page } from "./release-fixtures";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";

const graphKey = "maths-booklet-tools:graph-envelope:v1";
const ratioKey = "maths-booklet-tools:ratio-table-envelope:v1";
const current = (page: Page) => page.locator(".site-page:not([hidden])");
const sections = (page: Page) =>
  page.getByRole("navigation", { name: "Main sections" });

async function addLine(page: Page) {
  await current(page).getByRole("button", { name: "Line by equation" }).click();
  await current(page)
    .getByRole("button", { name: "Add line", exact: true })
    .click();
}

test("the wide header does not repeat the current tool's name beside the sections", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/tools/graph");
  await expect(current(page).locator(".tool-switcher-button")).toContainText("Graph tool");
  await expect(page.locator(".site-navigation-row")).not.toContainText("Graph tool");
  await expect(page.locator(".site-navigation-row").getByRole("link", { name: "Diagram builder", exact: true })).toHaveAttribute("aria-current", "true");
});

test("home has one visible page heading and navigation focuses it", async ({
  page,
}) => {
  await page.goto("/");
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveCount(1);
  await expect(heading).toHaveText("What do you need today?");
  await expect(heading).toBeVisible();
  await page.goto("/tools/venn");
  await page.getByRole("link", { name: "Maths Dock home", exact: true }).click();
  await expect(heading).toBeFocused();
});

test("the tool switcher lists every tool, marks the current one and fits a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/number-line");
  await current(page).locator(".tool-switcher-button").click();
  const panel = page.getByRole("dialog", { name: "Switch diagram tool" });
  await expect(panel.locator(".tool-switcher-groups").getByRole("link")).toHaveCount(34);
  await expect(panel.locator('[aria-current="page"]')).toHaveText("Number lines");
  const [box, view] = [(await panel.boundingBox())!, page.viewportSize()!];
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(view.width);
});

test("home and overview keep the two sections distinct; bare and existing URLs still work", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("main", { name: "Home", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(
    page.getByRole("main", { name: "Home", exact: true }),
  ).toBeVisible();
  await current(page)
    .getByRole("link", { name: "Open diagram builder", exact: true })
    .click();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole("main", { name: "Home", exact: true }),
  ).toBeVisible();
  // Old ?tool= links are upgraded to the page's own address.
  await page.goto("/?tool=home");
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  await expect(
    page.getByRole("main", { name: "Home", exact: true }),
  ).toBeVisible();
  await current(page)
    .getByRole("link", { name: "Open diagram builder", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Diagram builder", exact: true }),
  ).toBeVisible();
  await current(page)
    .getByRole("link", { name: /Open Ratio tables/ })
    .click();
  await expect(page).toHaveTitle("Ratio tables · Maths Dock");
  await expect(
    current(page).locator(".tool-switcher-button"),
  ).toContainText("Ratio tables");
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Diagram builder", exact: true }),
  ).toBeVisible();
  await page.goForward();
  await expect(
    page.getByRole("heading", { name: "Ratio tables", exact: true }),
  ).toBeVisible();
});

test("immediate tool switching retains graphs, ratio edits and separate undo histories", async ({
  page,
}) => {
  // Both tools open on their plain examples: the graph's has one line, the ratio table's three rows.
  await page.goto("/tools/graph");
  await addLine(page);
  await switchTool(page, "Ratio tables");
  await current(page)
    .getByRole("group", { name: "Table structure" })
    .getByRole("button", { name: "Add row", exact: true })
    .click();
  // Add row intentionally focuses its new cell on the next animation frame.
  // Observe that completed interaction before directing the keyboard shortcut
  // to the workspace; otherwise its pending focus can steal Control+z.
  await expect(
    current(page).getByLabel("Row 4 Pens value", { exact: true }),
  ).toBeFocused();
  const ratioWorkspace = current(page).getByRole("region", {
    name: "Ratio table workspace",
  });
  await ratioWorkspace.focus();
  await expect(ratioWorkspace).toBeFocused();
  await page.keyboard.press("Control+z");
  await expect(
    current(page).getByLabel("Row 4 Pens value", { exact: true }),
  ).toHaveCount(0);
  await switchTool(page, "Graph tool");
  await expect(
    current(page).getByRole("button", { name: /Objects 2/ }),
  ).toBeVisible();
  await current(page)
    .getByRole("button", { name: "Undo", exact: true })
    .click();
  await expect(
    current(page).getByRole("button", { name: /Objects 1/ }),
  ).toBeVisible();
  await current(page)
    .getByRole("button", { name: "Redo", exact: true })
    .click();
  await expect(
    current(page).getByRole("button", { name: /Objects 2/ }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) || "null")?.document.objects
            .length,
        graphKey,
      ),
    )
    .toBe(2);
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) || "null")?.document.rows.length,
        ratioKey,
      ),
    )
    .toBe(3);
});

test("invalid ratio drafts survive leaving and returning without silently replacing their values", async ({
  page,
}) => {
  await page.goto("/tools/ratio-table");
  const field = current(page).getByLabel("Row 1 Pens value", { exact: true });
  await field.fill("1/");
  await switchTool(page, "Graph tool");
  await switchTool(page, "Ratio tables");
  await expect(field).toHaveValue("1/");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  // Nothing locks while a draft is unusable (campaign change 2): copies use the last good table.
  await expect(
    current(page).getByRole("button", { name: "Copy for Word" }),
  ).toBeEnabled();
});

test("Question bank keeps filters, question, scheme and selection through section navigation and exports both presets", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.goto("/question-bank?code=U332&tier=H");
  await expect(
    current(page).getByRole("button", { name: "Select question", exact: true }),
  ).toBeEnabled();
  await current(page)
    .getByRole("button", { name: "Select question", exact: true })
    .click();
  await current(page)
    .getByRole("button", { name: "Next", exact: true })
    .click();
  await current(page)
    .getByRole("button", { name: "Mark scheme", exact: true })
    .click();
  const bankUrl = page.url();
  const source = await current(page)
    .locator(".qb-source-heading strong")
    .innerText();
  await sections(page)
    .getByRole("link", { name: "Diagram builder", exact: true })
    .click();
  await sections(page)
    .getByRole("link", { name: "Question bank", exact: true })
    .click();
  await expect(page).toHaveURL(bankUrl);
  await expect(current(page).locator(".qb-source-heading strong")).toHaveText(
    source,
  );
  await expect(
    current(page).getByRole("button", {
      name: "Mark scheme",
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    current(page).getByRole("button", {
      name: "Review paper (1)",
      exact: true,
    }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Diagram builder", exact: true }),
  ).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(bankUrl);
  await current(page)
    .getByRole("button", { name: "Present", exact: true })
    .click();
  await expect(sections(page)).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(sections(page)).toBeVisible();
  await current(page)
    .getByRole("button", { name: "Review paper (1)", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  for (const preset of ["Compact practice", "Writing space"]) {
    await dialog.getByRole("radio", { name: new RegExp(preset) }).check();
    await dialog.getByRole("button", { name: "Prepare both PDFs" }).click();
    for (const name of ["Questions PDF", "Mark schemes PDF"]) {
      const download = page.waitForEvent("download");
      await dialog.getByRole("button", { name, exact: true }).click();
      const saved = info.outputPath(
        `${preset.split(" ")[0]}-${name.replaceAll(" ", "-")}.pdf`,
      );
      await (await download).saveAs(saved);
      const pdf = await PDFDocument.load(await readFile(saved));
      expect(pdf.getPageCount()).toBeGreaterThan(0);
    }
  }
  await dialog.getByRole("button", { name: "Close paper review" }).click();
});

test("a late bank response cannot hijack another page or lock its scrolling", async ({
  page,
}) => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/bank/catalogue-index.json", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/question-bank");
  await sections(page)
    .getByRole("link", { name: "Diagram builder", exact: true })
    .click();
  release();
  await expect(page).toHaveURL(/\/tools$/);
  await expect(
    page.getByRole("heading", { name: "Diagram builder", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator("body")
        .evaluate((element) => getComputedStyle(element).overflow),
    )
    .not.toBe("hidden");
  await sections(page)
    .getByRole("link", { name: "Question bank", exact: true })
    .click();
  await expect(
    current(page).getByRole("button", { name: "Select question", exact: true }),
  ).toBeVisible();
});

test("storage failure retains current work through tool navigation", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("Storage unavailable for test");
    };
  });
  await page.goto("/tools/graph");
  await addLine(page);
  await switchTool(page, "Ratio tables");
  await switchTool(page, "Graph tool");
  await expect(
    current(page).getByRole("button", { name: /Objects 2/ }),
  ).toBeVisible();
  await expect(current(page).locator(".resource-save-status")).toHaveText(
    "Not saved on device",
  );
});

test("layouts fit laptop, tablet and narrow screens; mobile navigation supports keyboard dismissal", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  for (const width of [1280, 768, 375, 320]) {
    await page.setViewportSize({ width, height: width < 620 ? 812 : 800 });
    for (const id of [
      "home",
      "booklet-tools",
      "graph",
      "ratio-table",
      "question-bank",
    ]) {
      await page.goto(`/?tool=${id}`);
      if (id === "home")
        await expect(
          current(page).getByRole("main", { name: "Home", exact: true }),
        ).toBeVisible();
      else
        await expect(
          current(page).getByRole("heading", { level: 1 }),
        ).toBeVisible();
      if (id === "question-bank") {
        await expect(
          current(page).locator(".qb-canvas-host canvas"),
        ).toBeVisible();
        await expect(current(page).locator(".qb-view-error")).toHaveCount(0);
        const clipped = await current(page)
          .locator(
            ".qb-toolbar-actions > button, .qb-toolbar-actions > details > summary, .qb-source-actions > button, .qb-source-actions > details > summary, .qb-footer button, .qb-footer select, .qb-footer summary",
          )
          .evaluateAll((elements) =>
            elements
              .filter((element) => {
                const box = element.getBoundingClientRect();
                return (
                  box.width > 0 &&
                  (box.left < 0 || box.right > window.innerWidth)
                );
              })
              .map(
                (element) =>
                  element.textContent || element.getAttribute("aria-label"),
              ),
          );
        expect(clipped).toEqual([]);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: info.outputPath(`${id}-${width}.png`),
        fullPage: true,
      });
    }
  }
  const menu = page.getByRole("button", { name: /Question bank/ });
  await menu.click();
  await expect(sections(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sections(page)).toBeHidden();
  await expect(menu).toBeFocused();
});

test("every page has its own address; old ?tool= links and unknown addresses are handled", async ({
  page,
}) => {
  await page.goto("/tools/venn");
  await expect(page.getByRole("heading", { level: 1, name: "Venn diagrams" })).toBeVisible();
  await expect(page).toHaveTitle("Venn diagrams · Maths Dock");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Venn diagrams" })).toBeVisible();

  await page.goto("/?tool=question-bank&bankView=topics#top");
  await expect(page).toHaveURL(/\/question-bank\?bankView=topics#top$/);
  await expect(page).toHaveTitle("Paper builder · Maths Dock");

  await page.goto("/?tool=ratio-table");
  await expect(page).toHaveURL(/\/tools\/ratio-table$/);
  await switchTool(page, "Graph tool");
  await expect(page).toHaveURL(/\/tools\/graph$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/tools\/ratio-table$/);
  await expect(page).toHaveTitle("Ratio tables · Maths Dock");

  for (const address of ["/tools/nonsense", "/?tool=nonsense", "/no-such-page"]) {
    await page.goto(address);
    await expect(
      page.getByRole("heading", { level: 1, name: "We couldn't find that page" }),
    ).toBeVisible();
    await expect(page).toHaveTitle("Page not found · Maths Dock");
  }
  await page
    .getByRole("navigation", { name: "Where to go next" })
    .getByRole("link", { name: "Question bank" })
    .click();
  await expect(page).toHaveURL(/\/question-bank$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
