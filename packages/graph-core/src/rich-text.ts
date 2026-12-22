/**
 * Italic and bold runs in graph text (axis titles, line labels, free text and the caption), as exam
 * papers print "Time (t seconds)" with an italic t or a bold shape name in a sentence.
 *
 * *word* prints italic and **word** bold. The runs become Unicode mathematical italic and bold
 * letters and digits (𝑡, 𝐀, 𝟑), the way object names and axis letters already print, so every copy
 * (SVG, PNG, PDF, Word) shows the same glyphs from the bundled STIX fonts without a bold font file.
 * Text with no complete pair of markers is returned unchanged, so existing text prints as before.
 */
import { mathsItalic } from "./graphStyle";

export type RichStyle = "italic" | "bold";

function boldCharacter(c: string): string {
  const code = c.charCodeAt(0);
  if (code >= 65 && code <= 90) return String.fromCodePoint(0x1d400 + code - 65);
  if (code >= 97 && code <= 122) return String.fromCodePoint(0x1d41a + code - 97);
  if (code >= 48 && code <= 57) return String.fromCodePoint(0x1d7ce + code - 48);
  return c;
}

/** One run of text in the given style: letters (and, for bold, digits) as mathematical letters. */
export function styledText(text: string, style: RichStyle): string {
  return [...text].map((c) => (style === "bold" ? boldCharacter(c) : /[a-zA-Z]/.test(c) ? mathsItalic(c) : c)).join("");
}

/** The printed text: **bold** and *italic* runs converted, everything else unchanged. */
export function richText(text: string, whole?: RichStyle): string {
  if (!text.includes("*")) return whole ? styledText(text, whole) : text;
  const converted = text
    .replace(/\*\*([^*]+)\*\*/g, (_, run: string) => `\u0000B${run}\u0000`)
    .replace(/\*([^*]+)\*/g, (_, run: string) => `\u0000I${run}\u0000`);
  // A plain part takes the whole text's style; a marked run keeps its own.
  return converted
    .split("\u0000")
    .map((part, i) => {
      if (i % 2 === 0) return whole ? styledText(part, whole) : part;
      const style: RichStyle = part[0] === "B" ? "bold" : "italic";
      return styledText(part.slice(1), style);
    })
    .join("");
}

/** The text a reader or a description sees: the markers removed. */
export function plainText(text: string): string {
  return text.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1");
}
