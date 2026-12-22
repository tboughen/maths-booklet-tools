import { boxValueNames, groupedKind, type Envelope } from "../../packages/chart-core/src/index";

type Doc = Envelope["document"];
type Shown = "show" | "hidden";
/** One drawn item: what pupils see of it, and how to set it. */
type Item = { get: () => Shown; set: (s: Shown) => void };

/**
 * The items a pupil draws on this kind of chart: bars, line points and plotted points; grouped
 * classes (histogram bars, polygon and cumulative frequency points); box-plot values; stems and
 * leaves; time-series values. The "What pupils see" summary counts exactly these (STA-10).
 */
function drawnItems(d: Doc): Item[] {
  const prop = <T extends object, K extends keyof T>(o: T, k: K): Item => ({ get: () => o[k] as Shown, set: (s) => void (o[k] = s as T[K]) });
  if (groupedKind(d.kind) && d.grouped) {
    const second = d.kind === "polygon" && d.grouped.polygon.second;
    return d.grouped.classes.flatMap((c) => [prop(c, "graph"), ...(second ? [prop(c, "graph2")] : [])]);
  }
  if (d.kind === "boxplot" && d.boxplot) return d.boxplot.rows.flatMap((r) => boxValueNames.map((k) => prop(r[k], "show")));
  if (d.kind === "stemleaf" && d.stemleaf) return d.stemleaf.rows.flatMap((r) => [prop(r, "stemShow"), prop(r, "leavesShow")]);
  if (d.kind === "timeseries" && d.timeseries) {
    const second = !!d.timeseries.second;
    return d.timeseries.points.flatMap((p) => [prop(p, "show"), ...(second ? [prop(p, "show2")] : [])]);
  }
  return [...d.series.flatMap((x) => x.values.map((c) => prop(c, "show"))), ...(d.kind === "scatter" ? (d.scatter?.points ?? []).map((p) => prop(p, "show")) : [])];
}
/** What pupils see of each drawn item. */
export const drawnStates = (d: Doc): Shown[] => drawnItems(d).map((x) => (x.get() === "hidden" ? "hidden" : "show"));
/** Every drawn item shown, or every one left for pupils to draw (a new envelope). */
export function setDrawn(e: Envelope, show: Shown): Envelope {
  const n = structuredClone(e);
  for (const x of drawnItems(n.document)) x.set(show);
  return n;
}
/** One grouped class (its second polygon point with `second`): drawn, or left for pupils to draw. */
export function toggleClass(e: Envelope, category: number, second: boolean): Envelope | null {
  const n = structuredClone(e),
    c = groupedKind(n.document.kind) ? n.document.grouped?.classes[category] : undefined;
  if (!c) return null;
  const k = second ? "graph2" : "graph";
  c[k] = c[k] === "hidden" ? "show" : "hidden";
  return n;
}
