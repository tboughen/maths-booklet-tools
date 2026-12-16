// @vitest-environment node
// Teacher notes (rule N34) read back from a written answers PDF exactly as Present reads them: powers, maths letters,
// units and spacing must survive (Tim, 16 December 2026: Present showed "45 × 10 3").
import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { renderBooklet, validateBooklet, teacherNoteProblems, pdfNoteBands } from "../../packages/resource-core/src/index";
import type { GetDocument } from "../../packages/resource-core/src/page-check";
import { worksheetPdf } from "./worksheet-pdf";

const root = join(import.meta.dirname, "../..");
const roots = { text: join(root, "assets/resource-fonts"), diagrams: join(root, "assets/graph-fonts") };
const read = getDocument as unknown as GetDocument;

const NOTES = [
  { watch: "Leaves a first number of 10 or more: 45 000 = 45 × 10^3 (Kai, Q7)", ask: "Write 10^6 ÷ 10^2 in full. How many 10s are left?", source: "This lesson, Q7 (Kai)" },
  { watch: "Subtracts: 6 × 10^−3 − 2 × 10^−4 = 4 × 10^−3 (Mia, Q19)", ask: "Is 1 cm³ 2.7 g, or is 1 g 2.7 cm³?", source: "This lesson, Q19" },
  { watch: "Squares each term: (x + 5)² as x² + 25 (Carol, Q7).", ask: "On the x-axis, what is y? 3y(y + 4) = ?", source: "This lesson, Q7" },
  { watch: "Divides cm² by 100 to get m² (600 cm² written as 6 m²) (Zara, Q19).", ask: "How many cm² fit in 1 m²?", source: "This lesson, Q19 (Zara)" },
];
const tall = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `Card ${i + 1}`, items: [{ type: "text", text: "Work it out." }, { type: "space", kind: "working", heightMm: 200 }] }));

describe("teacher notes in the answers PDF", () => {
  it("read back exactly as printed, so Present shows them as printed", async () => {
    const booklet = validateBooklet({
      tool: "resource",
      schemaVersion: 1,
      document: {
        kind: "booklet-a4",
        title: "Calculating",
        code: "NP14",
        notation: "maths",
        lessons: [{ title: "Standard form", code: "NP14.02", sections: [...NOTES.map((misconception, i) => ({ kind: "worked", title: `Stage ${i + 1}`, columns: 2, startBanner: `Stage ${i + 1}`, cards: tall(2), misconception })), { kind: "challenge", instruction: "Show your working.", columns: 2, cards: tall(2) }] }],
      },
    });
    const answers = renderBooklet(booklet, { view: "answers" });
    expect(answers.issues.filter((i) => /misconception/i.test(i.message))).toEqual([]);
    const pdf = await worksheetPdf(answers.pages, "notes", roots);
    expect(await teacherNoteProblems(read, pdf, booklet)).toEqual([]);
    const bands = (await pdfNoteBands(read, pdf)).filter((b) => b.left);
    expect(bands.map((b) => b.left)).toContain("Watch for Leaves a first number of 10 or more: 45 000 = 45 × 10^{3} (Kai, Q7)");
    expect(bands.map((b) => b.right).join(" ")).toContain("How many 10s are left?");
    expect(bands.map((b) => b.left).join(" ")).toContain("to get m^{2}");
  }, 60000);
});
