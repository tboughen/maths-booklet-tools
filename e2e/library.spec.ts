// Resource library (docs/content/RESOURCE-LIBRARY.md): years, units in teaching order with a ring of
// lesson states, the chosen unit's versions, parts, lessons, history and feedback on the right, a
// search above and a Map view. The list and feedback are served behind staff sign-in, so these checks
// stand in a copy of the list (e2e/fixtures/library.json) and a pretend feedback service.
import { readFileSync } from "node:fs";
import { test, expect, type Page } from "./release-fixtures";

const fixture = readFileSync(new URL("./fixtures/library.json", import.meta.url), "utf8");
type Sent = Record<string, unknown>;
const thread = (over: Sent) => ({ number: 7, year: 9, unit: "A7", version: "Main", lesson: "A7.04", kind: "lesson", queued: false, agreed: false, opened: "2026-11-25T09:00:00Z", comments: [{ who: "Sam Jones", when: "2026-11-25T09:00:00Z", text: "Question 12 needs a whole-number example first." }], ...over });
async function open(page: Page, address = "/library", { threads = [thread({})] as Sent[], canAct = true, feedback = true, list = fixture, rebuilt = [] as Sent[], series = [] as Sent[], ideas = [] as Sent[] } = {}) {
  const sent: Sent[] = [], checks: Record<string, Sent> = {};
  await page.route("**/library-data/library.json", (route) => route.fulfill({ contentType: "application/json", body: list }));
  await page.route("**/library-data/files/**", (route) => route.fulfill({ contentType: "application/pdf", body: "%PDF-1.7" }));
  await page.route("**/api/library/feedback", async (route) => {
    if (!feedback) return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Feedback isn't switched on yet." }) });
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON();
      sent.push(body);
      if (body.action === "check") checks[body.id] = { updated: body.updated, by: "Tim Boughen", at: "2026-11-25T12:00:00Z" };
      if (body.action === "uncheck") delete checks[body.id];
      return route.fulfill({ contentType: "application/json", body: '{"ok":true}' });
    }
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ threads, checks, rebuilt, canAct, me: "Tim Boughen" }) });
  });
  // Every open series request, for the Noticeboard; a unit's own list (with ?year=) is routed by the tests that need it.
  await page.route("**/api/library/adapt", (route) => (route.request().method() === "GET" ? route.fulfill({ contentType: "application/json", body: JSON.stringify({ requests: series }) }) : route.fallback()));
  // Ideas on the Noticeboard: what is sent is kept with the feedback actions.
  await page.route("**/api/library/ideas", async (route) => {
    if (route.request().method() !== "POST") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ideas, canAnswer: canAct }) });
    sent.push({ ideas: true, ...route.request().postDataJSON() });
    return route.fulfill({ contentType: "application/json", body: '{"ok":true}' });
  });
  await page.goto(address);
  return { main: page.getByRole("main"), sent };
}

/** The status switch of a unit row opens from its coloured square (Tim, 14 Dec 2026). */
async function statusOf(row: ReturnType<Page["locator"]>, label: string) {
  await row.getByRole("button", { name: new RegExp(`change the status of ${label.replace(".", "\\.")}$`) }).first().click();
  return row.getByRole("group", { name: `Status of ${label}` });
}

test("a year shows rings in teaching order and a unit shows its parts, versions, lessons and history", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { main } = await open(page);
  await expect(main.getByRole("heading", { level: 1, name: "Resource library" })).toBeVisible();
  await main.getByRole("navigation", { name: "Years" }).getByRole("button", { name: /^Year 9/ }).click();
  const units = main.getByRole("region", { name: "Year 9 units" });
  await expect(units.getByRole("heading", { name: "Autumn term (estimate)" })).toBeVisible();
  await expect(units.locator(".library-unit-code").nth(1)).toHaveText("NP13");
  await expect(units.getByRole("button", { name: /^NP14/ })).toHaveClass(/is-empty/);
  // A unit with nothing made keeps its grey wheel, one segment a planned lesson, on a dashed card (Tim, 15 Dec 2026, option B).
  const quiet = units.locator(".library-unit.is-quiet").first();
  await expect(quiet.locator(".library-ring")).toBeVisible();
  await expect(quiet.locator(".library-unit-meta")).toHaveText(/^(\d+ lessons? planned|Nothing yet)$/);
  expect(await quiet.evaluate((b) => getComputedStyle(b).borderTopStyle)).toBe("dashed");
  const a7 = units.getByRole("button", { name: /^Now A7/ });
  await expect(a7).toContainText("1 feedback");
  await expect(a7.locator(".library-pills")).toHaveText("Foundation");
  await expect(a7.locator("circle.is-feedback")).toHaveCount(1);
  // A unit in two pieces: a navy tick at 12 o'clock where the first starts, and one where the second starts.
  const ticks = a7.locator(".library-ring-tick");
  await expect(ticks).toHaveCount(2);
  expect(await ticks.first().evaluate((l) => ["x1", "x2", "y2"].map((k) => Number(l.getAttribute(k))))).toEqual([28, 28, 0.5]);
  await expect(units.getByRole("heading", { name: "Other", exact: true })).toBeVisible();
  await a7.click();
  await expect(page).toHaveURL(/\/library\?year=9&unit=A7$/);
  const detail = main.getByRole("complementary", { name: "Unit resources" });
  await expect(detail.getByRole("heading", { level: 2 })).toHaveText("A7 Algebraic proficiency: visualising");
  // Unit booklets are one slim row each above the lessons (Tim, 14 Dec 2026).
  await expect(detail.locator(".library-rows.is-booklets > li").first()).toContainText("Part 1 A7.01 to A7.07");
  const answers = detail.getByRole("link", { name: "Answers PDF" }).first();
  expect(await answers.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(176, 18, 91)");
  await expect(answers).toHaveAttribute("href", /^\/library-data\/files\/[a-f0-9]{64}\//);
  const a704 = detail.locator(".library-rows > li").filter({ hasText: "A7.04" });
  await expect(a704).toHaveClass(/is-feedback/);
  await expect(a704.getByRole("group", { name: "Feedback on A7.04" })).toContainText("Sam Jones");
  // The lesson version printed on the paper (v2) is the row's version chip, which lists every copy.
  await expect(a704.locator(".library-ver-chip")).toHaveText("v2 ▾");
  await a704.locator(".library-ver-chip").click();
  const copies = a704.getByRole("group", { name: "Versions of A7.04" });
  await expect(copies).toContainText("First booklet version");
  await expect(copies.locator(".library-vnum")).toHaveText(["v2", "v1"]);
  await page.keyboard.press("Escape");
  await expect(copies).toBeHidden();
  await expect(detail.locator(".library-part-label")).toHaveText([/^Part 1/, /^Part 2/]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1920);
  await page.screenshot({ path: test.info().outputPath("library-shelves.png") });

  await detail.getByRole("group", { name: "Series" }).getByRole("button", { name: "Foundation" }).click();
  await expect(page).toHaveURL(/year=9&unit=A7&version=Foundation$/);
  await expect(detail.locator(".library-rows > li.is-waiting")).toHaveCount(2);
  await expect(detail).toContainText("Each series sits beside Main");
  await expect(detail.locator(".library-rows > li.is-main").first()).toContainText("Same as Main");
  await page.goBack();
  await expect(page).toHaveURL(/\/library\?year=9$/);
  await expect(detail).toContainText("Choose a unit");
  // The open unit closes when clicked again, or when empty space among the units is clicked.
  await a7.click();
  await expect(page).toHaveURL(/year=9&unit=A7$/);
  await a7.click();
  await expect(page).toHaveURL(/\/library\?year=9$/);
  await a7.click();
  await units.getByRole("heading", { name: "Spring term (estimate)" }).click();
  await expect(detail).toContainText("Choose a unit");
});

test("staff comment on a lesson and the editor queues it, closes it or brings back an earlier version", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { main, sent } = await open(page, "/library?year=9&unit=A7");
  const detail = main.getByRole("complementary", { name: "Unit resources" });
  const a704 = detail.locator(".library-rows > li").filter({ hasText: "A7.04" });
  const box = a704.getByRole("group", { name: "Feedback on A7.04" });
  await box.getByRole("textbox", { name: "Add a comment" }).fill("Agreed, page 3.");
  await box.getByRole("button", { name: "Send" }).click();
  await expect(box.getByRole("status")).toHaveText("Comment added.");
  await box.getByRole("button", { name: "Add to queue" }).click();
  await a704.locator(".library-ver-chip").click();
  await a704.getByRole("button", { name: "Make current again" }).click();
  await expect.poll(() => sent.map((s) => s.action)).toEqual(["comment", "queue", "restore"]);
  expect(sent[0]).toMatchObject({ year: 9, unit: "A7", version: "Main", lesson: "A7.04", text: "Agreed, page 3." });
  expect(sent[2]).toMatchObject({ lesson: "A7.04", updated: "2026-11-17" });

  await detail.getByRole("button", { name: "Feedback on this unit" }).click();
  const unitBox = detail.getByRole("group", { name: "Feedback on this unit" });
  await expect(unitBox).toContainText("Unit comments never go in the nightly queue");
  await main.getByRole("button", { name: /^Noticeboard/ }).click();
  const board = page.getByRole("dialog", { name: "Noticeboard" });
  await expect(board.getByRole("region", { name: "Inbox" })).toContainText("Y9 A7.04");
  await page.keyboard.press("Escape");
  await expect(board).toBeHidden();
});

test("an editor sets the status switch to Checked and the lesson turns green at once, and Waiting undoes it", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { main, sent } = await open(page, "/library?year=9&unit=A7", { threads: [] });
  const detail = main.getByRole("complementary", { name: "Unit resources" });
  const a700 = detail.locator(".library-rows > li").filter({ hasText: "A7.00" });
  await expect(a700).toHaveClass(/is-waiting/);
  // The coloured square opens the switch; the details strip holds it too (Tim, 14 Dec 2026).
  let status = await statusOf(a700, "A7.00");
  await expect(status.getByRole("button", { name: "Waiting" })).toHaveAttribute("aria-pressed", "true");
  await status.getByRole("button", { name: "Feedback" }).click();
  await expect(status).toBeHidden();
  await expect(a700.getByRole("button", { name: "Feedback on A7.00" })).toHaveAttribute("aria-expanded", "true");
  await a700.getByRole("button", { name: "Cancel" }).click();
  await expect(a700.getByRole("group", { name: "Feedback on A7.00" })).toHaveCount(0);
  status = await statusOf(a700, "A7.00");
  await expect(status.getByRole("button", { name: "Waiting" })).toHaveAttribute("aria-pressed", "true");
  await status.getByRole("button", { name: "Checked" }).click();
  await expect(a700).toHaveClass(/is-ready/);
  await a700.getByRole("button", { name: "A7.00: details" }).click();
  const strip = a700.getByRole("group", { name: "A7.00 details" });
  await expect(strip).toContainText("Checked by Tim Boughen");
  await expect(strip.getByRole("group", { name: "Status of A7.00" }).getByRole("button", { name: "Checked" })).toHaveAttribute("aria-pressed", "true");
  expect(sent[0]).toMatchObject({ action: "check", year: 9, unit: "A7", version: "Main", lesson: "A7.00", id: "y9-a7-00-lesson-booklet", updated: "2026-11-22" });
  await strip.getByRole("group", { name: "Status of A7.00" }).getByRole("button", { name: "Waiting" }).click();
  await expect(a700).toHaveClass(/is-waiting/);
  await expect.poll(() => sent.map((s) => s.action)).toEqual(["check", "uncheck"]);
});

test("a lesson rebuilt from your feedback shows an orange chip, a Noticeboard item and a top-bar count until it is checked", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const rebuilt = [{ number: 37, year: 9, unit: "A7", version: "Main", lesson: "A7.00", id: "y9-a7-00-lesson-booklet", updated: "2026-11-22", closed: "2026-11-22T22:41:00Z", note: "Rebuilt from these comments: a and b only.", mine: [{ when: "2026-11-20T09:00:00Z", text: "Use a and b only." }] }];
  // A numbered booklet names the new version: "v3 is ready".
  const numbered = JSON.parse(fixture);
  const r700 = numbered.resources.find((r: { id: string }) => r.id === "y9-a7-00-lesson-booklet");
  r700.number = r700.history.length + 1;
  r700.history.forEach((h: { number?: number }, i: number) => { h.number = r700.history.length - i; });
  const { main } = await open(page, "/library?year=9&unit=A7", { threads: [], rebuilt, list: JSON.stringify(numbered) });
  const a700 = main.getByRole("complementary", { name: "Unit resources" }).locator(".library-rows > li").filter({ hasText: "A7.00" });
  await expect(a700).toContainText("Rebuilt from your feedback");
  await expect(a700.locator(".library-rebuilt")).toContainText(`v${r700.number} is ready`);
  await expect(a700).toHaveClass(/is-waiting/);
  await a700.getByRole("button", { name: "What changed" }).click();
  await expect(a700).toContainText("Rebuilt from these comments: a and b only.");
  await expect(a700).toContainText("Use a and b only.");
  const nav = page.getByRole("navigation", { name: "Main sections" }).getByRole("link", { name: /Resource library/ });
  await expect(nav).toContainText("1");
  const button = main.getByRole("button", { name: /^Noticeboard/ });
  await expect(button.locator("b")).toHaveText("1");
  await expect(button.locator(".library-dot")).toHaveCount(1);
  await button.click();
  const inbox = page.getByRole("dialog", { name: "Noticeboard" }).getByRole("region", { name: "Inbox" });
  const item = inbox.locator(".notice-item").filter({ hasText: "Y9 A7.00" });
  await expect(item).toContainText("Rebuilt from your feedback · 22 Nov");
  await expect(item.locator(".library-new")).toHaveText("New");
  await expect(inbox.getByRole("heading", { name: "Inbox 1 new" })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("library-noticeboard-rebuilt.png") });
  await page.keyboard.press("Escape");
  // Others see the row as normal; here Checked ends the row's notice at once, and the count goes.
  await (await statusOf(a700, "A7.00")).getByRole("button", { name: "Checked" }).click();
  await expect(a700).toHaveClass(/is-ready/);
  await expect(a700).not.toContainText("Rebuilt from your feedback");
  await expect(nav.locator(".site-rebuilt-count")).toHaveCount(0);
  // The Noticeboard keeps it until it is opened: opening loses New and greys it, and × takes it off.
  await button.click();
  await item.locator(".notice-link").click();
  await expect(page.getByRole("dialog", { name: "Noticeboard" })).toBeHidden();
  await expect(button.locator(".library-dot")).toHaveCount(0);
  await button.click();
  await expect(item).toHaveClass(/is-opened/);
  await expect(item.locator(".library-new")).toHaveCount(0);
  await item.getByRole("button", { name: /^Dismiss Y9 A7\.00/ }).click();
  await expect(item).toHaveCount(0);
  await expect(inbox).toContainText("Lessons built for you and replies to your comments appear here");
  await page.reload();
  await main.getByRole("button", { name: /^Noticeboard/ }).click();
  await expect(page.getByRole("dialog", { name: "Noticeboard" }).locator(".notice-item")).toHaveCount(0);
});

test("anyone deletes their own comment with Undo, asks for a lesson not made yet, and a unit booklet has its own switch", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const mine = thread({ comments: [{ id: 5, who: "Tim Boughen", when: "2026-11-25T09:00:00Z", text: "Page 3 typo.", mine: true }, { id: 6, who: "Sam Jones", when: "2026-11-25T09:05:00Z", text: "Agreed." }] });
  const { main, sent } = await open(page, "/library?year=9&unit=A7", { threads: [mine] });
  const detail = main.getByRole("complementary", { name: "Unit resources" });
  const box = detail.getByRole("group", { name: "Feedback on A7.04" });
  await expect(box.getByRole("button", { name: /Delete your comment/ })).toHaveCount(1);
  await box.getByRole("button", { name: /Delete your comment/ }).click();
  await expect(box).toContainText("Comment deleted");
  await box.getByRole("button", { name: "Undo" }).click();
  await expect(box).toContainText("Page 3 typo.");
  await box.getByRole("button", { name: /Delete your comment/ }).click();
  await expect.poll(() => sent.map((s) => s.action), { timeout: 9000 }).toEqual(["delete"]);
  expect(sent[0]).toMatchObject({ lesson: "A7.04", comment: 5 });
  const booklet = detail.locator(".library-row.is-booklet").first();
  // A whole booklet's comment can name the wrapper pages it is about (Tim, 1 Dec 2026).
  await expect(booklet).toContainText("A7.01 to A7.07");
  // A whole booklet keeps its earlier versions too (Tim, 7 Dec 2026: the replaced A7b could not be opened).
  await booklet.locator(".library-ver-chip").click();
  await expect(booklet.getByRole("group", { name: /^Versions of Whole booklet/ })).toContainText("Newest");
  await page.keyboard.press("Escape");
  await booklet.getByRole("button", { name: /^Feedback on Whole booklet/ }).click();
  const pages = booklet.getByRole("group", { name: /Which pages/ });
  await pages.getByRole("button", { name: "Do it" }).click();
  await pages.getByRole("button", { name: "Contents" }).click();
  await expect(pages.getByRole("button", { name: "Contents" })).toHaveAttribute("aria-pressed", "true");
  await booklet.getByRole("textbox").fill("Add start pages.");
  await page.screenshot({ path: test.info().outputPath("library-whole-booklet.png") });
  await booklet.getByRole("button", { name: "Send", exact: true }).click();
  await expect.poll(() => sent.at(-1)?.action).toBe("comment");
  expect(sent.at(-1)).toMatchObject({ lesson: null, text: "Pages: Contents, Do it\nAdd start pages." });
  await page.screenshot({ path: test.info().outputPath("library-switch.png") });
  await main.getByRole("navigation", { name: "Years" }).getByRole("button", { name: /^Year 9/ }).click();
  await main.getByRole("region", { name: "Year 9 units" }).getByRole("button", { name: /^NP14/ }).click();
  // Lessons not made yet are requested with a teacher code (Tim, 1 Dec 2026), never by a bare comment.
  await expect(detail.locator(".library-request-bar")).toContainText("8 lessons not made yet.");
  const none = detail.locator(".library-rows > li").filter({ hasText: "NP14.01" });
  await none.getByRole("button", { name: "Request", exact: true }).click();
  const form = detail.getByRole("group", { name: "Request new lessons" });
  await expect(none.getByRole("checkbox", { name: "Request NP14.01" })).toBeChecked();
  await detail.getByRole("checkbox", { name: "Request NP14.02" }).check();
  await expect(form.getByRole("button", { name: "Request 2 lessons" })).toBeDisabled();
  await form.getByRole("textbox", { name: /Teacher code/ }).fill("ama");
  await form.getByRole("combobox", { name: /Class/ }).fill("9X1");
  await page.screenshot({ path: test.info().outputPath("library-request.png") });
  await form.getByRole("button", { name: "Request 2 lessons" }).click();
  await expect(detail.getByRole("status")).toHaveText("Requested 2 lessons for AMA. They are in tonight's build queue.");
  expect(sent.at(-1)).toMatchObject({ action: "request", year: 9, unit: "NP14", version: "Main", lessons: ["NP14.01", "NP14.02"], by: "AMA", className: "9X1" });
  expect(await page.evaluate(() => localStorage.getItem("mathsdock.teacherCode"))).toBe("AMA");
});

test("a requested lesson shows who asked, sits in tonight's build queue and in My requests until it is built", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const asked = thread({ number: 9, unit: "NP14", lesson: "NP14.01", queued: true, newLesson: true, requests: [{ by: "AMA", class: "9X1", needed: "2026-12-03", when: "2026-12-01T05:00:00Z", mine: true }], comments: [{ who: "Tim Boughen", when: "2026-12-01T05:00:00Z", text: "Requested for AMA · class 9X1 · needed by 2026-12-03.", mine: true }] });
  const built = { number: 11, year: 9, unit: "A7", version: "Main", lesson: "A7.00", id: "y9-a7-00-lesson-booklet", updated: "2026-11-22", closed: "2026-11-30T22:40:00Z", built: true, note: "Built new from the scheme.", mine: [{ when: "2026-11-29T09:00:00Z", text: "Requested for AMA." }] };
  const easier = { number: 50, when: "2026-11-30T09:00:00Z", year: 9, unit: "A7", lesson: null, kind: "easier", name: "Easier (9X)", who: "Tim Boughen", mine: true };
  const { main, sent } = await open(page, "/library?year=9&unit=NP14", { threads: [asked], canAct: false, rebuilt: [built], series: [easier] });
  // One button: the number counts what is new for you (the lesson built from your request).
  const button = main.getByRole("button", { name: /^Noticeboard/ });
  await expect(button.locator("b")).toHaveText("1");
  await page.screenshot({ path: test.info().outputPath("library-noticeboard-button.png"), clip: { x: 0, y: 0, width: 1920, height: 220 } });
  await button.click();
  const board = page.getByRole("dialog", { name: "Noticeboard" });
  const inbox = board.getByRole("region", { name: "Inbox" }), mine = board.getByRole("region", { name: "My requests" });
  // Built moves to the Inbox; My requests holds only what is still waiting.
  await expect(inbox.locator(".notice-item.is-mine")).toContainText("Built from your request");
  await expect(mine.getByRole("heading", { name: "My requests 2 waiting" })).toBeVisible();
  await expect(mine).not.toContainText("A7.00");
  await expect(mine.locator(".notice-item").filter({ hasText: "NP14.01" })).toContainText("For 9X1 · by 3 Dec · queued");
  await expect(mine).toContainText("Y9 A7 · Easier (9X)");
  await expect(inbox.getByRole("heading", { name: "New lessons" })).toBeVisible();
  await expect(inbox.getByRole("heading", { name: "Series" })).toBeVisible();
  await expect(inbox.getByRole("heading", { name: "Changes" })).toHaveCount(0);
  await expect(inbox).toContainText("Requested by AMA · for 9X1 · needed by 3 Dec · queued for tonight");
  await expect(inbox).toContainText("Tonight: 1 new lesson and 1 series queued");
  await expect(inbox.locator(".notice-item:not(.is-mine) .library-new")).toHaveCount(0);
  await expect(board.getByRole("button", { name: "Add to queue" })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("library-noticeboard.png") });
  await board.getByRole("button", { name: "Close" }).click();
  const detail = main.getByRole("complementary", { name: "Unit resources" });
  const row = detail.locator(".library-rows > li").filter({ hasText: "NP14.01" });
  await expect(row).toHaveClass(/is-requested/);
  await expect(row).toContainText("Requested by AMA · for 9X1 · needed by 3 Dec · in tonight's build queue");
  await expect(row).toContainText("New build tonight");
  await expect(detail.locator(".library-request-bar")).toContainText("7 lessons not made yet.");
  await page.screenshot({ path: test.info().outputPath("library-requested.png") });
  await row.getByRole("button", { name: "1 comment" }).click();
  await row.getByRole("button", { name: "Cancel my request" }).click();
  await expect.poll(() => sent.at(-1)).toMatchObject({ action: "no-change", lesson: "NP14.01" });
});

test("the Noticeboard shows new lessons, changes and series in colour, with a dot for what came in since it was last opened", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("mathsdock.queueSeen", "2026-11-28T00:00:00Z"); } });
  const asked = thread({ number: 9, unit: "NP14", lesson: "NP14.01", queued: true, newLesson: true, requests: [{ by: "AMA", when: "2026-12-01T05:00:00Z", mine: false }], comments: [{ who: "Sam Jones", when: "2026-12-01T05:00:00Z", text: "Requested for AMA." }] });
  const old = thread({});
  const other = thread({ number: 8, lesson: "A7.03", comments: [{ who: "Kim Lee", when: "2026-11-25T09:00:00Z", text: "Page 2 is crowded." }] });
  const easier = { number: 50, when: "2026-11-27T09:00:00Z", year: 9, unit: "A7", lesson: null, kind: "easier", name: "Easier (9X)", who: "Sam Jones", mine: false };
  const { main, sent } = await open(page, "/library?year=9&unit=A7", { threads: [asked, old, other], series: [easier] });
  const button = main.getByRole("button", { name: /^Noticeboard/ });
  await expect(button.locator("b")).toHaveText("1");
  await expect(button.locator(".library-dot")).toHaveCount(1);
  await button.click();
  const inbox = page.getByRole("dialog", { name: "Noticeboard" }).getByRole("region", { name: "Inbox" });
  await expect(inbox.locator(".library-new")).toHaveCount(1);
  await expect(inbox.locator(".notice-item").filter({ hasText: "NP14.01" }).locator(".library-new")).toHaveText("New");
  await expect(inbox.locator(".notice-item.is-violet")).toHaveCount(2);
  await expect(inbox.locator(".notice-item.is-slate")).toHaveCount(1);
  await expect(inbox.locator(".notice-item").filter({ hasText: "NP14.01" }).getByRole("button", { name: "Take out of the queue" })).toBeVisible();
  // Add to queue on each change, and Add all to queue only when two or more are waiting.
  await expect(inbox.getByRole("button", { name: "Add to queue" })).toHaveCount(2);
  await expect(inbox).toContainText("Tonight: 1 new lesson and 1 series queued");
  await inbox.getByRole("button", { name: "Add all to queue" }).click();
  await expect.poll(() => sent.filter((s) => s.action === "queue").map((s) => s.lesson)).toEqual(["A7.04", "A7.03"]);
  await page.screenshot({ path: test.info().outputPath("library-noticeboard-editor.png") });
  await page.getByRole("dialog", { name: "Noticeboard" }).getByRole("button", { name: "Close" }).click();
  // Opening it clears the dot, and it stays clear after a reload.
  await expect(button.locator(".library-dot")).toHaveCount(0);
  await page.reload();
  await expect(main.getByRole("button", { name: /^Noticeboard/ }).locator(".library-dot")).toHaveCount(0);
});

test("anyone suggests an idea, adds Me too or a reply, and an editor answers it, which moves it to Earlier ideas", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const ideas = [
    { number: 3, tag: "layout", text: "Bigger worked example on side 1\nEspecially Year 7.", who: "JHO", when: "2026-12-02T08:00:00Z", mine: false, metoo: 2, metooMine: false, replies: [{ who: "Sam Jones", when: "2026-12-02T08:30:00Z", text: "Yes please.", mine: false }] },
    { number: 2, tag: "formats", text: "Top Trumps cards for Year 9 gradients", who: "Kim Lee", when: "2026-11-30T08:00:00Z", mine: false, metoo: 0, metooMine: false, replies: [], answer: { status: "planned", who: "Tim Boughen", when: "2026-12-01T08:00:00Z", text: "After Christmas." } },
  ];
  const { main, sent } = await open(page, "/library", { threads: [], ideas });
  await main.getByRole("button", { name: /^Noticeboard/ }).click();
  const col = page.getByRole("dialog", { name: "Noticeboard" }).getByRole("region", { name: "Ideas" });
  await expect(col.getByRole("heading", { name: "Ideas 1 new" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Noticeboard" }).getByRole("region", { name: "My requests" })).toContainText("Lessons you've asked for appear here until they're built");
  await col.getByRole("button", { name: "Suggest an idea" }).click();
  const share = col.getByRole("button", { name: "Share idea" });
  await expect(share).toBeDisabled();
  await col.getByRole("group", { name: "What is it about?" }).getByRole("button", { name: "A year group" }).click();
  await col.getByRole("textbox", { name: "Your idea" }).fill("More retrieval for Year 8");
  await share.click();
  await expect(col.getByRole("status")).toHaveText("Thank you. Your idea is on the board.");
  const first = col.locator(".notice-item").filter({ hasText: "Bigger worked example on side 1" });
  await expect(first).toContainText("Booklet layout · JHO · 2 Dec");
  await first.getByRole("button", { name: "Me too, 2 so far" }).click();
  await first.getByRole("button", { name: "Reply · 1" }).click();
  await expect(first).toContainText("Especially Year 7.");
  await expect(first).toContainText("Sam Jones, 2 Dec: Yes please.");
  await first.getByRole("textbox", { name: "Your reply" }).fill("Agreed.");
  await first.getByRole("button", { name: "Send reply" }).click();
  await first.getByRole("button", { name: "Answer" }).click();
  await first.getByRole("group", { name: "Answer" }).getByRole("button", { name: "Not now" }).click();
  await first.getByRole("button", { name: "Send answer" }).click();
  await expect.poll(() => sent.filter((s) => s.ideas).map((s) => s.action)).toEqual(["suggest", "metoo", "reply", "answer"]);
  expect(sent.filter((s) => s.ideas)).toMatchObject([{ tag: "year", text: "More retrieval for Year 8" }, { number: 3 }, { number: 3, text: "Agreed." }, { number: 3, status: "not-now", text: "" }]);
  await expect(col.getByRole("heading", { name: "Earlier ideas" })).toBeVisible();
  await expect(col.locator(".notice-item").filter({ hasText: "Top Trumps" })).toContainText("Planned · Tim Boughen: “After Christmas.”");
  await page.screenshot({ path: test.info().outputPath("library-noticeboard-ideas.png") });
  // Ideas never go into the nightly build queue.
  expect(sent.some((s) => s.action === "queue")).toBe(false);
});

test("colleagues who are not editors can comment and check but not queue or close comments, and feedback that is off says so", async ({ page }) => {
  const { main, sent } = await open(page, "/library?year=9&unit=A7", { canAct: false });
  const detail = main.getByRole("complementary", { name: "Unit resources" });
  const box = detail.getByRole("group", { name: "Feedback on A7.04" });
  await expect(box.getByRole("button", { name: "Send" })).toBeVisible();
  await expect(box.getByRole("button", { name: "Add to queue" })).toHaveCount(0);
  // Any teacher marks a lesson Checked (Tim, 8 Dec 2026), and Waiting takes it back.
  const a700 = detail.locator(".library-rows > li").filter({ hasText: "A7.00" });
  await (await statusOf(a700, "A7.00")).getByRole("button", { name: "Checked" }).click();
  await expect(a700).toHaveClass(/is-ready/);
  expect(sent[0]).toMatchObject({ action: "check", lesson: "A7.00", close: false });
  await (await statusOf(a700, "A7.00")).getByRole("button", { name: "Waiting" }).click();
  await expect(a700).toHaveClass(/is-waiting/);
  // Open comments are an editor's to close: nothing is sent.
  const a704 = detail.locator(".library-rows > li").filter({ hasText: "A7.04" });
  await (await statusOf(a704, "A7.04")).getByRole("button", { name: "Checked" }).click();
  await expect(a704).toContainText("an editor closes them");
  await expect.poll(() => sent.map((s) => s.action)).toEqual(["check", "uncheck"]);
  await page.unroute("**/api/library/feedback");
  await page.unroute("**/library-data/**");
  const off = await open(page, "/library?year=9&unit=A7", { feedback: false });
  await expect(off.main.getByRole("complementary", { name: "Unit resources" })).toContainText("Feedback isn't switched on yet.");
  await expect(off.main.getByRole("button", { name: /^Noticeboard/ })).toHaveCount(0);
});

test("the year list is grouped by qualification: GCSE Years 7 to 11, then Entry Level with one ELC page split into Entry 1, 2 and 3", async ({ page }) => {
  for (const [width, height] of [[1920, 1080], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    const { main } = await open(page, "/library?year=9");
    const years = main.getByRole("navigation", { name: "Years" });
    await expect(years.getByRole("heading", { level: 3 })).toHaveText(["GCSE", "Entry Level"]);
    await expect(years.getByRole("group", { name: "GCSE" }).getByRole("button")).toHaveText([/^Year 7/, /^Year 8/, /^Year 9/, /^Year 10/, /^Year 11/]);
    const elc = years.getByRole("group", { name: "Entry Level" }).getByRole("button");
    await expect(elc).toHaveText(/^ELC1 unit$/);
    await expect(elc).toBeInViewport();
    await page.screenshot({ path: test.info().outputPath(`library-groups-${width}.png`) });
    await elc.click();
    await expect(page).toHaveURL(/\/library\?year=101$/);
    const units = main.getByRole("region", { name: "ELC units" });
    await expect(units.getByRole("heading", { level: 2 })).toHaveText("ELC");
    // Entry 1, 2 and 3 are clear sections of the one ELC page, each shown even with nothing in it yet (Tim, 11 Dec 2026).
    // Entry levels use the same headings as the terms (Tim, 14 Dec 2026): a label running into a line.
    await expect(units.locator(".library-section h3")).toHaveText(["Entry 1", "Entry 2", "Entry 3", "Other"]);
    await expect(units.locator(".library-section").nth(1)).toContainText("Nothing for Entry 2 yet.");
    // No Silent starters shelf until the course has a run; Other stays.
    await expect(units.getByRole("button", { name: /Silent starters/ })).toHaveCount(0);
    await units.getByRole("button", { name: /^ELC4 Money/ }).click();
    const detail = main.getByRole("complementary", { name: "Unit resources" });
    await expect(detail.getByRole("heading", { level: 2 })).toHaveText("ELC4 Money");
    await expect(detail.locator(".library-hint").first()).toContainText("ELC · Entry 1 · 2 lessons · 0 of 2 ready · 1 waiting");
    await page.screenshot({ path: test.info().outputPath(`library-elc-${width}.png`) });
  }
});

test("search finds booklets across years and opens their unit", async ({ page }) => {
  const { main } = await open(page);
  await expect(main.getByRole("heading", { level: 2, name: "Year 7" })).toBeVisible();
  await page.keyboard.press("/");
  const box = main.getByRole("searchbox", { name: "Search the library" });
  await expect(box).toBeFocused();
  await page.keyboard.type("pie charts");
  const results = main.getByRole("region", { name: "Search results" });
  await expect(results).toContainText("SP8.07");
  await expect(results.getByRole("status")).toHaveText(/^\d+ booklets? found$/);
  await results.getByRole("button", { name: /Year 10 · SP8/ }).first().click();
  await expect(page).toHaveURL(/year=10&unit=SP8/);
  await expect(main.getByRole("complementary", { name: "Unit resources" }).getByRole("heading", { level: 2 })).toContainText("SP8");
  await box.fill("zzzz");
  await expect(main.getByRole("status")).toContainText("Nothing matches");
});

test("the Map view shows every unit's lessons as squares, one row per version, and opens a unit", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { main } = await open(page, "/library?view=map");
  const map = main.getByRole("region", { name: "Scheme map" });
  await expect(map.getByRole("heading", { level: 2 })).toHaveText(["Year 7", "Year 8", "Year 9", "Year 10", "Year 11", "ELC"]);
  const a7 = map.getByRole("button", { name: /^A7 Algebraic proficiency: visualising: \d+ of \d+ ready/ });
  await expect(a7.locator(".library-map-version")).toHaveCount(2);
  await expect(map.getByRole("button", { name: /^NP14 .*: nothing yet$/ })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("library-map.png") });
  await a7.click();
  await expect(page).toHaveURL(/year=9&unit=A7/);
  await expect(main.getByRole("button", { name: "Shelves" })).toHaveAttribute("aria-pressed", "true");
});

test("a list that cannot be loaded says so, and narrow screens do not spill sideways", async ({ page }) => {
  await page.route("**/library-data/library.json", (route) => route.fulfill({ status: 403, body: "" }));
  await page.goto("/library");
  await expect(page.getByRole("alert")).toHaveText("Sign in again to see the library.");
  await page.unroute("**/library-data/library.json");
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "/library?year=9&unit=A7");
  await expect(page.getByRole("complementary", { name: "Unit resources" })).toContainText("A7.03");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("a teacher gives the class, room and date, describes a cover lesson, checks it against the scheme and presses Build now", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const sent: Sent[] = [];
  const log = [{ number: 40, when: new Date(Date.now() - 3600000).toISOString(), year: 9, tier: "Higher", who: "Ann Lee", mine: false, text: "Mock revision for Paper 3.", state: "ready" }];
  await page.route("**/api/library/cover", async (route) => {
    if (route.request().method() === "POST") {
      sent.push(route.request().postDataJSON());
      const b = sent[0] as { className: string; room: string; date: string };
      log.unshift({ number: 41, when: new Date().toISOString(), year: 10, tier: "Foundation", className: b.className, room: b.room, date: b.date, who: "Sam Jones", mine: true, text: "We're on NP17, lesson 3.", state: "building" } as (typeof log)[number]);
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ number: 41, started: true }) });
    }
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ requests: log, building: true }) });
  });
  const { main } = await open(page, "/library?view=cover");
  const form = main.locator(".cover-form");
  await expect(form.getByRole("heading", { name: "Create cover booklet" })).toBeVisible();
  await expect(main.locator(".cover-log").getByRole("heading", { name: "Cover library" })).toBeVisible();
  await expect(main.locator(".cover-log")).toContainText("Ann Lee");
  // The date starts on the next weekday.
  const date = form.getByLabel("Cover for (date)");
  const next = await date.inputValue();
  expect(new Date(`${next}T12:00:00`).getDay()).not.toBe(0);
  expect(new Date(`${next}T12:00:00`).getDay()).not.toBe(6);
  await expect(form.getByRole("button", { name: "Check and build" })).toBeDisabled();
  await form.getByRole("button", { name: "Revise our unit up to a lesson" }).click();
  await expect(form.locator("#cover-text")).toHaveValue("We're on unit … , lesson … . Revise the lessons so far.");
  await form.getByRole("radio", { name: "Foundation" }).check();
  // A lesson picked for one unit is dropped when the text names another unit.
  await form.locator("#cover-text").fill("We're on NP17.");
  await form.locator(".cover-upto select").selectOption("NP17.02");
  await expect(form.locator(".cover-plan")).toContainText("NP17.01 to NP17.02");
  await form.locator("#cover-text").fill("We're on SP8.");
  await expect(form.locator(".cover-upto select")).toHaveValue("");
  await form.locator("#cover-text").fill("We're on NP17, lesson 3. Revise the lessons so far.");
  await form.getByRole("checkbox", { name: "This is cover work for myself or a colleague." }).check();
  // Class and room are required before it builds.
  await expect(form.getByRole("button", { name: "Check and build" })).toBeDisabled();
  await form.getByLabel("Class", { exact: true }).fill("10X2");
  await expect(form.getByRole("button", { name: "Check and build" })).toBeDisabled();
  await expect(form).toContainText("Give the room.");
  await form.getByLabel("Room", { exact: true }).fill("M4");
  // The check shows live under the box; one press builds (Tim, 28 Nov: tick, Check and build, done).
  await expect(form.locator(".cover-plan")).toContainText("Year 10 Foundation revising NP17.01 to NP17.03");
  await expect(form).not.toContainText("Requests are logged.");
  // The notes sit behind (i) tips that open on a tap.
  const tip = form.getByRole("button", { name: "What you can ask for" });
  await tip.click();
  await expect(form.locator(".cover-tip.is-open .cover-tip-box")).toBeVisible();
  await expect(form.locator(".cover-tip.is-open .cover-tip-box")).toContainText("Sparx codes");
  await page.screenshot({ path: test.info().outputPath("library-cover.png") });
  await tip.click();
  await form.getByRole("button", { name: "Check and build" }).click();
  await expect(form.getByRole("status")).toContainText("Building your cover booklet now");
  expect(sent).toEqual([{ year: 10, tier: "Foundation", className: "10X2", room: "M4", date: next, absent: true, text: "We're on NP17, lesson 3. Revise the lessons so far.", plan: expect.stringContaining("NP17.01 to NP17.03"), attachment: null }]);
  const first = main.locator(".cover-log li", { hasText: "Class 10X2" });
  await expect(first).toContainText("Class 10X2 · Room M4");
  await expect(first).toContainText("asked by you");
  await page.screenshot({ path: test.info().outputPath("library-cover-sent.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("cover booklets live only in the Cover library: newest date first, PDFs, a 7-day fold and Delete for editors", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const data = JSON.parse(fixture);
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const pdf = (id: string, role: string) => ({ role, format: "pdf", name: `${id}_${role}.pdf`, bytes: 1, href: `library-data/files/${id}_${role}.pdf` });
  const cover = (id: string, title: string, note: string) => ({ id, year: 9, unit: "REVIEW", version: "Main", title, type: "revision-lesson", status: "waiting", updated: day(-1), note, files: [pdf(id, "pupil"), pdf(id, "answers")], history: [] });
  data.resources.push(cover("y9-cover-41", "Cover lesson 41", `Cover request #41. Class 9H1, room M4, ${day(1)}.`), cover("y9-cover-30", "Cover lesson 30", "Cover lesson, 2026-11-01"));
  const log = [{ number: 41, when: new Date().toISOString(), year: 9, tier: "Higher", className: "9H1", room: "M4", date: day(1), who: "Ann Lee", mine: false, text: "Mock revision", state: "ready" },
    { number: 42, when: new Date().toISOString(), year: 10, tier: "Foundation", className: "10X2", room: "S2", date: day(3), who: "Sam Jones", mine: true, text: "NP17", state: "waiting" },
    { number: 43, when: new Date(Date.now() - 6 * 60000).toISOString(), since: new Date(Date.now() - 4 * 60000).toISOString(), year: 11, tier: "Foundation", className: "11F3", room: "S1", date: day(0), who: "Sam Jones", mine: true, text: "Mock Paper 3", state: "building" }];
  const sent: Sent[] = [];
  let removed: string[] = [];
  await page.route("**/api/library/cover*", async (route) => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON();
      sent.push(body);
      removed = [...removed, body.id];
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, removed }) });
    }
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(new URL(route.request().url()).searchParams.get("only") === "removed" ? { removed, canDelete: true } : { requests: log, building: true }) });
  });
  // Not on the shelf.
  const { main } = await open(page, "/library?year=9&unit=REVIEW", { list: JSON.stringify(data) });
  await expect(main).not.toContainText("Cover lesson 41");
  await expect(main.getByRole("button", { name: /Delete cover/ })).toHaveCount(0);
  await main.getByRole("button", { name: "Cover", exact: true }).click();
  const lib = main.locator(".cover-log");
  // Grouped by the date the cover is for: today, then coming up soonest first.
  const todayItems = lib.getByRole("region", { name: "Today" }).locator("li");
  await expect(todayItems).toHaveCount(1);
  await expect(todayItems.first()).toContainText("Class 11F3 · Room S1");
  await expect(todayItems.first().getByRole("progressbar", { name: "Building" })).toBeVisible();
  await expect(todayItems.first()).toContainText(/About 1[12] minutes left/);
  const items = lib.getByRole("region", { name: "Coming up" }).locator("li");
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText("Class 9H1 · Room M4");
  await expect(items.nth(0)).toContainText("Ready");
  await expect(items.nth(1)).toContainText("Class 10X2 · Room S2");
  await expect(items.nth(1)).toContainText("Saved, waiting to start");
  await expect(items.nth(0)).toContainText("Cover for");
  await expect(items.nth(0).getByRole("link", { name: "Pupil PDF" })).toHaveAttribute("href", /y9-cover-41_pupil\.pdf$/);
  await expect(items.nth(0).getByRole("link", { name: "Answers PDF" })).toHaveAttribute("href", /y9-cover-41_answers\.pdf$/);
  const older = lib.locator(".cover-older");
  await expect(older.locator("summary")).toHaveText("Older cover (1)");
  await older.locator("summary").click();
  await expect(older).toContainText("Sun 1 Nov");
  await page.screenshot({ path: test.info().outputPath("cover-library.png") });
  await items.nth(0).getByRole("button", { name: "Delete cover booklet" }).click();
  await items.nth(0).getByRole("button", { name: "Yes, delete it" }).click();
  await expect(lib).not.toContainText("Class 9H1");
  expect(sent).toEqual([{ action: "remove", id: "y9-cover-41" }]);
  // Search never finds cover work.
  await main.getByRole("searchbox").fill("Cover lesson 30");
  await expect(main).not.toContainText("Older cover (");
  await expect(main).toContainText("Nothing matches “Cover lesson 30”");
});

test("the Cover button sits top right in its own colour, apart from Shelves and Map", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.route("**/api/library/cover*", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ requests: [], building: false, removed: [], canDelete: false }) }));
  const { main } = await open(page);
  const button = main.getByRole("button", { name: "Cover", exact: true });
  await expect(main.getByRole("group", { name: "View" }).getByRole("button")).toHaveText(["Shelves", "Map"]);
  await expect(button).toHaveCSS("color", "rgb(11, 110, 117)");
  const box = (await button.boundingBox())!, views = (await main.getByRole("group", { name: "View" }).boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(views.y);
  expect(Math.abs(box.x + box.width - (views.x + views.width))).toBeLessThan(4);
  await page.screenshot({ path: test.info().outputPath("library-cover-button.png") });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(main.locator(".cover-form")).toBeVisible();
});

test("Other (once One-offs) shows class, day used and who asked, folds past ones away, and the asker deletes theirs", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const data = JSON.parse(fixture);
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const pdf = (id: string, role: string) => ({ role, format: "pdf", name: `${id}_${role}.pdf`, bytes: 1, href: `library-data/files/${id}_${role}.pdf` });
  const oneOff = (id: string, title: string, used: string, owner?: string) => ({ id, year: 11, unit: "ONEOFFS", version: "Main", type: "one-off", title, class: "11X2", used, askedBy: "Ann Lee", owner, status: "waiting", updated: day(-2), files: [pdf(id, "pupil"), pdf(id, "answers")], history: [] });
  // Only this test's own dated one-offs, so the fixture's real ones never age into Past as the calendar moves on.
  data.resources = data.resources.filter((r: { unit?: string; kept?: boolean }) => r.unit !== "ONEOFFS" || r.kept);
  data.resources.push(oneOff("y11-p1-revision", "Paper 1 revision", day(2), "ann.lee@school.example"), oneOff("y11-old-revision", "Old revision sheet", day(-10)));
  let removed: string[] = [];
  const sent: Sent[] = [];
  await page.route("**/api/library/cover*", async (route) => {
    if (route.request().method() === "POST") { const body = route.request().postDataJSON(); sent.push(body); removed = [...removed, body.id]; return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, removed }) }); }
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ removed, canDelete: false, me: "ann.lee@school.example" }) });
  });
  const { main, sent: feedback } = await open(page, "/library?year=11&unit=ONEOFFS", { list: JSON.stringify(data), threads: [], canAct: true });
  const panel = main.getByRole("complementary", { name: "Unit resources" });
  await expect(panel.getByRole("heading", { name: "Other" })).toBeVisible();
  const card = panel.locator("li", { hasText: "Paper 1 revision" });
  await expect(card).toContainText("Class 11X2");
  await expect(card).toContainText("asked for by Ann Lee");
  await expect(card.getByRole("link", { name: "Pupil PDF" })).toBeVisible();
  // A kept one-off never folds.
  await expect(panel.getByRole("heading", { name: "Kept" })).toBeVisible();
  // Ten days ago is folded away.
  const past = panel.locator("details", { hasText: "Past one-offs (1)" });
  await expect(past.getByText("Old revision sheet")).toBeHidden();
  await past.locator("summary").click();
  await expect(past.getByText("Old revision sheet")).toBeVisible();
  // Not an editor and not the asker: no Delete on the old one.
  await expect(past.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await card.getByRole("button", { name: "Keep as booklet" }).click();
  await expect.poll(() => feedback.find((s) => s.action === "comment")).toMatchObject({ unit: "ONEOFFS", booklet: "y11-p1-revision" });
  await card.getByRole("button", { name: "Delete" }).click();
  await card.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(panel.getByText("Paper 1 revision")).toHaveCount(0);
  expect(sent).toEqual([{ action: "remove", id: "y11-p1-revision" }]);
});

test("Silent starters is each year's first shelf, shared with everyone, laid out like lessons; Other sits at the bottom", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const data = JSON.parse(fixture);
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const pdf = (id: string, role: string) => ({ role, format: "pdf", name: `${id}_${role}.pdf`, bytes: 1, href: `library-data/files/${id}_${role}.pdf` });
  const run = (id: string, topic: string, updated: string, over = {}) => ({ id, year: 9, unit: "ONEOFFS", version: "Main", type: "one-off", title: "Run silent starters", topic, kept: true, starter: true, owner: "someone.else@school.example", status: "waiting", updated, files: [pdf(id, "pupil"), pdf(id, "board")], history: [], ...over });
  data.resources = data.resources.filter((r: { starter?: boolean; year: number }) => !(r.year === 9 && r.unit === "ONEOFFS"));
  data.resources.push(
    run("y9-run-2", "Fractions, factorising and probability", day(-8), { slots: [{ name: "Multiply fractions" }, { name: "Gradient up", codes: ["A7.03"] }, { name: "Factorise", codes: ["A8.06"] }, { name: "Read the y-intercept", codes: ["A7.05"] }] }),
    run("y9-run-3", "Straight lines and factorising", day(-1), { starters: [1, 2, 3] }),
    run("y9-run-1", "Fractions, perimeter and expanding", day(-30), { starters: [4, 5, 6] }),
  );
  await page.route("**/api/library/cover*", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ removed: [], canDelete: false, me: "me@school.example" }) }));
  const { main } = await open(page, "/library?year=9", { list: JSON.stringify(data), threads: [], canAct: false });
  const units = main.getByRole("region", { name: "Year 9 units" });
  // Silent starters first, Other last; Review and One-offs are no longer shelves of their own.
  const shelves = units.locator(".library-unit");
  await expect(shelves.first()).toContainText("Silent starters");
  await expect(shelves.last()).toContainText("Other");
  // Silent starters sit above the first term, under a heading in the same style as the terms (Tim, 14 Dec 2026).
  await expect(units.locator(".library-section").first().locator("h3")).toHaveText("Silent starters");
  await expect(units.locator(".library-section").first()).toContainText("Silent starters");
  await expect(units.getByRole("button", { name: /One-offs/ })).toHaveCount(0);
  await expect(units.getByRole("button", { name: /Review and booster/ })).toHaveCount(0);
  await shelves.first().click();
  await expect(page).toHaveURL(/unit=STARTERS/);
  const panel = main.getByRole("complementary", { name: "Unit resources" });
  await expect(panel.getByRole("heading", { name: "Silent starters" })).toBeVisible();
  // Another teacher's runs show to everyone, newest first, named by their maths; the old one folds into Older runs.
  const rows = panel.locator(".library-rows").first().locator("> li");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Straight lines and factorising");
  await expect(rows.nth(1)).toContainText("Fractions, factorising and probability");
  await expect(panel.getByText("Older runs (1)")).toBeVisible();
  // A number per starter: the ones in the file open in Present at their page.
  const second = rows.nth(1);
  await expect(second.getByRole("link", { name: "Open starter 4" })).toHaveAttribute("href", /present=y9-run-2&page=4$/);
  const third = rows.nth(0);
  await expect(third.getByRole("link", { name: "Open starter 4" })).toHaveCount(0);
  await expect(third.getByText("4", { exact: true })).toHaveAttribute("title", "Starter 4 is not in the library");
  await expect(second.getByText("Print one")).toBeVisible();
  await expect(second.getByRole("button", { name: "Print all 6" })).toBeVisible();
  await expect(second.getByRole("link", { name: "Pupil PDF" })).toHaveCount(0);
  // Lesson pills: a slot with no lesson is named in red; a lesson pill opens its unit.
  await expect(second.getByText("Multiply fractions: no lesson yet")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("library-starters-shelf.png") });
  await second.getByRole("button", { name: "A7.05 Read the y-intercept" }).click();
  await expect(page).toHaveURL(/unit=A7(&|$)/);
  // Other holds the Review unit's lessons; an old One-offs address opens it.
  await page.goto("/library?year=9&unit=ONEOFFS");
  await expect(panel.getByRole("heading", { name: "Other" })).toBeVisible();
  await expect(panel).toContainText("Year 9 review");
});

test("Edit opens a library lesson in the Booklet builder, and Save to library sends the edit with a note", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { a7Booklet } = await import("../packages/resource-core/src/booklet-fixtures");
  const { singleLessonBooklet } = await import("../packages/resource-core/src/index");
  const lessonSource = { code: "A7.03", sides: 6, lessonNumber: 3, working: [], booklet: singleLessonBooklet(a7Booklet, 1).booklet };
  const list = JSON.parse(fixture);
  const sourceHref = `library-data/files/${"c".repeat(64)}/y9-a7-03-lesson-booklet_source.json`;
  list.resources.find((r: { id: string }) => r.id === "y9-a7-03-lesson-booklet").files.push({ role: "source", format: "json", name: "y9-a7-03-lesson-booklet_source.json", bytes: 100, href: sourceHref });
  const saved: Sent[] = [];
  await page.route("**/api/library/edit", (route) => {
    saved.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ edit: { key: "library/edits/x/y.json" }, alerted: true }) });
  });
  const { main } = await open(page, "/library?year=9&unit=A7", { list: JSON.stringify(list) });
  // Registered after the page's own file route, so it wins for the lesson source.
  await page.route(`**/${sourceHref}`, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(lessonSource) }));
  const row = main.getByRole("complementary", { name: "Unit resources" }).locator(".library-rows > li").filter({ hasText: "A7.03" });
  // The lesson source is not a download: it shows as Edit, and the zip of the unit leaves it out.
  await expect(row.getByRole("link", { name: /Lesson source/ })).toHaveCount(0);
  // Edit sits in the row's details strip (Tim, 14 Dec 2026).
  await row.getByRole("button", { name: "A7.03: details" }).click();
  await row.getByRole("link", { name: /^Edit / }).click();
  await expect(page).toHaveURL(/\/booklets$/);
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText('from the Resource library');
  await confirm.getByRole("button", { name: "Open" }).click();
  await expect(page.getByTestId("build-checks")).toContainText("Build checks, lesson 3");
  // The edit view (Tim 29 Nov 2026): the lesson alone, one page at a time, without the AI panel or the outline.
  const pages = page.getByTestId("booklet-pages");
  await expect(page.getByRole("group", { name: "Pages to show" }).getByRole("button", { name: "1 page" })).toHaveAttribute("aria-pressed", "true");
  await expect(pages.locator(".bk-page")).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Booklet content" })).toHaveCount(0);
  const first = await pages.locator("figcaption").textContent();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(pages.locator("figcaption")).not.toHaveText(first ?? "");
  await page.getByRole("button", { name: "2 pages" }).click();
  await expect(pages.locator(".bk-page")).toHaveCount(2);
  await page.getByRole("group", { name: "Pages to show" }).getByRole("button", { name: "All" }).click();
  const all = await pages.locator(".bk-page").count();
  expect(all).toBeGreaterThan(2);
  await pages.getByRole("button", { name: first ?? "" }).click();
  await expect(pages.locator(".bk-page")).toHaveCount(1);
  await expect(pages.locator("figcaption")).toHaveText(first ?? "");
  await page.getByTestId("booklet-pages").locator(".bk-spot").first().click();
  // Typing on the page: click the question's title where it is printed, type, and Enter keeps it.
  await pages.locator(".bk-page.editing g[data-item='title']").first().click();
  const onPage = page.getByRole("textbox", { name: "Question title" });
  await expect(onPage).toBeFocused();
  await onPage.press("Escape");
  await expect(onPage).toHaveCount(0);
  await pages.locator(".bk-page.editing g[data-item='title']").first().click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Gradients from coordinates");
  await page.keyboard.press("Enter");
  await expect(onPage).toHaveCount(0);
  // The column is quiet: the full card settings wait under More.
  const editor = page.getByRole("region", { name: /^Edit / });
  await expect(editor.getByRole("textbox", { name: "Card title" })).toHaveCount(0);
  await editor.getByText("More", { exact: true }).click();
  const title = editor.getByRole("textbox", { name: "Card title" });
  await expect(title).toHaveValue("Gradients from coordinates");
  // The chosen question's toolbar on the page: a new question after it opens ready for words, and Undo takes it back.
  const tools = page.getByRole("toolbar", { name: /tools$/ });
  await expect(tools.getByRole("button", { name: "Move up" })).toBeVisible();
  const before = await pages.locator(".bk-spot").count();
  await tools.getByRole("button", { name: "Question after" }).click();
  await expect(page.getByRole("region", { name: /^Edit / }).getByRole("textbox", { name: "Card title", includeHidden: true })).toHaveValue("New question");
  await expect(page.locator(".bk-fold").first().locator(".bk-chip")).toHaveText(/to fix|All good/);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(pages.locator(".bk-spot")).toHaveCount(before);
  await page.getByRole("button", { name: "Save to library" }).click();
  const box = page.getByRole("form", { name: "Save to library" });
  await box.getByRole("button", { name: "Save to library" }).click();
  await expect(page.locator(".ws-message")).toHaveText("Say in a few words what you changed.");
  expect(saved).toHaveLength(0);
  await box.getByRole("textbox", { name: "What did you change?" }).fill("Clearer first card title");
  await box.getByRole("button", { name: "Save to library" }).click();
  await expect(page.locator(".ws-message")).toContainText("Saved to the library. Tim has been told");
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ resource: "y9-a7-03-lesson-booklet", version: "Main", note: "Clearer first card title" });
  const sent = JSON.parse(saved[0].source as string);
  expect(sent.sides).toBe(6);
  expect(sent.library).toBeUndefined();
  expect(sent.lessons).toBeUndefined();
  expect(JSON.stringify(sent.booklet)).toContain("Gradients from coordinates");
});

test("a teacher asks for an easier or harder series, for a class or everyone, or adds a whole unit to a series it already has", async ({ page }) => {
  const sent: Sent[] = [];
  await page.route("**/api/library/adapt*", async (route) => {
    if (route.request().method() === "POST") { sent.push(route.request().postDataJSON()); return route.fulfill({ status: 201, contentType: "application/json", body: '{"number":52}' }); }
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ requests: [{ number: 50, when: "2026-11-27T09:00:00Z", lesson: "A7.05", kind: "easier", name: "Easier (9X)", who: "Sam Jones", mine: false }] }) });
  });
  const { main } = await open(page, "/library?year=9&unit=A7");
  const detail = main.getByRole("complementary", { name: "Unit resources" });
  await expect(detail.locator(".library-asked")).toContainText("Easier (9X) · A7.05 · Sam Jones");
  const a703 = detail.locator(".library-rows > li").filter({ hasText: "A7.03" });
  await a703.getByRole("button", { name: "A7.03: details" }).click();
  await a703.getByRole("button", { name: "Adapt", exact: true }).click();
  const form = a703.getByRole("group", { name: "Adapt A7.03" });
  await form.getByRole("radio", { name: "A new series" }).check();
  await form.getByRole("radio", { name: "Harder" }).check();
  await expect(form).toContainText("It will sit beside Main as “Harder”.");
  // Formats (Tim, 1 Dec): only the 8-side booklet can be chosen; the others show, greyed.
  await expect(form.getByRole("radio", { name: /Lesson booklet · 8 sides/ })).toBeChecked();
  for (const f of [/Long lesson · 12 sides/, /Long lesson · 10 sides/, /Short lesson · 6 sides/]) await expect(form.getByRole("radio", { name: f })).toBeDisabled();
  await expect(form).toContainText("Full unit booklets only");
  await form.getByRole("radio", { name: "One class" }).check();
  await form.getByLabel("What should change?").fill("Fewer scaffolds and a proof question.");
  await expect(form.getByRole("button", { name: "Send request" })).toBeDisabled();
  await form.getByLabel("Which class?").fill("9A");
  await expect(form).toContainText("It will sit beside Main as “Harder (9A)”.");
  await page.screenshot({ path: test.info().outputPath("library-adapt.png") });
  await form.getByRole("button", { name: "Send request" }).click();
  await expect(detail).toContainText("In tonight's queue. A7.03 arrives under “Harder (9A)” as waiting.");
  await expect(detail.locator(".library-asked")).toContainText("Harder (9A) · A7.03 · you");
  expect(sent).toEqual([{ year: 9, unit: "A7", lesson: "A7.03", kind: "harder", name: "Harder (9A)", text: "Fewer scaffolds and a proof question.", format: "lesson-8", audience: "class" }]);

  // On a series' tab, the whole-unit form adds to that series by default.
  await detail.getByRole("group", { name: "Series" }).getByRole("button", { name: "Foundation" }).click();
  await detail.getByRole("button", { name: "Adapt whole unit" }).click();
  const unitForm = detail.getByRole("group", { name: "Adapt the whole of A7" });
  await expect(unitForm.getByRole("radio", { name: "Foundation" })).toBeChecked();
  await expect(unitForm.getByRole("radio", { name: "Harder" })).toHaveCount(0);
  await unitForm.getByLabel("What should change?").fill("Every lesson, like A7.01.");
  await unitForm.getByRole("button", { name: "Send request" }).click();
  expect(sent[1]).toEqual({ year: 9, unit: "A7", lesson: null, kind: "different", name: "Foundation", text: "Every lesson, like A7.01.", format: "lesson-8" });
  await expect(detail).not.toContainText("Requests are logged");
});

test("a class a colleague shares shows as a chip on its unit and once in the Inbox, place only", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.route("**/api/settings/classes", (route) => route.fulfill({ json: { year: "2026-27", classes: [
    { class: "9T", teacher: "TB", sharedAt: "2026-12-05T07:00:00.000Z", mine: false, build: "y9-a7-02-lesson-booklet@2026-11-17", side: 4, at: "2026-12-04T10:00:00.000Z" },
    { class: "9E", teacher: "SJ", sharedAt: "2026-12-05T07:00:00.000Z", mine: true, build: "y9-a7-01-lesson-booklet@2026-11-17", side: 2, at: "2026-12-04T10:00:00.000Z" },
  ] } }));
  const { main } = await open(page, "/library?year=9");
  const a7 = main.getByRole("region", { name: "Year 9 units" }).locator(".library-unit").filter({ has: page.locator(".library-unit-code", { hasText: /^A7$/ }) });
  await expect(a7.locator(".library-class-chip")).toHaveText(["9T · lesson 2 (TB)"]);
  await main.getByRole("button", { name: /^Noticeboard/ }).click();
  const inbox = page.getByRole("dialog", { name: "Noticeboard" }).getByRole("region", { name: "Inbox" });
  await expect(inbox).toContainText("TB now shares where 9T is up to: A7 lesson 2, side 4");
  await expect(inbox).not.toContainText("9E");
});

test("a lesson's details: a Model pill, a card on hover or tap, and the editors' Details grid (Tim, 9 Dec 2026)", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const list = JSON.parse(fixture);
  list.detailFields = [
    { key: "made", label: "Made", audience: "everyone", kind: "date" }, { key: "stages", label: "Stages", audience: "everyone", kind: "count" },
    { key: "model", label: "Model board", short: "Model", audience: "everyone", kind: "ready", flag: true }, { key: "newStep", label: "New step", audience: "everyone", kind: "yesno" },
    { key: "standard", label: "Booklet standard", short: "Standard", audience: "editors", kind: "text" }, { key: "misconceptions", label: "Misconception notes", short: "Misconceptions", audience: "editors", kind: "count", flag: true },
  ];
  for (const r of list.resources) if (r.unit === "A7" && r.type === "lesson-booklet" && r.version === "Main")
    r.details = r.lesson === "A7.03" ? { made: "2026-11-22", stages: 2, model: 3, newStep: true, standard: "0.4.11", misconceptions: 2 } : { made: "2026-11-22", stages: 3, model: 0, newStep: false, misconceptions: 0 };
  const body = JSON.stringify(list);

  // A colleague: the pill and the card, never the Build part or the grid.
  const { main } = await open(page, "/library?year=9&unit=A7", { canAct: false, list: body });
  const detail = main.getByRole("complementary", { name: "Unit resources" });
  const a703 = detail.locator(".library-rows > li").filter({ hasText: "A7.03" });
  await expect(a703.locator(".library-model-pill")).toHaveText("Model");
  await expect(detail.locator(".library-rows > li").filter({ hasText: "A7.05" }).locator(".library-model-pill")).toHaveCount(0);
  await expect(detail.getByRole("group", { name: "Show lessons as" })).toHaveCount(0);
  // The details live in the strip under the row, opened from its code and title (Tim, 14 Dec 2026).
  await a703.scrollIntoViewIfNeeded();
  await a703.getByRole("button", { name: "A7.03: details" }).click();
  const card = a703.getByRole("group", { name: "A7.03 details" });
  await expect(card).toBeVisible();
  await expect(card.locator("dl").first().locator("dt")).toHaveText(["First version", /^This version/, "Stages", "Model board", "New step"]);
  await expect(card.locator("dl").first().locator("dd")).toContainText(["22 Nov", "", "2", "Ready (3 skills)", "Yes"]);
  await expect(card).not.toContainText("Build");
  await page.screenshot({ path: test.info().outputPath("library-details-card.png") });
  await a703.getByRole("button", { name: "A7.03: details" }).click();
  await expect(card).toBeHidden();

  // An editor: a tap keeps the card open with its Build part; Escape closes it; Details shows the grid.
  await page.unroute("**/api/library/feedback");
  await page.unroute("**/library-data/**");
  const editor = await open(page, "/library?year=9&unit=A7", { canAct: true, list: body });
  const d = editor.main.getByRole("complementary", { name: "Unit resources" });
  const row = d.locator(".library-rows > li").filter({ hasText: "A7.03" });
  await row.getByRole("button", { name: "A7.03: details" }).focus();
  await page.keyboard.press("Enter");
  const pinned = row.getByRole("group", { name: "A7.03 details" });
  await expect(pinned).toContainText("Build (editors only)");
  await expect(pinned).toContainText("0.4.11");
  // On a laptop the unit panel is narrow: the strip and the version box stay inside it, never scrolling sideways.
  await page.setViewportSize({ width: 1280, height: 800 });
  await row.scrollIntoViewIfNeeded();
  await row.locator(".library-ver-chip").click();
  const box = await row.getByRole("group", { name: "Versions of A7.03" }).boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(1280);
  expect(await d.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await page.mouse.click(5, 300);
  await expect(row.getByRole("group", { name: "Versions of A7.03" })).toBeHidden();
  await page.setViewportSize({ width: 1920, height: 1080 });
  await d.getByRole("group", { name: "Show lessons as" }).getByRole("button", { name: "Details" }).click();
  const grid = d.locator(".library-details-grid table");
  await expect(grid.locator("thead th")).toHaveText(["Lesson", "Copy", "This version", "First version", "Stages", "Model", "New step", "Standard", "Misconceptions"]);
  const a704 = grid.locator("tbody tr").filter({ hasText: "A7.04" });
  await expect(a704.locator("td.is-missing")).toHaveCount(2);
  await expect(a704.locator("td.is-unknown")).toHaveText("–");
  await expect(grid.locator("tbody tr").filter({ hasText: "A7.03" }).locator("td.is-missing")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1920);
  await page.screenshot({ path: test.info().outputPath("library-details-grid.png") });
});

test("your version: a teacher keeps using the copy they printed until they choose another (Tim, 14 Dec 2026)", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { main } = await open(page, "/library?year=9&unit=A7", { threads: [] });
  const detail = main.getByRole("complementary", { name: "Unit resources" });
  const a704 = detail.locator(".library-rows > li").filter({ hasText: "A7.04" });
  const pupil = a704.locator(".library-urow").getByRole("link", { name: "Pupil PDF" });
  const newest = await pupil.getAttribute("href");
  await a704.locator(".library-ver-chip").click();
  const copies = a704.getByRole("group", { name: "Versions of A7.04" });
  await expect(copies).toContainText("You see the newest copy.");
  await expect(copies.locator(".library-ver-row").first().getByRole("button", { name: "Use this one" })).toBeVisible();
  const v1 = copies.locator(".library-ver-row").filter({ hasText: "v1" });
  const old = await v1.getByRole("link", { name: "Pupil PDF" }).getAttribute("href");
  expect(old).not.toBe(newest);
  await v1.getByRole("button", { name: "Use this one" }).click();
  await expect(copies).toBeHidden();
  // The row, its PDFs and Present now open v1, and say so; the choice is a setting that follows the teacher.
  await expect(a704.locator(".library-ver-chip")).toHaveText("Your v1 ▾");
  await expect(pupil).toHaveAttribute("href", old!);
  await expect(a704.locator(".library-urow").getByRole("link", { name: "Present" })).toHaveAttribute("href", /present=y9-a7-04-lesson-booklet&at=/);
  await expect(a704.locator(".library-urow")).toBeVisible();
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem("mathsdock.libraryPins") ?? "{}"))).toHaveProperty(["y9-a7-04-lesson-booklet"]);
  await page.screenshot({ path: test.info().outputPath("library-your-version.png") });
  await page.reload();
  await expect(a704.locator(".library-ver-chip")).toHaveText("Your v1 ▾");
  await a704.locator(".library-ver-chip").click();
  await expect(copies.locator(".library-ver-row").filter({ hasText: "v1" })).toContainText("You use this one");
  await copies.getByRole("button", { name: "Always use the newest" }).click();
  await expect(a704.locator(".library-ver-chip")).toHaveText("v2 ▾");
  await expect(pupil).toHaveAttribute("href", newest!);
  expect(await page.evaluate(() => localStorage.getItem("mathsdock.libraryPins"))).toBeNull();
});
