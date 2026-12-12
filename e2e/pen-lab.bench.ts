/**
 * Pen latency benchmark (Tim, 8 Dec 2026; docs/tools/PEN-LATENCY.md). Scripted stylus strokes on the pen lab, on a
 * blank page and on a page busy with ink, at full speed and with the processor slowed to a school laptop's pace.
 * Run with `npx playwright test --project=pen-lab`; it prints a table (also attached to the report as
 * pen-latency.json). It is a .bench.ts file so the e2e and release runs leave it out. Synthetic input skips the
 * digitiser and the screen, so these numbers are our own share of the delay; the camera test measures the whole path.
 */
import { expect, test } from "@playwright/test";
import { measure } from "./penLabDriver";

test("pen latency benchmark", async ({ page, context }, info) => {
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
