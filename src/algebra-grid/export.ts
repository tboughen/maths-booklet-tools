import {
  canonical,
  exportIssue,
  layout,
  renderSvg,
  type Envelope,
} from "../../packages/algebra-grid-core/src";
import { embedPortableFonts } from "../export/portable";
import { svgToPng } from "../export/png";
import {
  printRasterSize,
  verifyPrintBytes,
} from "../../packages/graph-core/src/png-bytes";
import {
  blobToDataUrl,
  copyWordSizedHtml,
  downloadBlob,
  svgAlt,
} from "../export/clipboard";
import { downloadName } from "../export/filenames";
import { svgPdf } from "../export/diagram-pdf";
import { answerArt, copySizeCm } from "../export/worked";
import { downloadBothCopies } from "../export/bothCopies";
/** The pupil copy, or with `answers` the answers copy: hidden values in red, and any worked notes. */
export async function prepareImage(e: Envelope, answers = false) {
  const issue = exportIssue(e);
  if (issue) throw Error(issue);
  const g = layout(e),
    svg = await embedPortableFonts(answerArt(renderSvg(e, answers), e, answers));
  return { svg, ...copySizeCm(svg, g.width / 10, g.height / 10) };
}
export async function printPng(e: Envelope, answers = false) {
  const g = await prepareImage(e, answers),
    png = await svgToPng(g.svg, g.width, g.height),
    size = printRasterSize(g.width, g.height);
  verifyPrintBytes(
    new Uint8Array(await png.arrayBuffer()),
    size.width,
    size.height,
  );
  return png;
}
export async function downloadImage(e: Envelope, format: "svg" | "png" | "pdf", answers = false) {
  downloadBlob(
    format === "pdf"
      ? await svgPdf((await prepareImage(e, answers)).svg)
      : format === "png"
      ? await printPng(e, answers)
      : new Blob([(await prepareImage(e, answers)).svg], {
          type: "image/svg+xml;charset=utf-8",
        }),
    downloadName("expanding-factorising", format, { resource: e, answers }),
  );
}
/** Pupil and answers copies in one ZIP (U28); the editor's view is not used. */
export const downloadBoth = (e: Envelope) =>
  downloadBothCopies("expanding-factorising", e, async (view) => {
    const answers = view === "answer";
    return { svg: (await prepareImage(e, answers)).svg, png: await printPng(e, answers) };
  });
export function downloadEditable(e: Envelope) {
  downloadBlob(
    new Blob([canonical(e)], { type: "application/json" }),
    downloadName("expanding-factorising", "json", { resource: e }),
  );
}
export async function copyWord(e: Envelope, answers = false) {
  const g = await prepareImage(e, answers),
    url = await blobToDataUrl(await printPng(e, answers));
  if (
    !copyWordSizedHtml(
      `<img src="${url}" width="${g.width}cm" height="${g.height}cm" style="width:${g.width}cm;height:${g.height}cm" alt="${svgAlt(g.svg, "Algebra multiplication grid")}">`,
    )
  )
    throw Error(
      "The browser blocked copying. Download PNG (600 ppi) and insert it into Word instead.",
    );
}
