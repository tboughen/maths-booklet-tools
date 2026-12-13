import { Resvg } from "@resvg/resvg-js";
import { join } from "node:path";
import { packArchive } from "./archive";
import { GraphError } from "../../packages/graph-core/src/interchange";
import {
  setDensityBytes,
  verifyPrintBytes,
} from "../../packages/graph-core/src/png-bytes";
/** Written into each Word file's properties, so a printed copy can be traced to the renderer. */
const WORD_VERSION = "MathsDock worksheet renderer, Word output 1";
process.once(
  "message",
  (job: {
    svg: string;
    width: number;
    height: number;
    print: boolean;
    outlined: boolean;
    fontRoot: string;
    artifactKind?: "graph" | "ratio-table" | "value-graph" | "cuboids" | "number-line" | "venn" | "algebra-grid" | "bar-model" | "charts" | "probability-tree" | "frequency-tree" | "two-way-table" | "factor-tree" | "function-machine" | "bubble-method" | "probability-objects" | "money" | "early-number" | "fraction-shapes" | "patterns" | "calculator-display" | "measures" | "algebra-tiles" | "nets" | "written-method" | "sample-space" | "triangle" | "construction" | "map" | "elevations" | "angles" | "area" | "figures" | "solids" | "worksheet";
    /** Worksheet text fonts (assets/resource-fonts), loaded beside the diagram fonts. */
    textFontRoot?: string;
    pdf?: { pages: string[]; title: string };
    /** W31: write each copy's PDF and read it back with pdf.js; only the problems are returned. */
    pdfCheck?: { copies: string[][]; title: string };
    /** A validated worksheet and the view to write as a Word file. */
    docx?: { resource: unknown; view: "pupil" | "answers" };
    measureCrop?: boolean;
    archive?: Record<string, Uint8Array>;
  }) => {
    try {
      if (job.archive) {
        const zip = packArchive(job.archive);
        process.send?.({ zip }, () => process.exit(0));
        return;
      }
      if (job.pdf) {
        if (!job.textFontRoot) throw Error("Worksheet fonts are missing.");
        // Loaded only for PDF jobs: each job runs in a fresh process, and PDFKit is slow to load.
        const { pages, title } = job.pdf, roots = { text: job.textFontRoot, diagrams: job.fontRoot };
        import("./worksheet-pdf").then(({ worksheetPdf }) => worksheetPdf(pages, title, roots)).then(
          (pdf) => process.send?.({ pdf }, () => process.exit(0)),
          () => process.send?.({ code: "render_failed", error: "The PDF could not be made." }, () => process.exit(1)),
        );
        return;
      }
      if (job.pdfCheck) {
        if (!job.textFontRoot) throw Error("Worksheet fonts are missing.");
        const { copies, title } = job.pdfCheck, roots = { text: job.textFontRoot, diagrams: job.fontRoot };
        Promise.all([import("./worksheet-pdf"), import("../../packages/resource-core/src/page-check"), import("pdfjs-dist/legacy/build/pdf.mjs")])
          .then(async ([{ worksheetPdf }, { checkRenderedPages }, pdfjs]) => {
            const problems = [];
            for (const pages of copies) problems.push(await checkRenderedPages(pdfjs.getDocument as never, await worksheetPdf(pages, title, roots), pages));
            return problems;
          })
          .then(
            (problems) => process.send?.({ problems }, () => process.exit(0)),
            () => process.send?.({ code: "render_failed", error: "The page check could not be made." }, () => process.exit(1)),
          );
        return;
      }
      if (job.docx) {
        if (!job.textFontRoot) throw Error("Worksheet fonts are missing.");
        const { resource, view } = job.docx, roots = { text: job.textFontRoot, diagrams: job.fontRoot };
        Promise.all([import("./worksheet-docx"), import("../../packages/resource-core/src/index")])
          .then(([{ worksheetDocx }, { validate }]) => worksheetDocx(validate(resource), view, roots, WORD_VERSION))
          .then(
            ({ bytes }) => process.send?.({ docx: bytes }, () => process.exit(0)),
            () => process.send?.({ code: "render_failed", error: "The Word file could not be made." }, () => process.exit(1)),
          );
        return;
      }
      if (job.measureCrop) {
        const view = job.svg.match(/viewBox="([^"]+)"/)?.[1].split(/\s+/).map(Number);
        if (!view || view.length !== 4 || !view.every(Number.isFinite)) throw Error("Invalid artwork bounds.");
        // Work in original millimetre coordinates. Remove only the generated outer background.
        const art = job.svg.replace(/(<svg\b[^>]*\bwidth=")[^"]+"/, `$1${view[2]}px"`).replace(/(<svg\b[^>]*\bheight=")[^"]+"/, `$1${view[3]}px"`).replace(/<rect\s+width="[^"]+"\s+height="[^"]+"\s+fill="white"\/>/, "");
        const r = new Resvg(art, { font: { loadSystemFonts: false, fontFiles: ["STIXTwoText-Regular.otf", "STIXTwoText-Italic.otf", "STIXTwoMath-Regular.otf"].map(f => join(job.fontRoot, f)), defaultFontFamily: "STIX Two Text" }, logLevel: "off" });
        const b = r.getBBox();
        if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite) || b.width <= 0 || b.height <= 0) throw Error("The image boundaries could not be measured.");
        // Native vector bounds include ink, strokes and arrow markers; retain 2 mm whitespace.
        const x = Math.floor((b.x - 2) * 100) / 100, y = Math.floor((b.y - 2) * 100) / 100;
        const right = Math.ceil((b.x + b.width + 2) * 100) / 100, bottom = Math.ceil((b.y + b.height + 2) * 100) / 100;
        const widthCm = (right - x) / 10, heightCm = (bottom - y) / 10;
        let svg = job.svg.replace(/viewBox="[^"]+"/, `viewBox="${x} ${y} ${right - x} ${bottom - y}"`).replace(/(<svg\b[^>]*\bwidth=")[^"]+"/, `$1${widthCm}cm"`).replace(/(<svg\b[^>]*\bheight=")[^"]+"/, `$1${heightCm}cm"`);
        svg = svg.replace(/<rect\s+width="[^"]+"\s+height="[^"]+"\s+fill="white"\/>/, `<rect x="${x}" y="${y}" width="${right - x}" height="${bottom - y}" fill="white"/>`);
        process.send?.({ crop: { svg, widthCm, heightCm } }, () => process.exit(0)); return;
      }
      // Round each dimension independently at 600 ppi; keep the original viewBox.
      const input = job.outlined
        ? job.svg
        : job.svg
            .replace(/(<svg\b[^>]*\bwidth=")[^"]+"/, `$1${job.width}px"`)
            .replace(/(<svg\b[^>]*\bheight=")[^"]+"/, `$1${job.height}px"`);
      const renderer = new Resvg(input, {
        background: "white",
        font: {
          loadSystemFonts: false,
          fontFiles: [
            "STIXTwoText-Regular.otf",
            "STIXTwoText-Italic.otf",
            "STIXTwoMath-Regular.otf",
          ]
            .map((f) => join(job.fontRoot, f))
            .concat(job.textFontRoot ? ["Inter-Regular.ttf", "Inter-SemiBold.ttf", "Inter-Italic.ttf"].map((f) => join(job.textFontRoot!, f)) : []),
          defaultFontFamily: "STIX Two Text",
        },
        logLevel: "off",
      });
      if (job.outlined) {
        let svg = renderer.toString();
        // resvg outlines glyphs; restore the physical size rather than its pixel dimensions.
        const original = job.svg.match(/<svg\b([^>]+)>/)?.[1];
        const width = original?.match(/\bwidth="([^"]+)"/)?.[1],
          height = original?.match(/\bheight="([^"]+)"/)?.[1];
        if (width && height)
          svg = svg
            .replace(/\bwidth="[^"]+"/, `width="${width}"`)
            .replace(/\bheight="[^"]+"/, `height="${height}"`);
        const ownTitle = job.svg.match(/<title\b[^>]*>[^<]*<\/title>/)?.[0];
        const metadata = job.artifactKind === "triangle" ? (ownTitle ?? "<title>Triangle diagram</title>") + "<desc>Use the accompanying editable JSON; pupil blanks and saved answer visibility are retained.</desc>" : job.artifactKind === "probability-tree" ? "<title>Probability tree</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "frequency-tree" ? "<title>Frequency tree</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "construction" ? "<title>Construction drawing</title><desc>True size. Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "map" ? "<title>Map</title><desc>True size. Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "elevations" ? "<title>Plans and elevations</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "angles" ? "<title>Angle diagram</title><desc>Not accurately drawn. Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "figures" ? "<title>Geometry figure</title><desc>Not accurately drawn. Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "solids" ? "<title>3D solid</title><desc>Not accurately drawn. Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "area" ? "<title>Area and perimeter diagram</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "two-way-table" ? "<title>Two-way table</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "sample-space" ? "<title>Sample space diagram</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "probability-objects" ? "<title>Spinners, dice and bags</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "fraction-shapes" ? "<title>Fraction shapes</title><desc>Use the accompanying JSON for editing; hidden shading and answers are retained in source.</desc>" : job.artifactKind === "calculator-display" ? "<title>Calculator display</title><desc>Use the accompanying JSON for editing; parts for pupils to fill are retained in source.</desc>" : job.artifactKind === "patterns" ? "<title>Patterns</title><desc>Use the accompanying JSON for editing; patterns to draw and gaps are retained in source.</desc>" : job.artifactKind === "money" ? "<title>Coins and notes</title><desc>Coins at true size. Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "early-number" ? "<title>Early number</title><desc>Ten frames, dice and bags</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "measures" ? "<title>Measures</title><desc>True size: 1 cm on the ruler prints 1 cm. Use the accompanying JSON for editing; hidden readings and answers are retained in source.</desc>" : job.artifactKind === "fraction-shapes" ? "<title>Fraction shapes</title><desc>Use the accompanying JSON for editing; hidden shading and answers are retained in source.</desc>" : job.artifactKind === "patterns" ? "<title>Patterns</title><desc>Use the accompanying JSON for editing; patterns to draw and gaps are retained in source.</desc>" : job.artifactKind === "money" ? "<title>Coins and notes</title><desc>Coins at true size. Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "early-number" ? "<title>Early number</title><desc>Ten frames, counters, part-whole models, number tracks and cards. Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "function-machine" ? "<title>Function machine</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "bubble-method" ? "<title>Bubble method working</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "algebra-tiles" ? "<title>Algebra tiles</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "nets" ? "<title>Nets of 3D shapes</title><desc>Use the accompanying JSON for editing; hidden faces and answers are retained in source.</desc>" : job.artifactKind === "written-method" ? "<title>Written method</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "factor-tree" ? "<title>Factor tree</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "charts" ? "<title>Statistical chart</title><desc>Use the accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "bar-model" ? "<title>Bar model</title><desc>Use accompanying JSON for editing; hidden answers are retained in source.</desc>" : job.artifactKind === "algebra-grid" ? "<title>Expanding and factorising grid</title><desc>Use the accompanying JSON for editing; pupil blanks are retained.</desc>" : job.artifactKind === "cuboids" ? "<title>Cuboid diagrams</title><desc>Use the accompanying JSON for editing.</desc>"
          : job.artifactKind === "number-line" ? "<title>Number line</title><desc>Use the accompanying JSON for editing.</desc>"
          : job.artifactKind === "venn" ? "<title>Venn diagram</title><desc>Use the accompanying JSON for editing.</desc>"
          : job.artifactKind === "value-graph"
          ? "<title>Table of values and quadratic graph</title><desc>Use the accompanying JSON for editing.</desc>"
          : job.artifactKind === "ratio-table"
          ? "<title>Ratio table</title><desc>Outlined lesson ratio table; use the accompanying JSON for editing.</desc>"
          : "<title>Coordinate graph</title><desc>Outlined portable graph; use the accompanying JSON for editing.</desc>";
        svg = svg.replace(
          /(<svg\b[^>]*>)/,
          "$1" + metadata,
        );
        process.send?.({ svg }, () => process.exit(0));
        return;
      }
      const raster = renderer.render();
      if (raster.width !== job.width || raster.height !== job.height)
        throw Error("Raster dimensions changed.");
      let png: Uint8Array = raster.asPng();
      if (job.print) {
        png = setDensityBytes(png);
        verifyPrintBytes(png, job.width, job.height);
      }
      process.send?.({ png }, () => process.exit(0));
    } catch (error) {
      process.send?.({ code: error instanceof GraphError ? error.code : "render_failed", error: error instanceof GraphError ? error.message : "The artifact could not be rendered." }, () =>
        process.exit(1),
      );
    }
  },
);
