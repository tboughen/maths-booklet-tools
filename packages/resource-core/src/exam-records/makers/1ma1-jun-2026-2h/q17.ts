/**
 * June 2026 2H Q17: a U-shaped graph y = f(x) is drawn on a grid (x from −6 to 7, y from −7 to 7). Pupils sketch
 * y = −f(x − p): move the graph p squares right and reflect it in the x-axis, so the turning point (h, c) goes to
 * (h + p, −c) and every point (x, y) to (x + p, −y).
 *
 * The curve: turning point (h, c); 2 squares either side it is a2 higher (a quadratic piece, s·u² with s = a2/4), and
 * 3 squares either side 2·a2 higher (straight on from there with the same gradient, so the curve is smooth). Its ends,
 * its turning point and the two points 2 squares out all sit on grid crossings, as on the paper.
 *
 * Difficulty kept: the same curve shape, 6 squares wide, with five whole-number key points; the same pair of
 * transformations in the same form (a minus outside, "x − p" inside with p a whole number 2 to 5, so the shift is to
 * the right, against the sign); the turning point below the x-axis and the points 2 out above it (so the curve crosses
 * the x-axis between grid lines and the image's turning point is above it); the curve's turning point left of the
 * y-axis and the image's right of it; the curve and its image both inside the grid, off its outer lines. Variety comes
 * from the turning point's place (h, c), the shift p and the curve's height (a2 = 3 or 4).
 */
import type { ExamMaker } from "../../maker";
import { point, type Pt } from "../../../families/gm13-movement";

/** h, c: the turning point; a2: the rise 2 squares out (the ends rise 2·a2); p: the shift right. */
type V = { h: number; c: number; a2: number; p: number };

const NB = "\u00a0";
const X_MIN = -6, X_MAX = 7, Y_LIM = 7;
const r3 = (n: number) => Math.round(n * 1000) / 1000 + 0;

/** The rise of the curve u squares from its turning point. */
const rise = (v: V, u: number) => {
  const a = Math.abs(u);
  return a <= 2 ? (v.a2 / 4) * a * a : v.a2 + v.a2 * (a - 2);
};
/** f itself, on its domain [h − 3, h + 3]. */
const f = (v: V, x: number) => v.c + rise(v, x - v.h);

/** The key points of f: left end, 2 out on the left, turning point, 2 out on the right, right end. */
const keyPoints = (v: V): Pt[] => [-3, -2, 0, 2, 3].map((u) => ({ x: v.h + u, y: v.c + rise(v, u) }));

/** First way: each key point moved by the rule (x, y) → (x + p, −y). Returns left end, turning point, right end. */
const imageByRule = (v: V): Pt[] => {
  const K = keyPoints(v).map((q) => ({ x: q.x + v.p, y: -q.y + 0 }));
  return [K[0], K[2], K[4]];
};
const pts = (p: Pt[]) => p.map(point).join(", ");
const say = (p: Pt[]) => `Graph through ${pts(p)}`;

/**
 * Second way: build g(x) = −f(x − p) as a function, find its domain from f's (x − p must lie in [h − 3, h + 3]), then
 * its ends and its highest point by a search along the domain.
 */
function imageByFunction(v: V): Pt[] {
  const lo = v.h - 3 + v.p, hi = v.h + 3 + v.p;
  const g = (x: number) => -f(v, x - v.p);
  let best = { x: lo, y: g(lo) };
  const n = 2400;
  for (let i = 0; i <= n; i++) {
    const x = lo + ((hi - lo) * i) / n, y = g(x);
    if (y > best.y + 1e-12) best = { x, y };
  }
  const round = (q: Pt) => ({ x: Math.round(q.x) + 0, y: Math.round(q.y) + 0 });
  return [round({ x: lo, y: g(lo) }), round(best), round({ x: hi, y: g(hi) })];
}

const STEPS = 24; // 25 points on each curve, every quarter square
const curve = (v: V, image: boolean): Pt[] =>
  Array.from({ length: STEPS + 1 }, (_, i) => {
    const u = -3 + (6 * i) / STEPS;
    const x = v.h + u, y = v.c + rise(v, u);
    return image ? { x: r3(x + v.p), y: r3(-y) } : { x: r3(x), y: r3(y) };
  });

const inside = (q: Pt) => q.x > X_MIN && q.x < X_MAX && Math.abs(q.y) < Y_LIM;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q17",
  version: 1,
  title: "Sketch y = −f(x − p) from a given graph",
  draw(r) {
    for (let i = 0; i < 300; i++) {
      const a2 = r.pick([3, 4]);
      const v: V = { h: r.pick([-2, -1]), c: r.int(-3, -1), a2, p: r.int(2, 5) };
      if (!maker.problems(v).length) return v;
    }
    return null;
  },
  problems(v) {
    const out: string[] = [];
    if (![v.h, v.c, v.a2, v.p].every(Number.isInteger)) out.push("All values are whole numbers.");
    if (v.a2 < 3 || v.a2 > 4) out.push("The curve rises 3 or 4 squares 2 out from its turning point.");
    if (v.p < 2 || v.p > 5) out.push("The shift right is 2 to 5 squares.");
    if (v.c >= 0 || v.c + v.a2 <= 0) out.push("The turning point is below the x-axis and the points 2 out are above it.");
    if (v.h >= 0 || v.h + v.p <= 0) out.push("The curve's turning point is left of the y-axis and the image's right of it.");
    const K = keyPoints(v), I = keyPoints(v).map((q) => ({ x: q.x + v.p, y: -q.y + 0 }));
    if (![...K, ...I].every(inside)) out.push("The curve and its image lie inside the grid, off its outer lines.");
    return out;
  },
  answers: (v) => ({ "17": say(imageByRule(v)) }),
  checks: (v) => ({ "17": say(imageByFunction(v)) }),
  key: (v) => `${v.h}|${v.c}|${v.a2}|${v.p}`,
  features(v) {
    return {
      curve: "U-shape 6 wide, five whole key points",
      transformation: "−f(x − p), p > 0",
      shift: v.p >= 2 && v.p <= 5 ? "2 to 5 right" : "other",
      height: v.c < 0 && v.c + v.a2 > 0 ? "turning point below, points 2 out above the x-axis" : "other",
      position: v.h < 0 && v.h + v.p > 0 ? "turning point left of the y-axis, image's right" : "other",
    };
  },
  slots(v) {
    const K = keyPoints(v), I = imageByRule(v);
    const nb = (s: string) => s.replace(", ", `,${NB}`);
    const reflected = [K[0], K[2], K[4]].map((q) => ({ x: q.x, y: -q.y + 0 }));
    const moved = [K[0], K[2], K[4]].map((q) => ({ x: q.x + v.p, y: q.y }));
    const s: Record<string, string | number> = {
      p: v.p,
      answer: say(I),
      i1: nb(point(I[0])), i2: nb(point(I[1])), i3: nb(point(I[2])),
      image: pts(I),
      mirror: pts(reflected),
      moved: pts(moved),
    };
    curve(v, false).forEach((q, i) => { s[`p${i}x`] = q.x; s[`p${i}y`] = q.y; });
    curve(v, true).forEach((q, i) => { s[`q${i}x`] = q.x; s[`q${i}y`] = q.y; });
    return s;
  },
};
export default maker;
