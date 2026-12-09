/**
 * Cut-out card sheets: A4 pages of cards in a grid of dashed cut lines, each card holding one diagram
 * at its exact printed size with an optional value and words under it (number cards, coin and note value
 * cards, ten frames for matching games). The colour pages come first, then the same cards again as a
 * black-and-white spare for a grey photocopier (generalised from the ELC4 coin value cards, 8 Dec 2026).
 *
 * A card's artwork is never scaled: when it does not fit its cell the sheet is refused with a reason,
 * so choose a larger cell or fewer columns. The pages are SVGs sized in millimetres for writeWorksheetPdf.
 */
import { round4 } from "../../envelope-core/src/svg-root";
import { svgSizeMm } from "../../diagram-core/src/registry";
import { advance } from "./metrics";
import { prefixSvgIds } from "./svg-ids";

export type CutOutPrint = "grey" | "colour";
export type CutOutCard = {
  /** The card's diagram SVG in the print asked for (colour for the main pages, grey for the spare). */
  art: (print: CutOutPrint) => string;
  /** Large print under the picture, such as "7" or "£2". */
  value?: string;
  /** Smaller print under the value, such as "seven". */
  words?: string;
};
export type CutOutSheet = {
  title: string;
  /** One line under the title, such as "Cut along the dashed lines." */
  note?: string;
  columns: number;
  /** Each card's cell, in mm. */
  cell: { width: number; height: number };
  cards: CutOutCard[];
  /** Short lines for a "How to use" card after the last card. */
  howTo?: string[];
  /** Add the black-and-white spare pages (default true). */
  spare?: boolean;
};

export const PAGE = { width: 210, height: 297, side: 15, top: 12, bottom: 12 } as const;
const PT = 25.4 / 72;
const TITLE_PT = 15;
const NOTE_PT = 10.5;
const VALUE_PT = 34;
const WORDS_PT = 15;
const HOWTO_PT = 12;
const GAP = 2;
const NAVY = "#16365c";
const CUT = "#555555";

const n = (v: number) => String(round4(v));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const textWidth = (s: string, pt: number, bold = false) => [...s].reduce((w, c) => w + advance(c, bold ? "bold" : "regular"), 0) * pt * PT;

/** Strips the XML declaration, comments and embedded web fonts (the PDF writer embeds its own). */
function bareSvg(svg: string): string {
  return svg
    .replace(/^\s*<\?xml[^>]*\?>\s*/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<style>\s*@font-face[\s\S]*?<\/style>/g, "")
    .trim();
}

function headerHeight(sheet: CutOutSheet) {
  return TITLE_PT * PT * 1.2 + (sheet.note ? NOTE_PT * PT * 1.5 : 0) + 4;
}

/** How many card cells fit on one page. */
export function cellsPerPage(sheet: CutOutSheet): number {
  const rows = Math.floor((PAGE.height - PAGE.top - PAGE.bottom - headerHeight(sheet) + 0.01) / sheet.cell.height);
  return rows * sheet.columns;
}

/** Why the sheet cannot be laid out, or "" when it can. */
export function cutOutIssue(sheet: CutOutSheet): string {
  if (!sheet.cards.length) return "Add at least one card.";
  if (!(Number.isInteger(sheet.columns) && sheet.columns >= 1)) return "Use a whole number of columns, at least 1.";
  if (![sheet.cell.width, sheet.cell.height].every((v) => Number.isFinite(v) && v > 0)) return "Give each card a width and height in mm, more than 0.";
  if (sheet.columns * sheet.cell.width > PAGE.width - 2 * PAGE.side + 0.01)
    return `${sheet.columns} cards of ${n(sheet.cell.width)} mm are wider than the page (${PAGE.width - 2 * PAGE.side} mm inside the margins).`;
  if (cellsPerPage(sheet) < 1) return `A card ${n(sheet.cell.height)} mm tall does not fit on the page under the title.`;
  if (textWidth(sheet.title, TITLE_PT, true) > PAGE.width - 2 * PAGE.side) return "The title is longer than one line.";
  if (sheet.note && textWidth(sheet.note, NOTE_PT) > PAGE.width - 2 * PAGE.side) return "The note is longer than one line.";
  for (const [i, line] of (sheet.howTo ?? []).entries())
    if (textWidth(`${i + 1}. ${line}`, HOWTO_PT) > sheet.cell.width - 8) return `How to use, line ${i + 1}, is wider than a card.`;
  if (sheet.howTo?.length && (sheet.howTo.length + 1) * HOWTO_PT * PT * 1.45 > sheet.cell.height - 8) return "The How to use lines do not fit on one card.";
  for (const [i, card] of sheet.cards.entries())
    for (const print of ["colour", "grey"] as const) {
      const art = bareSvg(card.art(print));
      const { width, height } = svgSizeMm(art);
      if (!(width > 0 && height > 0)) return `Card ${i + 1}'s picture did not report its printed size.`;
      if (width > sheet.cell.width - 4) return `Card ${i + 1}'s picture is ${n(width)} mm wide, wider than its ${n(sheet.cell.width)} mm card. Use a wider card or fewer columns.`;
      if (height + textBlock(card) > sheet.cell.height - 4)
        return `Card ${i + 1} needs ${n(height + textBlock(card) + 4)} mm, taller than its ${n(sheet.cell.height)} mm card.`;
      if (card.value && textWidth(card.value, VALUE_PT, true) > sheet.cell.width - 4) return `Card ${i + 1}'s value is wider than the card.`;
      if (card.words && textWidth(card.words, WORDS_PT) > sheet.cell.width - 4) return `Card ${i + 1}'s words are wider than the card.`;
    }
  return "";
}

/** The height of a card's value and words under its picture. */
function textBlock(card: CutOutCard) {
  return (card.value ? GAP + VALUE_PT * PT : 0) + (card.words ? GAP + WORDS_PT * PT * 1.1 : 0);
}

function cardCell(card: CutOutCard, print: CutOutPrint, x: number, y: number, w: number, h: number, key: string): string {
  const art = prefixSvgIds(bareSvg(card.art(print)), key);
  const { width, height } = svgSizeMm(art);
  const block = height + textBlock(card);
  let top = y + (h - block) / 2;
  const open = art.match(/^<svg\b[^>]*>/)?.[0];
  if (!open) throw Error("A card's picture is not an SVG.");
  const placed = open
    .replace(/\sx="[^"]*"/, "")
    .replace(/\sy="[^"]*"/, "")
    .replace(/\swidth="[^"]*"/, ` width="${n(width)}"`)
    .replace(/\sheight="[^"]*"/, ` height="${n(height)}" x="${n(x + (w - width) / 2)}" y="${n(top)}"`);
  const out = [placed + art.slice(open.length)];
  top += height;
  const cx = n(x + w / 2);
  if (card.value) {
    top += GAP + VALUE_PT * PT * 0.75;
    out.push(`<text x="${cx}" y="${n(top)}" font-family="Inter" font-weight="600" font-size="${n(VALUE_PT * PT)}" text-anchor="middle" fill="#000">${esc(card.value)}</text>`);
    top += VALUE_PT * PT * 0.25;
  }
  if (card.words) {
    top += GAP + WORDS_PT * PT * 0.85;
    out.push(`<text x="${cx}" y="${n(top)}" font-family="Inter" font-size="${n(WORDS_PT * PT)}" text-anchor="middle" fill="#000">${esc(card.words)}</text>`);
  }
  return out.join("");
}

function howToCell(lines: string[], x: number, y: number, w: number, h: number): string {
  const lead = HOWTO_PT * PT * 1.45;
  const all = ["How to use", ...lines.map((l, i) => `${i + 1}. ${l}`)];
  let top = y + (h - all.length * lead) / 2 + HOWTO_PT * PT;
  return all
    .map((line, i) => {
      const t = `<text x="${n(x + 4)}" y="${n(top)}" font-family="Inter"${i === 0 ? ' font-weight="600"' : ""} font-size="${n(HOWTO_PT * PT)}" fill="#000">${esc(line)}</text>`;
      top += lead;
      return t;
    })
    .join("");
}

/** The sheet's pages: colour pages, then (unless spare is false) the same cards in black and white. */
export function cutOutPages(sheet: CutOutSheet): string[] {
  const issue = cutOutIssue(sheet);
  if (issue) throw Error(issue);
  type Slot = { card: CutOutCard; index: number } | { howTo: string[] };
  const slots: Slot[] = sheet.cards.map((card, index) => ({ card, index }));
  if (sheet.howTo?.length) slots.push({ howTo: sheet.howTo });
  const per = cellsPerPage(sheet);
  const { width: cw, height: ch } = sheet.cell;
  const gridWidth = sheet.columns * cw;
  const left = (PAGE.width - gridWidth) / 2;
  const prints: CutOutPrint[] = sheet.spare === false ? ["colour"] : ["colour", "grey"];
  const pages: string[] = [];
  for (const print of prints)
    for (let start = 0; start < slots.length; start += per) {
      const chunk = slots.slice(start, start + per);
      const title = print === "grey" && prints.length > 1 ? `${sheet.title} (black and white spare)` : sheet.title;
      let y = PAGE.top + TITLE_PT * PT * 0.95;
      const head = [`<text x="${PAGE.side}" y="${n(y)}" font-family="Inter" font-weight="600" font-size="${n(TITLE_PT * PT)}" fill="${NAVY}">${esc(title)}</text>`];
      if (sheet.note) {
        y += NOTE_PT * PT * 1.6;
        head.push(`<text x="${PAGE.side}" y="${n(y)}" font-family="Inter" font-size="${n(NOTE_PT * PT)}" fill="#000">${esc(sheet.note)}</text>`);
      }
      const gridTop = PAGE.top + headerHeight(sheet);
      const rows = Math.ceil(chunk.length / sheet.columns);
      const body = chunk.map((slot, k) => {
        const x = left + (k % sheet.columns) * cw;
        const yy = gridTop + Math.floor(k / sheet.columns) * ch;
        return "howTo" in slot ? howToCell(slot.howTo, x, yy, cw, ch) : cardCell(slot.card, print, x, yy, cw, ch, `c${print[0]}${slot.index}-`);
      });
      // Dashed cut lines round every used cell: whole rows, then the part row.
      const cuts: string[] = [];
      for (let r = 0; r <= rows; r++) {
        const inRow = Math.min(sheet.columns, Math.max(chunk.length - Math.max(r - 1, 0) * sheet.columns, 0));
        const above = r < rows ? Math.min(sheet.columns, chunk.length - r * sheet.columns) : 0;
        const span = Math.max(inRow, above);
        if (span > 0) cuts.push(`M${n(left)} ${n(gridTop + r * ch)}h${n(span * cw)}`);
      }
      for (let r = 0; r < rows; r++) {
        const inRow = Math.min(sheet.columns, chunk.length - r * sheet.columns);
        for (let c = 0; c <= inRow; c++) cuts.push(`M${n(left + c * cw)} ${n(gridTop + r * ch)}v${n(ch)}`);
      }
      pages.push(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE.width}mm" height="${PAGE.height}mm" viewBox="0 0 ${PAGE.width} ${PAGE.height}" role="img" aria-label="${esc(title)}">` +
          `<rect width="${PAGE.width}" height="${PAGE.height}" fill="#fff"/>${head.join("")}` +
          `<path d="${cuts.join("")}" fill="none" stroke="${CUT}" stroke-width="0.4" stroke-dasharray="2 1.5"/>${body.join("")}</svg>`,
      );
    }
  return pages;
}
