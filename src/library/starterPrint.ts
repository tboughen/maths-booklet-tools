/**
 * Print files for a silent starter run (Tim, 2 Dec 2026), made in the browser from the run's own PDF, where page n holds
 * one starter twice as A5 landscape cards on A4 portrait:
 * - one starter: that page alone, the same starter twice, for a class of 30 from 15 sheets and one cut;
 * - all six: the starters two different ones a sheet (1 and 2, 3 and 4, 5 and 6), with no repeats, so 30 copies with
 *   Collate off and one cut give a pile for each lesson.
 * Both keep true size (no scaling) and carry the cut line exactly halfway down, at 148.5 mm, with a short cut mark at
 * each side edge so the guillotine can follow the paper even if a copier shifts the print.
 * pdf-lib loads only when a teacher asks for one of these files.
 */
import type { PDFDocument, PDFPage } from "pdf-lib";

const MM = 72 / 25.4;
/** The cut marks run 6 mm in from each side edge, outside the 7 mm card margin. */
const MARK = 6 * MM;

async function lib() {
  return import("pdf-lib");
}

/** The dashed cut line across the middle and the solid marks at both edges, exactly halfway down the sheet. */
async function cutMarks(page: PDFPage) {
  const { rgb } = await lib();
  const { width, height } = page.getSize();
  const y = height / 2;
  const grey = rgb(0.45, 0.45, 0.45);
  page.drawLine({ start: { x: MARK, y }, end: { x: width - MARK, y }, thickness: 0.5, color: grey, dashArray: [3, 3] });
  page.drawLine({ start: { x: 0, y }, end: { x: MARK, y }, thickness: 0.75, color: rgb(0, 0, 0) });
  page.drawLine({ start: { x: width - MARK, y }, end: { x: width, y }, thickness: 0.75, color: rgb(0, 0, 0) });
}

async function source(bytes: ArrayBuffer | Uint8Array): Promise<PDFDocument> {
  const { PDFDocument } = await lib();
  return PDFDocument.load(bytes);
}

/** One starter: page `index` (from 0) of the run's PDF on its own, with the edge cut marks added. */
export async function printOne(bytes: ArrayBuffer | Uint8Array, index: number): Promise<Uint8Array> {
  const { PDFDocument } = await lib();
  const from = await source(bytes);
  if (index < 0 || index >= from.getPageCount()) throw new Error("That starter is not in this run's file.");
  const out = await PDFDocument.create();
  const [page] = await out.copyPages(from, [index]);
  out.addPage(page);
  await cutMarks(page);
  return out.save();
}

/**
 * Every starter, two different ones a sheet: the top card of page 1 above the top card of page 2, and so on. An odd
 * last starter has the lower half of its sheet left blank.
 */
export async function printAll(bytes: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const { PDFDocument } = await lib();
  const from = await source(bytes);
  const out = await PDFDocument.create();
  const pages = from.getPages();
  for (let i = 0; i < pages.length; i += 2) {
    const { width, height } = pages[i].getSize();
    const sheet = out.addPage([width, height]);
    for (const [k, y] of [[i, height / 2], [i + 1, 0]] as const) {
      const p = pages[k];
      if (!p) continue;
      const size = p.getSize();
      // The top card of the page: its upper half, from the cut line to the top edge.
      const card = await out.embedPage(p, { left: 0, bottom: size.height / 2, right: size.width, top: size.height });
      sheet.drawPage(card, { x: 0, y, width: size.width, height: size.height / 2 });
    }
    await cutMarks(sheet);
  }
  return out.save();
}

/**
 * Fetches the run's PDF, makes the print file and shows it in `tab`, which the caller opens inside the click (before
 * loading this module) so a pop-up blocker lets it through; the file arrives a moment later. With no tab it downloads.
 */
export async function openPrintFile(tab: Window | null, url: string, make: (bytes: ArrayBuffer) => Promise<Uint8Array>, name: string) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("The run's file could not be loaded. Check your connection and try again.");
    const pdf = await make(await response.arrayBuffer());
    const href = URL.createObjectURL(new Blob([pdf as BlobPart], { type: "application/pdf" }));
    if (tab) tab.location.href = href;
    else { const a = document.createElement("a"); a.href = href; a.download = name; a.click(); }
    window.setTimeout(() => URL.revokeObjectURL(href), 60_000);
  } catch (e) {
    tab?.close();
    throw e;
  }
}
