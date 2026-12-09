/** Scripted stylus strokes on the pen lab, shared by the pen lab checks and the latency benchmark. */
import type { CDPSession, Page } from "@playwright/test";

export type Summary = { events: number; inputToFrame: { median: number; p95: number; max: number }; inputToDrawn: { median: number; p95: number }; frames: { slow: number; slowShare: number; interval: number }; prediction: { guesses: number; lead: number; error: { median: number; p95: number } } };

export async function strokes(page: Page, cdp: CDPSession, count: number) {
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

export async function measure(page: Page, cdp: CDPSession, count: number) {
  await page.evaluate(() => window.__penLab!.reset());
  await strokes(page, cdp, count);
  await page.waitForTimeout(200);
  return page.evaluate(() => window.__penLab!.summary()) as Promise<Summary>;
}
