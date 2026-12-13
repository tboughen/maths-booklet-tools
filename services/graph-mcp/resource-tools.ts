import { withWorked, workedOf } from "../../packages/envelope-core/src/worked";
import type { ContentBlock } from "@modelcontextprotocol/sdk/types.js";
import * as cuboid from "../../packages/cuboid-core/src/index";
import * as line from "../../packages/number-line-core/src/index";
import * as venn from "../../packages/venn-core/src/index";
import * as vi from "../../packages/venn-core/src/interchange";
import * as algebra from "../../packages/algebra-grid-core/src/index";
import * as ai from "../../packages/algebra-grid-core/src/interchange";
import * as bar from "../../packages/bar-model-core/src/versioned";
import * as bi from "../../packages/bar-model-core/src/versioned-interchange";
import * as chart from "../../packages/chart-core/src/index";
import * as chi from "../../packages/chart-core/src/interchange";
import * as tree from "../../packages/probability-tree-core/src/index";
import * as ftree from "../../packages/frequency-tree-core/src/index";
import * as construction from "../../packages/construction-core/src/index";
import * as map from "../../packages/map-core/src/index";
import * as elevations from "../../packages/elevation-core/src/index";
import * as twt from "../../packages/two-way-table-core/src/index";
import * as angles from "../../packages/angle-core/src/index";
import * as area from "../../packages/area-core/src/index";
import * as figures from "../../packages/figure-core/src/index";
import * as solids from "../../packages/solid-core/src/index";
import * as ft from "../../packages/factor-tree-core/src/index";
import * as wm from "../../packages/written-method-core/src/index";
import * as fm from "../../packages/function-machine-core/src/index";
import * as bm from "../../packages/bubble-method-core/src/index";
import * as po from "../../packages/probability-objects-core/src/index";
import * as money from "../../packages/money-core/src/index";
import * as earlyNumber from "../../packages/early-number-core/src/index";
import * as fractions from "../../packages/fraction-core/src/index";
import * as patterns from "../../packages/pattern-core/src/index";
import * as calculator from "../../packages/calculator-core/src/index";
import * as measures from "../../packages/measure-core/src/index";
import * as nets from "../../packages/net-core/src/index";
import * as at from "../../packages/algebra-tile-core/src/index";
import * as ss from "../../packages/sample-space-core/src/index";
import * as triangle from "../../packages/triangle-core/src/index";
import * as tri from "../../packages/triangle-core/src/interchange";
import { renderPortableSvg } from "../../packages/venn-core/src/portable";
import { GraphError } from "../../packages/graph-core/src/interchange";
import { printRasterSize } from "../../packages/graph-core/src/png-bytes";
import { FAMILIES } from "../../packages/diagram-core/src/registry";
import { prepareDiagram, type DiagramSource } from "./diagram-source";
import type { RasterQueue } from "./raster";
import type { TrafficLimits } from "./limits";
import type { ResourceDownloads } from "./resource-downloads";
import type { DownloadFormat } from "./downloads";
import { PRINT_INSTRUCTIONS } from "./placement";
import { tidySvgRoot } from "../../packages/envelope-core/src/svg-root";

/** Families served by the shared /resource/download route and this result builder. */
export const RESOURCE_KINDS = ["cuboids", "number-line", "venn", "algebra-grid", "bar-model", "charts", "probability-tree", "frequency-tree", "two-way-table", "sample-space", "factor-tree", "function-machine", "bubble-method", "probability-objects", "money", "early-number", "fraction-shapes", "patterns", "calculator-display", "measures", "algebra-tiles", "nets", "written-method", "triangle", "construction", "map", "elevations", "angles", "area", "figures", "solids"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];
export type NewSource = Extract<DiagramSource, { kind: ResourceKind }>;
export const isResourceSource = (source: DiagramSource): source is NewSource =>
  (RESOURCE_KINDS as readonly string[]).includes(source.kind);

const viewOf = (source: NewSource) => ("outputView" in source ? source.outputView : undefined) ?? "pupil";

export function warningsOf(source: NewSource): string[] {
  switch (source.kind) {
    case "triangle": return [...triangle.warnings(source.envelope), ...triangle.measureNotes(source.envelope)];
    case "probability-tree": return tree.warnings(source.envelope);
    case "frequency-tree": return ftree.warnings(source.envelope);
    case "construction": return construction.warnings(source.envelope);
    case "map": return map.warnings(source.envelope);
    case "elevations": return elevations.warnings(source.envelope);
    case "two-way-table": return twt.warnings(source.envelope);
    case "angles": return angles.warnings(source.envelope);
    case "area": return area.warnings(source.envelope);
    case "figures": return figures.warnings(source.envelope);
    case "solids": return solids.warnings(source.envelope);
    case "factor-tree": return ft.warnings(source.envelope);
    case "written-method": return wm.warnings(source.envelope);
    case "function-machine": return fm.warnings(source.envelope);
    case "bubble-method": return bm.warnings(source.envelope);
    case "probability-objects": return po.warnings(source.envelope);
    case "money": return money.warnings(source.envelope);
    case "early-number": return earlyNumber.warnings(source.envelope);
    case "fraction-shapes": return fractions.warnings(source.envelope);
    case "patterns": return patterns.warnings(source.envelope);
    case "calculator-display": return calculator.warnings(source.envelope);
    case "measures": return measures.warnings(source.envelope);
    case "nets": return nets.warnings(source.envelope);
    case "algebra-tiles": return at.warnings(source.envelope);
    case "sample-space": return ss.warnings(source.envelope);
    case "charts": return [...chart.layout(source.envelope).notes];
    case "bar-model": return bar.warnings(source.envelope);
    case "algebra-grid": return algebra.warnings(source.envelope);
    case "cuboids": return source.envelope.document.shapes.flatMap((s) => cuboid.warnings(s));
    case "number-line": return line.warnings(source.envelope);
    case "venn": return venn.warnings(source.envelope);
  }
}
function editorLinkOf(source: NewSource, base: string): string | null {
  switch (source.kind) {
    case "triangle": return tri.editorLink(source.envelope, base);
    case "probability-tree": return tree.editorLink(source.envelope, base);
    case "frequency-tree": return ftree.editorLink(source.envelope, base);
    case "construction": return construction.editorLink(source.envelope, base);
    case "map": return map.editorLink(source.envelope, base);
    case "elevations": return elevations.editorLink(source.envelope, base);
    case "two-way-table": return twt.editorLink(source.envelope, base);
    case "angles": return angles.editorLink(source.envelope, base);
    case "area": return area.editorLink(source.envelope, base);
    case "figures": return figures.editorLink(source.envelope, base);
    case "solids": return solids.editorLink(source.envelope, base);
    case "factor-tree": return ft.editorLink(source.envelope, base);
    case "written-method": return wm.editorLink(source.envelope, base);
    case "function-machine": return fm.editorLink(source.envelope, base);
    case "bubble-method": return bm.editorLink(source.envelope, base);
    case "probability-objects": return po.editorLink(source.envelope, base);
    case "money": return money.editorLink(source.envelope, base);
    case "early-number": return earlyNumber.editorLink(source.envelope, base);
    case "fraction-shapes": return fractions.editorLink(source.envelope, base);
    case "patterns": return patterns.editorLink(source.envelope, base);
    case "calculator-display": return calculator.editorLink(source.envelope, base);
    case "measures": return measures.editorLink(source.envelope, base);
    case "nets": return nets.editorLink(source.envelope, base);
    case "algebra-tiles": return at.editorLink(source.envelope, base);
    case "sample-space": return ss.editorLink(source.envelope, base);
    case "charts": return chi.editorLink(source.envelope, base);
    case "bar-model": try { return bi.editorLink(source.envelope, base); } catch { return null; }
    case "algebra-grid": return ai.editorLink(source.envelope, base);
    case "cuboids": return cuboid.editorLink(source.envelope, base);
    case "number-line": return line.editorLink(source.envelope, base);
    case "venn": return vi.editorLink(source.envelope, base);
  }
}
/** Longest editor link a chat client handles reliably for each family's link format. */
const editorLimit = (source: NewSource) =>
  source.kind === "venn" || source.kind === "triangle" || source.kind === "charts" || source.kind === "probability-tree" || source.kind === "frequency-tree" || source.kind === "construction" || source.kind === "map" || source.kind === "elevations" || source.kind === "two-way-table" || source.kind === "factor-tree" || source.kind === "function-machine" || source.kind === "bubble-method" || source.kind === "probability-objects" || source.kind === "money" || source.kind === "early-number" || source.kind === "fraction-shapes" || source.kind === "patterns" || source.kind === "calculator-display" || source.kind === "measures" || source.kind === "nets" || source.kind === "written-method" || source.kind === "algebra-tiles" || source.kind === "sample-space" || source.kind === "angles" || source.kind === "area" || source.kind === "figures" || source.kind === "solids" ? 16_000 : 7500;
/** Families whose editable files can hold answers hidden from the pupil artwork. */
const HIDDEN_ANSWER_KINDS: readonly ResourceKind[] = ["venn", "algebra-grid", "bar-model", "charts", "probability-tree", "frequency-tree", "two-way-table", "sample-space", "factor-tree", "function-machine", "bubble-method", "probability-objects", "money", "early-number", "fraction-shapes", "patterns", "calculator-display", "measures", "nets", "written-method", "algebra-tiles", "triangle", "construction", "map", "elevations", "angles", "area", "figures", "solids"];

export function resourceTools(
  raster: RasterQueue,
  downloads: ResourceDownloads,
  limits: TrafficLimits,
  editorBase: string,
) {
  /** The artwork for the requested view; cuboids use the measured crop, Venn SVG files outline text. */
  function artwork(source: NewSource, info: Awaited<ReturnType<typeof prepareDiagram>>, format: DownloadFormat | "preview") {
    if (source.kind === "cuboids") return info.crop!.svg;
    if (source.kind === "venn" && format === "svg") {
      const svg = renderPortableSvg(venn.forView(source.envelope, viewOf(source), true));
      return viewOf(source) === "answer" ? withWorked(svg, workedOf(source.envelope)) : svg;
    }
    return FAMILIES[source.kind].svg(source.envelope, viewOf(source));
  }
  async function artifacts(source: NewSource, format: DownloadFormat, signal?: AbortSignal) {
    if (format === "json")
      return { body: Buffer.from(JSON.stringify(source.envelope, null, 2)), type: "application/json" };
    const info = await prepareDiagram(source, raster, signal);
    const { width: w, height: h } = info.physicalSizeCm;
    const size = format === "png" ? printRasterSize(w, h) : { width: 1200, height: Math.max(1, Math.round((1200 * h) / w)) };
    const r = await raster.render(artwork(source, info, format), size.width, size.height, format === "png", format === "svg", signal, source.kind);
    return { body: Buffer.from(format === "svg" ? tidySvgRoot(r.svg!) : r.png!), type: format === "svg" ? "image/svg+xml" : "image/png" };
  }
  async function result(source: NewSource, signal: AbortSignal) {
    const info = await prepareDiagram(source, raster, signal);
    const print = await artifacts(source, "png", signal);
    const { width: w, height: h } = info.physicalSizeCm;
    const width = Math.min(1200, Math.floor(Math.sqrt((2_000_000 * w) / h))),
      height = Math.max(1, Math.round((width * h) / w));
    const preview = await raster.render(artwork(source, info, "preview"), width, height, false, false, signal, source.kind);
    const hash = await FAMILIES[source.kind].hash(source.envelope);
    const warnings = warningsOf(source);
    const content: ContentBlock[] = [{ type: "image", mimeType: "image/png", data: Buffer.from(preview.png!).toString("base64") }];
    const links: Partial<Record<DownloadFormat, { url: string; expiresAt: string }>> = {};
    for (const format of ["svg", "png", "json"] as const) {
      try {
        links[format] = downloads.link(source, format);
      } catch (error) {
        if (!(error instanceof GraphError) || error.code !== "size_limit") throw error;
        const file = format === "png" ? print : await artifacts(source, format, signal);
        const blob = format === "png" ? file.body.toString("base64") : undefined;
        limits.output(blob ? Buffer.byteLength(blob) : file.body.length);
        content.push({
          type: "resource",
          resource: { uri: `mathsdock-${source.kind}://${hash}/source.${format}`, mimeType: file.type, ...(blob ? { blob } : { text: file.body.toString("utf8") }) },
        });
        warnings.push(`${format.toUpperCase()} is included as file content because its link is too long.`);
      }
    }
    let editorUrl = editorLinkOf(source, editorBase);
    if (editorUrl && editorUrl.length > editorLimit(source)) editorUrl = null;
    if (!editorUrl) warnings.push("Open the editable JSON file rather than an editor link for this resource.");
    if (HIDDEN_ANSWER_KINDS.includes(source.kind))
      warnings.push("Editable JSON and editor links retain the pupil document and may contain hidden answers.");
    limits.output(preview.png!.byteLength);
    return {
      structuredContent: {
        envelope: source.envelope,
        contentHash: hash,
        rendererVersion: source.envelope.rendererVersion,
        warnings,
        downloads: links,
        editorUrl,
        physicalSizeCm: info.physicalSizeCm,
        printGuidance: info.printGuidance,
        printRaster: printRasterSize(w, h),
        printDpi: 600 as const,
        printVerified: true as const,
        ...(FAMILIES[source.kind].answerView ? { outputView: viewOf(source) } : {}),
        ...(source.kind === "triangle" ? { calculationContexts: tri.contexts(source.envelope) } : {}),
        ...(source.kind === "venn" ? { activeRegions: venn.activeMasks(source.envelope) } : {}),
      },
      content: [...content, { type: "text" as const, text: PRINT_INSTRUCTIONS }],
    };
  }
  return { result, artifacts };
}
