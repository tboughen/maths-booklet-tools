/**
 * June 2024 2H Q13: on a blank −6 to 6 grid, pupils draw four boundary lines and shade (and label) the region R that
 * keeps four inequalities: x ≤ a, y ≥ b, y ≤ m x + c and p x + q y ≤ r (the last given implicitly, so it is drawn
 * from its axis intercepts or rearranged).
 *
 * Difficulty kept: the same four forms in the same order and directions (a vertical line with the region to its left,
 * a horizontal line with the region above, the region below a line y = 2x + c with c > 0, and below a line
 * p x + q y = p q with whole coefficients 2 to 5, unequal and co-prime, so its gradient is a negative non-whole
 * fraction and its intercepts are whole and on the grid); a vertical line at a positive x and a horizontal line at a
 * negative y (−2 to −5); every one of the four lines is a side of R, the side on x = a at least 2 squares long (a four-sided region, no line redundant); three corners on
 * grid crossings and the corner where the two sloping lines meet off the crossings (as the exam's); the origin inside
 * R (the easy test point); the whole region inside the grid, clear of its outer lines, and big enough to shade.
 */
import type { ExamMaker } from "../../maker";
import { frac, add, mul, type Fraction } from "../../../engine/fraction";

type V = { a: number; b: number; m: number; c: number; p: number; q: number };

const NB = "\u00a0";
/** The grid runs −6 to 6 both ways; corners stay strictly inside. */
const G = 6;
type P = { x: Fraction; y: Fraction };

const signed = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const r = (v: V) => v.p * v.q;
const num = (f: Fraction) => (f.d === 1 ? signed(f.n) : `${f.n < 0 ? "−" : ""}{${Math.abs(f.n)}/${f.d}}`);
const pointText = (p: P) => `(${num(p.x)},${NB}${num(p.y)})`;
const cornersText = (ps: P[]) => `${ps.slice(0, -1).map(pointText).join(", ")} and ${pointText(ps[ps.length - 1])}`;
const answerOf = (ps: P[]) => `Region R shaded and labelled: the quadrilateral with corners ${cornersText(ps)}`;
const val = (f: Fraction) => f.n / f.d;

/**
 * First way: each corner from the two lines through it, exactly. L: y = b meets y = m x + c; A: x = a meets y = b;
 * B: x = a meets p x + q y = r; P: the two sloping lines, x = (r − q c) / (p + q m).
 */
function corners(v: V): P[] {
  const L = { x: frac(v.b - v.c, v.m), y: frac(v.b) };
  const A = { x: frac(v.a), y: frac(v.b) };
  const B = { x: frac(v.a), y: frac(r(v) - v.p * v.a, v.q) };
  const px = frac(r(v) - v.q * v.c, v.p + v.q * v.m);
  const Pt = { x: px, y: add(mul(frac(v.m), px), frac(v.c)) };
  return [L, A, B, Pt];
}

/** The four inequalities as half-planes α x + β y ≤ γ. */
const planes = (v: V): [number, number, number][] => [
  [1, 0, v.a],
  [0, -1, -v.b],
  [-v.m, 1, v.c],
  [v.p, v.q, r(v)],
];
const keeps = (v: V, x: number, y: number) => planes(v).every(([al, be, ga]) => al * x + be * y <= ga + 1e-9);

/**
 * Second way: clip a large square by each half-plane in turn (Sutherland–Hodgman), read off the polygon left, and
 * turn each corner back into a fraction with a small denominator. Listed anticlockwise from the lowest, then
 * leftmost, corner.
 */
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
  // Drop repeated corners.
  const pts = poly.filter((p, i) => {
    const q = poly[(i + poly.length - 1) % poly.length];
    return Math.hypot(p.x - q.x, p.y - q.y) > 1e-7;
  });
  // Which boundary each side of the polygon lies on.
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
function cornersByClipping(v: V): P[] {
  const { pts } = clipped(v);
  if (!pts.length) return [];
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const sorted = [...pts].sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx));
  let start = 0;
  sorted.forEach((p, i) => { const s = sorted[start]; if (p.y < s.y - 1e-9 || (Math.abs(p.y - s.y) < 1e-9 && p.x < s.x)) start = i; });
  return [...sorted.slice(start), ...sorted.slice(0, start)].map((p) => ({ x: toFraction(p.x), y: toFraction(p.y) }));
}

const isWhole = (f: Fraction) => f.d === 1;
const area = (ps: P[]) => Math.abs(ps.reduce((s, p, i) => { const q = ps[(i + 1) % ps.length]; return s + val(p.x) * val(q.y) - val(q.x) * val(p.y); }, 0)) / 2;
/** Where the answers copy prints R: the middle of a grid square just above R's bottom side. */
const namePoint = (v: V) => {
  // Right of the y-axis (its numbers sit to the left) and not in the row just under the x-axis (its numbers).
  const x = Math.max(0.5, Math.floor((val(corners(v)[0].x) + v.a) / 2) + 0.5), y = v.b + 1.5;
  return { x, y: y === -0.5 ? -1.5 : y };
};
const lineText = (v: V) => `${v.m === 1 ? "" : v.m}*x* ${v.c < 0 ? "−" : "+"} ${Math.abs(v.c)}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q13",
  version: 1,
  title: "Shade a region from four inequalities",
  draw(rand) {
    const pairs: [number, number][] = [];
    for (let p = 2; p <= 5; p++) for (let q = 2; q <= 5; q++) if (p !== q && gcd(p, q) === 1) pairs.push([p, q]);
    for (let i = 0; i < 400; i++) {
      const [p, q] = rand.pick(pairs);
      const v: V = { a: rand.int(1, 4), b: rand.int(-5, -2), m: 2, c: rand.int(1, 3), p, q };
      if (!maker.problems(v).length) return v;
    }
    return null;
  },
  problems(v) {
    const out: string[] = [];
    if (!Number.isInteger(v.a) || v.a < 1 || v.a > 4) out.push("The vertical line is x = a with a whole, 1 to 4.");
    if (!Number.isInteger(v.b) || v.b > -2 || v.b < -5) out.push("The horizontal line is y = b with b whole, −2 to −5.");
    if (v.m !== 2) out.push("The explicit sloping line has gradient 2.");
    if (!Number.isInteger(v.c) || v.c < 1 || v.c > 3) out.push("The explicit line's intercept c is whole, 1 to 3.");
    if (![v.p, v.q].every((n) => Number.isInteger(n) && n >= 2 && n <= 5) || v.p === v.q || gcd(v.p, v.q) !== 1)
      out.push("The implicit line p x + q y = p q has unequal, co-prime whole coefficients 2 to 5.");
    if (out.length) return out;
    const cs = corners(v);
    const { pts, sides } = clipped(v);
    if (pts.length !== 4 || new Set(sides).size !== 4 || sides.includes(-1)) out.push("Every one of the four lines is a side of R (a four-sided region).");
    if (!cs.slice(0, 3).every((p) => isWhole(p.x) && isWhole(p.y))) out.push("Three corners on grid crossings.");
    if (val(cs[2].y) - v.b < 2) out.push("The side along x = a is at least 2 squares long (exam: 3), so every side is plain to see.");
    if (isWhole(cs[3].x) || isWhole(cs[3].y)) out.push("The two sloping lines meet off the grid crossings (as the exam's).");
    if (!cs.every((p) => Math.abs(val(p.x)) < G && Math.abs(val(p.y)) < G)) out.push("The whole region inside the grid, clear of its outer lines.");
    if (!keeps(v, 0, 0) || cs.some((p) => val(p.x) === 0 && val(p.y) === 0)) out.push("The origin lies inside R.");
    const n = namePoint(v);
    if (!planes(v).every(([al, be, ga]) => (ga - al * n.x - be * n.y) / Math.hypot(al, be) >= 0.3)) out.push("The answers copy's label R sits well inside R.");
    if (area(cs) < 8) out.push("A region big enough to shade (8 squares or more).");
    return out;
  },
  answers(v) {
    return { "13": answerOf(corners(v)) };
  },
  checks(v) {
    const ps = cornersByClipping(v);
    return { "13": ps.length === 4 ? answerOf(ps) : `${ps.length} corners` };
  },
  key: (v) => `${v.a}|${v.b}|${v.m}|${v.c}|${v.p}|${v.q}`,
  features(v) {
    const cs = corners(v);
    const { pts, sides } = clipped(v);
    return {
      forms: "x ≤ a, y ≥ b, y ≤ mx + c, px + qy ≤ r",
      vertical: v.a > 0 ? "x = positive" : "x = 0 or negative",
      horizontal: v.b < 0 ? "y = negative" : "y = 0 or positive",
      explicit: `gradient ${v.m}, intercept ${v.c > 0 ? "positive" : "not positive"}`,
      implicit: v.p !== v.q && gcd(v.p, v.q) === 1 && v.p > 1 && v.q > 1 ? "non-whole negative gradient, whole intercepts" : "other",
      shape: pts.length === 4 && new Set(sides).size === 4 && !sides.includes(-1) ? "quadrilateral, all four lines sides" : `other (${pts.length})`,
      corners: `${cs.filter((p) => isWhole(p.x) && isWhole(p.y)).length} on crossings`,
      origin: keeps(v, 0, 0) ? "inside R" : "outside R",
    };
  },
  slots(v) {
    const cs = corners(v);
    const n = namePoint(v);
    return {
      a: signed(v.a), b: signed(v.b), c: v.c, m: v.m, p: v.p, q: v.q, r: r(v),
      line: lineText(v),
      ineqA: `x <= ${v.a}`, ineqB: `y >= ${v.b}`, ineqC: `y <= ${v.m}x + ${v.c}`, ineqD: `${v.p}x + ${v.q}y <= ${r(v)}`,
      xInt: v.q, yInt: v.p,
      nameX: n.x, nameY: n.y,
      corners: cornersText(cs),
      meet: pointText(cs[3]),
      answer: answerOf(cs),
    };
  },
};
export default maker;
