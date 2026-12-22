/**
 * Teacher notes read back from an answers PDF (docs/tools/PRESENT-BOOKLETS.md). Present shows a booklet's Watch for and Ask
 * notes (rule N34) by reading them out of the answers copy's footer band with pdf.js, so it needs the words as printed:
 * a raised power (10³, x², cm³) and a maths letter (x, n) are separate, smaller or larger runs of text there, and the gaps
 * between runs say where the spaces are. Joining every run with a space (the old way) printed "45 × 10 3" and "( x + 5) 2"
 * on screen (Tim, 16 December 2026).
 *
 * A note is written here as plain text with two marks, the same marks the booklet sources use: `*x*` for a maths letter and
 * `^{3}` for a raised power, and `_{n}` for a subscript. `noteTokens` splits that back into runs for the screen.
 *
 * The build check (`teacherNoteProblems` in teacher-notes.ts) reads every note back from the written answers PDF this same
 * way and compares it with what the source asked to print, so a note Present would show wrongly fails the build.
 */
// No renderer imports here: Present loads this file, and the build check (teacher-notes.ts) adds the renderer.

const MM = 72 / 25.4;
/**
 * The misconception band in millimetres from the top of an A4 page, with a little room each side: `MISCONCEPTION.top`/`h`
 * and `A4.marginX` in booklet-render.ts (teacher-notes.test.ts checks they still agree).
 */
export const NOTE_BAND = { top: 284.3 - 0.3, bottom: 284.3 + 8.7 + 0.3, left: 12 - 0.3, right: 210 - 12 + 0.3 } as const;

/** One pdf.js text item: its text, its transform (size and position in PDF points) and its width in points. */
export type NoteItem = { str: string; transform: number[]; width?: number };
export type NoteToken = { kind: "text" | "maths" | "sup" | "sub"; text: string };

/** Tokens written with the marks: `*x*` maths letter, `^{3}` power, `_{n}` subscript. Neighbouring tokens of one kind are merged. */
export function noteMarkup(tokens: readonly NoteToken[]): string {
  const merged: NoteToken[] = [];
  for (const t of tokens) {
    if (!t.text) continue;
    const last = merged[merged.length - 1];
    if (last && last.kind === t.kind) last.text += t.text;
    else merged.push({ ...t });
  }
  return merged
    .map((t) => (t.kind === "sup" ? `^{${t.text}}` : t.kind === "sub" ? `_{${t.text}}` : t.kind === "maths" ? `*${t.text}*` : t.text))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

/** A note's text split back into runs for the screen: plain text, maths letters, raised powers and subscripts. */
export function noteTokens(note: string): NoteToken[] {
  const out: NoteToken[] = [];
  let at = 0;
  for (const m of note.matchAll(/\^\{([^{}]*)\}|_\{([^{}]*)\}|\*([^*\s][^*]*?)\*/g)) {
    if (m.index > at) out.push({ kind: "text", text: note.slice(at, m.index) });
    out.push(m[1] !== undefined ? { kind: "sup", text: m[1] } : m[2] !== undefined ? { kind: "sub", text: m[2] } : { kind: "maths", text: m[3] });
    at = m.index + m[0].length;
  }
  if (at < note.length) out.push({ kind: "text", text: note.slice(at) });
  return out;
}

const size = (it: NoteItem) => Math.hypot(it.transform[0], it.transform[1]);

/**
 * One box's text items (in drawing order) as marked text. The box's commonest size is its text size: a smaller item is a
 * raised power (or a subscript, when its baseline is below the line's), a larger one a maths letter (the maths serif prints 1.15 times larger). A gap wider than a sixth of the
 * text size between two items on a line is a space; a new line is a space.
 */
export function boxNote(items: readonly NoteItem[]): string {
  const shown = items.filter((it) => it.str.trim());
  if (!shown.length) return "";
  // Counted by characters, so a box full of short letters and powers ("Is a²b³c⁴?") still finds its text size; a tie
  // goes to the smaller size, as letters print larger than the text.
  const counts = new Map<number, number>();
  for (const it of shown) {
    const s = Math.round(size(it) * 10) / 10;
    counts.set(s, (counts.get(s) ?? 0) + it.str.trim().length);
  }
  const base = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  const tokens: NoteToken[] = [];
  let lineY: number | undefined;
  let end: number | undefined;
  for (const it of shown) {
    const s = size(it);
    const x = it.transform[4], y = it.transform[5];
    // PDF y grows upwards: a small item whose baseline is below the line's is a subscript.
    const kind: NoteToken["kind"] = s < base * 0.85 ? (lineY !== undefined && y < lineY - base * 0.05 ? "sub" : "sup") : s > base * 1.08 ? "maths" : "text";
    const newLine = kind !== "sup" && kind !== "sub" && lineY !== undefined && Math.abs(y - lineY) > base * 0.5;
    const gap = end === undefined ? 0 : x - end;
    if (tokens.length && (newLine || gap > base / 6)) tokens.push({ kind: "text", text: " " });
    tokens.push({ kind, text: kind === "text" ? it.str : it.str.trim() });
    if (kind !== "sup" && kind !== "sub") lineY = y;
    // pdf.js gives each item's width; without one, half the size a character is a fair guess.
    end = x + (it.width ?? it.str.length * s * 0.5);
  }
  return noteMarkup(tokens);
}

/** The band's text either side of the page's centre: Watch for on the left, Ask on the right, marked as `boxNote`. */
export function bandBoxes(items: readonly NoteItem[], page: { width: number; height: number }): { left: string; right: string } {
  const top = page.height - NOTE_BAND.bottom * MM, bottom = page.height - NOTE_BAND.top * MM;
  const left: NoteItem[] = [], right: NoteItem[] = [];
  for (const item of items) {
    const [x, y] = [item.transform[4], item.transform[5]];
    if (y < top || y > bottom || !item.str.trim() || /^Page \d+$/.test(item.str.trim())) continue;
    (x < page.width / 2 ? left : right).push(item);
  }
  return { left: boxNote(left), right: boxNote(right) };
}

/** The Watch for and Ask notes in a footer band, without their labels, or nothing when the band holds no note. */
export function bandNotes(items: readonly NoteItem[], page: { width: number; height: number }): { watch?: string; ask?: string } {
  const { left, right } = bandBoxes(items, page);
  if (!/^Watch for\b/i.test(left)) return {};
  return { watch: left.replace(/^Watch for:?\s*/i, ""), ask: right.replace(/^Ask:?\s*/i, "") || undefined };
}
