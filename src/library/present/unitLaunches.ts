/**
 * Model boards in a unit booklet (Tim, 8 Dec 2026; docs/tools/PRESENT-BOOKLETS.md "Model board"): a unit booklet has no
 * source of its own, so Present gathers its lessons' launches and finds each lesson's pages in it by their printed words.
 */
import type { LaunchSource, LaunchSpot } from "../../../packages/resource-core/src/booklet-launch";

/** Letters and digits only, lower case: printed words as a PDF's text gives them back (fractions, spacing and italics vary). */
export const plain = (t: string) => t.replace(/\*\*|[{}]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
/**
 * How many pages into a unit booklet a lesson's own side 1 falls: every Worked example, Our turn and launched question
 * of the lesson is found by its first words on exactly one page, and all agree (two cards at least). Null when the unit holds another
 * version of the lesson (or not this lesson), so no Model button is ever placed on the wrong card.
 */
export function unitOffset(pages: string[], source: LaunchSource, spots: LaunchSpot[]): number | null {
  const lesson = (l: number) => source.booklet.document.lessons[l];
  const firstWords = (l: number, sec: number, card: number) => {
    const item = lesson(l)?.sections[sec]?.cards[card]?.items.find((i) => i.type === "text") as { text?: string } | undefined;
    const words = plain(item?.text ?? "");
    return words.length >= 16 ? words.slice(0, 32) : null;
  };
  const offsets = new Set<number>();
  let marked = 0;
  for (const spot of spots) {
    const l = source.launches[spot.launch]?.lesson ?? 0;
    const marks: [string | null, number][] = [[firstWords(l, source.launches[spot.launch].section, source.launches[spot.launch].card), spot.side],
      ...(spot.model?.cards ?? []).map((c): [string | null, number] => [firstWords(l, spot.model!.section, c.card), c.side])];
    for (const [words, side] of marks) {
      if (!words) continue;
      const on = pages.flatMap((p, i) => (p.includes(words) ? [i + 1] : []));
      if (on.length !== 1) continue;
      offsets.add(on[0] - side);
      marked++;
    }
  }
  // Two cards at least, all agreeing.
  return offsets.size === 1 && marked >= 2 ? [...offsets][0] : null;
}
