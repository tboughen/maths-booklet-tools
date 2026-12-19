/**
 * Model boards in a unit booklet (Tim, 8 Dec 2026; docs/tools/PRESENT-BOOKLETS.md "Model board"): a unit booklet has no
 * source of its own, so Present gathers its lessons' launches and finds each lesson's pages in it by their printed words.
 */
import type { LaunchSource, LaunchSpot } from "../../../packages/resource-core/src/booklet-launch";

/** Letters and digits only, lower case: printed words as a PDF's text gives them back (fractions, spacing and italics vary). */
/** Superscript digits fold to plain ones (NFKC), as a PDF's text gives x² back as "x2". */
export const plain = (t: string) => t.normalize("NFKC").replace(/\*\*|[{}]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
/**
 * How many pages into a unit booklet a lesson's own side 1 falls. Every Worked example, Our turn and launched question
 * of the lesson is looked for by its first words; each card found gives the offsets it allows (its words can open cards on
 * more than one page, as "What number is this?" does), and exactly one offset must fit every card found (two cards at least).
 * Null when the unit holds another version of the lesson (or not this lesson), so no Model button is ever placed on the wrong card.
 */
export function unitOffset(pages: string[], source: LaunchSource, spots: LaunchSpot[]): number | null {
  const lesson = (l: number) => source.booklet.document.lessons[l];
  const firstWords = (l: number, sec: number, card: number) => {
    const item = lesson(l)?.sections[sec]?.cards[card]?.items.find((i) => i.type === "text") as { text?: string } | undefined;
    const words = plain(item?.text ?? "");
    return words.length >= 8 ? words.slice(0, 32) : null;
  };
  let fits: Set<number> | null = null;
  let marked = 0;
  for (const spot of spots) {
    const l = source.launches[spot.launch]?.lesson ?? 0;
    const marks: [string | null, number][] = [[firstWords(l, source.launches[spot.launch].section, source.launches[spot.launch].card), spot.side],
      ...(spot.model?.cards ?? []).map((c): [string | null, number] => [firstWords(l, spot.model!.section, c.card), c.side])];
    for (const [words, side] of marks) {
      if (!words) continue;
      const allows = new Set<number>(pages.flatMap((p, i): number[] => (p.includes(words) && i + 1 - side >= 0 ? [i + 1 - side] : [])));
      if (!allows.size) continue;
      const kept: Set<number> = fits ? new Set<number>([...fits].filter((o: number) => allows.has(o))) : allows;
      fits = kept;
      marked++;
    }
  }
  // Two cards at least, and one place that fits them all.
  return fits?.size === 1 && marked >= 2 ? [...fits][0] : null;
}

/**
 * A unit board's number in its ink keys (`L<n>`), stable while lessons gain launches. Hand launches keep the numbers
 * they have had since 8 Dec 2026: lesson n's launch k is 5n + k + 1, or, past 99, one more than the number of hand
 * launches before it in the unit (whiteboards-only launches never count, so these keys do not move). Whiteboards-only
 * launches (12 Dec 2026) count from 1000 + 60 per lesson, so the two never meet.
 */
export function unitInk(lessonNumber: number, launch: number, whiteboards: boolean, handBefore: number): number {
  if (whiteboards) return 1000 + lessonNumber * 60 + launch;
  const n = lessonNumber * 5 + launch + 1;
  return n <= 99 ? n : handBefore + 1;
}
