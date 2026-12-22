/** Runs after the novice benchmark (playwright.config.ts: usability-benchmark-report) and writes report.json and report.md. */
import { test } from "@playwright/test";
import { buildReport } from "../../tools/usability-benchmark/report";
import { outDir } from "../../tools/usability-benchmark/paths";

test("write the novice benchmark report", async () => {
  const report = await buildReport();
  console.log(`Novice benchmark: ${report.tools.length} tools → ${outDir()}/report.md`);
  for (const t of report.tools) console.log(`  ${t.tool.padEnd(22)} proxy ${String(t.proxy).padStart(3)}${t.gated ? " (gated)" : ""}  audit ${t.audit ?? "–"}`);
});
