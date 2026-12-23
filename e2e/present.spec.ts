// Present a booklet from the Resource library (docs/tools/PRESENT-BOOKLETS.md). The library list and files are served
// behind staff sign-in, so these checks stand in the fixture list and small made-up PDFs: three A4 sides for each copy.
import { readFileSync } from "node:fs";
import { test, expect, type Page } from "./release-fixtures";

const fixture = readFileSync(new URL("./fixtures/library.json", import.meta.url), "utf8");

/**
 * A plain A4 PDF of `sides` pages, each with one line of text, with a correct cross-reference table. The answers copy's
 * side 1 also has an NCETM-style link at the top right and a Watch for / Ask band in the footer, as booklets print them;
 * side 3 has a live tool chip in the same place.
 */
function pdf(label: string, sides = 3, size: [number, number] = [595, 842]) {
  const answers = label === "Answers";
  const objects: string[] = ["", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  const kids: number[] = [];
  for (let i = 0; i < sides; i++) {
    const notes = answers && i === 0, live = answers && i === 2;
    const text = `BT /F1 28 Tf 72 ${size[1] - 82} Td (${label} side ${i + 1}) Tj ET` + (live ? " 0.86 0.92 0.99 rg 450 780 110 15 re f 0 g BT /F1 7 Tf 456 785 Td (Live tool y = 2x + 1) Tj ET" : "") + (notes ? " 0.85 0.47 0.02 rg 34 20 250 25 re f 0 g BT /F1 8 Tf 42 28 Td (Watch for 45 x 10) Tj ET BT /F1 5.6 Tf 104.8 31 Td (3) Tj ET BT /F1 8 Tf 340 28 Td (Ask: which way is the line going?) Tj ET 0.86 0.99 0.9 rg 450 780 110 15 re f 0 g BT /F1 7 Tf 456 785 Td (NCETM Explain Gradient 4.2) Tj ET" : "");
    const page = objects.length + 1, content = page + 1;
    kids.push(page);
    const annots = notes || live ? ` /Annots [${content + 1} 0 R]` : "";
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${size[0]} ${size[1]}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${content} 0 R${annots} >>`, `<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
    if (notes) objects.push("<< /Type /Annot /Subtype /Link /Rect [450 780 560 795] /Border [0 0 0] /A << /S /URI /URI (https://www.ncetm.org.uk/test-gradient) >> >>");
    if (live) objects.push("<< /Type /Annot /Subtype /Link /Rect [450 780 560 795] /Border [0 0 0] /A << /S /URI /URI (https://mathsdock.co.uk/live-tools?live=graph&m=2&c=1&from=-2&to=3) >> >>");

  }
  objects[0] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${sides} >>`;
  let body = "%PDF-1.4\n";
  const offsets = objects.map((o, i) => { const at = body.length; body += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(body, "latin1");
}

async function open(page: Page, address: string) {
  await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: fixture }));
  await page.route("**/library-data/files/**", (route) => route.fulfill({ contentType: "application/pdf", body: pdf(route.request().url().includes("answers") ? "Answers" : "Pupil") }));
  const sent: Record<string, unknown>[] = [];
  await page.route("**/api/library/feedback", (route) => {
    if (route.request().method() === "POST") { sent.push(route.request().postDataJSON()); return route.fulfill({ contentType: "application/json", body: '{"ok":true}' }); }
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false, me: "Tim Boughen" }) });
  });
  await page.goto(address);
  return sent;
}

const drawOn = async (page: Page, side: ReturnType<Page["locator"]>) => {
  const box = (await side.boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 200);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + 100 + i * 20, box.y + 200 + i * 6);
  await page.mouse.up();
};

// Present opens straight from the library (Tim, 15 Dec 2026): the ribbon holds everything the old lesson page had.
const ribbonOf = (page: Page) => page.getByRole("complementary", { name: "Present controls" });
const pageWheel = (page: Page) => ribbonOf(page).getByRole("group", { name: "Page" });
/** The lesson card behind the lesson code at the top of the ribbon: Class, Version and Teacher notes. */
async function lessonCard(page: Page) {
  const card = page.getByRole("group", { name: "This lesson" });
  if (!(await card.isVisible())) await ribbonOf(page).locator("button.present-ribbon-code").click();
  await expect(card).toBeVisible();
  return card;
}
async function closeCard(page: Page) {
  const card = page.getByRole("group", { name: "This lesson" });
  if (await card.isVisible()) await ribbonOf(page).locator("button.present-ribbon-code").click();
  await expect(card).toHaveCount(0);
}
async function teach(page: Page, name: string) {
  const card = await lessonCard(page);
  await card.getByPlaceholder("For example 9X").fill(name);
  await card.getByRole("button", { name: "Teach" }).click();
  await expect(card.locator(".present-class-now")).toContainText("Teaching ");
}
async function teaching(page: Page, name: string) {
  await expect((await lessonCard(page)).locator(".present-class-now")).toContainText(`Teaching ${name}`);
  await closeCard(page);
}
/** The page shown: the pressed pill in the middle of the Page wheel. */
const onPage = (page: Page, n: number) => expect(pageWheel(page).locator('button[aria-pressed="true"]')).toHaveAttribute("aria-label", new RegExp(`^Page ${n}\\b`));
const goPage = (page: Page, n: number) => pageWheel(page).getByRole("button", { name: new RegExp(`^Page ${n}$`) }).click();
/** All pages: a tap on the page you're on in the Page wheel. */
async function allPagesCard(page: Page) {
  await pageWheel(page).locator('button[aria-pressed="true"]').click();
  const card = page.getByRole("group", { name: "All pages" });
  await expect(card).toBeVisible();
  return card;
}
/** Present opens with the pen out; these put it out or away whatever it was. */
async function pen(page: Page, out: boolean) {
  const button = ribbonOf(page).getByRole("button", { name: "Annotate" });
  // Present puts the pen out just after it opens (#774 opens it straight from the library): a click read before
  // that lands would put it away again, and a pen read as away before it lands comes out a moment later (release
  // run 51362800682), so look again until the pen stays as asked.
  await expect(async () => {
    if (((await button.getAttribute("aria-pressed")) === "true") !== out) await button.click();
    await expect(button).toHaveAttribute("aria-pressed", String(out), { timeout: 1000 });
    await page.waitForTimeout(500);
    expect(await button.getAttribute("aria-pressed")).toBe(String(out));
  }).toPass({ timeout: 10_000 });
}
/** No ink on a side: with the pen out an empty ink layer is still there. */
const noInk = (layer: ReturnType<Page["locator"]>) => expect.poll(async () => ((await layer.count()) ? await layer.getAttribute("data-strokes") : "0")).toBe("0");
/** The starter on the board: its number pressed down the ribbon. */
const onStarter = (page: Page, n: number) => expect(ribbonOf(page).getByRole("button", { name: `Starter ${n}`, exact: true })).toHaveAttribute("aria-pressed", "true");
const exitPresent = (page: Page) => ribbonOf(page).getByRole("button", { name: "Exit Present" }).click();

test("a library lesson opens straight into Present with its pages, Pupil | Answers, ink, overlays and the fixed Back slot", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7");
  const a704 = page.locator(".library-rows > li").filter({ hasText: "A7.04" });
  await a704.getByRole("link", { name: "Present" }).click();
  await expect(page).toHaveURL(/present=y9-a7-04-lesson-booklet/);
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  const ribbon = ribbonOf(page);
  await expect(present.locator(".present-side")).toHaveCount(3);
  await expect(present.locator(".present-side").first().locator(".qb-canvas-host canvas")).toBeVisible();
  // Straight in (Tim, 15 Dec 2026): no lesson page in between, the navy ribbon at once, the pen tools out.
  await expect(present.getByRole("complementary", { name: "Present settings" })).toHaveCount(0);
  await expect(present.locator(".present-dock")).toHaveCount(0);
  await expect(ribbon.getByRole("button", { name: "Annotate" })).toHaveAttribute("aria-pressed", "true");
  await expect(present.getByRole("toolbar", { name: "Annotation tools (screen only)" })).toBeVisible();
  // The ribbon names the lesson at its top, never the class, and doesn't count the pages.
  await expect(ribbon.locator(".present-ribbon-code")).toHaveText("A7.04");
  await expect(ribbon).not.toContainText(" of 3");
  await onPage(page, 1);
  // Tap the code: the lesson card, with the version list (the current build and the earlier one from the history).
  const card = await lessonCard(page);
  await expect(card.locator(".present-version select option")).toHaveCount(2);
  await closeCard(page);

  // A side really is A4 in shape.
  const first = present.locator(".present-side").first();
  const box = (await first.boundingBox())!;
  expect(box.height / box.width).toBeCloseTo(842 / 595, 2);
  const stage = (await present.locator(".present-stage").boundingBox())!;

  // Pen: one stroke on side 1 stays when the answers copy is swapped in underneath.
  await drawOn(page, first);
  await expect(first.locator("svg.qb-annotations")).toHaveAttribute("data-strokes", "1");
  // All pages, from the page you're on in the wheel: each page a small picture with its ink.
  const pages = await allPagesCard(page);
  const thumb = pages.getByRole("button", { name: "Page 1, has ink" });
  await expect(thumb.locator("canvas.present-thumb-page")).toHaveCount(1);
  await expect(thumb.locator("svg.qb-annotations")).toHaveAttribute("data-strokes", "1");
  await expect(pages.getByRole("button", { name: "Page 2", exact: true }).locator("svg.qb-annotations")).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("present-all-pages.png") });
  await pages.getByRole("button", { name: "Page 1, has ink" }).click();
  await expect(pages).toHaveCount(0);
  await ribbon.getByRole("button", { name: "Show answers" }).click();
  await expect(first.locator(".qb-canvas-host canvas")).toHaveAttribute("aria-label", "Page 1 (answers)");
  // The page itself says the answers are on, not only the pink eye.
  await expect(present.getByRole("status").filter({ hasText: "Answers showing" })).toBeVisible();
  await expect(first.locator("svg.qb-annotations")).toHaveAttribute("data-strokes", "1");
  await page.keyboard.press("Control+z");
  await expect(first.locator("svg.qb-annotations")).toHaveCount(1);
  await expect(first.locator("svg.qb-annotations")).toHaveAttribute("data-strokes", "0");
  await page.keyboard.press("Control+Shift+z");
  await expect(first.locator("svg.qb-annotations")).toHaveAttribute("data-strokes", "1");
  // Escape puts the pen down and never leaves Present.
  await page.keyboard.press("Escape");
  await expect(present.getByRole("toolbar", { name: "Annotation tools (screen only)" })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(present).toBeVisible();
  await ribbon.getByRole("button", { name: "Hide answers" }).click();
  await expect(present.getByText("Answers showing")).toHaveCount(0);
  // A bare A never shows the answers; Shift+A does.
  await page.keyboard.press("a");
  await expect(ribbon.getByRole("button", { name: "Show answers" })).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Shift+A");
  await expect(ribbon.getByRole("button", { name: "Hide answers" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Shift+A");
  await expect(ribbon.getByRole("button", { name: "Show answers" })).toHaveAttribute("aria-pressed", "false");

  // A coloured overlay from ⋯ tints the sides, as in the Question Bank.
  await ribbon.getByRole("button", { name: "More", exact: true }).click();
  const squares = ribbon.getByRole("radiogroup", { name: "Coloured overlay" });
  await squares.getByRole("radio", { name: "Yellow overlay" }).click();
  await expect(first.locator(".qb-coloured-overlay")).toHaveCSS("background-color", "rgb(255, 248, 207)");
  // Tapping the chosen colour again alters it, as with the pens; the Question Bank shares the same colours.
  await squares.getByRole("radio", { name: /^Yellow overlay/ }).click();
  await page.getByRole("dialog", { name: "Yellow overlay settings" }).getByRole("button", { name: "Peach" }).click();
  await expect(first.locator(".qb-coloured-overlay")).toHaveCSS("background-color", "rgb(253, 231, 211)");
  expect(await page.evaluate(() => localStorage.getItem("qb-overlays"))).toBe(JSON.stringify(["#FDE7D3", "#EDF7FB", "#EEF8ED", "#F4EFFB"]));
  await page.keyboard.press("Escape");

  // Zoom from ⋯ keeps a side's shape.
  if (!(await ribbon.getByRole("group", { name: "More" }).isVisible())) await ribbon.getByRole("button", { name: "More", exact: true }).click();
  const zoom = ribbon.getByRole("group", { name: "Zoom" });
  await zoom.getByRole("button", { name: "Zoom in" }).click();
  await expect(zoom.locator(".present-zoom-level")).toHaveText("125%");
  await zoom.getByRole("button", { name: "Fit page" }).click();
  const fitted = (await first.boundingBox())!;
  expect(fitted.height).toBeLessThanOrEqual(stage.height + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1920);

  // The Page wheel: the booklet's real page numbers, the current one in the middle, labelled PAGE; a tap moves at
  // once, the mouse wheel moves once the wheel settles.
  const wheel = pageWheel(page);
  await expect(wheel.locator(".present-wheel-name")).toHaveText("Page");
  await goPage(page, 2);
  await onPage(page, 2);
  await page.screenshot({ path: test.info().outputPath("present.png") });
  const pill = (await wheel.locator('button[aria-pressed="true"]').boundingBox())!;
  await page.mouse.move(pill.x + pill.width / 2, pill.y + pill.height / 2);
  await page.mouse.wheel(0, 100);
  await onPage(page, 3);
  await goPage(page, 1);
  await onPage(page, 1);

  // The fixed Back slot (Tim, 15 Dec 2026): always there, just above the line over Exit, so nothing appears or moves;
  // on a plain page it is a faint outline that does nothing. Exit sits alone at the very bottom.
  const back = ribbon.locator(".present-ribbon-back");
  await expect(back).toHaveClass(/is-idle/);
  await expect(back).toBeDisabled();
  const exitBox = (await ribbon.getByRole("button", { name: "Exit Present" }).boundingBox())!;
  const backBox = (await back.boundingBox())!;
  const eyeBox = (await ribbon.getByRole("button", { name: /^(Show|Hide) answers$/ }).boundingBox())!;
  const barBox = (await ribbon.boundingBox())!;
  expect(backBox.y).toBeGreaterThan(eyeBox.y + eyeBox.height);
  expect(exitBox.y - (backBox.y + backBox.height)).toBeGreaterThan(16);
  expect(barBox.y + barBox.height - (exitBox.y + exitBox.height)).toBeLessThan(20);
  // Folded, the page number stays; a tap on it opens the wheel beside the ribbon.
  await ribbon.getByRole("button", { name: "Fold the ribbon" }).click();
  await ribbon.getByRole("button", { name: /^Page 1\. Choose a page/ }).click();
  await ribbon.getByRole("group", { name: "Lesson and page" }).getByRole("button", { name: "Page 2" }).click();
  await expect(ribbon.getByRole("button", { name: /^Page 2\. Choose a page/ })).toBeVisible();
  await ribbon.getByRole("button", { name: "Show the ribbon" }).click();

  // Exit goes back to the library, as the browser's Back does; Forward opens Present again and Back closes it.
  await exitPresent(page);
  await expect(present).toBeHidden();
  await expect(page).toHaveURL(/\/library\?year=9&unit=A7$/);
  await page.goForward();
  await expect(page.getByRole("region", { name: /^Present A7\.04/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("region", { name: /^Present A7\.04/ })).toBeHidden();
  await expect(page).toHaveURL(/\/library\?year=9&unit=A7$/);
});

test("an earlier build opens from the version list, and a missing booklet says so", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7");
  const a704 = page.locator(".library-rows > li").filter({ hasText: "A7.04" });
  // Earlier copies are listed under the row's version chip (Tim, 14 Dec 2026).
  await a704.locator(".library-ver-chip").click();
  await a704.locator(".library-ver-row").nth(1).getByRole("link", { name: "Present" }).click();
  await expect(page).toHaveURL(/present=y9-a7-04-lesson-booklet&at=/);
  await expect((await lessonCard(page)).locator(".present-version select option:checked")).toContainText("(earlier)");
  await page.goto("/library?year=9&present=gone");
  await expect(page.getByRole("alert")).toHaveText(/no longer in the library/);
});

test("a booklet opens with the teacher's only class in its year, and still asks when there are two", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  // Settings › My classes for this school year: one Year 9 class (9T), two Year 10 classes. A year starts on 1 September.
  const now = new Date(), start = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const year = `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
  await page.addInitScript((y) => {
    if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("mathsdock.myClasses", JSON.stringify([{ code: "9T", year: y }, { code: "10T", year: y }, { code: "10K", year: y }])); }
  }, year);
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  // A few seconds' note says who is being taught; the bar itself never shows the class.
  await expect(present.locator(".present-open-note")).toContainText("Teaching 9T");
  await expect(ribbonOf(page)).not.toContainText("9T");
  await teaching(page, "9T");
  // Still changeable: Change class asks again, with My classes first.
  const card = await lessonCard(page);
  await card.getByRole("button", { name: "Change class" }).click();
  await expect(card).toContainText("Teaching which class?");
  await card.getByRole("group", { name: "My classes" }).getByRole("button", { name: "10K" }).click();
  await teaching(page, "10K");
  // A class chosen by hand is the one this booklet opens with next time.
  await page.waitForTimeout(600);
  await page.reload();
  await teaching(page, "10K");
  // Ink drawn with no class is never moved into a class nobody chose: with a draft on the booklet, Present asks.
  await (await lessonCard(page)).getByRole("button", { name: "Change class" }).click();
  await closeCard(page);
  await drawOn(page, page.locator('.present-side[data-side="1"]'));
  await page.waitForTimeout(600);
  await page.reload();
  await expect(await lessonCard(page)).toContainText("Teaching which class?");
  // With two classes in the year, nothing is assumed.
  await page.evaluate((y) => localStorage.setItem("mathsdock.myClasses", JSON.stringify([{ code: "9T", year: y }, { code: "9K", year: y }])), year);
  await page.goto("/library?year=9&unit=A7&present=y9-a7-03-lesson-booklet");
  // The note stays until a class is chosen, and Choose a class opens the lesson card.
  await expect(page.locator(".present-open-note")).toContainText("Which class?");
  await page.locator(".present-open-note").getByRole("button", { name: "Choose a class" }).click();
  await expect(page.getByRole("group", { name: "This lesson" })).toContainText("Teaching which class?");
});

test("a class keeps its ink and where it stopped, and another class starts clean", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  await expect(await lessonCard(page)).toContainText("Teaching which class?");
  await teach(page, "9 x");
  await teaching(page, "9X");

  const side = (n: number) => present.locator(`.present-side[data-side="${n}"]`);
  await goPage(page, 2);
  await onPage(page, 2);
  await drawOn(page, side(2));
  await expect(side(2).locator("svg.qb-annotations")).toHaveAttribute("data-strokes", "1");
  const card = await lessonCard(page);
  await card.getByRole("button", { name: "⚑ We stopped here" }).click();
  await expect(card.locator(".present-class-now")).toContainText("stopped at page 2");
  await closeCard(page);
  await expect((await allPagesCard(page)).getByRole("button", { name: /^Page 2, has ink, where you stopped/ }).locator(".present-flag")).toHaveCount(1);
  await page.waitForTimeout(600);

  // Next lesson: the class last taught from this booklet opens with it, on the page where it stopped, its ink back.
  await page.reload();
  const again = page.getByRole("region", { name: /^Present A7\.04/ });
  await expect(again.locator(".present-open-note")).toContainText("Teaching 9X · opened where you stopped, page 2");
  await page.screenshot({ path: test.info().outputPath("present-class.png") });
  await onPage(page, 2);
  // The note goes after a few seconds, leaving nothing over the page to catch a tap.
  await expect(again.locator(".present-open-note")).toHaveCount(0, { timeout: 8000 });
  await expect(again.locator('.present-side[data-side="2"] svg.qb-annotations')).toHaveAttribute("data-strokes", "1");

  // Another class has its own (empty) ink.
  await (await lessonCard(page)).getByRole("button", { name: "Change class" }).click();
  await teach(page, "9Y");
  await noInk(again.locator('.present-side[data-side="2"] svg.qb-annotations'));
});

test("a class's ink saved on the site on another computer opens here, and new ink goes back to the site", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const isBuild = (key: string | null) => /^y9-a7-04-lesson-booklet@2026-11-22\.[0-9a-z]+$/.test(key ?? "");
  const fromElsewhere = { schema: 1, sides: { "3": [{ id: "s1", kind: "pen", colour: "#1f2937", size: 3.5, scale: 1, points: [[100, 200], [200, 260]] }] }, stopped: { side: 3, at: "2026-11-27T10:00:00Z", flag: true }, updated: "2026-11-27T10:00:00Z" };
  const puts: { class: string; build: string; record: { sides: Record<string, unknown[]> } }[] = [];
  await page.route("**/api/present/ink**", (route) => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() === "PUT") { puts.push(request.postDataJSON()); return route.fulfill({ contentType: "application/json", body: '{"ok":true}' }); }
    if (url.searchParams.get("build")) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ record: isBuild(url.searchParams.get("build")) && url.searchParams.get("class") === "9X" ? fromElsewhere : null }) });
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ builds: [] }) });
  });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  await teach(page, "9X");
  const card = await lessonCard(page);
  await expect(card.locator(".present-saved")).toContainText("saved on MathsDock for 9X");
  await closeCard(page);
  // Chosen once Present is open, the class still goes to where it stopped.
  await onPage(page, 3);
  await expect((await allPagesCard(page)).getByRole("button", { name: /^Page 3, has ink/ })).toBeVisible();
  await page.getByRole("group", { name: "All pages" }).getByRole("button", { name: "Close" }).click();
  expect(puts).toHaveLength(0);

  await goPage(page, 1);
  await onPage(page, 1);
  await drawOn(page, present.locator('.present-side[data-side="1"]'));
  await expect(present.locator('.present-side[data-side="1"] svg.qb-annotations')).toHaveAttribute("data-strokes", "1");
  await page.waitForTimeout(600);
  // Leaving Present sends what is waiting at once, rather than after the usual few seconds.
  await exitPresent(page);
  await expect.poll(() => puts.length).toBe(1);
  expect(puts[0].class).toBe("9X");
  expect(isBuild(puts[0].build)).toBe(true);
  expect(Object.keys(puts[0].record.sides).sort()).toEqual(["1", "3"]);
});

test("ink drawn before choosing a class goes with the class, and ink drawn just before closing is kept", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7");
  await page.locator(".library-file.is-present").first().click();
  const present = page.getByRole("region", { name: /^Present / });
  const strokes = (n: number) => present.locator(`.present-side[data-side="${n}"] svg.qb-annotations`);
  await drawOn(page, present.locator('.present-side[data-side="1"]'));
  await expect(strokes(1)).toHaveAttribute("data-strokes", "1");
  await teach(page, "10x-Ma");
  await teaching(page, "10XMA");
  await expect(strokes(1)).toHaveAttribute("data-strokes", "1");
  await page.waitForTimeout(600);
  await drawOn(page, present.locator('.present-side[data-side="1"]'));
  await exitPresent(page);
  await expect(present).toHaveCount(0);
  await expect(page).not.toHaveURL(/present=/);
  // Back to the same lesson: it opens on the class, with both strokes.
  await page.locator(".library-file.is-present").first().click();
  await teaching(page, "10XMA");
  await expect(page.locator('.present-side[data-side="1"] svg.qb-annotations')).toHaveAttribute("data-strokes", "2");
});

test("ink written without a class is there when the lesson opens again, and the class taught opens with it", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7");
  await page.locator(".library-file.is-present").first().click();
  const present = page.getByRole("region", { name: /^Present / });
  const strokes = (n: number) => page.locator(`.present-side[data-side="${n}"] svg.qb-annotations`);
  await page.waitForTimeout(600);
  await drawOn(page, present.locator('.present-side[data-side="1"]'));
  await expect(strokes(1)).toHaveAttribute("data-strokes", "1");
  await page.waitForTimeout(600);
  await exitPresent(page);
  await expect(present).toHaveCount(0);
  // Opened again with no class chosen: the ink is back, kept in this browser.
  await page.locator(".library-file.is-present").first().click();
  await expect(page.locator(".present-open-note")).toContainText("Ink stays in this browser until you choose");
  await expect(await lessonCard(page)).toContainText("Without a class, ink is kept in this browser only");
  await expect(strokes(1)).toHaveAttribute("data-strokes", "1");
  // Choosing a class takes the ink with it, and the note goes; next time the lesson opens on that class with its ink.
  await teach(page, "9X");
  await expect(page.locator(".present-open-note")).not.toContainText("Which class?");
  await expect(strokes(1)).toHaveAttribute("data-strokes", "1");
  await page.waitForTimeout(600);
  await exitPresent(page);
  await expect(present).toHaveCount(0);
  await page.reload();
  await page.locator(".library-file.is-present").first().click();
  await teaching(page, "9X");
  await expect(strokes(1)).toHaveAttribute("data-strokes", "1");
  // Change class forgets it: the next opening asks again, with no draft left behind.
  await (await lessonCard(page)).getByRole("button", { name: "Change class" }).click();
  await noInk(strokes(1));
  await exitPresent(page);
  await expect(present).toHaveCount(0);
  await page.reload();
  await page.locator(".library-file.is-present").first().click();
  await expect(page.locator(".present-open-note").getByRole("button", { name: "Choose a class" })).toBeVisible();
  await noInk(strokes(1));
});

test("two teachers sharing a browser never see each other's ink, classes or drafts", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  let email = "a@school.example";
  await page.route("**/api/settings", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(route.request().method() === "PUT" ? { updated: "2026-12-08T09:00:00Z" } : { me: "Teacher", email, settings: null, version: null }) }));
  await open(page, "/library?year=9&unit=A7");
  await page.locator(".library-file.is-present").first().click();
  const present = page.getByRole("region", { name: /^Present / });
  const strokes = (n: number) => page.locator(`.present-side[data-side="${n}"] svg.qb-annotations`);
  await teach(page, "9X");
  await closeCard(page);
  await drawOn(page, present.locator('.present-side[data-side="1"]'));
  await page.waitForTimeout(600);
  await drawOn(page, present.locator('.present-side[data-side="1"]'));
  await exitPresent(page);
  await expect(present).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("present-")).some((k) => k.includes("school.example")))).toBe(false);

  // Another teacher signs in on the same browser: no class is chosen for them, and 9X has none of the first teacher's ink.
  email = "b@school.example";
  await page.reload();
  await page.locator(".library-file.is-present").first().click();
  await expect(page.locator(".present-open-note").getByRole("button", { name: "Choose a class" })).toBeVisible();
  await expect((await lessonCard(page)).locator(".present-recent")).toHaveCount(0);
  await teach(page, "9X");
  await expect(page.locator(".present-saved")).toBeVisible();
  await noInk(strokes(1));
  await exitPresent(page);
  await expect(page.getByRole("region", { name: /^Present / })).toHaveCount(0);

  // The first teacher's ink is still theirs.
  email = "a@school.example";
  await page.reload();
  await page.locator(".library-file.is-present").first().click();
  await teaching(page, "9X");
  await expect(strokes(1)).toHaveAttribute("data-strokes", "2");
});

test("teacher notes from the answers copy show on the pupil copy on screen only, each with its own tick, and T hides them", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  // With the pen away the chips' links are live; the notes and their ticks are in the lesson card.
  await pen(page, false);
  const card = (await lessonCard(page)).locator(".present-notes");
  // A raised power stays a power, never "10 3" (Tim, 16 Dec 2026).
  await expect(card.locator(".present-note-watch")).toHaveText("Watch for 45 x 103");
  await expect(card.locator(".present-note-watch sup")).toHaveText("3");
  await expect(card.locator(".present-note-ask")).toHaveText("Ask which way is the line going?");
  await expect(card.getByRole("link", { name: "NCETM Explain Gradient 4.2 ↗" })).toHaveAttribute("href", "https://www.ncetm.org.uk/test-gradient");
  const side1 = present.locator('.present-side[data-side="1"]');
  // Drawn on the page in the side panel's colours: green NCETM, orange Watch for, grey Ask.
  await expect(side1.locator(".present-page-chip")).toHaveText("NCETM Explain Gradient 4.2");
  await expect(side1.locator(".present-page-chip")).toHaveCSS("background-color", "rgb(220, 252, 231)");
  await expect(side1.locator(".present-page-watch")).toHaveText("Watch for 45 x 103");
  await expect(side1.locator(".present-page-watch sup")).toHaveText("3");
  await expect(side1.locator(".present-page-watch")).toHaveCSS("background-color", "rgb(255, 247, 224)");
  await expect(side1.locator(".present-page-ask")).toHaveText("Ask: which way is the line going?");
  await expect(side1.locator(".present-page-ask")).toHaveCSS("background-color", "rgb(243, 244, 246)");
  // The link lies exactly over its chip.
  const spot = side1.getByRole("link", { name: "Open NCETM Explain Gradient 4.2" });
  await expect(spot).toHaveAttribute("href", "https://www.ncetm.org.uk/test-gradient");
  // Both measured in the same frame, once the page has settled.
  await expect(async () => {
    const boxes = await side1.evaluate((el) => {
      const r = (q: string) => { const b = el.querySelector(q)?.getBoundingClientRect(); return b && { x: b.x, y: b.y, width: b.width, height: b.height }; };
      return { chip: r(".present-page-chip"), spot: r("a.present-link-spot") };
    });
    for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs((boxes.chip?.[k] ?? NaN) - (boxes.spot?.[k] ?? NaN)), `${k} ${JSON.stringify(boxes)}`).toBeLessThan(1);
  }).toPass({ timeout: 10000 });
  await expect(present.locator('.present-side[data-side="2"] .present-page-watch')).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("present-notes.png") });
  // Each kind has its own tick.
  await card.getByRole("checkbox", { name: "Show Ask on the pupil copy" }).uncheck();
  await expect(side1.locator(".present-page-ask")).toHaveCount(0);
  await expect(side1.locator(".present-page-watch")).toHaveCount(1);
  await card.getByRole("checkbox", { name: "Show the NCETM links on the pupil copy" }).uncheck();
  await expect(side1.locator(".present-page-chip")).toHaveCount(0);
  await expect(spot).toHaveCount(0);
  // T turns them all off, then all back on.
  await page.keyboard.press("t");
  await expect(side1.locator(".present-page-watch")).toHaveCount(0);
  await expect(card.getByRole("checkbox", { name: "Show Watch for on the pupil copy" })).not.toBeChecked();
  await page.keyboard.press("t");
  await expect(side1.locator(".present-page-ask")).toHaveCount(1);
  await expect(card.getByRole("checkbox", { name: "Show Ask on the pupil copy" })).toBeChecked();
  // With the pen in hand the chip takes ink, and a small arrow at its end still opens the link.
  await closeCard(page);
  await pen(page, true);
  await expect(side1.locator(".present-link-badge")).toHaveAttribute("href", "https://www.ncetm.org.uk/test-gradient");
  await expect(side1.locator(".present-link-spot")).toHaveCount(0);
  await page.keyboard.press("Escape");
  // The answers copy prints its own notes, so nothing is drawn over it; its chip still opens the link.
  await ribbonOf(page).getByRole("button", { name: "Show answers" }).click();
  await expect(side1.locator(".present-page-chip")).toHaveCount(0);
  await expect(side1.getByRole("link", { name: "Open NCETM Explain Gradient 4.2" })).toBeVisible();
});

test("the lilac feedback icon pins comments on the page and sends them to the lesson's library feedback; N drops a quick note", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const sent = await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  const ribbon = ribbonOf(page);
  // A quiet lilac icon on the slim bar (Tim, 15 Dec 2026): no fill, well above the pen with a line between.
  const icon = ribbon.locator(".present-ribbon-feedback");
  await expect(icon).toHaveAccessibleName("Feedback");
  await expect(icon).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const iconBox = (await icon.boundingBox())!, penBox = (await ribbon.getByRole("button", { name: "Annotate" }).boundingBox())!;
  expect(penBox.y - (iconBox.y + iconBox.height)).toBeGreaterThan(24);
  await expect(ribbon.locator(".present-ribbon-rule.is-quiet")).toHaveCount(1);
  // A tap opens the feedback card ready to pin: the next tap on a page pins a comment there, even with the pen out.
  await icon.click();
  const card = page.getByRole("group", { name: "Feedback" });
  await expect(card).toBeVisible();
  await expect(card.getByRole("button", { name: "Tap a spot on a page…" })).toHaveAttribute("aria-pressed", "true");
  const side1 = present.locator('.present-side[data-side="1"]');
  await expect(side1.locator(".qb-canvas-host canvas")).toBeVisible();
  const box = (await side1.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.2);
  await expect(side1.locator(".present-pin")).toHaveCount(1);
  await expect(side1.locator("svg.qb-annotations")).toHaveAttribute("data-strokes", "0");
  await card.getByPlaceholder("What should change here?").fill("Q3 too hard straight after Q2");
  await page.screenshot({ path: test.info().outputPath("present-feedback.png") });
  // Pins show only while the card is open; the icon keeps a small dot while comments wait to be sent.
  await icon.click();
  await expect(card).toHaveCount(0);
  await expect(side1.locator(".present-pin")).toHaveCount(0);
  await expect(icon).toHaveAccessibleName("Feedback, comments waiting to be sent");
  await expect(icon.locator(".present-ribbon-dot")).toHaveCount(1);
  await icon.click();
  await expect(side1.locator(".present-pin")).toHaveCount(1);
  await card.getByRole("button", { name: "Send 1 comment" }).click();
  await expect(card.getByRole("status")).toHaveText("Sent 1 comment to the library feedback.");
  expect(sent[0]).toMatchObject({ action: "comment", year: 9, unit: "A7", version: "Main", lesson: "A7.04", booklet: null });
  expect(sent[0].text).toMatch(/^From Present \(Main · 22 Nov 2026\):\nPage 1 \(40% across, 20% down\): Q3 too hard straight after Q2$/);
  await expect(side1.locator(".present-pin")).toHaveCount(0);
  await expect(icon.locator(".present-ribbon-dot")).toHaveCount(0);
  await card.getByRole("button", { name: "Close feedback" }).click();
  await expect(card).toHaveCount(0);

  // N drops a quick note while teaching; nothing is asked until Exit, which offers to send it.
  await page.keyboard.press("n");
  await expect(icon.locator(".present-ribbon-dot")).toHaveCount(1);
  await expect(side1.locator(".present-pin")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(present).toBeVisible();
  await exitPresent(page);
  const ask = page.getByRole("alertdialog");
  await expect(ask).toContainText("1 comment not sent yet.");
  await expect(ask.getByRole("button", { name: "Send and exit" })).toBeFocused();
  // Look first opens the card with the note on the page.
  await ask.getByRole("button", { name: "Look first" }).click();
  await expect(card).toBeVisible();
  await expect(side1.locator(".present-pin.is-quick")).toHaveCount(1);
  await exitPresent(page);
  await page.getByRole("alertdialog").getByRole("button", { name: "Send and exit" }).click();
  await expect(present).toHaveCount(0);
  expect(sent[1].text).toMatch(/Page 1 .*flagged during a lesson, no words added$/);
});

test("the pen rail moves by its grip, docks at an edge, is remembered and double-click puts it back", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  await pen(page, true);
  const rail = present.getByRole("toolbar", { name: "Annotation tools (screen only)" });
  const grip = rail.getByRole("button", { name: "Move the pen tools" });
  const drag = async (x: number, y: number) => { const g = (await grip.boundingBox())!; await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(x, y, { steps: 8 }); await page.mouse.up(); };
  await drag(800, 250);
  await expect(rail).toHaveClass(/is-floating/);
  const floated = (await rail.boundingBox())!;
  expect(floated.x).toBeGreaterThan(600);
  expect(floated.x).toBeLessThan(900);
  await page.screenshot({ path: test.info().outputPath("present-rail.png") });
  await page.reload();
  await pen(page, true);
  await expect(rail).toHaveClass(/is-floating/);
  await drag(10, 400);
  await expect(rail).toHaveClass(/is-left/);
  expect((await rail.boundingBox())!.x).toBeLessThan(20);
  await grip.dblclick();
  await expect(rail).not.toHaveClass(/is-left|is-floating/);
  // Along the top or bottom it is one bar, the pop-up opens below or above it, and the Display dock stays clear.
  const frame = (await present.locator(".present-frame").boundingBox())!;
  await drag(900, frame.y + 8);
  await expect(rail).toHaveClass(/is-top/);
  await expect(rail).toHaveAttribute("aria-orientation", "horizontal");
  const bar = (await rail.boundingBox())!;
  expect(bar.width).toBeGreaterThan(bar.height * 4);
  expect(Math.abs(bar.y - frame.y)).toBeLessThan(2);
  // The black pen is already chosen, so one tap opens its pop-up.
  await rail.getByRole("button", { name: /^Black pen/ }).click();
  const menu = (await page.getByRole("dialog", { name: /settings$/ }).boundingBox())!;
  expect(menu.y).toBeGreaterThan(bar.y + bar.height - 1);
  await page.keyboard.press("Escape");
  await page.screenshot({ path: test.info().outputPath("present-rail-top.png") });
  await drag(900, frame.y + frame.height - 8);
  await expect(rail).toHaveClass(/is-bottom/);
  const low = (await rail.boundingBox())!;
  expect(Math.abs(low.y + low.height - (frame.y + frame.height))).toBeLessThan(2);
  await page.screenshot({ path: test.info().outputPath("present-rail-bottom.png") });
  // A tap on the grip leaves it where it is; dragging the bar away floats it where it is let go.
  await grip.click();
  await expect(rail).toHaveClass(/is-bottom/);
  await drag(900, 200);
  await expect(rail).toHaveClass(/is-floating/);
  expect((await rail.boundingBox())!.x).toBeGreaterThan(600);
  // While dragging only an outline moves, and it turns into a band along the side it will dock to as soon as it
  // touches that side; the rail itself stays put until it is let go.
  const g = (await grip.boundingBox())!, before = (await rail.boundingBox())!;
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down();
  await page.mouse.move(900, 240, { steps: 4 });
  const ghost = present.locator(".qb-rail-ghost");
  await expect(ghost).toHaveAttribute("data-place", "floating");
  expect((await rail.boundingBox())!.y).toBeCloseTo(before.y, 0);
  // The outline is the rail's own size, so the cue shows exactly when the tools would touch a side.
  const outline = (await ghost.boundingBox())!;
  expect(Math.abs(outline.width - before.width)).toBeLessThan(2);
  expect(Math.abs(outline.height - before.height)).toBeLessThan(2);
  // Lowest place it can float: one pixel higher still floats; level with the frame's foot it docks at the bottom.
  await page.mouse.move(900, frame.y + frame.height - before.height + (g.y - before.y) + g.height / 2 - 6, { steps: 4 });
  await expect(ghost).toHaveAttribute("data-place", "floating");
  await page.mouse.move(900, frame.y + frame.height - 40, { steps: 6 });
  await expect(ghost).toHaveAttribute("data-place", "bottom");
  await expect(ghost).toHaveClass(/is-docking/);
  await page.mouse.up();
  await expect(ghost).toHaveCount(0);
  await expect(rail).toHaveClass(/is-bottom/);
  await drag(900, 200);
  await expect(rail).toHaveClass(/is-floating/);
  const afloat = (await rail.boundingBox())!;
  expect(afloat.y + afloat.height).toBeLessThanOrEqual(frame.y + frame.height + 1);
  // Closing the pen mid-drag takes the outline with it.
  const g2 = (await grip.boundingBox())!;
  await page.mouse.move(g2.x + g2.width / 2, g2.y + g2.height / 2); await page.mouse.down();
  await page.mouse.move(700, 300, { steps: 4 });
  await expect(ghost).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(rail).toHaveCount(0);
  await expect(ghost).toHaveCount(0);
  await page.mouse.up();
  await present.getByRole("button", { name: "Annotate" }).click();
  await drag(900, frame.y + frame.height - 8);
  await expect(rail).toHaveClass(/is-bottom/);
  await grip.focus();
  await page.keyboard.press("Enter");
  await expect(rail).toHaveClass(/is-left/);
  await page.keyboard.press("Enter");
  await expect(rail).toHaveClass(/is-top/);
  await grip.dblclick();
  await expect(rail).not.toHaveClass(/is-left|is-floating|is-top|is-bottom/);
  // The maths tools come out over the side at printed size.
  await rail.getByRole("button", { name: "Ruler", exact: true }).click();
  const ruler = present.locator('[aria-label="Move the ruler"]');
  await expect(ruler).toBeVisible();
  const scale = Number(await present.locator(".qb-stage").first().getAttribute("data-scale"));
  expect(Math.abs((await ruler.boundingBox())!.width - 162 * scale * 72 / 25.4)).toBeLessThan(3);
  await page.screenshot({ path: test.info().outputPath("present-ruler.png") });
  await rail.getByRole("button", { name: "Tracing paper", exact: true }).click();
  await expect(present.locator(".qb-paper-sheet")).toBeVisible();
});

test("Select chooses ink to move, turn about its centre, resize, undo and delete", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  await pen(page, true);
  const first = present.locator(".present-side").first(), layer = first.locator("svg.qb-annotations");
  await drawOn(page, first);
  await expect(layer).toHaveAttribute("data-strokes", "1");
  const ink = layer.locator(".qb-ink-pen path").first(), side = (await first.boundingBox())!;
  const before = (await ink.boundingBox())!;
  await page.keyboard.press("s");
  await expect(present.getByRole("button", { name: "Select, move, turn and resize ink" })).toHaveAttribute("aria-pressed", "true");
  // Tap the stroke to choose it, then drag it.
  const on = { x: side.x + 200, y: side.y + 230 };
  await page.mouse.click(on.x, on.y);
  await expect(layer.locator(".qb-ink-selection [data-handle=turn]")).toHaveCount(1);
  await page.mouse.move(on.x, on.y); await page.mouse.down(); await page.mouse.move(on.x + 120, on.y + 60, { steps: 6 }); await page.mouse.up();
  const moved = (await ink.boundingBox())!;
  expect(moved.x - before.x).toBeCloseTo(120, -1);
  expect(moved.y - before.y).toBeCloseTo(60, -1);
  await expect(layer).toHaveAttribute("data-strokes", "1");
  // Undo puts it back in one step.
  await page.keyboard.press("Control+z");
  expect(((await ink.boundingBox())!.x)).toBeCloseTo(before.x, 0);
  // Drag a box round it, then turn it a quarter turn by its handle: the readout says so and it stands upright.
  await page.mouse.move(side.x + 60, side.y + 150); await page.mouse.down(); await page.mouse.move(side.x + 360, side.y + 300, { steps: 6 }); await page.mouse.up();
  const turn = (await layer.locator("[data-handle=turn]").boundingBox())!, box = (await layer.locator(".qb-ink-selection > rect").first().boundingBox())!;
  const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 }, t = { x: turn.x + turn.width / 2, y: turn.y + turn.height / 2 };
  await page.mouse.move(t.x, t.y); await page.mouse.down();
  await page.mouse.move(c.x + (c.y - t.y) * 0.98, c.y + 4, { steps: 8 });
  await expect(layer.locator(".qb-ink-selection text")).toHaveText("Turned 90° clockwise");
  await page.mouse.up();
  const turned = (await ink.boundingBox())!;
  expect(Math.abs(turned.width - before.height)).toBeLessThan(4);
  expect(Math.abs(turned.height - before.width)).toBeLessThan(4);
  // Resize from the corner handle keeps the shape.
  const size = (await layer.locator("[data-handle=size]").boundingBox())!;
  await page.mouse.move(size.x + size.width / 2, size.y + size.height / 2); await page.mouse.down();
  const grabbed = { x: size.x + size.width / 2, y: size.y + size.height / 2 };
  await page.mouse.move(grabbed.x + 80, grabbed.y + 80 * (turned.height / turned.width), { steps: 6 }); await page.mouse.up();
  const bigger = (await ink.boundingBox())!;
  expect(bigger.height).toBeGreaterThan(turned.height * 1.1);
  expect(bigger.width / bigger.height).toBeCloseTo(turned.width / turned.height, 1);
  await first.screenshot({ path: test.info().outputPath("present-select.png") });
  // Delete removes the chosen ink.
  await page.keyboard.press("Delete");
  await expect(layer).toHaveAttribute("data-strokes", "0");
  // A press with Select on another page lets go of ink chosen here, so Delete never removes ink out of sight.
  await present.getByRole("toolbar", { name: "Annotation tools (screen only)" }).getByRole("button", { name: /^Black pen/ }).click();
  await drawOn(page, first);
  await expect(layer).toHaveAttribute("data-strokes", "1");
  await page.keyboard.press("s");
  const again = (await first.boundingBox())!;
  await page.mouse.click(again.x + 200, again.y + 230);
  await expect(layer.locator("[data-handle=turn]")).toHaveCount(1);
  const second = present.locator(".present-side").nth(1);
  await second.scrollIntoViewIfNeeded();
  const s2 = (await second.boundingBox())!;
  await page.mouse.click(s2.x + 300, Math.max(s2.y, 0) + 300);
  await page.keyboard.press("Delete");
  await expect(layer).toHaveAttribute("data-strokes", "1");
});

test("the shape tool drops lines, shapes, a ratio table and bracket grids at printed size, ready to move", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  await pen(page, true);
  const rail = present.getByRole("toolbar", { name: "Annotation tools (screen only)" });
  await expect(present.locator(".present-side").first().locator("svg.qb-annotations")).toHaveCount(1);
  await rail.getByRole("button", { name: "Shapes" }).click();
  const menu = page.getByRole("dialog", { name: "Shapes" });
  for (const name of ["Line", "Arrow", "Rectangle", "Circle", "Right-angled triangle", "Isosceles triangle", "Isosceles trapezium", "Arrowhead", "Octagon, 8 sides", "Irregular pentagon, 5 sides", "Ratio table", "Grid for a single bracket", "Grid for double brackets", "Grid for a three-term bracket (3 by 2)"]) await expect(menu.getByRole("button", { name, exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("present-shapes-menu.png") });
  await menu.getByRole("button", { name: "Grid for double brackets", exact: true }).click();
  await expect(menu).toHaveCount(0);
  const layer = present.locator(".present-side").first().locator("svg.qb-annotations");
  // As the Diagram Builder draws it: two lines down, two across, no border, and × in the corner.
  await expect(layer).toHaveAttribute("data-strokes", "6");
  await expect(rail.getByRole("button", { name: "Select, move, turn and resize ink" })).toHaveAttribute("aria-pressed", "true");
  // Printed size, wider than tall: a 15 mm heading column and two 25 mm columns (65 mm) by three 15 mm rows (45 mm).
  const scale = Number(await present.locator(".qb-stage").first().getAttribute("data-scale"));
  const grid = (await layer.locator(".qb-ink-pen").boundingBox())!;
  expect(Math.abs(grid.width - 65 * scale * 72 / 25.4)).toBeLessThan(12); // the ruled lines add their own width
  expect(Math.abs(grid.height - 45 * scale * 72 / 25.4)).toBeLessThan(12);
  await expect(layer.locator("[data-handle=size]")).toHaveCount(1);
  // It moves as one: drag one line and every line goes with it.
  const from = { x: grid.x + grid.width * 15 / 65, y: grid.y + grid.height / 2 + 20 }; // on the heading column's line
  await page.mouse.click(grid.x - 200, grid.y - 100);
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(from.x - 100, from.y + 40, { steps: 5 }); await page.mouse.up();
  const after = (await layer.locator(".qb-ink-pen").boundingBox())!;
  expect(after.x - grid.x).toBeCloseTo(-100, -1);
  expect(after.width).toBeCloseTo(grid.width, 0);
  await page.screenshot({ path: test.info().outputPath("present-shape-grid.png") });
});

test("shapes go down in the line chosen first, black and medium unless changed; the ratio table is drawn as the Diagram Builder draws it", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  await pen(page, true);
  const rail = present.getByRole("toolbar", { name: "Annotation tools (screen only)" });
  const layer = present.locator(".present-side").first().locator("svg.qb-annotations");
  await expect(layer).toHaveCount(1);
  await rail.getByRole("button", { name: "Shapes" }).click();
  const menu = page.getByRole("dialog", { name: "Shapes" });
  await expect(menu.getByRole("group", { name: "Shape line thickness" }).getByRole("button", { name: "Medium" })).toHaveAttribute("aria-pressed", "true");
  await expect(menu.getByRole("group", { name: "Shape line colour" }).locator("[aria-pressed=true]")).toHaveCount(1);
  // The regular polygons say how many sides they have.
  await expect(menu.getByRole("button", { name: "Heptagon, 7 sides" }).locator("text")).toHaveText("7");
  await menu.getByRole("button", { name: "Ratio table", exact: true }).click();
  // Only the inside rules, as the Diagram Builder draws a ratio table: the line under the headings and the one between the columns.
  await expect(layer).toHaveAttribute("data-strokes", "2");
  const first = layer.locator(".qb-ink-pen path").first();
  await expect(first).toHaveAttribute("stroke", "#1b1b1b");
  const medium = Number(await first.getAttribute("stroke-width"));
  expect(medium).toBeCloseTo(0.8 * 72 / 25.4, 2);
  const scale = Number(await present.locator(".qb-stage").first().getAttribute("data-scale"));
  const table = (await layer.locator(".qb-ink-pen").boundingBox())!;
  expect(Math.abs(table.width - 30 * scale * 72 / 25.4)).toBeLessThan(8);
  expect(Math.abs(table.height - 40 * scale * 72 / 25.4)).toBeLessThan(8);
  // A thick red line, chosen before the shape goes down, and remembered for the next one.
  await rail.getByRole("button", { name: "Shapes" }).click();
  await menu.getByRole("group", { name: "Shape line thickness" }).getByRole("button", { name: "Thick", exact: true }).click();
  await menu.getByRole("group", { name: "Shape line colour" }).getByRole("button", { name: "Red", exact: true }).click();
  await menu.getByRole("button", { name: "Square", exact: true }).click();
  await expect(layer).toHaveAttribute("data-strokes", "3");
  const square = layer.locator(".qb-ink-pen path").last();
  expect(Number(await square.getAttribute("stroke-width"))).toBeCloseTo(1.2 * 72 / 25.4, 2);
  await expect(square).toHaveAttribute("stroke", "#e8343a");
  await rail.getByRole("button", { name: "Shapes" }).click();
  await expect(menu.getByRole("group", { name: "Shape line thickness" }).getByRole("button", { name: "Thick", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("a chosen shape has yellow dots that move its corners while it stays the same kind of shape", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  await pen(page, true);
  const rail = present.getByRole("toolbar", { name: "Annotation tools (screen only)" });
  await expect(present.locator(".present-side").first().locator("svg.qb-annotations")).toHaveCount(1);
  await rail.getByRole("button", { name: "Shapes" }).click();
  await page.getByRole("dialog", { name: "Shapes" }).getByRole("button", { name: "Parallelogram", exact: true }).click();
  const layer = present.locator(".present-side").first().locator("svg.qb-annotations");
  const dots = layer.locator("[data-handle=corner]");
  await expect(dots).toHaveCount(4);
  const path = layer.locator(".qb-ink-pen path").first(), before = await path.getAttribute("d");
  const dot = (await dots.nth(0).boundingBox())!, c = { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 };
  await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x - 60, c.y - 30, { steps: 6 }); await page.mouse.up();
  await expect(layer).toHaveAttribute("data-strokes", "1");
  expect(await path.getAttribute("d")).not.toBe(before);
  // Still a parallelogram: opposite sides are the same vector.
  const v = (await path.getAttribute("d"))!.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const p = [0, 1, 2, 3].map(i => [v[2 * i], v[2 * i + 1]]);
  expect(p[1][0] - p[0][0]).toBeCloseTo(p[2][0] - p[3][0], 0);
  expect(p[1][1] - p[0][1]).toBeCloseTo(p[2][1] - p[3][1], 0);
  await page.screenshot({ path: test.info().outputPath("present-shape-corners.png") });
  // One undo puts it back.
  await page.keyboard.press("Control+z");
  await expect.poll(() => path.getAttribute("d")).toBe(before);
});

test("zoomed in, an overview map shows where you are on the page, and ⋯ has zoom and fit controls", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  await expect(present.locator(".present-side").first().locator(".qb-canvas-host canvas")).toHaveCount(1);
  await expect(present.locator(".qb-overview")).toHaveCount(0);
  const ribbon = ribbonOf(page);
  await ribbon.getByRole("button", { name: "More", exact: true }).click();
  const zoom = ribbon.getByRole("group", { name: "Zoom" });
  await zoom.getByRole("button", { name: "Zoom in" }).click();
  await zoom.getByRole("button", { name: "Zoom in" }).click();
  const map = present.getByRole("group", { name: /^Overview map of page/ });
  await expect(map).toBeVisible();
  const box = map.locator(".qb-overview-box");
  await expect.poll(async () => (await box.boundingBox())?.width ?? 0).toBeGreaterThan(10);
  // Clicking the bottom right of the map takes the view there (with ⋯ closed: a click away only closes it).
  await ribbon.getByRole("button", { name: "More", exact: true }).click();
  await expect(ribbon.getByRole("group", { name: "More" })).toHaveCount(0);
  const stage = present.locator(".present-stage");
  const before = await stage.evaluate((el) => [el.scrollLeft, el.scrollTop]);
  const m = (await map.locator(".qb-overview-map").boundingBox())!;
  await page.mouse.click(m.x + m.width - 4, m.y + m.height - 4);
  const after = await stage.evaluate((el) => [el.scrollLeft, el.scrollTop]);
  expect(after[1]).toBeGreaterThan(before[1]);
  await page.screenshot({ path: test.info().outputPath("present-overview.png") });
  // ⋯ keeps the zoom: in, out, back to fit, Fit width and Fit page.
  if (!(await ribbon.getByRole("group", { name: "More" }).isVisible())) await ribbon.getByRole("button", { name: "More", exact: true }).click();
  const dock = ribbon.getByRole("group", { name: "Zoom" });
  await expect(dock.getByRole("button", { name: /^Zoom \d+%/ })).toBeVisible();
  await dock.getByRole("button", { name: /^Zoom \d+%/ }).click();
  await expect(dock.getByRole("button", { name: "Zoom 100%. Back to fit" })).toBeVisible();
  await expect(present.locator(".qb-overview")).toHaveCount(0);
  await dock.getByRole("button", { name: "Fit page" }).click();
  await expect(dock.getByRole("button", { name: "Fit page" })).toHaveAttribute("aria-pressed", "true");
  await dock.getByRole("button", { name: "Zoom in" }).click();
  await expect(present.getByRole("group", { name: /^Overview map of page/ })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("present-zoom.png") });
});

test("folding or opening the Present ribbon, or zooming, keeps the same spot of the same side in view", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  await expect(present.locator(".present-side").first().locator(".qb-canvas-host canvas")).toHaveCount(1);
  const ribbon = present.getByRole("complementary", { name: "Present controls" });
  const stage = present.locator(".present-stage");
  // The side under the middle of the stage, and how far down it the middle is.
  const spot = () => stage.evaluate((el) => {
    const s = el.getBoundingClientRect(), middle = s.top + el.clientHeight / 2;
    for (const p of el.querySelectorAll<HTMLElement>("[data-side]")) { const r = p.getBoundingClientRect(); if (middle >= r.top && middle <= r.bottom) return { side: p.dataset.side, at: (middle - r.top) / r.height }; }
    return { side: "gap", at: 0 };
  });
  await page.waitForTimeout(600); // Past the settle after opening.
  await stage.evaluate((el) => { const p = el.querySelector<HTMLElement>('[data-side="2"]')!; el.scrollTop = p.offsetTop + p.offsetHeight * 0.4 - el.clientHeight / 2; });
  await expect.poll(async () => (await spot()).side).toBe("2");
  const start = await spot();
  const width = await stage.evaluate((el) => el.querySelector<HTMLElement>('[data-side="2"]')!.offsetWidth);
  const same = async () => { const now = await spot(); expect(now.side).toBe(start.side); expect(Math.abs(now.at - start.at)).toBeLessThan(0.02); };
  await ribbon.getByRole("button", { name: "Fold the ribbon" }).click();
  await expect.poll(() => stage.evaluate((el) => el.querySelector<HTMLElement>('[data-side="2"]')!.offsetWidth)).not.toBe(width);
  await same();
  await ribbon.getByRole("button", { name: "Show the ribbon" }).click();
  await expect.poll(() => stage.evaluate((el) => el.querySelector<HTMLElement>('[data-side="2"]')!.offsetWidth)).toBe(width);
  await same();
  await ribbon.getByRole("button", { name: "More", exact: true }).click();
  await ribbon.getByRole("group", { name: "Zoom" }).getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(() => stage.evaluate((el) => el.querySelector<HTMLElement>('[data-side="2"]')!.offsetWidth)).toBeGreaterThan(width);
  await same();
});

test("a silent starter run shows its board copy, opens the class on its starter, and L and S move between it and the lesson", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const list = JSON.parse(fixture);
  const file = (role: string, tag: string) => ({ role, format: "pdf", name: `y9-run-2-silent-starters_${role}.pdf`, bytes: 1000, href: `library-data/files/${tag.repeat(64)}/y9-run-2-silent-starters_${role}.pdf` });
  list.resources.push({ id: "y9-run-2-silent-starters", year: 9, unit: "ONEOFFS", type: "one-off", title: "Run 2 silent starters", version: "Main", status: "waiting", updated: "2026-11-29", kept: true, starter: true, classes: ["9X"], history: [], files: [file("pupil", "c"), file("board", "d")] });
  const asked: string[] = [];
  await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
  await page.route("**/library-data/files/**", (route) => { asked.push(route.request().url()); return route.fulfill({ contentType: "application/pdf", body: pdf("Page", 6) }); });
  await page.route("**/api/library/feedback", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false }) }));

  // The class has the lesson open at page 2 first.
  await page.goto("/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const lesson = page.getByRole("region", { name: /^Present A7\.04/ });
  await teach(page, "9X");
  await closeCard(page);
  await goPage(page, 2);
  await onPage(page, 2);
  await expect(lesson.getByRole("button", { name: /^Starter/ })).toHaveCount(0);
  await page.waitForTimeout(600);

  // Next lesson: the starter run first. It shows the board copy and downloads the print copy.
  await page.goto("/library?year=9&present=y9-run-2-silent-starters");
  const starter = page.getByRole("region", { name: /^Present Run 2 silent starters/ });
  await expect(starter).toBeVisible();
  await expect(ribbonOf(page).locator(".present-ribbon-code")).toHaveText("Starters");
  await (await lessonCard(page)).locator(".present-recent").getByRole("button", { name: "9X" }).click();
  await closeCard(page);
  await onStarter(page, 1);
  expect(asked.some((u) => u.includes("_board.pdf"))).toBe(true);
  expect(asked.some((u) => u.includes("silent-starters_pupil.pdf"))).toBe(false);
  await page.screenshot({ path: test.info().outputPath("present-starter.png") });

  // L goes to the lesson where the class stopped, in the same window and class; S comes back to the same starter.
  await expect(ribbonOf(page).getByRole("button", { name: "Go to the lesson" })).toHaveAttribute("title", "Lesson: A7.04 Find the gradient of a straight line (negative) · L");
  // With the pen out L and S are pen keys, so these need the pen away (as T does).
  await pen(page, false);
  await page.keyboard.press("l");
  await expect(page).toHaveURL(/present=y9-a7-04-lesson-booklet/);
  const back = page.getByRole("region", { name: /^Present A7\.04/ });
  await expect(back).toBeVisible();
  await onPage(page, 2);
  await teaching(page, "9X");
  await pen(page, false);
  await page.keyboard.press("s");
  await expect(page).toHaveURL(/present=y9-run-2-silent-starters/);
  const again = page.getByRole("region", { name: /^Present Run 2/ });
  await expect(again).toBeVisible();
  await onStarter(page, 1);

  // The run is rebuilt with a new starter (a new build): the class carries on from its place, with no "older build" prompt.
  await ribbonOf(page).getByRole("button", { name: "Starter 3", exact: true }).click();
  await onStarter(page, 3);
  await page.waitForTimeout(600);
  const run = list.resources.find((r: { id: string }) => r.id === "y9-run-2-silent-starters");
  run.updated = "2026-11-30"; run.files = [file("pupil", "e"), file("board", "f")];
  await page.reload();
  const rebuilt = page.getByRole("region", { name: /^Present Run 2/ });
  await expect(rebuilt).toBeVisible();
  await onStarter(page, 3);
  const card = await lessonCard(page);
  await expect(card.locator(".present-class-now")).toContainText("Teaching 9X");
  await expect(card.locator(".present-warning")).toHaveCount(0);
});

test("My classes in the library: each class's starter for today and booklet place, one tap into Present (Tim, 15 Dec 2026)", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const now = new Date(), start = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const year = `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
  await page.addInitScript((y) => {
    if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("mathsdock.myClasses", JSON.stringify([{ code: "9X", year: y }, { code: "9K", year: y }])); }
  }, year);
  const list = JSON.parse(fixture);
  const file = (role: string, tag: string) => ({ role, format: "pdf", name: `y9-run-2-silent-starters_${role}.pdf`, bytes: 1000, href: `library-data/files/${tag.repeat(64)}/y9-run-2-silent-starters_${role}.pdf` });
  list.resources.push({ id: "y9-run-2-silent-starters", year: 9, unit: "ONEOFFS", type: "one-off", title: "Run 2 silent starters", topic: "Straight lines", version: "Main", status: "waiting", updated: "2026-11-29", kept: true, starter: true, classes: ["9X"], history: [], files: [file("pupil", "c"), file("board", "d")] });
  await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
  await page.route("**/library-data/files/**", (route) => route.fulfill({ contentType: "application/pdf", body: pdf("Page", 6) }));
  await page.route("**/api/library/feedback", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false }) }));

  // Before any lesson in Present: both classes, with nothing taught yet, in the Table, above the search (round 4).
  await page.goto("/library?year=9");
  const strip = page.getByRole("region", { name: "My classes" });
  expect((await strip.boundingBox())!.y).toBeLessThan((await page.locator(".library-controls").boundingBox())!.y);
  await expect(strip.getByRole("button", { name: "Table" })).toHaveAttribute("aria-pressed", "true");
  await expect(strip.locator(".my-classes-row")).toHaveCount(2);
  await expect(strip.locator(".my-classes-row").first()).toContainText("No starter run yet");
  await expect(strip.locator(".my-classes-row").first()).toContainText("Not shown in Present yet");

  // 9X has its starter, then the lesson to side 2 of 6.
  await page.goto("/library?year=9&present=y9-run-2-silent-starters");
  const starter = page.getByRole("region", { name: /^Present Run 2 silent starters/ });
  await expect(starter).toBeVisible();
  await teach(page, "9X");
  await closeCard(page);
  await onStarter(page, 1);
  await page.waitForTimeout(600);
  await page.goto("/library?year=9&present=y9-a7-04-lesson-booklet");
  const lesson = page.getByRole("region", { name: /^Present A7\.04/ });
  await expect(lesson).toBeVisible();
  await (await lessonCard(page)).getByRole("group", { name: "My classes" }).getByRole("button", { name: "9X" }).click();
  await teaching(page, "9X");
  await goPage(page, 2);
  await onPage(page, 2);
  await page.waitForTimeout(600);
  await exitPresent(page);

  // The row says where 9X is up to, each button beside what it opens, and the A7 unit has a blue chip; 9K is untouched.
  const row = strip.locator(".my-classes-row").filter({ hasText: "9X" });
  await expect(row.locator(".my-classes-class")).toContainText("Taught today");
  await expect(row.locator(".my-classes-cell").nth(0)).toContainText("Straight lines · today starter 1");
  await expect(row.getByRole("button", { name: "Open starter 1" })).toHaveClass(/is-today/);
  await expect(row.locator(".my-classes-cell").nth(1)).toContainText("A7.04");
  await expect(row.locator(".my-classes-cell").nth(1)).toContainText("side 2 of 6");
  await expect(row.locator(".my-classes-cell").nth(1).getByRole("button", { name: "Next: A7.05" })).toBeVisible();
  const a7 = page.getByRole("region", { name: "Year 9 units" }).locator(".library-unit").filter({ has: page.locator(".library-unit-code", { hasText: /^A7$/ }) });
  await expect(a7.locator(".library-class-chip.is-mine")).toHaveText(["9X · A7.04, side 2"]);
  await expect(strip.locator(".my-classes-row").filter({ hasText: "9K" })).toContainText("Not shown in Present yet");
  // The booklet's PDF menu: the lesson's pupil and answers files, then a link to the lesson in its unit.
  await row.locator("summary", { hasText: "PDF" }).nth(1).click();
  await expect(row.getByRole("link", { name: "A7.04 PDF", exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: "Go to A7.04 in A7 ›" })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("my-classes-table.png") });
  await row.locator("summary", { hasText: "PDF" }).nth(1).click();

  // Present beside the starter opens today's starter for 9X; a number opens that exact starter; Present beside the
  // lesson opens it where it stopped; Next opens A7.05 for 9X.
  await row.getByRole("button", { name: "Present starter 1 for 9X" }).click();
  const again = page.getByRole("region", { name: /^Present Run 2 silent starters/ });
  await expect(again).toBeVisible();
  await onStarter(page, 1);
  await teaching(page, "9X");
  await exitPresent(page);
  await row.getByRole("button", { name: "Open starter 3" }).click();
  const third = page.getByRole("region", { name: /^Present Run 2 silent starters/ });
  await expect(third).toBeVisible();
  await onStarter(page, 3);
  await exitPresent(page);
  await row.getByRole("button", { name: "Present A7.04 for 9X" }).click();
  const carry = page.getByRole("region", { name: /^Present A7\.04/ });
  await expect(carry).toBeVisible();
  await onPage(page, 2);
  await teaching(page, "9X");
  await exitPresent(page);
  await row.getByRole("button", { name: "Next: A7.05" }).click();
  const next = page.getByRole("region", { name: /^Present A7\.05/ });
  await expect(next).toBeVisible();
  await onPage(page, 1);
  await teaching(page, "9X");
  await exitPresent(page);

  // Class tabs: one class at a time, the selected tab filled navy, the PDFs as buttons; the choice is kept.
  await strip.getByRole("button", { name: "Class tabs" }).click();
  await expect(strip.locator(".my-classes-rows")).toHaveCount(0);
  await strip.getByRole("group", { name: "Class" }).getByRole("button", { name: "9X" }).click();
  await expect(strip.getByRole("group", { name: "Class" }).getByRole("button", { name: "9X" })).toHaveAttribute("aria-pressed", "true");
  const panel = strip.locator(".my-classes-panel");
  await expect(panel).toContainText("Silent starter");
  // Opening A7.05 without teaching from it leaves 9X's place on A7.04; the whole unit booklet's PDFs follow the lesson's.
  await expect(panel.getByRole("link", { name: "A7.04 PDF", exact: true })).toBeVisible();
  await expect(panel.getByRole("link", { name: "Whole booklet Part 1 PDF", exact: true })).toBeVisible();
  await expect(panel.getByRole("button", { name: /^All 6 PDF/ })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("my-classes-tabs.png") });
  await page.reload();
  await expect(page.getByRole("region", { name: "My classes" }).getByRole("button", { name: "Class tabs" })).toHaveAttribute("aria-pressed", "true");

  // It folds away to one line, and stays folded.
  await page.getByRole("region", { name: "My classes" }).getByRole("button", { name: "Fold away" }).click();
  await expect(page.locator(".my-classes-panel")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("region", { name: "My classes" }).getByRole("button", { name: "Show 2 classes" })).toBeVisible();
});

test("Present shows a starter run as the starter board: card fitted to the screen, the navy strip, no dock, and the strip folds away", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const list = JSON.parse(fixture);
  const file = (role: string, tag: string) => ({ role, format: "pdf", name: `y9-run-3-silent-starters_${role}.pdf`, bytes: 1000, href: `library-data/files/${tag.repeat(64)}/y9-run-3-silent-starters_${role}.pdf` });
  list.resources.push({ id: "y9-run-3-silent-starters", year: 9, unit: "ONEOFFS", type: "one-off", title: "Run 3 silent starters", topic: "Straight lines", starters: [4, 5, 6], version: "Main", status: "waiting", updated: "2026-11-30", kept: true, starter: true, history: [], files: [file("pupil", "c"), file("board", "d")] });
  await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
  // A5 landscape board pages, one card a page, as the real board copies.
  await page.route("**/library-data/files/**", (route) => route.fulfill({ contentType: "application/pdf", body: pdf("Starter", 3, [595, 420]) }));
  await page.route("**/api/library/feedback", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false }) }));
  // Opened from the library row's number 5: page 2 of the file.
  await page.goto("/library?year=9&present=y9-run-3-silent-starters&page=2");
  const present = page.getByRole("region", { name: /^Present Run 3 silent starters/ });
  await teach(page, "9X");
  await closeCard(page);
  const strip = present.getByRole("complementary", { name: "Present controls" });
  await expect(strip).toBeVisible();
  await expect(present.locator(".present-dock")).toHaveCount(0);
  // One starter at a time, no scrolling; pupils see the clock and the numbers 1 to 6 down the ribbon.
  await expect(present.locator(".present-side:visible")).toHaveCount(1);
  await expect(strip.getByRole("button", { name: "Starter 5" })).toHaveAttribute("aria-pressed", "true");
  await expect(strip.getByRole("button", { name: /^Timer 5:00/ })).toBeVisible();
  const n4 = (await strip.getByRole("button", { name: "Starter 4" }).boundingBox())!, n5 = (await strip.getByRole("button", { name: "Starter 5" }).boundingBox())!;
  expect(n5.y).toBeGreaterThan(n4.y);
  // The card fills the height: within a few per cent of the screen, and the ribbon beside it, not over it.
  const side = present.locator(".present-side").nth(1);
  const card = (await side.boundingBox())!, bar = (await strip.boundingBox())!;
  expect(card.height).toBeGreaterThan(1080 * 0.9);
  expect(card.x + card.width).toBeLessThanOrEqual(bar.x + 1);
  await page.screenshot({ path: test.info().outputPath("present-starter-board.png") });
  // The ribbon shows only the time; tapping it opens the clock card beside the ribbon (Tim, 6 Dec 2026), with quick
  // lengths, ± a minute, Timer | Stopwatch, Start and Reset. The ribbon keeps its width, its right-hand buttons stay put.
  const width = bar.width;
  const eye = (await strip.getByRole("button", { name: "Show answers" }).boundingBox())!;
  await strip.getByRole("button", { name: /^Timer 5:00/ }).click();
  const clockCard = strip.getByRole("group", { name: "Clock" });
  await expect(clockCard.getByRole("button", { name: "5 min" })).toHaveAttribute("aria-pressed", "true");
  await clockCard.getByRole("button", { name: "10 min" }).click();
  await clockCard.getByRole("button", { name: "+ 1 min" }).click();
  await clockCard.getByRole("button", { name: "+ 1 min" }).click();
  await expect(strip.getByRole("button", { name: /^Timer 12:00/ })).toBeVisible();
  expect((await strip.boundingBox())!.width).toBeCloseTo(width, 0);
  await page.screenshot({ path: test.info().outputPath("present-starter-board-setting.png") });
  await clockCard.getByRole("button", { name: "Stopwatch" }).click();
  await expect(strip.getByRole("button", { name: /^Stopwatch 0:00/ })).toBeVisible();
  await expect(clockCard.getByRole("button", { name: "+ 1 min" })).toHaveCount(0);
  await clockCard.getByRole("button", { name: "Timer" }).click();
  await expect(strip.getByRole("button", { name: /^Timer 12:00/ })).toBeVisible();
  // The clock runs on space, or Start in the card.
  await page.keyboard.press(" ");
  await expect(clockCard.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  // ± a minute changes a running timer in place and keeps it running (Tim, 8 Dec 2026).
  await expect(strip.getByRole("button", { name: /^Timer 11:5\d/ })).toBeVisible();
  await clockCard.getByRole("button", { name: "+ 1 min" }).click();
  await expect(strip.getByRole("button", { name: /^Timer 12:5\d/ })).toBeVisible();
  await expect(clockCard.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await clockCard.getByRole("button", { name: "− 1 min" }).click();
  await expect(strip.getByRole("button", { name: /^Timer 11:[45]\d/ })).toBeVisible();
  await expect(clockCard.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  // A tap anywhere else closes the card; the numbers change starter.
  await strip.getByRole("button", { name: "Starter 6" }).click();
  await expect(clockCard).toHaveCount(0);
  await expect(present.locator('.present-side[data-side="3"]')).toBeVisible();
  await expect(present.locator(".present-side:visible")).toHaveCount(1);
  // A clicked ribbon button keeps no focus, so Space pauses the clock rather than pressing that button again.
  await page.keyboard.press(" ");
  await strip.getByRole("button", { name: /^Timer \d+:\d+\. Set the clock/ }).click();
  await expect(clockCard.getByRole("button", { name: "Start", exact: true })).toBeVisible();
  // A big clock on the board: one clock only, moved by its dots, tapped to set, taken off by its cross.
  await clockCard.getByRole("button", { name: "Put a big clock on the board" }).click();
  const board = present.locator(".present-board-clock");
  await expect(board).toBeVisible();
  await expect(strip.locator(".present-ribbon-clock")).toHaveCount(0);
  await expect(strip.getByRole("button", { name: "Clock on the board" })).toBeVisible();
  await page.mouse.click(card.x + card.width / 2, card.y + card.height / 2);
  await expect(clockCard).toHaveCount(0);
  const before = (await board.boundingBox())!, grip = (await board.getByRole("button", { name: "Move the clock" }).boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + 300, grip.y + 200, { steps: 5 });
  await page.mouse.up();
  const after = (await board.boundingBox())!;
  expect(after.x - before.x).toBeGreaterThan(250);
  expect(after.y - before.y).toBeGreaterThan(100);
  expect(await page.evaluate(() => localStorage.getItem("present-board-clock"))).toContain(`"x":${Math.round(after.x)}`);
  await page.screenshot({ path: test.info().outputPath("present-starter-board-clock.png") });
  await board.getByRole("button", { name: /^Timer \d+:\d+\. Set the clock/ }).click();
  await expect(clockCard).toBeVisible();
  await board.getByRole("button", { name: "Take the clock off the board" }).click();
  await expect(board).toHaveCount(0);
  await expect(strip.locator(".present-ribbon-clock")).toHaveCount(1);
  // Esc closes the card first, leaving the pen and Present as they were.
  await strip.locator(".present-ribbon-clock").click();
  await expect(clockCard).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(clockCard).toHaveCount(0);
  await expect(strip.getByRole("button", { name: "Annotate" })).toHaveAttribute("aria-pressed", "true");
  await expect(strip.getByRole("button", { name: "Starter 6" })).toHaveAttribute("aria-pressed", "true");
  // ⋯ opens the tray beside the ribbon: the overlays and print. A click anywhere else closes it.
  await strip.getByRole("button", { name: "More", exact: true }).click();
  const tray = strip.getByRole("group", { name: "More" });
  await expect(tray.getByRole("button", { name: /Print, twice on A4/ })).toBeVisible();
  await expect(tray.getByRole("radiogroup", { name: "Coloured overlay" })).toBeVisible();
  expect((await strip.boundingBox())!.width).toBeCloseTo(width, 0);
  await page.screenshot({ path: test.info().outputPath("present-starter-board-tray.png") });
  await strip.getByRole("button", { name: "Starter 5" }).click();
  await expect(tray).toHaveCount(0);
  await strip.getByRole("button", { name: "More", exact: true }).click();
  const inked = await present.locator(".present-side:visible svg.qb-annotations").getAttribute("data-strokes");
  await page.mouse.click(card.x + card.width / 2, card.y + 40);
  await expect(tray).toHaveCount(0);
  // The click that closed the tray leaves no ink on the page.
  await expect(present.locator(".present-side:visible svg.qb-annotations")).toHaveAttribute("data-strokes", inked ?? "0");
  // Folding leaves the right-hand column with the clock and the starter; Show answers stays where it was.
  await strip.getByRole("button", { name: "Fold the ribbon" }).click();
  expect((await strip.boundingBox())!.width).toBeLessThan(70);
  await expect(strip.getByLabel("Starter 5")).toHaveText("5");
  const folded = (await strip.getByRole("button", { name: "Show answers" }).boundingBox())!;
  expect(Math.abs(folded.x - eye.x)).toBeLessThan(2);
  expect(Math.abs(folded.y - eye.y)).toBeLessThan(2);
  await page.screenshot({ path: test.info().outputPath("present-starter-board-folded.png") });
  await strip.getByRole("button", { name: "Show the ribbon" }).click();
  await strip.getByRole("button", { name: "Exit Present" }).click();
  await expect(strip).toHaveCount(0);
});

test.describe("Present on a touch screen", () => {
  test.use({ hasTouch: true });
  test("one finger scrolls and two pinch with the pen closed; with the pen up, two fingers scroll and pinch, one finger draws and the eraser shows under it", async ({ page, context }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
    const present = page.getByRole("region", { name: /^Present A7\.04/ });
    const stage = present.locator(".present-stage");
    await expect(present.locator(".present-side").first().locator(".qb-canvas-host canvas")).toHaveCount(1);
    await pen(page, false);
    const cdp = await context.newCDPSession(page);
    const box = (await stage.boundingBox())!;
    const x = box.x + box.width / 2, y = box.y + box.height * 0.7;
    // A flick glides on (momentum), so each swipe waits for the booklet to come to rest.
    const rest = () => expect.poll(async () => { const a = await stage.evaluate(e => e.scrollTop); await page.waitForTimeout(100); return a === await stage.evaluate(e => e.scrollTop); }).toBe(true);
    const swipe = async (fingers: number) => {
      await rest();
      await stage.evaluate(e => { e.scrollTop = 0; });
      const at = (dy: number) => Array.from({ length: fingers }, (_, i) => ({ x: x + i * 80, y: y - dy, id: i }));
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0).slice(0, 1) });
      if (fingers > 1) await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
      for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i * 30) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(300);
      await rest();
      return stage.evaluate(e => e.scrollTop);
    };
    expect(await swipe(1)).toBeGreaterThan(200);
    // Two fingers pinch to zoom, with the pen closed and with it up.
    const zoom = () => stage.getAttribute("data-scale").then(Number);
    const pinch = async (outward: boolean) => {
      const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 }, gap = (i: number) => outward ? 40 + i * 8 : 120 - i * 8;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: c.x - gap(0), y: c.y, id: 0 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: c.x - gap(0), y: c.y, id: 0 }, { x: c.x + gap(0), y: c.y, id: 1 }] });
      for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: c.x - gap(i), y: c.y, id: 0 }, { x: c.x + gap(i), y: c.y, id: 1 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(300);
    };
    const fit = await zoom();
    await pinch(true);
    const wide = await zoom();
    expect(wide).toBeGreaterThan(fit * 1.5);
    await pinch(false);
    expect(await zoom()).toBeLessThan(wide * 0.7);
    await pen(page, true);
    const before = await zoom();
    await pinch(true);
    expect(await zoom()).toBeGreaterThan(before * 1.5);
    await pinch(false);
    const layer = present.locator(".present-side").first().locator("svg.qb-annotations");
    // Two fingers scroll the booklet and leave no ink.
    expect(await swipe(2)).toBeGreaterThan(200);
    await expect(layer).toHaveAttribute("data-strokes", "0");
    // One finger still draws.
    expect(await swipe(1)).toBeLessThan(5);
    await expect(layer).toHaveAttribute("data-strokes", "1");
    // A finger shows no pointer, so the eraser is drawn under it while it rubs out, and goes when it lifts.
    await page.keyboard.press("e");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y - 150 }] });
    for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - 150 + i * 20 }] });
    await expect(layer.locator(".qb-eraser-mark")).toHaveCount(1);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(layer.locator(".qb-eraser-mark")).toHaveCount(0);
    await expect(layer).toHaveAttribute("data-strokes", "0");
  });

  test("a two-finger flick keeps the booklet gliding, a held stop does not, and a touch stops the glide", async ({ page, context }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
    const present = page.getByRole("region", { name: /^Present A7\.04/ });
    const stage = present.locator(".present-stage");
    await expect(present.locator(".present-side").first().locator(".qb-canvas-host canvas")).toHaveCount(1);
    const cdp = await context.newCDPSession(page);
    const box = (await stage.boundingBox())!;
    const x = box.x + box.width / 2, y = box.y + box.height * 0.7;
    const top = () => stage.evaluate(e => e.scrollTop);
    const at = (dy: number) => [0, 1].map(i => ({ x: x + i * 80, y: y - dy, id: i }));
    const flick = async (holdMs: number) => {
      await stage.evaluate(e => { e.scrollTop = 0; });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
      for (let i = 1; i <= 6; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i * 25) }); await page.waitForTimeout(16); }
      if (holdMs) await page.waitForTimeout(holdMs);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      return top();
    };
    await pen(page, true);
    const lifted = await flick(0);
    await page.waitForTimeout(150);
    const gliding = await top();
    expect(gliding).toBeGreaterThan(lifted + 20);
    // A finger touching down stops the glide where it is.
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 5 }] });
    const caught = await top();
    await page.waitForTimeout(300);
    expect(Math.abs((await top()) - caught)).toBeLessThan(2);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    // Fingers held still before lifting do not glide.
    const held = await flick(250);
    await page.waitForTimeout(400);
    expect(Math.abs((await top()) - held)).toBeLessThan(2);
    // With the pen closed, a two-finger flick glides too.
    await pen(page, false);
    const closed = await flick(0);
    await page.waitForTimeout(150);
    expect(await top()).toBeGreaterThan(closed + 20);
  });
});


test("a live tool chip opens the Live board over the lesson in Present, with the question beside it; the ribbon's Back returns", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  const side3 = present.locator('.present-side[data-side="3"]');
  await side3.scrollIntoViewIfNeeded();
  // Blue, and shown even with the NCETM links ticked off.
  await expect(side3.locator(".present-page-chip.is-live")).toHaveText("Live tool y = 2x + 1");
  await side3.getByRole("button", { name: "Open Live tool y = 2x + 1" }).click();
  const live = present.getByRole("region", { name: /^Live tool/ });
  // The ribbon names the lesson, and Back lights up in its fixed slot just above the line over Exit (Tim, 15 Dec 2026).
  const ribbon = present.getByRole("complementary", { name: "Present controls" });
  await expect(ribbon.locator(".present-ribbon-code")).toHaveText("A7.04");
  const back = ribbon.getByRole("button", { name: "Back to page 3" });
  await expect(back).not.toHaveClass(/is-idle/);
  const exitBox = (await ribbon.getByRole("button", { name: "Exit Present" }).boundingBox())!, backBox = (await back.boundingBox())!;
  const eyeBox = (await ribbon.getByRole("button", { name: /^(Show|Hide) answers$/ }).boundingBox())!;
  expect(backBox.y).toBeGreaterThan(eyeBox.y + eyeBox.height);
  expect(exitBox.y).toBeGreaterThan(backBox.y + backBox.height);
  // The wheels rest while the board is open; the board has no heading, Colour button or exit of its own.
  await expect(ribbon.getByRole("group", { name: "Page" })).toHaveCount(0);
  await expect(live.locator(".present-model-head")).toHaveCount(0);
  await expect(live.getByRole("button", { name: /^Colour|^Back to/ })).toHaveCount(0);
  // The printed question beside the tool, and the tool with no settings showing until Set up.
  await expect(live.locator(".live-question-crop canvas")).toHaveCount(1);
  await expect(live.locator(".live-graph-table td")).toHaveCount(12);
  await expect(live.getByRole("slider")).toHaveCount(0);
  await live.getByRole("button", { name: "Set up" }).click();
  await expect(live.getByRole("slider")).toHaveCount(2);
  await live.locator(".present-model-card-head h3").first().click();
  await expect(live.getByRole("slider")).toHaveCount(0);
  // One step at a time, with Back; the arrow keys step too.
  await live.getByRole("button", { name: "Next value" }).click();
  await expect(live.getByRole("button", { name: "y is −3 when x is −2" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(live.getByRole("button", { name: "y is −1 when x is −1" })).toBeVisible();
  await live.getByRole("button", { name: "Step back", exact: true }).click();
  await expect(live.getByRole("button", { name: "Fill in y when x is −1" })).toBeVisible();
  await back.click();
  await expect(live).toHaveCount(0);
  await expect(ribbon.getByRole("group", { name: "Page" })).toBeVisible();
  // Back stays where it was, faint again: nothing appears, disappears or moves.
  const idle = ribbon.locator(".present-ribbon-back");
  await expect(idle).toHaveClass(/is-idle/);
  expect(Math.abs((await idle.boundingBox())!.y - backBox.y)).toBeLessThan(1);
  // The badge stays on the question; the board opens where the class left it. Escape puts the pen down, then leaves
  // the tool, and only the tool: Present stays.
  await side3.scrollIntoViewIfNeeded();
  await side3.getByRole("button", { name: "Open Live tool y = 2x + 1" }).click();
  await expect(live).toBeVisible();
  await expect(present.locator(".qb-annotate-bar")).toBeVisible();
  await expect(live.getByRole("button", { name: "y is −3 when x is −2" })).toBeVisible();
  // The foot's buttons work with the pen out.
  await live.getByRole("button", { name: "Next value" }).click();
  await expect(live.getByRole("button", { name: "y is −1 when x is −1" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(live).toHaveCount(0);
  await expect(ribbon).toBeVisible();
});

test("a Model button on the Worked example and Our turn opens the Model board in Display: steps, colour, zoom, the ribbon's ticks and Back, ink on each card", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { a7Booklet, exampleLessonSource } = await import("../packages/resource-core/src/booklet-fixtures");
  const { validateBooklet } = await import("../packages/resource-core/src/booklet");
  const { launchSpots, readLaunchSource } = await import("../packages/resource-core/src/booklet-launch");
  const booklet = validateBooklet({ ...a7Booklet, document: { ...a7Booklet.document, lessons: [structuredClone(exampleLessonSource)] } });
  const lesson = booklet.document.lessons[0];
  const section = lesson.sections.findIndex((s) => s.kind === "practice" && s.title === "Your turn");
  const base = lesson.sections[section].cards[0];
  const source = { code: "A7.04", booklet, launches: [{ section, card: 0, skill: "Whole-number gradients", instruction: "Find the gradient of the line.", iDo: base, weDo: base, youDo: [base, base, base] }] };
  const spot = launchSpots(readLaunchSource(source)!)[0];
  const example = spot.model!.cards[0];
  const list = JSON.parse(fixture);
  const a704 = list.resources.find((r: { id: string }) => r.id === "y9-a7-04-lesson-booklet");
  a704.files.push({ role: "source", format: "json", name: "y9-a7-04-lesson-booklet_source.json", bytes: 100, href: "library-data/files/abc/y9-a7-04-lesson-booklet_source.json" });
  await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
  await page.route("**/library-data/files/**", (route) => route.request().url().endsWith("_source.json")
    ? route.fulfill({ contentType: "application/json", body: JSON.stringify(source) })
    : route.fulfill({ contentType: "application/pdf", body: pdf(route.request().url().includes("answers") ? "Answers" : "Pupil", spot.sides) }));
  await page.route("**/api/library/feedback", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false }) }));
  await page.goto("/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  // One "Model" button on the heading of the Worked example and one on Our turn, on the side where they print.
  const open = page.getByRole("button", { name: "Model the Worked example" });
  await expect(open).toHaveCount(1);
  await expect(page.locator(`.present-side[data-side="${example.side}"] .present-model-open`)).toHaveCount(2);
  await expect(open).toHaveText("Model");
  // Answers left on behind a board would show the class when the teacher goes Back (review USE-02): opening a
  // board turns them off, the eye does nothing on the board, and the page comes back as the pupil copy.
  const eye = page.getByRole("complementary", { name: "Present controls" }).getByRole("button", { name: /^(Show|Hide) answers$/ });
  await eye.click();
  await expect(eye).toHaveAttribute("aria-pressed", "true");
  await open.scrollIntoViewIfNeeded();
  await open.click();
  const board = page.getByRole("region", { name: `Model: ${spot.model!.title}` });
  await expect(board).toBeVisible();
  await expect(eye).toBeDisabled();
  await expect(eye).toHaveAttribute("aria-pressed", "false");
  // It opens in Display, with no heading or buttons of its own above the cards: the ribbon holds the board's ticks,
  // indented under the lesson's code, and Back.
  const ribbon = page.getByRole("complementary", { name: "Present controls" });
  await expect(board.locator(".present-model-head")).toHaveCount(0);
  const ticks = ribbon.getByRole("group", { name: "Board" });
  const tickModel = ticks.getByRole("button", { name: "Model" }), tickBoards = ticks.getByRole("button", { name: "Whiteboards" });
  await expect(tickModel).toHaveAttribute("aria-pressed", "true");
  await expect(tickModel).toBeDisabled();
  await expect(tickBoards).toHaveAttribute("aria-pressed", "false");
  await expect(ribbon.getByRole("group", { name: "Page" })).toHaveCount(0);
  const cards = board.locator(".present-model-card");
  await expect(cards.locator("h3")).toHaveText(["Worked example", "Our turn"]);
  // The worked example opens blank: no steps lit, the first dot not filled; each step lights its numbered step.
  const we = cards.first();
  // The card keeps the booklet's own layout: its steps light in their printed place.
  const lit = () => we.locator("[data-model-light]").evaluate((r) => r.nextElementSibling?.textContent ?? "");
  await expect(we.locator("[data-model-light]")).toHaveCount(0);
  await expect(we.getByRole("button", { name: "Step back" })).toBeDisabled();
  const blank = await we.locator(".present-launch-picture").innerHTML();
  await we.getByRole("button", { name: "Next step" }).click();
  await expect(we.locator("[data-model-light]")).toHaveCount(1);
  expect(await lit()).toMatch(/^Mark two/);
  expect(await we.locator(".present-launch-picture").innerHTML()).not.toBe(blank);
  // Always in colour (Tim, 9 Dec 2026): the perfect points are pink, and there is no Colour button.
  expect(await we.locator(".present-launch-picture").innerHTML()).toContain("#b0125b");
  await expect(page.getByRole("button", { name: /^Colour/ })).toHaveCount(0);
  // The right arrow steps the card last used, never the booklet behind (a focused button keeps Space).
  await page.keyboard.press("ArrowRight");
  await expect.poll(lit).toMatch(/^From the left/);
  // Ink on a card stays the same size on the question when the card zooms. Display opened with the pen out.
  await expect(page.locator(".qb-annotate-bar")).toBeVisible();
  await drawOn(page, we.locator(".present-model-body"));
  await expect(we.locator(".qb-annotations")).toHaveAttribute("data-strokes", "1");
  const zoomIn = we.getByRole("button", { name: "Zoom in" });
  if (await zoomIn.count()) {
    const before = (await we.locator(".present-launch-picture").boundingBox())!;
    await zoomIn.click();
    const after = (await we.locator(".present-launch-picture").boundingBox())!;
    expect(after.width).toBeGreaterThan(before.width * 1.2);
    await we.getByRole("button", { name: "Zoom out" }).click();
  }
  // Both ticks: the left card keeps the Worked example (switch to Our turn), the right card is a whiteboard like Q1.
  await tickBoards.click();
  await expect(tickModel).toBeEnabled();
  await expect(board.getByRole("group", { name: "Worked example or Our turn" }).getByRole("button", { name: "Worked example" })).toHaveAttribute("aria-pressed", "true");
  const wb = cards.nth(1);
  await expect(wb.locator(".present-model-from")).toHaveText(`like ${spot.label} · 1 of 3`);
  await wb.getByRole("button", { name: "Next whiteboard" }).click();
  await wb.getByRole("button", { name: "Next whiteboard" }).click();
  await expect(wb.locator(".present-model-from")).toHaveText(`like ${spot.label} · 3 of 3`);
  await expect(wb.getByRole("button", { name: "Next whiteboard" })).toBeDisabled();
  // Whiteboards alone: the whiteboard beside squared Working paper, which takes ink, zooms and is endless downwards.
  await tickModel.click();
  await expect(tickBoards).toBeDisabled();
  await expect(cards.locator("h3")).toHaveText(["Whiteboard", "Working"]);
  const working = cards.nth(1);
  await expect(working.locator(".present-working-paper")).toBeVisible();
  await drawOn(page, working.locator(".present-model-body"));
  await expect(working.locator(".qb-annotations")).toHaveAttribute("data-strokes", "1");
  // Writing on the paper leaves the clicker with the whiteboard.
  await page.keyboard.press("ArrowRight");
  await expect(cards.nth(0).locator(".present-model-dots")).toHaveAttribute("aria-label", /^Step 1 of/);
  const paperBefore = (await working.locator(".present-working-paper").boundingBox())!;
  await working.getByRole("button", { name: "Zoom in" }).click();
  expect((await working.locator(".present-working-paper").boundingBox())!.width).toBeGreaterThan(paperBefore.width * 1.2);
  await working.getByRole("button", { name: "Zoom out" }).click();
  const tall = await working.locator(".present-working-paper").evaluate((e) => e.offsetHeight);
  await working.locator(".present-model-body").evaluate((e) => { e.scrollTop = e.scrollHeight; e.dispatchEvent(new Event("scroll")); });
  await expect.poll(() => working.locator(".present-working-paper").evaluate((e) => e.offsetHeight)).toBeGreaterThan(tall);
  // Centimetre squares (Tim, 9 Dec 2026): the ruler laid on the paper measures 1 cm a square.
  await page.locator(".qb-annotate-bar").getByRole("button", { name: "Ruler", exact: true }).click();
  const ruler = page.locator('[aria-label="Move the ruler"]');
  const rb = (await ruler.boundingBox())!, wbox = (await working.locator(".present-model-body").boundingBox())!;
  // Dragged by its left end (its middle holds the centre of rotation) until its middle is on the paper.
  await page.mouse.move(rb.x + 30, rb.y + rb.height / 2); await page.mouse.down();
  await page.mouse.move(wbox.x + wbox.width / 2 - rb.width / 2 + 30, wbox.y + 200, { steps: 8 }); await page.mouse.up();
  const square = parseFloat(await working.locator(".present-working-paper").evaluate((e) => getComputedStyle(e).backgroundSize));
  await expect.poll(async () => Math.abs((await ruler.boundingBox())!.width - 16.2 * square)).toBeLessThan(3);
  await page.screenshot({ path: test.info().outputPath("model-board-working.png") });
  await page.locator(".qb-annotate-bar").getByRole("button", { name: "Ruler", exact: true }).click();
  // Back to the model alone; the pen bar's Clear clears the cards on the board.
  await tickModel.click();
  await tickBoards.click();
  await expect(cards.locator("h3")).toHaveText(["Worked example", "Our turn"]);
  await page.getByRole("button", { name: "Clear this view" }).click();
  await expect(we.locator(".qb-annotations")).toHaveAttribute("data-strokes", "0");
  await page.screenshot({ path: test.info().outputPath("model-board.png") });
  // Back, in the ribbon, returns to the page and Display stays; the wheels come back.
  await ribbon.getByRole("button", { name: `Back to page ${example.side}` }).click();
  await expect(board).toBeHidden();
  await expect(ribbon.getByRole("group", { name: "Page" })).toBeVisible();
  await expect(eye).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(`.present-side[data-side="${example.side}"] .qb-canvas-host canvas`)).toHaveAttribute("aria-label", `Page ${example.side}`);
  // Opened from Our turn, the worked example shows in full beside it.
  await page.getByRole("button", { name: "Model the Our turn" }).click();
  await expect(board.locator(".present-model-card").first().getByRole("button", { name: "Next step" })).toBeDisabled();
  // Escape (pen down) is Back: up one level, to the page, and Display stays.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(board).toBeHidden();
  await expect(ribbon).toBeVisible();
  // The question's own Whiteboards button opens the whiteboards alone, beside the Working paper.
  const wbOpen = page.getByRole("button", { name: `Whiteboards like ${spot.label}` });
  await wbOpen.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("whiteboards-button.png") });
  await wbOpen.click();
  await expect(cards.locator("h3")).toHaveText(["Whiteboard", "Working"]);
  await expect(tickModel).toHaveAttribute("aria-pressed", "false");
  await expect(tickBoards).toHaveAttribute("aria-pressed", "true");
  await expect(ribbon.getByRole("button", { name: `Back to page ${spot.side}` })).toBeVisible();
});

test("whiteboards from the question engine say their level and make another one on the spot, kept off the class ink", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { a7Booklet, exampleLessonSource } = await import("../packages/resource-core/src/booklet-fixtures");
  const { validateBooklet } = await import("../packages/resource-core/src/booklet");
  const { launchSpots, readLaunchSource } = await import("../packages/resource-core/src/booklet-launch");
  const { q1Template } = await import("../packages/resource-core/src/families/a7-03-fixtures");
  const booklet = validateBooklet({ ...a7Booklet, document: { ...a7Booklet.document, lessons: [structuredClone(exampleLessonSource)] } });
  const lesson = booklet.document.lessons[0];
  const section = lesson.sections.findIndex((s) => s.kind === "practice" && s.title === "Your turn");
  const base = lesson.sections[section].cards[0];
  const made = { family: "a7.03-gradient-grid", version: 1, level: 1, youDo: [{ level: 1, seed: "AAAA" }, { level: 2, seed: "BBBB" }] };
  const source = { code: "A7.04", booklet, launches: [{ section, card: 0, iDo: base, weDo: base, youDo: [q1Template, q1Template], made }] };
  const spot = launchSpots(readLaunchSource(source)!)[0];
  const list = JSON.parse(fixture);
  const a704 = list.resources.find((r: { id: string }) => r.id === "y9-a7-04-lesson-booklet");
  a704.files.push({ role: "source", format: "json", name: "y9-a7-04-lesson-booklet_source.json", bytes: 100, href: "library-data/files/abc/y9-a7-04-lesson-booklet_source.json" });
  await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
  await page.route("**/library-data/files/**", (route) => route.request().url().endsWith("_source.json")
    ? route.fulfill({ contentType: "application/json", body: JSON.stringify(source) })
    : route.fulfill({ contentType: "application/pdf", body: pdf(route.request().url().includes("answers") ? "Answers" : "Pupil", spot.sides) }));
  await page.route("**/api/library/feedback", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false }) }));
  await page.goto("/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const open = page.getByRole("button", { name: "Model the Worked example" });
  await open.scrollIntoViewIfNeeded();
  await open.click();
  const board = page.getByRole("region", { name: `Model: ${spot.model!.title}` });
  const ticks = page.getByRole("complementary", { name: "Present controls" }).getByRole("group", { name: "Board" });
  await ticks.getByRole("button", { name: "Whiteboards" }).click();
  const wb = board.locator(".present-model-card").nth(1);
  const level = wb.locator(".present-model-leveltext");
  // The saved whiteboards say the level the engine made them at.
  await expect(level).toHaveText("Level 1 of 3");
  await expect(wb.getByRole("button", { name: /^Easier/ })).toBeDisabled();
  // Gradients on a grid have no help levels, so there is no Less help.
  await expect(wb.getByRole("button", { name: /help$/ })).toHaveCount(0);
  await wb.getByRole("button", { name: "Next whiteboard" }).click();
  await expect(level).toHaveText("Level 2 of 3");
  const saved = await wb.locator(".present-launch-picture").innerHTML();
  // Another one: a new whiteboard at the same level, after the saved two.
  await wb.getByRole("button", { name: "Another one" }).click();
  await expect(wb.locator(".present-model-from")).toHaveText(`like ${spot.label} · new 1`);
  await expect(level).toHaveText("Level 2 of 3");
  expect(await wb.locator(".present-launch-picture").innerHTML()).not.toBe(saved);
  await expect(wb.getByRole("button", { name: "Next whiteboard" })).toBeDisabled();
  // Harder: level 3 (the Q1 layout cannot hold level 4's scaled axes, so the board counts 3 levels and Harder stops there).
  await wb.getByRole("button", { name: /^Harder/ }).click();
  await expect(level).toHaveText("Level 3 of 3");
  await expect(wb.locator(".present-model-from")).toHaveText(`like ${spot.label} · new 2`);
  await expect(wb.getByRole("button", { name: /^Harder/ })).toBeDisabled();
  // Level 3 needs more room than Q1's grid: it moves to the wider Q9 grid (Tim, 9 Dec 2026).
  // Easier goes back down a level at a time.
  await wb.getByRole("button", { name: /^Easier/ }).click();
  await expect(level).toHaveText("Level 2 of 3");
  await wb.getByRole("button", { name: /^Easier/ }).click();
  await expect(level).toHaveText("Level 1 of 3");
  await expect(wb.getByRole("button", { name: /^Easier/ })).toBeDisabled();
  // Ink on a new whiteboard stays on the board only; the saved whiteboards keep the class ink. Undo and Clear on the
  // pen bar take back the new whiteboard's ink, never the class ink on the card beside it. Display opened with the pen out.
  await expect(page.locator(".qb-annotate-bar")).toBeVisible();
  const left = board.locator(".present-model-card").first();
  await drawOn(page, left.locator(".present-model-body"));
  await expect(left.locator(".qb-annotations")).toHaveAttribute("data-strokes", "1");
  await drawOn(page, wb.locator(".present-model-body"));
  await expect(wb.locator(".qb-annotations")).toHaveAttribute("data-strokes", "1");
  await page.getByRole("button", { name: "Undo annotation" }).click();
  await expect(wb.locator(".qb-annotations")).toHaveAttribute("data-strokes", "0");
  await expect(left.locator(".qb-annotations")).toHaveAttribute("data-strokes", "1");
  await drawOn(page, wb.locator(".present-model-body"));
  await expect(wb.locator(".qb-annotations")).toHaveAttribute("data-strokes", "1");
  const saved_ = await page.evaluate(() => JSON.stringify(localStorage));
  expect(saved_).not.toMatch(/local\||L1y3|L1by3/);
  await page.getByRole("button", { name: "Clear this view" }).click();
  await expect(wb.locator(".qb-annotations")).toHaveAttribute("data-strokes", "0");
  await page.getByRole("button", { name: "Undo annotation" }).click();
  await expect(wb.locator(".qb-annotations")).toHaveAttribute("data-strokes", "1");
  await wb.getByRole("button", { name: "Previous whiteboard" }).click();
  await expect(wb.locator(".qb-annotations")).toHaveAttribute("data-strokes", "0");
  await wb.getByRole("button", { name: "Next whiteboard" }).click();
  await expect(wb.locator(".qb-annotations")).toHaveAttribute("data-strokes", "1");
});

test("Less help makes the same whiteboard again with headings only, then no help, and Full help puts it back (Tim, 17 Dec 2026)", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { a7Booklet, exampleLessonSource } = await import("../packages/resource-core/src/booklet-fixtures");
  const { validateBooklet } = await import("../packages/resource-core/src/booklet");
  const { launchSpots, readLaunchSource } = await import("../packages/resource-core/src/booklet-launch");
  const { makeQuestion } = await import("../packages/resource-core/src/engine/family");
  const { familyById } = await import("../packages/resource-core/src/families");
  const family = familyById("a4.04-multiply-powers")!;
  const card = (seed: string) => makeQuestion(family, 2, seed).card;
  const booklet = validateBooklet({ ...a7Booklet, document: { ...a7Booklet.document, lessons: [structuredClone(exampleLessonSource)] } });
  const lesson = booklet.document.lessons[0];
  const section = lesson.sections.findIndex((s) => s.kind === "practice" && s.title === "Your turn");
  const base = lesson.sections[section].cards[0];
  const made = { family: family.id, version: family.version, level: 2, youDo: [{ level: 2, seed: "AAAA" }, { level: 2 }] };
  const source = { code: "A7.04", booklet, launches: [{ section, card: 0, iDo: base, weDo: base, youDo: [card("AAAA"), card("ZZZZ")], made }] };
  const spot = launchSpots(readLaunchSource(source)!)[0];
  const list = JSON.parse(fixture);
  const a704 = list.resources.find((r: { id: string }) => r.id === "y9-a7-04-lesson-booklet");
  a704.files.push({ role: "source", format: "json", name: "y9-a7-04-lesson-booklet_source.json", bytes: 100, href: "library-data/files/abc/y9-a7-04-lesson-booklet_source.json" });
  await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
  await page.route("**/library-data/files/**", (route) => route.request().url().endsWith("_source.json")
    ? route.fulfill({ contentType: "application/json", body: JSON.stringify(source) })
    : route.fulfill({ contentType: "application/pdf", body: pdf(route.request().url().includes("answers") ? "Answers" : "Pupil", spot.sides) }));
  await page.route("**/api/library/feedback", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false }) }));
  await page.goto("/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const open = page.getByRole("button", { name: "Model the Worked example" });
  await open.scrollIntoViewIfNeeded();
  await open.click();
  const board = page.getByRole("region", { name: `Model: ${spot.model!.title}` });
  const ticks = page.getByRole("complementary", { name: "Present controls" }).getByRole("group", { name: "Board" });
  await ticks.getByRole("button", { name: "Whiteboards" }).click();
  const wb = board.locator(".present-model-card").nth(1);
  const from = wb.locator(".present-model-from");
  const words = () => wb.locator(".present-launch-picture").textContent();
  const full = await wb.locator(".present-launch-picture").innerHTML();
  // Saved whiteboard 1 has its seed: Less help makes the same question with headings only, then with none.
  await wb.getByRole("button", { name: "Less help" }).click();
  await expect(from).toHaveText(`like ${spot.label} · new 1`);
  const frame = await wb.locator(".present-launch-picture").innerHTML();
  expect(frame).not.toBe(full);
  const question = (await words())!.slice(0, 20);
  await wb.getByRole("button", { name: "Less help" }).click();
  await expect(from).toHaveText(`like ${spot.label} · new 2`);
  expect(await wb.locator(".present-launch-picture").innerHTML()).not.toBe(frame);
  expect((await words())!.slice(0, 20)).toBe(question);
  await page.screenshot({ path: test.info().outputPath("less-help-none.png") });
  // At no help the button puts the help back; Another one keeps the help chosen until then.
  await expect(wb.getByRole("button", { name: "Less help" })).toHaveCount(0);
  await wb.getByRole("button", { name: "Another one" }).click();
  await expect(from).toHaveText(`like ${spot.label} · new 3`);
  await expect(wb.getByRole("button", { name: "Full help" })).toBeVisible();
  await wb.getByRole("button", { name: "Full help" }).click();
  await expect(from).toHaveText(`like ${spot.label} · new 4`);
  await expect(wb.getByRole("button", { name: "Less help" })).toBeVisible();
  // Saved whiteboard 2 was written without a seed: Less help gives a new question at its level instead.
  await wb.getByRole("button", { name: "Previous whiteboard" }).click();
  await wb.getByRole("button", { name: "Previous whiteboard" }).click();
  await wb.getByRole("button", { name: "Previous whiteboard" }).click();
  await wb.getByRole("button", { name: "Previous whiteboard" }).click();
  await expect(from).toHaveText(`like ${spot.label} · 2 of 2`);
  await wb.getByRole("button", { name: "Less help" }).click();
  await expect(from).toHaveText(`like ${spot.label} · new 5`);
});

test.describe("Model board on a high-resolution screen", () => {
  test.use({ deviceScaleFactor: 1.5, viewport: { width: 1536, height: 864 } });
  test("writing on Our turn and the Working paper never makes the card scroll, and the spotlight shows over the board (Tim, 10 Dec 2026)", async ({ page }) => {
    const { a7Booklet, exampleLessonSource } = await import("../packages/resource-core/src/booklet-fixtures");
    const { validateBooklet } = await import("../packages/resource-core/src/booklet");
    const { launchSpots, readLaunchSource } = await import("../packages/resource-core/src/booklet-launch");
    const booklet = validateBooklet({ ...a7Booklet, document: { ...a7Booklet.document, lessons: [structuredClone(exampleLessonSource)] } });
    const lesson = booklet.document.lessons[0];
    const section = lesson.sections.findIndex((s) => s.kind === "practice" && s.title === "Your turn");
    const base = lesson.sections[section].cards[0];
    const source = { code: "A7.04", booklet, launches: [{ section, card: 0, iDo: base, weDo: base, youDo: [base] }] };
    const spot = launchSpots(readLaunchSource(source)!)[0];
    const list = JSON.parse(fixture);
    list.resources.find((r: { id: string }) => r.id === "y9-a7-04-lesson-booklet").files.push({ role: "source", format: "json", name: "y9-a7-04-lesson-booklet_source.json", bytes: 100, href: "library-data/files/abc/y9-a7-04-lesson-booklet_source.json" });
    await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
    await page.route("**/library-data/files/**", (route) => route.request().url().endsWith("_source.json")
      ? route.fulfill({ contentType: "application/json", body: JSON.stringify(source) })
      : route.fulfill({ contentType: "application/pdf", body: pdf(route.request().url().includes("answers") ? "Answers" : "Pupil", spot.sides) }));
    await page.route("**/api/library/feedback", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false }) }));
    await page.goto("/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
    const open = page.getByRole("button", { name: "Model the Worked example" });
    await open.scrollIntoViewIfNeeded();
    await open.click();
    const board = page.getByRole("region", { name: `Model: ${spot.model!.title}` });
    const cards = board.locator(".present-model-card");
    await expect(cards.locator("h3")).toHaveText(["Worked example", "Our turn"]);
    await expect(page.locator(".qb-annotate-bar")).toBeVisible();
    // The live stroke's canvas once reached a pixel past the card, so the card grew scroll bars while the pen wrote,
    // rescaled and flickered under it. Every pen move is checked, on both kinds of card.
    const write = async (card: ReturnType<Page["locator"]>) => {
      const body = card.locator(".present-model-body");
      await body.evaluate((b) => {
        const w = window as unknown as { overflow: string[] }; w.overflow = [];
        const check = () => { if (b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight) w.overflow.push(`${b.scrollWidth}x${b.scrollHeight} in ${b.clientWidth}x${b.clientHeight}`); };
        b.addEventListener("pointermove", check);
        b.addEventListener("pointerup", () => b.removeEventListener("pointermove", check), { once: true });
      });
      const box = (await body.boundingBox())!;
      await page.mouse.move(box.x + 60, box.y + 120);
      await page.mouse.down();
      for (let i = 1; i <= 12; i++) await page.mouse.move(box.x + 60 + i * 20, box.y + 120 + i * 8);
      await page.mouse.up();
      await expect(card.locator(".qb-annotations")).toHaveAttribute("data-strokes", "1");
      expect(await page.evaluate(() => (window as unknown as { overflow: string[] }).overflow)).toEqual([]);
    };
    await write(cards.nth(1));
    const ticks = page.getByRole("complementary", { name: "Present controls" }).getByRole("group", { name: "Board" });
    await ticks.getByRole("button", { name: "Whiteboards" }).click();
    await ticks.getByRole("button", { name: "Model" }).click();
    await expect(cards.locator("h3")).toHaveText(["Whiteboard", "Working"]);
    await write(cards.nth(1));
    // The spotlight (and every pen tool) works on the board: it lies over the cards, not under the board.
    await page.locator(".qb-annotate-bar").getByRole("button", { name: "Spotlight", exact: true }).click();
    const b = (await board.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    const handle = page.getByRole("slider", { name: "Spotlight size" });
    await expect(handle).toBeVisible();
    const h = (await handle.boundingBox())!;
    expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest(".qb-spot"), [h.x + h.width / 2, h.y + h.height / 2])).toBe(true);
  });
});

test.describe("Model board on a touch screen", () => {
  test.use({ hasTouch: true });
  test("a card zoomed past its space scrolls under one finger with the pen closed and two fingers with the pen out (Tim, 8 Dec 2026)", async ({ page, context }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    const { a7Booklet, exampleLessonSource } = await import("../packages/resource-core/src/booklet-fixtures");
    const { validateBooklet } = await import("../packages/resource-core/src/booklet");
    const { launchSpots, readLaunchSource } = await import("../packages/resource-core/src/booklet-launch");
    const booklet = validateBooklet({ ...a7Booklet, document: { ...a7Booklet.document, lessons: [structuredClone(exampleLessonSource)] } });
    const lesson = booklet.document.lessons[0];
    const section = lesson.sections.findIndex((s) => s.kind === "practice" && s.title === "Your turn");
    const base = lesson.sections[section].cards[0];
    const source = { code: "A7.04", booklet, launches: [{ section, card: 0, iDo: base, weDo: base, youDo: [base] }] };
    const spot = launchSpots(readLaunchSource(source)!)[0];
    const list = JSON.parse(fixture);
    list.resources.find((r: { id: string }) => r.id === "y9-a7-04-lesson-booklet").files.push({ role: "source", format: "json", name: "y9-a7-04-lesson-booklet_source.json", bytes: 100, href: "library-data/files/abc/y9-a7-04-lesson-booklet_source.json" });
    await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
    await page.route("**/library-data/files/**", (route) => route.request().url().endsWith("_source.json")
      ? route.fulfill({ contentType: "application/json", body: JSON.stringify(source) })
      : route.fulfill({ contentType: "application/pdf", body: pdf(route.request().url().includes("answers") ? "Answers" : "Pupil", spot.sides) }));
    await page.route("**/api/library/feedback", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false }) }));
    await page.goto("/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
    const open = page.getByRole("button", { name: "Model the Worked example" });
    await open.scrollIntoViewIfNeeded();
    await open.click();
    const board = page.getByRole("region", { name: `Model: ${spot.model!.title}` });
    const card = board.locator(".present-model-card").first(), body = card.locator(".present-model-body");
    await expect(card.locator(".present-launch-picture")).toBeVisible();
    const cdp = await context.newCDPSession(page);
    const box = (await body.boundingBox())!;
    // Two fingers spreading zoom the card in, until it no longer fits its space.
    const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 }, gap = (i: number) => 40 + i * 10;
    for (let k = 0; k < 2; k++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: c.x - gap(0), y: c.y, id: 0 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: c.x - gap(0), y: c.y, id: 0 }, { x: c.x + gap(0), y: c.y, id: 1 }] });
      for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: c.x - gap(i), y: c.y, id: 0 }, { x: c.x + gap(i), y: c.y, id: 1 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(200);
    }
    await expect.poll(() => body.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeGreaterThan(200);
    await expect(card.getByRole("button", { name: "Zoom out" })).toBeEnabled();
    const x = box.x + box.width / 2 - 60, y = box.y + box.height * 0.75;
    const rest = () => expect.poll(async () => { const a = await body.evaluate((e) => e.scrollTop); await page.waitForTimeout(100); return a === await body.evaluate((e) => e.scrollTop); }).toBe(true);
    const swipe = async (fingers: number) => {
      await rest();
      await body.evaluate((e) => { e.scrollTop = 0; });
      const at = (dy: number) => Array.from({ length: fingers }, (_, i) => ({ x: x + i * 80, y: y - dy, id: i }));
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0).slice(0, 1) });
      if (fingers > 1) await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
      for (let i = 1; i <= 10; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i * 25) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(300);
      await rest();
      return body.evaluate((e) => e.scrollTop);
    };
    const pen = page.getByRole("region", { name: /^Present A7\.04/ }).getByRole("button", { name: "Annotate" });
    if (await pen.getAttribute("aria-pressed") === "true") await page.keyboard.press("p");
    expect(await swipe(1)).toBeGreaterThan(100);
    await page.keyboard.press("p");
    expect(await swipe(2)).toBeGreaterThan(100);
    const layer = card.locator("svg.qb-annotations");
    await expect(layer).toHaveAttribute("data-strokes", "0");
    // One finger still writes.
    expect(await swipe(1)).toBeLessThan(5);
    await expect(layer).toHaveAttribute("data-strokes", "1");
  });
});

test("the pen writes anywhere on the Model board: a stroke belongs where it starts (Tim, 8 Dec 2026)", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const { a7Booklet, exampleLessonSource } = await import("../packages/resource-core/src/booklet-fixtures");
  const { validateBooklet } = await import("../packages/resource-core/src/booklet");
  const { launchSpots, readLaunchSource } = await import("../packages/resource-core/src/booklet-launch");
  const booklet = validateBooklet({ ...a7Booklet, document: { ...a7Booklet.document, lessons: [structuredClone(exampleLessonSource)] } });
  const lesson = booklet.document.lessons[0];
  const section = lesson.sections.findIndex((s) => s.kind === "practice" && s.title === "Your turn");
  const base = lesson.sections[section].cards[0];
  const source = { code: "A7.04", booklet, launches: [{ section, card: 0, iDo: base, weDo: base, youDo: [base, base] }] };
  const spot = launchSpots(readLaunchSource(source)!)[0];
  const list = JSON.parse(fixture);
  list.resources.find((r: { id: string }) => r.id === "y9-a7-04-lesson-booklet").files.push({ role: "source", format: "json", name: "y9-a7-04-lesson-booklet_source.json", bytes: 100, href: "library-data/files/abc/y9-a7-04-lesson-booklet_source.json" });
  await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
  await page.route("**/library-data/files/**", (route) => route.request().url().endsWith("_source.json")
    ? route.fulfill({ contentType: "application/json", body: JSON.stringify(source) })
    : route.fulfill({ contentType: "application/pdf", body: pdf(route.request().url().includes("answers") ? "Answers" : "Pupil", spot.sides) }));
  await page.route("**/api/library/feedback", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false }) }));
  await page.goto("/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const open = page.getByRole("button", { name: "Model the Worked example" });
  await open.scrollIntoViewIfNeeded();
  await open.click();
  const board = page.getByRole("region", { name: `Model: ${spot.model!.title}` });
  const cards = board.locator(".present-model-card");
  await expect(cards.first().locator(".present-launch-picture")).toBeVisible();
  const pen = page.getByRole("region", { name: /^Present A7\.04/ }).getByRole("button", { name: "Annotate" });
  if (await pen.getAttribute("aria-pressed") !== "true") await page.keyboard.press("p");
  const boardInk = board.locator(".present-model-boardink svg.qb-annotations"), cardInk = (i: number) => cards.nth(i).locator(".present-model-ink svg.qb-annotations");
  await expect(boardInk).toHaveAttribute("data-strokes", "0");
  const line = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await page.mouse.move(from.x, from.y); await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(from.x + (to.x - from.x) * i / 8, from.y + (to.y - from.y) * i / 8);
    await page.mouse.up();
  };
  // Started in the gap between the cards, the stroke is the board's, even where it runs on over a card.
  const a = (await cards.nth(0).boundingBox())!, b = (await cards.nth(1).boundingBox())!;
  const gapX = (a.x + a.width + b.x) / 2, midY = b.y + b.height / 2;
  await line({ x: gapX, y: midY }, { x: b.x + 120, y: midY + 20 });
  await expect(boardInk).toHaveAttribute("data-strokes", "1");
  await expect(cardInk(1)).toHaveAttribute("data-strokes", "0");
  // Started on a card's question, it is the card's, and moves with it.
  const body = (await cards.nth(0).locator(".present-model-body").boundingBox())!;
  await line({ x: body.x + 40, y: body.y + 60 }, { x: body.x + 140, y: body.y + 80 });
  await expect(cardInk(0)).toHaveAttribute("data-strokes", "1");
  await expect(boardInk).toHaveAttribute("data-strokes", "1");
  // The buttons still press with the pen out.
  await cards.nth(0).getByRole("button", { name: "Next step" }).click();
  await expect(cards.nth(0).locator(".present-model-dots")).toHaveAttribute("aria-label", "Step 1 of " + (await cards.nth(0).locator(".present-model-dots i").count()));
  await expect(boardInk).toHaveAttribute("data-strokes", "1");
  // The board's ink is kept for the board as it is: a whiteboard has a clean board, and the two cards get theirs back.
  const ticks = page.getByRole("complementary", { name: "Present controls" }).getByRole("group", { name: "Board" });
  await ticks.getByRole("button", { name: "Whiteboards" }).click();
  await expect(boardInk).toHaveAttribute("data-strokes", "0");
  await ticks.getByRole("button", { name: "Whiteboards" }).click();
  await expect(boardInk).toHaveAttribute("data-strokes", "1");
});

test("a booklet without launches shows no Model buttons", async ({ page }) => {
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  await expect(page.locator(".present-side").first()).toBeVisible();
  await expect(page.locator(".present-model-open")).toHaveCount(0);
});

/** Present on a booklet whose worked example and Our turn are a perpendicular bisector construction. */
async function constructionBooklet(page: Page) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { a7Booklet, exampleLessonSource } = await import("../packages/resource-core/src/booklet-fixtures");
  const { validateBooklet } = await import("../packages/resource-core/src/booklet");
  const { launchSpots, readLaunchSource } = await import("../packages/resource-core/src/booklet-launch");
  const lessonSource = structuredClone(exampleLessonSource);
  const worked = lessonSource.sections.findIndex((s) => s.kind === "worked");
  const question = (w: boolean) => ({ type: "diagram", diagram: { tool: "construction", spec: { widthCm: 8.2, heightCm: 8.5, grid: "none",
    points: [{ id: "A", x: 0.6, y: 4.2, labelAt: "w" }, { id: "B", x: 7.6, y: 4.2, labelAt: "e" }, { id: "M", x: 4.1, y: 4.2, labelAt: "se", answer: !w }],
    objects: [{ type: "segment", from: "A", to: "B" }],
    constructions: [{ type: "perpendicular-bisector", a: "A", b: "B", radius: 4.5, answer: !w }], ...(w ? { worked: true } : {}) } } });
  const steps = { type: "steps", steps: ["Compasses: more than half of *AB*.", "Arcs from *A*.", "Same radius: arcs from *B*.", "Join the crossings.", "Mark *M*."].map((text, i) => ({ label: `${i + 1}`, text })) };
  const [e, o] = lessonSource.sections[worked].cards;
  lessonSource.sections[worked].cards = [{ ...e, items: [{ type: "text", text: "*AB* = 7 cm. Construct the perpendicular bisector of *AB*." }, question(true), steps] },
    { ...o, items: [{ type: "text", text: "*AB* = 7 cm. Construct the perpendicular bisector of *AB*." }, question(false), steps] }] as never;
  const booklet = validateBooklet({ ...a7Booklet, document: { ...a7Booklet.document, lessons: [lessonSource] } });
  const lesson = booklet.document.lessons[0];
  const section = lesson.sections.findIndex((s) => s.kind === "practice" && s.title === "Your turn");
  const base = lesson.sections[section].cards[0];
  const source = { code: "A7.04", booklet, launches: [{ section, card: 0, skill: "Bisect", instruction: "Find the gradient of the line.", iDo: base, weDo: base, youDo: [base, base, base] }] };
  const spot = launchSpots(readLaunchSource(source)!)[0];
  const list = JSON.parse(fixture);
  const a704 = list.resources.find((r: { id: string }) => r.id === "y9-a7-04-lesson-booklet");
  a704.files.push({ role: "source", format: "json", name: "y9-a7-04-lesson-booklet_source.json", bytes: 100, href: "library-data/files/abc/y9-a7-04-lesson-booklet_source.json" });
  await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(list) }));
  await page.route("**/library-data/files/**", (route) => route.request().url().endsWith("_source.json")
    ? route.fulfill({ contentType: "application/json", body: JSON.stringify(source) })
    : route.fulfill({ contentType: "application/pdf", body: pdf(route.request().url().includes("answers") ? "Answers" : "Pupil", spot.sides) }));
  await page.route("**/api/library/feedback", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads: [], checks: {}, canAct: false }) }));
  await page.goto("/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
}

test("a construction's Model board steps the drawing a pupil's step at a time, and the ruler and compasses walk through each step (Tim, 12 Dec 2026)", async ({ page }) => {
  await constructionBooklet(page);
  const open = page.getByRole("button", { name: "Model the Worked example" });
  await open.scrollIntoViewIfNeeded();
  await open.click();
  const we = page.locator(".present-model-card").first();
  const arcs = () => we.locator('.present-launch-picture [data-part$="-arc1"], .present-launch-picture [data-part$="-arc2"]').count();
  await expect.poll(arcs).toBe(0);
  const tools = page.locator("svg.present-construction-tools");
  // Step 1 sets the compasses against the ruler; the arcs from A come in as the compasses swing.
  await we.getByRole("button", { name: "Next step" }).click();
  await expect(tools).toHaveCount(1);
  await expect(tools.locator("text", { hasText: / cm$/ })).toHaveText(/^\d\.\d cm$/);
  await page.waitForTimeout(700);
  await page.screenshot({ path: test.info().outputPath("construction-measure.png") });
  await expect.poll(arcs, { timeout: 10_000 }).toBeGreaterThan(0);
  await we.getByRole("button", { name: "Next step" }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: test.info().outputPath("construction-swing.png") });
  await we.getByRole("button", { name: "Next step" }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath("construction-rule.png") });
  // After the last step both tools go, so the construction shows (Tim, 14 Dec 2026).
  const penCompasses = page.getByRole("button", { name: "Move the compasses" });
  await expect(tools).toHaveCount(0, { timeout: 10_000 });
  await expect(penCompasses).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("construction-done.png") });
  // Step back never animates: the drawing goes straight back; the compasses stay put as the pen's own.
  await we.getByRole("button", { name: "Step back" }).click();
  await we.getByRole("button", { name: "Step back" }).click();
  await we.getByRole("button", { name: "Next step" }).click();
  await expect(penCompasses).toHaveCount(1, { timeout: 10_000 });
  await page.screenshot({ path: test.info().outputPath("construction-after.png") });
  // Nothing reaches the page's ink.
  await expect(we.locator(".qb-annotations")).toHaveAttribute("data-strokes", "0");
  // Leaving Model puts away the tools the steps brought out: the pen had none before.
  await page.getByRole("complementary", { name: "Present controls" }).getByRole("button", { name: /^Back to page/ }).click();
  await expect(page.locator(".present-model")).toHaveCount(0);
  await expect(penCompasses).toHaveCount(0);
  await expect(tools).toHaveCount(0);
});

test("the Model board's compasses look the same in a step and in the hand, are put away by stepping back, move with the pen down and snap to points (Tim, 19 Dec 2026)", async ({ page }) => {
  test.setTimeout(120_000);
  await constructionBooklet(page);
  const open = page.getByRole("button", { name: "Model the Worked example" });
  await open.scrollIntoViewIfNeeded();
  await open.click();
  const we = page.locator(".present-model-card").first();
  const tools = page.locator("svg.present-construction-tools");
  const penCompasses = page.getByRole("button", { name: "Move the compasses" });
  const tag = page.locator(".qb-radius-tag");
  const rail = page.getByRole("toolbar", { name: "Annotation tools (screen only)" });
  const lit = we.locator(".present-launch-picture [data-model-light]");
  // In a step: the radius tag, the step lit the whole time, the rail showing the tools out, everything inside the card.
  await we.getByRole("button", { name: "Next step" }).click();
  await expect(tools.locator(".qb-radius-tag")).toHaveCount(1);
  await page.waitForTimeout(600);
  await expect(lit).toHaveCount(1);
  await expect(rail.getByRole("button", { name: "Compasses" })).toHaveAttribute("aria-pressed", "true");
  const clip = await tools.evaluate((el) => (el as SVGElement).style.clipPath);
  expect(clip).toMatch(/^inset\(/);
  // After it, in the teacher's hand: the same tag, in the same place, and the step still lit.
  await expect(penCompasses).toHaveCount(1, { timeout: 15_000 });
  await expect(tag).toHaveCount(1);
  await expect(tag).toHaveText(/^\d\.\d cm$/);
  await expect(lit).toHaveCount(1);
  // Stepping back puts away what the steps brought out, with the pen out too.
  await we.getByRole("button", { name: "Step back" }).click();
  await expect(penCompasses).toHaveCount(0);
  await expect(tools).toHaveCount(0);
  // With the pen down the tools left after a step can be moved, and swinging them picks the pen up.
  await page.getByRole("complementary", { name: "Present controls" }).getByRole("button", { name: "Annotate" }).click();
  await expect(rail).toHaveCount(0);
  await we.getByRole("button", { name: "Next step" }).click();
  await expect(penCompasses).toHaveCount(1, { timeout: 15_000 });
  await expect(tools).toHaveCount(0);
  const grip = (await penCompasses.boundingBox())!;
  const tagBefore = (await tag.boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 + 120, grip.y + grip.height / 2 + 60, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await tag.boundingBox())!.x).toBeGreaterThan(tagBefore.x + 100);
  // The needle snaps to a marked point put down near it: drag it back to within a few pixels of where it was (on A).
  const g2 = (await penCompasses.boundingBox())!;
  await page.mouse.move(g2.x + g2.width / 2, g2.y + g2.height / 2);
  await page.mouse.down();
  await page.mouse.move(g2.x + g2.width / 2 - 117, g2.y + g2.height / 2 - 63, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Math.round((await tag.boundingBox())!.x - tagBefore.x)).toBe(0);
  await page.getByRole("button", { name: "Pick up the pen to draw an arc" }).dispatchEvent("pointerdown");
  await expect(rail).toHaveCount(1);
  // One button puts every tool away; nothing reached the page's ink.
  await rail.getByRole("button", { name: "Put tools away" }).click();
  await expect(penCompasses).toHaveCount(0);
  await expect(rail.getByRole("button", { name: "Put tools away" })).toHaveCount(0);
  await expect(we.locator(".qb-annotations")).toHaveAttribute("data-strokes", "0");
});

test("Move page: with the hand chosen a mouse drag moves the booklet", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, "/library?year=9&unit=A7&present=y9-a7-04-lesson-booklet");
  const present = page.getByRole("region", { name: /^Present A7\.04/ });
  await pen(page, true);
  const rail = present.getByRole("toolbar", { name: "Annotation tools (screen only)" });
  await rail.getByRole("button", { name: "Move page", exact: true }).click();
  const stage = present.locator(".qb-stage").first();
  await expect(stage).toHaveClass(/qb-pannable/);
  const box = (await stage.boundingBox())!, before = await stage.evaluate(el => el.scrollTop);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.7);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.3, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => stage.evaluate(el => el.scrollTop)).toBeGreaterThan(before + 100);
  await expect(present.locator(".present-side svg.qb-annotations[data-strokes]:not([data-strokes='0'])")).toHaveCount(0);
});
