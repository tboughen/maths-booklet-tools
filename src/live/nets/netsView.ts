/** What the class has seen on the nets board, kept with the class's ink (LiveBoard.tsx). */
type View = { ax: number; ay: number };
/**
 * What the class has seen: which net, how far each face is folded, the dots, and how the board is turned. `build`
 * (adding or taking away squares) is for this lesson only: a saved view never reopens in it.
 */
export type NetsView = { net: number; folds: number[]; dots: number[]; turn: View | null; build?: boolean };
export const netsStart = (net = 0): NetsView => ({ net, folds: [], dots: [], turn: null });
/** A saved view, checked: anything odd starts flat. */
export function fitNetsView(v: unknown, nets: number): NetsView {
  const r = (v && typeof v === "object" ? v : {}) as Partial<Record<keyof NetsView, unknown>>;
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
  const net = Number.isInteger(r.net) && (r.net as number) >= 0 && (r.net as number) < nets ? (r.net as number) : 0;
  const t = r.turn as { ax?: unknown; ay?: unknown } | null | undefined;
  return {
    net,
    folds: Array.isArray(r.folds) ? r.folds.map((f) => Math.max(0, Math.min(1, num(f)))) : [],
    dots: Array.isArray(r.dots) ? r.dots.filter((d): d is number => Number.isInteger(d) && d >= 0) : [],
    turn: t && typeof t === "object" ? { ax: Math.max(-80, Math.min(80, num(t.ax))), ay: Math.max(-180, Math.min(180, num(t.ay))) } : null,
  };
}
