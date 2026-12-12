import { PDFDocument, StandardFonts, PrintScaling, degrees, rgb, type PDFFont, type PDFPage, type PDFEmbeddedPage } from "pdf-lib";
import { resolveBankAssetUrl } from "../bank/assetUrl";
import { A4, BOTTOM, CARD_PAD, MARGIN, WIDTH, blockHeading, cardHeading, layoutPack, stagesOf, workedSides, type Placement } from "./layout";
import { packStyle, type ClassPlan, type Pack, type Settings } from "./types";

const NAVY = rgb(27 / 255, 58 / 255, 92 / 255), PALE = rgb(223 / 255, 233 / 255, 245 / 255), INK = rgb(20 / 255, 32 / 255, 46 / 255), GREY = rgb(.35, .4, .46), WHITE = rgb(1, 1, 1);

const text = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[–—]/g, "-").replace(/[^\x20-\x7E]/g, " ");
async function identifier(page: PDFPage, value: string, font: PDFFont, doc: PDFDocument) {
  const label = `Student: ${value}`;
  try {
    font.encodeText(label);
    const size = Math.min(12, WIDTH / Math.max(1, font.widthOfTextAtSize(label, 1)));
    if (size >= 7) { page.drawText(label, { x: MARGIN, y: A4.height - 30, size, font }); return; }
  } catch { /* Preserve non-WinAnsi identifiers through a local image. */ }
  const canvas = document.createElement("canvas"); canvas.width = Math.ceil(WIDTH * 3); canvas.height = 54;
  const context = canvas.getContext("2d"); if (!context) throw new Error("This browser could not render the student identifier.");
  context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#18283c"; context.font = "36px sans-serif"; context.fillText(label, 0, 39, canvas.width);
  const png = await doc.embedPng(canvas.toDataURL("image/png")); page.drawImage(png, { x: MARGIN, y: A4.height - 35, width: WIDTH, height: 18 });
}

export async function exportClass(plan: ClassPlan, settings: Settings, version: string, progress: (message: string) => void, signal?: AbortSignal): Promise<Blob> {
  const cancelled = () => { if (signal?.aborted) throw new DOMException("Generation cancelled.", "AbortError"); };
  const doc = await PDFDocument.create(); const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle("MathsDock assessment follow-up"); doc.setCreator("MathsDock"); doc.setLanguage("en-GB");
  doc.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);
  const sources = new Map<string, Promise<PDFDocument>>();
  const artwork = new Map<string, PDFEmbeddedPage>(), answers = new Map<string, PDFEmbeddedPage>();
  const load = (path: string) => {
    let source = sources.get(path);
    if (!source) {
      source = fetch(resolveBankAssetUrl(path, import.meta.env.BASE_URL, import.meta.env.VITE_BANK_ASSET_ORIGIN), { signal }).then(async response => {
        if (!response.ok) throw new Error("A question or scheme could not be loaded. No incomplete class PDF has been produced.");
        return PDFDocument.load(await response.arrayBuffer());
      }); sources.set(path, source);
    }
    return source;
  };
  for (const [pupilIndex, pack] of plan.packs.entries()) {
    cancelled(); progress(`Preparing pack ${pupilIndex + 1} of ${plan.packs.length}`);
    const style = packStyle(settings);
    const layout = layoutPack(pack.entries, settings.pageLimit, style);
    if (!layout.valid) throw new Error("A pack exceeds its layout limit. Generate the selections again.");
    const pages: PDFPage[] = [];
    const marks = pack.entries.reduce((n, entry) => n + entry.question.marks, 0);
    for (let p = 0; p < layout.pages; p++) {
      const page = doc.addPage([A4.width, A4.height]); pages.push(page);
      if (style.booklet && layout.placements.some(x => x.page === p && x.kind === "worked")) { /* a full side of worked solutions */ }
      else if (style.booklet) {
        if (p > 0) bookletHeader(page, pack, plan, layout.placements, p, font, bold);
        page.drawText(`Page ${p + 1}`, { x: A4.width / 2 - bold.widthOfTextAtSize(`Page ${p + 1}`, 9) / 2, y: 15, size: 9, font: bold, color: NAVY });
        page.drawText(text(version), { x: MARGIN, y: 15, size: 6, font, color: GREY });
      } else {
        await identifier(page, pack.pupil.identifier, bold, doc);
        page.drawText(`Assessment follow-up | Year ${pack.profile.year} | ${pack.profile.tier === "H" ? "Higher" : "Foundation"} | ${marks} marks`, { x: MARGIN, y: A4.height - 48, size: 10, font });
        if (plan.assessmentName) page.drawText(text(plan.assessmentName), { x: MARGIN, y: A4.height - 64, size: 9, font });
        page.drawText(`Page ${p + 1} of ${layout.pages} | ${text(version)}`, { x: MARGIN, y: 15, size: 8, font, color: rgb(.35, .4, .46) });
      }
      if (p >= layout.usedPages) page.drawText("Space retained for this student. The next pack starts on a new page.", { x: MARGIN, y: A4.height - 100, size: 9, font });
    }
    if (!pack.entries.length) pages[0].drawText("No suitable complete question and scheme fit the chosen limits.", { x: MARGIN, y: A4.height - 100, size: 10, font });
    const stages = stagesOf(pack.entries), titleOf = (code: string) => text(plan.topicTitles?.[code] || `Sparx ${code}`);
    let worked: PDFEmbeddedPage[] | undefined;
    for (const placement of layout.placements) {
      cancelled();
      const page = pages[placement.page], entry = pack.entries[placement.entry], top = A4.height - placement.y;
      if (placement.kind === "cover") { drawCover(page, top, placement.height, pack, plan, stages, titleOf, font, bold); continue; }
      if (placement.kind === "stage" || placement.kind === "end") {
        const n = placement.stage! + 1, stage = stages[placement.stage!];
        if (placement.kind === "stage") {
          page.drawRectangle({ x: MARGIN, y: top - placement.height + 4, width: WIDTH, height: placement.height - 6, color: PALE });
          page.drawRectangle({ x: MARGIN, y: top - placement.height + 4, width: 20, height: placement.height - 6, color: NAVY });
          page.drawText(String(n), { x: MARGIN + 10 - bold.widthOfTextAtSize(String(n), 12) / 2, y: top - placement.height + 11, size: 12, font: bold, color: WHITE });
          page.drawText(`Stage ${n}: ${titleOf(stage.code)}`, { x: MARGIN + 28, y: top - placement.height + 11, size: 11, font: bold, color: NAVY });
          page.drawText("START", { x: A4.width - MARGIN - 8 - bold.widthOfTextAtSize("START", 10), y: top - placement.height + 11, size: 10, font: bold, color: NAVY });
        } else {
          page.drawRectangle({ x: MARGIN, y: top - placement.height + 4, width: WIDTH, height: placement.height - 6, color: NAVY });
          page.drawText(`End of stage ${n}`, { x: MARGIN + 8, y: top - placement.height + 9, size: 9.5, font: bold, color: WHITE });
          page.drawText("STOP", { x: A4.width - MARGIN - 8 - bold.widthOfTextAtSize("STOP", 9.5), y: top - placement.height + 9, size: 9.5, font: bold, color: WHITE });
        }
        continue;
      }
      if (placement.kind === "check") {
        page.drawRectangle({ x: MARGIN, y: top - placement.height + 4, width: WIDTH, height: placement.height - 6, borderColor: NAVY, borderWidth: .8 });
        page.drawText("Check yourself. Tick each skill you can now do on your own.", { x: MARGIN + 10, y: top - 18, size: 10, font: bold, color: NAVY });
        stages.forEach((stage, i) => {
          const y = top - 36 - i * 16;
          page.drawRectangle({ x: MARGIN + 12, y: y - 1, width: 9, height: 9, borderColor: NAVY, borderWidth: .8 });
          page.drawText(`Stage ${i + 1}: ${titleOf(stage.code)}`, { x: MARGIN + 28, y, size: 9.5, font, color: INK });
        });
        continue;
      }
      if (placement.kind === "worked") {
        worked ??= await workedPages(pack, settings, version, doc, signal);
        drawWorkedSide(page, worked, placement.assetPage, font, bold);
        continue;
      }
      if (style.booklet && (placement.kind === "question" || placement.kind === "working")) {
        // Each question sits on a card: the frame runs round its heading, artwork and working space.
        page.drawRectangle({ x: MARGIN, y: top - placement.height + 3, width: WIDTH, height: placement.height - 5, borderColor: NAVY, borderWidth: .9 });
      }
      if (placement.kind === "working") {
        page.drawText(`Working space - practice ${placement.entry + 1}`, { x: MARGIN + (style.booklet ? CARD_PAD : 0), y: top - 12, size: 8, font });
        for (let dy = 28; dy < placement.height - 5; dy += 20) page.drawLine({ start: { x: MARGIN, y: top - dy }, end: { x: A4.width - MARGIN, y: top - dy }, color: rgb(.8, .84, .88), thickness: .4 });
        continue;
      }
      const source = await load(placement.path);
      const sourcePage = source.getPage(placement.assetPage);
      if (!sourcePage || Math.abs(sourcePage.getWidth() - placement.width) > 1 || Math.abs(sourcePage.getHeight() * placement.scale - placement.artworkHeight) > 1) throw new Error("Question dimensions differ from the reviewed catalogue. No incomplete class PDF has been produced.");
      const artworkKey = `${placement.path}#${placement.assetPage}`;
      let embedded = artwork.get(artworkKey);
      if (!embedded) { embedded = await doc.embedPage(sourcePage); artwork.set(artworkKey, embedded); }
      if (placement.kind === "question" && style.booklet) {
        const label = String(placement.entry + 1);
        page.drawRectangle({ x: MARGIN + CARD_PAD, y: top - 22, width: 16, height: 14, color: NAVY });
        page.drawText(label, { x: MARGIN + CARD_PAD + 8 - bold.widthOfTextAtSize(label, 9.5) / 2, y: top - 18, size: 9.5, font: bold, color: WHITE });
        let y = top - 18;
        for (const line of cardHeading(entry, placement.entry, placement.assetPage)) { page.drawText(text(line.text), { x: MARGIN + CARD_PAD + 22, y, font: line.bold ? bold : font, size: line.size, color: line.bold ? NAVY : GREY }); y -= line.size + 2; }
        page.drawPage(embedded, { x: MARGIN + CARD_PAD, y: top - placement.height + 10, width: placement.width * placement.scale, height: placement.artworkHeight });
      } else if (placement.kind === "question") {
        let y = top - 10;
        for (const line of blockHeading(entry, placement.entry, placement.assetPage, false)) { page.drawText(text(line.text), { x: MARGIN, y, font: line.bold ? bold : font, size: line.size }); y -= line.size + 2; }
        page.drawPage(embedded, { x: MARGIN, y: top - placement.height + 8, width: placement.width * placement.scale, height: placement.artworkHeight });
      } else {
        // Rotate the whole block, including its reference, rather than artwork alone.
        const heading = blockHeading(entry, placement.entry, placement.assetPage, true);
        const answerKey = JSON.stringify([artworkKey, placement.height, heading]);
        let inverted = answers.get(answerKey);
        if (!inverted) {
          const block = doc.addPage([WIDTH, placement.height]);
          let y = placement.height - 10;
          for (const line of heading) { block.drawText(text(line.text), { x: 0, y, font: line.bold ? bold : font, size: line.size }); y -= line.size + 2; }
          block.drawPage(embedded, { x: (WIDTH - placement.width * placement.scale) / 2, y: 5, width: placement.width * placement.scale, height: placement.artworkHeight });
          inverted = await doc.embedPage(block); answers.set(answerKey, inverted);
          doc.removePage(doc.getPageCount() - 1);
        }
        page.drawPage(inverted, { x: A4.width - MARGIN, y: top, width: WIDTH, height: placement.height, rotate: degrees(180) });
      }
      if (top - placement.height < BOTTOM - .01) throw new Error("The pack failed its page-boundary check.");
    }
  }
  cancelled(); progress("Saving the class PDF");
  const bytes = await doc.save(); cancelled(); return new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" });
}

function bookletHeader(page: PDFPage, pack: Pack, plan: ClassPlan, placements: Placement[], p: number, font: PDFFont, bold: PDFFont) {
  const label = text(`${pack.pupil.identifier} | ${plan.assessmentName ? `${plan.assessmentName} follow-up` : "Assessment follow-up"}`);
  page.drawText(label, { x: MARGIN, y: A4.height - 37, size: 10, font: bold, color: NAVY });
  // Stage squares: every stage, the stages on this side in navy.
  const stages = stagesOf(pack.entries).length, here = new Set(placements.filter(x => x.page === p && x.stage !== undefined).map(x => x.stage!));
  for (let i = stages - 1, x = A4.width - MARGIN - 18; i >= 0; i--, x -= 22) {
    page.drawRectangle({ x, y: A4.height - 42, width: 18, height: 18, color: here.has(i) ? NAVY : PALE });
    page.drawText(String(i + 1), { x: x + 9 - bold.widthOfTextAtSize(String(i + 1), 10) / 2, y: A4.height - 37, size: 10, font: bold, color: here.has(i) ? WHITE : NAVY });
  }
  void font;
}
function drawCover(page: PDFPage, top: number, height: number, pack: Pack, plan: ClassPlan, stages: ReturnType<typeof stagesOf>, titleOf: (code: string) => string, font: PDFFont, bold: PDFFont) {
  const bottom = top - height + 6;
  page.drawRectangle({ x: MARGIN, y: bottom, width: WIDTH, height: height - 6, color: NAVY });
  page.drawText("FOLLOW-UP BOOKLET", { x: MARGIN + 14, y: top - 22, size: 9, font: bold, color: rgb(.75, .83, .92) });
  page.drawText(text(plan.assessmentName || "Assessment follow-up"), { x: MARGIN + 14, y: top - 42, size: 17, font: bold, color: WHITE });
  const scored = Object.values(pack.pupil.scores).filter((v): v is number => v !== null && v !== undefined);
  const mark = pack.fallback || !scored.length ? "Class set" : `Your mark: ${scored.reduce((a, b) => a + b, 0)}${plan.maxMarks ? ` out of ${plan.maxMarks}` : ""}`;
  page.drawText(text(`${pack.pupil.identifier} | ${mark}`), { x: MARGIN + 14, y: top - 60, size: 10.5, font: bold, color: WHITE });
  page.drawText(pack.fallback ? "Work through each stage in order." : "Your stages are the skills where you lost the most marks. Work through them in order.", { x: MARGIN + 14, y: top - 75, size: 9, font, color: rgb(.86, .9, .95) });
  stages.forEach((stage, i) => {
    const y = top - 94 - i * 15;
    page.drawRectangle({ x: MARGIN + 14, y: y - 3, width: 12, height: 12, color: WHITE });
    page.drawText(String(i + 1), { x: MARGIN + 20 - bold.widthOfTextAtSize(String(i + 1), 8.5) / 2, y: y, size: 8.5, font: bold, color: NAVY });
    const from = stage.references.length && !pack.fallback ? ` (${stage.references.join(", ")} on your paper)` : "";
    page.drawText(text(`${titleOf(stage.code)}${from}`), { x: MARGIN + 34, y, size: 9.5, font, color: WHITE });
  });
}
/** The pupil's worked solutions, fitted on four A4 pages per reserved side. */
async function workedPages(pack: Pack, settings: Settings, version: string, doc: PDFDocument, signal?: AbortSignal): Promise<PDFEmbeddedPage[]> {
  const sides = workedSides(pack.entries);
  let result;
  // Loaded only when worked solutions are asked for: the renderer needs a browser.
  const { makeWorkedPdf } = await import("../bank/workedExport");
  try { result = await makeWorkedPdf(pack.entries.map(e => e.question), version, () => undefined, signal, { fitSides: sides * 4 }); }
  catch (error) { if ((error as Error).name === "AbortError") throw error; throw new Error(`${pack.pupil.identifier}: ${(error as Error).message} Choose more pages per student or mark schemes.`); }
  const source = await PDFDocument.load(await result.pdf.arrayBuffer());
  void settings;
  return doc.embedPages(source.getPages());
}
/** Four worked pages on one side at half size, upside down like the mark schemes, first page top left when turned. */
function drawWorkedSide(page: PDFPage, worked: PDFEmbeddedPage[], side: number, font: PDFFont, bold: PDFFont) {
  const w = A4.width / 2, h = A4.height / 2;
  for (let k = 0; k < 4; k++) {
    const source = worked[side * 4 + k]; if (!source) break;
    const col = k % 2, row = Math.floor(k / 2);
    // Turned page: reader's (col,row) is the page's (1-col,1-row); rotating 180 draws from the cell's top-right.
    const x = (1 - col) * w, y = row * h;
    page.drawPage(source, { x: x + w, y: y + h, width: w, height: h, rotate: degrees(180) });
  }
  if (side === 0) page.drawText("Worked solutions (turn the page upside down)", { x: A4.width - MARGIN, y: 20, size: 8, font: bold, rotate: degrees(180), color: NAVY });
  void font;
}
