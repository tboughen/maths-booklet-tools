/**
 * Post-export vector audit (W30). After a worksheet or booklet PDF is written, it is opened again
 * and checked against what was asked for: page count, each page's size and orientation, no raster
 * images except those the pages themselves hold (bank question images), every font embedded with a
 * text map so the text can be selected and searched, and text present on every page that has any.
 * This automates the PRODUCE check "verify page count, page size and orientation, and that text
 * and diagrams are not rasterised". pdf-lib is pure JavaScript, so the website and the connector
 * run the same audit.
 */
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, decodePDFRawStream } from "pdf-lib";

const MM = 72 / 25.4;
/** How far a page's size may differ from the SVG's, in millimetres (PDF points round to 0.001). */
export const PAGE_SIZE_TOLERANCE_MM = 0.1;

export interface PdfAuditPage {
  widthMm: number;
  heightMm: number;
  /** Raster images the page artwork itself holds (<image> elements); these are allowed. */
  images: number;
  /** Whether the page artwork holds any text. */
  text: boolean;
}

/** What each written page should be, read from the SVG pages handed to the PDF writer. */
export function expectedPages(pages: string[]): PdfAuditPage[] {
  return pages.map((svg) => {
    const size = svg.match(/<svg\b[^>]*\bwidth="([\d.]+)mm"[^>]*\bheight="([\d.]+)mm"/);
    if (!size) throw Error("Each page must state its size in millimetres.");
    return {
      widthMm: Number(size[1]),
      heightMm: Number(size[2]),
      images: (svg.match(/<image\b/g) ?? []).length,
      text: /<(text|tspan)\b[^>]*>[^<]*\S/.test(svg),
    };
  });
}

export interface PdfAudit {
  pages: number;
  images: number;
  fonts: number;
  problems: string[];
}

const lookup = (doc: PDFDocument, v: unknown) => (v instanceof PDFRef ? doc.context.lookup(v) : v);

/** Every XObject and font reachable from a resource dictionary, following form XObjects. */
function walkResources(doc: PDFDocument, resources: unknown, seen: Set<unknown>, found: { images: number; fonts: PDFDict[] }) {
  const res = lookup(doc, resources);
  if (!(res instanceof PDFDict) || seen.has(res)) return;
  seen.add(res);
  const fonts = lookup(doc, res.get(PDFName.of("Font")));
  if (fonts instanceof PDFDict)
    for (const [, ref] of fonts.entries()) {
      const font = lookup(doc, ref);
      if (font instanceof PDFDict && !seen.has(font)) {
        seen.add(font);
        found.fonts.push(font);
      }
    }
  const xobjects = lookup(doc, res.get(PDFName.of("XObject")));
  if (xobjects instanceof PDFDict)
    for (const [, ref] of xobjects.entries()) {
      const x = lookup(doc, ref);
      if (!(x instanceof PDFRawStream) || seen.has(x)) continue;
      seen.add(x);
      const subtype = x.dict.get(PDFName.of("Subtype"));
      if (subtype === PDFName.of("Image")) found.images++;
      else if (subtype === PDFName.of("Form")) walkResources(doc, x.dict.get(PDFName.of("Resources")), seen, found);
    }
}

/** A font's embedded program, following Type0 descendants. */
function embedded(doc: PDFDocument, font: PDFDict): boolean {
  const subtype = font.get(PDFName.of("Subtype"));
  if (subtype === PDFName.of("Type3")) return true;
  if (subtype === PDFName.of("Type0")) {
    const kids = lookup(doc, font.get(PDFName.of("DescendantFonts")));
    return kids instanceof PDFArray && kids.asArray().every((k) => { const d = lookup(doc, k); return d instanceof PDFDict && embedded(doc, d); });
  }
  const desc = lookup(doc, font.get(PDFName.of("FontDescriptor")));
  return desc instanceof PDFDict && ["FontFile", "FontFile2", "FontFile3"].some((k) => desc.has(PDFName.of(k)));
}

const fontName = (font: PDFDict) => String(font.get(PDFName.of("BaseFont")) ?? "a font").replace(/^\//, "").replace(/^[A-Z]{6}\+/, "");

/** Content stream text of one page, decoded. */
function contentText(doc: PDFDocument, contents: unknown): string {
  const c = lookup(doc, contents);
  const streams = c instanceof PDFArray ? c.asArray().map((s) => lookup(doc, s)) : [c];
  return streams
    .map((s) => (s instanceof PDFRawStream ? new TextDecoder("latin1").decode(decodePDFRawStream(s).decode()) : ""))
    .join("\n");
}

/** A dash pattern, then a one-segment path that is filled (B, b, f, F) rather than only stroked (S):
 * viewers paint that zero-area fill as a solid hairline under the dots (answer lines must be dotted only). */
const NUM = String.raw`[-+]?(?:\d*\.\d+|\d+\.?)`;
export const FILLED_DASHED_SEGMENT = new RegExp(String.raw`\[[^\]]+\]\s+${NUM}\s+d\s+${NUM}\s+${NUM}\s+m\s+${NUM}\s+${NUM}\s+l\s+(?:B\*?|b\*?|f\*?|F)\s`);

/** Audits written PDF bytes against the pages that were drawn into them. */
export async function auditPdf(bytes: Uint8Array, expected: PdfAuditPage[]): Promise<PdfAudit> {
  const problems: string[] = [];
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = doc.getPages();
  if (pages.length !== expected.length) problems.push(`The PDF has ${pages.length} pages; ${expected.length} were drawn.`);
  let images = 0,
    fontCount = 0;
  const allFonts: PDFDict[] = [];
  pages.forEach((page, i) => {
    const want = expected[i];
    if (!want) return;
    const { width, height } = page.getMediaBox();
    const w = width / MM,
      h = height / MM;
    if (Math.abs(w - want.widthMm) > PAGE_SIZE_TOLERANCE_MM || Math.abs(h - want.heightMm) > PAGE_SIZE_TOLERANCE_MM)
      problems.push(`Page ${i + 1} is ${w.toFixed(1)} × ${h.toFixed(1)} mm; it should be ${want.widthMm} × ${want.heightMm} mm.`);
    const rotate = page.node.get(PDFName.of("Rotate"));
    if (rotate instanceof PDFNumber && rotate.asNumber() % 360 !== 0) problems.push(`Page ${i + 1} is rotated ${rotate.asNumber()}°; the orientation must come from its size.`);
    const found = { images: 0, fonts: [] as PDFDict[] };
    walkResources(doc, page.node.get(PDFName.of("Resources")), new Set(), found);
    images += found.images;
    if (found.images > want.images)
      problems.push(`Page ${i + 1} holds ${found.images} raster image${found.images === 1 ? "" : "s"}; only ${want.images} ${want.images === 1 ? "was" : "were"} drawn. Text or diagrams may have been rasterised.`);
    for (const f of found.fonts) if (!allFonts.includes(f)) allFonts.push(f);
    const content = contentText(doc, page.node.get(PDFName.of("Contents")));
    if (FILLED_DASHED_SEGMENT.test(content))
      problems.push(`Page ${i + 1} has a dotted or dashed line that is also filled, so it prints as dots on top of a solid line. Answer lines must be dotted only.`);
    if (want.text) {
      if (!found.fonts.length || !/\b(Tj|TJ|'|")\s/.test(content + " ")) problems.push(`Page ${i + 1} has no selectable text; its lettering may have been turned into pictures.`);
    }
  });
  for (const font of allFonts) {
    fontCount++;
    if (!embedded(doc, font)) problems.push(`The font ${fontName(font)} is not embedded, so the page may print in another font.`);
    if (font.get(PDFName.of("Subtype")) !== PDFName.of("Type3") && !font.has(PDFName.of("ToUnicode")))
      problems.push(`The font ${fontName(font)} has no text map, so its text cannot be searched or copied.`);
  }
  return { pages: pages.length, images, fonts: fontCount, problems };
}

/** Audits and throws a teacher-readable error naming the first problem. */
export async function assertVectorPdf(bytes: Uint8Array, pages: string[]): Promise<PdfAudit> {
  const audit = await auditPdf(bytes, expectedPages(pages));
  if (audit.problems.length) throw Error(`The PDF failed its print check: ${audit.problems[0]}`);
  return audit;
}

/** The standard 14 PDF fonts: every reader has them, so they need neither embedding nor a text map. */
const STANDARD_FONTS = new Set(
  ["Times-Roman", "Times-Bold", "Times-Italic", "Times-BoldItalic", "Helvetica", "Helvetica-Bold", "Helvetica-Oblique", "Helvetica-BoldOblique", "Courier", "Courier-Bold", "Courier-Oblique", "Courier-BoldOblique", "Symbol", "ZapfDingbats"].map((n) => PDFName.of(n)),
);
const standardFont = (font: PDFDict) => font.get(PDFName.of("Subtype")) === PDFName.of("Type1") && STANDARD_FONTS.has(font.get(PDFName.of("BaseFont")) as PDFName);

/** The text a content stream shows, from its literal and hex strings, in drawing order. */
export function shownText(content: string): string {
  const parts: string[] = [];
  for (const m of content.matchAll(/<([0-9A-Fa-f\s]*)>\s*Tj|\((.*?)(?<!\\)\)\s*Tj/g)) {
    if (m[1] !== undefined) {
      const hex = m[1].replace(/\s/g, "");
      parts.push(Array.from({ length: hex.length / 2 }, (_, i) => String.fromCharCode(parseInt(hex.slice(i * 2, i * 2 + 2), 16))).join(""));
    } else parts.push(m[2].replace(/\\([()\\])/g, "$1"));
  }
  return parts.join("\n");
}

export interface PaperAuditExpectation {
  pages: number;
  widthMm: number;
  heightMm: number;
  /** The question headings drawn, in order; each must be in the text layer, in this order. */
  headings: string[];
  /** Worked solutions draw the handwritten working as a picture over the vector question. */
  allowImages?: boolean;
}

/**
 * PDF content checks for question-bank papers (L23). The paper builder places each source
 * question or mark scheme page as a vector form and writes its own headings and footers as text.
 * After saving, the paper is read again and checked: page count, every page's MediaBox and
 * orientation, no raster image drawn directly on a page (source pages keep their own artwork
 * inside their forms), every font the paper itself writes with embedded or one of the standard 14,
 * and the question headings
 * present in the text layer in order.
 */
export async function auditPaperPdf(bytes: Uint8Array, want: PaperAuditExpectation): Promise<string[]> {
  const problems: string[] = [];
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = doc.getPages();
  if (pages.length !== want.pages) problems.push(`The PDF has ${pages.length} page${pages.length === 1 ? "" : "s"}; ${want.pages} ${want.pages === 1 ? "was" : "were"} drawn.`);
  const fonts: PDFDict[] = [];
  let text = "";
  pages.forEach((page, i) => {
    const { width, height } = page.getMediaBox();
    const w = width / MM,
      h = height / MM;
    if (Math.abs(w - want.widthMm) > PAGE_SIZE_TOLERANCE_MM || Math.abs(h - want.heightMm) > PAGE_SIZE_TOLERANCE_MM)
      problems.push(`Page ${i + 1} is ${w.toFixed(1)} × ${h.toFixed(1)} mm; it should be ${want.widthMm} × ${want.heightMm} mm.`);
    const rotate = page.node.get(PDFName.of("Rotate"));
    if (rotate instanceof PDFNumber && rotate.asNumber() % 360 !== 0) problems.push(`Page ${i + 1} is rotated ${rotate.asNumber()}°; the orientation must come from its size.`);
    const res = lookup(doc, page.node.get(PDFName.of("Resources")));
    const xobjects = res instanceof PDFDict ? lookup(doc, res.get(PDFName.of("XObject"))) : undefined;
    if (xobjects instanceof PDFDict)
      for (const [, ref] of xobjects.entries()) {
        const x = lookup(doc, ref);
        if (!want.allowImages && x instanceof PDFRawStream && x.dict.get(PDFName.of("Subtype")) === PDFName.of("Image"))
          problems.push(`Page ${i + 1} has a raster image drawn on it; questions and schemes must stay vector pages.`);
      }
    // The paper's own lettering: fonts on the page itself. Source pages keep their own fonts
    // inside their forms; the paper builder cannot change those.
    const own = res instanceof PDFDict ? lookup(doc, res.get(PDFName.of("Font"))) : undefined;
    if (own instanceof PDFDict)
      for (const [, ref] of own.entries()) {
        const f = lookup(doc, ref);
        if (f instanceof PDFDict && !fonts.includes(f)) fonts.push(f);
      }
    text += shownText(contentText(doc, page.node.get(PDFName.of("Contents")))) + "\n";
  });
  for (const font of fonts)
    if (!standardFont(font) && !embedded(doc, font)) problems.push(`The font ${fontName(font)} is not embedded, so the page may print in another font.`);
  let at = 0;
  for (const heading of want.headings) {
    const next = text.indexOf(heading, at);
    if (next < 0) {
      problems.push(`The heading "${heading}" is missing from the selectable text, or out of order.`);
      break;
    }
    at = next + heading.length;
  }
  return problems;
}
