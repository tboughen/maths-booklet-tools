/**
 * June 2026 1H Q12: on a blank grid (x −2 to 12, y −6 to 6), pupils draw three boundary lines and shade (and label)
 * the region R that keeps three strict inequalities: y > c − m x (constant first), 2y − x > −k (given implicitly, so it
 * is rearranged or drawn from points) and y < h.
 *
 * Difficulty kept: the same three forms, signs and order (region above a falling line y = c − m x with a whole
 * gradient −2 or −3 and c > 0; region above the line 2y − x = −k, gradient 1/2, a negative right-hand side and a whole
 * y-intercept −k/2; region below a horizontal line at a small positive y); all three inequalities strict (dashed
 * lines); every line a side of a triangular R; the corners on y = h on grid crossings; the origin outside R, failing
 * only the first inequality (as the exam's); the whole region inside the fixed grid, clear of its outer lines, and big
 * enough to shade (10 squares or more). The grid stays the exam's grid.
 */
import type { ExamMaker } from "../../maker";
import { frac, sub, div, mul, add, type Fraction } from "../../../engine/fraction";

type V = { m: number; c: number; k: number; h: number };

const NB = "\u00a0";
/** The implicit line's y coefficient (the exam's 2y − x). */
const Q = 2;
/** The exam's grid. */
const X0 = -2, X1 = 12, Y0 = -6, Y1 = 6;
type P = { x: Fraction; y: Fraction };

const signed = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));
const num = (f: Fraction) => (f.d === 1 ? signed(f.n) : `${f.n < 0 ? "−" : ""}{${Math.abs(f.n)}/${f.d}}`);
const pointText = (p: P) => `(${num(p.x)},${NB}${num(p.y)})`;
const cornersText = (ps: P[]) => `${ps.slice(0, -1).map(pointText).join(", ")} and ${pointText(ps[ps.length - 1])}`;
const answerOf = (ps: P[]) => `Region R shaded and labelled: the triangle with corners ${cornersText(ps)}`;
const val = (f: Fraction) => f.n / f.d;

/**
 * First way: each corner from the two lines through it, exactly. A: y = c − m x meets y = h, x = (c − h)/m;
 * B: 2y − x = −k meets y = h, x = 2h + k; C: the sloping lines, c − m x = (x − k)/2, x = (2c + k)/(2m + 1).
 * Listed A, C, B (left top, bottom, right top).
 */
function corners(v: V): P[] {
  const A = { x: frac(v.c - v.h, v.m), y: frac(v.h) };
  const B = { x: frac(Q * v.h + v.k), y: frac(v.h) };
  const cx = frac(Q * v.c + v.k, Q * v.m + 1);
  const C = { x: cx, y: sub(frac(v.c), mul(frac(v.m), cx)) };
  return [A, C, B];
}

/** The three inequalities as half-planes α x + β y < γ. */
const planes = (v: V): [number, number, number][] => [
  [-v.m, -1, -v.c], // y > c − m x  ⇔  −m x − y < −c
  [1, -Q, v.k], // 2y − x > −k  ⇔  x − 2y < k
  [0, 1, v.h], // y < h
];
const keeps = (v: V, x: number, y: number) => planes(v).map(([al, be, ga]) => al * x + be * y < ga - 1e-9);

/** Second way: clip a large square by each half-plane in turn (Sutherland–Hodgman) and read the polygon left. */
function clipped(v: V): { pts: { x: number; y: number }[]; sides: number[] } {
  let poly = [{ x: -50, y: -50 }, { x: 50, y: -50 }, { x: 50, y: 50 }, { x: -50, y: 50 }];
  for (const [al, be, ga] of planes(v)) {
    const out: { x: number; y: number }[] = [];
    const f = (p: { x: number; y: number }) => ga - (al * p.x + be * p.y);
    poly.forEach((cur, i) => {
      const prev = poly[(i + poly.length - 1) % poly.length];
      const fc = f(cur), fp = f(prev);
      if ((fc >= 0) !== (fp >= 0)) {
        const t = fp / (fp - fc);
        out.push({ x: prev.x + t * (cur.x - prev.x), y: prev.y + t * (cur.y - prev.y) });
      }
      if (fc >= 0) out.push(cur);
    });
    poly = out;
    if (!poly.length) break;
  }
  const pts = poly.filter((p, i) => {
    const q = poly[(i + poly.length - 1) % poly.length];
    return Math.hypot(p.x - q.x, p.y - q.y) > 1e-7;
  });
  const sides = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return planes(v).findIndex(([al, be, ga]) => Math.abs(al * p.x + be * p.y - ga) < 1e-7 && Math.abs(al * q.x + be * q.y - ga) < 1e-7);
  });
  return { pts, sides };
}
function toFraction(x: number): Fraction {
  for (let d = 1; d <= 60; d++) {
    const n = Math.round(x * d);
    if (Math.abs(n / d - x) < 1e-7) return frac(n, d);
  }
  return frac(Math.round(x * 1e6), 1e6);
}
/** The clipped corners in the answer's order: top left, bottom, top right. */
function cornersByClipping(v: V): P[] {
  const { pts } = clipped(v);
  if (pts.length !== 3) return [];
  const sorted = [...pts].sort((p, q) => p.y - q.y);
  const bottom = sorted[0];
  const [left, right] = sorted.slice(1).sort((p, q) => p.x - q.x);
  return [left, bottom, right].map((p) => ({ x: toFraction(p.x), y: toFraction(p.y) }));
}

const isWhole = (f: Fraction) => f.d === 1;
const area = (ps: P[]) => Math.abs(ps.reduce((s, p, i) => { const q = ps[(i + 1) % ps.length]; return s + val(p.x) * val(q.y) - val(q.x) * val(p.y); }, 0)) / 2;
/** How far a point is inside R: its least distance to the three lines (negative when outside). */
const depth = (v: V, x: number, y: number) => Math.min(...planes(v).map(([al, be, ga]) => (ga - al * x - be * y) / Math.hypot(al, be)));
/** Where the answers copy prints R: the middle of the grid square deepest inside R, off the axes' number rows. */
function namePoint(v: V) {
  let best = { x: 0, y: 0, d: -Infinity };
  for (let x = X0 + 0.5; x < X1; x++)
    for (let y = Y0 + 0.5; y < Y1; y++) {
      if (y === -0.5 || x === -0.5) continue;
      const d = depth(v, x, y);
      if (d > best.d + 1e-9) best = { x, y, d };
    }
  return best;
}
const ineqFirst = (v: V) => `y > ${v.c} - ${v.m}x`;
const ineqSecond = (v: V) => `${Q}y - x > -${v.k}`;
const ineqThird = (v: V) => `y < ${v.h}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q12",
  version: 1,
  title: "Shade a region from three inequalities",
  draw(rand) {
    for (let i = 0; i < 400; i++) {
      const m = rand.pick([2, 3]);
      const h = rand.int(2, 4);
      // A on a grid crossing: c − h a multiple of m.
      const c = h + m * rand.int(-1, 3);
      const v: V = { m, c, k: Q * rand.int(1, 3), h };
      if (!maker.problems(v).length) return v;
    }
    return null;
  },
  problems(v) {
    const out: string[] = [];
    if (v.m !== 2 && v.m !== 3) out.push("The first line falls with whole gradient −2 or −3.");
    if (!Number.isInteger(v.c) || v.c < 1 || v.c > 14) out.push("The first line's constant c is whole and positive.");
    if (!Number.isInteger(v.k) || v.k < Q || v.k > 3 * Q || v.k % Q) out.push("The implicit line 2y − x = −k has k a multiple of 2, 2 to 6, so its y-intercept is whole.");
    if (!Number.isInteger(v.h) || v.h < 2 || v.h > 4) out.push("The horizontal line is y = h with h whole, 2 to 4.");
    if (out.length) return out;
    const cs = corners(v);
    const { pts, sides } = clipped(v);
    if (pts.length !== 3 || new Set(sides).size !== 3 || sides.includes(-1)) out.push("Every one of the three lines is a side of R (a triangle).");
    if (!isWhole(cs[0].x) || !isWhole(cs[2].x)) out.push("The two corners on y = h are on grid crossings.");
    if (!cs.every((p) => val(p.x) > X0 && val(p.x) < X1 - 0.5 && val(p.y) > Y0 + 0.5 && val(p.y) < Y1)) out.push("The whole region inside the grid, clear of its outer lines.");
    if (v.h - val(cs[1].y) < 2) out.push("R is at least 2 squares tall.");
    const o = keeps(v, 0, 0);
    if (o[0] || !o[1] || !o[2]) out.push("The origin fails only the first inequality (as the exam's).");
    if (area(cs) < 10) out.push("A region big enough to shade (10 squares or more).");
    if (namePoint(v).d < 0.35) out.push("The answers copy's label R sits well inside R.");
    return out;
  },
  answers(v) {
    return { "12": answerOf(corners(v)) };
  },
  checks(v) {
    const ps = cornersByClipping(v);
    // The bottom corner checked a third time: substitute into both sloping lines.
    if (ps.length === 3) {
      const C = ps[1];
      const onFirst = val(add(C.y, mul(frac(v.m), C.x))) === v.c;
      const onSecond = val(sub(mul(frac(Q), C.y), C.x)) === -v.k;
      if (!onFirst || !onSecond) return { "12": "bottom corner off its lines" };
      if (val(div(sub(frac(v.c), C.y), frac(v.m))) !== val(C.x)) return { "12": "bottom corner off its lines" };
    }
    return { "12": ps.length === 3 ? answerOf(ps) : `${ps.length} corners` };
  },
  key: (v) => `${v.m}|${v.c}|${v.k}|${v.h}`,
  features(v) {
    const cs = corners(v);
    const { pts, sides } = clipped(v);
    const o = keeps(v, 0, 0);
    return {
      forms: "y > c − mx, 2y − x > −k, y < h (all strict)",
      first: v.m >= 2 && v.c > 0 ? "falling, whole gradient, positive constant first" : "other",
      implicit: v.k > 0 && v.k % Q === 0 ? "gradient 1/2, negative right side, whole y-intercept" : "other",
      horizontal: v.h > 0 ? "y = positive" : "y = 0 or negative",
      shape: pts.length === 3 && new Set(sides).size === 3 && !sides.includes(-1) ? "triangle, all three lines sides" : `other (${pts.length})`,
      topCorners: isWhole(cs[0].x) && isWhole(cs[2].x) ? "on crossings" : "off crossings",
      origin: !o[0] && o[1] && o[2] ? "outside R, fails only the first" : "other",
    };
  },
  slots(v) {
    const cs = corners(v);
    const n = namePoint(v);
    return {
      c: v.c, m: v.m, k: v.k, h: v.h,
      kHalf: signed(-v.k / Q),
      ineqA: ineqFirst(v), ineqB: ineqSecond(v), ineqC: ineqThird(v),
      nameX: n.x, nameY: n.y,
      corners: cornersText(cs),
      answer: answerOf(cs),
    };
  },
};
export default maker;
