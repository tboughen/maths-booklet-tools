/**
 * The build check for teacher notes (rule N34, Present): every Watch for and Ask note is read back from the written answers
 * PDF the way Present reads it (teacher-notes-read.ts) and must match what the source asked to print, powers, maths letters
 * and spaces included (Tim, 16 December 2026: Present showed "45 × 10 3").
 */
import { misconceptionLines, renderBooklet } from "./booklet-render";
import type { Booklet, Misconception } from "./booklet";
import type { GetDocument } from "./page-check";
import { flatStacked, type Run } from "./text";
import { typesetForPrint } from "./typeset";
import { bandBoxes, noteMarkup, type NoteItem, type NoteToken } from "./teacher-notes-read";

const runTokens = (runs: readonly Run[]): NoteToken[] =>
  runs.map((r) => ({ kind: r.sup ? "sup" : r.sub ? "sub" : r.style === "maths" ? "maths" : "text", text: r.frac ? flatStacked(r.frac) : r.text }));

/** What one misconception prints, both boxes with their labels, marked as `boxNote` reads it back; null if it cannot print. */
export function printedNote(m: Misconception, maths: boolean): { left: string; right: string } | null {
  const lines = misconceptionLines(m, maths);
  if (!lines) return null;
  const box = (words: typeof lines.left) => noteMarkup(words.flat().flatMap((w, i) => [...(i ? [{ kind: "text" as const, text: " " }] : []), ...runTokens(w.runs)]));
  return { left: box(lines.left), right: box(lines.right) };
}

/** Every footer band's two boxes on each page of a PDF (empty strings where a page has none). */
export async function pdfNoteBands(getDocument: GetDocument, bytes: Uint8Array): Promise<{ left: string; right: string }[]> {
  const doc = await getDocument({ data: bytes.slice(), disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise;
  try {
    const pages: { left: string; right: string }[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const view = page.getViewport({ scale: 1 });
      pages.push(bandBoxes((await page.getTextContent()).items as NoteItem[], view));
    }
    return pages;
  } finally {
    await doc.destroy();
  }
}

export type NoteProblem = { where: string; message: string };

/**
 * The build check for teacher notes: every misconception in the booklet must read back from its answers PDF exactly as
 * printed (powers, maths letters and spaces included), and every note read back must be one the booklet asked for.
 */
export function noteReadbackProblems(saved: Booklet, bands: readonly { left: string; right: string }[]): NoteProblem[] {
  const booklet = typesetForPrint(saved);
  const maths = booklet.document.notation === "maths";
  // A note the renderer refuses to place (end band, check-in STOP, two on one footer) is already reported there.
  const refused = new Set(renderBooklet(saved, { view: "answers" }).issues.filter((i) => i.section && /misconception/i.test(i.message)).map((i) => `${i.lesson}:${i.section}`));
  const read = bands.map((b, i) => ({ ...b, page: i + 1 })).filter((b) => /^Watch for\b/i.test(b.left));
  const wants: { where: string; want: { left: string; right: string } }[] = [];
  booklet.document.lessons.forEach((lesson, l) =>
    lesson.sections.forEach((section, s) => {
      if (!section.misconception || refused.has(`${l + 1}:${s + 1}`)) return;
      const want = printedNote(section.misconception, maths);
      if (want) wants.push({ where: `Lesson ${lesson.code ?? l + 1}, section ${s + 1} misconception`, want });
    }),
  );
  // Exact matches first, in page order, so a note that printed wrongly never takes the page of one that printed right.
  const used = new Set<number>();
  const open = wants.filter(({ want }) => {
    const hit = read.find((b) => !used.has(b.page) && b.left === want.left && b.right === want.right);
    if (hit) used.add(hit.page);
    return !hit;
  });
  const problems: NoteProblem[] = open.map(({ where, want }) => {
    const near = read.find((b) => !used.has(b.page) && (b.left === want.left || b.right === want.right)) ?? read.find((b) => !used.has(b.page) && b.left.slice(0, 24) === want.left.slice(0, 24));
    if (near) used.add(near.page);
    return {
      where,
      message: near
        ? `Present would show this note differently from the print (page ${near.page}). Printed: "${want.left}" / "${want.right}". Read back: "${near.left}" / "${near.right}".`
        : `This note is not in the answers PDF's footer band, so Present cannot show it: "${want.left}".`,
    };
  });
  for (const b of read) if (!used.has(b.page)) problems.push({ where: `Page ${b.page}`, message: `A Watch for note the booklet does not hold: "${b.left}".` });
  return problems;
}

/** Reads an answers PDF and runs `noteReadbackProblems` on it. */
export async function teacherNoteProblems(getDocument: GetDocument, bytes: Uint8Array, booklet: Booklet): Promise<NoteProblem[]> {
  return noteReadbackProblems(booklet, await pdfNoteBands(getDocument, bytes));
}
