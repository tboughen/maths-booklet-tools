import type { BankQuestion } from "../bank/model";
import type { Practice } from "./types";

export const A4 = { width: 595.276, height: 841.89 };
export const MARGIN = 28, TOP = 80, BOTTOM = 30, WIDTH = A4.width - MARGIN * 2;
export interface Placement {
  page: number; y: number; height: number; entry: number;
  /** cover, stage, end and check are booklet-style furniture; worked is one reserved side of worked solutions. */
  kind: "question" | "scheme" | "working" | "cover" | "stage" | "end" | "check" | "worked";
  assetPage: number; width: number; artworkHeight: number; scale: number; path: string; headingHeight: number;
  /** Booklet style: the stage (skill) number from 0, for stage, end and question placements. */
  stage?: number;
}
/**
 * Booklet style (Dec 2026, option A): a navy cover block on side 1, one stage per skill with START and
 * STOP bands, each question on a numbered card, a Check yourself box, and optionally worked solutions
 * printed four A4 pages to a side at the back instead of mark schemes.
 */
export interface PackStyle { booklet?: boolean; worked?: boolean }
/** Card padding either side of a question cut in booklet style. */
export const CARD_PAD = 6;
export const COVER_TOP = 28;
const STAGE_BAND = 26, END_BAND = 20, CHECK_LINE = 16;
/** Consecutive entries that share their first code are one stage (ladder() keeps a skill together). */
export function stagesOf(entries: Practice[]): { code: string; first: number; last: number; references: string[] }[] {
  const stages: { code: string; first: number; last: number; references: string[] }[] = [];
  entries.forEach((entry, i) => {
    const code = entry.codes[0] ?? "", last = stages.at(-1);
    if (last && last.code === code) { last.last = i; last.references = [...new Set([...last.references, ...entry.references])]; }
    else stages.push({ code, first: i, last: i, references: [...entry.references] });
  });
  return stages;
}
export const coverHeight = (stages: number) => 92 + 15 * stages;
export const checkHeight = (stages: number) => 30 + CHECK_LINE * stages;
/** Worked-solution pages (A4 each) are printed four to a side: reserve one side per four question views. */
export const workedSides = (entries: Practice[]) => entries.length ? Math.ceil(entries.reduce((n, e) => n + Math.max(1, e.question.questionViews.length), 0) / 4) : 0;
export function cardHeading(practice: Practice, entry: number, assetPage: number): { text: string; size: number; bold: boolean }[] {
  const q = practice.question, lines = [];
  for (const text of splitHeading(`${q.marks} marks${assetPage ? " (continued)" : ""} | Follow-up to ${practice.references.join(", ")} on your paper`, 70)) lines.push({ text, size: 9.5, bold: true });
  for (const text of splitHeading(`${q.source} | Sparx ${practice.codes.join(", ")}`, 80)) lines.push({ text, size: 7.5, bold: false });
  const notes = (q.sourceErrata || []).map(n => n.note);
  for (const text of splitHeading(notes.join(" "), 80)) lines.push({ text, size: 7, bold: false });
  void entry; return lines;
}
export interface Layout { pages: number; usedPages: number; placements: Placement[]; valid: boolean }
export const questionPath = (q: BankQuestion) => q.scaleSensitive || q.writingSpacePolicy === "source" ? q.printPdf : q.questionPdf;
export function splitHeading(value: string, length: number): string[] {
  const lines: string[] = []; let line = "";
  for (const word of value.split(/\s+/)) {
    if (line.length + word.length + 1 > length) { if (line) lines.push(line); line = ""; }
    let rest = word;
    while (rest.length > length) { lines.push(rest.slice(0, length)); rest = rest.slice(length); }
    line = line ? line + " " + rest : rest;
  }
  if (line) lines.push(line); return lines;
}
export function blockHeading(practice: Practice, entry: number, assetPage: number, scheme: boolean): { text: string; size: number; bold: boolean }[] {
  const q = practice.question, lines = [];
  const title = `${scheme ? "Answers " : ""}${entry + 1}. ${q.marks} marks${assetPage ? " (continued)" : ""} | ${q.source}`;
  for (const text of splitHeading(title, 60)) lines.push({ text, size: scheme ? 8 : 9, bold: true });
  for (const text of splitHeading(`Follow-up to ${practice.references.join(", ")} | Sparx ${practice.codes.join(", ")}`, 65)) lines.push({ text, size: scheme ? 7 : 8, bold: false });
  const notes = [...(q.sourceErrata || []).map(n => n.note), ...(scheme && q.schemeSourceNote ? [q.schemeSourceNote] : [])];
  for (const text of splitHeading(notes.join(" "), 70)) lines.push({ text, size: 7, bold: false });
  return lines;
}

/** The selector and renderer consume exactly the same point-based placements. */
export function layoutPack(entries: Practice[], limit: number | null, style: PackStyle = {}): Layout {
  const placements: Placement[] = []; let page = 0, y = style.booklet ? COVER_TOP : TOP, valid = true;
  const pad = style.booklet ? CARD_PAD : 0, inner = WIDTH - 2 * pad;
  const add = (block: Omit<Placement, "page" | "y">) => {
    if (!Number.isFinite(block.height) || block.height <= 0 || block.height > A4.height - TOP - BOTTOM) { valid = false; return; }
    if (y + block.height > A4.height - BOTTOM) { page++; y = TOP; }
    placements.push({ ...block, page, y }); y += block.height;
  };
  const furniture = (kind: Placement["kind"], height: number, stage?: number) => add({ entry: -1, kind, assetPage: 0, width: WIDTH, artworkHeight: 0, scale: 1, path: "", headingHeight: 0, height, ...(stage === undefined ? {} : { stage }) });
  const stages = style.booklet ? stagesOf(entries) : [];
  const stageOf = (entry: number) => stages.findIndex(s => entry >= s.first && entry <= s.last);
  if (style.booklet) furniture("cover", coverHeight(stages.length));
  for (const [entry, practice] of entries.entries()) {
    const stage = stageOf(entry);
    // A stage band never sits alone at the foot of a side.
    const q = practice.question, source = questionPath(q) === q.printPdf;
    const views = source ? q.printPages : q.questionViews;
    if (style.booklet && stages[stage]?.first === entry) {
      // A stage band always shares its side with the stage's first question.
      const view = views[0], first = view ? view.height * (q.scaleSensitive ? 1 : Math.min(1, inner / view.width)) + cardHeading(practice, entry, 0).reduce((n, line) => n + line.size + 2, 28) : 0;
      if (y + STAGE_BAND + first > A4.height - BOTTOM) { page++; y = TOP; }
      // A full-page exam cut leaves no room under a band: the band then sits in the header gap above it.
      if (y === TOP && TOP + STAGE_BAND + first > A4.height - BOTTOM) placements.push({ entry: -1, kind: "stage", assetPage: 0, width: WIDTH, artworkHeight: 0, scale: 1, path: "", headingHeight: 0, height: STAGE_BAND, stage, page, y: TOP - STAGE_BAND + 2 });
      else furniture("stage", STAGE_BAND, stage);
    }
    if (!views.length || !q.schemeViews.length) { valid = false; continue; }
    for (const [assetPage, view] of views.entries()) {
      const scale = q.scaleSensitive ? 1 : Math.min(1, inner / view.width);
      if (!Number.isFinite(scale) || view.width <= 0 || view.height <= 0 || scale < .8 || view.width * scale > inner + .01) { valid = false; continue; }
      const artworkHeight = view.height * scale;
      const heading = style.booklet ? cardHeading(practice, entry, assetPage) : blockHeading(practice, entry, assetPage, false);
      const headingHeight = heading.reduce((n, line) => n + line.size + 2, style.booklet ? 14 : 10);
      add({ entry, kind: "question", assetPage, width: view.width, artworkHeight, scale, path: questionPath(q), headingHeight, height: artworkHeight + headingHeight + (style.booklet ? 14 : 10), ...(style.booklet ? { stage } : {}) });
    }
    if (q.writingSpacePolicy === undefined || q.writingSpacePolicy === "generated") {
      const height = Math.min(160, Math.max(52, q.marks * 24));
      // Keep at least the first two writing lines with the final question region.
      const last = placements.at(-1);
      if (last?.entry === entry && last.kind === "question" && last.height + 52 < A4.height - TOP - BOTTOM && last.y + last.height + 52 > A4.height - BOTTOM) {
        page++; last.page = page; last.y = TOP; y = TOP + last.height;
      }
      add({ entry, kind: "working", assetPage: 0, width: WIDTH, artworkHeight: 0, scale: 1, path: "", height, headingHeight: 0, ...(style.booklet ? { stage } : {}) });
    }
    if (style.booklet && stages[stage]?.last === entry) furniture("end", END_BAND, stage);
  }
  if (style.booklet && stages.length) furniture("check", checkHeight(stages.length));
  if (style.worked) {
    // Worked solutions take whole sides at the back, four A4 pages to a side.
    const sides = workedSides(entries);
    for (let side = 0; side < sides; side++) { page++; y = TOP; placements.push({ page, y: 0, height: A4.height, entry: -1, kind: "worked", assetPage: side, width: A4.width, artworkHeight: 0, scale: .5, path: "", headingHeight: 0 }); }
  } else {
    // Schemes are compact but retain the entire source. No half-width table crops.
    // A conservative 2/3 floor keeps the wide original scheme rows readable.
    for (const [entry, practice] of entries.entries()) {
      for (const [assetPage, view] of practice.question.schemeViews.entries()) {
        const scale = Math.min(.72, WIDTH / view.width);
        if (!Number.isFinite(scale) || view.width <= 0 || view.height <= 0 || scale < .66) { valid = false; continue; }
        const artworkHeight = view.height * scale;
        const headingHeight = blockHeading(practice, entry, assetPage, true).reduce((n, line) => n + line.size + 2, 10);
        add({ entry, kind: "scheme", assetPage, width: view.width, artworkHeight, scale, path: practice.question.schemePdf, headingHeight, height: artworkHeight + headingHeight + 10 });
      }
    }
  }
  const usedPages = entries.length ? page + 1 : 1;
  return { pages: limit ?? usedPages, usedPages, placements, valid: valid && (limit === null || usedPages <= limit) };
}
