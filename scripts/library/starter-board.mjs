// Board copies of a silent starter run (docs/content/RESOURCE-LIBRARY.md "Silent starter runs", Tim 29 Nov 2026).
// A run's print PDF has each starter twice on an A4 sheet (two A5 cards, cut on the dashed line). On the board one
// card fills the screen, so the board copy keeps the top card of each sheet: the same page, cropped, nothing redrawn.
//   node scripts/library/starter-board.mjs <run>_pupil.pdf <run>_board.pdf
import { readFileSync, writeFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';

/** The top half of every page of `bytes`, as a new PDF. */
export async function starterBoard(bytes) {
  const source = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(source, source.getPageIndices());
  for (const page of pages) {
    const { x, y, width, height } = page.getMediaBox();
    if (height < width) throw new Error('A starter run page is portrait A4 with two cards; this page is landscape already.');
    const half = height / 2;
    page.setMediaBox(x, y + half, width, half);
    page.setCropBox(x, y + half, width, half);
    out.addPage(page);
  }
  out.setTitle(source.getTitle() ?? 'Silent starters (board)');
  return out.save();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [from, to] = process.argv.slice(2);
  if (!from || !to) { console.error('Usage: node scripts/library/starter-board.mjs <run>_pupil.pdf <run>_board.pdf'); process.exit(1); }
  writeFileSync(to, await starterBoard(readFileSync(from)));
  console.log(`Wrote ${to}`);
}
