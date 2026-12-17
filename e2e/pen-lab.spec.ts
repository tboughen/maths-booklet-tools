/**
 * Pen lab and wet ink (Tim, 8-9 Dec 2026; docs/tools/PEN-LATENCY.md): quick checks that run with every e2e run. The
 * full latency benchmark is pen-lab.bench.ts (`npx playwright test --project=pen-lab`).
 */
import { expect, test } from "@playwright/test";
import { measure } from "./penLabDriver";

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

test("wet ink crossing earlier ink looks as it will once the pen lifts", async ({ page, context }) => {
  await page.goto("/pen-lab");
  const cdp = await context.newCDPSession(page);
  const box = (await page.locator(".pen-lab-page").boundingBox())!;
  const send = (type: "mousePressed" | "mouseMoved" | "mouseReleased", x: number, y: number) =>
    cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "pen" });
  const line = async (from: [number, number], to: [number, number], lift: boolean) => {
    await send("mousePressed", box.x + from[0], box.y + from[1]);
    for (let i = 1; i <= 20; i++) { await send("mouseMoved", box.x + from[0] + (to[0] - from[0]) * i / 20 + (i % 2), box.y + from[1] + (to[1] - from[1]) * i / 20); await page.waitForTimeout(10); }
    await page.waitForTimeout(150);
    if (lift) await send("mouseReleased", box.x + to[0] + 0, box.y + to[1]);
  };
  // A black pen line, then a Rainbow pen line across it, held before lifting.
  await line([200, 300], [600, 300], true);
  await page.getByRole("button", { name: "Rainbow pen" }).click();
  await line([400, 200], [400, 400], false);
  const clip = { x: box.x + 390, y: box.y + 290, width: 20, height: 20 };
  const wet = await page.screenshot({ clip });
  await send("mouseReleased", box.x + 400, box.y + 400);
  await expect(page.locator(".pen-lab .qb-annotations")).toHaveAttribute("data-strokes", "2");
  const dry = await page.screenshot({ clip });
  const darkness = (png: Buffer) => page.evaluate(async (b64) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const x = c.getContext("2d")!; x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 120) n++;
    return n;
  }, png.toString("base64"));
  // Where the rainbow crosses the black line it covers it, while wet as once dry: no black shows through.
  const [w, d] = [await darkness(wet), await darkness(dry)];
  expect(Math.abs(w - d)).toBeLessThan(3);
});

// The system ink trail (Tim, 17 Dec 2026): after each plain pen event is drawn, the browser is told where the ink ends,
// in the pen's colour and width; never for the highlighter, a sparkle pen or with the trail off. The browser's own
// guesses ahead are not drawn then, as the system draws to the pen itself.
const trailCases = [["", "pen", "Windows"], ["?pen=highlighter", "none", "Windows"], ["?pen=rainbow", "none", "Windows"], ["?trail=off", "none", "Windows"], ["", "none", "macOS"]] as const;
for (const [query, expected, platform] of trailCases) {
  test(`the system ink trail ${expected === "pen" ? "follows a plain pen" : `is not used ${query ? `for ${query.slice(1)}` : `on ${platform}, which draws none`}`}`, async ({ page, context }) => {
    await page.addInitScript((platform) => {
      const calls: { color: string; diameter: number; trusted: boolean }[] = [];
      (window as unknown as { __trail: typeof calls }).__trail = calls;
      const presenter = { updateInkTrailStartPoint: (event: PointerEvent, style: { color: string; diameter: number }) => { calls.push({ ...style, trusted: event.isTrusted }); } };
      Object.defineProperty(navigator, "ink", { value: { requestPresenter: async () => presenter }, configurable: true });
      // Only Windows and ChromeOS draw the trail; the test machine stands in for the platform.
      Object.defineProperty(navigator, "userAgentData", { value: { platform }, configurable: true });
      if (platform === "Windows") Object.defineProperty(navigator, "userAgent", { value: `${navigator.userAgent} (Windows NT 10.0)`, configurable: true });
    }, platform);
    await page.goto(`/pen-lab${query}`);
    await expect(page.getByRole("heading", { name: "Pen lab" })).toBeVisible();
    const cdp = await context.newCDPSession(page);
    const box = (await page.locator(".pen-lab-page").boundingBox())!;
    const send = (type: "mousePressed" | "mouseMoved" | "mouseReleased", x: number, y: number) =>
      cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "pen" });
    await send("mousePressed", box.x + 100, box.y + 300);
    for (let i = 1; i <= 30; i++) { await send("mouseMoved", box.x + 100 + i * 10, box.y + 300 + Math.sin(i / 4) * 30); await page.waitForTimeout(10); }
    await send("mouseReleased", box.x + 400, box.y + 300);
    await expect(page.locator(".pen-lab .qb-annotations")).toHaveAttribute("data-strokes", "1");
    const calls = await page.evaluate(() => (window as unknown as { __trail: { color: string; diameter: number; trusted: boolean }[] }).__trail);
    if (expected === "none") { expect(calls).toHaveLength(0); return; }
    expect(calls.length).toBeGreaterThan(10);
    // The lab's pen: #1b1b1b, size 2 at 100% (a fast stroke's width, 0.72 of the size, plus the half-pixel edge, in CSS pixels).
    for (const c of calls) { expect(c.color).toBe("#1b1b1b"); expect(c.trusted).toBe(true); expect(c.diameter).toBeCloseTo(1.94, 1); }
  });
}
