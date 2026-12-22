import { buildClass } from "../src/live/escape/lightsOut";
import { expect, test } from "@playwright/test";

test("a cube net folds one face at a time and the graph shows nothing until asked", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/live-tools");
  const board = page.getByRole("region", { name: "Live tool: Folding nets" });
  await expect(board.locator(".live-nets-face")).toHaveCount(6);
  await board.locator(".live-nets-face").first().click();
  await expect(board.getByRole("button", { name: "Take the dot off this face" })).toHaveCount(1);
  await expect(board.getByRole("img", { name: "Not started" })).toBeVisible();
  await board.getByRole("button", { name: "Next fold" }).click();
  await expect(board.getByRole("img", { name: "Step 1 of 5" })).toBeVisible();
  await board.getByRole("button", { name: "Step back", exact: true }).click();
  await expect(board.getByRole("img", { name: "Not started" })).toBeVisible();
  await board.getByRole("slider", { name: "Fold" }).fill("100");
  await expect(board.getByRole("button", { name: "Next fold" })).toBeDisabled();

  await page.getByRole("tab", { name: "Straight-line graphs" }).click();
  const graph = page.getByRole("region", { name: "Live tool: Straight-line graphs" });
  await expect(page).toHaveURL(/\/live-tools\?live=graph&m=2&c=1/);
  await expect(graph.locator(".live-graph-svg")).not.toContainText("2x");
  // On the page the board takes keys only while it has focus, so the page still scrolls.
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("ArrowRight");
  await expect(graph.getByRole("img", { name: "Not started" })).toBeVisible();
  await graph.getByRole("button", { name: "Next value" }).click();
  await expect(graph.getByRole("button", { name: "y is −3 when x is −2" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(graph.getByRole("img", { name: "Step 2 of 10" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  for (let i = 0; i < 5; i++) await graph.getByRole("button", { name: "Next value" }).click();
  for (const step of ["Plot", "Draw line", "Gradient", "Equation"]) await graph.getByRole("button", { name: step }).click();
  await expect(graph.locator(".live-graph-svg")).toContainText("2x");
  await expect(graph.getByRole("img", { name: "Step 10 of 10" })).toBeVisible();
  // Set up changes the address's own values, so the address opens what is on the board.
  await graph.getByRole("button", { name: "Set up" }).click();
  await graph.getByRole("slider").first().fill("3");
  await expect(page).toHaveURL(/m=3&c=1/);
  expect(errors).toEqual([]);
});

test("a graph link opens its own line and table", async ({ page }) => {
  await page.goto("/live-tools?live=graph&m=-1&c=4&from=0&to=4");
  await expect(page.getByRole("tab", { name: "Straight-line graphs" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".live-graph-table td")).toHaveCount(10);
});

test("Display puts the board full screen with the pen rail and the clock, named in the ribbon, and Exit comes back", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/live-tools?live=graph&m=2&c=1&from=-2&to=3");
  await page.getByRole("button", { name: "Next value" }).click();
  await page.getByRole("button", { name: "Present" }).click();
  const shown = page.getByRole("region", { name: "Present Straight-line graphs" });
  await expect(shown.locator(".qb-annotate-bar")).toBeVisible();
  await expect(shown.locator(".present-ribbon")).toBeVisible();
  // The board comes as it was left.
  await expect(shown.getByRole("button", { name: "y is −3 when x is −2" })).toBeVisible();
  // One way out: the ribbon names the tool, and Exit is the only way back (no second "Back to Live tools").
  await expect(shown.locator(".present-ribbon-code")).toHaveText("Straight-line graphs");
  await expect(shown.getByRole("button", { name: /^Back to/ })).toHaveCount(0);
  await shown.getByRole("button", { name: "Exit Present" }).click();
  await expect(shown).toHaveCount(0);
  await expect(page.getByRole("button", { name: "y is −3 when x is −2" })).toBeVisible();
});

test("with the pen out, the Move hand handles the net and a pen draws over it", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/live-tools");
  await page.getByRole("button", { name: "Present" }).click();
  const shown = page.getByRole("region", { name: "Present Folding nets" });
  const bar = shown.locator(".qb-annotate-bar");
  await expect(bar).toBeVisible();
  // Display opens with the pen out: a tap on a face is ink, not a dot.
  await expect(bar).toHaveAttribute("data-drawing", "true");
  await shown.locator(".live-nets-face").first().click({ force: true });
  await expect(shown.getByRole("button", { name: "Take the dot off this face" })).toHaveCount(0);
  await bar.getByRole("button", { name: "Move page", exact: true }).click();
  await expect(bar).toHaveAttribute("data-drawing", "false");
  await shown.locator(".live-nets-face").first().click();
  await expect(shown.getByRole("button", { name: "Take the dot off this face" })).toHaveCount(1);
});

test("Choose net shows pictures: a cube net, a net that is not one, and drawing your own", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/live-tools");
  const board = page.getByRole("region", { name: "Live tool: Folding nets" });
  await board.getByRole("button", { name: "Choose net" }).click();
  const picker = board.getByRole("group", { name: "Choose net" });
  await expect(picker.locator(".live-pick")).toHaveCount(15);
  // The picker is on the board, so nothing on it says which pictures are nets (review USE-08).
  await expect(picker).not.toContainText(/net|Cross|Staircase|Cuboid/i);
  await expect(picker.locator(".live-pick small")).toHaveText(Array.from({ length: 15 }, (_, i) => String(i + 1)));
  await picker.getByRole("button", { name: "3-3" }).click();
  await expect(picker).toHaveCount(0);
  await expect(board.locator(".live-nets-face")).toHaveCount(6);
  await expect(page).toHaveURL(/#nets=/);
  await board.getByRole("button", { name: "Choose net" }).click();
  // Every not-net folds until two faces meet, so the class sees it fail.
  for (const n of [1, 2]) {
    await picker.getByRole("button", { name: `Not a net ${n}` }).click();
    await expect(board.getByRole("button", { name: "Next fold" })).toBeEnabled();
    await board.getByRole("button", { name: "Choose net" }).click();
  }
  await picker.getByRole("button", { name: "Not a net 3" }).click();
  await board.getByRole("slider", { name: "Fold" }).fill("100");
  await expect(board.locator(".live-nets-face")).toHaveCount(6);
  await board.getByRole("button", { name: "Choose net" }).click();
  await picker.getByRole("button", { name: "Draw your own" }).click();
  await expect(board.locator(".live-nets-face")).toHaveCount(1);
  await board.getByRole("button", { name: /^Add a square/ }).first().click();
  await expect(board.locator(".live-nets-face")).toHaveCount(2);
});

test("the Christmas escape room lights a team's bulb for its own answer and names Pip's mistake", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/live-tools?live=escape");
  await page.evaluate(() => localStorage.removeItem("mathsdock-lights-out"));
  await page.reload();
  await expect(page.getByRole("tab", { name: "Christmas escape room" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Switch off the lights and start" }).click();
  // The answers the board expects, from the same class code the Case Files print.
  // Worked out here, not in the page: release checks run on the built site, which has no /src.
  const holly = buildClass("LIGHTS-2026", 2)[0].map((q) => ({ value: q.value, pip: q.pips[0].value }));
  const box = page.getByRole("region", { name: "Left fuse box" });
  const type = async (s: string) => {
    for (const ch of s) await box.getByRole("button", { name: ch === "-" ? "−" : ch, exact: true }).click();
    await box.getByRole("button", { name: "Check" }).click();
  };
  await box.getByRole("button", { name: "Holly" }).click();
  await box.getByRole("button", { name: "Repair 3", exact: true }).click();
  await type(String(holly[2].value));
  await expect(box.getByRole("status")).toContainText("Correct!");
  await expect(box.getByRole("button", { name: "Repair 3, light on" })).toBeVisible();
  await expect(page.getByText("North Pole power: 1 of 144 lights back on")).toBeVisible();
  await box.getByRole("button", { name: "Repair 7", exact: true }).click();
  await type(String(holly[6].pip));
  await expect(box.getByRole("status")).toContainText("Bzzt!");
  // The sleigh will not start until the class has the launch target (100% by default).
  await page.getByRole("button", { name: /Launch the sleigh/ }).click({ force: true });
  await expect(page.getByText("The sleigh won’t start!")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Merry Christmas!" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

// Visualisation tools (Tim, 18 Dec 2026): quadratic graphs, relative frequency and the predict question.
test("a quadratic graph shows its features one step at a time, and Predict shows the link's question", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/live-tools?live=quad&a=1&b=-2&c=-3&from=-2&to=4&ask=${encodeURIComponent("Where is the lowest point?")}`);
  await expect(page.getByRole("tab", { name: "Quadratic graphs" })).toHaveAttribute("aria-selected", "true");
  const board = page.getByRole("region", { name: "Live tool: Quadratic graphs" });
  // The question shows only when the teacher asks for it.
  await expect(board.getByText("Where is the lowest point?")).toHaveCount(0);
  await board.getByRole("button", { name: "Predict" }).click();
  await expect(board.getByRole("note")).toContainText("Where is the lowest point?");
  for (let i = 0; i < 7; i++) await board.getByRole("button", { name: "Next value" }).click();
  await expect(board.getByRole("button", { name: "y is −4 when x is 1" })).toBeVisible();
  await expect(board.locator(".live-facts li")).toHaveCount(0);
  for (const step of ["Plot", "Draw curve", "Line of symmetry", "Turning point", "Roots", "Equation"]) await board.getByRole("button", { name: step }).click();
  await expect(board.locator(".live-facts")).toContainText("Turning point: (1, −4)");
  await expect(board.locator(".live-facts .live-equation")).toContainText("y = x² − 2x − 3");
  await board.getByRole("button", { name: "Step back", exact: true }).click();
  await expect(board.locator(".live-facts .live-equation")).toHaveCount(0);
  // Set up keeps the question and writes the new values into the address.
  await board.getByRole("button", { name: "Set up" }).click();
  await board.getByRole("slider").first().fill("2");
  await expect(page).toHaveURL(/live=quad&a=2&.*ask=Where/);
  expect(errors).toEqual([]);
});

test("relative frequency runs a batch a step and draws the probability only when asked", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/live-tools?live=chance&obj=dice&hit=6&batch=10&seed=5");
  const board = page.getByRole("region", { name: "Live tool: Relative frequency" });
  await expect(board.getByRole("button", { name: "Predict" })).toHaveCount(0);
  await board.getByRole("button", { name: "Next 10 trials" }).click();
  await expect(board.locator(".live-chance-table")).toContainText("10");
  for (let i = 1; i < 20; i++) await board.getByRole("button", { name: "Next 10 trials" }).click();
  await expect(board.locator(".live-chance-table")).toContainText("200");
  await expect(board.locator(".live-chance-table .live-equation")).toBeEmpty();
  await board.getByRole("button", { name: "Probability" }).click();
  await expect(board.getByRole("img", { name: "Step 21 of 21" })).toBeVisible();
  await expect(board.locator(".live-chance-table .live-equation")).toContainText("16");
  // A teacher-written question goes into the address and brings the Predict button.
  await board.getByRole("button", { name: "Set up" }).click();
  await board.getByRole("textbox", { name: "Predict question" }).fill("Will it reach 1/6?");
  await expect(page).toHaveURL(/ask=Will\+it\+reach/);
  await board.getByRole("button", { name: "Spinner" }).click();
  await expect(page).toHaveURL(/obj=spinner/);
  await expect(board.getByRole("img", { name: "Not started" })).toBeVisible();
  await expect(board.getByRole("button", { name: "Predict" })).toBeVisible();
  expect(errors).toEqual([]);
});
