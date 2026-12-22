/**
 * June 2024 3H Q8: two column vectors a and b are given; pupils work out 2a + b and draw it (with its arrow) on a
 * plain 10 by 10 centimetre grid, labelling it.
 *
 * Difficulty kept: the combination is always 2a + b; a has two different positive parts 1 to 4 (so 2a needs doubling
 * with no sign care); b has a negative top (−1 to −4) and a positive bottom (1 to 5) of a different size, so exactly
 * one addition crosses a sign; the result has two different positive parts, 2 to 9 across and up, so it is drawn up
 * and to the right and fits the grid with room to spare, as the exam's (5, 8) does.
 */
import type { ExamMaker } from "../../maker";

type Vec = { x: number; y: number };
type V = { a: Vec; b: Vec };

/** The grid is 10 squares by 10. */
const GRID = 10;
const MINUS = "\u2212";
const NB = "\u00a0";

const num = (n: number) => (n < 0 ? `${MINUS}${-n}` : String(n));
const col = (p: Vec) => `[${num(p.x)};${num(p.y)}]`;

/** First way: 2a + b part by part. */
const byParts = (v: V): Vec => ({ x: 2 * v.a.x + v.b.x, y: 2 * v.a.y + v.b.y });

/** Second way: walk the grid from a start point, a step, a step again, then b, and read off where it ends. */
function byWalking(v: V): Vec {
  const start = { x: 0, y: 0 };
  let p = { ...start };
  for (const step of [v.a, v.a, v.b]) p = { x: p.x + step.x, y: p.y + step.y };
  return { x: p.x - start.x, y: p.y - start.y };
}

/** Where the answers copy draws the arrow: centred on the grid, on whole squares. */
function placed(r: Vec) {
  const sx = Math.floor((GRID - r.x) / 2), sy = Math.floor((GRID - r.y) / 2);
  return { sx, sy, ex: sx + r.x, ey: sy + r.y };
}

const inRange = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q8",
  version: 1,
  title: "Draw 2a + b from two column vectors",
  draw(r) {
    const v: V = { a: { x: r.int(1, 4), y: r.int(1, 4) }, b: { x: r.int(-4, -1), y: r.int(1, 5) } };
    return maker.problems(v).length ? null : v;
  },
  problems(v) {
    const out: string[] = [];
    if (!inRange(v.a.x, 1, 4) || !inRange(v.a.y, 1, 4)) out.push("Both parts of a are whole numbers 1 to 4.");
    else if (v.a.x === v.a.y) out.push("The parts of a differ.");
    if (!inRange(v.b.x, -4, -1)) out.push("The top of b is a whole number −1 to −4.");
    if (!inRange(v.b.y, 1, 5)) out.push("The bottom of b is a whole number 1 to 5.");
    if (Math.abs(v.b.x) === v.b.y) out.push("The parts of b differ in size.");
    const s = byParts(v);
    if (!inRange(s.x, 2, GRID - 1) || !inRange(s.y, 2, GRID - 1)) out.push("Both parts of 2a + b are 2 to 9, so it fits the grid going up and right.");
    else if (s.x === s.y) out.push("The parts of 2a + b differ.");
    return out;
  },
  answers(v) {
    return { "8": `Vector ${col(byParts(v))} drawn` };
  },
  checks(v) {
    return { "8": `Vector ${col(byWalking(v))} drawn` };
  },
  key: (v) => `${v.a.x},${v.a.y}|${v.b.x},${v.b.y}`,
  features(v) {
    const s = byParts(v);
    const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "0");
    return {
      combination: "2a + b",
      aSigns: `${sign(v.a.x)}${sign(v.a.y)}`,
      bSigns: `${sign(v.b.x)}${sign(v.b.y)}`,
      resultSigns: `${sign(s.x)}${sign(s.y)}`,
      aSizes: v.a.x !== v.a.y && Math.max(v.a.x, v.a.y) <= 4 ? "different, 1 to 4" : "other",
      bSizes: Math.abs(v.b.x) !== Math.abs(v.b.y) && Math.abs(v.b.x) <= 4 && Math.abs(v.b.y) <= 5 ? "different, up to 4 and 5" : "other",
      resultFits: s.x >= 2 && s.y >= 2 && s.x <= GRID - 1 && s.y <= GRID - 1 && s.x !== s.y ? "different parts, 2 to 9" : "other",
      answer: "vector drawn on a plain grid",
    };
  },
  slots(v) {
    const s = byParts(v), p = placed(s);
    return {
      a: col(v.a), b: col(v.b),
      ax: v.a.x, ay: v.a.y, bx: num(v.b.x), by: num(v.b.y),
      a2x: 2 * v.a.x, a2y: 2 * v.a.y, a2: col({ x: 2 * v.a.x, y: 2 * v.a.y }),
      rx: s.x, ry: s.y, r: col(s),
      // the top's sum shows its negative in brackets: 2 × 3 + (−1)
      sumX: `2${NB}×${NB}${v.a.x} + (${num(v.b.x)})`, sumY: `2${NB}×${NB}${v.a.y} + ${v.b.y}`,
      sx: p.sx, sy: p.sy, ex: p.ex, ey: p.ey,
      lx: (p.sx + p.ex) / 2, ly: (p.sy + p.ey) / 2,
      answer: `Vector ${col(s)} drawn`,
    };
  },
};
export default maker;
