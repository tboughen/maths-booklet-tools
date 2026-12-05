import { test, expect, type Page } from "./release-fixtures";
import { pane, paneSwitch } from "./question-bank-panes";

// June 2018 2H Q5: (c) is mapped to U601 and needs the answer to (b); (a) is mapped elsewhere.
const address = "/question-bank?code=U601&question=1MA1_JUN_2018_2H_Q5";
const drawn = (page: Page, count: number) => expect.poll(() => page.locator(".qb-stage canvas").evaluateAll(nodes => nodes.length && nodes.every(n => (n as HTMLCanvasElement).width > 0) ? nodes.length : 0)).toBe(count);

test("a matching part shows on its own with the earlier part it needs, and the whole question is one click away", async ({ page }) => {
  await page.goto(address);
  const info = page.locator(".qb-view-info");
  await expect(info).toContainText("Parts (b) and (c)");
  await expect(info).toContainText("Comes with (b). 4 marks.");
  // (b) and (c) are stacked in one view, (b) above (c), left edges aligned as on the paper.
  await drawn(page, 2);
  const [b, c] = await page.locator(".qb-stage .qb-pdf").evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect()).map(r => ({left: r.left, top: r.top, bottom: r.bottom})));
  expect(c.top).toBeGreaterThan(b.bottom);
  expect(Math.abs(c.left - b.left)).toBeLessThan(1);
  await expect(page.locator(".qb-navigation")).toContainText("View 1 of 1");
  await page.getByRole("button", { name: "Show whole question" }).click();
  await expect(info).toContainText("Question 5, page 1 of 2");
  await expect(page.getByRole("button", { name: "Show only parts (b) and (c)" })).toBeVisible();
  await expect(page.locator(".qb-navigation")).toContainText("of 2");
  // The mark scheme is the whole question's: beside the parts it is one whole view, and by itself it has no parts choice.
  await page.getByRole("button", { name: "Show only parts (b) and (c)" }).click();
  await paneSwitch(page, "Mark scheme").click();
  await expect(pane(page, "Question").locator(".qb-pdf")).toHaveCount(2);
  await expect(pane(page, "Mark scheme").locator(".qb-pdf")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Show whole question" })).toBeVisible();
  await paneSwitch(page, "Question").click();
  await expect(page.getByRole("button", { name: "Show whole question" })).toHaveCount(0);
});

test("the parts keep their zoom and place beside the mark scheme, and stepping back through the question keeps the panes", async ({ page }) => {
  await page.goto(address);
  await drawn(page, 2);
  const level = page.locator(".qb-footer .qb-zoom output");
  const top = () => pane(page, "Question").locator(".qb-stage").evaluate(el => el.scrollTop);
  for (let i = 0; i < 3; i++) await page.keyboard.press("=");
  await expect(level).toHaveText("200%");
  await page.locator(".qb-stage").evaluate(el => { el.scrollTop = 200; });
  await expect.poll(top).toBe(200);
  await paneSwitch(page, "Mark scheme").click();
  await paneSwitch(page, "Question").click();
  await expect(pane(page, "Question")).toHaveCount(0);
  await paneSwitch(page, "Question").click();
  await paneSwitch(page, "Mark scheme").click();
  await expect(level).toHaveText("200%");
  await expect.poll(top).toBe(200);

  // The whole question has two pages: Next and the browser's Back move through them with the mark scheme still on.
  await page.getByRole("button", { name: "Show whole question" }).click();
  await paneSwitch(page, "Mark scheme").click();
  await pane(page, "Question").locator(".qb-pane-header").click();
  await expect(page.locator(".qb-navigation")).toContainText("Question · View 1 of 2");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator(".qb-navigation")).toContainText("Question · View 2 of 2");
  await page.goBack();
  await expect(page.locator(".qb-navigation")).toContainText("Question · View 1 of 2");
  await expect(paneSwitch(page, "Mark scheme")).toHaveAttribute("aria-pressed", "true");
  await expect(pane(page, "Mark scheme")).toBeVisible();
});

test("typical grade shows on each question and filters the list", async ({ page }) => {
  // November 2018 2F Q4 (cube root of 64): grade 4 students 51% before November's 4 points are added back.
  await page.goto("/question-bank?code=U851&grade=4-7&question=1MA1_NOV_2018_2F_Q4");
  const box = page.locator(".qb-grade-box");
  await expect(box).toContainText("Typical grade 4");
  await expect(box).toContainText("November, adjusted for the resit cohort");
  await page.locator("details.qb-filters summary").click();
  await expect(page.getByRole("group", { name: "Typical grade" }).getByLabel("From")).toHaveValue("4");
  await expect(page.getByRole("group", { name: "Typical grade" }).getByLabel("to")).toHaveValue("7");
  await page.locator("details.qb-filters summary").click();
  await page.getByRole("button", { name: /\d+ questions?$/ }).first().click();
  const results = page.locator(".qb-results .qb-result");
  const filtered = await results.count();
  expect(filtered).toBeGreaterThan(0);
  await expect(page.locator(".qb-results .qb-grade:not(.qb-ao)")).toHaveCount(filtered);
  // Clearing the grade range brings back the unmeasured and out-of-range questions.
  await page.locator("details.qb-filters summary").click();
  await page.getByRole("group", { name: "Typical grade" }).getByLabel("From").selectOption("0");
  await page.getByRole("group", { name: "Typical grade" }).getByLabel("to").selectOption("0");
  await expect(page).not.toHaveURL(/grade=/);
  await expect.poll(() => results.count()).toBeGreaterThan(filtered);
  // The paper review shows how its marks spread over typical grades.
  await page.getByRole("button", { name: "Add all matching questions" }).click();
  await page.getByRole("button", { name: /^Review paper/ }).first().click();
  const mix = page.getByRole("img", { name: /^Marks by typical grade: grade 1: \d+/ });
  await expect(mix).toBeVisible();
  await expect(mix).toHaveAccessibleName(/not measured: \d+\.$/);
});

test("assessment objectives show on each exam question and filter the list", async ({ page }) => {
  await page.goto("/question-bank?code=U851&ao=1&question=1MA1_NOV_2018_2F_Q4");
  await page.locator("details.qb-filters summary").click();
  await expect(page.getByLabel("Assessment objective")).toHaveValue("1");
  await page.locator("details.qb-filters summary").click();
  await page.getByRole("button", { name: /\d+ questions?$/ }).first().click();
  const results = page.locator(".qb-results .qb-result");
  const filtered = await results.count();
  expect(filtered).toBeGreaterThan(0);
  await expect(page.locator(".qb-results .qb-ao")).toHaveCount(filtered);
  await expect(page.locator(".qb-results .qb-ao").first()).toContainText("AO1");
  await page.locator("details.qb-filters summary").click();
  await page.getByLabel("Assessment objective").selectOption("0");
  await expect(page).not.toHaveURL(/ao=/);
  await expect.poll(() => results.count()).toBeGreaterThan(filtered);
  // The paper review totals the marks on each AO against Edexcel's target.
  await page.getByRole("button", { name: "Add all matching questions" }).click();
  await page.getByRole("button", { name: /^Review paper/ }).first().click();
  await expect(page.locator(".qb-ao-mix")).toContainText(/AO1 \d+ marks? \(\d+%\), AO2 \d+ marks? \(\d+%\), AO3 \d+ marks? \(\d+%\)/);
  await expect(page.locator(".qb-ao-mix")).toContainText("Edexcel's target:");
});
