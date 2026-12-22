/**
 * June 2024 2H Q21: a U-shaped graph y = g(x) is drawn on a −6 to 6 grid (the lower half of an ellipse: two ends at
 * the same height, one lowest point between them, all three on grid crossings). Pupils draw y = g(−x) + k: reflect the
 * graph in the y-axis, then move it up k squares.
 *
 * Difficulty kept: the same kind of curve (a lower half-ellipse, 4 or 6 squares wide and 2 to 4 deep) with its ends and
 * lowest point on whole-number crossings; the curve straddles the y-axis off-centre (so the reflection really moves it
 * and the image overlaps the original's x-range); its ends sit above the x-axis and its lowest point below; the same
 * pair of transformations (reflection in the y-axis, then a translation up by a positive whole number 1 to 3); the
 * original and the image both lie inside the grid, off its outer lines, and no key point of the image lands on a key
 * point of the original.
 */
import type { ExamMaker } from "../../maker";
import { point, type Pt } from "../../../families/gm13-movement";

/** cx, cy: the centre of the ellipse (the ends' midpoint); a: half-width; b: depth; k: the upward shift. */
type V = { cx: number; cy: number; a: number; b: number; k: number };

const NB = "\u00a0";
const LIMIT = 5;
const STEPS = 24; // 25 points on each curve
const r3 = (n: number) => Math.round(n * 1000) / 1000 + 0;

/** The key points of g: left end, lowest point, right end. */
const keyPoints = (v: V): Pt[] => [
  { x: v.cx - v.a, y: v.cy },
  { x: v.cx, y: v.cy - v.b },
  { x: v.cx + v.a, y: v.cy },
];
/** First way: each key point moved by the rules, (x, y) → (−x, y + k), sorted left to right. */
const imageByRule = (v: V): Pt[] => keyPoints(v).map((p) => ({ x: -p.x + 0, y: p.y + v.k })).sort((p, q) => p.x - q.x);
const pts = (p: Pt[]) => p.map(point).join(", ");
const say = (p: Pt[]) => `Graph through ${pts(p)}`;

/** g itself, as a function on its domain. */
const g = (v: V, x: number) => v.cy - v.b * Math.sqrt(Math.max(0, 1 - ((x - v.cx) / v.a) ** 2));

/**
 * Second way: build h(x) = g(−x) + k as a function, find its domain from g's, then its ends and its lowest point by a
 * search along the domain.
 */
function imageByFunction(v: V): Pt[] {
  const lo = -(v.cx + v.a), hi = -(v.cx - v.a); // −x must lie in [cx − a, cx + a]
  const h = (x: number) => g(v, -x) + v.k;
  let best = { x: lo, y: h(lo) };
  const n = 2400;
  for (let i = 0; i <= n; i++) {
    const x = lo + ((hi - lo) * i) / n, y = h(x);
    if (y < best.y - 1e-12) best = { x, y };
  }
  const round = (p: Pt) => ({ x: Math.round(p.x) + 0, y: Math.round(p.y) + 0 });
  return [round({ x: lo, y: h(lo) }), round(best), round({ x: hi, y: h(hi) })];
}

const curve = (v: V, image: boolean): Pt[] =>
  Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = (Math.PI * i) / STEPS;
    const x = v.cx + v.a * Math.cos(t), y = v.cy - v.b * Math.sin(t);
    return image ? { x: r3(-x), y: r3(y + v.k) } : { x: r3(x), y: r3(y) };
  });

const inside = (p: Pt) => Math.abs(p.x) <= LIMIT && Math.abs(p.y) <= LIMIT;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q21",
  version: 1,
  title: "Draw y = g(−x) + k from a given graph",
  draw(r) {
    for (let i = 0; i < 300; i++) {
      const a = r.pick([2, 3]);
      const cx = r.pick([-1, 1, ...(a === 3 ? [-2, 2] : [])]);
      const v: V = { cx, cy: r.int(1, 4), a, b: r.int(2, 4), k: r.int(1, 3) };
      if (!maker.problems(v).length) return v;
    }
    return null;
  },
  problems(v) {
    const out: string[] = [];
    if (![v.cx, v.cy, v.a, v.b, v.k].every(Number.isInteger)) out.push("All values are whole numbers.");
    if (v.a < 2 || v.a > 3) out.push("The curve is 4 or 6 squares wide.");
    if (v.b < 2 || v.b > 4) out.push("The curve is 2 to 4 squares deep.");
    if (v.k < 1 || v.k > 3) out.push("The upward shift is 1 to 3 squares.");
    if (v.cx === 0 || Math.abs(v.cx) >= v.a) out.push("The curve straddles the y-axis, off-centre.");
    if (v.cy <= 0 || v.cy - v.b >= 0) out.push("The ends are above the x-axis and the lowest point below it.");
    const K = keyPoints(v), I = imageByRule(v);
    if (![...K, ...I].every(inside)) out.push("The curve and its image lie inside the grid, off its outer lines.");
    if (I.some((p) => K.some((q) => q.x === p.x && q.y === p.y))) out.push("No key point of the image is a key point of the curve.");
    return out;
  },
  answers: (v) => ({ "21": say(imageByRule(v)) }),
  checks: (v) => ({ "21": say(imageByFunction(v)) }),
  key: (v) => `${v.cx}|${v.cy}|${v.a}|${v.b}|${v.k}`,
  features(v) {
    return {
      curve: "lower half-ellipse, key points whole",
      transformation: "g(−x) + k, k > 0",
      position: v.cx !== 0 && Math.abs(v.cx) < v.a ? "straddles the y-axis, off-centre" : "other",
      height: v.cy > 0 && v.cy - v.b < 0 ? "ends above, lowest point below the x-axis" : "other",
      shift: v.k >= 1 && v.k <= 3 ? "1 to 3 up" : "other",
    };
  },
  slots(v) {
    const K = keyPoints(v), I = imageByRule(v);
    const s: Record<string, string | number> = {
      k: v.k,
      answer: say(I),
      g1: point(K[0]), g2: point(K[1]), g3: point(K[2]),
      keys: pts(K),
      image: pts(I),
      i1: point({ x: -K[0].x + 0, y: K[0].y + v.k }), i2: point({ x: -K[1].x + 0, y: K[1].y + v.k }), i3: point({ x: -K[2].x + 0, y: K[2].y + v.k }),
      mirror: pts(K.map((p) => ({ x: -p.x + 0, y: p.y })).sort((p, q) => p.x - q.x)),
      lifted: pts(K.map((p) => ({ x: p.x, y: p.y + v.k }))),
      // The curve's label sits above the end further from the y-axis, on the outside.
      lx: v.cx > 0 ? v.cx + v.a : v.cx - v.a,
      ly: v.cy,
      ly2: r3(v.cy - 0.12),
      lside: v.cx > 0 ? "above-left" : "above-right",
    };
    curve(v, false).forEach((p, i) => { s[`p${i}x`] = p.x; s[`p${i}y`] = p.y; });
    curve(v, true).forEach((p, i) => { s[`q${i}x`] = p.x; s[`q${i}y`] = p.y; });
    for (const key of ["g1", "g2", "g3", "i1", "i2", "i3"]) s[key] = String(s[key]).replace(", ", `,${NB}`);
    return s;
  },
};
export default maker;
