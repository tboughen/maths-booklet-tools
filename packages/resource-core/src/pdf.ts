/**
 * Vector PDF of rendered worksheet pages, shared by the website and the MCP service. The caller
 * supplies PDFKit, svg-to-pdfkit and the font bytes, so this module has no Node or browser imports.
 * Each SVG becomes one page at its own millimetre size; text stays text with subset embedded fonts.
 */
export type PdfFontKey = "inter" | "interSemiBold" | "interItalic" | "stix" | "stixItalic" | "stixMath";
export type PdfFonts = Record<PdfFontKey, ArrayBuffer | Uint8Array>;

interface PdfDoc {
  registerFont(name: string, src: ArrayBuffer | Uint8Array): unknown;
  addPage(options: { size: [number, number]; margin: number }): unknown;
  on(event: string, listener: (chunk: Uint8Array) => void): unknown;
  end(): void;
}
type PdfConstructor = new (options: object) => PdfDoc;
type SvgToPdf = (doc: never, svg: string, x: number, y: number, options: object) => void;

const MM = 72 / 25.4;

/** Mathematical alphanumerics (italic 𝑥, 𝑦 and so on) exist only in STIX Two Math, and the PDF
 * writer picks one font per text run, so runs containing them are pointed at the maths font. */
const MATH_ALPHANUMERIC = /[\u{1D400}-\u{1D7FF}]/u;
/** Arrows, maths operators and symbols (U+2190 to U+2BFF) that STIX Two Text lacks but STIX Two
 * Math has, such as ⩽ and ⩾ in class inequalities; STIX Two Text has only −, ␣ and ◌ there. A
 * browser or resvg falls back to the next font in the list, but the PDF writer does not, so a STIX
 * run holding one of them is set in the maths font (its digits and spaces are the same widths). */
const STIX_TEXT_MISSING = /[\u2190-\u2211\u2213-\u2422\u2424-\u25CB\u25CD-\u2BFF]/u;
const FAMILY = /\bfont-family=("[^"]*"|'[^']*')/;
/** The font family each text or tspan start tag inherits from its parents (a worked-solution
 * layer, for example, sets STIX on its group and leaves the notes bare), keyed by its offset. */
function inheritedFamilies(svg: string): Map<number, string> {
  const at = new Map<number, string>(),
    stack: string[] = [""];
  for (const m of svg.matchAll(/<(\/?)([A-Za-z][\w:-]*)\b([^>]*?)(\/?)>/g)) {
    const [, closing, tag, attrs, selfClosing] = m;
    if (closing) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const parent = stack[stack.length - 1];
    if (tag === "text" || tag === "tspan") at.set(m.index, parent);
    if (!selfClosing) stack.push(attrs.match(FAMILY)?.[1] ?? parent);
  }
  return at;
}
export function mathFontForMathLetters(svg: string): string {
  const inherited = inheritedFamilies(svg);
  return svg.replace(/<(text|tspan)\b([^>]*)>([^<]*)<\/\1>/g, (whole, tag: string, attrs: string, body: string, offset: number) => {
    const family = attrs.match(FAMILY)?.[1] ?? inherited.get(offset) ?? "";
    const stixRun = /stix/i.test(family);
    if (!MATH_ALPHANUMERIC.test(body) && !(stixRun && STIX_TEXT_MISSING.test(body))) return whole;
    const font = `font-family="'STIX Two Math'"`;
    const next = FAMILY.test(attrs) ? attrs.replace(FAMILY, font) : `${attrs} ${font}`;
    return `<${tag}${next}>${body}</${tag}>`;
  });
}

/**
 * A line, or a path that is one straight segment, has no inside, so a browser fills nothing. The
 * PDF writer still fills it (an SVG fill defaults to black) and PDF viewers paint that zero-area
 * fill as a solid hairline, so a dotted answer line printed as dots on top of a solid rule. Such
 * shapes are marked fill="none" so the PDF draws only their stroke, exactly as the browser does.
 */
const NUMBER_OR_COMMAND = /[A-Za-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g;
/** True when a path's data draws one straight segment: "M x y L x y", "M x y H x", "m x y v y" and so on. */
export function isOneSegment(d: string): boolean {
  const t = d.match(NUMBER_OR_COMMAND) ?? [];
  const isNum = (s: string | undefined) => s !== undefined && /^[-+\d.]/.test(s);
  if (!/^[Mm]$/.test(t[0] ?? "") || !isNum(t[1]) || !isNum(t[2])) return false;
  const rest = t.slice(3);
  if (rest.length === 2 && /^[HhVv]$/.test(rest[0])) return isNum(rest[1]);
  if (rest.length === 3 && /^[Ll]$/.test(rest[0])) return isNum(rest[1]) && isNum(rest[2]);
  if (rest.length === 2) return rest.every(isNum); // "M x y x y": an implicit line-to
  return false;
}
export function strokeOnlySegments(svg: string): string {
  return svg.replace(/<(line|path)\b([^>]*?)(\/?)>/g, (whole, tag: string, attrs: string, close: string) => {
    if (/\bfill\s*=|\bfill\s*:/.test(attrs)) return whole;
    if (tag === "path") {
      const d = attrs.match(/\bd="([^"]*)"/)?.[1];
      if (d === undefined || !isOneSegment(d)) return whole;
    }
    return `<${tag}${attrs} fill="none"${close}>`;
  });
}

/**
 * svg-to-pdfkit draws every clip-path as a page-sized transparency group with a soft mask. PDF viewers composite
 * that pixel by pixel (pdf.js on the main thread: about 0.1 s a graph on a slow laptop, in Present and every
 * thumbnail), and printers rasterise it. A group clipped to a plain rectangle (each graph's plot area) is drawn
 * the same with a native clip instead: it is wrapped in a nested <svg> exactly over that rectangle, with
 * overflow hidden. Only an untransformed <g> without an id (so no <use> copies it) whose clip is one untransformed
 * <rect>, defined once, is changed; a string whose groups do not balance is left as it was.
 */
export function nativeRectClips(svg: string): string {
  const rects = new Map<string, string>();
  const seen = new Map<string, number>();
  for (const m of svg.matchAll(/<clipPath\b([^>]*)>/g)) {
    const id = m[1].match(/\bid="([^"]+)"/)?.[1];
    if (id) seen.set(id, (seen.get(id) ?? 0) + 1);
  }
  const NUM = "(-?[\\d.]+)";
  for (const m of svg.matchAll(new RegExp(`<clipPath id="([^"]+)">\\s*<rect x="${NUM}" y="${NUM}" width="${NUM}" height="${NUM}"\\s*/>\\s*</clipPath>`, "g"))) {
    const [, id, x, y, w, h] = m;
    if (seen.get(id) === 1 && Number(w) > 0 && Number(h) > 0) rects.set(id, `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none" overflow="hidden">`);
  }
  if (!rects.size) return svg;
  const out: string[] = [];
  const closeAt: number[] = []; // depths of <g> elements whose </g> also closes a wrapper
  let depth = 0, last = 0;
  for (const m of svg.matchAll(/<(\/?)g\b([^>]*?)(\/?)>/g)) {
    const [whole, closing, attrs, selfClosing] = m;
    if (closing) {
      if (closeAt[closeAt.length - 1] === depth) {
        out.push(svg.slice(last, m.index + whole.length), "</svg>");
        last = m.index + whole.length;
        closeAt.pop();
      }
      depth--;
      continue;
    }
    if (selfClosing) continue;
    depth++;
    const id = attrs.match(/(?:^|\s)clip-path="url\(#([^)]+)\)"/)?.[1];
    const wrapper = id && rects.get(id);
    if (!wrapper || /(?:^|\s)(?:transform|id)\s*=|(?:^|\s)style\s*=[^>]*clip-path/.test(attrs)) continue;
    out.push(svg.slice(last, m.index), wrapper, `<g${attrs.replace(/\s+clip-path="url\(#[^)]+\)"/, "")}>`);
    last = m.index + whole.length;
    closeAt.push(depth);
  }
  if (depth !== 0 || closeAt.length) return svg;
  out.push(svg.slice(last));
  return out.join("");
}

export function writeWorksheetPdf(
  PDFDocument: PdfConstructor,
  SVGtoPDF: SvgToPdf,
  pages: string[],
  title: string,
  fonts: PdfFonts,
  /** File details only (File › Properties), never printed: e.g. Subject "A7.05 · v3", Keywords "Builder 0.4.8 (tools 2245c14)". */
  details: { subject?: string; keywords?: string } = {},
): Promise<Uint8Array> {
  const doc = new PDFDocument({
    autoFirstPage: false,
    margin: 0,
    // No standard font: the browser build has none, and every glyph uses the embedded fonts.
    font: null,
    pdfVersion: "1.7",
    info: { Title: title, Creator: "MathsDock", Producer: "MathsDock", CreationDate: new Date(0), ...(details.subject ? { Subject: details.subject } : {}), ...(details.keywords ? { Keywords: details.keywords } : {}) },
  });
  const names: Record<PdfFontKey, string> = {
    inter: "Inter",
    interSemiBold: "Inter-SemiBold",
    interItalic: "Inter-Italic",
    stix: "STIX",
    stixItalic: "STIX-Italic",
    stixMath: "STIX-Math",
  };
  for (const key of Object.keys(names) as PdfFontKey[]) doc.registerFont(names[key], fonts[key]);
  const chunks: Uint8Array[] = [];
  const done = new Promise<Uint8Array>((resolve, reject) => {
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => {
      const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
      let at = 0;
      for (const c of chunks) {
        out.set(c, at);
        at += c.length;
      }
      resolve(out);
    });
    doc.on("error", reject as never);
  });
  const problems: string[] = [];
  for (const svg of pages) {
    const size = svg.match(/<svg\b[^>]*\bwidth="([\d.]+)mm"[^>]*\bheight="([\d.]+)mm"/);
    if (!size) throw Error("Each worksheet page must state its size in millimetres.");
    const width = Number(size[1]) * MM,
      height = Number(size[2]) * MM;
    doc.addPage({ size: [width, height], margin: 0 });
    SVGtoPDF(doc as never, nativeRectClips(strokeOnlySegments(mathFontForMathLetters(svg))), 0, 0, {
      width,
      height,
      preserveAspectRatio: "none",
      fontCallback: (family: string, bold: boolean, italic: boolean) => {
        if (/stix two math/i.test(family) && !/stix two text/i.test(family)) return names.stixMath;
        if (/stix/i.test(family)) return italic ? names.stixItalic : names.stix;
        return bold ? names.interSemiBold : italic ? names.interItalic : names.inter;
      },
      warningCallback: (w: string) => problems.push(w),
    });
  }
  if (problems.length) throw Error(`The PDF writer could not draw part of the page: ${problems[0]}`);
  doc.end();
  return done;
}
