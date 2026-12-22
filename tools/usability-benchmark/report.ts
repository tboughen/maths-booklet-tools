/**
 * Builds report.json and report.md from the raw files in <out>/raw. Run by the
 * usability-benchmark-report teardown project after the benchmark, or on its own:
 *   npx playwright test --project=usability-benchmark-report
 */
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { toolIds } from "../../src/site/routes";
import { checksFor, indicators, score, weights, humanOnly, auditScores, flagships, thresholds, type Raw, type Criterion } from "./rubric";
import { outDir, rawDir } from "./paths";

export async function buildReport(out = outDir(), raw = rawDir()) {
  const report = await collect(raw);
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "report.json"), JSON.stringify(report, null, 2));
  await writeFile(join(out, "report.md"), markdown(report));
  return report;
}

async function collect(raw: string) {
  const files = await readdir(raw).catch(() => [] as string[]);
  const byTool = new Map<string, { big?: Raw; small?: Raw }>();
  for (const f of files.filter((x) => x.endsWith(".json"))) {
    const r = JSON.parse(await readFile(join(raw, f), "utf8")) as Raw;
    const entry = byTool.get(r.tool) ?? {};
    entry[r.viewport === "1920" ? "big" : "small"] = r;
    byTool.set(r.tool, entry);
  }
  const tools = toolIds.filter((t) => byTool.has(t));
  const rows = tools.map((tool) => {
    const { big, small } = byTool.get(tool)!;
    const s = score(tool, checksFor(big, small));
    return {
      ...s,
      audit: auditScores[tool] ?? null,
      target: flagships.includes(tool) ? 85 : 80,
      indicators: indicators(big),
      measuredAt: [big?.measuredAt, small?.measuredAt].filter(Boolean),
      task: big?.task ? { card: big.task.card, source: big.task.source, actions: big.task.actions, budget: big.task.budget, auditActions: big.task.auditActions, error: big.task.error, steps: big.task.steps.map((x) => `${x.n}. ${x.kind} ${x.note}${x.inView ? "" : " (off screen)"}${x.locked ? " [LOCKED]" : ""}`) } : null,
      task1366: small?.task ? { actions: small.task.actions, error: small.task.error } : null,
      firstScreen: { "1920": big?.firstScreen, "1366": small?.firstScreen },
      examples: big?.examples ?? null,
      loadMs: { "1920": big?.loadMs, "1366": small?.loadMs },
    };
  });
  const checkIds = [...new Set(rows.flatMap((r) => r.checks.map((c) => c.id)))];
  const checkTotals = Object.fromEntries(checkIds.map((id) => {
    const all = rows.map((r) => r.checks.find((c) => c.id === id)).filter((c) => c && c.pass !== null);
    return [id, { pass: all.filter((c) => c!.pass).length, of: all.length }];
  }));
  const missing = toolIds.filter((t) => !byTool.has(t));
  const report = {
    kind: "mathsdock-novice-benchmark",
    note: "Automated PROXY score on the audit rubric (R1-R13 weights). It leaves out R4, R8 and R13, which people judge, and does not replace the human audit.",
    generatedAt: new Date().toISOString(),
    weights,
    excludedFromProxy: humanOnly,
    thresholds,
    missing,
    checkTotals,
    tools: rows,
  };
  return report;
}

const mark = (p: boolean | null | undefined) => (p === null || p === undefined ? "–" : p ? "✓" : "✗");

function markdown(r: Awaited<ReturnType<typeof collect>>): string {
  const scored = (Object.keys(r.weights) as Criterion[]).filter((k) => !r.excludedFromProxy.includes(k));
  const L: string[] = [];
  L.push(`# MathsDock novice benchmark`, "");
  L.push(`Generated ${r.generatedAt}. **Proxy score**: an automated estimate on the audit rubric from scripted novice runs at 1920×1080 and 1366×768 from fresh storage.`);
  L.push(`It scores ${scored.join(", ")} (weights renormalised to 100) and leaves out ${r.excludedFromProxy.join(", ")}, which people judge. It is a regression and progress signal, not a replacement for the human audit scores (shown as "Audit").`, "");
  if (r.missing.length) L.push(`Not measured in this run: ${r.missing.join(", ")}.`, "");
  L.push(`## Scores`, "");
  L.push(`| Tool | Proxy | Target | Audit | ${scored.join(" | ")} | Task actions / budget | Checks passed |`);
  L.push(`|---|---|---|---|${scored.map(() => "---").join("|")}|---|---|`);
  for (const t of r.tools) {
    const passed = t.checks.filter((c) => c.pass).length;
    const applicable = t.checks.filter((c) => c.pass !== null).length;
    const task = t.task ? `${t.task.error ? "✗ " : ""}${t.task.actions} / ${t.task.budget}` : "–";
    L.push(`| ${t.tool} | **${t.proxy}**${t.gated ? " (gated)" : ""} | ${t.target} | ${t.audit ?? "–"} | ${scored.map((k) => t.criteria[k] ?? "–").join(" | ")} | ${task} | ${passed}/${applicable} |`);
  }
  L.push("", `## Checks across all tools`, "", `| Check | Passing tools |`, `|---|---|`);
  for (const [id, v] of Object.entries(r.checkTotals)) L.push(`| ${id} | ${v.pass}/${v.of} |`);
  L.push("", `## Check grid (✓ pass, ✗ fail, – not applicable)`, "");
  const ids = Object.keys(r.checkTotals);
  L.push(`| Tool | ${ids.map((id) => id.replace(/^R\d+\./, (m) => m)).join(" | ")} |`);
  L.push(`|---|${ids.map(() => "---").join("|")}|`);
  for (const t of r.tools) L.push(`| ${t.tool} | ${ids.map((id) => mark(t.checks.find((c) => c.id === id)?.pass)).join(" | ")} |`);
  L.push("", `## Per tool`, "");
  for (const t of r.tools) {
    L.push(`### ${t.tool}: proxy ${t.proxy}${t.gated ? " (gated: R3 < 3)" : ""}, audit ${t.audit ?? "–"}`, "");
    if (t.task) {
      L.push(`Task (${t.task.source}): ${t.task.card}`, "");
      L.push(`${t.task.error ? `**Did not finish:** ${t.task.error}. ` : ""}${t.task.actions} actions (budget ${t.task.budget}${t.task.auditActions != null ? `, audit counted ${t.task.auditActions}` : ""}); at 1366: ${t.task1366 ? `${t.task1366.actions} actions${t.task1366.error ? `, did not finish: ${t.task1366.error}` : ""}` : "–"}.`, "");
    }
    const failed = t.checks.filter((c) => c.pass === false);
    if (failed.length) {
      L.push(`Failing checks:`);
      for (const c of failed) L.push(`- \`${c.id}\`: ${c.detail}`);
      L.push("");
    }
    L.push(`Indicators (not scored): R4 ${t.indicators.R4}; R8 ${t.indicators.R8}; Type the maths card: ${t.indicators.typeTheMaths ? "yes" : "no"}.`, "");
  }
  return L.join("\n") + "\n";
}

