// The worked solutions PDF for a paper: each question's cuts as vector pages, opened up where the
// working needs room, with the handwritten working drawn over them as in the Question Bank viewer.
import { PDFDocument, PrintScaling, StandardFonts, rgb, type PDFEmbeddedPage, type PDFPage } from "pdf-lib";
import type { BankQuestion } from "./model";
import { servedParts } from "./cuts";
import { A4, abortIfNeeded, fetchPdf, footer, plain, type ExportProgress } from "./export";
import { hasWorked, workedPlan, workedPrintSurfaces, type WorkedPlan, type WorkedPrintSurface } from "./worked";
import { slices } from "../../packages/worked-core/src/slices";
import { auditPaperPdf } from "../../packages/resource-core/src/pdf-audit";

export type WorkedRenderer = (question: BankQuestion, plan: WorkedPlan) => Promise<WorkedPrintSurface[]>;
export interface WorkedExportResult { pdf: Blob; headings: string[]; missing: string[] }

const MISSING = "No worked solution is available for this question yet.";

/**
 * `parts` works as in makePapers: a question listed there shows only its served cuts' working.
 * A question with no worked solution for its revision gets its heading and a note, never a blank page.
 */
export async function makeWorkedPdf(questions: BankQuestion[], version: string, onProgress: (progress: ExportProgress) => void, signal?: AbortSignal, parts: Record<string, string[]> = {}, render: WorkedRenderer = workedPrintSurfaces): Promise<WorkedExportResult> {
  const snapshots = [...questions];
  if (!snapshots.length || new Set(snapshots.map(q => q.id)).size !== snapshots.length) throw new Error("The export must contain distinct questions.");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const marks = snapshots.reduce((n, q) => n + ((parts[q.id] ? servedParts(q, parts[q.id])?.marks : undefined) ?? q.marks), 0);
  doc.setTitle("Maths question bank - Worked solutions"); doc.setSubject(`${snapshots.length} source questions, ${marks} mark${marks === 1 ? "" : "s"}. Catalogue ${version}.`);
  doc.setCreator("Maths Dock question bank"); doc.setLanguage("en-GB");
  doc.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);
  const sources = new Map<string, Promise<PDFDocument>>();
  const source = (path: string) => { let s = sources.get(path); if (!s) { s = fetchPdf(path, signal).then(bytes => PDFDocument.load(bytes)); sources.set(path, s); } return s; };
  const headings: string[] = [], missing: string[] = [];
  let page: PDFPage | undefined, y = 0;
  const addPage = () => { page = doc.addPage(A4); y = A4[1] - 28; return page; };
  const heading = (text: string) => { page!.drawText(text, { x: 24, y: y - 11, size: 10, font: bold, color: rgb(.12, .22, .34) }); headings.push(text); y -= 28; };
  for (let index = 0; index < snapshots.length; index++) {
    abortIfNeeded(signal);
    const q = snapshots[index];
    onProgress({ done: index, total: snapshots.length, message: `Drawing worked solution ${index + 1} of ${snapshots.length}` });
    const served = parts[q.id] ? servedParts(q, parts[q.id]) : undefined;
    const title = served ? `${plain(q.source)} ${plain(served.label)}` : plain(q.source);
    const qMarks = served?.marks ?? q.marks;
    const label = (more: boolean) => `${index + 1}${more ? " (continued)" : ""}. ${title} | ${qMarks} mark${qMarks === 1 ? "" : "s"} | Worked solution`;
    if (!hasWorked(q)) {
      if (!page || y - 52 < 32) addPage();
      heading(label(false));
      page!.drawText(MISSING, { x: 24, y, size: 9, font, color: rgb(.35, .25, .1) });
      y -= 30; missing.push(q.source);
      continue;
    }
    const surfaces = await render(q, workedPlan(q, served));
    abortIfNeeded(signal);
    for (let s = 0; s < surfaces.length; s++) {
      const surface = surfaces[s], view = surface.view;
      const height = view.height + surface.bands.reduce((n, b) => n + b.size, 0) + surface.footer;
      const room = A4[1] - 56 - 32;
      // Physical size: full size whenever the surface fits the page; a scale drawing says when it could not.
      const scale = Math.min(1, (A4[0] - 48) / view.width, room / height);
      const h = height * scale;
      const following = s > 0 && !!page && y - h - 12 >= 32;
      if (!following && (!page || y - h - 34 < 32)) addPage();
      if (following) y += 10; else heading(label(s > 0));
      if (q.scaleSensitive && scale < 1 && !following) { page!.drawText("Reduced to fit A4: diagrams are not to scale.", { x: 24, y: y + 4, size: 8, font, color: rgb(.35, .25, .1) }); y -= 6; }
      const top = y;
      const sourcePage = (await source(surface.pdf)).getPage(view.page - 1);
      const { height: pageHeight } = sourcePage.getSize();
      for (const slice of slices({ height: view.height, bands: surface.bands })) {
        const to = Math.min(slice.to, pageHeight);
        if (to <= slice.from) continue;
        const cut: PDFEmbeddedPage = await doc.embedPage(sourcePage, { left: 0, right: view.width, top: pageHeight - slice.from, bottom: pageHeight - to });
        page!.drawPage(cut, { x: 24, y: top - (slice.y + to - slice.from) * scale, width: view.width * scale, height: (to - slice.from) * scale });
      }
      if (surface.png) page!.drawImage(await doc.embedPng(surface.png), { x: 24, y: top - h, width: view.width * scale, height: h });
      y = top - h - 22;
    }
  }
  for (const [i, p] of doc.getPages().entries()) footer(p, i + 1, font, version);
  abortIfNeeded(signal);
  onProgress({ done: snapshots.length, total: snapshots.length, message: "Saving the worked solutions PDF" });
  const bytes = await doc.save();
  const problems = await auditPaperPdf(bytes, { pages: doc.getPageCount(), widthMm: 210, heightMm: 297, headings, allowImages: true });
  if (problems.length) throw new Error(`The worked solutions failed their print check. ${problems[0]} No incomplete PDF has been produced.`);
  return { pdf: new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" }), headings, missing };
}
