import { test, expect, type Page } from "./release-fixtures";

// Shadow questions and Random in the Question Bank (docs/content/QUESTION-ENGINE.md "Shadow questions"). The bank's
// shadow file is replaced here, so the test links a question the lite bank holds to an engine family.
const question = "1MA1_JUN_2018_1H_Q4";
const address = `/question-bank?code=U151&question=${question}`;

async function linkShadow(page: Page) {
  await page.route("**/bank/schemes.json", async (route) => {
    const response = await route.fetch();
    const index = await response.json() as Record<string, unknown>;
    await route.fulfill({ response, json: { ...index, shadows: "bank/assets/schemes/shadow-test.json" } });
  });
  await page.route("**/bank/assets/schemes/shadow-test.json", (route) => route.fulfill({
    json: { kind: "question-shadows", schemaVersion: 1, parts: { [`${question}#a`]: { family: "sp3.06-not-event", level: 2 } } },
  }));
}
const cardInk = (page: Page) => page.locator(".qb-shadow .qb-annotations");

test.describe("shadow questions", () => {
  test("switch on, change level, new numbers, answers follow, nothing moves", async ({ page }) => {
    await linkShadow(page);
    await page.goto(address);
    const shadow = page.getByRole("button", { name: "Shadow question" });
    await expect(shadow).toBeVisible();
    const scheme = page.getByRole("button", { name: /^Mark scheme/ });
    const before = await scheme.boundingBox();
    const easier = page.getByRole("button", { name: "Easier", includeHidden: true });
    await expect(easier).toBeHidden();

    await shadow.click();
    await expect(shadow).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("img", { name: "Shadow question card" })).toBeVisible();
    await expect(page.getByText("Level 2", { exact: true })).toBeVisible();
    // The level and new-numbers controls were kept in place, so the mark scheme switch has not moved.
    expect(await scheme.boundingBox()).toEqual(before);

    const card = page.getByRole("img", { name: "Shadow question card" });
    const first = await card.innerHTML();
    await page.getByRole("button", { name: "New numbers" }).click();
    await expect.poll(() => card.innerHTML()).not.toBe(first);
    await page.getByRole("button", { name: "Easier" }).click();
    await expect(page.getByText("Level 1", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Easier" })).toBeDisabled();

    // The worked solution shows the card with its answers; the mark scheme shows the answer.
    await page.getByRole("button", { name: "Worked solution" }).click();
    await expect(page.getByRole("img", { name: "Shadow question card" })).toBeVisible();
    await scheme.click();
    await expect(page.locator(".qb-shadow").getByText("Answer", { exact: true })).toBeVisible();

    // Pen ink on the shadow is its own layer.
    await page.getByRole("button", { name: "Annotate" }).click();
    const box = (await page.getByRole("img", { name: "Shadow question card" }).boundingBox())!;
    await page.mouse.move(box.x + 40, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 160, box.y + 80, { steps: 8 });
    await page.mouse.up();
    await expect(cardInk(page).first()).toHaveAttribute("data-strokes", "1");

    // Off again: the exam question is back, with no shadow ink.
    await shadow.click();
    await expect(page.locator(".qb-shadow")).toHaveCount(0);
    expect(await scheme.boundingBox()).toEqual(before);
  });

  test("no switch where the bank has no family", async ({ page }) => {
    await page.route("**/bank/assets/schemes/shadow-families.json", (route) => route.fulfill({ json: { kind: "question-shadows", schemaVersion: 1, parts: {} } }));
    await page.goto(address);
    await expect(page.getByRole("button", { name: "Question", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Shadow question" })).toHaveCount(0);
  });

  test("Random opens another question from the results", async ({ page }) => {
    await page.goto(address);
    const random = page.getByRole("button", { name: "Random" });
    await expect(random).toBeEnabled();
    await random.click();
    await expect.poll(() => new URL(page.url()).searchParams.get("question")).not.toBe(question);
  });
});
