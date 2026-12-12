// @vitest-environment node
/**
 * Writes each family's sample sheet PDF when SAMPLE_SHEETS_OUT names a folder (otherwise checks one small sheet
 * renders). Run: SAMPLE_SHEETS_OUT=/tmp/sheets npx vitest run packages/resource-core/src/families/sample-sheets.test.ts
 */
import { expect, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { worksheetPdf } from "../../../../services/graph-mcp/worksheet-pdf";
import { renderBooklet } from "../booklet-render";
import { gradientGrid } from "./a7-03-gradient";
import { q1Template, q9Template, q17Template } from "./a7-03-fixtures";
import { sampleSheet } from "./sample-sheet";
import { sectionRate } from "./a7-10-rate";
import { rateTemplate } from "./a7-10-fixtures";

const OUT = process.env.SAMPLE_SHEETS_OUT;
const SHEETS = [
  { family: gradientGrid, templates: { 1: q1Template, 3: q9Template, 4: q17Template } },
  { family: sectionRate, templates: { 1: rateTemplate, 2: rateTemplate } },
] as const;

it("draws every family's sample sheet at printed size, answers showing", async () => {
  for (const s of SHEETS) {
    const booklet = sampleSheet(s.family as Parameters<typeof sampleSheet>[0], { templates: s.templates, perLevel: OUT ? 40 : 2 });
    const rendered = renderBooklet(booklet, { view: "answers", style: "mathsdock" });
    expect(rendered.pages.length).toBeGreaterThan(0);
    if (!OUT) continue;
    mkdirSync(OUT, { recursive: true });
    const roots = { text: join(process.cwd(), "assets/resource-fonts"), diagrams: join(process.cwd(), "assets/graph-fonts") };
    const pdf = await worksheetPdf(rendered.pages, `${s.family.title} samples`, roots);
    writeFileSync(join(OUT, `${s.family.id}-samples.pdf`), pdf);
    writeFileSync(join(OUT, `${s.family.id}-issues.txt`), rendered.issues.map((i) => `page ${i.page}: ${i.message}`).join("\n"));
  }
}, 300_000);
