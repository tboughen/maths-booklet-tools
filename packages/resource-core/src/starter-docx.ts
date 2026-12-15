import { typesetForPrint } from "./typeset";
import { items as svgItems, countSpaces } from "./render";
import { cell, drawing, gap, items, LAST_PARAGRAPH, para, row, run, runs, stack, table, tw, writePackage, type DocxOptions, type WordCtx } from "./docx";
import { cardLayout, renderStarterRun, starterTooWide, slotBoxes, slotContent, STARTER, starterHeaderSvg, starterIconSvg, type StarterIssue } from "./starter-render";
import { coveredBy, isExtensionSlot, questionNumbers, templateColumns, type StarterRun } from "./starter";
import { SIZE, styles } from "./style";

/**
 * Word (.docx) output for a run of silent starters: one A4 portrait page per starter, holding two
 * copies of its A5 card and a dashed cut line, at the same sizes as the PDF.
 *
 * - The header (title, run tracker, topic, logo) is a picture, so it prints exactly as on the PDF.
 * - The cards are one table with exact row heights: a shaded header strip (number, instruction,
 *   EXTENSION) over a cell holding the items as editable Word text, tables, equations and diagrams.
 * - Spare height goes to working spaces, measured by the SVG layout, so Word matches the PDF.
 */
export interface RenderedStarterDocx {
  bytes: Uint8Array;
  issues: StarterIssue[];
}
type Where = { starter: number; question?: number; shown?: number };

const S = STARTER;
const W = S.card.width - 2 * S.margin;
/** Space before the first copy, as on the PDF sheet: the cards are centred in each half of the A4. */
const SHEET_GAP = (S.sheet.height / 2 - S.card.height) / 2;

/** A picture paragraph exactly `height` tall (pictures otherwise take auto line spacing). */
const exactPicture = (xml: string, height: number, align: "center" | "right" = "center") =>
  xml.replace(/w:line="240" w:lineRule="auto"/, `w:line="${tw(height)}" w:lineRule="exact"`).replace('<w:jc w:val="center"/>', align === "center" ? '<w:jc w:val="center"/>' : '<w:jc w:val="right"/>');

/** A card's header strip as one Word paragraph: number and instruction, with EXTENSION at a right tab. */
function stripCell(run_: StarterRun, starter: number, slot: number, ctx: WordCtx<Where>): string {
  const doc = run_.document;
  const card = doc.starters[starter].cards[slot];
  const box = slotBoxes(doc.template, doc.slots)[slot];
  const ext = isExtensionSlot(doc.template, slot);
  const ink = ext ? "#ffffff" : styles.mathsdock.navy;
  const title = cardLayout(doc.template, slot, card, !!ctx.maths, doc.slots).stripTitle;
  let content = run(String(questionNumbers(doc.template, doc.slots)[slot] ?? slot + 1), { bold: true, color: ink, sizeMm: S.numberSize });
  if (title) content += run("  ", { sizeMm: SIZE.body }) + runs(title, { bold: true, color: ink, sizeMm: SIZE.body }, "bold", ctx.maths);
  if (ext) content += `<w:r><w:tab/></w:r>` + run("EXTENSION", { bold: true, color: "#ffffff", sizeMm: S.tagSize });
  const tab = `<w:tabs><w:tab w:val="right" w:pos="${tw(box.w - 2 * S.padX)}"/></w:tabs>`;
  return para(content, { line: S.strip }).replace("<w:pPr>", `<w:pPr>${tab}`);
}

function slotCell(run_: StarterRun, starter: number, slot: number, ctx: WordCtx<Where>): string {
  const doc = run_.document;
  const card = doc.starters[starter].cards[slot];
  const icon = doc.slots[slot]?.icon ?? "none";
  const place = slotContent(doc.template, slot, icon, doc.slots);
  ctx.where = { starter: starter + 1, question: slot + 1, shown: questionNumbers(doc.template, doc.slots)[slot] ?? slot + 1 };
  // The same spare-height share as the SVG layout, so working spaces match the PDF.
  const quiet = { ...ctx, issues: [], diagrams: 0, inline: undefined };
  const list = cardLayout(doc.template, slot, card, !!ctx.maths, doc.slots).items;
  const natural = svgItems(list, place.w, quiet, 0).h;
  const spare = place.height - natural;
  const spaces = countSpaces(list);
  const extra = spare > 0 && spaces ? spare / spaces : 0;
  const used = natural + extra * spaces;
  const parts: string[] = [gap(S.padTop)];
  const blocks = items(list, place.w, 0, ctx, extra);
  if (blocks.length) parts.push(stack(blocks, SIZE.itemGap));
  const room = Math.max(0.36, place.height - used);
  if (icon !== "none") {
    // The icon picture has half a millimetre round it so its frame is never clipped; its line takes the picture's height.
    // Placed as on the PDF: frame top 1.5 mm below the question area, frame right edge 0.5 mm into the padding.
    parts.push(gap(Math.max(0.36, room + 1.0)));
    parts.push(drawing({ svg: starterIconSvg(icon), widthMm: S.icon + 1, heightMm: S.icon + 1 }, place.w, 0, ctx).replace('<w:jc w:val="center"/>', `<w:ind w:right="${-tw(1)}"/><w:jc w:val="right"/>`));
  } else parts.push(gap(0.36));
  return parts.join("");
}

/**
 * The cards as one table: card columns with narrow gap columns between, and for each row of cards a
 * header-strip row and a body row, then a gap row. Word has no rounded corners, so the frames are square.
 */
function grid(run_: StarterRun, starter: number, ctx: WordCtx<Where>): string {
  const doc = run_.document;
  const boxes = slotBoxes(doc.template);
  const cols = templateColumns(doc.template);
  const covered = coveredBy(doc.template, doc.slots);
  const cw = boxes[0].w;
  const widths = Array.from({ length: cols * 2 - 1 }, (_, k) => (k % 2 ? S.cardGap : cw));
  const spacer = (w: number) => cell(gap(0.36), { width: w });
  const edge = (slot: number) => (isExtensionSlot(doc.template, slot) ? { color: styles.mathsdock.navy, width: 0.5 } : { color: S.colours.edge, width: 0.35 });
  const fill = (slot: number) => (isExtensionSlot(doc.template, slot) ? styles.mathsdock.navy : S.colours.pale);
  const span = (slot: number) => doc.slots[slot]?.span;
  const margin = { top: 0, bottom: 0, left: S.padX, right: S.padX };
  /** One table row: each card column's cell from `make`, gap columns as spacers; a wide double spans its gap and neighbour. */
  const line = (r: number, make: (slot: number, width: number, cells: number) => string, gapCell: (k: number) => string = (k) => spacer(widths[k])) => {
    const out: string[] = [];
    for (let k = 0; k < widths.length; k++) {
      if (k % 2) {
        const left = r * cols + (k - 1) / 2;
        if (span(left) === "wide" && covered[left] < 0) continue; // inside a wide double
        out.push(gapCell(k));
        continue;
      }
      const slot = r * cols + k / 2;
      if (covered[slot] >= 0 && span(covered[slot]) === "wide") continue;
      const wide = span(slot) === "wide" && covered[slot] < 0;
      out.push(make(slot, wide ? 2 * cw + S.cardGap : cw, wide ? 3 : 1));
    }
    return out;
  };
  /** A cell under a tall double: merged into the double's body, framed at the sides (and the bottom on the last row). */
  const under = (owner: number, width: number, last: boolean) => cell(gap(0.36), { width, vMerge: "continue", borders: { left: edge(owner), right: edge(owner), ...(last ? { bottom: edge(owner) } : {}) }, margin });
  const rows: string[] = [];
  for (let r = 0; r < 2; r++) {
    const strip = (slot: number, width: number, cells: number) =>
      r === 1 && covered[slot] >= 0 ? under(covered[slot], width, false) : cell(stripCell(run_, starter, slot, ctx), { width, span: cells, shade: fill(slot), borders: { top: edge(slot), left: edge(slot), right: edge(slot) }, margin });
    const body = (slot: number, width: number, cells: number) => {
      if (r === 1 && covered[slot] >= 0) return under(covered[slot], width, true);
      const tall = span(slot) === "tall";
      return cell(slotCell(run_, starter, slot, ctx), { width, span: cells, ...(tall ? { vMerge: "restart" as const } : {}), borders: { left: edge(slot), right: edge(slot), ...(tall ? {} : { bottom: edge(slot) }) }, margin });
    };
    rows.push(row(line(r, strip), { mm: S.strip, exact: true }));
    rows.push(row(line(r, body), { mm: boxes[0].h - S.strip, exact: true }));
    if (r === 0)
      rows.push(row(widths.map((w, k) => (k % 2 === 0 && span(k / 2) === "tall" ? under(k / 2, w, false) : spacer(w))), { mm: S.cardGap, exact: true }));
  }
  return table(widths, rows);
}

function copy(run_: StarterRun, starter: number, ctx: WordCtx<Where>, issues: StarterIssue[]): string {
  const header = exactPicture(drawing({ svg: starterHeaderSvg(run_, starter + 1, issues), widthMm: W, heightMm: S.header }, W, 0, ctx), S.header);
  return header + gap(S.headerGap) + grid(run_, starter, ctx);
}

/** The dashed cut line across the whole sheet, halfway down, with the gap the PDF leaves around it. */
function cutGap(): string {
  const half = S.margin + SHEET_GAP;
  const line = `<w:p><w:pPr><w:pBdr><w:bottom w:val="dashed" w:sz="4" w:space="0" w:color="8A8A8A"/></w:pBdr><w:spacing w:before="0" w:after="0" w:line="${tw(half)}" w:lineRule="exact"/><w:ind w:left="${-tw(S.margin)}" w:right="${-tw(S.margin)}"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>`;
  return line + gap(half);
}

/** The Word file for one view of a run: one A4 page per starter (or just `only`, 1-based). */
export async function writeStarterDocx(saved: StarterRun, options: DocxOptions & { only?: number }): Promise<RenderedStarterDocx> {
  const run_ = typesetForPrint(saved);
  const doc = run_.document;
  const view = options.view ?? "pupil";
  // The PDF layout's checks come first: Word never hides a problem the cards have.
  const issues = [...renderStarterRun(run_, { view }).issues];
  const ctx: WordCtx<Where> = { st: styles.mathsdock, view, diagrams: 0, issues: [], where: { starter: 1 }, media: [], rels: [], pictures: [], maths: doc.notation === "maths" };
  ctx.tooWide = starterTooWide(ctx);
  const which = options.only ? [options.only - 1] : doc.starters.map((_, i) => i);
  // Each page after the first starts at its first header, so nothing on it sits lower than on page 1.
  const breakBefore = (xml: string) => xml.replace("<w:pPr>", "<w:pPr><w:pageBreakBefore/>");
  const pages = which.map((i, k) => (k ? breakBefore(copy(run_, i, ctx, [])) : copy(run_, i, ctx, [])) + cutGap() + copy(run_, i, ctx, []));
  const key = (i: StarterIssue) => `${i.starter}|${i.question ?? ""}|${i.message}`;
  for (const i of ctx.issues) if (!issues.some((j) => key(j) === key(i))) issues.push(i);
  const P = S.sheet;
  const sect =
    `<w:sectPr><w:pgSz w:w="${tw(P.width)}" w:h="${tw(P.height)}"/>` +
    `<w:pgMar w:top="${tw(SHEET_GAP + S.margin)}" w:right="${tw(S.margin)}" w:bottom="${tw(3)}" w:left="${tw(S.margin)}" w:header="0" w:footer="0" w:gutter="0"/><w:cols w:space="0"/><w:docGrid w:linePitch="360"/></w:sectPr>`;
  const bytes = await writePackage({
    body: `${pages.join("")}${LAST_PARAGRAPH}${sect}`,
    ctx,
    options,
    title: `${doc.title}, silent starters${view === "answers" ? " (answers)" : ""}`,
    subject: doc.topic,
    keywords: ["MathsDock silent starters", doc.group, view === "answers" ? "answers" : "pupil"].filter(Boolean).join("; "),
    description: "Made by MathsDock from the silent starter source. Edit the source and remake this file to keep the pupil and answer copies in step.",
    pages: which.length,
  });
  return { bytes, issues };
}
