/**
 * Exam-first algebra families, batch 7 (20 Dec 2026; ./exam-helpers.ts): exponential graphs, the equation of a circle,
 * simultaneous equations multiplying both, expanding (x ± a)(x ± b), integer solutions of an inequality, parallel
 * lines, nth terms of the form an² + b and factorising into a single bracket. The exam parts each family copies are
 * named on it.
 */
import type { Features } from "../engine/family";
import { answerText, div, frac, sub } from "../engine/fraction";
import { examFamily, line, NB, num, signed, text, type Shown } from "./exam-helpers";

/** A term after the first: " + 3*x*", " − *y*", "" for 0. */
function term(k: number, letter: string, first = false): string {
  if (k === 0) return "";
  const size = Math.abs(k) === 1 && letter ? "" : String(Math.abs(k));
  if (first) return `${k < 0 ? "−" : ""}${size}${letter}`;
  return ` ${k < 0 ? "−" : "+"} ${size}${letter}`;
}
const gcdOf = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcdOf(b, a % b));
const LETTERS = ["x", "m", "y", "n", "w", "t", "p"] as const;
const pt = (x: number | string, y: number | string) => `(${x},${NB}${y})`;

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a22.01-exponential-graph: A22.01 Plot and use the key features of the graph of an exponential function (Year 11).
 * Exam parts: JUN 2017 3H Q20a (y = a^x crosses the y-axis at (0, 1)), MOCK SET 01 2H Q20 (y = pq^x: p from x = 0,
 * then 405 = 5q^4), NOV 2018 2H Q14 (the y-intercept of y = 2^x).
 * Answer, two ways: from the values the curve was built on; and the point put back into the equation (k by a root,
 * q by trying whole numbers).
 */
type ExpValues = { level: number; a: number; k: number; n: number };
const expY = (v: ExpValues) => v.a * v.k ** v.n;
export const exponentialGraph = examFamily<ExpValues>({
  id: "a22.01-exponential-graph",
  version: 1,
  objective: "A22.01",
  title: "Exponential graphs",
  levels: [
    { level: 1, name: "Where it crosses the y-axis", adds: "y = 3 × 2^x crosses the y-axis at (0, 3), because 2^0 = 1." },
    { level: 2, name: "Find k from a point", adds: "y = 5 × k^x through (3, 320): 5k³ = 320, so k³ = 64 and k = 4." },
    { level: 3, name: "Find p and q", adds: "y = pq^x through (0, 5) and (4, 405): p = 5 from x = 0, then 5 × q to the power 4 = 405, so q = 3." },
  ],
  draw(r, level) {
    if (level === 1) return { level, a: r.pick([1, 2, 3, 4, 5, 6, 7, 8, 10, 12]), k: r.int(2, 6), n: 0 };
    return { level, a: level === 2 ? r.int(1, 6) : r.int(2, 9), k: r.int(2, 9), n: r.int(2, 4) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level > 1 && (expY(v) > 5000 || expY(v) < 20)) out.push("A y value from 20 to 5000.");
    if (v.level === 2 && v.n === 2 && v.k === 2) out.push("Not k = 2 with a square (too easy to spot).");
    return out;
  },
  answer: (v) => (v.level === 1 ? pt(0, v.a) : v.level === 2 ? String(v.k) : `*p* = ${v.a}, *q* = ${v.k}`),
  check(v) {
    if (v.level === 1) return pt(0, v.a * v.k ** 0);
    const y = expY(v);
    if (v.level === 2) return String(Math.round((y / v.a) ** (1 / v.n)));
    // p is y at x = 0; then q by trying whole numbers.
    const p = v.a;
    for (let q = 2; q < 20; q++) if (p * q ** v.n === y) return `*p* = ${p}, *q* = ${q}`;
    return "?";
  },
  key: (v) => `${v.level}|${v.a}|${v.k}|${v.n}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) {
      const eq = v.a === 1 ? `*y* = ${v.k}^x` : `*y* = ${v.a} × ${v.k}^x`;
      return { ask: `The graph of ${eq} crosses the *y*-axis at the point *P*. Write down the coordinates of *P*.`, answer: line(exponentialGraph.answer(v), "", "*P* =") };
    }
    if (v.level === 2) {
      const eq = v.a === 1 ? "*y* = *k*^x" : `*y* = ${v.a} × *k*^x`;
      return { ask: `The curve with equation ${eq}, where *k* is a positive number, passes through the point ${pt(v.n, num(expY(v)))}. Find the value of *k*.`, answer: line(exponentialGraph.answer(v), "", "*k* =") };
    }
    return {
      ask: `The curve with equation *y* = *pq*^x, where *p* and *q* are positive numbers, passes through the points ${pt(0, v.a)} and ${pt(v.n, num(expY(v)))}. Find the value of *p* and the value of *q*.`,
      answer: line(exponentialGraph.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a18.04-circle-equation: A18.04 Use the equation of a circle (Year 11). Exam parts: JUN 2018 2H Q16a (x² + y² = 12.25
 * has radius 3.5), NOV 2018 2H Q15 (radius the square root of 42.25), JUN 2025 2H Q22 (centre and radius from
 * x² + y² = 25).
 * Answer, two ways: from the radius or point the circle was built on; and the radius found by stepping up in halves
 * (level 1), the distance from the origin compared with the radius (level 2), and Pythagoras (level 3).
 */
type CircValues = { level: number; r10: number; px: number; py: number; n: number };
const sqText = (x: number) => (x < 0 ? `(−${-x})²` : `${x}²`);
const CIRC_WORDS = ["inside the circle", "on the circle", "outside the circle"] as const;
export const circleEquation = examFamily<CircValues>({
  id: "a18.04-circle-equation",
  version: 1,
  objective: "A18.04",
  title: "The equation of a circle",
  levels: [
    { level: 1, name: "The radius", adds: "x² + y² = 12.25 is a circle, centre (0, 0), radius √12.25 = 3.5." },
    { level: 2, name: "Inside, on or outside", adds: "(3, 5) and x² + y² = 30: 3² + 5² = 34 is more than 30, so the point is outside." },
    { level: 3, name: "The equation from a point", adds: "Centre (0, 0) through (5, −2): r² = 5² + (−2)² = 29, so x² + y² = 29." },
  ],
  draw(r, level) {
    if (level === 1) return { level, r10: r.pick([15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 110, 120]), px: 0, py: 0, n: 0 };
    const px = r.int(-9, 9), py = r.int(-9, 9), s = px * px + py * py;
    if (level === 3) return { level, r10: 0, px, py, n: s };
    const want = r.int(0, 2);
    return { level, r10: 0, px, py, n: want === 1 ? s : want === 0 ? s + r.int(1, 12) : s - r.int(1, 12) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level > 1) {
      if (v.px === 0 || v.py === 0) out.push("A point off the axes.");
      if (v.n < 10 || v.n > 100) out.push("r² from 10 to 100.");
      if (v.level === 2 && Number.isInteger(Math.sqrt(v.n)) && v.n !== v.px * v.px + v.py * v.py) out.push("Not a square number (the radius is not a whole number).");
    }
    return out;
  },
  answer(v) {
    if (v.level === 1) return String(v.r10 / 10);
    const s = v.px * v.px + v.py * v.py;
    if (v.level === 2) return CIRC_WORDS[s < v.n ? 0 : s === v.n ? 1 : 2];
    return `*x*² + *y*² = ${s}`;
  },
  check(v) {
    if (v.level === 1) {
      const N = (v.r10 * v.r10) / 100;
      let h = 0.5;
      while (h * h < N) h += 0.5;
      return String(h);
    }
    const d = Math.hypot(v.px, v.py), r = Math.sqrt(v.n);
    if (v.level === 2) return CIRC_WORDS[Math.abs(d - r) < 1e-9 ? 1 : d < r ? 0 : 2];
    return `*x*² + *y*² = ${Math.round(d * d)}`;
  },
  key: (v) => `${v.level}|${v.r10}|${v.px}|${v.py}|${v.n}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) return { ask: `A circle has equation *x*² + *y*² = ${String((v.r10 * v.r10) / 100)}. Find the radius of the circle.`, answer: line(circleEquation.answer(v)) };
    if (v.level === 2) {
      return { ask: `A circle has equation *x*² + *y*² = ${v.n}. Is the point ${pt(signed(v.px), signed(v.py))} inside the circle, on the circle or outside the circle?`, full: [line(String(v.px * v.px + v.py * v.py), "", `${sqText(v.px)} + ${sqText(v.py)} =`)], answer: line(circleEquation.answer(v)) };
    }
    return { ask: `A circle has centre ${pt(0, 0)}. The point ${pt(signed(v.px), signed(v.py))} lies on the circle. Write down an equation of the circle.`, answer: line(circleEquation.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a11.08-simultaneous-both: A11.08 Solve two linear simultaneous equations, multiplying BOTH equations (Year 9). Exam
 * parts: NOV 2022 1H Q12 (5x + 2y = 11, 4x + 3y = 6), JUN 2023 2H Q11 (a negative answer), JUN 2024 1H Q10 (negative
 * coefficients), MOCK SET 02 2H Q14.
 * Answer, two ways: from the solution the equations were built on; and Cramer's rule.
 */
type BothValues = { level: number; a: number; b: number; c: number; d: number; x: number; y: number };
const pairText = (x: number, y: number) => `*x* = ${signed(x)}, *y* = ${signed(y)}`;
const divides = (p: number, q: number) => Math.abs(q) % Math.abs(p) === 0;
export const simultaneousBoth = examFamily<BothValues>({
  id: "a11.08-simultaneous-both",
  version: 1,
  objective: "A11.08",
  title: "Simultaneous equations: multiply both",
  levels: [
    { level: 1, name: "Positive numbers", adds: "5x + 2y = 11 and 4x + 3y = 6: multiply both equations to match the y terms, then subtract." },
    { level: 2, name: "A negative coefficient", adds: "3x − 4y = 18 and 5x + 3y = 1: multiply both, add, and keep the signs." },
    { level: 3, name: "Rearrange first", adds: "3y = 2 − 4x: write it as 4x + 3y = 2 first, then multiply both." },
  ],
  draw(r, level) {
    const a = r.int(2, 7), c = r.int(2, 7);
    if (level === 2) {
      const neg = r.chance(0.5);
      return { level, a, b: neg ? -r.int(2, 7) : r.int(2, 7), c, d: neg ? r.int(2, 7) : -r.int(2, 7), x: r.int(-5, 8), y: r.int(-6, 8) };
    }
    return { level, a, b: r.int(2, 7), c, d: r.int(2, 7), x: r.int(level === 1 ? 1 : -4, 8), y: r.int(level === 1 ? 1 : -5, 8) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.x === 0 || v.y === 0) out.push("Non-zero answers.");
    if (v.a * v.d - v.b * v.c === 0) out.push("One solution.");
    if (divides(v.a, v.c) || divides(v.c, v.a) || divides(v.b, v.d) || divides(v.d, v.b)) out.push("Both equations must be multiplied (no coefficient a multiple of the other).");
    if (v.level === 2 && v.x > 0 && v.y > 0) out.push("A negative answer.");
    const e = v.a * v.x + v.b * v.y, f = v.c * v.x + v.d * v.y;
    if (Math.abs(e) > 70 || Math.abs(f) > 70) out.push("Small right-hand sides.");
    if (v.level === 3 && f === 0) out.push("A non-zero number term to move.");
    if (gcdOf(gcdOf(v.a, v.b), e) > 1 || gcdOf(gcdOf(v.c, v.d), f) > 1) out.push("Neither equation can be divided through first.");
    return out;
  },
  answer: (v) => pairText(v.x, v.y),
  check(v) {
    const e = v.a * v.x + v.b * v.y, f = v.c * v.x + v.d * v.y, det = v.a * v.d - v.b * v.c;
    return pairText((e * v.d - v.b * f) / det, (v.a * f - e * v.c) / det);
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.d}|${v.x}|${v.y}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const eq = (a: number, b: number) => `${term(a, "*x*", true)}${term(b, "*y*")} = ${signed(a * v.x + b * v.y)}`;
    const second = v.level === 3 ? `${v.d}*y* = ${signed(v.c * v.x + v.d * v.y)} − ${v.c}*x*` : eq(v.c, v.d);
    return { ask: `Solve the simultaneous equations ${eq(v.a, v.b)} and ${second}`, answer: line(simultaneousBoth.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a8.02-expand-simple: A8.02 Multiply two linear expressions of the form (x ± a)(x ± b) (Year 9). Exam parts: NOV 2019
 * 3F Q22a / 3H Q1a ((x + 5)(x − 9)), MOCK SET 05 2F Q29b ((x − 7)(x + 4)), MOCK SET 08 2F Q18a ((m − 3)(m − 3)).
 * Answer, two ways: x² + (a + b)x + ab; and the product worked out at two values of the letter, which fixes the x term
 * and the number term.
 */
type ExpandValues = { level: number; l: number; a: number; b: number; sq: number };
const bracket = (L: string, a: number) => `(${L} ${a < 0 ? "−" : "+"} ${Math.abs(a)})`;
const quadText = (L: string, B: number, C: number) => `${L}²${term(B, L)}${term(C, "")}`;
export const expandSimple = examFamily<ExpandValues>({
  id: "a8.02-expand-simple",
  version: 1,
  objective: "A8.02",
  title: "Expanding (x + a)(x + b)",
  starterForm: true,
  levels: [
    { level: 1, name: "All added", adds: "(x + 3)(x + 5) = x² + 8x + 15: four products in a grid, then collect the x terms." },
    { level: 2, name: "With negatives", adds: "(x + 5)(x − 9) = x² − 4x − 45: keep each sign with its number." },
    { level: 3, name: "Squaring a bracket", adds: "(m − 3)² = (m − 3)(m − 3) = m² − 6m + 9, never m² + 9." },
  ],
  draw(r, level) {
    const l = r.int(0, LETTERS.length - 1);
    if (level === 1) return { level, l, a: r.int(1, 9), b: r.int(1, 9), sq: 0 };
    if (level === 2) return { level, l, a: r.pick([-1, 1]) * r.int(1, 9), b: -r.int(1, 9), sq: 0 };
    const a = r.pick([-1, 1]) * r.int(1, 9);
    return { level, l, a, b: a, sq: r.int(0, 1) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level < 3 && v.a === v.b) out.push("Two different numbers (a square is level 3).");
    if (v.level === 2 && v.a + v.b === 0) out.push("An x term that does not vanish.");
    return out;
  },
  answer: (v) => quadText(`*${LETTERS[v.l]}*`, v.a + v.b, v.a * v.b),
  check(v) {
    const f = (t: number) => (t + v.a) * (t + v.b);
    const C = f(0), B = f(1) - 1 - C;
    return quadText(`*${LETTERS[v.l]}*`, B, C);
  },
  key: (v) => `${v.level}|${v.l}|${v.a}|${v.b}|${v.sq}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const L = `*${LETTERS[v.l]}*`;
    const expr = v.level === 3 && v.sq ? `${bracket(L, v.a)}²` : `${bracket(L, v.a)}${bracket(L, v.b)}`;
    return { ask: `Expand and simplify ${expr}`, answer: line(expandSimple.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a10.01-integer-solutions: A10.01 Find the set of integers that are solutions to an inequality (Year 9). Exam parts:
 * JUN 2017 1F Q19b (one strict and one inclusive end), NOV 2018 3F Q19b (3 < y ≤ 7), JUN 2023 2F Q23a / 2H Q4a (the
 * greatest integer with −2 ≤ n < 5), MOCK SET 02 3F Q8a.
 * Answer, two ways: the ends rounded in (a strict end moves one on); and every integer from −60 to 60 tested in the
 * printed inequality.
 */
type IntValues = { level: number; l: number; lo: number; hi: number; los: number; his: number; k: number; ask: number };
const INT_LETTERS = ["n", "x", "y", "m"] as const;
function intRange(v: IntValues): number[] {
  // k·n between lo and hi: the smallest and largest n, with a strict end moved one on.
  let first = Math.ceil(v.lo / v.k), last = Math.floor(v.hi / v.k);
  if (v.los && first * v.k === v.lo) first += 1;
  if (v.his && last * v.k === v.hi) last -= 1;
  const out: number[] = [];
  for (let n = first; n <= last; n++) out.push(n);
  return out;
}
export const integerSolutions = examFamily<IntValues>({
  id: "a10.01-integer-solutions",
  version: 1,
  objective: "A10.01",
  title: "Integer solutions of an inequality",
  starterForm: true,
  levels: [
    { level: 1, name: "List the integers", adds: "−3 < n ≤ 2: n = −2, −1, 0, 1, 2 (not −3, which is not included)." },
    { level: 2, name: "Greatest or least", adds: "The greatest integer with −2 ≤ n < 5 is 4, because 5 is not included." },
    { level: 3, name: "Divide first", adds: "−4 ≤ 2n < 7: divide by 2 to get −2 ≤ n < 3.5, so n = −2, −1, 0, 1, 2, 3." },
  ],
  draw(r, level) {
    const l = r.int(0, INT_LETTERS.length - 1), los = r.int(0, 1), his = r.int(0, 1);
    if (level === 3) { const k = r.int(2, 5), lo = r.int(-12, 6); return { level, l, lo, hi: lo + r.int(5, 14), los, his, k, ask: 0 }; }
    const lo = r.int(-7, 6);
    return { level, l, lo, hi: lo + r.int(level === 1 ? 2 : 3, level === 1 ? 6 : 9), los, his, k: 1, ask: level === 2 ? r.int(1, 2) : 0 };
  },
  problems(v) {
    const out: string[] = [];
    const n = intRange(v).length;
    if (v.level !== 2 && (n < 2 || n > 7)) out.push("Two to seven integers to list.");
    if (v.level === 2 && n < 3) out.push("At least three integers.");
    if (v.level === 2 && (v.ask === 1 ? !v.his : !v.los)) out.push("The asked end is not included (the answer is one in).");
    if (v.level === 3 && v.lo % v.k === 0 && v.hi % v.k === 0) out.push("At least one end not a multiple of the number.");
    if (v.level === 1 && v.los && v.his) out.push("One end included.");
    return out;
  },
  answer(v) {
    const ns = intRange(v);
    if (v.ask === 1) return signed(ns[ns.length - 1]);
    if (v.ask === 2) return signed(ns[0]);
    return ns.map(signed).join(",   ");
  },
  check(v) {
    const ok: number[] = [];
    for (let n = -60; n <= 60; n++) {
      const t = v.k * n;
      if ((v.los ? t > v.lo : t >= v.lo) && (v.his ? t < v.hi : t <= v.hi)) ok.push(n);
    }
    if (v.ask === 1) return signed(Math.max(...ok));
    if (v.ask === 2) return signed(Math.min(...ok));
    return ok.map(signed).join(",   ");
  },
  key: (v) => `${v.level}|${v.l}|${v.lo}|${v.hi}|${v.los}|${v.his}|${v.k}|${v.ask}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const L = `*${INT_LETTERS[v.l]}*`;
    const ineq = `${signed(v.lo)} ${v.los ? "<" : "≤"} ${v.k === 1 ? "" : v.k}${L} ${v.his ? "<" : "≤"} ${signed(v.hi)}`;
    if (v.ask) return { ask: `Write down the ${v.ask === 1 ? "greatest" : "least"} integer that satisfies ${ineq}`, answer: line(integerSolutions.answer(v)) };
    return { ask: `${L} is an integer such that ${ineq}. Write down all the possible values of ${L}.`, answer: line(integerSolutions.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a12.04-parallel-lines: A12.04 Use the form y = mx + c to identify parallel lines (Year 9). Exam parts: JUN 2017 1F
 * Q26 / 1H Q6 (3y − 9x + 5 = 0 against y = 3x − 2), JUN 2022 2H Q12 (5y − 10x + 4 = 0), NOV 2022 2H Q9 (6y = 3x + 7).
 * Answer, two ways: from the gradients the lines were built on; and each printed equation's x and y coefficients
 * divided (level 3: the gradient from two points on the line).
 */
// A line: [m, c, form, k]; forms 0 y = mx + c, 1 ky = kmx + kc, 2 y − mx = c, 3 y = c + mx.
type ParValues = { level: number; lines: number[][]; p: number; q: number; s: number };
function lineText([m, c, form, k]: number[]): string {
  const mx = (mm: number, first: boolean) => term(mm, "*x*", first);
  if (form === 1) return `${k}*y* = ${mx(k * m, true)}${term(k * c, "")}`;
  if (form === 2) return `*y*${mx(-m, false)} = ${signed(c)}`;
  if (form === 3) return `*y* = ${signed(c)}${mx(m, false)}`;
  return `*y* = ${mx(m, true)}${term(c, "")}`;
}
/** [y coefficient, x coefficient, number] with (y coef) y = (x coef) x + number. */
function coefficients([m, c, form, k]: number[]): [number, number, number] {
  return form === 1 ? [k, k * m, k * c] : [1, m, c];
}
const LINE_NAMES = ["A", "B", "C", "D"] as const;
export const parallelLines = examFamily<ParValues>({
  id: "a12.04-parallel-lines",
  version: 1,
  objective: "A12.04",
  title: "Parallel lines",
  levels: [
    { level: 1, name: "Pick the parallel pair", adds: "Four lines y = mx + c: parallel lines have the same gradient m." },
    { level: 2, name: "Rearrange first", adds: "2y = 6x + 1 is y = 3x + ½: make y the subject before comparing gradients." },
    { level: 3, name: "The gradient of ay − bx + c = 0", adds: "3y − 9x + 5 = 0 gives 3y = 9x − 5, so y = 3x − 5/3 and the gradient is 3." },
  ],
  draw(r, level) {
    if (level === 3) {
      const p = r.int(2, 6), q = r.pick([-1, 1]) * r.int(1, 12);
      return { level, lines: [], p, q, s: r.pick([-1, 1]) * r.int(1, 9) };
    }
    const ms = [r.int(-5, 6), r.int(-5, 6), r.int(-5, 6)];
    const lines = [ms[0], ms[1], ms[2], ms[0]].map((m) => [m, r.int(-9, 9), level === 1 ? 0 : r.int(0, 3), r.int(2, 4)]);
    // Shuffle the four lines.
    for (let i = 3; i > 0; i--) { const j = r.int(0, i); [lines[i], lines[j]] = [lines[j], lines[i]]; }
    return { level, lines, p: 0, q: 0, s: 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 3) {
      if (gcdOf(gcdOf(v.p, v.q), v.s) !== 1) out.push("No common factor in the whole equation.");
      return out;
    }
    const grads = v.lines.map((l) => l[0]);
    const pairs = grads.flatMap((g, i) => grads.slice(i + 1).map((h) => (g === h ? 1 : 0))).reduce((a: number, b: number) => a + b, 0);
    if (pairs !== 1) out.push("Exactly one pair of equal gradients.");
    if (grads.includes(0)) out.push("No horizontal lines.");
    if (new Set(v.lines.map((l) => l[1])).size < 4) out.push("Four different intercepts.");
    if (v.level === 2) {
      const forms = v.lines.map((l) => l[2]);
      if (forms.filter((f) => f !== 0).length < 2) out.push("At least two lines to rearrange.");
      const i = grads.findIndex((g, n) => grads.indexOf(g) !== n), j = grads.indexOf(grads[i]);
      if (i >= 0 && forms[i] === 0 && forms[j] === 0) out.push("One of the parallel pair needs rearranging.");
      if (v.lines.some((l) => l[2] === 3 && l[1] === 0)) out.push("y = c + mx with c not 0.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 3) return answerText(frac(v.q, v.p));
    const g = v.lines.map((l) => l[0]);
    const j = g.findIndex((x, n) => g.indexOf(x) !== n), i = g.indexOf(g[j]);
    return `${LINE_NAMES[i]} and ${LINE_NAMES[j]}`;
  },
  check(v) {
    if (v.level === 3) {
      // p y − q x + s = 0: the points at x = 0 and x = p, then rise over run.
      const y0 = frac(-v.s, v.p), y1 = frac(v.q * v.p - v.s, v.p);
      return answerText(div(sub(y1, y0), frac(v.p, 1)));
    }
    const grads = v.lines.map((l) => { const [Y, X] = coefficients(l); return X / Y; });
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (grads[i] === grads[j]) return `${LINE_NAMES[i]} and ${LINE_NAMES[j]}`;
    return "?";
  },
  key: (v) => `${v.level}|${v.lines.map((l) => l.join(",")).join(";")}|${v.p}|${v.q}|${v.s}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 3) {
      const eq = `${v.p}*y*${term(-v.q, "*x*")}${term(v.s, "")} = 0`;
      return { ask: `The line *L* has equation ${eq}. Find the gradient of *L*.`, answer: line(parallelLines.answer(v)) };
    }
    return {
      before: [text("Here are the equations of four straight lines."), ...v.lines.map((l, i) => text(`Line ${LINE_NAMES[i]}:${NB}${NB}${NB}${lineText(l)}`))],
      ask: "Two of these lines are parallel. Which two lines are parallel?",
      answer: line(parallelLines.answer(v), "", "Lines"),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a15.05-nth-term-ax2b: A15.05 Find the nth term of a sequence of the form an² + b (Year 10). Exam parts: JUN 2019 3H
 * Q16 (2n² − 3), MOCK SET 01 1H Q18 (½n² + 1), MOCK SET 02 1H Q7a (n² + 2), NOV 2023 3H Q14 (2n² + 3).
 * Answer, two ways: from a and b the sequence was built on; and the second difference halved gives a, then the first
 * term take away a gives b.
 */
type AxbValues = { level: number; a2: number; b: number };
const termValue = (v: AxbValues, n: number) => (v.a2 * n * n) / 2 + v.b;
const decText = (x: number) => (x < 0 ? `−${Math.abs(x)}` : String(x));
const axbText = (a2: number, b: number) => `${a2 === 1 ? "{1/2}" : a2 === 2 ? "" : a2 / 2}*n*²${term(b, "")}`;
export const nthTermAx2b = examFamily<AxbValues>({
  id: "a15.05-nth-term-ax2b",
  version: 1,
  objective: "A15.05",
  title: "nth term an² + b",
  levels: [
    { level: 1, name: "n² + b", adds: "3, 6, 11, 18, 27: second difference 2, so n²; then n² + 2." },
    { level: 2, name: "an² + b", adds: "−1, 5, 15, 29, 47: second difference 4, so 2n²; then 2n² − 3." },
    { level: 3, name: "Half n²", adds: "1.5, 3, 5.5, 9, 13.5: second difference 1, so {1/2}n²; then {1/2}n² + 1." },
  ],
  draw(r, level) {
    return { level, a2: level === 1 ? 2 : level === 2 ? r.pick([4, 6, 8]) : 1, b: r.int(-9, 12) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.b === 0) out.push("A number term that is not 0.");
    if (termValue(v, 5) > 120) out.push("Terms up to 120.");
    return out;
  },
  answer: (v) => axbText(v.a2, v.b),
  check(v) {
    const t = [1, 2, 3].map((n) => termValue(v, n));
    const second = t[2] - 2 * t[1] + t[0];
    const a2 = second, b = t[0] - second / 2;
    return axbText(a2, b);
  },
  key: (v) => `${v.level}|${v.a2}|${v.b}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const terms = [1, 2, 3, 4, 5].map((n) => decText(termValue(v, n))).join(",   ");
    return { ask: `Here are the first five terms of a quadratic sequence. ${terms}. Find an expression, in terms of *n*, for the *n*th term of this sequence.`, answer: line(nthTermAx2b.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a8.05-factorise-common: A8.05 Factorise an expression of the form x² + bx by taking out a common factor (Year 9).
 * Exam parts: JUN 2024 3F Q21b (m² + 5m), JUN 2026 3F Q17b (x² + 3x), MOCK SET 05 3F Q15a (w² + 4w), MOCK SET 01 3F
 * Q17b (m² + m).
 * Answer, two ways: from the factor the expression was built on; and the highest common factor of the two numbers
 * found by listing down from the smaller, with the letter taken out too.
 */
type FacValues = { level: number; l: number; g: number; p: number; q: number; rev: number };
function facAnswer(L: string, g: number, p: number, q: number, rev: number): string {
  const lead = `${g === 1 ? "" : g}${L}`;
  if (rev) return `${lead}(${q} − ${p === 1 ? "" : p}${L})`; // q is the bracket's number, printed even when 1
  return `${lead}(${p === 1 ? "" : p}${L} ${q < 0 ? "−" : "+"} ${Math.abs(q)})`;
}
export const factoriseCommon = examFamily<FacValues>({
  id: "a8.05-factorise-common",
  version: 1,
  objective: "A8.05",
  title: "Factorising x² + bx",
  starterForm: true,
  levels: [
    { level: 1, name: "x² + bx", adds: "m² + 5m = m(m + 5): m is in both terms." },
    { level: 2, name: "Factorise fully", adds: "6x² + 9x = 3x(2x + 3): take out the number and the letter." },
    { level: 3, name: "A minus sign", adds: "x² − 7x = x(x − 7); 10y − 4y² = 2y(5 − 2y)." },
  ],
  draw(r, level) {
    const l = r.int(0, LETTERS.length - 1);
    if (level === 1) return { level, l, g: 1, p: 1, q: r.int(1, 12), rev: 0 };
    if (level === 2) return { level, l, g: r.int(2, 6), p: r.int(1, 5), q: r.int(1, 9), rev: 0 };
    const rev = r.int(0, 1);
    return { level, l, g: r.int(1, 5), p: r.int(1, 4), q: rev ? r.int(1, 9) : -r.int(1, 9), rev };
  },
  problems(v) {
    const out: string[] = [];
    if (gcdOf(v.p, v.q) !== 1) out.push("The bracket has no common factor left.");
    if (v.level === 2 && v.g * v.p === v.g * Math.abs(v.q)) out.push("Different numbers.");
    if (v.level === 3 && v.rev && v.p === 1 && v.g === 1) out.push("A number to take out too in the reversed form.");
    return out;
  },
  answer: (v) => facAnswer(`*${LETTERS[v.l]}*`, v.g, v.p, v.q, v.rev),
  check(v) {
    // The printed numbers: A L² and B L (or B L − A L²); their HCF by listing down.
    const A = v.g * v.p, B = v.g * v.q;
    let h = Math.min(A, Math.abs(B));
    while (A % h || B % h) h -= 1;
    return facAnswer(`*${LETTERS[v.l]}*`, h, A / h, B / h, v.rev);
  },
  key: (v) => `${v.level}|${v.l}|${v.g}|${v.p}|${v.q}|${v.rev}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const L = `*${LETTERS[v.l]}*`, A = v.g * v.p, B = v.g * v.q;
    const expr = v.rev ? `${B === 1 ? "" : B}${L} − ${A === 1 ? "" : A}${L}²` : `${A === 1 ? "" : A}${L}²${term(B, L)}`;
    return { ask: `${v.level === 1 ? "Factorise" : "Factorise fully"} ${expr}`, answer: line(factoriseCommon.answer(v)) };
  },
});

export const EXAM7_ALGEBRA = [exponentialGraph, circleEquation, simultaneousBoth, expandSimple, integerSolutions, parallelLines, nthTermAx2b, factoriseCommon] as const;
