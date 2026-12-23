import {
  apply,
  validate,
  metrics,
  renderSvg,
  canonical,
  tableDomain,
  type ValueEnvelope,
} from "../../packages/value-graph-core/src/interchange";
import { downloadBothCopies } from "../export/bothCopies";
import { embedPortableFonts } from "../export/portable";
import { svgToPng } from "../export/png";
import {
  printRasterSize,
  verifyPrintBytes,
} from "../../packages/graph-core/src/png-bytes";
import {
  downloadBlob,
  blobToDataUrl,
  copyWordSizedHtml,
  svgAlt,
} from "../export/clipboard";
import { downloadName } from "../export/filenames";
import { svgPdf } from "../export/diagram-pdf";
export async function printPng(e: ValueEnvelope) {
  const valid = validate(e),
    m = metrics(valid),
    svg = await embedPortableFonts(renderSvg(valid)),
    blob = await svgToPng(svg, m.widthCm, m.heightCm),
    size = printRasterSize(m.widthCm, m.heightCm);
  verifyPrintBytes(
    new Uint8Array(await blob.arrayBuffer()),
    size.width,
    size.height,
  );
  return blob;
}
export async function download(
  e: ValueEnvelope,
  format: "svg" | "png" | "pdf" | "json",
  answers = false,
) {
  const valid = validate(e);
  const blob =
    format === "pdf"
      ? await svgPdf(renderSvg(valid))
      : format === "png"
      ? await printPng(valid)
      : format === "svg"
        ? new Blob([await embedPortableFonts(renderSvg(valid))], {
            type: "image/svg+xml",
          })
        : new Blob([canonical(valid)], { type: "application/json" });
  downloadBlob(blob, downloadName("value-table-graph", format, { resource: valid, answers }));
}
export async function copyForWord(e: ValueEnvelope) {
  const m = metrics(e),
    png = await printPng(e),
    url = await blobToDataUrl(png);
  if (
    !copyWordSizedHtml(
      `<img src="${url}" width="${m.widthCm}cm" height="${m.heightCm}cm" style="width:${m.widthCm}cm;height:${m.heightCm}cm" alt="${svgAlt(renderSvg(validate(e)), "Table of values and graph")}">`,
    )
  )
    throw Error(
      "The browser blocked copying. Download PNG (600 ppi) and insert it into Word.",
    );
}

/**
 * The answers copy (ALG-03): every pupil-space y value (blank or answer line) worked out from the equation, the
 * table plotted and the curve drawn. Given values are kept as typed. It is made for Show answers and the answers
 * downloads only, never saved, so the pupil table keeps its blanks. Null when the equation cannot be worked out.
 */
export function workedVersion(e: ValueEnvelope): ValueEnvelope | null {
  const d = e.document,
    spaces = d.columns.filter((c) => c.y.kind !== "value").map((c) => c.id),
    ids = d.columns.map((c) => c.id);
  try {
    return apply(e, [
      ...(spaces.length ? [{ op: "calculate_cells" as const, columnIds: spaces, overwrite: false }] : []),
      { op: "plot_series", id: "points", source: "table", columnIds: ids, connection: "none" },
      { op: "set_curve", curve: { id: "quadratic", equation: d.equation, ...tableDomain(d.columns) } },
    ]);
  } catch {
    return null;
  }
}
/** Pupil and answers copies in one ZIP (U28). */
export const downloadBoth = (e: ValueEnvelope) =>
  downloadBothCopies("value-table-graph", e, async (view) => {
    const copy = view === "answer" ? (workedVersion(e) ?? e) : e;
    return { svg: await embedPortableFonts(renderSvg(validate(copy))), png: await printPng(copy) };
  });
