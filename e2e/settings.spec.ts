import { test, expect } from "./release-fixtures";

const current = (page: import("@playwright/test").Page) => page.locator(".site-page:not([hidden])");

test("Settings opens from the right of the app bar and shows How MathsDock works", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/tools");
  const link = page.locator(".site-navigation-row").getByRole("link", { name: "Settings" });
  const bar = await page.locator(".site-navigation-row").boundingBox();
  const box = await link.boundingBox();
  expect(box!.x + box!.width).toBeGreaterThan(bar!.x + bar!.width - 40);
  await link.click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(link).toHaveAttribute("aria-current", "page");
  await expect(current(page).getByRole("heading", { name: "Me", exact: true })).toBeVisible();
  await current(page).getByRole("button", { name: "How it works" }).click();
  await expect(page).toHaveURL(/section=how-it-works/);
  await expect(current(page).getByRole("heading", { name: "How MathsDock works" })).toBeVisible();
  for (const lane of ["A new lesson", "A change to a lesson", "Cover", "An idea"])
    await expect(current(page).getByRole("heading", { name: new RegExp(`^${lane}`) })).toBeVisible();
  await expect(current(page).getByRole("table")).toContainText("About 15 minutes");
});

test("Suggest an improvement shares an idea naming its step", async ({ page }) => {
  let sent: unknown = null;
  await page.route("**/api/library/ideas", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { number: 9 } });
  });
  await page.goto("/settings?section=how-it-works");
  await current(page).getByRole("button", { name: "Suggest an improvement to Two reviewers" }).click();
  await current(page).getByLabel(/Your idea about/).fill("Show me what the reviewers found");
  await current(page).getByRole("button", { name: "Share idea" }).click();
  await expect(current(page).getByRole("status")).toContainText("Ideas column");
  expect(sent).toEqual({ action: "suggest", tag: "process", step: "A new lesson › Two reviewers", text: "Show me what the reviewers found" });
});

test("the app bar never scrolls sideways or grows a row for Settings, and Settings comes after the pages for the keyboard", async ({ page }) => {
  test.setTimeout(90000);
  const bar = page.locator(".site-navigation-row");
  for (const width of [1920, 1600, 1599, 1481, 1480, 1440, 1400, 1280, 1261, 1260, 1150, 1080, 768, 700]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/tools");
    await expect(bar.getByRole("link", { name: "Settings" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0);
    // With Settings hidden, the bar must be just as tall: Settings never adds a row.
    const withSettings = (await bar.boundingBox())!.height;
    await page.addStyleTag({ content: ".site-settings { display: none !important; }" });
    expect(withSettings, `${width} px`).toBe((await bar.boundingBox())!.height);
  }
  // (Assessment follow-up's long name already wraps the bar at 360 px, with or without Settings.)
  for (const path of ["/tools", "/library", "/"]) {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(path);
    expect((await bar.boundingBox())!.height, path).toBeLessThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  // On a phone Settings is the menu's last item.
  await page.getByRole("button", { name: /Sections|Diagram builder|Resource library|Assessment/ }).click();
  await page.getByRole("navigation", { name: "Main sections" }).getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/tools");
  await expect(bar.getByRole("link", { name: "Settings" })).toBeVisible();
  // The last link a keyboard reaches in the bar is Settings, after every page.
  const order = await page.locator(".site-navigation-row a:visible").evaluateAll((links) => links.map((a) => a.textContent?.trim()));
  expect(order.at(-1)).toBe("Settings");
  expect(order).toContain("Resource library");
});

for (const width of [1080, 390]) {
  test(`Settings fits a ${width} px window without scrolling sideways`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const section of ["me", "preferences", "classes", "how-it-works"]) {
      await page.goto(`/settings?section=${section}`);
      await expect(current(page).locator("h2").first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  });
}

test("Me and Preferences save on the site, keep a wrong code visible and can be undone", async ({ page }) => {
  const saved: Record<string, unknown>[] = [];
  await page.route("**/api/settings", async (route) => {
    if (route.request().method() === "PUT") {
      saved.push(route.request().postDataJSON().settings);
      await route.fulfill({ json: { saved: true } });
    } else await route.fulfill({ json: { settings: null, me: "Sam Teacher", email: "s.teacher@example.org" } });
  });
  await page.goto("/settings");
  await expect(current(page)).toContainText("Sam Teacher · s.teacher@example.org");
  const code = current(page).getByLabel("Teacher code");
  await code.fill("T1");
  await code.press("Enter");
  await expect(current(page).getByText("A teacher code is two to four letters")).toBeVisible();
  await expect(code).toHaveValue("T1");
  await code.fill("TB");
  await code.press("Enter");
  await expect.poll(() => saved.at(-1)?.teacherCode).toBe("TB");
  expect(saved.at(-1)).toMatchObject({ schema: 1 });
  await expect(current(page).getByText("Saved on the site")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("mathsdock.teacherCode"))).toBe("TB");

  await current(page).getByRole("button", { name: "Preferences" }).click();
  await current(page).getByLabel("Open on").selectOption("9");
  await expect.poll(() => saved.at(-1)?.libraryYear).toBe(9);
  await current(page).getByRole("button", { name: "Undo library year" }).click();
  await expect(current(page).getByLabel("Open on")).toHaveValue("7");
  await current(page).getByRole("group", { name: "Show tools as" }).getByRole("button", { name: "Compact" }).click();
  await expect.poll(() => saved.at(-1)?.toolsView).toBe("compact");
});

test("settings saved on the site follow a teacher to a new computer", async ({ page }) => {
  await page.route("**/api/settings", (route) => route.fulfill({ json: {
    settings: { schema: 1, updated: "2026-12-05T07:00:00.000Z", teacherCode: "IBG", libraryYear: 10, toolsView: "topics" },
    me: "Sam Teacher", email: "s.teacher@example.org",
  } }));
  await page.goto("/settings");
  await expect(current(page).getByLabel("Teacher code")).toHaveValue("IBG");
  await current(page).getByRole("button", { name: "Preferences" }).click();
  await expect(current(page).getByLabel("Open on")).toHaveValue("10");
  await expect(current(page).getByRole("button", { name: "Topics" })).toHaveAttribute("aria-pressed", "true");
});

test("My classes: add a class, turn sharing on, and see where colleagues' classes are up to", async ({ page }) => {
  const saved: Record<string, unknown>[] = [];
  await page.route("**/api/settings", async (route) => {
    if (route.request().method() === "PUT") { saved.push(route.request().postDataJSON().settings); await route.fulfill({ json: { ok: true, updated: new Date().toISOString(), version: "v2" } }); }
    else await route.fulfill({ json: { settings: null, version: null, me: "Sam Teacher", email: "s.teacher@example.org" } });
  });
  await page.route("**/api/settings/classes", (route) => route.fulfill({ json: { year: "2026-27", classes: [
    { class: "10B", teacher: "IBG", sharedAt: "2026-12-05T07:00:00.000Z", mine: false, build: null, side: null, at: null },
  ] } }));
  await page.goto("/settings?section=classes");
  await expect(current(page).getByRole("heading", { name: "Where classes are up to" })).toBeVisible();
  await expect(current(page)).toContainText("IBG · not shown in Present yet");
  const add = current(page).getByLabel("Add a class");
  await add.fill("9-t");
  await add.press("Enter");
  await expect(current(page).locator(".settings-class-code").first()).toHaveText("9T");
  await add.fill("9T");
  await current(page).getByRole("button", { name: "Add", exact: true }).click();
  await expect(current(page).getByText("9T is already in your classes.")).toBeVisible();
  const toggle = current(page).getByRole("checkbox", { name: "Let colleagues see where 9T is up to" });
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await expect.poll(() => (saved.at(-1)?.classes as { share?: boolean }[] | undefined)?.[0]?.share).toBe(true);
  expect((saved.at(-1)!.classes as { code: string; sharedAt?: string }[])[0]).toMatchObject({ code: "9T" });
  await current(page).getByRole("button", { name: "Undo sharing 9T" }).click();
  await expect(toggle).not.toBeChecked();
});

test("Settings > Guests lets the site admin add a guest teacher and undo it", async ({ page }) => {
  const posted: unknown[] = [];
  let list = { guests: [] as { email: string; until: string; addedBy: string; added: string; note?: string }[], ended: [], version: null as string | null, today: "2026-12-09", defaultUntil: "2027-01-08", latestUntil: "2027-12-10", access: "ready" };
  await page.route("**/api/settings", (route) => route.fulfill({ json: { settings: null, version: null, me: "Tim", email: "tim@school.example", access: { role: "staff", admin: true } } }));
  await page.route("**/api/guests", async (route) => {
    const method = route.request().method();
    if (method === "POST") { const b = route.request().postDataJSON(); posted.push(b); list = { ...list, version: "v1", access: "synced", guests: [{ email: b.email, until: b.until, addedBy: "tim@school.example", added: "2026-12-09T10:00:00Z", note: b.note }] }; }
    if (method === "DELETE") { posted.push(route.request().postDataJSON()); list = { ...list, version: "v2", guests: [] }; }
    await route.fulfill({ json: list });
  });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/settings?section=guests");
  await expect(current(page).getByRole("heading", { name: "Guests", exact: true })).toBeVisible();
  await expect(current(page).getByLabel("Last day")).toHaveValue("2027-01-08");
  await current(page).getByLabel("Email").fill("ZJC@other.example");
  await current(page).getByLabel("Note").fill("Balcarras");
  await current(page).getByRole("button", { name: "Add guest" }).click();
  await expect(current(page).getByRole("status")).toContainText("Added zjc@other.example until Fri 8 Jan 2027");
  await expect(current(page).getByText("zjc@other.example", { exact: true })).toBeVisible();
  expect(posted[0]).toEqual({ email: "zjc@other.example", until: "2027-01-08", note: "Balcarras", version: null });
  await current(page).getByRole("button", { name: "Undo adding zjc@other.example" }).click();
  await expect(current(page).getByText("No guests.")).toBeVisible();
  expect(posted[1]).toEqual({ email: "zjc@other.example", version: "v1", undo: true });
});

test("a guest teacher sees no Question bank, a note on its page, and no Guests or My classes in Settings", async ({ page }) => {
  await page.route("**/api/settings", (route) => route.fulfill({ json: { settings: null, version: null, me: "Zoe", email: "zjc@other.example", access: { role: "guest", until: "2027-01-08" } } }));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/settings");
  await expect(current(page).getByText("Until the end of Friday 8 January 2027")).toBeVisible();
  await expect(current(page).getByRole("button", { name: "My classes" })).toHaveCount(0);
  await expect(current(page).getByRole("button", { name: "Guests" })).toHaveCount(0);
  await expect(page.locator(".site-navigation-row").getByRole("link", { name: "Question bank", exact: true })).toHaveCount(0);
  await expect(page.locator(".site-navigation-row").getByRole("link", { name: "Resource library", exact: true })).toBeVisible();
  await page.goto("/question-bank");
  await expect(current(page).getByRole("heading", { name: "For school staff only" })).toBeVisible();
});

test("a guest teacher allowed exam papers sees the Question bank", async ({ page }) => {
  await page.route("**/api/settings", (route) => route.fulfill({ json: { settings: null, version: null, me: "Zoe", email: "zjc@other.example", access: { role: "guest", until: "2027-01-08", papers: true } } }));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/settings");
  await expect(current(page).getByText("Until the end of Friday 8 January 2027")).toBeVisible();
  await expect(page.locator(".site-navigation-row").getByRole("link", { name: "Question bank", exact: true })).toBeVisible();
  await expect(current(page).getByRole("button", { name: "My classes" })).toHaveCount(0);
});
