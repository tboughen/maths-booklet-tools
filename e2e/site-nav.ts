// The top bar's four hubs (docs/tools/APP-HOUSE-STYLE.md): a hub's name is a link, and the quieter pages
// sit in the menu under the arrow beside it. On a phone every page is listed once Sections is open.
import type { Page } from "@playwright/test";

export const hubNames = ["Question bank", "Resource library", "Diagram builder", "Live tools"];
const hubOfPage: Record<string, string> = {
  "Paper builder": "Question bank",
  "Assessment follow-up": "Question bank",
  "Booklet builder": "Resource library",
  "Worksheet builder": "Resource library",
  "Starter builder": "Resource library",
};
export const mainSections = (page: Page) => page.getByRole("navigation", { name: "Main sections" });

/** The top-bar link to a page, opening its hub's menu first when the page lives in one. */
export async function navLink(page: Page, name: string) {
  const nav = mainSections(page);
  const hub = hubOfPage[name];
  if (!hub) return nav.locator(".site-hub-link").filter({ hasText: new RegExp(`^${name}`) });
  const link = nav.getByRole("link", { name, exact: true });
  if (!(await link.isVisible())) await nav.getByRole("button", { name: `More in ${hub}`, exact: true }).click();
  return link;
}
