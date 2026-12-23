/**
 * Which old item each newly typed item continues, so what pupils see (a pupil space, a left-out label) follows the
 * text rather than the position. Typing "7 → +1 → ×4 → +3 → ?" over "7 → ×4 → +3 → ?" (with +3 a pupil space) keeps
 * +3 a pupil space; deleting the first of two items does not hand its states to the second.
 *
 * 1. Each typed text takes an unused old item with the same text, the nearest one first.
 * 2. Optionally (`similar`), an unmatched item takes the unused old item it most resembles (score above 0).
 * 3. Any other item takes the old item at the same place relative to its matched neighbours, if that is unused and
 *    lies between them. An item with no matched neighbour falls back to its own position.
 *
 * Returns, for each typed text, the old item it continues, or undefined for a new item.
 */
export function matchPrior<T>(
  old: readonly T[],
  texts: readonly string[],
  textOf: (item: T) => string,
  similar?: (item: T, text: string) => number,
): (T | undefined)[] {
  const map: (number | undefined)[] = texts.map(() => undefined);
  const used = new Set<number>();
  // 1. Same text, nearest first.
  texts.forEach((text, i) => {
    if (!text) return;
    let best: number | undefined;
    old.forEach((item, j) => {
      if (used.has(j) || textOf(item) !== text) return;
      if (best === undefined || Math.abs(j - i) < Math.abs(best - i)) best = j;
    });
    if (best !== undefined) {
      map[i] = best;
      used.add(best);
    }
  });
  // 2. Most alike.
  if (similar)
    texts.forEach((text, i) => {
      if (map[i] !== undefined || !text) return;
      let best: number | undefined,
        score = 0;
      old.forEach((item, j) => {
        if (used.has(j)) return;
        const s = similar(item, text);
        if (s > score || (s === score && s > 0 && best !== undefined && Math.abs(j - i) < Math.abs(best - i))) {
          best = j;
          score = s;
        }
      });
      if (best !== undefined) {
        map[i] = best;
        used.add(best);
      }
    });
  // 3. Position, relative to matched neighbours (computed from the matches so far, so the order of filling is stable).
  const anchors = [...map];
  texts.forEach((_, i) => {
    if (map[i] !== undefined) return;
    let p = i - 1;
    while (p >= 0 && anchors[p] === undefined) p--;
    let q = i + 1;
    while (q < texts.length && anchors[q] === undefined) q++;
    const lo = p >= 0 ? anchors[p]! : -1,
      hi = q < texts.length ? anchors[q]! : old.length;
    const cand = p >= 0 ? lo + (i - p) : q < texts.length ? hi - (q - i) : i;
    if (cand > lo && cand < hi && cand >= 0 && cand < old.length && !used.has(cand)) {
      map[i] = cand;
      used.add(cand);
    }
  });
  return map.map((j) => (j === undefined ? undefined : old[j]));
}
