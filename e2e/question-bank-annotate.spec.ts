import { test, expect, type Page } from "./release-fixtures";
import { pane, paneSwitch, showOnly } from "./question-bank-panes";
import { readFile } from "node:fs/promises";

const address = "/question-bank?code=U151&question=1MA1_JUN_2018_1H_Q4";
const ink = (page: Page) => page.locator(".qb-stage .qb-annotations path:not([d=''])");
const strokes = async (page: Page) => Number(await page.locator(".qb-stage .qb-annotations").first().getAttribute("data-strokes") ?? 0);

async function open(page: Page) {
  await page.goto(address);
  await expect.poll(() => page.locator(".qb-stage canvas").evaluateAll(nodes => nodes.length > 0 && nodes.every(n => (n as HTMLCanvasElement).width > 0))).toBe(true);
}
async function draw(page: Page, from: [number, number], to: [number, number]) {
  const box = (await page.locator(".qb-stage canvas").first().boundingBox())!;
  await page.mouse.move(box.x + from[0], box.y + from[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + to[0], box.y + to[1], { steps: 8 });
  await page.mouse.up();
}

test.describe("question viewer annotations", () => {
  test("pen, highlighter, eraser, undo, redo and clear", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Annotate" }).click();
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await expect(bar).toBeVisible();
    await draw(page, [100, 100], [300, 140]);
    await draw(page, [100, 200], [300, 240]);
    expect(await strokes(page)).toBe(2);
    await bar.getByRole("button", { name: /^Yellow highlighter/ }).click();
    await draw(page, [120, 300], [380, 300]);
    expect(await strokes(page)).toBe(3);
    await expect(page.locator(".qb-ink-highlighter path")).toHaveCount(1);
    await page.keyboard.press("Control+z");
    await expect.poll(() => strokes(page)).toBe(2);
    await page.keyboard.press("Control+Shift+z");
    await expect.poll(() => strokes(page)).toBe(3);
    await page.keyboard.press("e");
    await draw(page, [200, 80], [200, 160]);
    await expect.poll(() => strokes(page)).toBe(2);
    await bar.getByRole("button", { name: "Clear this view" }).click();
    await expect.poll(() => strokes(page)).toBe(0);
    await bar.getByRole("button", { name: "Undo annotation" }).click();
    await expect.poll(() => strokes(page)).toBe(2);
    await expect(ink(page)).toHaveCount(2);
  });

  test("the white space around the page is drawable, and the pointer shows the tool", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page);
    await page.getByRole("button", { name: "Annotate" }).click();
    const stage = (await page.locator(".qb-stage").boundingBox())!;
    const pageBox = (await page.locator(".qb-stage canvas").first().boundingBox())!;
    expect(pageBox.x - stage.x).toBeGreaterThan(80);
    // Wholly in the margin, then from the margin onto the page.
    const y = pageBox.y + 60;
    await page.mouse.move(stage.x + 30, y); await page.mouse.down(); await page.mouse.move(stage.x + 70, y + 30, { steps: 6 }); await page.mouse.up();
    await page.mouse.move(stage.x + 30, y + 120); await page.mouse.down(); await page.mouse.move(pageBox.x + 120, y + 130, { steps: 10 }); await page.mouse.up();
    await expect.poll(() => strokes(page)).toBe(2);
    const cursor = () => page.locator(".qb-stage").evaluate(el => getComputedStyle(el).cursor);
    expect(await cursor()).toContain("data:image/svg+xml");
    expect(decodeURIComponent(await cursor())).toContain("#1b1b1b");
    await page.keyboard.press("h");
    expect(decodeURIComponent(await cursor())).toContain("#fffc00");
    await page.keyboard.press("v");
    expect(await cursor()).not.toContain("data:image");
  });

  test("a shape drops once, on one pane, even with the mark scheme beside the question, and stays on a short view", async ({ page }) => {
    await open(page);
    await paneSwitch(page, "Mark scheme").click();
    await expect(pane(page, "Mark scheme").locator("canvas").first()).toBeVisible();
    await page.keyboard.press("p");
    const rail = page.getByRole("toolbar", { name: "Annotation tools (screen only)" });
    await rail.getByRole("button", { name: "Maths", exact: true }).click();
    await page.getByRole("dialog", { name: "Maths" }).getByRole("button", { name: /^Coordinate grid(?! options)/ }).click();
    await expect(page.locator(".qb-stage .qb-ink-objects image")).toHaveCount(1);
    const counts = await page.locator(".qb-stage .qb-annotations").evaluateAll(els => els.map(e => Number(e.getAttribute("data-strokes"))));
    expect(counts.filter(n => n > 0)).toEqual([1]);
    // The whole grid is on the view it landed on (centred when the view is shorter than the grid).
    const layer = page.locator(".qb-stage .qb-annotations[data-strokes='1']");
    const view = (await layer.boundingBox())!, grid = (await layer.locator(".qb-ink-objects image").boundingBox())!;
    expect(grid.x).toBeGreaterThanOrEqual(view.x - 2);
    expect(grid.x + grid.width).toBeLessThanOrEqual(view.x + view.width + 2);
    if (grid.height <= view.height) { expect(grid.y).toBeGreaterThanOrEqual(view.y - 2); expect(grid.y + grid.height).toBeLessThanOrEqual(view.y + view.height + 2); }
    else expect(Math.abs((grid.y + grid.height / 2) - (view.y + view.height / 2))).toBeLessThan(3);
    await page.keyboard.press("Control+z");
    await expect(page.locator(".qb-stage .qb-annotations[data-strokes='1']")).toHaveCount(0);
  });

  test("the overlay is colour squares shared with Present, and the chosen one can be altered", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await open(page);
    const squares = page.locator(".qb-footer .qb-view-tools").getByRole("radiogroup", { name: "Coloured overlay" });
    await expect(squares.getByRole("radio")).toHaveCount(5);
    await squares.getByRole("radio", { name: "Lilac overlay" }).click();
    await expect(page.locator(".qb-stage .qb-coloured-overlay").first()).toHaveCSS("background-color", "rgb(244, 239, 251)");
    await squares.getByRole("radio", { name: /^Lilac overlay/ }).click();
    await page.getByRole("dialog", { name: "Lilac overlay settings" }).getByRole("button", { name: "Mint" }).click();
    await expect(page.locator(".qb-stage .qb-coloured-overlay").first()).toHaveCSS("background-color", "rgb(231, 243, 216)");
    await page.keyboard.press("Escape");
    await page.locator(".qb-footer").screenshot({ path: test.info().outputPath("qb-overlay-squares.png") });
    expect(await page.evaluate(() => [localStorage.getItem("qb-overlay"), localStorage.getItem("qb-overlays")])).toEqual(["#E7F3D8", JSON.stringify(["#FFF8CF", "#EDF7FB", "#EEF8ED", "#E7F3D8"])]);
  });

  test("ink stays with its view: on the question and not the mark scheme, kept after Next and Previous", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    await draw(page, [100, 100], [300, 140]);
    expect(await strokes(page)).toBe(1);
    // Beside the mark scheme the question keeps its ink, and the mark scheme has none.
    await paneSwitch(page, "Mark scheme").click();
    await expect(pane(page, "Mark scheme").locator("canvas").first()).toBeVisible();
    await expect(pane(page, "Question").locator(".qb-annotations[data-strokes='1']")).toHaveCount(1);
    await expect(pane(page, "Mark scheme").locator(".qb-annotations[data-strokes='1']")).toHaveCount(0);
    // Each pane takes its own ink, and Undo follows the order across the panes on screen.
    const scheme = (await pane(page, "Mark scheme").locator("canvas").first().boundingBox())!;
    await page.mouse.move(scheme.x + 20, scheme.y + 10); await page.mouse.down(); await page.mouse.move(scheme.x + 120, scheme.y + 30, { steps: 5 }); await page.mouse.up();
    await expect(pane(page, "Mark scheme").locator(".qb-annotations[data-strokes='1']")).toHaveCount(1);
    await page.keyboard.press("Control+z");
    await expect(pane(page, "Mark scheme").locator(".qb-annotations[data-strokes='1']")).toHaveCount(0);
    await expect(pane(page, "Question").locator(".qb-annotations[data-strokes='1']")).toHaveCount(1);
    await showOnly(page, "Mark scheme");
    await expect(page.locator(".qb-stage .qb-annotations[data-strokes='1']")).toHaveCount(0);
    await showOnly(page, "Question");
    await expect.poll(() => strokes(page)).toBe(1);
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.locator(".qb-stage .qb-annotations[data-strokes='1']")).toHaveCount(0);
    await page.getByRole("button", { name: "Previous" }).click();
    await expect.poll(() => strokes(page)).toBe(1);
    // The ink follows the page when zooming.
    const before = (await ink(page).first().boundingBox())!;
    await page.keyboard.press("Escape");
    for (let i = 0; i < 3; i++) await page.keyboard.press("=");
    await expect(page.locator(".qb-footer .qb-zoom output")).toHaveText("200%");
    await expect.poll(async () => (await ink(page).first().boundingBox())!.width).toBeGreaterThan(before.width * 1.8);
  });

  test("the pen writes on the worked solution too, its ink kept apart from the question's and through Step by step", async ({ page }) => {
    await open(page);
    await showOnly(page, "Worked solution");
    // The surface that carries working (a stem cut may have none).
    const surface = page.locator(".qb-worked-surface:has(.qb-worked-ink svg)").first();
    await expect(surface).toBeVisible();
    await page.keyboard.press("p");
    const box = (await surface.boundingBox())!;
    await page.mouse.move(box.x + 60, box.y + 60); await page.mouse.down(); await page.mouse.move(box.x + 260, box.y + 100, { steps: 8 }); await page.mouse.up();
    await expect(surface.locator(".qb-annotations[data-strokes='1']")).toHaveCount(1);
    await page.getByRole("button", { name: "Step by step" }).click();
    await expect(surface.locator(".qb-annotations[data-strokes='1']")).toHaveCount(1);
    await showOnly(page, "Question");
    await expect(page.locator(".qb-stage .qb-annotations[data-strokes='1']")).toHaveCount(0);
    await showOnly(page, "Worked solution");
    await expect(page.locator(".qb-worked-surface .qb-annotations[data-strokes='1']")).toHaveCount(1);
  });

  test("Escape puts the pen down before leaving Display", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Present" }).click();
    await page.locator(".qb-display-dock").getByRole("button", { name: "Annotate" }).click();
    await expect(page.locator(".qb-annotate-bar")).toBeVisible();
    // The rail runs down the right of the board, and Annotate and zoom sit just left of it.
    const [dock, rail] = [(await page.locator(".qb-display-dock").boundingBox())!, (await page.locator(".qb-annotate-bar").boundingBox())!];
    expect(dock.x + dock.width).toBeLessThanOrEqual(rail.x);
    expect(rail.x - (dock.x + dock.width)).toBeLessThan(40);
    await draw(page, [100, 100], [300, 140]);
    await page.keyboard.press("Escape");
    await expect(page.locator(".qb-annotate-bar")).toHaveCount(0);
    await expect(page.locator(".qb-display")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.locator(".qb-display")).toHaveCount(0);
  });

  test("exports never include annotations", async ({ page }) => {
    await open(page);
    const png = async () => {
      const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "PNG" }).click()]);
      return readFile((await download.path())!);
    };
    const clean = await png();
    await page.keyboard.press("p");
    await draw(page, [100, 100], [300, 140]);
    await page.keyboard.press("h");
    await draw(page, [100, 200], [300, 200]);
    expect(await strokes(page)).toBe(2);
    expect((await png()).equals(clean)).toBe(true);
  });

  test("draw and hold snaps a rough shape or line, and leaves other strokes as drawn", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const box = (await page.locator(".qb-stage canvas").first().boundingBox())!;
    const trace = async (points: [number, number][], holdMs: number) => {
      await page.mouse.move(box.x + points[0][0], box.y + points[0][1]);
      await page.mouse.down();
      for (const [x, y] of points.slice(1)) await page.mouse.move(box.x + x, box.y + y);
      await page.waitForTimeout(holdMs);
      await page.mouse.up();
    };
    const last = () => page.locator(".qb-stage .qb-annotations .qb-ink-pen path").last();
    const wobble = (i: number) => (i % 3) - 1;
    // A rough rectangle, nearly closed, held at the end: four straight sides, exactly level.
    const rect: [number, number][] = [];
    for (let x = 100; x <= 300; x += 10) rect.push([x, 150 + wobble(x)]);
    for (let y = 150; y <= 250; y += 10) rect.push([300 + wobble(y), y]);
    for (let x = 300; x >= 100; x -= 10) rect.push([x, 252 + wobble(x)]);
    for (let y = 250; y >= 160; y -= 10) rect.push([100 + wobble(y), y]);
    await trace(rect, 700);
    await expect.poll(() => strokes(page)).toBe(1);
    const d = await last().getAttribute("d") ?? "";
    expect(d).toMatch(/^M[^QA]*$/);
    expect(d.match(/L/g)).toHaveLength(4);
    expect(await last().getAttribute("fill")).toBe("none");
    const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number), corner = (i: number) => [n[2 * i], n[2 * i + 1]];
    const [a, b, c] = [corner(0), corner(1), corner(2)];
    // Level and upright sides meeting at right angles.
    expect([a[0] === b[0] || a[1] === b[1], b[0] === c[0] || b[1] === c[1]]).toEqual([true, true]);
    // A rough circle snaps to a circle.
    const circle: [number, number][] = [];
    for (let t = 0; t < 2 * Math.PI * 0.95; t += 0.15) circle.push([500 + 60 * Math.cos(t) + wobble(Math.round(t * 10)), 200 + 60 * Math.sin(t)]);
    await trace(circle, 700);
    await expect.poll(() => strokes(page)).toBe(2);
    expect((await last().getAttribute("d") ?? "").match(/L/g)!.length).toBeGreaterThan(60);
    // A nearly level line held still becomes exactly level.
    await trace([[100, 350], [160, 352], [220, 351], [300, 356]], 700);
    await expect.poll(() => strokes(page)).toBe(3);
    const line = (await last().getAttribute("d") ?? "").match(/-?\d+(\.\d+)?/g)!.map(Number);
    expect(line).toHaveLength(4);
    expect(line[1]).toBe(line[3]);
    // A held scribble isn't a shape or a line, so it stays freehand ink.
    const scribble: [number, number][] = [];
    for (let i = 0; i < 40; i++) scribble.push([400 + i * 6, 380 + (i % 4 < 2 ? 0 : 30)]);
    await trace(scribble, 700);
    await expect.poll(() => strokes(page)).toBe(4);
    expect(await last().getAttribute("fill")).not.toBe("none");
    // The same rough rectangle lifted straight away stays freehand ink.
    await trace(rect.map(([x, y]) => [x + 400, y + 200]), 0);
    await expect.poll(() => strokes(page)).toBe(5);
    expect(await last().getAttribute("fill")).not.toBe("none");
  });

  test("each pen and highlighter keeps its own colour and size, the chosen one opens its pop-up, and changing tool turns straight lines off", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const bar = page.locator(".qb-annotate-bar");
    const pens = bar.getByRole("group", { name: "Pens" }), highlighters = bar.getByRole("group", { name: "Highlighters" });
    await expect(pens.getByRole("button", { name: / pen, / })).toHaveCount(10);
    await expect(highlighters.getByRole("button", { name: / highlighter, / })).toHaveCount(4);
    // The two sparkle pens close the pens group, drawn through one shared glitter picture.
    await expect(pens.getByRole("button", { name: /^Rainbow sparkle pen/ })).toHaveCount(1);
    await expect(pens.getByRole("button", { name: /^Galaxy sparkle pen/ })).toHaveCount(1);
    await page.keyboard.press("7");
    const purple = pens.getByRole("button", { name: /^Purple pen/ });
    await expect(purple).toHaveAttribute("aria-pressed", "true");
    // Tapping the chosen pen again opens its pop-up; thickness is the pen's own.
    await purple.click();
    const menu = page.getByRole("dialog", { name: /Purple pen, thick settings/ });
    await menu.getByRole("button", { name: "Thin", exact: true }).click();
    await expect(pens.getByRole("button", { name: "Purple pen, thin" })).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(bar).toBeVisible();
    await page.keyboard.press("h");
    await highlighters.getByRole("button", { name: /^Yellow highlighter/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Biggest" }).click();
    await page.keyboard.press("p");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(pens.getByRole("button", { name: "Purple pen, thin" })).toHaveAttribute("aria-pressed", "true");
    await expect(highlighters.getByRole("button", { name: "Yellow highlighter, biggest" })).toHaveCount(1);
    // Straight lines stay on while changing pen, and turn off when the tool changes.
    await bar.getByRole("button", { name: "Straight lines" }).click();
    await pens.getByRole("button", { name: /^Blue pen/ }).click();
    await expect(bar.getByRole("button", { name: "Straight lines" })).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("h");
    await expect(bar.getByRole("button", { name: "Straight lines" })).toHaveAttribute("aria-pressed", "false");
  });

  test("pens drag to a new place in the rail (and Alt + arrows move one), the chosen pen stays chosen, and the order is remembered", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const bar = page.locator(".qb-annotate-bar"), pens = bar.getByRole("group", { name: "Pens" });
    const order = () => pens.locator(".qb-annotate-pen").evaluateAll(b => b.map(x => x.getAttribute("aria-label")!.split(" pen")[0]));
    const before = await order();
    expect(before.slice(0, 3)).toEqual(["Black", "Grey", "Red"]);
    await pens.getByRole("button", { name: /^Grey pen/ }).click();
    // Drag Black onto Red's place: it moves there, nothing is picked up and no pop-up opens.
    const [black, red] = [(await pens.locator(".qb-annotate-pen").nth(0).boundingBox())!, (await pens.locator(".qb-annotate-pen").nth(2).boundingBox())!];
    await page.mouse.move(black.x + black.width / 2, black.y + black.height / 2);
    await page.mouse.down();
    await page.mouse.move(red.x + red.width / 2, red.y + red.height / 2, { steps: 10 });
    await page.mouse.up();
    expect((await order()).slice(0, 3)).toEqual(["Grey", "Red", "Black"]);
    await expect(pens.getByRole("button", { name: /^Grey pen/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("dialog", { name: /settings$/ })).toHaveCount(0);
    // A drag that comes back to its own place moves nothing and still never picks the pen up.
    const redNow = (await pens.getByRole("button", { name: /^Red pen/ }).boundingBox())!;
    await page.mouse.move(redNow.x + redNow.width / 2, redNow.y + redNow.height / 2);
    await page.mouse.down();
    await page.mouse.move(redNow.x + redNow.width / 2 + 14, redNow.y + redNow.height / 2, { steps: 4 });
    await page.mouse.move(redNow.x + redNow.width / 2, redNow.y + redNow.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect(pens.getByRole("button", { name: /^Grey pen/ })).toHaveAttribute("aria-pressed", "true");
    // The next tap picks a pen as usual.
    await pens.getByRole("button", { name: /^Red pen/ }).click();
    await expect(pens.getByRole("button", { name: /^Red pen/ })).toHaveAttribute("aria-pressed", "true");
    await pens.getByRole("button", { name: /^Grey pen/ }).click();
    // Alt + Down moves the focused pen one place later.
    await pens.getByRole("button", { name: /^Grey pen/ }).focus();
    await page.keyboard.press("Alt+ArrowDown");
    expect((await order()).slice(0, 3)).toEqual(["Red", "Grey", "Black"]);
    await expect(pens.getByRole("button", { name: /^Grey pen/ })).toBeFocused();
    // Remembered with the pens.
    await open(page);
    await page.keyboard.press("p");
    expect((await order()).slice(0, 3)).toEqual(["Red", "Grey", "Black"]);
  });

  test("+ adds a copy of the chosen pen with its pop-up open; colours, recent colours and delete; the pens are remembered", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const bar = page.locator(".qb-annotate-bar"), pens = bar.getByRole("group", { name: "Pens" });
    await pens.getByRole("button", { name: /^Red pen/ }).click();
    await pens.getByRole("button", { name: "Add a pen" }).click();
    await expect(pens.getByRole("button", { name: /^Red pen/ })).toHaveCount(2);
    const menu = page.getByRole("dialog", { name: /settings$/ });
    await menu.getByRole("group", { name: "Colours" }).getByRole("button", { name: "Gold" }).click();
    await expect(pens.getByRole("button", { name: "Gold pen, thick" })).toHaveAttribute("aria-pressed", "true");
    await expect(menu.getByRole("group", { name: "Recent colours" }).getByRole("button", { name: "Gold" })).toHaveCount(1);
    await open(page);
    await page.keyboard.press("p");
    await expect(pens.getByRole("button", { name: /^Gold pen/ })).toHaveCount(1);
    // The chosen pen is remembered too, so one tap opens its pop-up.
    await expect(pens.getByRole("button", { name: /^Gold pen/ })).toHaveAttribute("aria-pressed", "true");
    await pens.getByRole("button", { name: /^Gold pen/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete pen" }).click();
    await expect(pens.getByRole("button", { name: /^Gold pen/ })).toHaveCount(0);
    await expect(pens.getByRole("button", { name: / pen, / })).toHaveCount(10);
  });

  test("sparkle pens draw through one glitter picture per pen, and going over the same place adds no second layer", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const pens = page.locator(".qb-annotate-bar").getByRole("group", { name: "Pens" });
    await pens.getByRole("button", { name: /^Rainbow sparkle pen/ }).click();
    await draw(page, [100, 300], [400, 320]);
    await draw(page, [100, 320], [400, 300]);
    await pens.getByRole("button", { name: /^Galaxy sparkle pen/ }).click();
    await draw(page, [100, 400], [400, 420]);
    expect(await strokes(page)).toBe(3);
    const layer = page.locator(".qb-stage .qb-annotations").first();
    await expect(layer.locator("[data-sparkle=rainbow] mask path")).toHaveCount(2);
    await expect(layer.locator("[data-sparkle=rainbow] > g[mask]")).toHaveCount(1);
    await expect(layer.locator("[data-sparkle=galaxy] mask path")).toHaveCount(1);
    await expect(layer.locator(".qb-ink-pen path")).toHaveCount(0);
  });

  test("sparkle glitter keeps moving with reduced motion on, and paints only the tiles under the ink", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await page.keyboard.press("p");
    await page.locator(".qb-annotate-bar").getByRole("group", { name: "Pens" }).getByRole("button", { name: /^Rainbow sparkle pen/ }).click();
    await draw(page, [100, 300], [400, 320]);
    const layer = page.locator(".qb-stage .qb-annotations").first();
    const gradient = layer.locator("linearGradient[id$=-rainbow]");
    const first = await gradient.getAttribute("gradientTransform");
    await expect.poll(() => gradient.getAttribute("gradientTransform")).not.toBe(first);
    await expect.poll(() => layer.locator("[data-twinkle]").first().getAttribute("opacity")).not.toBe(await layer.locator("[data-twinkle]").first().getAttribute("opacity"));
    // The glitter covers the stroke's tiles, not the page and the space around it.
    const pageWidth = await layer.evaluate(svg => (svg as SVGSVGElement).viewBox.baseVal.width);
    const mask = Number(await layer.locator("[data-sparkle=rainbow] mask").getAttribute("width"));
    expect(mask).toBeGreaterThan(0);
    expect(mask).toBeLessThan(pageWidth);
  });

  test("the tools sit on a rail right of the page above Annotate; arrow keys move along it, and a tapped button doesn't keep focus", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const bar = page.locator(".qb-annotate-bar"), stage = page.locator(".qb-stage");
    const [rail, view] = [(await bar.boundingBox())!, (await stage.boundingBox())!];
    expect(rail.x).toBeGreaterThanOrEqual(view.x + view.width - 1);
    // Annotate sits at the right of the footer, under the rail.
    const annotate = (await page.locator(".qb-footer .qb-annotate-toggle").boundingBox())!;
    expect(annotate.x + annotate.width).toBeGreaterThan(rail.x);
    expect(rail.height).toBeGreaterThan(rail.width);
    // Every control is in view without scrolling the rail.
    for (const name of [/^Black pen/, /^Orange pen/, /^Pink highlighter/, /^Clear this view$/, /^Close annotation tools$/]) await expect(bar.getByRole("button", { name })).toBeInViewport();
    await bar.getByRole("button", { name: /^Yellow highlighter/ }).click();
    await expect(bar.getByRole("button", { name: /^Yellow highlighter/ })).not.toBeFocused();
    // Zoomed in, the overview map's button sits clear of the rail.
    await page.keyboard.press("+");
    await page.keyboard.press("+");
    const toggle = page.locator(".qb-overview-toggle, .qb-overview").first();
    await expect(toggle).toBeVisible();
    const map = (await toggle.boundingBox())!;
    expect(map.x + map.width).toBeLessThanOrEqual(rail.x);
    await bar.getByRole("button", { name: /^Black pen/ }).focus();
    const before = await page.locator(".qb-navigation strong").textContent();
    await page.keyboard.press("ArrowDown");
    await expect(bar.getByRole("button", { name: /^Grey pen/ })).toBeFocused();
    await page.keyboard.press("End");
    await expect(bar.getByRole("button", { name: "Close annotation tools" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".qb-navigation strong")).toHaveText(before!);
  });

  test("the pen rail floats or docks at any side as in Present, and is remembered", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await open(page);
    await page.keyboard.press("p");
    const rail = page.getByRole("toolbar", { name: "Annotation tools (screen only)" });
    const grip = rail.getByRole("button", { name: "Move the pen tools" });
    const drag = async (x: number, y: number) => { const g = (await grip.boundingBox())!; await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(x, y, { steps: 8 }); await page.mouse.up(); };
    const frame = (await page.locator(".qb-stage-frame").boundingBox())!;
    await drag(frame.x + frame.width / 2, frame.y + 200);
    await expect(rail).toHaveClass(/is-floating/);
    await page.screenshot({ path: test.info().outputPath("qb-rail-floating.png") });
    await page.reload();
    await expect.poll(() => page.locator(".qb-stage canvas").count()).toBeGreaterThan(0);
    await page.keyboard.press("p");
    await expect(rail).toHaveClass(/is-floating/);
    await drag(frame.x + 4, frame.y + 300);
    await expect(rail).toHaveClass(/is-left/);
    expect(Math.abs((await rail.boundingBox())!.x - frame.x)).toBeLessThan(2);
    await drag(frame.x + frame.width / 2, frame.y + 4);
    await expect(rail).toHaveClass(/is-top/);
    await expect(rail).toHaveAttribute("aria-orientation", "horizontal");
    await drag(frame.x + frame.width / 2, frame.y + frame.height - 4);
    await expect(rail).toHaveClass(/is-bottom/);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("qb-pens") ?? "{}").rail)).toBe("bottom");
    await page.screenshot({ path: test.info().outputPath("qb-rail-bottom.png") });
    await grip.dblclick();
    await expect(rail).not.toHaveClass(/is-left|is-floating|is-horizontal/);
    // The rail's place is kept with the pens, so Present and the Question Bank share it.
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("qb-pens") ?? "{}").rail)).toBe("right");
  });

  for (const [width, height] of [[1280, 800], [1600, 900], [1920, 1080]]) test(`Annotate stays at the right of the footer under the rail at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.keyboard.press("p");
    const button = page.locator(".qb-footer .qb-annotate-toggle");
    await expect(button).toBeInViewport({ ratio: 1 });
    const [annotate, rail] = [(await button.boundingBox())!, (await page.locator(".qb-annotate-bar").boundingBox())!];
    expect(Math.abs(annotate.x + annotate.width - (rail.x + rail.width))).toBeLessThan(40);
    await expect(page.locator(".qb-footer .qb-image-actions")).toBeInViewport({ ratio: 1 });
  });

  test("ruler, protractor and compasses at printed size steer and add ink", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    for (const name of ["Ruler", "Protractor", "Compasses"]) await bar.getByRole("button", { name, exact: true }).click();
    const scale = Number(await page.locator(".qb-stage").first().getAttribute("data-scale"));
    const ruler = page.locator('[aria-label="Move the ruler"]');
    const r = (await ruler.boundingBox())!;
    expect(Math.abs(r.width - 162 * scale * 72 / 25.4)).toBeLessThan(3);
    // The protractor is the real school one's size: 100 mm from 0 to 180 along its base, as on a page printed at 100%.
    const protractor = (await page.locator('[aria-label="Move the protractor"]').boundingBox())!;
    expect(Math.abs(protractor.width / (scale * 72 / 25.4) - 100)).toBeLessThan(2);
    // A line drawn from above the ruler into it stops at its top edge.
    await page.mouse.move(r.x + 40, r.y - 8);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width - 40, r.y + 10, { steps: 12 });
    await page.mouse.up();
    expect(await strokes(page)).toBe(1);
    const line = (await ink(page).first().boundingBox())!;
    expect(line.y + line.height).toBeLessThan(r.y + 6);
    // Swinging the compasses draws an arc.
    const swing = (await page.locator('[aria-label="Swing the compasses to draw an arc"]').boundingBox())!;
    await page.mouse.move(swing.x + swing.width / 2, swing.y + swing.height / 2);
    await page.mouse.down();
    await page.mouse.move(swing.x + 120, swing.y + 60, { steps: 15 });
    await page.mouse.up();
    await expect.poll(() => strokes(page)).toBe(2);
    await bar.getByRole("button", { name: "Ruler", exact: true }).click();
    await expect(ruler).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("the ruler turns about a centre of rotation the teacher moves, which slides along an edge; the magnifier stays off", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await bar.getByRole("button", { name: "Ruler", exact: true }).click();
    const body = (await page.locator('[aria-label="Move the ruler"]').boundingBox())!;
    const pivot = page.getByRole("button", { name: "Ruler's centre of rotation" });
    const middle = (b: { x: number; y: number; width: number; height: number }) => [b.x + b.width / 2, b.y + b.height / 2];
    // Putting out the ruler never turns the magnifier on.
    await page.mouse.move(body.x + body.width / 2, body.y + 6);
    await expect(page.locator(".qb-maths-loupe")).toHaveCount(0);
    await expect(bar.getByRole("button", { name: "Magnifier", exact: true })).toHaveAttribute("aria-pressed", "false");
    // Drag the crosshair to the left, then on past the top edge: it slides along the top edge instead of stopping.
    const [px, py] = middle((await pivot.boundingBox())!);
    await page.mouse.move(px, py);
    await page.mouse.down();
    await page.mouse.move(body.x + body.width * 0.25, py, { steps: 6 });
    await page.mouse.move(body.x + body.width * 0.25, body.y - 80, { steps: 6 });
    await page.mouse.move(body.x + body.width * 0.2, body.y - 80, { steps: 6 });
    await expect(page.getByRole("status").filter({ hasText: /Turns about \d+\.\d cm/ })).toBeVisible();
    await page.mouse.up();
    const [qx, qy] = middle((await pivot.boundingBox())!);
    expect(Math.abs(qy - body.y)).toBeLessThan(3);
    expect(Math.abs(qx - (body.x + body.width * 0.2))).toBeLessThan(4);
    // A pen put down just outside the ruler beside the crosshair draws along the edge; the crosshair stays.
    await page.mouse.move(qx, qy - 6);
    await page.mouse.down();
    await page.mouse.move(qx + 120, qy - 6, { steps: 8 });
    await page.mouse.up();
    expect(await strokes(page)).toBe(1);
    const [sx, sy] = middle((await pivot.boundingBox())!);
    expect(Math.hypot(sx - qx, sy - qy)).toBeLessThan(1);
    // Turning keeps the crosshair still.
    const handle = (await page.getByRole("button", { name: "Turn the ruler" }).boundingBox())!;
    const [hx, hy] = middle(handle), r = Math.hypot(hx - qx, hy - qy), a0 = Math.atan2(hy - qy, hx - qx);
    await page.mouse.move(hx, hy);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(qx + r * Math.cos(a0 + i * Math.PI / 24), qy + r * Math.sin(a0 + i * Math.PI / 24));
    await expect(page.getByRole("status").filter({ hasText: "Ruler at 60°" })).toBeVisible();
    await page.mouse.up();
    const [ax, ay] = middle((await pivot.boundingBox())!);
    expect(Math.hypot(ax - qx, ay - qy)).toBeLessThan(2);
    expect(errors).toEqual([]);
  });

  test("pens follow the teacher's sign-in: the site's newer copy is used and a change goes back to the site", async ({ page }) => {
    const saved: unknown[] = [];
    await page.route("**/api/pens", (route) => {
      if (route.request().method() === "PUT") { saved.push(route.request().postDataJSON()); return route.fulfill({ contentType: "application/json", body: '{"ok":true}' }); }
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ pens: { schema: 1, updated: "2099-01-01T00:00:00.000Z", pens: [{ colour: "#e8343a", size: 5 }, { colour: "#1b1b1b", size: 1 }], highlighters: [{ colour: "#00f900", size: 2 }], pen: 0, highlighter: 0, recentPens: [], recentHighlighters: [] } }) });
    });
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await expect(bar.getByRole("button", { name: /pen,/ })).toHaveCount(2);
    await expect(bar.getByRole("button", { name: "Red pen, biggest" })).toHaveAttribute("aria-pressed", "true");
    await bar.getByRole("button", { name: "Add a pen" }).click();
    await expect.poll(() => saved.length, { timeout: 5000 }).toBe(1);
    expect((saved[0] as { pens: { pens: unknown[] } }).pens.pens).toHaveLength(3);
  });

  test("tracing paper keeps its own ink, copies what is underneath, pins, turns and flips", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await bar.getByRole("button", { name: "Tracing paper", exact: true }).click();
    const sheet = page.locator(".qb-paper-sheet");
    const paperInk = page.locator(".qb-tracing-paper g[clip-path] path");
    const s = (await sheet.boundingBox())!;
    const scale = Number(await page.locator(".qb-stage").first().getAttribute("data-scale"));
    expect(Math.abs(s.width - 120 * scale * 72 / 25.4)).toBeLessThan(3);
    await page.mouse.move(s.x + 40, s.y + 40);
    await page.mouse.down();
    await page.mouse.move(s.x + 200, s.y + 120, { steps: 10 });
    await page.mouse.up();
    await expect(paperInk).toHaveCount(1);
    expect(await strokes(page)).toBe(0);
    await page.keyboard.press("Control+z");
    await expect(paperInk).toHaveCount(0);
    await page.getByRole("button", { name: "Copy what's underneath" }).click();
    await expect(page.locator(".qb-tracing-paper image")).toHaveCount(1);
    await page.getByRole("button", { name: "Add a centre of rotation" }).click();
    await page.mouse.click(s.x + 60, s.y + 60);
    await expect(page.getByRole("button", { name: "Centre of rotation", exact: true })).toBeVisible();
    const handle = (await page.getByRole("button", { name: "Turn the tracing paper" }).boundingBox())!;
    const centre = (await page.getByRole("button", { name: "Centre of rotation", exact: true }).boundingBox())!;
    const [cx, cy] = [centre.x + centre.width / 2, centre.y + centre.height / 2], [hx, hy] = [handle.x + handle.width / 2, handle.y + handle.height / 2];
    const r = Math.hypot(hx - cx, hy - cy), a0 = Math.atan2(hy - cy, hx - cx);
    await page.mouse.move(hx, hy);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(cx + r * Math.cos(a0 + i * Math.PI / 20), cy + r * Math.sin(a0 + i * Math.PI / 20));
    await expect(page.getByRole("status").filter({ hasText: "Turned 90° clockwise" })).toBeVisible();
    await page.mouse.up();
    // The centre of rotation stays where it was pinned.
    const after = (await page.getByRole("button", { name: "Centre of rotation", exact: true }).boundingBox())!;
    expect(Math.abs(after.x - centre.x) + Math.abs(after.y - centre.y)).toBeLessThan(2);
    // Dragged past the paper's edge, the centre of rotation slides along that edge instead of stopping.
    const sheetNow = (await sheet.boundingBox())!;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(sheetNow.x - 120, cy, { steps: 6 });
    const edgeA = (await page.getByRole("button", { name: "Centre of rotation", exact: true }).boundingBox())!;
    await page.mouse.move(sheetNow.x - 120, cy + 60, { steps: 6 });
    await page.mouse.up();
    const edgeB = (await page.getByRole("button", { name: "Centre of rotation", exact: true }).boundingBox())!;
    expect(edgeB.y - edgeA.y).toBeGreaterThan(40);
    expect(Math.abs(edgeB.x - edgeA.x)).toBeLessThan(3);
    // Turned and pinned, the tab still slides the paper, and the centre of rotation goes with it.
    const tab = (await page.getByRole("button", { name: "Move the tracing paper" }).boundingBox())!, [tx, ty] = [tab.x + tab.width / 2, tab.y + tab.height / 2];
    const sheetBefore = (await sheet.boundingBox())!;
    await page.mouse.move(tx, ty);
    await page.mouse.down();
    await page.mouse.move(tx + 60, ty + 30, { steps: 5 });
    await page.mouse.up();
    const sheetMoved = (await sheet.boundingBox())!, centreMoved = (await page.getByRole("button", { name: "Centre of rotation", exact: true }).boundingBox())!;
    expect(Math.abs(sheetMoved.x - sheetBefore.x - 60) + Math.abs(sheetMoved.y - sheetBefore.y - 30)).toBeLessThan(2);
    expect(Math.abs(centreMoved.x - edgeB.x - 60) + Math.abs(centreMoved.y - edgeB.y - 30)).toBeLessThan(2);
    await page.getByRole("button", { name: "Flip the tracing paper over" }).click();
    await expect(page.getByRole("button", { name: "Flip the tracing paper over" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Clear the tracing paper" }).click();
    await expect(page.locator(".qb-tracing-paper image")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("tracing paper takes straight lines, draw and hold snapping and shapes from the rail", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await bar.getByRole("button", { name: "Tracing paper", exact: true }).click();
    const sheet = page.locator(".qb-paper-sheet"), paperInk = page.locator(".qb-tracing-paper g[clip-path] path");
    const s = (await sheet.boundingBox())!;
    const trace = async (points: [number, number][], holdMs = 0) => {
      await page.mouse.move(s.x + points[0][0], s.y + points[0][1]);
      await page.mouse.down();
      for (const [x, y] of points.slice(1)) await page.mouse.move(s.x + x, s.y + y);
      if (holdMs) await page.waitForTimeout(holdMs);
      await page.mouse.up();
    };
    const lastD = async () => (await paperInk.last().getAttribute("d")) ?? "";
    // Shift held: a straight line from where the pen went down, level when nearly level.
    await page.keyboard.down("Shift");
    await trace([[30, 40], [80, 52], [140, 30], [200, 43]]);
    await page.keyboard.up("Shift");
    await expect(paperInk).toHaveCount(1);
    let n = (await lastD()).match(/-?\d+(\.\d+)?/g)!.map(Number);
    expect(n).toHaveLength(4);
    expect(n[1]).toBe(n[3]);
    // Draw and hold: a rough line held still at its end snaps straight.
    await trace([[30, 120], [90, 150], [150, 177], [210, 211]], 700);
    await expect(paperInk).toHaveCount(2);
    n = (await lastD()).match(/-?\d+(\.\d+)?/g)!.map(Number);
    expect(n).toHaveLength(4);
    // Without holding it stays freehand ink.
    await trace([[30, 230], [60, 240], [90, 228], [120, 245], [150, 232]]);
    await expect(paperInk).toHaveCount(3);
    expect(await lastD()).toMatch(/[QC]/);
    expect(await strokes(page)).toBe(0);
    // A shape from the rail lands on the paper when the middle of the view is on it, not on the page.
    const view = (await page.locator(".qb-maths-tools").first().boundingBox())!;
    const [mx, my] = [view.x + view.width / 2, view.y + view.height / 2];
    expect(mx > s.x && mx < s.x + s.width && my > s.y && my < s.y + s.height).toBe(true);
    await bar.getByRole("button", { name: "Shapes" }).click();
    await page.getByRole("dialog", { name: "Shapes" }).getByRole("button", { name: "Hexagon, 6 sides" }).first().click();
    await expect(paperInk).toHaveCount(4);
    expect((await lastD()).match(/L/g)).toHaveLength(6);
    expect(await strokes(page)).toBe(0);
    // Ctrl+Z takes the shape off the paper again.
    await page.keyboard.press("Control+z");
    await expect(paperInk).toHaveCount(3);
  });

  test("tracing paper: the rail's undo and redo reach its ink, sparkle pens glitter on it and the rubber takes whole lines", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await bar.getByRole("button", { name: "Tracing paper", exact: true }).click();
    const sheet = page.locator(".qb-paper-sheet"), paperInk = page.locator(".qb-tracing-paper g[clip-path] > path");
    const s = (await sheet.boundingBox())!;
    const line = async (from: [number, number], to: [number, number], steps = 6) => {
      await page.mouse.move(s.x + from[0], s.y + from[1]);
      await page.mouse.down();
      await page.mouse.move(s.x + to[0], s.y + to[1], { steps });
      await page.mouse.up();
    };
    const undo = bar.getByRole("button", { name: "Undo annotation" }), redo = bar.getByRole("button", { name: "Redo annotation" });
    await line([30, 40], [200, 60]);
    await expect(paperInk).toHaveCount(1);
    // Nothing on the page to undo, but the button still undoes the paper's line, and Redo brings it back.
    await undo.click();
    await expect(paperInk).toHaveCount(0);
    await redo.click();
    await expect(paperInk).toHaveCount(1);
    await page.keyboard.press("Control+Shift+z");
    await expect(paperInk).toHaveCount(1);
    await page.keyboard.press("Control+z");
    await expect(paperInk).toHaveCount(0);
    await page.keyboard.press("Control+Shift+z");
    await expect(paperInk).toHaveCount(1);
    expect(await strokes(page)).toBe(0);
    // A straight line has only its two ends, yet the rubber takes it from its middle, even in one quick sweep across.
    await page.keyboard.down("Shift");
    await line([30, 120], [220, 120]);
    await page.keyboard.up("Shift");
    await expect(paperInk).toHaveCount(2);
    await page.keyboard.press("e");
    await line([125, 100], [125, 140], 1);
    await expect(paperInk).toHaveCount(1);
    // Sparkle pens glitter on the paper through the same mask as on a page.
    await page.keyboard.press("p");
    await page.locator(".qb-annotate-bar").getByRole("group", { name: "Pens" }).getByRole("button", { name: /^Rainbow sparkle pen/ }).click();
    await line([30, 200], [200, 220]);
    await expect(page.locator(".qb-tracing-paper [data-sparkle=rainbow] mask path")).toHaveCount(1);
    expect(await strokes(page)).toBe(0);
    // Page and paper share one undo order: undoing the page's newer line leaves the paper's older one next in line,
    // and redo brings them back in the same order.
    const below = s.height + 60;
    await page.mouse.move(s.x + 30, s.y + below); await page.mouse.down();
    await page.mouse.move(s.x + 200, s.y + below + 10, { steps: 6 }); await page.mouse.up();
    await expect.poll(() => strokes(page)).toBe(1);
    const sparkle = page.locator(".qb-tracing-paper [data-sparkle=rainbow] mask path");
    await undo.click();
    await expect.poll(() => strokes(page)).toBe(0);
    await expect(sparkle).toHaveCount(1);
    await undo.click();
    await expect(sparkle).toHaveCount(0);
    await redo.click();
    await expect(sparkle).toHaveCount(1);
    expect(await strokes(page)).toBe(0);
    await redo.click();
    await expect.poll(() => strokes(page)).toBe(1);
  });

  test("compasses flip left to right about the needle, the hinge staying on top", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await bar.getByRole("button", { name: "Compasses", exact: true }).click();
    const swing = page.getByRole("button", { name: "Swing the compasses to draw an arc" }), flip = page.getByRole("button", { name: "Flip the compasses over" });
    const mid = (b: { x: number; y: number; width: number; height: number }) => [b.x + b.width / 2, b.y + b.height / 2];
    const radius = page.getByRole("button", { name: /Set the radius/ }), move = page.getByRole("button", { name: "Move the compasses" });
    const [sx, sy] = mid((await swing.boundingBox())!), [rx, ry] = mid((await radius.boundingBox())!), [mx, my] = mid((await move.boundingBox())!);
    await flip.click();
    await expect(flip).toHaveAttribute("aria-pressed", "true");
    const [sx2, sy2] = mid((await swing.boundingBox())!), [rx2, ry2] = mid((await radius.boundingBox())!), [mx2, my2] = mid((await move.boundingBox())!);
    // A mirror image left to right about the needle: every part keeps its height and the needle stays put, so each
    // part's distance either side of the needle swaps sign. The needle leg's grip shows where the needle is.
    const needleX = (mx + mx2) / 2;
    for (const [a, b, ay, by] of [[sx, sx2, sy, sy2], [rx, rx2, ry, ry2]]) {
      expect(Math.abs(ay - by)).toBeLessThan(2);
      expect(Math.abs((a - needleX) + (b - needleX))).toBeLessThan(3);
    }
    expect(Math.abs(my - my2)).toBeLessThan(2);
    await flip.click();
    await expect(flip).toHaveAttribute("aria-pressed", "false");
  });

  test("tracing paper resizes from its edges and corners, its ink staying put and the pen still drawing", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await bar.getByRole("button", { name: "Tracing paper", exact: true }).click();
    const sheet = page.locator(".qb-paper-sheet"), paperInk = page.locator(".qb-tracing-paper g[clip-path] path");
    const s = (await sheet.boundingBox())!, mm = s.width / 120;
    // The pen keeps its pen pointer over the paper, even just inside an edge.
    expect(await sheet.evaluate(n => getComputedStyle(n).cursor)).not.toMatch(/resize|grab/);
    await page.mouse.move(s.x + 30, s.y + 30);
    await page.mouse.down();
    await page.mouse.move(s.x + 90, s.y + 60, { steps: 6 });
    await page.mouse.up();
    await expect(paperInk).toHaveCount(1);
    const inkBefore = (await paperInk.boundingBox())!;
    const right = page.getByRole("button", { name: "Resize the tracing paper from its right edge" });
    await expect(right).toHaveCSS("cursor", "ew-resize");
    const r = (await right.boundingBox())!;
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width / 2 + 40 * mm, r.y + r.height / 2, { steps: 6 });
    await expect(page.getByRole("status").filter({ hasText: "160 × 90 mm" })).toBeVisible();
    await page.mouse.up();
    const wider = (await sheet.boundingBox())!;
    expect(Math.abs(wider.width - 160 * mm)).toBeLessThan(3);
    expect(Math.abs(wider.x - s.x)).toBeLessThan(1);
    // The bottom-left corner: the top and right edges stay still.
    const corner = (await page.getByRole("button", { name: "Resize the tracing paper from its bottom left corner" }).boundingBox())!;
    await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
    await page.mouse.down();
    await page.mouse.move(corner.x + corner.width / 2 + 200 * mm, corner.y + corner.height / 2 - 200 * mm, { steps: 6 });
    await page.mouse.up();
    const smallest = (await sheet.boundingBox())!;
    expect(Math.abs(smallest.width - 80 * mm)).toBeLessThan(3);
    expect(Math.abs(smallest.height - 40 * mm)).toBeLessThan(3);
    expect(Math.abs(smallest.x + smallest.width - (wider.x + wider.width))).toBeLessThan(1);
    expect(Math.abs(smallest.y - wider.y)).toBeLessThan(1);
    // The ink never moved; the sheet's buttons came with its edges.
    const inkAfter = (await paperInk.boundingBox())!;
    expect(Math.abs(inkAfter.x - inkBefore.x) + Math.abs(inkAfter.y - inkBefore.y)).toBeLessThan(1);
    const flip = (await page.getByRole("button", { name: "Flip the tracing paper over" }).boundingBox())!;
    expect(flip.y).toBeGreaterThan(smallest.y + smallest.height);
    expect(await strokes(page)).toBe(0);
    // Dragged far past the top of the view, the top edge stops while the tab can still be reached.
    const top = (await page.getByRole("button", { name: "Resize the tracing paper from its top edge" }).boundingBox())!;
    await page.mouse.move(top.x + top.width / 2, top.y + top.height / 2);
    await page.mouse.down();
    await page.mouse.move(top.x + top.width / 2, top.y - 2000, { steps: 8 });
    await page.mouse.up();
    const tab = (await page.getByRole("button", { name: "Move the tracing paper" }).boundingBox())!, view = (await page.locator(".qb-maths-tools").first().boundingBox())!;
    expect(tab.y + tab.height / 2).toBeGreaterThan(view.y);
  });

  test("tracing paper puts its ink onto the page, and the tools' handles keep their size through zoom", async ({ page }) => {
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await bar.getByRole("button", { name: "Tracing paper", exact: true }).click();
    await bar.getByRole("button", { name: "Ruler", exact: true }).click();
    const sheet = page.locator(".qb-paper-sheet"), paperInk = page.locator(".qb-tracing-paper g[clip-path] path");
    const s = (await sheet.boundingBox())!;
    // Low on the sheet, clear of the ruler.
    await page.mouse.move(s.x + 30, s.y + s.height - 50);
    await page.mouse.down();
    await page.mouse.move(s.x + 90, s.y + s.height - 25, { steps: 6 });
    await page.mouse.up();
    await expect(paperInk).toHaveCount(1);
    const before = (await paperInk.boundingBox())!;
    await page.getByRole("button", { name: "Put the ink onto the page" }).click();
    // The page has the ink where it lay; the paper keeps its own copy. Ctrl+Z takes it off the page again.
    await expect.poll(() => strokes(page)).toBe(1);
    await expect(paperInk).toHaveCount(1);
    const onPage = (await ink(page).last().boundingBox())!;
    expect(Math.abs(onPage.x + onPage.width / 2 - (before.x + before.width / 2))).toBeLessThan(4);
    expect(Math.abs(onPage.y + onPage.height / 2 - (before.y + before.height / 2))).toBeLessThan(4);
    await page.keyboard.press("Control+z");
    await expect.poll(() => strokes(page)).toBe(0);
    // Flipped over, it goes down mirrored, where the paper now shows it.
    await page.getByRole("button", { name: "Flip the tracing paper over" }).click();
    const flipped = (await paperInk.boundingBox())!;
    await page.getByRole("button", { name: "Put the ink onto the page" }).click();
    await expect.poll(() => strokes(page)).toBe(1);
    const down = (await ink(page).last().boundingBox())!;
    expect(Math.abs(down.x + down.width / 2 - (flipped.x + flipped.width / 2))).toBeLessThan(4);
    await page.keyboard.press("Control+z");
    await expect.poll(() => strokes(page)).toBe(0);
    // Zoomed in, the tools grow with the page but their handles stay the same size on screen.
    const sizes = async () => Promise.all(["Turn the tracing paper", "Turn the ruler", "Clear the tracing paper"].map(async name => (await page.getByRole("button", { name }).boundingBox())!.width));
    const sheetBefore = (await sheet.boundingBox())!.width, handlesBefore = await sizes();
    await page.getByRole("button", { name: "Zoom in" }).first().click();
    await expect.poll(async () => (await sheet.boundingBox())!.width).toBeGreaterThan(sheetBefore * 1.1);
    const handlesAfter = await sizes();
    handlesAfter.forEach((w, i) => expect(Math.abs(w - handlesBefore[i])).toBeLessThan(1.5));
    expect(handlesBefore[0]).toBeGreaterThan(36);
    expect(handlesBefore[0]).toBeLessThan(52);
  });
});

test.describe("maths objects from the Maths button", () => {
  test("a coordinate grid drops, keeps the writing that starts on it, and the eraser and Clear leave it until last", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await bar.getByRole("button", { name: "Maths", exact: true }).click();
    await page.getByRole("dialog", { name: "Maths" }).getByRole("button", { name: /^Coordinate grid(?! options)/ }).click();
    const grid = page.locator(".qb-stage .qb-ink-objects image");
    await expect(grid).toHaveCount(1);
    expect(await strokes(page)).toBe(1);
    // Printed size: 1 cm squares, -5 to 5, so a little over 10 cm wide whatever the zoom.
    const scale = Number(await page.locator(".qb-stage").getAttribute("data-scale"));
    const box = (await grid.boundingBox())!;
    expect(box.width / scale / (72 / 25.4)).toBeGreaterThan(105);
    // Write across the grid, then rub over the writing and the grid: only the writing goes.
    const at = (fx: number, fy: number): [number, number] => [box.x + box.width * fx, box.y + box.height * fy];
    await page.mouse.move(...at(0.3, 0.3)); await page.mouse.down(); await page.mouse.move(...at(0.7, 0.35), { steps: 8 }); await page.mouse.up();
    await expect.poll(() => strokes(page)).toBe(2);
    await page.keyboard.press("e");
    await page.mouse.move(...at(0.5, 0.1)); await page.mouse.down(); await page.mouse.move(...at(0.5, 0.9), { steps: 10 }); await page.mouse.up();
    await expect.poll(() => strokes(page)).toBe(1);
    await expect(grid).toHaveCount(1);
    // Select the grid: its card copies it exactly beside or below it.
    await page.keyboard.press("p");
    await page.mouse.move(...at(0.2, 0.6)); await page.mouse.down(); await page.mouse.move(...at(0.4, 0.62), { steps: 8 }); await page.mouse.up();
    await expect.poll(() => strokes(page)).toBe(2);
    await page.keyboard.press("s");
    await page.mouse.click(...at(0.85, 0.15));
    const card = page.getByRole("toolbar", { name: "Coordinate grid" });
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: "Copy" }).click();
    await expect(grid).toHaveCount(2);
    await expect.poll(() => strokes(page)).toBe(4);
    await page.keyboard.press("Control+z");
    await expect(grid).toHaveCount(1);
    // Clear takes the writing and keeps the grid; a second Clear takes the grid.
    await bar.getByRole("button", { name: "Clear this view" }).click();
    await expect.poll(() => strokes(page)).toBe(1);
    await expect(grid).toHaveCount(1);
    await bar.getByRole("button", { name: "Clear this view" }).click();
    await expect.poll(() => strokes(page)).toBe(0);
  });
});

test.describe("the other maths objects", () => {
  test("number line, paper, table, bar model and Venn diagram drop from the Maths menu at printed size, each with its card", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    const objects = page.locator(".qb-stage .qb-ink-objects image");
    const kinds = [["Number line", "line", 140], ["Squares and dots", "paper", 122], ["Table", "table", 84], ["Bar model", "bar", 0], ["Venn diagram", "venn", 120]] as const;
    for (const [name, kind] of kinds) {
      await bar.getByRole("button", { name: "Maths", exact: true }).click();
      await page.getByRole("dialog", { name: "Maths" }).getByRole("button", { name: new RegExp(`^${name}(?! options)`) }).click();
      await expect(page.locator(`.qb-stage .qb-ink-objects image[data-object=${kind}]`)).toHaveCount(1);
      // Each new one is taken away again, so the next lands on a clear page.
      await page.keyboard.press("Control+z");
      await expect(objects).toHaveCount(0);
    }
    // Printed size, whatever the zoom: the number line is 14 cm long.
    await bar.getByRole("button", { name: "Maths", exact: true }).click();
    await page.getByRole("dialog", { name: "Maths" }).getByRole("button", { name: "Number line options" }).click();
    await page.getByRole("dialog", { name: "Maths" }).getByRole("button", { name: "0 to 20", exact: true }).click();
    const line = page.locator(".qb-stage .qb-ink-objects image[data-object=line]");
    const scale = Number(await page.locator(".qb-stage").getAttribute("data-scale"));
    expect(Math.round((await line.boundingBox())!.width / scale / (72 / 25.4))).toBe(180);
    // Its card changes it in place, one undo step: 0 to 20 becomes 0 to 10 (14 cm).
    await page.keyboard.press("s");
    const box = (await line.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.3);
    const card = page.getByRole("toolbar", { name: "Number line" });
    await card.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("dialog", { name: "Number line settings" }).getByRole("button", { name: "0 to 10", exact: true }).click();
    await expect.poll(async () => Math.round((await line.boundingBox())!.width / scale / (72 / 25.4))).toBe(140);
    await page.keyboard.press("Control+z");
    await expect.poll(async () => Math.round((await line.boundingBox())!.width / scale / (72 / 25.4))).toBe(180);
  });
});

test.describe("question viewer annotations on touch boards", () => {
  test.use({ viewport: { width: 1920, height: 1080 }, hasTouch: true });

  test("a finger holds a pen for a moment to drag it; a quick swipe does not move it", async ({ page, context }) => {
    await open(page);
    await page.keyboard.press("p");
    const pens = page.locator(".qb-annotate-bar").getByRole("group", { name: "Pens" });
    const order = () => pens.locator(".qb-annotate-pen").evaluateAll(b => b.map(x => x.getAttribute("aria-label")!.split(" pen")[0]));
    const cdp = await context.newCDPSession(page);
    const [a, c] = [(await pens.locator(".qb-annotate-pen").nth(0).boundingBox())!, (await pens.locator(".qb-annotate-pen").nth(2).boundingBox())!];
    const drag = async (holdMs: number) => {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: a.x + a.width / 2, y: a.y + a.height / 2 }] });
      await page.waitForTimeout(holdMs);
      for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: a.x + a.width / 2 + (c.x - a.x) * i / 8, y: a.y + a.height / 2 + (c.y - a.y) * i / 8 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(100);
    };
    await drag(0);
    expect((await order()).slice(0, 3)).toEqual(["Black", "Grey", "Red"]);
    await drag(500);
    expect((await order()).slice(0, 3)).toEqual(["Grey", "Red", "Black"]);
  });

  test("fingers draw, a large contact never erases, and two fingers still pinch to zoom", async ({ page, context }) => {
    await open(page);
    await page.keyboard.press("p");
    const cdp = await context.newCDPSession(page);
    const box = (await page.locator(".qb-stage canvas").first().boundingBox())!;
    const touch = (type: string, points: { x: number; y: number; r?: number }[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map((p, id) => ({ x: box.x + p.x, y: box.y + p.y, id, radiusX: p.r ?? 1, radiusY: p.r ?? 1 })) });
    await touch("touchStart", [{ x: 100, y: 150 }]);
    for (let i = 1; i <= 6; i++) await touch("touchMove", [{ x: 100 + i * 40, y: 150 }]);
    await touch("touchEnd", []);
    await expect.poll(() => strokes(page)).toBe(1);
    // A large contact (a fist or palm) is not an eraser: rubbing out needs the Eraser tool or a stylus eraser.
    await touch("touchStart", [{ x: 180, y: 110, r: 40 }]);
    for (let i = 1; i <= 4; i++) await touch("touchMove", [{ x: 180, y: 110 + i * 20, r: 40 }]);
    await touch("touchEnd", []);
    await expect.poll(() => strokes(page)).toBe(2);
    await expect(page.getByText("Fist eraser")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Black pen/ })).toHaveAttribute("aria-pressed", "true");
    // A second finger turns a stroke into a pinch, leaving no ink.
    const cx = 400, cy = 300;
    await touch("touchStart", [{ x: cx - 40, y: cy }]);
    await touch("touchMove", [{ x: cx - 45, y: cy }]);
    await touch("touchStart", [{ x: cx - 45, y: cy }, { x: cx + 40, y: cy }]);
    for (let i = 1; i <= 8; i++) await touch("touchMove", [{ x: cx - 45 - i * 12, y: cy }, { x: cx + 40 + i * 12, y: cy }]);
    await touch("touchEnd", []);
    await expect.poll(async () => parseInt(await page.locator(".qb-footer .qb-zoom output").textContent() ?? "0")).toBeGreaterThan(150);
    expect(await strokes(page)).toBe(2);
  });
  test("a stylus beats a palm that landed first, and a pen lifted off the page still ends its stroke", async ({ page, context }) => {
    await open(page);
    await page.keyboard.press("p");
    const cdp = await context.newCDPSession(page);
    const box = (await page.locator(".qb-stage canvas").first().boundingBox())!;
    const touch = (type: string, points: { x: number; y: number }[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map((p, id) => ({ x: box.x + p.x, y: box.y + p.y, id })) });
    // Synthetic stylus events: the browser can't drive a real pen, so dispatch pen pointer events on the ink layer.
    const pen = (type: string, x: number, y: number, target: "layer" | "body" = "layer") => page.evaluate(({ type, x, y, target }) => {
      const layer = document.querySelector(".qb-stage .qb-annotations")!;
      (target === "layer" ? layer : document.body).dispatchEvent(new PointerEvent(type, { pointerId: 77, pointerType: "pen", isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1 }));
    }, { type, x: box.x + x, y: box.y + y, target });
    await touch("touchStart", [{ x: 100, y: 100 }]);
    await touch("touchMove", [{ x: 160, y: 100 }]);
    // The palm's stroke shows while it is being written: on the wet ink canvas, not yet on the ink layer.
    await expect.poll(() => page.locator(".qb-stage canvas.qb-wet-ink").first().evaluate((c: HTMLCanvasElement) => {
      if (!c.width) return 0; const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n;
    })).toBeGreaterThan(0);
    await expect(ink(page)).toHaveCount(0);
    await pen("pointerdown", 100, 400);
    for (let i = 1; i <= 6; i++) await pen("pointermove", 100 + i * 30, 400);
    // Lifted over something that isn't the ink layer (a toolbar, say).
    await pen("pointerup", 280, 400, "body");
    await touch("touchMove", [{ x: 220, y: 100 }]);
    await touch("touchEnd", []);
    await expect.poll(() => strokes(page)).toBe(1);
    const drawn = (await ink(page).first().boundingBox())!;
    expect(drawn.y - box.y).toBeGreaterThan(300);
  });
});

test.describe("PDF reader", () => {
  test("a PDF reader that fails to start is replaced on Retry, so the question still shows without a reload", async ({ page }) => {
    let block = true;
    // The worker script itself, not the dev server's "?url" module that only names it.
    await page.route((url) => /pdf\.worker\.min[^/]*\.mjs$/.test(url.pathname) && !url.searchParams.has("url"), (route) => (block ? route.abort() : route.fallback()));
    // The script is let through only at the moment Retry is pressed, so a redraw from a layout or zoom
    // change before then fails again and keeps the alert: the question can only come back through Retry.
    await page.exposeFunction("unblockPdfReader", () => { block = false; });
    await page.addInitScript(() => document.addEventListener("click", (event) => {
      if ((event.target as Element | null)?.closest?.(".qb-view-error button")) void (window as unknown as { unblockPdfReader: () => Promise<void> }).unblockPdfReader();
    }, true));
    await page.goto(address);
    const alert = page.locator(".qb-stage .qb-view-error").first();
    await expect(alert).toBeVisible();
    await alert.getByRole("button", { name: "Retry" }).click();
    await expect.poll(() => page.locator(".qb-stage canvas").evaluateAll(nodes => nodes.length > 0 && nodes.every(n => (n as HTMLCanvasElement).width > 0))).toBe(true);
    expect(block).toBe(false);
    // Still one reader thread for every PDF on the page.
    expect(page.workers().length).toBe(1);
  });
});

test.describe("spotlight and magnifier", () => {
  test("the spotlight is held, put down, moved, resized, written in and turned off; only the question area dims", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    // Pairs down the rail: eraser and magnifier, laser and spotlight, Select and Move page.
    const names = await bar.getByRole("group", { name: /Tools/ }).getByRole("button").evaluateAll(b => b.map(x => x.getAttribute("aria-label")));
    expect(names.slice(0, 6)).toEqual(["Eraser", "Magnifier", "Laser pointer", "Spotlight", "Select, move, turn and resize ink", "Move page"]);
    const spot = bar.getByRole("button", { name: "Spotlight", exact: true });
    const stage = (await page.locator(".qb-stage").boundingBox())!;
    await spot.click();
    await expect(spot).toHaveAttribute("aria-pressed", "true");
    const ring = page.locator(".qb-spot-ring");
    // Held: it follows the pointer.
    await page.mouse.move(stage.x + 300, stage.y + 200, { steps: 4 });
    await expect(ring).toHaveClass(/is-held/);
    const centre = async () => { const b = (await ring.boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2]; };
    let [cx, cy] = await centre();
    expect(Math.abs(cx - (stage.x + 300))).toBeLessThan(2);
    expect(Math.abs(cy - (stage.y + 200))).toBeLessThan(2);
    // A click puts it down: no ink is drawn, and its handles appear.
    await page.mouse.click(stage.x + 300, stage.y + 200);
    await expect(ring).toHaveClass(/is-placed/);
    expect(await strokes(page)).toBe(0);
    await expect(page.getByRole("button", { name: "Turn off the spotlight" })).toBeVisible();
    // Moving the pointer leaves it where it is; dragging inside moves it.
    await page.mouse.move(stage.x + 600, stage.y + 400, { steps: 4 });
    [cx, cy] = await centre();
    expect(Math.abs(cx - (stage.x + 300))).toBeLessThan(2);
    await page.mouse.move(stage.x + 300, stage.y + 200); await page.mouse.down(); await page.mouse.move(stage.x + 400, stage.y + 260, { steps: 6 }); await page.mouse.up();
    [cx, cy] = await centre();
    expect(Math.abs(cx - (stage.x + 400))).toBeLessThan(2);
    expect(Math.abs(cy - (stage.y + 260))).toBeLessThan(2);
    await expect(ring).toHaveClass(/is-placed/);
    // The square handle resizes it.
    const before = (await ring.boundingBox())!.width;
    const size = (await page.getByRole("slider", { name: "Spotlight size" }).boundingBox())!;
    await page.mouse.move(size.x + size.width / 2, size.y + size.height / 2); await page.mouse.down();
    await page.mouse.move(size.x + 60, size.y + 60, { steps: 6 }); await page.mouse.up();
    expect((await ring.boundingBox())!.width).toBeGreaterThan(before + 60);
    // The rail, header and footer stay bright: the dark layer covers the stage only.
    const area = (await page.locator(".qb-spot-area").boundingBox())!;
    expect(Math.abs(area.x - stage.x)).toBeLessThan(1);
    expect(Math.abs(area.width - stage.width)).toBeLessThan(1);
    // A pen leaves it on, outlined on the rail, and writes inside it.
    await bar.getByRole("button", { name: /^Black pen/ }).click();
    await expect(spot).toHaveAttribute("aria-pressed", "false");
    await expect(ring).toBeVisible();
    await page.mouse.move(cx - 30, cy); await page.mouse.down(); await page.mouse.move(cx + 30, cy + 10, { steps: 6 }); await page.mouse.up();
    await expect.poll(() => strokes(page)).toBe(1);
    // Pressing Spotlight again makes it the tool; a click inside without dragging picks it up.
    await spot.click();
    await expect(spot).toHaveAttribute("aria-pressed", "true");
    await page.mouse.click(cx, cy);
    await expect(ring).toHaveClass(/is-held/);
    await page.mouse.click(cx, cy);
    // Its options: a strip, kept as the default for next time.
    await bar.getByRole("button", { name: "Spotlight options" }).click();
    const options = page.getByRole("dialog", { name: "Spotlight options" });
    await options.getByRole("button", { name: "Strip" }).click();
    await expect(ring).toHaveClass(/is-strip/);
    await options.getByRole("button", { name: "Use as my default" }).click();
    await expect(options.getByRole("button", { name: "Use as my default" })).toBeDisabled();
    await page.keyboard.press("Escape");
    // Escape turns it off (the pen stays up); pressed again, the pen goes down.
    await page.keyboard.press("Escape");
    await expect(ring).toHaveCount(0);
    await expect(bar).toBeVisible();
    await spot.click();
    await expect(ring).toHaveClass(/is-strip/);
    // The button again turns it off, and the pen is back in hand.
    await spot.click();
    await expect(ring).toHaveCount(0);
    await expect(bar.getByRole("button", { name: /^Black pen/ })).toHaveAttribute("aria-pressed", "true");
    expect(errors).toEqual([]);
  });

  test("the magnifier works anywhere over the question, with any tool, at the size and zoom chosen", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    await bar.getByRole("button", { name: "Magnifier", exact: true }).click();
    const stage = (await page.locator(".qb-stage").boundingBox())!;
    await page.mouse.move(stage.x + 300, stage.y + 300, { steps: 3 });
    const loupe = page.locator(".qb-maths-loupe");
    await expect(loupe).toBeVisible();
    const lens = (await loupe.boundingBox())!;
    expect(lens.width).toBe(190);
    // Centred on the pointer (Tim, 19 Dec 2026).
    expect(Math.abs(lens.x + lens.width / 2 - (stage.x + 300))).toBeLessThan(2);
    expect(Math.abs(lens.y + lens.height / 2 - (stage.y + 300))).toBeLessThan(2);
    // Over the rail it goes away.
    const rail = (await bar.boundingBox())!;
    await page.mouse.move(rail.x + 20, rail.y + 20, { steps: 3 });
    await expect(loupe).toHaveCount(0);
    await bar.getByRole("button", { name: "Magnifier options" }).click();
    const options = page.getByRole("dialog", { name: "Magnifier options" });
    await options.getByRole("slider", { name: "Magnifier size" }).fill("260");
    await options.getByRole("button", { name: "2×" }).click();
    await page.keyboard.press("Escape");
    await page.mouse.move(stage.x + 320, stage.y + 320, { steps: 3 });
    expect((await loupe.boundingBox())!.width).toBe(260);
    await expect(loupe).toHaveAttribute("data-mm", /\d/);
  });

  test("the magnifier is put down where it was, moved by its handle, picked up by a tap and put away", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await open(page);
    await page.keyboard.press("p");
    const bar = page.getByRole("toolbar", { name: /Annotation tools/ });
    const button = bar.getByRole("button", { name: "Magnifier", exact: true });
    await button.click();
    const stage = (await page.locator(".qb-stage").boundingBox())!;
    const middle = async () => { const b = (await page.locator(".qb-maths-loupe").boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2]; };
    await page.mouse.move(stage.x + 260, stage.y + 240, { steps: 3 });
    await expect(page.locator(".qb-maths-loupe")).toBeVisible();
    // Following, the handle cannot be caught.
    await expect(page.getByRole("button", { name: /Magnifier handle/ })).toHaveCount(0);
    // Pressing the rail button again puts it down where it last was, outlined on the rail.
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(button).toHaveAttribute("title", "Magnifier: press to put it away");
    const handle = page.getByRole("button", { name: /Magnifier handle/ });
    await expect(handle).toBeVisible();
    let [x, y] = await middle();
    expect(Math.abs(x - (stage.x + 260))).toBeLessThan(2);
    expect(Math.abs(y - (stage.y + 240))).toBeLessThan(2);
    // It stays put while the pointer moves about the page.
    await page.mouse.move(stage.x + 600, stage.y + 500, { steps: 3 });
    [x, y] = await middle();
    expect(Math.abs(x - (stage.x + 260))).toBeLessThan(2);
    // Dragged by its handle.
    const h = (await handle.boundingBox())!, hx = h.x + h.width / 2, hy = h.y + h.height / 2;
    await page.mouse.move(hx, hy);
    await page.mouse.down();
    await page.mouse.move(hx + 150, hy + 60, { steps: 6 });
    await page.mouse.up();
    [x, y] = await middle();
    expect(Math.abs(x - (stage.x + 410))).toBeLessThan(3);
    expect(Math.abs(y - (stage.y + 300))).toBeLessThan(3);
    // A tap on the handle picks it up: it is on the pointer again.
    const h2 = (await handle.boundingBox())!;
    await page.mouse.click(h2.x + h2.width / 2, h2.y + h2.height / 2);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await page.mouse.move(stage.x + 300, stage.y + 320, { steps: 3 });
    [x, y] = await middle();
    expect(Math.abs(x - (stage.x + 300))).toBeLessThan(2);
    expect(Math.abs(y - (stage.y + 320))).toBeLessThan(2);
    // Down again, then a third press puts it away.
    await button.click();
    await button.click();
    await expect(page.locator(".qb-maths-loupe")).toHaveCount(0);
    await expect(button).toHaveAttribute("aria-pressed", "false");
    expect(errors).toEqual([]);
  });
});
