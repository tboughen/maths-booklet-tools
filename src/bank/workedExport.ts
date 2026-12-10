// The worked solutions PDF for a paper: each question's cuts as vector pages, opened up where the
// working needs room, with the handwritten working drawn over them as in the Question Bank viewer.
// "Fit on N sides" closes up empty working space, tightens the spacing and, only if that is not
// enough, prints everything a little smaller: the largest size, down to MIN_FIT_SCALE, that fits.
import { PDFDocument, PrintScaling, StandardFonts, clip, endPath, popGraphicsState, pushGraphicsState, rectangle, rgb, type PDFImage, type PDFPage } from "pdf-lib";
import type { BankQuestion } from "./model";
import { servedParts } from "./cuts";
import { A4, abortIfNeeded, fetchPdf, footer, plain, type ExportProgress } from "./export";
import { hasWorked, workedPlan, workedPrintSurfaces, type WorkedPlan, type WorkedPrintSurface } from "./worked";
import { slices } from "../../packages/worked-core/src/slices";
import { auditPaperPdf } from "../../packages/resource-core/src/pdf-audit";

export type WorkedRenderer = (question: BankQuestion, plan: WorkedPlan) => Promise<WorkedPrintSurface[]>;
export interface WorkedExportResult {
  pdf: Blob; headings: string[]; missing: string[]; pages: number;
  /** Questions with a surface printed below the size asked for, because it is taller than a page. */
  reduced: string[];
  /** Set when the PDF was fitted on a number of sides: the size it prints at (1 = full size). */
  fitted?: { sides: number; scale: number; closed: boolean };
}
export interface WorkedExportOptions { parts?: Record<string, string[]>; render?: WorkedRenderer; /** Fit on at most this many sides of A4. */ fitSides?: number }

/** Never smaller than this to fit a number of sides: below it the paper says how many sides it needs. */
export const MIN_FIT_SCALE = 0.7;
/** An empty run of rows closes up to this much room (points). */
const KEEP = 14;
const MISSING = "No worked solution is available for this question yet.";

interface Spacing { scale: number; gap: number; head: number; bottom: number; close: boolean }
const NORMAL: Spacing = { scale: 1, gap: 22, head: 28, bottom: 32, close: false };
const FITTED = (scale: number): Spacing => ({ scale, gap: 8, head: 18, bottom: 24, close: true });

type Item = { q: BankQuestion; label: (more: boolean) => string; surfaces?: WorkedPrintSurface[] };
/** The rows of a surface that print, top to bottom, in its own points. */
type Keep = { from: number; to: number };
type Placement =
  | { kind: "heading"; page: number; y: number; text: string }
  | { kind: "note"; page: number; y: number; text: string }
  | { kind: "surface"; page: number; top: number; scale: number; surface: WorkedPrintSurface; keeps: Keep[] };

const surfaceHeight = (s: WorkedPrintSurface) => s.view.height + s.bands.reduce((n, b) => n + b.size, 0) + s.footer;
/** Scale drawings are never closed up: that would change their vertical distances only. */
function keepsOf(surface: WorkedPrintSurface, close: boolean): Keep[] {
  const height = surfaceHeight(surface);
  if (!close || !surface.blank?.length) return [{ from: 0, to: height }];
  const keeps: Keep[] = []; let from = 0;
  for (const run of surface.blank) { keeps.push({ from, to: run.from + KEEP / 2 }); from = run.to - KEEP / 2; }
  keeps.push({ from, to: height });
  return keeps.filter(k => k.to > k.from);
}
const keptHeight = (keeps: Keep[]) => keeps.reduce((n, k) => n + k.to - k.from, 0);

/** Where everything goes at one spacing; cheap, so Fit on N sides can try many sizes. */
function layout(items: Item[], sp: Spacing): { placements: Placement[]; pages: number; closed: boolean; reduced: string[] } {
  const placements: Placement[] = [];
  let page = -1, y = 0, closed = false;
  const reduced = new Set<string>();
  const addPage = () => { page++; y = A4[1] - 28; };
  const heading = (text: string) => { placements.push({ kind: "heading", page, y, text }); y -= sp.head; };
  for (const item of items) {
    if (!item.surfaces) {
      if (page < 0 || y - sp.head - 30 < sp.bottom) addPage();
      heading(item.label(false));
      placements.push({ kind: "note", page, y, text: MISSING }); y -= 30;
      continue;
    }
    item.surfaces.forEach((surface, s) => {
      const keeps = keepsOf(surface, sp.close && !item.q.scaleSensitive), height = keptHeight(keeps);
      if (keeps.length > 1) closed = true;
      // Physical size: full size whenever the surface fits the page (unless fitting on N sides).
      const fits = Math.min((A4[0] - 48) / surface.view.width, (A4[1] - 28 - sp.head - sp.bottom - (item.q.scaleSensitive ? 12 : 0)) / height);
      const scale = Math.min(sp.scale, fits);
      if (fits < sp.scale) reduced.add(item.q.source);
      const note = item.q.scaleSensitive && scale < 1 ? 12 : 0;
      const h = height * scale;
      const following = s > 0 && page >= 0 && y - h - note + 10 >= sp.bottom;
      if (!following && (page < 0 || y - h - note - sp.head < sp.bottom)) addPage();
      if (following) { if (!note) y += 10; } else heading(item.label(s > 0));
      if (note) { placements.push({ kind: "note", page, y: y - 2, text: "Reduced to fit: diagrams are not to scale." }); y -= note; }
      placements.push({ kind: "surface", page, top: y, scale, surface, keeps });
      y -= h + sp.gap;
    });
  }
  return { placements, pages: page + 1, closed, reduced: [...reduced] };
}

/**
 * `parts` works as in makePapers: a question listed there shows only its served cuts' working.
 * A question with no worked solution for its revision gets its heading and a note, never a blank page.
 */
export async function makeWorkedPdf(questions: BankQuestion[], version: string, onProgress: (progress: ExportProgress) => void, signal?: AbortSignal, options: WorkedExportOptions = {}): Promise<WorkedExportResult> {
  const { parts = {}, render = workedPrintSurfaces, fitSides } = options;
  const snapshots = [...questions];
  if (!snapshots.length || new Set(snapshots.map(q => q.id)).size !== snapshots.length) throw new Error("The export must contain distinct questions.");
  if (fitSides !== undefined && (!Number.isInteger(fitSides) || fitSides < 1)) throw new Error("Choose a whole number of sides, 1 or more.");
  const items: Item[] = [], missing: string[] = [];
  for (let index = 0; index < snapshots.length; index++) {
    abortIfNeeded(signal);
    const q = snapshots[index];
    onProgress({ done: index, total: snapshots.length + 1, message: `Drawing worked solution ${index + 1} of ${snapshots.length}` });
    const served = parts[q.id] ? servedParts(q, parts[q.id]) : undefined;
    const title = served ? `${plain(q.source)} ${plain(served.label)}` : plain(q.source);
    const qMarks = served?.marks ?? q.marks;
    const label = (more: boolean) => `${index + 1}${more ? " (continued)" : ""}. ${title} | ${qMarks} mark${qMarks === 1 ? "" : "s"} | Worked solution`;
    if (!hasWorked(q)) { items.push({ q, label }); missing.push(q.source); continue; }
    items.push({ q, label, surfaces: await render(q, workedPlan(q, served)) });
  }
  abortIfNeeded(signal);
  let plan = layout(items, NORMAL), fitted: WorkedExportResult["fitted"];
  if (fitSides !== undefined && plan.pages > fitSides) {
    let found: ReturnType<typeof layout> | undefined, scale = 1;
    for (let s = 100; s >= MIN_FIT_SCALE * 100; s--) { const tried = layout(items, FITTED(s / 100)); if (tried.pages <= fitSides) { found = tried; scale = s / 100; break; } }
    if (!found) throw new Error(`These worked solutions need ${layout(items, FITTED(MIN_FIT_SCALE)).pages} sides even at ${Math.round(MIN_FIT_SCALE * 100)}% size, so they do not fit on ${fitSides}. Choose more sides or fewer questions.`);
    plan = found; fitted = { sides: fitSides, scale, closed: found.closed };
  } else if (fitSides !== undefined) fitted = { sides: fitSides, scale: 1, closed: false };

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const marks = snapshots.reduce((n, q) => n + ((parts[q.id] ? servedParts(q, parts[q.id])?.marks : undefined) ?? q.marks), 0);
  doc.setTitle("Maths question bank - Worked solutions"); doc.setSubject(`${snapshots.length} source questions, ${marks} mark${marks === 1 ? "" : "s"}. Catalogue ${version}.`);
  doc.setCreator("Maths Dock question bank"); doc.setLanguage("en-GB");
  doc.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);
  const pages: PDFPage[] = Array.from({ length: plan.pages }, () => doc.addPage(A4));
  const sources = new Map<string, Promise<PDFDocument>>();
  const source = (path: string) => { let s = sources.get(path); if (!s) { s = fetchPdf(path, signal).then(bytes => PDFDocument.load(bytes)); sources.set(path, s); } return s; };
  const images = new Map<WorkedPrintSurface, PDFImage>();
  const headings: string[] = [];
  onProgress({ done: snapshots.length, total: snapshots.length + 1, message: "Laying out the worked solutions PDF" });
  for (const p of plan.placements) {
    abortIfNeeded(signal);
    const page = pages[p.page];
    if (p.kind === "heading") { page.drawText(p.text, { x: 24, y: p.y - 11, size: 10, font: bold, color: rgb(.12, .22, .34) }); headings.push(p.text); continue; }
    if (p.kind === "note") { page.drawText(p.text, { x: 24, y: p.y, size: 8.5, font, color: rgb(.35, .25, .1) }); continue; }
    const { surface, scale, keeps } = p, view = surface.view, width = view.width * scale;
    const sourcePage = (await source(surface.pdf)).getPage(view.page - 1);
    const { height: pageHeight } = sourcePage.getSize();
    let image = images.get(surface);
    if (!image && surface.png) { image = await doc.embedPng(surface.png); images.set(surface, image); }
    // Each kept run of rows: the cut's rows inside it, then the working, clipped to the run.
    let printed = 0;
    for (const keep of keeps) {
      const runTop = p.top - printed * scale, runHeight = (keep.to - keep.from) * scale;
      for (const slice of slices({ height: view.height, bands: surface.bands })) {
        const sliceTo = Math.min(slice.to, pageHeight);
        const from = Math.max(keep.from, slice.y), to = Math.min(keep.to, slice.y + sliceTo - slice.from);
        if (to <= from) continue;
        const srcFrom = slice.from + from - slice.y, srcTo = slice.from + to - slice.y;
        const cut = await doc.embedPage(sourcePage, { left: 0, right: view.width, top: pageHeight - srcFrom, bottom: pageHeight - srcTo });
        page.drawPage(cut, { x: 24, y: runTop - (from - keep.from + to - from) * scale, width, height: (to - from) * scale });
      }
      if (image) {
        const full = surfaceHeight(surface) * scale;
        page.pushOperators(pushGraphicsState(), rectangle(24, runTop - runHeight, width, runHeight), clip(), endPath());
        page.drawImage(image, { x: 24, y: runTop + keep.from * scale - full, width, height: full });
        page.pushOperators(popGraphicsState());
      }
      printed += keep.to - keep.from;
    }
  }
  for (const [i, p] of pages.entries()) footer(p, i + 1, font, version);
  abortIfNeeded(signal);
  onProgress({ done: snapshots.length + 1, total: snapshots.length + 1, message: "Saving the worked solutions PDF" });
  const bytes = await doc.save();
  const problems = await auditPaperPdf(bytes, { pages: doc.getPageCount(), widthMm: 210, heightMm: 297, headings, allowImages: true });
  if (problems.length) throw new Error(`The worked solutions failed their print check. ${problems[0]} No incomplete PDF has been produced.`);
  return { pdf: new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" }), headings, missing, pages: plan.pages, reduced: plan.reduced, ...(fitted ? { fitted } : {}) };
}
