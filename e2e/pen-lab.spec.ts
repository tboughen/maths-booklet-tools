/**
 * Pen latency benchmark (Tim, 8 Dec 2026; docs/tools/PEN-LATENCY.md). Scripted stylus strokes on the pen lab, on a
 * blank page and on a page busy with ink, at full speed and with the processor slowed to a school laptop's pace.
 * The quick check runs with every e2e run; the full benchmark runs with `npx playwright test --project=pen-lab`
 * and prints a table (also attached to the report as pen-latency.json). Synthetic input skips the digitiser and
 * the screen, so these numbers are our own share of the delay; the camera test measures the whole path.
 */
import { expect, test, type CDPSession, type Page } from "@playwright/test";

type Summary = { events: number; inputToFrame: { median: number; p95: number; max: number }; inputToDrawn: { median: number; p95: number }; frames: { slow: number; slowShare: number; interval: number }; prediction: { guesses: number; lead: number; error: { median: number; p95: number } } };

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

test("the stroke being written is wet ink on a canvas, and becomes ordinary ink when the pen lifts", async ({ page, context }) => {
  await page.goto("/pen-lab");
  await expect(page.getByRole("heading", { name: "Pen lab" })).toBeVisible();
  const cdp = await context.newCDPSession(page);
  const box = (await page.locator(".pen-lab-page").boundingBox())!;
  const send = (type: "mousePressed" | "mouseMoved" | "mouseReleased", x: number, y: number) =>
    cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "pen" });
  const layer = page.locator(".pen-lab .qb-annotations"), canvas = page.locator(".pen-lab canvas.qb-wet-ink");
  const inked = () => canvas.evaluate((c: HTMLCanvasElement) => { if (!c.width) return 0; const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
  await send("mousePressed", box.x + 100, box.y + 300);
  for (let i = 1; i <= 30; i++) { await send("mouseMoved", box.x + 100 + i * 10, box.y + 300 + Math.sin(i / 4) * 30); await page.waitForTimeout(10); }
  await page.waitForTimeout(100);
  // While the pen is down the page's ink layer holds no live stroke: it is all on the canvas.
  expect(await inked()).toBeGreaterThan(200);
  await expect(layer.locator("path")).toHaveCount(0);
  await send("mouseReleased", box.x + 400, box.y + 300);
  await expect(layer).toHaveAttribute("data-strokes", "1");
  expect(await inked()).toBe(0);
  // Holding the pen still turns a rough line straight: the snapped line is wet ink too, until the pen lifts.
  await send("mousePressed", box.x + 100, box.y + 500);
  for (let i = 1; i <= 20; i++) { await send("mouseMoved", box.x + 100 + i * 15, box.y + 500 + (i % 2)); await page.waitForTimeout(10); }
  await page.waitForTimeout(900);
  expect(await inked()).toBeGreaterThan(200);
  await expect(layer.locator("path")).toHaveCount(1);
  await send("mouseReleased", box.x + 400, box.y + 500);
  await expect(layer).toHaveAttribute("data-strokes", "2");
  expect(await inked()).toBe(0);
});

for (const pen of ["highlighter", "rainbow"]) {
  test(`the ${pen} is wet ink while it is written too`, async ({ page, context }) => {
    await page.goto(`/pen-lab?pen=${pen}`);
    await expect(page.getByRole("button", { name: pen === "rainbow" ? "Rainbow pen" : "Highlighter" })).toHaveAttribute("aria-pressed", "true");
    const cdp = await context.newCDPSession(page);
    const box = (await page.locator(".pen-lab-page").boundingBox())!;
    const send = (type: "mousePressed" | "mouseMoved" | "mouseReleased", x: number, y: number) =>
      cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "pen" });
    const layer = page.locator(".pen-lab .qb-annotations"), canvas = page.locator(".pen-lab canvas.qb-wet-ink");
    const inked = () => canvas.evaluate((c: HTMLCanvasElement) => { if (!c.width) return 0; const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
    await send("mousePressed", box.x + 100, box.y + 300);
    for (let i = 1; i <= 30; i++) { await send("mouseMoved", box.x + 100 + i * 10, box.y + 300 + Math.sin(i / 4) * 30); await page.waitForTimeout(10); }
    await page.waitForTimeout(100);
    expect(await inked()).toBeGreaterThan(200);
    await expect(layer.locator("[data-sparkle], .qb-ink-highlighter path")).toHaveCount(0);
    await send("mouseReleased", box.x + 400, box.y + 300);
    await expect(layer).toHaveAttribute("data-strokes", "1");
    await expect(layer.locator(pen === "rainbow" ? "[data-sparkle=rainbow]" : ".qb-ink-highlighter path")).toHaveCount(1);
    expect(await inked()).toBe(0);
  });
}

test("pen latency benchmark", async ({ page, context }, info) => {
  test.skip(info.project.name !== "pen-lab", "Full benchmark: npx playwright test --project=pen-lab");
  test.setTimeout(240000);
  const cdp = await context.newCDPSession(page);
  const rows: Record<string, unknown>[] = [];
  // PEN_LAB_PEN=highlighter|rainbow|galaxy times another pen; PEN_LAB_WET=off times the old drawing, for comparison.
  const pen = process.env.PEN_LAB_PEN ?? "pen", wet = process.env.PEN_LAB_WET === "off" ? "off" : "on";
  for (const ink of ["blank", "busy"]) {
    await page.goto(`/pen-lab?pen=${pen}&wet=${wet}${ink === "busy" ? "&ink=busy" : ""}`);
    await expect(page.getByRole("heading", { name: "Pen lab" })).toBeVisible();
    for (const slow of [1, 4]) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
      const s = await measure(page, cdp, 8);
      rows.push({ pen, wet, page: ink, cpu: `${slow}x`, events: s.events, "frame p50": s.inputToFrame.median, "frame p95": s.inputToFrame.p95, "drawn p50": s.inputToDrawn.median, "drawn p95": s.inputToDrawn.p95, "slow frames": `${Math.round(s.frames.slowShare * 100)}%` });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      expect(s.events).toBeGreaterThan(300);
    }
  }
  console.table(rows);
  await info.attach("pen-latency.json", { body: JSON.stringify(rows, null, 2), contentType: "application/json" });
});
