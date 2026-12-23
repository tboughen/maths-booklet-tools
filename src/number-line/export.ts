import { validate, metrics, renderSvg, describe, type Envelope } from "../../packages/number-line-core/src";
import { embedPortableFonts } from "../export/portable";
import { svgToPng } from "../export/png";
import { verifyPrintBytes, printRasterSize } from "../../packages/graph-core/src/png-bytes";
import { downloadBlob, copyWordSizedHtml, blobToDataUrl } from "../export/clipboard";
import { downloadName } from "../export/filenames";
import { svgPdf } from "../export/diagram-pdf";
import { downloadBothCopies } from "../export/bothCopies";
export async function printPng(e: Envelope, answers = false) { const v = validate(e), m = metrics(v.document); const png = await svgToPng(await embedPortableFonts(renderSvg(v, answers)), m.widthCm, m.heightCm); const s = printRasterSize(m.widthCm, m.heightCm); verifyPrintBytes(new Uint8Array(await png.arrayBuffer()), s.width, s.height); return png; }
export async function downloadImage(e: Envelope, format: "png" | "svg" | "pdf", answers = false) { const blob = format === "pdf" ? await svgPdf(renderSvg(e, answers)) : format === "png" ? await printPng(e, answers) : new Blob([await embedPortableFonts(renderSvg(e, answers))], { type: "image/svg+xml" }); downloadBlob(blob, downloadName("number-line", format, { resource: e, answers })); }
/** Pupil and answers copies in one ZIP (U28); the answers copy prints answer-line values in red. */
export const downloadBoth = (e: Envelope) =>
  downloadBothCopies("number-line", e, async (view) => {
    const answers = view === "answer";
    return { svg: await embedPortableFonts(renderSvg(e, answers)), png: await printPng(e, answers) };
  });
export async function copyWord(e: Envelope, answers = false) { const m = metrics(e.document), url = await blobToDataUrl(await printPng(e, answers)), alt = describe(e).replaceAll("&", "&amp;").replaceAll('"', "&quot;"); if (!copyWordSizedHtml(`<img src="${url}" width="${m.widthCm}cm" height="${m.heightCm}cm" style="width:${m.widthCm}cm;height:${m.heightCm}cm" alt="${alt}">`))
    throw Error("Copying was blocked. Download PNG (600 ppi) and insert it into Word."); }
