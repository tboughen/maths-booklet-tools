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
/** The pages one step of the edit view shows: one page, a pair (1-2, 3-4, …) or every page. */
export function visiblePages(count: number, view: PageView, at: number): number[] {
  if (count <= 0) return [];
  const i = Math.max(0, Math.min(count - 1, at));
  if (view === "all") return Array.from({ length: count }, (_, k) => k);
  if (view === "2") return [i - (i % 2), i - (i % 2) + 1].filter((k) => k < count);
  return [i];
}
