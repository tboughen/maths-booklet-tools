import { test, expect } from "./release-fixtures";
import { hubNames, mainSections as nav, navLink } from "./site-nav";

// On a phone every page is listed under its hub once Sections is open.
const phoneNames = ["Question bank", "Paper builder", "Assessment follow-up", "Resource library", "Booklet builder", "Worksheet builder", "Starter builder", "Diagram builder", "Live tools", "Folding nets", "Straight-line graphs", "Quadratic graphs", "Relative frequency", "Christmas escape room", "Christmas puzzle quiz"];
const tagline = "Turn question-level assessment results into personalised practice for each pupil.";

test("home and the top bar share the same four hubs, and each hub holds its quieter pages", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await page.goto("/");
  await expect(nav(page).locator(".site-hub-link")).toHaveText(hubNames);
  await expect(nav(page).getByRole("link")).toHaveText(hubNames);
  await expect(page.locator(".home-hub h2")).toHaveText(hubNames);
  const heights = await page.locator(".home-hub").evaluateAll(cards => cards.map(card => card.getBoundingClientRect().height));
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1);
  const bank = page.getByRole("region", { name: "Question bank", exact: true });
  await expect(bank.getByRole("link")).toHaveText(["Open question bank", /^Paper builder/, /^Assessment follow-up/]);
  const library = page.getByRole("region", { name: "Resource library", exact: true });
  await expect(library.getByRole("link")).toHaveText(["Open resource library", /^Booklet builder/, /^Worksheet builder/, /^Starter builder/]);
  await expect(page.getByRole("region", { name: "Live tools", exact: true }).getByRole("link")).toHaveText(["Open live tools", /^Folding nets/, /^Straight-line graphs/, /^Quadratic graphs/, /^Relative frequency/, /^Christmas escape room/, /^Christmas puzzle quiz/]);
  // The search and the four hubs fit a 1366 x 768 laptop without scrolling.
  expect(await page.locator(".home-hubs").evaluate((hubs) => hubs.getBoundingClientRect().bottom)).toBeLessThanOrEqual(657);
  await bank.getByRole("link", { name: /^Paper builder/ }).click();
  await expect(page.getByRole("heading", { name: "Paper builder", exact: true })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Question bank", exact: true })).toHaveAttribute("aria-current", "true");
  await expect(await navLink(page, "Paper builder")).toHaveAttribute("aria-current", "page");
});

test("a hub's menu opens from its arrow, closes with Escape and lists favourites and live tools", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("mathsdock.favouriteTools", JSON.stringify(["venn", "ratio-table"])));
  await page.reload();
  const more = nav(page).getByRole("button", { name: "More in Diagram builder", exact: true });
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  const menu = page.locator("#site-menu-booklet-tools");
  await expect(menu.getByRole("link")).toHaveText([/^Diagram builder/, "Venn diagrams", "Ratio tables"]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(more).toBeFocused();
  await expect(page.getByRole("region", { name: "Diagram builder", exact: true }).locator(".home-favourite")).toHaveText(["Venn diagrams", "Ratio tables"]);
  // Escape closed only the menu: the search kept what was typed.
  await page.getByRole("searchbox", { name: "Search MathsDock", exact: true }).fill("venn");
  await more.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("searchbox", { name: "Search MathsDock", exact: true })).toHaveValue("venn");
  // Leaving a menu with the keyboard closes it.
  await more.click();
  await page.locator("#site-menu-booklet-tools").getByRole("link").last().focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator("#site-menu-booklet-tools")).toBeHidden();
  // Only one menu is open at a time; clicking elsewhere closes it.
  await nav(page).getByRole("button", { name: "More in Live tools", exact: true }).click();
  await nav(page).getByRole("button", { name: "More in Question bank", exact: true }).click();
  await expect(page.locator(".site-menu.is-open")).toHaveCount(1);
  await page.mouse.click(683, 640);
  await expect(page.locator(".site-menu.is-open")).toHaveCount(0);
  // More favourites than fit are one click away, on Home and in the menu.
  await page.evaluate(() => localStorage.setItem("mathsdock.favouriteTools", JSON.stringify(["venn", "ratio-table", "graph", "bar-model", "triangle", "cuboids", "nets", "angles"])));
  await page.reload();
  await expect(page.getByRole("region", { name: "Diagram builder", exact: true }).locator(".home-favourite:visible")).toHaveCount(4);
  await expect(page.getByRole("link", { name: "All 8 favourites", exact: true })).toHaveAttribute("href", "/tools");
  await more.click();
  await expect(page.locator("#site-menu-booklet-tools").getByRole("link", { name: "All 8 favourites", exact: true })).toBeVisible();
  await more.click();
  await nav(page).getByRole("button", { name: "More in Live tools", exact: true }).click();
  await page.locator("#site-menu-live-tools").getByRole("link", { name: /^Straight-line graphs/ }).click();
  await expect(page).toHaveURL(/\/live-tools\?live=graph/);
  await expect(nav(page).getByRole("link", { name: "Live tools", exact: true })).toHaveAttribute("aria-current", "page");
});

test("bank and paper builder retain their routes, shared selection, and history independently", async ({ page }) => {
  await page.goto("/question-bank?code=U332&tier=H");
  await expect(page.getByRole("button", { name: "Select question", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Select question", exact: true }).click();
  const bankUrl = page.url();
  await (await navLink(page, "Paper builder")).click();
  await expect(page.getByLabel("Search codes or topics", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Your paper", exact: true }).getByRole("status").first()).toContainText("1 distinct question");
  await page.getByRole("combobox", { name: "Tier", exact: true }).selectOption("F");
  const builderUrl = page.url();
  await expect(page).toHaveTitle("Paper builder · Maths Dock");
  await (await navLink(page, "Question bank")).click();
  await expect(page).toHaveURL(bankUrl);
  await expect(page.getByRole("button", { name: "Review paper (1)", exact: true })).toBeVisible();
  await expect(await navLink(page, "Question bank")).toHaveAttribute("aria-current", "page");
  await (await navLink(page, "Paper builder")).click();
  await expect(page).toHaveURL(builderUrl);
  await expect(page.getByRole("combobox", { name: "Tier", exact: true })).toHaveValue("F");
  await page.goBack();
  await expect(page).toHaveURL(bankUrl);
  await page.goForward();
  await expect(page).toHaveURL(builderUrl);
  await (await navLink(page, "Question bank")).click();
  await expect(await navLink(page, "Question bank")).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveTitle("Question bank · Maths Dock");
  await (await navLink(page, "Paper builder")).click();
  await expect(await navLink(page, "Question bank")).toHaveAttribute("aria-current", "true");
});

test("every destination fits desktop and mobile; menus support keyboard navigation", async ({ page }, info) => {
  test.setTimeout(90000);
  for (const width of [1920, 1440, 1366, 1280, 1024, 768, 621, 620, 375, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    if (width <= 620) await page.getByRole("button", { name: "Sections", exact: true }).click();
    await expect(nav(page)).toBeVisible();
    // A menu link's name is the page's name; the line under it is its description. On a phone the menu ends with
    // Settings, which sits at the right of the bar on wider screens.
    await expect.poll(() => nav(page).getByRole("link").evaluateAll(links => links.map(link => link.getAttribute("aria-label") ?? link.textContent))).toEqual(width <= 620 ? [...phoneNames, "Settings"] : hubNames);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const clipped = await nav(page).locator("a, button").evaluateAll(links => links.filter(link => {
      const rect = link.getBoundingClientRect();
      return rect.width > 0 && (rect.left < 0 || rect.right > innerWidth);
    }).map(link => link.textContent || link.getAttribute("aria-label")));
    expect(clipped).toEqual([]);
    // The top bar stays one row from 760 px up.
    if (width >= 760) expect(await page.locator(".site-navigation-row").evaluate(row => row.getBoundingClientRect().height)).toBeLessThanOrEqual(46);
    await page.screenshot({ path: info.outputPath(`home-${width}.png`), fullPage: true });
  }
  await page.keyboard.press("Escape");
  const menu = page.getByRole("button", { name: "Sections", exact: true });
  await expect(menu).toBeFocused();
  await page.keyboard.press("Enter");
  const assessment = nav(page).getByRole("link", { name: "Assessment follow-up", exact: true });
  await assessment.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Assessment follow-up", exact: true })).toBeVisible();
  await expect(page.getByText(tagline, { exact: true })).toBeVisible();
  await expect(nav(page)).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({ path: info.outputPath("assessment-320.png"), fullPage: true });
  await page.getByRole("button", { name: "Assessment follow-up", exact: true }).click();
  await nav(page).getByRole("link", { name: "Paper builder", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Paper builder", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Paper builder", exact: true }).click();
  await expect(nav(page).getByRole("link", { name: "Paper builder", exact: true })).toHaveAttribute("aria-current", "page");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
