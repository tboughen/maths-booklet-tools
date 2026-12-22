/**
 * June 2024 3H Q12: a shaded right triangle T sits on a −8 to 8 grid; pupils enlarge it by a negative whole scale
 * factor about the origin and draw the image.
 *
 * Difficulty kept: the same scale factor (−2) and the same centre (the origin), so the step count and the sign work
 * stay the same; the same triangle (legs 1 and 2 along grid lines, any of its 8 ways round) with every corner 1 to 3
 * squares from each axis, so T sits in one quadrant clear of the axes and the image lands 2 to 6 squares from each
 * axis in the opposite quadrant, inside the grid and off its outer lines. Only T's quadrant, place and way round change.
 */
import type { ExamMaker } from "../../maker";
import { frac } from "../../../engine/fraction";
import { box, imageByHand, imageByTool, orient, point, type Move, type Pt } from "../../../families/gm13-movement";

type V = { a: Pt[] };

const NB = "\u00a0";
const K = -2;
const TRIANGLE: Pt[] = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }];
const MOVE: Move = { kind: "enlarge", centre: { x: 0, y: 0 }, k: frac(K) };

const key = (p: Pt) => `${p.x},${p.y}`;
const sameSet = (a: Pt[], b: Pt[]) => a.length === b.length && a.map(key).sort().join(" ") === b.map(key).sort().join(" ");
const isTriangle = (a: Pt[]) => {
  if (a.length !== 3) return false;
  const b = box(a);
  return Array.from({ length: 8 }, (_, w) => orient(TRIANGLE, w)).some((o) => {
    const ob = box(o);
    return sameSet(o.map((p) => ({ x: p.x - ob.x0 + b.x0, y: p.y - ob.y0 + b.y0 })), a);
  });
};
const nb = (s: string) => s.replace(/ /g, NB);
const pts = (p: Pt[]) => p.map((q) => nb(point(q))).join(", ");
const answer = (p: Pt[]) => `Triangle at ${pts(p)}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q12",
  version: 1,
  title: "Enlarge a triangle by a negative scale factor about the origin",
  draw(r) {
    for (let i = 0; i < 200; i++) {
      const base = orient(TRIANGLE, r.int(0, 7));
      const b = box(base);
      const sx = r.pick([1, -1]), sy = r.pick([1, -1]);
      const at = { x: r.int(1, 3 - (b.x1 - b.x0)), y: r.int(1, 3 - (b.y1 - b.y0)) };
      const a = base.map((p) => ({ x: sx * (p.x - b.x0 + at.x) + 0, y: sy * (p.y - b.y0 + at.y) + 0 }));
      const v: V = { a };
      if (!maker.problems(v).length) return v;
    }
    return null;
  },
  problems(v) {
    const out: string[] = [];
    if (!isTriangle(v.a)) out.push("T is the right triangle with legs 1 and 2 along grid lines, corners on grid crossings.");
    if (!v.a.every((p) => Number.isInteger(p.x) && Number.isInteger(p.y) && Math.abs(p.x) >= 1 && Math.abs(p.x) <= 3 && Math.abs(p.y) >= 1 && Math.abs(p.y) <= 3))
      out.push("Every corner of T is 1 to 3 squares from each axis.");
    else if (new Set(v.a.map((p) => `${Math.sign(p.x)},${Math.sign(p.y)}`)).size !== 1) out.push("T lies in one quadrant.");
    const img = imageByTool(v.a, MOVE);
    if (!img.every((p) => Math.abs(p.x) <= 7 && Math.abs(p.y) <= 7)) out.push("The image lies inside the grid, off its outer lines.");
    return out;
  },
  // First way: the Graph tool's own enlargement (the one that draws the answer).
  answers: (v) => ({ "12": answer(imageByTool(v.a, MOVE)) }),
  // Second way: each corner's position from the centre multiplied by −2 by hand, in exact fractions.
  checks: (v) => ({ "12": answer(imageByHand(v.a, MOVE)) }),
  key: (v) => v.a.map(key).sort().join(" "),
  features(v) {
    const signs = new Set(v.a.map((p) => `${Math.sign(p.x)},${Math.sign(p.y)}`));
    const inRange = v.a.every((p) => Math.abs(p.x) >= 1 && Math.abs(p.x) <= 3 && Math.abs(p.y) >= 1 && Math.abs(p.y) <= 3);
    return {
      shape: isTriangle(v.a) ? "right triangle 1 by 2" : "other",
      scaleFactor: K,
      centre: "origin",
      place: signs.size === 1 && inRange ? "one quadrant, 1 to 3 squares from each axis" : "other",
      answer: "drawn triangle",
    };
  },
  slots(v) {
    const img = imageByTool(v.a, MOVE);
    const s: Record<string, string | number> = { image: pts(img), answer: answer(img), T: pts(v.a) };
    v.a.forEach((p, i) => { s[`a${i + 1}x`] = p.x; s[`a${i + 1}y`] = p.y; });
    img.forEach((p, i) => { s[`b${i + 1}x`] = p.x; s[`b${i + 1}y`] = p.y; });
    return s;
  },
};
export default maker;
