/** How many pages the edit view shows at once (Tim 29 Nov 2026: one by default, two, or all). */
export type PageView = "1" | "2" | "all";
export const VIEW_KEY = "maths-booklet-tools:booklet:page-view";
export const readView = (): PageView => {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return v === "2" || v === "all" ? v : "1";
  } catch {
    return "1";
  }
};
/**
 * The pages (0-based, as rendered) one step of the edit view shows, from `first` (the cover is skipped for a
 * one-lesson booklet) to the last page: the page `at`, the facing pair it is in (printed pages 2-3, 4-5, …,
 * with the cover alone), or every page.
 */
export function visiblePages(total: number, view: PageView, at: number, first = 0): number[] {
  if (total <= first) return [];
  const i = Math.max(first, Math.min(total - 1, at));
  if (view === "all") return Array.from({ length: total - first }, (_, k) => k + first);
  if (view === "2" && i >= 1) {
    const s = i - ((i - 1) % 2);
    return [s, s + 1].filter((k) => k >= first && k < total);
  }
  return [i];
}
