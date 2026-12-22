import { switchTool } from "./tool-switcher";
import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { resolve } from "node:path";
import { canonical, layout, type Envelope } from "../packages/chart-core/src";
import { examples } from "../packages/chart-core/src/examples";
import { printRasterSize, verifyPrintBytes } from "../packages/graph-core/src/png-bytes";
import { clickResourceAction } from "./resource-actions";

const report = resolve(process.env.CHART_REPORT_DIR ?? "test-results/chart-artifacts");
mkdirSync(report, { recursive: true });
const key = "maths-booklet-tools:charts:v1";

async function boot(page: Page, e?: Envelope) {
  if (e) await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, canonical(e)]);
  await page.goto("/tools/charts");
  // A cold dev server can take a while to compile the charts chunk.
  await expect(page.getByTestId("chart-resource").locator("svg")).toBeVisible({ timeout: 20000 });
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
/** The chart type is one line with Change… (campaign change 3): pick a type from its pictures. */
async function chartType(page: Page, name: string) {
  await page.getByRole("button", { name: "Change…" }).click();
  await page.getByRole("group", { name: "Chart type" }).getByRole("button", { name, exact: true }).click();
}
/** Everything after the data sits in one folded card, More options. */
async function moreOptions(page: Page) {
  const fold = page.getByRole("button", { name: "More options", exact: true });
  if ((await fold.getAttribute("aria-expanded")) !== "true") await fold.click();
}
const bars = (page: Page) => page.getByTestId("chart-resource").locator("svg rect[stroke-width='0.3']:not([width='8'])");

test("edits a bar from the chart, keeps invalid drafts visible and undoes", async ({ page }) => {
  await boot(page);
  await expect(bars(page)).toHaveCount(8);
  // A click opens the options box beside the chart with the value ready to type (change 6).
  await page.getByRole("button", { name: "Edit bar: Walk, girls" }).click();
  const field = page.getByRole("dialog", { name: "Walk, girls" }).getByLabel("Value");
  await expect(field).toBeFocused();
  // Live as typed (change 2): a wrong value keeps its message and the exports use the last good chart.
  await field.fill("six");
  await expect(page.getByRole("alert").filter({ hasText: "Walk, girls: enter a number" })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "use the last good chart" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  await expect(field).toHaveValue("six");
  await field.press("Enter");
  await field.fill("9");
  await field.press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect((await saved(page)).document.series[1].values[2].value).toBe("9");
  await expect(page.getByLabel("Value for Walk, girls")).toHaveValue("9");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByLabel("Value for Walk, girls")).toHaveValue("6");
});

test("hidden values stay saved answers and switching type keeps every data set", async ({ page }) => {
  await boot(page, examples[0].make(false));
  await expect(bars(page)).toHaveCount(9);
  await page.getByLabel("Teacher copy: show answers").check();
  await expect(bars(page)).toHaveCount(10);
  await page.getByLabel("Teacher copy: show answers").uncheck();
  await chartType(page, "Bar chart");
  await expect(page.getByText(/Shows the first data set/)).toBeVisible();
  await chartType(page, "Vertical line chart");
  await expect(page.getByTestId("chart-resource").locator("svg line[stroke-width='0.6']")).toHaveCount(5);
  await expect(page.getByText(/Shows the first data set/)).toBeVisible();
  const doc = (await saved(page)).document;
  expect(doc.series).toHaveLength(2);
  expect(doc.series[1].values[2]).toEqual({ value: "3", show: "hidden" });
});

test("exports a 600 ppi PNG and an SVG at the stated physical size", async ({ page }) => {
  const e = examples[1].make(false);
  await boot(page, e);
  const g = layout(e);
  const pngPromise = page.waitForEvent("download");
  await clickResourceAction(page, "Download PNG (600 ppi)");
  const path = resolve(report, "composite-600ppi.png");
  await (await pngPromise).saveAs(path);
  const size = printRasterSize(g.width / 10, g.height / 10);
  verifyPrintBytes(new Uint8Array(readFileSync(path)), size.width, size.height);
  const svgPromise = page.waitForEvent("download");
  await clickResourceAction(page, "Download SVG");
  const svgPath = resolve(report, "composite.svg");
  await (await svgPromise).saveAs(svgPath);
  const svg = readFileSync(svgPath, "utf8");
  expect(svg).toContain(`width="${g.width}mm"`);
  expect(svg).not.toMatch(/ch-hit|button/);
});

test("adds a category beside the chart and work survives leaving the page", async ({ page }) => {
  await boot(page);
  await page.getByRole("button", { name: "Add a category at the end" }).click();
  await expect(page.getByLabel("Category 5 label")).toBeFocused();
  await page.getByLabel("Category 5 label").fill("Train");
  await page.getByLabel("Category 5 label").press("Enter");
  await switchTool(page, "Venn diagrams");
  await switchTool(page, "Statistical charts");
  await expect(page.getByLabel("Category 5 label")).toHaveValue("Train");
  await page.reload();
  await expect(page.getByLabel("Category 5 label")).toHaveValue("Train");
});

test("bold lines are saved, printed and undoable; the grid keeps its weight (U111)", async ({ page }) => {
  await boot(page);
  const art = page.getByTestId("chart-resource").locator("svg").first();
  const axis = async () => Number((await art.innerHTML()).match(/stroke="black" stroke-width="([\d.]+)" fill="none"/)![1]);
  const grid = async () => (await art.innerHTML()).match(/stroke="#a6a6a6" stroke-width="([\d.]+)"/)?.[1];
  const normal = await axis(),
    gridWeight = await grid();
  await moreOptions(page);
  const lines = page.getByLabel("Lines", { exact: true });
  await lines.selectOption("bold");
  await expect.poll(async () => (await saved(page))?.document.lines).toBe("bold");
  // The preview is the printed SVG: the axes are 1.5 times as heavy, the grid is unchanged.
  await expect.poll(axis).toBeCloseTo(normal * 1.5, 3);
  expect(await grid()).toBe(gridWeight);
  await expect(art.locator("rect[stroke-width='0.45']:not([width='8'])")).toHaveCount(8);
  await lines.selectOption("normal");
  await expect.poll(async () => JSON.stringify(await saved(page))).not.toContain('"lines"');
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => (await saved(page))?.document.lines).toBe("bold");
});

test("downloads pupil and answers copies in one ZIP without changing the view (U28)", async ({ page }) => {
  await boot(page, examples[0].make(false));
  await expect(bars(page)).toHaveCount(9);
  const before = JSON.stringify(await saved(page));
  const pending = page.waitForEvent("download");
  await clickResourceAction(page, "Download pupil and answers (ZIP)");
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/^mathsdock-charts-.*\d{4}-\d{2}-\d{2}\.zip$/);
  const path = resolve(report, "both-copies.zip");
  await download.saveAs(path);
  const files = unzipSync(new Uint8Array(readFileSync(path)));
  const names = Object.keys(files).sort();
  expect(names).toHaveLength(4);
  const pupilSvg = names.find((n) => n.endsWith(".svg") && !n.includes("-answers-"))!,
    answerSvg = names.find((n) => n.endsWith(".svg") && n.includes("-answers-"))!;
  expect(names.filter((n) => n.endsWith(".png"))).toHaveLength(2);
  // The pupil copy keeps the hidden bar out; the answers copy draws it in the answer colour.
  const count = (svg: string) => (svg.match(/<rect [^>]*stroke-width="0.3"/g) ?? []).length;
  expect(count(strFromU8(files[answerSvg]))).toBeGreaterThan(count(strFromU8(files[pupilSvg])));
  for (const name of names.filter((n) => n.endsWith(".png"))) {
    const e = examples[0].make(false), g = layout(e), size = printRasterSize(g.width / 10, g.height / 10);
    verifyPrintBytes(files[name], size.width, size.height);
  }
  // The editor still shows the pupil copy, and the saved chart is unchanged.
  await expect(bars(page)).toHaveCount(9);
  expect(JSON.stringify(await saved(page))).toBe(before);
});

test("pie charts: switching type keeps the data, sectors edit from the chart and hidden sectors stay answers", async ({ page }) => {
  const pieExample = examples.find((x) => x.id === "pie-complete")!.make(false);
  await boot(page, pieExample);
  const art = page.getByTestId("chart-resource").locator("svg").first();
  await expect(art.locator("circle")).toHaveCount(1);
  await expect(page.getByLabel("Angle for football")).toHaveText("144°");
  await expect(art).not.toContainText("rugby");
  await page.getByLabel("Teacher copy: show answers").check();
  await expect(art).toContainText("rugby");
  await page.getByLabel("Teacher copy: show answers").uncheck();
  await page.getByRole("button", { name: "Edit sector: tennis" }).click();
  const field = page.getByRole("dialog", { name: "tennis" }).getByLabel("Value");
  await expect(field).toBeFocused();
  await field.fill("");
  await expect(page.getByRole("alert").filter({ hasText: "tennis: enter a number" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  await field.press("Escape");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await moreOptions(page);
  await page.getByLabel("Sector labels").selectOption("name-angle");
  await expect(art).toContainText("144°");
  await page.getByLabel("Pie chart radius").selectOption("60");
  await expect.poll(async () => (await saved(page)).document.pie).toEqual({ radiusMm: 60, labels: "name-angle" });
  await expect(page.getByRole("heading", { name: "Axes and grid" })).toHaveCount(0);
  await chartType(page, "Bar chart");
  await expect(bars(page)).toHaveCount(2);
  await chartType(page, "Pie chart");
  const doc = (await saved(page)).document;
  expect(doc.series[0].values[2]).toEqual({ value: "12", show: "hidden" });
});

test("pictograms: rows edit from the chart, the key can be hidden and hidden rows stay answers", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "pictogram-cycles")!.make(false));
  const art = page.getByTestId("chart-resource").locator("svg").first();
  await expect(art).toContainText("represents");
  await expect(art.locator("line[stroke-dasharray]")).toHaveCount(1);
  const symbols = () => art.locator("circle[stroke='black'], path[stroke='black'][fill='white']");
  // Tuesday 1, Wednesday 2½ (3 shapes), Thursday 1½ (2 shapes), plus the key's symbol.
  await expect(symbols()).toHaveCount(7);
  await page.getByLabel("Teacher copy: show answers").check();
  await expect(art.locator("line[stroke-dasharray]")).toHaveCount(0);
  await expect(art.locator("[stroke='#cc0000']")).toHaveCount(6);
  await page.getByLabel("Teacher copy: show answers").uncheck();
  await page.getByRole("button", { name: "Edit row: Tuesday" }).click();
  const field = page.getByRole("dialog", { name: "Tuesday" }).getByLabel("Value");
  await expect(field).toBeFocused();
  await field.fill("8");
  await field.press("Enter");
  await expect(symbols()).toHaveCount(8);
  await field.press("Escape");
  await moreOptions(page);
  await page.getByLabel("Symbol", { exact: true }).selectOption("square");
  await expect(art.locator("rect[stroke='black'][fill='white']")).not.toHaveCount(0);
  await page.getByLabel("Hide the key value (pupils complete the key)").uncheck();
  await expect(art.locator("text").filter({ hasText: /^4$/ })).toHaveCount(1);
  await expect.poll(async () => (await saved(page)).document.pictogram).toEqual({ symbol: "square", symbolMm: 10, key: { value: "4", show: "show" }, unit: "cycles" });
  await page.getByLabel("Key value", { exact: true }).fill("0");
  await page.getByLabel("Key value", { exact: true }).press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "The key value must be a positive number." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  await page.getByRole("button", { name: "Undo" }).click();
  await chartType(page, "Bar chart");
  await chartType(page, "Pictogram");
  expect((await saved(page)).document.series[0].values[4]).toEqual({ value: "15", show: "hidden" });
});

test("scatter graphs: points edit from the graph, hidden answers stay saved and the line of best fit is the teacher's", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "scatter-judges")!.make(false));
  const art = page.getByTestId("chart-resource").locator("svg").first();
  const crosses = (ink: string) => art.locator(`path[stroke='${ink}'][stroke-width='0.35'][fill='none']:not([d*='H'])`);
  await expect(crosses("black")).toHaveCount(11);
  await expect(art.locator("line")).toHaveCount(0);
  await page.getByLabel("Teacher copy: show answers").check();
  await expect(crosses("#cc0000")).toHaveCount(1);
  await expect(art.locator("line[stroke='#cc0000']")).toHaveCount(1);
  await page.getByLabel("Teacher copy: show answers").uncheck();
  await page.getByRole("button", { name: "Edit point 1: (2, 1)" }).click();
  const x = page.getByLabel("Point 1 x");
  await expect(x).toBeFocused();
  await x.fill("9");
  await x.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Point 1: (9, 1) is outside the axes." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(x).toHaveValue("2");
  await page.getByRole("button", { name: "Add a point at the end" }).click();
  await expect(page.getByLabel("Point 13 x")).toBeFocused();
  await page.getByLabel("Point 13 x").fill("1");
  await page.getByLabel("Point 13 x").press("Tab");
  await page.getByLabel("Point 13 y").fill("5");
  await page.getByLabel("Point 13 y").press("Enter");
  await page.getByLabel("Ring point 13 (outlier)").check();
  await expect(art.locator("circle")).toHaveCount(1);
  await moreOptions(page);
  await page.getByLabel("Hide the line (pupils draw it)").uncheck();
  await expect(art.locator("line[stroke='black']")).toHaveCount(1);
  await expect.poll(async () => (await saved(page)).document.scatter.points[12]).toEqual({ x: "1", y: "5", show: "show", ring: true });
  await chartType(page, "Bar chart");
  await chartType(page, "Scatter graph");
  expect((await saved(page)).document.scatter.points).toHaveLength(13);
});

test("scatter graphs: a table of values and a broken axis are options that undo", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "scatter-judges")!.make(false));
  const art = page.getByTestId("chart-resource").locator("svg").first();
  await page.getByLabel("Table of values").selectOption("plot");
  // Only the hidden point (4.6, 3.8) is listed, for pupils to plot.
  await expect(art.locator("text", { hasText: /^4\.6$/ })).toHaveCount(1);
  await expect(art.locator("text", { hasText: /^5\.5$/ })).toHaveCount(0);
  await expect.poll(async () => (await saved(page)).document.scatter.table).toBe("plot");
  await moreOptions(page);
  await page.getByLabel("Vertical axis start").fill("1");
  await page.getByLabel("Vertical axis start").press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByLabel("Break the vertical axis").check();
  await expect(art.locator("path[d*='v-1.5l-2,-1l4,-1.5l-2,-1']")).toHaveCount(1);
  await expect.poll(async () => (await saved(page)).document.scatter.yAxis.broken).toBe(true);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(art.locator("path[d*='v-1.5l-2,-1l4,-1.5l-2,-1']")).toHaveCount(0);
});

test("histograms, frequency polygons and cumulative frequency share one class table", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "histogram-complete")!.make(false));
  const art = page.getByTestId("chart-resource").locator("svg").first();
  const outlines = (ink: string) => art.locator(`rect[fill='none'][stroke='${ink}']`);
  await expect(outlines("black")).toHaveCount(4);
  await page.getByLabel("Teacher copy: show answers").check();
  await expect(outlines("#cc0000")).toHaveCount(1);
  await page.getByLabel("Teacher copy: show answers").uncheck();
  // A bar opens its frequency; a density above the axis is a specific error that blocks export.
  await page.getByRole("button", { name: /Edit class 1: 0 to 2.5/ }).click();
  const f = page.getByLabel("Class 1 frequency");
  await expect(f).toBeFocused();
  await f.fill("20");
  await f.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Class 1: the frequency density 8 is above the vertical axis." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(f).toHaveValue("3");
  // The same classes draw a frequency polygon and a cumulative frequency graph, each on its own vertical axis.
  await chartType(page, "Frequency polygon");
  await moreOptions(page);
  await page.getByLabel("Vertical axis end").fill("16");
  await page.getByLabel("Vertical axis end").press("Enter");
  await page.getByLabel("Vertical axis step", { exact: true }).fill("2");
  await page.getByLabel("Vertical axis step", { exact: true }).press("Enter");
  await page.getByLabel("Vertical axis step length").selectOption("10");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(art.locator("path[stroke-width='0.353']")).toHaveCount(2 + 4); // the hidden class hides both lines that reach it: 2 lines and 4 crosses
  await chartType(page, "Cumulative frequency graph");
  await page.getByLabel("Vertical axis end").fill("40");
  await page.getByLabel("Vertical axis end").press("Enter");
  await page.getByLabel("Vertical axis step", { exact: true }).fill("5");
  await page.getByLabel("Vertical axis step", { exact: true }).press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Add a reading" }).click();
  await page.getByLabel("Reading 1 value").fill("20");
  await page.getByLabel("Reading 1 value").press("Enter");
  await expect(art.locator("path[stroke-dasharray]")).toHaveCount(1);
  const doc = (await saved(page)).document;
  expect(doc.grouped.classes).toHaveLength(5);
  expect(doc.grouped.classes[3]).toMatchObject({ frequency: "8", graph: "hidden" });
  expect(doc.grouped.polygon.yAxis).toMatchObject({ max: "16", step: "2", stepMm: 10 });
  expect(doc.grouped.histogram.yAxis.max).toBe("4");
});

test("box plots: values edit from the plot, hidden values stay answers and an empty band is left for pupils", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "boxplot-heights")!.make(false));
  const art = page.getByTestId("chart-resource").locator("svg").first();
  const ends = (ink: string) => art.locator(`path[stroke='${ink}'][d$='v10']`);
  // Year 11 is hidden for pupils; Year 7 prints its five 1 cm lines.
  await expect(ends("black")).toHaveCount(5);
  await page.getByLabel("Teacher copy: show answers").check();
  await expect(ends("#cc0000")).toHaveCount(5);
  await page.getByLabel("Teacher copy: show answers").uncheck();
  // A plot opens its median; a value out of order is a specific error that blocks export.
  await page.getByRole("button", { name: /Edit box plot 2/ }).click();
  const median = page.getByLabel("Box plot 2 median");
  await expect(median).toBeFocused();
  await median.fill("150");
  await median.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Box plot 2: the median is less than the lower quartile." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(median).toHaveValue("158");
  await expect(page.getByRole("alert")).toHaveCount(0);
  // + adds an empty band where pupils draw a plot; it prints nothing and blocks nothing.
  await page.getByRole("button", { name: "Add a box plot at the end" }).click();
  await expect(page.getByLabel("Box plot 3 smallest value")).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(ends("black")).toHaveCount(5);
  await moreOptions(page);
  await page.getByLabel("Axis line").selectOption("line");
  const doc = (await saved(page)).document;
  expect(doc.boxplot.rows).toHaveLength(3);
  expect(doc.boxplot.rows[0].median).toEqual({ value: "165", show: "hidden" });
  expect(doc.boxplot.rows[2].min).toEqual({ value: "", show: "show" });
  expect(doc.boxplot.line).toBe("line");
});

test("stem-and-leaf diagrams: rows edit from the diagram, hidden leaves and an empty key box stay answers", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "stemleaf-heights")!.make(false));
  const art = page.getByTestId("chart-resource").locator("svg").first();
  const ink = (colour: string) => art.locator(`text[fill='${colour}']`);
  // Pupils see three empty ruled rows and an empty key box.
  await expect(ink("black")).toHaveText(["Key:"]);
  await page.getByLabel("Teacher copy: show answers").check();
  await expect(ink("#cc0000")).toHaveCount(3 + 12 + 2);
  await page.getByLabel("Teacher copy: show answers").uncheck();
  // A row opens its leaves; a two-digit leaf is a specific error that blocks export.
  await page.getByRole("button", { name: "Edit row 2: stem 14" }).click();
  const leaves = page.getByLabel("Row 2 leaves");
  await expect(leaves).toBeFocused();
  await leaves.fill("2 4 66 7 9");
  await leaves.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Row 2: each leaf is one digit, 0 to 9." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(leaves).toHaveValue("2 4 6 6 7 9");
  // Show all prints the diagram and the key.
  await page.getByRole("button", { name: "Show all" }).click();
  await expect(ink("black")).toHaveCount(3 + 12 + 3);
  await page.getByRole("button", { name: "Add a row at the end" }).click();
  await expect(page.getByLabel("Row 4 stem")).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(0);
  const doc = (await saved(page)).document;
  expect(doc.stemleaf.rows).toHaveLength(4);
  expect(doc.stemleaf.rows[1]).toEqual({ stem: "14", leaves: "2 4 6 6 7 9", stemShow: "show", leavesShow: "show" });
  expect(doc.stemleaf.key.show).toBe("show");
});

test("time series graphs: values edit from the graph, hidden values stay answers and labels change without the values", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "timeseries-quarters")!.make(false));
  const art = page.getByTestId("chart-resource").locator("svg").first();
  // Crosses and the lines joining them are the 1 pt paths.
  const ink = (colour: string) => art.locator(`path[stroke='${colour}'][stroke-width='0.353']`);
  // Pupils see a labelled blank grid: twelve hidden values, so twelve crosses and eleven lines are answers.
  await expect(ink("black")).toHaveCount(0);
  await page.getByLabel("Teacher copy: show answers").check();
  await expect(ink("#cc0000")).toHaveCount(12 + 11);
  await page.getByLabel("Teacher copy: show answers").uncheck();
  // A time opens its value; a word is a specific error that blocks export.
  await page.getByRole("button", { name: "Edit time 1: 1 2023" }).click();
  const value = page.getByLabel("Time 1 value");
  await expect(value).toBeFocused();
  await value.fill("lots");
  await value.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Time 1 (1): enter a number for the value, or leave it blank." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(value).toHaveValue("34");
  // Show all prints the graph; relabelling keeps the values and groups.
  await page.getByRole("button", { name: "Show all" }).click();
  await expect(ink("black")).toHaveCount(12 + 11);
  await page.getByRole("button", { name: "Label as months" }).click();
  await expect(page.getByLabel("Time 2 label")).toHaveValue("Feb");
  await page.getByRole("button", { name: "Add a time at the end" }).click();
  await expect(page.getByLabel("Time 13 value")).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(0);
  const doc = (await saved(page)).document;
  expect(doc.timeseries.points).toHaveLength(13);
  expect(doc.timeseries.points[1]).toEqual({ label: "Feb", labelShow: "show", group: "2023", value: "41", show: "show", value2: "", show2: "show" });
  expect(doc.timeseries.points[12]).toEqual({ label: "", labelShow: "show", group: "", value: "", show: "show", value2: "", show2: "show" });
});

test("frequency polygon mistakes and a second polygon, and misleading time series options, undo", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "polygon-mistakes")!.make(false));
  const art = page.getByTestId("chart-resource").locator("svg").first();
  await moreOptions(page);
  await page.getByLabel("Plot points at").selectOption("lower");
  await page.getByText("Join the last point to the first (mistake)").click();
  await page.getByLabel("Table with the graph").selectOption("none");
  await page.getByText("Two frequency polygons, with a key").click();
  await page.getByLabel("First polygon name").fill("Boys");
  await page.getByLabel("First polygon name").press("Enter");
  await page.getByLabel("Second polygon name").fill("Girls");
  await page.getByLabel("Second polygon name").press("Enter");
  await page.getByLabel("Class 1 second frequency").fill("5");
  await page.getByLabel("Class 1 second frequency").press("Enter");
  await page.getByLabel("Class 2 second frequency").fill("9");
  await page.getByLabel("Class 2 second frequency").press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(art.locator("path[stroke-dasharray]")).toHaveCount(2);
  await expect(art.locator("text", { hasText: "Girls" })).toHaveCount(1);
  let doc = (await saved(page)).document;
  expect(doc.grouped.polygon).toMatchObject({ plotAt: "lower", close: false, second: true, names: ["Boys", "Girls"] });
  await page.getByRole("button", { name: "Undo" }).click();
  doc = (await saved(page)).document;
  expect(doc.grouped.classes[1].frequency2).toBe("");

  await boot(page, examples.find((x) => x.id === "timeseries-gas")!.make(false));
  await moreOptions(page);
  await page.getByLabel("Join the points with").selectOption("curve");
  await page.getByLabel("Hide the label for time 3 for pupils").check();
  await expect(art.locator("text", { hasText: /^Mar$/ })).toHaveCount(0);
  doc = (await saved(page)).document;
  expect(doc.timeseries.join).toBe("curve");
  expect(doc.timeseries.points[2].labelShow).toBe("hidden");
});

test("a deliberately wrong scale prints as typed, keeps an invalid draft visible and undoes", async ({ page }) => {
  await boot(page);
  await moreOptions(page);
  const box = page.getByLabel("This chart has a deliberately wrong scale");
  await box.check();
  const field = page.getByLabel("Deliberately wrong scale numbers");
  const truth = (await saved(page)).document.wrongScale as string[];
  expect(truth.length).toBeGreaterThan(3);
  const wrong = [...truth];
  wrong[3] = "99";
  await field.fill("0, 1, 2, abcdefghijklmnop");
  await field.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "at most 12 characters" })).toBeVisible();
  await expect(field).toHaveValue("0, 1, 2, abcdefghijklmnop");
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  await field.fill(wrong.join(", "));
  await field.press("Enter");
  expect((await saved(page)).document.wrongScale).toEqual(wrong);
  await expect(page.getByTestId("chart-resource").locator("svg text", { hasText: /^99$/ })).toHaveCount(1);
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.wrongScale).toEqual(truth);
  await box.uncheck();
  expect((await saved(page)).document.wrongScale).toBeUndefined();
});

test("double-clicking a histogram bar leaves that class for pupils, and What pupils see counts it (STA-10)", async ({ page }) => {
  await boot(page, examples.find((x) => x.id === "histogram-complete")!.make(false));
  // The example already leaves one class for pupils to draw.
  await expect(page.getByText("Pupils draw some values")).toBeVisible();
  await expect(page.getByText("Every value is drawn")).toHaveCount(0);
  await page.getByRole("button", { name: /Edit class 1: 0 to 2.5/ }).dblclick();
  expect((await saved(page)).document.grouped.classes[0].graph).toBe("hidden");
  await page.getByRole("button", { name: /Edit class 1: 0 to 2.5/ }).dblclick();
  expect((await saved(page)).document.grouped.classes[0].graph).toBe("show");
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.grouped.classes[0].graph).toBe("hidden");
});

test("type the data in one line: a bar chart on a fitted axis; double-click leaves bars for pupils (campaign T1)", async ({ page }) => {
  await boot(page);
  const box = page.getByRole("textbox", { name: "Type or paste your data" });
  await box.fill("Apple 12, Banana 7, Orange 9, Grape 4, Pear 6");
  await expect(page.getByRole("list", { name: "How MathsDock read it" })).toContainText("5 categories");
  let doc = (await saved(page)).document;
  expect(doc.kind).toBe("bar");
  expect(doc.categories).toEqual(["Apple", "Banana", "Orange", "Grape", "Pear"]);
  expect(doc.axis).toMatchObject({ min: "0", max: "12", step: "2" });
  expect(doc.series[0].name).toBe("Frequency");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: /^Edit bar: Orange/ }).dblclick();
  await page.getByRole("button", { name: /^Edit bar: Pear/ }).dblclick();
  doc = (await saved(page)).document;
  expect(doc.series[0].values.map((c: { show: string }) => c.show)).toEqual(["show", "show", "hidden", "show", "hidden"]);
  // The pupil spaces show as the shared pink ghosts in the editor, never in the drawing.
  await expect(page.locator(".ch-target.pt-hidden-answer")).toHaveCount(2);
  await expect(page.getByTestId("chart-resource").locator("svg .pt-hidden-answer")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  expect((await saved(page)).document.categories).toEqual(["Car", "Bus", "Walk", "Cycle"]);
});

test("a spreadsheet table pasted into the data grid spreads over the cells as one undo step (STA-06)", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await boot(page);
  await page.evaluate(() => navigator.clipboard.writeText("Sport\tFrequency\nFootball\t11\nTennis\t6\nSwimming\t8\nRugby\t4\nNetball\t7\n"));
  await page.getByLabel("Category 1 label").click();
  await page.keyboard.press("Control+V");
  // The step note is the toolbar's notice, with Undo (EditorToolbar stepNote).
  await expect(page.locator(".editor-step-notice").filter({ hasText: "Pasted 5 rows" })).toBeVisible();
  const doc = (await saved(page)).document;
  expect(doc.categories).toEqual(["Football", "Tennis", "Swimming", "Rugby", "Netball"]);
  expect(doc.xTitle).toBe("Sport");
  expect(doc.axis).toMatchObject({ max: "12", step: "2" });
  // Enter moves down a column.
  await page.getByLabel("Value for Football").click();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Value for Tennis")).toBeFocused();
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  expect((await saved(page)).document.categories).toEqual(["Car", "Bus", "Walk", "Cycle"]);
});

test("a value above a fixed axis offers Extend, and exports stay on (STA-07)", async ({ page }) => {
  await boot(page);
  await moreOptions(page);
  // Typing an axis end fixes the axis.
  await page.getByLabel("Axis end").fill("12");
  await page.getByLabel("Axis end").press("Enter");
  await page.getByLabel("Value for Walk, boys").fill("14");
  await page.getByLabel("Value for Walk, boys").press("Enter");
  await expect(page.getByRole("button", { name: "Extend to 14" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  await page.getByRole("button", { name: "Extend to 14" }).click();
  expect((await saved(page)).document.axis).toMatchObject({ max: "14", step: "2" });
  await expect(page.getByRole("alert")).toHaveCount(0);
  // While the axis fits the data, it grows by itself.
  await page.getByLabel("Value for Car, girls").fill("19");
  await page.getByLabel("Value for Car, girls").press("Enter");
  expect((await saved(page)).document.axis).toMatchObject({ max: "20", step: "2" });
});

test("every chart type opens on its plain example, never empty or in an error (STA-09)", async ({ page }) => {
  await boot(page);
  for (const name of ["Scatter graph", "Histogram", "Box plot", "Stem-and-leaf diagram", "Time series graph", "Pie chart", "Pictogram", "Composite bar chart"]) {
    await chartType(page, name);
    await expect(page.getByRole("alert"), name).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  }
});

test("a histogram's classes typed as in the question, the axes growing to fit, and a double-clicked bar for pupils (T2, STA-10)", async ({ page }) => {
  await boot(page);
  await chartType(page, "Histogram");
  const box = page.getByLabel("Type or paste the classes", { exact: true });
  await box.fill("0 < t ≤ 10: 8, 10 < t ≤ 15: 12, 15 < t ≤ 30: 9, 30 < t ≤ 40: 4");
  await box.press("Enter");
  const g = (await saved(page)).document.grouped;
  expect(g.classes.map((c: { lower: string; upper: string; frequency: string }) => [c.lower, c.upper, c.frequency])).toEqual([
    ["0", "10", "8"],
    ["10", "15", "12"],
    ["15", "30", "9"],
    ["30", "40", "4"],
  ]);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy image" })).toBeEnabled();
  // The whole typing is one undo step.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect((await saved(page)).document.grouped.classes).toHaveLength(5);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  // Double-click the last two bars for pupils to draw; What pupils see says so.
  const hits = page.locator(".ch-hit, [data-chart-target]").or(page.getByRole("button", { name: /^Edit bar/ }));
  await expect(hits).toHaveCount(4);
  await hits.nth(2).dblclick();
  await hits.nth(3).dblclick();
  expect((await saved(page)).document.grouped.classes.map((c: { graph: string }) => c.graph)).toEqual(["show", "show", "hidden", "hidden"]);
  await expect(page.getByText("Pupils draw some values")).toBeVisible();
});
