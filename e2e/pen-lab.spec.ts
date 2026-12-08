/**
 * Pen latency benchmark (Tim, 8 Dec 2026; docs/tools/PEN-LATENCY.md). Scripted stylus strokes on the pen lab, on a
 * blank page and on a page busy with ink, at full speed and with the processor slowed to a school laptop's pace.
 * The quick check runs with every e2e run; the full benchmark runs with `npx playwright test --project=pen-lab`
 * and prints a table (also attached to the report as pen-latency.json). Synthetic input skips the digitiser and
 * the screen, so these numbers are our own share of the delay; the camera test measures the whole path.
 */
import { expect, test, type CDPSession, type Page } from "@playwright/test";

type Summary = { events: number; inputToFrame: { median: number; p95: number; max: number }; inputToDrawn: { median: number; p95: number }; frames: { dropped: number; droppedShare: number; interval: number }; prediction: { guesses: number; lead: number; error: { median: number; p95: number } } };

async function strokes(page: Page, cdp: CDPSession, count: number) {
  const box = (await page.locator(".pen-lab-page").boundingBox())!;
  for (let s = 0; s < count; s++) {
    const y0 = box.y + 150 + (s % 4) * 110, x0 = box.x + 60;
    const at = (i: number) => ({ x: x0 + i * 16, y: y0 + Math.sin(i / 4) * 40 });
    const send = (type: "mousePressed" | "mouseMoved" | "mouseReleased", p: { x: number; y: number }) =>
      cdp.send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "pen", force: 0.5 });
    await send("mousePressed", at(0));
    // About 125 readings a second, like a pen digitiser, and a stroke of about half a second.
    for (let i = 1; i <= 60; i++) { await send("mouseMoved", at(i)); await page.waitForTimeout(8); }
    await send("mouseReleased", at(60));
    await page.waitForTimeout(150);
  }
}

async function measure(page: Page, cdp: CDPSession, count: number) {
  await page.evaluate(() => window.__penLab!.reset());
  await strokes(page, cdp, count);
  await page.waitForTimeout(200);
  return page.evaluate(() => window.__penLab!.summary()) as Promise<Summary>;
}

test("pen lab measures how quickly ink appears", async ({ page, context }) => {
  await page.goto("/pen-lab");
  await expect(page.getByRole("heading", { name: "Pen lab" })).toBeVisible();
  const cdp = await context.newCDPSession(page);
  const s = await measure(page, cdp, 2);
  expect(s.events).toBeGreaterThan(80);
  expect(s.inputToFrame.median).toBeGreaterThan(0);
  expect(s.inputToFrame.median).toBeLessThan(500);
  await expect(page.locator(".pen-lab .qb-annotations")).toHaveAttribute("data-strokes", "2");
});

test("pen latency benchmark", async ({ page, context }, info) => {
  test.skip(info.project.name !== "pen-lab", "Full benchmark: npx playwright test --project=pen-lab");
  test.setTimeout(240000);
  const cdp = await context.newCDPSession(page);
  const rows: Record<string, unknown>[] = [];
  for (const ink of ["blank", "busy"]) {
    await page.goto(ink === "busy" ? "/pen-lab?ink=busy" : "/pen-lab");
    await expect(page.getByRole("heading", { name: "Pen lab" })).toBeVisible();
    for (const slow of [1, 4]) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
      const s = await measure(page, cdp, 8);
      rows.push({ page: ink, cpu: `${slow}x`, events: s.events, "frame p50": s.inputToFrame.median, "frame p95": s.inputToFrame.p95, "drawn p50": s.inputToDrawn.median, "drawn p95": s.inputToDrawn.p95, dropped: `${Math.round(s.frames.droppedShare * 100)}%` });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      expect(s.events).toBeGreaterThan(300);
    }
  }
  console.table(rows);
  await info.attach("pen-latency.json", { body: JSON.stringify(rows, null, 2), contentType: "application/json" });
});
