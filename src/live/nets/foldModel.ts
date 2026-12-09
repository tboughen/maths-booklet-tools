/**
 * Folding a net live on the board (docs/tools/LIVE-TOOLS.md). Only what a real piece of card could do moves:
 *
 * - Faces are the net's printed rectangles (cubes and cuboids). Any other face shape leaves the net flat.
 * - A fold line inside a loop of faces, such as the middle of a 2 × 2 block, cannot bend, so that part stays flat.
 * - A face that would close onto a place another face already covers stops just short of it (Tim, 5 Dec 2026),
 *   and the faces beyond it stay flat against it.
 * - Faces fold towards the viewer (Tim, 5 Dec 2026), so pupils watch the box rise off the board.
 *
 * Coordinates are grid squares from the net's top-left corner, y down, z towards the viewer. Nothing here changes
 * a diagram or decides an answer: it only says how far each face may turn.
 */
import { asRect } from "../../../packages/net-core/src/fold";
import type { Net } from "../../../packages/net-core/src/index";

export type Side = "right" | "left" | "down" | "up";
export type Rect = { x0: number; y0: number; x1: number; y1: number };
/** A 4 × 4 matrix, row-major, acting on column vectors [x, y, z, 1]. */
export type M4 = number[];

export type FoldFace = {
  /** Index into the net's faces. */
  face: number;
  rect: Rect;
  /** The face it turns against, or -1 for the face that stays on the board. */
  parent: number;
  side: Side | null;
  /** The largest fold, 0 to 1 of a right angle: 1 for a free hinge, STOP when it would hit another face, 0 when it cannot bend. */
  limit: number;
};
export type FoldModel = { faces: FoldFace[]; root: number; foldable: boolean; bounds: Rect };

/** How far a face that would land on another one turns before it stops. */
export const STOP = 0.88;
const EPS = 1e-6;

export const identity = (): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export function mul(a: M4, b: M4): M4 {
  const r = Array(16).fill(0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[i * 4 + j] += a[i * 4 + k] * b[k * 4 + j];
  return r;
}
export const translate = (x: number, y: number, z: number): M4 => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1];
export const rotX = (a: number): M4 => {
  const c = Math.cos(a), s = Math.sin(a);
  return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1];
};
export const rotY = (a: number): M4 => {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1];
};
export const apply = (m: M4, p: [number, number, number]): [number, number, number] => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
  m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
  m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
];

/** Which side of `a` the face `b` joins along a whole shared edge, or null if they do not share one. */
export function joinSide(a: Rect, b: Rect): Side | null {
  const same = (p: number, q: number) => Math.abs(p - q) < EPS;
  const vertical = same(a.y0, b.y0) && same(a.y1, b.y1), horizontal = same(a.x0, b.x0) && same(a.x1, b.x1);
  if (vertical && same(a.x1, b.x0)) return "right";
  if (vertical && same(a.x0, b.x1)) return "left";
  if (horizontal && same(a.y1, b.y0)) return "down";
  if (horizontal && same(a.y0, b.y1)) return "up";
  return null;
}

/** The turn of a child face about the edge it shares with its parent, by `k` of a right angle, towards the viewer. */
export function hinge(parent: Rect, side: Side, k: number): M4 {
  const a = (k * Math.PI) / 2;
  if (side === "right") return mul(translate(parent.x1, 0, 0), mul(rotY(-a), translate(-parent.x1, 0, 0)));
  if (side === "left") return mul(translate(parent.x0, 0, 0), mul(rotY(a), translate(-parent.x0, 0, 0)));
  if (side === "down") return mul(translate(0, parent.y1, 0), mul(rotX(a), translate(0, -parent.y1, 0)));
  return mul(translate(0, parent.y0, 0), mul(rotX(-a), translate(0, -parent.y0, 0)));
}

/** Each face's place in 3D for the given folds (one number per face in `model.faces` order, each 0 to 1). */
export function placeFaces(model: FoldModel, folds: readonly number[]): M4[] {
  const out: M4[] = Array(model.faces.length);
  model.faces.forEach((f, i) => {
    out[i] = f.parent < 0 ? identity() : mul(out[f.parent], hinge(model.faces[f.parent].rect, f.side!, Math.min(folds[i] ?? 0, f.limit)));
  });
  return out;
}

/** Where a placed face lies: its box in 3D, which is flat along one axis. */
function placedBox(m: M4, r: Rect) {
  const pts = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]].map(([x, y]) => apply(m, [x, y, 0]));
  return [0, 1, 2].map((a) => [Math.min(...pts.map((p) => p[a])), Math.max(...pts.map((p) => p[a]))]);
}
/** True when two placed faces lie in the same plane and cover some of the same area. */
function overlaps(a: number[][], b: number[][]) {
  const flat = (x: number[][]) => x.findIndex(([lo, hi]) => hi - lo < 1e-3);
  const fa = flat(a);
  if (fa < 0 || fa !== flat(b) || Math.abs(a[fa][0] - b[fa][0]) > 1e-3) return false;
  return [0, 1, 2].every((k) => k === fa || Math.min(a[k][1], b[k][1]) - Math.max(a[k][0], b[k][0]) > 1e-3);
}

/** The faces shown to pupils, in fold order, with how far each may turn. */
export function foldModel(net: Net): FoldModel {
  const shown = net.faces.map((f, i) => ({ f, i })).filter(({ f }) => f.show === "show");
  const rects = shown.map(({ f }) => asRect(f.points));
  const flatBounds = (rs: Rect[]): Rect =>
    rs.length ? { x0: Math.min(...rs.map((r) => r.x0)), y0: Math.min(...rs.map((r) => r.y0)), x1: Math.max(...rs.map((r) => r.x1)), y1: Math.max(...rs.map((r) => r.y1)) } : { x0: 0, y0: 0, x1: 1, y1: 1 };
  if (!shown.length || rects.some((r) => !r)) {
    // Prisms, pyramids and curved nets are shown flat: their folds are not right angles.
    return { faces: [], root: -1, foldable: false, bounds: flatBounds(rects.filter((r): r is NonNullable<typeof r> => !!r)) };
  }
  const R = rects as Rect[];
  const n = R.length;
  const joins: { other: number; side: Side }[][] = R.map(() => []);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) { const s = joinSide(R[i], R[j]); if (s) joins[i].push({ other: j, side: s }); }
  // The face with the most neighbours stays on the board, so a block of faces lies flat as one piece.
  let root = 0;
  for (let i = 1; i < n; i++) if (joins[i].length > joins[root].length) root = i;
  const parent = Array(n).fill(-1), side: (Side | null)[] = Array(n).fill(null), order = [root], seen = new Set([root]);
  for (let q = 0; q < order.length; q++) for (const j of joins[order[q]]) if (!seen.has(j.other)) { seen.add(j.other); parent[j.other] = order[q]; side[j.other] = j.side; order.push(j.other); }
  const joined = seen.size;
  // Faces in another piece (a hidden face can split a net) are still drawn, flat where they are printed.
  for (let i = 0; i < n; i++) if (!seen.has(i)) { seen.add(i); order.push(i); }
  // A hinge whose faces stay joined some other way round sits in a loop, and card cannot bend there.
  const joinedWithout = (a: number, b: number) => {
    const reach = new Set([root]), stack = [root];
    while (stack.length) { const i = stack.pop()!; for (const j of joins[i]) { if ((i === a && j.other === b) || (i === b && j.other === a)) continue; if (!reach.has(j.other)) { reach.add(j.other); stack.push(j.other); } } }
    return reach.size === joined;
  };
  const pos = new Map(order.map((f, k) => [f, k]));
  const faces: FoldFace[] = order.map((f) => ({ face: shown[f].i, rect: R[f], parent: parent[f] < 0 ? -1 : pos.get(parent[f])!, side: side[f], limit: parent[f] < 0 ? 0 : joinedWithout(f, parent[f]) ? 0 : 1 }));
  // Faces that would close onto a place already taken stop short, and anything hanging off them stays flat against them.
  const model: FoldModel = { faces, root: 0, foldable: true, bounds: flatBounds(R) };
  const taken: number[][][] = [], stopped = new Set<number>(), placed: M4[] = [];
  faces.forEach((f, k) => {
    if (f.parent >= 0 && stopped.has(f.parent)) { f.limit = 0; stopped.add(k); }
    const full = f.parent < 0 ? identity() : mul(placed[f.parent], hinge(faces[f.parent].rect, f.side!, f.limit));
    const box = placedBox(full, f.rect);
    if (f.limit === 1 && taken.some((t) => overlaps(t, box))) {
      f.limit = STOP;
      stopped.add(k);
      placed[k] = mul(placed[f.parent], hinge(faces[f.parent].rect, f.side!, STOP));
    } else {
      placed[k] = full;
      taken.push(box);
    }
  });
  model.foldable = faces.some((f) => f.limit > 0);
  return model;
}

/** True when every face can fold all the way: the net closes into a box (or an open box). */
export const closes = (model: FoldModel) => model.foldable && model.faces.filter((f) => f.parent < 0).length === 1 && model.faces.every((f) => f.parent < 0 || f.limit === 1);

/**
 * Folding one face at a time (Tim, 9 December 2026: one step sequence with Back). Each step folds the next face that
 * can fold as far as it goes; Back lays the last folded one flat again. `folds` holds how far each face is turned,
 * 0 to 1 (the slider turns them all together).
 */
export const foldOrder = (model: FoldModel) => model.faces.flatMap((f, i) => (f.limit > 0 ? [i] : []));
const isDone = (model: FoldModel, folds: readonly number[], i: number) => (folds[i] ?? 0) >= model.faces[i].limit - 1e-3;
export const foldAt = (model: FoldModel, folds: readonly number[]) => foldOrder(model).filter((i) => isDone(model, folds, i)).length;
export function foldNext(model: FoldModel, folds: readonly number[]): number[] {
  const i = foldOrder(model).find((k) => !isDone(model, folds, k));
  return model.faces.map((f, k) => (k === i ? 1 : Math.min(folds[k] ?? 0, f.limit)));
}
export function foldBack(model: FoldModel, folds: readonly number[]): number[] {
  const order = foldOrder(model);
  const turned = order.filter((k) => (folds[k] ?? 0) > 1e-3);
  // The slider turns every face part way: Back from there lays them all flat.
  if (turned.some((k) => !isDone(model, folds, k))) return model.faces.map(() => 0);
  const last = turned[turned.length - 1];
  return model.faces.map((f, k) => (k === last ? 0 : Math.min(folds[k] ?? 0, f.limit)));
}
