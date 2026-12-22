import { test, expect } from "./release-fixtures";
import { pane, paneSwitch } from "./question-bank-panes";

// A level Maths beside GCSE (docs/content/QUESTION-CUTS.md, Post-16 qualifications): its own catalogue under
// bank/post16/alevel-maths/, chosen with Qualification, with part cuts and mark schemes like GCSE.
// June 2018 AS Paper 1 Q2: (i) is on P2.3 (quadratics) and P1.1a (proof); (ii) on P1.1a only.
const address = "/question-bank?qual=alevel-maths&code=P2.3&question=8MA0_JUN_2018_01_Q2";

test("an A level link opens A level with its matching part, the whole question and the mark scheme", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", request => { const path = new URL(request.url()).pathname; if (/^\/bank\/.*catalogue/.test(path)) asked.push(path); });
  await page.goto(address);
  await expect(page.getByRole("combobox", { name: "Qualification" })).toHaveValue("alevel-maths");
  await expect(page.locator(".qb-source-heading")).toContainText("June 2018 AS P1 Q2");
  await expect(page.locator(".qb-source-heading")).toContainText("AS · Calculator · 5 marks");
  const info = page.locator(".qb-view-info");
  await expect(info).toContainText("Matched parts: 2i · 3 of 5 marks");
  await expect(page.getByRole("button", { name: "Show whole question" })).toBeVisible();
  await expect.poll(() => page.locator(".qb-stage canvas").count()).toBeGreaterThan(0);
  await paneSwitch(page, "Mark scheme").click();
  await expect(pane(page, "Mark scheme").locator(".qb-pdf")).toHaveCount(1);
  // Only the A level files were read: never the GCSE catalogue.
  expect(asked.every(path => path.startsWith("/bank/post16/alevel-maths/"))).toBe(true);
  expect(asked.some(path => path.startsWith("/bank/post16/alevel-maths/catalogue-papers/8MA0_JUN_2018_01."))).toBe(true);
});

test("Qualification switches GCSE to A level and back, and each keeps to its own questions", async ({ page }) => {
  await page.goto("/question-bank");
  const choice = page.getByRole("combobox", { name: "Qualification" });
  await expect(choice).toHaveValue("gcse");
  const count = page.locator(".qb-toolbar-actions > button").first();
  await expect(count).toHaveText(/^[\d,]+ questions$/);
  const gcseCount = await count.textContent();
  expect(gcseCount).not.toBe("509 questions");
  await choice.selectOption("alevel-maths");
  await expect(page).toHaveURL(/\/question-bank\?qual=alevel-maths$/);
  await expect(page.getByRole("heading", { level: 1, name: "A level Maths" })).toBeVisible();
  await expect(count).toHaveText("509 questions");
  await page.locator(".qb-filters summary").click();
  await expect(page.getByRole("combobox", { name: "Tier" })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Level" }).selectOption("AS");
  await expect(page).toHaveURL(/\?qual=alevel-maths&tier=AS$/);
  await page.getByRole("combobox", { name: "Topic code, topic or paper" }).fill("june 2023 a level paper 3");
  await expect(page.getByRole("option", { name: /June 2023 A level Paper 3: Statistics/ })).toBeVisible();
  await page.getByRole("combobox", { name: "Qualification" }).selectOption("gcse");
  await expect(page).toHaveURL(/\/question-bank$/);
  await expect(count).toHaveText(gcseCount!);
});

test("an A level topic with a lower-case code (P1.1a) keeps it through a reload, and an old P1.1A link finds it", async ({ page }) => {
  await page.goto("/question-bank?qual=alevel-maths&code=P1.1A&question=8MA0_JUN_2018_01_Q2");
  await expect(page).toHaveURL(/[?&]code=P1\.1a(&|$)/);
  const info = page.locator(".qb-view-info");
  await expect(info).toContainText("Matched parts: 2i, 2ii");
  await page.reload();
  await expect(page).toHaveURL(/[?&]code=P1\.1a(&|$)/);
  await expect(page.locator(".qb-source-heading")).toContainText("June 2018 AS P1 Q2");
  await expect(info).toContainText("Matched parts: 2i, 2ii");
});
