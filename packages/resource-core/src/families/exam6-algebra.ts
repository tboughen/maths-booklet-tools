/**
 * Exam-first algebra families, batch 6 (20 Dec 2026; ./exam-helpers.ts): straight-line equations, function notation,
 * a sign change, simultaneous equations, linear inequalities, quadratic sequences, solving quadratics by factorising,
 * the tangent to a circle and expanding two brackets. The exam parts each family copies are named on it.
 */
import type { Features } from "../engine/family";
import { add, answerText, div, frac, mul, sub, type Fraction } from "../engine/fraction";
import { decimalOf, examFamily, line, NB, signed, type Shown } from "./exam-helpers";

/** "3*x* − 2", "−*x* + 4", "5*x*": a linear expression in x. */
function lin(m: number, c: number, x = "*x*"): string {
  const mx = m === 0 ? "" : m === 1 ? x : m === -1 ? `−${x}` : `${signed(m)}${x}`;
  if (!mx) return signed(c);
  return c === 0 ? mx : `${mx} ${c < 0 ? "−" : "+"} ${Math.abs(c)}`;
}
/** A term after the first: " + 3*x*", " − *y*", "" for 0. */
function term(k: number, letter: string, first = false): string {
  if (k === 0) return "";
  const size = Math.abs(k) === 1 && letter ? "" : String(Math.abs(k));
  if (first) return `${k < 0 ? "−" : ""}${size}${letter}`;
  return ` ${k < 0 ? "−" : "+"} ${size}${letter}`;
}
const quad = (a: number, b: number, c: number) => `${term(a, "*x*²", true)}${term(b, "*x*")}${term(c, "")}`.trim();

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a7.06-line-equation: A7.06 Find the equation of a straight line in the form y = mx + c (Year 9). Exam parts: JUN 2018
 * 2F Q24 (gradient 3 through (0, −2)), NOV 2019 1H Q9 (gradient −2 through (3, 1)), MOCK SET 05 2H Q12 (through
 * (1, 4) and (3, 10)).
 * Answer, two ways: c from y = mx + c at the given point; and the line written from its two points by elimination.
 */
type LineValues = { level: number; m: number; c: number; x1: number; x2: number };
export const lineEquation = examFamily<LineValues>({
  id: "a7.06-line-equation",
  version: 1,
  objective: "A7.06",
  title: "The equation of a straight line",
  levels: [
    { level: 1, name: "Gradient and intercept", adds: "Given the gradient and where the line crosses the y-axis: y = mx + c." },
    { level: 2, name: "Gradient and a point", adds: "Given the gradient and a point: substitute the point to find c." },
    { level: 3, name: "Two points", adds: "Given two points: the gradient first (change in y ÷ change in x), then c." },
  ],
  draw(r, level) {
    const m = r.pick([-4, -3, -2, -1, 1, 2, 3, 4, 5]), c = r.int(-9, 9), x1 = r.int(-4, 5), x2 = r.int(-4, 6);
    return { level, m, c, x1, x2 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.c === 0) out.push("Not through the origin.");
    if (v.level >= 2 && v.x1 === 0) out.push("The point is not on the y-axis.");
    if (v.level === 3 && (v.x2 <= v.x1 || v.x2 === 0)) out.push("Two different points, neither on the y-axis.");
    if (Math.abs(v.m * v.x1 + v.c) > 20 || Math.abs(v.m * v.x2 + v.c) > 20) out.push("Small coordinates.");
    return out;
  },
  answer: (v) => `*y* = ${lin(v.m, v.c)}`,
  check(v) {
    if (v.level === 1) { const y0 = v.c, y1 = v.c + v.m; return `*y* = ${lin(y1 - y0, y0)}`; }
    const y1 = v.m * v.x1 + v.c;
    if (v.level === 2) {
      // Step along the line from the point to x = 0, one unit at a time.
      let x = v.x1, y = y1;
      while (x !== 0) { const s = x > 0 ? -1 : 1; x += s; y += s * v.m; }
      return `*y* = ${lin(v.m, y)}`;
    }
    // Two equations y1 = m x1 + c, y2 = m x2 + c: subtract to find m, then c.
    const y2 = v.m * v.x2 + v.c, m = (y2 - y1) / (v.x2 - v.x1);
    return `*y* = ${lin(m, y1 - m * v.x1)}`;
  },
  key: (v) => `${v.level}|${v.m}|${v.c}|${v.level >= 2 ? v.x1 : ""}|${v.level === 3 ? v.x2 : ""}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const pt = (x: number) => `(${signed(x)},${NB}${signed(v.m * x + v.c)})`;
    if (v.level === 1) return { ask: `A straight line has gradient ${signed(v.m)} and passes through the point (0,${NB}${signed(v.c)}). Find an equation of the line.`, answer: line(lineEquation.answer(v)) };
    if (v.level === 2) return { ask: `A straight line has gradient ${signed(v.m)} and passes through the point ${pt(v.x1)}. Find an equation of the line.`, answer: line(lineEquation.answer(v)) };
    return { ask: `A straight line passes through the points ${pt(v.x1)} and ${pt(v.x2)}. Find an equation of the line.`, full: [line(signed(v.m), "", "Gradient =")], answer: line(lineEquation.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a20.01-function-notation: A20.01 Reading and writing function notation, substituting into functions (Year 11). Exam
 * parts: JUN 2019 1H Q20a (f(x) = 3x − 5: find f(4)), NOV 2018 2H Q17a (f(−2) of a quadratic), MOCK SET 06 1H Q18b
 * (f(a) = 7: find a).
 * Answer, two ways: substituted directly; and by Horner's rule (or, for level 3, trying whole numbers).
 */
type FnValues = { level: number; a: number; b: number; c: number; k: number };
const fText = (v: FnValues) => (v.level === 2 ? quad(v.a, v.b, v.c) : lin(v.a, v.b));
const fAt = (v: FnValues, x: number) => (v.level === 2 ? v.a * x * x + v.b * x + v.c : v.a * x + v.b);
export const functionNotation = examFamily<FnValues>({
  id: "a20.01-function-notation",
  version: 1,
  objective: "A20.01",
  title: "Function notation",
  starterForm: true,
  levels: [
    { level: 1, name: "f(a) of a linear function", adds: "f(x) = 3x − 5: f(4) means put x = 4 into the rule." },
    { level: 2, name: "f(a) of a quadratic", adds: "f(x) = x² − 3x + 2 at a negative number: square first, keep the signs." },
    { level: 3, name: "f(a) = k", adds: "Given the output, find the input: solve 3a − 5 = 16." },
  ],
  draw(r, level) {
    if (level === 2) return { level, a: r.pick([1, 1, 2, 3]), b: r.int(-6, 6), c: r.int(-9, 9), k: r.int(-4, -1) };
    return { level, a: r.pick([-3, -2, 2, 3, 4, 5, 6]), b: r.int(-9, 9), c: 0, k: r.int(-5, 9) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.b === 0) out.push("A number term (or x term) in the rule.");
    if (v.level === 2 && v.c === 0) out.push("A constant term.");
    if (v.level !== 2 && (v.k === 0 || v.k === 1)) out.push("Not 0 or 1.");
    return out;
  },
  answer: (v) => (v.level === 3 ? signed(v.k) : signed(fAt(v, v.k))),
  check(v) {
    if (v.level === 3) { const target = v.a * v.k + v.b; for (let x = -30; x <= 30; x++) if (v.a * x + v.b === target) return signed(x); return "none"; }
    const coeffs = v.level === 2 ? [v.a, v.b, v.c] : [v.a, v.b];
    let y = 0; for (const co of coeffs) y = y * v.k + co;
    return signed(y);
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.k}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 3) return { ask: `f(*x*) = ${fText(v)}. Given that f(*a*) = ${signed(fAt(v, v.k))}, find the value of *a*.`, answer: line(functionNotation.answer(v), "", "*a* =") };
    return { ask: `f(*x*) = ${fText(v)}. Find f(${signed(v.k)}).`, answer: line(functionNotation.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a14.13-sign-change: A14.13 Show that a solution to a complex equation lies between two given values (Year 10). Exam
 * parts: JUN 2018 1H Q16a (x³ + 4x = 1 has a solution between 0 and 1), NOV 2017 2H Q15a, MOCK SET 03 3H Q17a.
 * Answer, two ways: in thousandths (exact); and Horner's rule in decimals, rounded to 3 decimal places.
 */
type SignValues = { level: number; p: number; q: number; a10: number };
// f(x) = x³ + p x + q; a10 is the lower value in tenths.
const fThousandths = (v: SignValues, x10: number) => x10 * x10 * x10 + v.p * x10 * 100 + v.q * 1000;
const val3 = (n: number) => decimalOf(n, 3);
const step10 = (v: SignValues) => (v.level === 3 ? 1 : 10);
export const signChange = examFamily<SignValues>({
  id: "a14.13-sign-change",
  version: 1,
  objective: "A14.13",
  title: "A solution between two values",
  columns: 1,
  levels: [
    { level: 1, name: "Two whole numbers", adds: "Work out x³ + px + q at both values: one answer negative and one positive shows a solution between them." },
    { level: 2, name: "Find the two whole numbers", adds: "Try whole numbers until the sign changes: the solution lies between them." },
    { level: 3, name: "One decimal place", adds: "The same at two values 0.1 apart, such as 1.5 and 1.6." },
  ],
  draw(r, level) {
    const p = r.int(-8, 8);
    if (level === 2) {
      // The interval first (so its answers come up evenly), then a root inside it and the number term that puts it there.
      const n = r.int(0, 4), x0 = n + r.int(1, 9) / 10;
      return { level, p, q: -Math.round(x0 * x0 * x0 + p * x0), a10: 10 * n };
    }
    const a10 = level === 3 ? r.int(2, 40) : 10 * r.int(0, 4);
    if (level === 1) return { level, p, q: r.int(-12, 12), a10 };
    // Level 3: the number terms that give a sign change between a and a + 0.1 (f(a) + q and f(a + 0.1) + q of
    // different signs), one picked; none for a narrow step.
    const f0 = fThousandths({ level, p, q: 0, a10 }, a10), f1 = fThousandths({ level, p, q: 0, a10 }, a10 + 1);
    const qs: number[] = [];
    for (let q = -99; q <= 99; q++) if (Math.sign(f0 + 1000 * q) * Math.sign(f1 + 1000 * q) < 0) qs.push(q);
    return qs.length ? { level, p, q: r.pick(qs), a10 } : null;
  },
  problems(v) {
    const out: string[] = [];
    const lo = fThousandths(v, v.a10), hi = fThousandths(v, v.a10 + step10(v));
    if (lo === 0 || hi === 0 || Math.sign(lo) === Math.sign(hi)) out.push("A sign change between the two values.");
    if (v.p === 0 || v.q === 0) out.push("Both an x term and a number term.");
    if (v.level === 3 && v.a10 % 10 === 0) out.push("Level 3 values have one decimal place.");
    if (v.level === 2) {
      // Exactly one sign change from x = 0 to x = 6, so "the positive solution" is one.
      let changes = 0;
      for (let x = 0; x < 6; x++) { const a = fThousandths(v, 10 * x), b = fThousandths(v, 10 * x + 10); if (a === 0 || Math.sign(a) !== Math.sign(b)) changes++; }
      if (changes !== 1) out.push("One positive solution.");
    }
    if (Math.abs(lo) > 60000 || Math.abs(hi) > 60000) out.push("Values under 60.");
    if (Math.abs(v.q) > 99) out.push("A number term up to 99.");
    return out;
  },
  answer(v) {
    const lo = fThousandths(v, v.a10), hi = fThousandths(v, v.a10 + step10(v));
    if (v.level === 2) return `${v.a10 / 10} and ${v.a10 / 10 + 1}`;
    return `${val3(lo)},   ${val3(hi)}`;
  },
  check(v) {
    const f = (x: number) => ((x + 0) * x + v.p) * x + v.q;
    const r3 = (y: number) => { const n = Math.round(y * 1000); return decimalOf(n, 3); };
    if (v.level === 2) { for (let x = 0; x < 6; x++) if (Math.sign(f(x)) !== Math.sign(f(x + 1))) return `${x} and ${x + 1}`; return "none"; }
    const a = v.a10 / 10, b = (v.a10 + step10(v)) / 10;
    return `${r3(f(a))},   ${r3(f(b))}`;
  },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.level === 2 ? "" : v.a10}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const eq = `*x*³${term(v.p, "*x*")}${term(v.q, "")} = 0`, expr = `*x*³${term(v.p, "*x*")}${term(v.q, "")}`;
    if (v.level === 2) return { ask: `The equation ${eq} has one positive solution. Between which two consecutive whole numbers does it lie?`, answer: line(signChange.answer(v)) };
    const a = decimalOf(v.a10, 1), b = decimalOf(v.a10 + step10(v), 1);
    const lo = val3(fThousandths(v, v.a10)), hi = val3(fThousandths(v, v.a10 + step10(v)));
    return { ask: `The equation ${eq} has a solution between ${a} and ${b}. Work out the value of ${expr} when *x* = ${a} and when *x* = ${b}.`, more: [line(lo, "", `*x* = ${a}:`)], answer: line(hi, "", `*x* = ${b}:`) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a11.06-simultaneous-linear: A11.06 Solve two linear simultaneous equations in simple cases (Year 9). Exam parts:
 * JUN 2017 1H Q11 (3x + 2y = 16, 5x − 2y = 8: add), NOV 2018 2H Q9 (subtract), MOCK SET 04 1H Q12 (multiply one
 * equation, then add).
 * Answer, two ways: from the solution the equations were built on; and Cramer's rule.
 */
type SimValues = { level: number; a: number; b: number; c: number; d: number; x: number; y: number };
const pairText = (x: number, y: number) => `*x* = ${signed(x)}, *y* = ${signed(y)}`;
export const simultaneousLinear = examFamily<SimValues>({
  id: "a11.06-simultaneous-linear",
  version: 1,
  objective: "A11.06",
  title: "Simultaneous equations",
  levels: [
    { level: 1, name: "Add to eliminate", adds: "The y terms are opposite (+2y and −2y): add the equations." },
    { level: 2, name: "Subtract to eliminate", adds: "The same number of x (or y) in both: subtract one equation from the other." },
    { level: 3, name: "Multiply one equation", adds: "Multiply one equation so the y terms are opposite, then add." },
  ],
  draw(r, level) {
    const x = r.int(-4, 9), y = r.int(-5, 8), a = r.int(1, 6), c = r.int(1, 6);
    if (level === 1) { const b = r.int(1, 5); return { level, a, b, c, d: -b, x, y }; }
    if (level === 2) { const b = r.int(1, 5), d = r.pick([-3, -2, -1, 1, 2, 3, 4]); return { level, a, b, c: a, d, x, y }; }
    const d = r.pick([-1, 1, 2, -2]), k = r.int(2, 4);
    return { level, a, b: -k * d, c, d, x, y };
  },
  problems(v) {
    const out: string[] = [];
    if (v.x === 0 || v.y === 0 || v.x === v.y) out.push("Two different non-zero answers.");
    if (v.a * v.d - v.b * v.c === 0) out.push("One solution.");
    if (v.level === 2 && v.b === v.d) out.push("The y terms differ.");
    if (v.level === 2 && v.d === -v.b) out.push("Not opposite y terms (that is level 1's adding).");
    if (v.level === 3 && (v.a === v.c || Math.abs(v.b) === Math.abs(v.d))) out.push("Needs a multiplication first.");
    if (Math.abs(v.a * v.x + v.b * v.y) > 60 || Math.abs(v.c * v.x + v.d * v.y) > 60) out.push("Small right-hand sides.");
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
    return { ask: `Solve the simultaneous equations ${eq(v.a, v.b)} and ${eq(v.c, v.d)}`, answer: line(simultaneousLinear.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * Linear inequalities: A10.03 unknowns on one side (Year 9) and A10.04 unknowns on both sides (Year 9). Exam parts:
 * JUN 2018 1F Q22 (3x + 5 > 17), NOV 2019 1H Q6 (5 − 2x ≤ 11), MOCK SET 02 1H Q8 (7x − 3 > 4x + 9), JUN 2017 2H Q8
 * (3(x − 2) < x + 4).
 * Answer, two ways: from the boundary the question was built on; and testing whole numbers either side of it in the
 * printed inequality.
 */
type IneqValues = { level: number; a: number; b: number; c: number; d: number; k: number; op: number };
const OPS = ["<", "≤", ">", "≥"] as const;
const flipOp = (i: number) => (i + 2) % 4;
/** The two sides as numbers at x, and the printed inequality. */
function sides(v: IneqValues, both: boolean): { l: (x: number) => number; r: (x: number) => number; text: string } {
  if (!both) {
    // level 1: a x + b ? c; level 2 the same with a > 1; level 3: b − a x ? c.
    if (v.level === 3) return { l: (x) => v.b - v.a * x, r: () => v.c, text: `${v.b} − ${v.a === 1 ? "" : v.a}*x* ${OPS[v.op]} ${signed(v.c)}` };
    return { l: (x) => v.a * x + v.b, r: () => v.c, text: `${lin(v.a, v.b)} ${OPS[v.op]} ${signed(v.c)}` };
  }
  if (v.level === 3) return { l: (x) => v.a * (x + v.b), r: (x) => v.c * x + v.d, text: `${v.a}(*x* ${v.b < 0 ? "−" : "+"} ${Math.abs(v.b)}) ${OPS[v.op]} ${lin(v.c, v.d)}` };
  return { l: (x) => v.a * x + v.b, r: (x) => v.c * x + v.d, text: `${lin(v.a, v.b)} ${OPS[v.op]} ${lin(v.c, v.d)}` };
}
const holds = (op: number, l: number, r: number) => (op === 0 ? l < r : op === 1 ? l <= r : op === 2 ? l > r : l >= r);
function inequalityFamily(both: boolean) {
  const fam = examFamily<IneqValues>({
    id: both ? "a10.04-inequality-both-sides" : "a10.03-linear-inequality",
    version: 1,
    objective: both ? "A10.04" : "A10.03",
    title: both ? "Inequalities with x on both sides" : "Solving a linear inequality",
    starterForm: true,
    levels: both
      ? [
          { level: 1, name: "More x on the left", adds: "7x − 3 > 4x + 9: take 4x from both sides, then solve as an equation." },
          { level: 2, name: "More x on the right", adds: "2x + 9 < 5x − 3: collect x on the right, so 12 < 3x means x > 4." },
          { level: 3, name: "With a bracket", adds: "Expand first: 3(x − 2) < x + 4." },
        ]
      : [
          { level: 1, name: "One step", adds: "x + 7 > 12 or 4x ≤ 20: undo one operation." },
          { level: 2, name: "Two steps", adds: "3x + 5 > 17: subtract, then divide." },
          { level: 3, name: "A negative x term", adds: "5 − 2x ≤ 11: dividing by a negative number turns the sign round." },
        ],
    draw(r, level) {
      const k = r.int(-6, 9), op = r.int(0, 3);
      if (!both) {
        if (level === 1) { const one = r.chance(0.5); const a = one ? 1 : r.int(2, 6), b = one ? r.int(-9, 9) : 0; return { level, a, b, c: a * k + b, d: 0, k, op }; }
        if (level === 2) { const a = r.int(2, 7), b = r.int(-12, 12); return { level, a, b, c: a * k + b, d: 0, k, op }; }
        const a = r.int(1, 5), b = r.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]); return { level, a, b, c: b - a * k, d: 0, k, op };
      }
      if (level === 3) { const a = r.int(2, 5), b = r.int(-5, 5), c = r.int(1, a - 1 || 1); return { level, a, b, c, d: a * (k + b) - c * k, k, op }; }
      const [big, small] = [r.int(3, 9), r.int(1, 6)];
      const a = level === 1 ? big : small, c = level === 1 ? small : big, b = r.int(-12, 12);
      return { level, a, b, c, d: a * k + b - c * k, k, op };
    },
    problems(v, level) {
      const out: string[] = [];
      if (both) {
        if (v.a === v.c) out.push("Different numbers of x.");
        if (level === 1 && v.a < v.c) out.push("More x on the left.");
        if (level === 2 && v.a > v.c) out.push("More x on the right.");
        if (level === 3 && (v.b === 0 || v.a <= v.c)) out.push("A real bracket, more x on the left.");
        if (Math.abs(v.d) > 40 || v.d === 0) out.push("A small non-zero number term.");
      } else {
        if (level === 1 && v.a !== 1 && v.b !== 0) out.push("One step.");
        if (level === 1 && v.a === 1 && v.b === 0) out.push("Not already solved.");
        if (level === 2 && v.b === 0) out.push("Two steps.");
        if (Math.abs(v.c) > 60) out.push("A small right-hand side.");
      }
      if (v.k === 0) out.push("A boundary that is not 0.");
      return out;
    },
    answer(v) {
      // Dividing by a negative x coefficient (level 3 one side; more x on the right both sides) turns the sign round.
      const flips = (!both && v.level === 3) || (both && v.level === 2);
      return `*x* ${OPS[flips ? flipOp(v.op) : v.op]} ${signed(v.k)}`;
    },
    check(v) {
      const s = sides(v, both);
      const above = holds(v.op, s.l(v.k + 50), s.r(v.k + 50)), at = holds(v.op, s.l(v.k), s.r(v.k));
      return `*x* ${above ? (at ? "≥" : ">") : (at ? "≤" : "<")} ${signed(v.k)}`;
    },
    key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.d}|${v.op}`,
    features: (v): Features => ({ op: OPS[v.op] }),
    show(v): Shown {
      return { ask: `Solve ${sides(v, both).text}`, answer: line(fam.answer(v)) };
    },
  });
  return fam;
}
export const linearInequality = inequalityFamily(false);
export const inequalityBothSides = inequalityFamily(true);

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a15.04-quadratic-terms: A15.04 Generate terms of a quadratic sequence from its nth term x² + c (Year 10). Exam parts:
 * JUN 2019 1F Q20 (the first three terms of n² + 4), NOV 2018 3F Q19 (the 10th term of 2n² − 1), MOCK SET 05 1F Q22
 * (which term of n² + 5 is 149).
 * Answer, two ways: substituted; and the sequence built from its first term by its growing differences.
 */
type QtValues = { level: number; a: number; c: number; n: number };
const qtValue = (v: QtValues, n: number) => v.a * n * n + v.c;
export const quadraticTerms = examFamily<QtValues>({
  id: "a15.04-quadratic-terms",
  version: 1,
  objective: "A15.04",
  title: "Terms of a quadratic sequence",
  starterForm: true,
  levels: [
    { level: 1, name: "The first three terms", adds: "Put n = 1, 2 and 3 into n² + c." },
    { level: 2, name: "A later term", adds: "The 10th term of 2n² − 1: square first, then multiply, then add." },
    { level: 3, name: "Which term?", adds: "Which term of n² + 5 is 149? Solve n² + 5 = 149." },
  ],
  draw(r, level) {
    return { level, a: level === 2 ? r.int(1, 4) : 1, c: r.int(-9, 15), n: level === 2 ? r.int(6, 15) : r.int(5, 20) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.c === 0) out.push("A number term.");
    if (v.level === 2 && v.a === 1 && v.c > 0 && v.n === 10) out.push("Not too quick.");
    return out;
  },
  answer: (v) => (v.level === 1 ? [1, 2, 3].map((n) => signed(qtValue(v, n))).join(",   ") : v.level === 2 ? signed(qtValue(v, v.n)) : String(v.n)),
  check(v) {
    // Build the terms: start at a + c, then add a × 3, a × 5, a × 7 ...
    const terms: number[] = [v.a + v.c];
    for (let k = 1; k < 25; k++) terms.push(terms[k - 1] + v.a * (2 * k + 1));
    if (v.level === 1) return terms.slice(0, 3).map(signed).join(",   ");
    if (v.level === 2) return signed(terms[v.n - 1]);
    const target = qtValue(v, v.n);
    return String(terms.indexOf(target) + 1);
  },
  key: (v) => `${v.level}|${v.a}|${v.c}|${v.level === 1 ? "" : v.n}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const nth = `${v.a === 1 ? "" : v.a}*n*²${term(v.c, "")}`;
    if (v.level === 1) return { ask: `The *n*th term of a sequence is ${nth}. Write down the first three terms of the sequence.`, answer: line(quadraticTerms.answer(v)) };
    if (v.level === 2) return { ask: `The *n*th term of a sequence is ${nth}. Work out the ${v.n}th term of the sequence.`, answer: line(quadraticTerms.answer(v)) };
    return { ask: `The *n*th term of a sequence is ${nth}. Which term of the sequence is equal to ${signed(qtValue(v, v.n))}?`, answer: line(quadraticTerms.answer(v), "", "Term number") };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a14.03-solve-factorising: A14.03 Solve a quadratic equation of the form x² + bx + c = 0 by factorising (Year 10).
 * Exam parts: JUN 2017 1H Q12 (x² + 7x + 12 = 0), NOV 2019 1F Q27 (x² − 2x − 15 = 0), MOCK SET 03 1H Q14 (x² = 3x + 10).
 * Answer, two ways: from the roots the equation was built on; and the quadratic formula.
 */
type SolveValues = { level: number; p: number; q: number };
// Roots p < q: x² − (p + q) x + pq = 0.
const solveText = (p: number, q: number) => `*x* = ${signed(Math.min(p, q))} or *x* = ${signed(Math.max(p, q))}`;
export const solveFactorising = examFamily<SolveValues>({
  id: "a14.03-solve-factorising",
  version: 1,
  objective: "A14.03",
  title: "Solving quadratics by factorising",
  levels: [
    { level: 1, name: "All added", adds: "x² + 7x + 12 = 0: factorise to (x + 3)(x + 4) = 0, so x = −3 or x = −4." },
    { level: 2, name: "Negative numbers", adds: "x² − 2x − 15 = 0: one or both factors have a negative number." },
    { level: 3, name: "Rearrange first", adds: "x² = 3x + 10: make one side 0 first, then factorise." },
  ],
  draw(r, level) {
    if (level === 1) return { level, p: -r.int(1, 9), q: -r.int(1, 9) };
    return { level, p: r.int(-9, 9), q: r.int(-9, 9) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.p === v.q) out.push("Two different solutions.");
    if (v.p === 0 || v.q === 0) out.push("No zero solution.");
    if (level >= 2 && v.p < 0 && v.q < 0) out.push("A negative number in a factor.");
    if (v.p + v.q === 0) out.push("An x term.");
    return out;
  },
  answer: (v) => solveText(v.p, v.q),
  check(v) {
    const b = -(v.p + v.q), c = v.p * v.q, s = Math.sqrt(b * b - 4 * c);
    return solveText(Math.round((-b - s) / 2), Math.round((-b + s) / 2));
  },
  key: (v) => `${v.level}|${Math.min(v.p, v.q)}|${Math.max(v.p, v.q)}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const b = -(v.p + v.q), c = v.p * v.q;
    const eq = v.level === 3 ? `*x*² = ${lin(-b, -c)}` : `${quad(1, b, c)} = 0`;
    return { ask: `Solve ${eq}`, answer: line(solveFactorising.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a18.05-circle-tangent: A18.05 Find the equation of a tangent to a circle at a given point (Year 11, Higher). Exam
 * parts: JUN 2019 3H Q20 (x² + y² = 20 at (2, 4)), NOV 2018 1H Q22, MOCK SET 02 3H Q21.
 * Answer, two ways: the tangent's gradient is −1 ÷ the radius's gradient, then c from the point; and the line through
 * the point and the point one step along the tangent's direction, in exact fractions.
 */
type TanValues = { level: number; a: number; b: number };
const coef = (f: Fraction, x: string, first: boolean) => {
  if (f.n === 0) return "";
  const size = f.d === 1 ? (Math.abs(f.n) === 1 && x ? "" : String(Math.abs(f.n))) : `{${Math.abs(f.n)}/${f.d}}`;
  return first ? `${f.n < 0 ? "−" : ""}${size}${x}` : ` ${f.n < 0 ? "−" : "+"} ${size}${x}`;
};
const tangentText = (m: Fraction, c: Fraction) => `*y* = ${coef(m, "*x*", true)}${coef(c, "", false)}`;
export const circleTangent = examFamily<TanValues>({
  id: "a18.05-circle-tangent",
  version: 1,
  objective: "A18.05",
  title: "The tangent to a circle",
  levels: [
    { level: 1, name: "A whole-number gradient", adds: "Radius gradient b/a, tangent gradient −a/b (a whole number here), then c from the point." },
    { level: 2, name: "A fraction gradient", adds: "The same when the tangent's gradient is a fraction such as −{3/4}." },
  ],
  draw(r) {
    return { level: 0, a: r.pick([-8, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 8]), b: r.pick([-8, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 8]) };
  },
  problems(v, level) {
    const out: string[] = [];
    const r2 = v.a * v.a + v.b * v.b;
    if (r2 > 100 || r2 < 5) out.push("r² from 5 to 100.");
    if (level === 1 && v.a % v.b !== 0) out.push("A whole-number gradient.");
    if (level === 2 && v.a % v.b === 0) out.push("A fraction gradient.");
    if (Math.abs(v.a) === Math.abs(v.b)) out.push("Not a gradient of ±1.");
    return out;
  },
  answer(v) {
    const m = frac(-v.a, v.b), c = add(frac(v.b), mul(frac(v.a), frac(v.a, v.b)));
    return tangentText(m, c);
  },
  check(v) {
    // The tangent runs along (−b, a) from P: the line through P and P + (−b, a).
    const P = [frac(v.a), frac(v.b)], Q = [frac(v.a - v.b), frac(v.b + v.a)];
    const m = div(sub(Q[1], P[1]), sub(Q[0], P[0])), c = sub(P[1], mul(m, P[0]));
    return tangentText(m, c);
  },
  key: (v) => `${v.a}|${v.b}`,
  features: (v): Features => ({ quadrant: `${Math.sign(v.a)}${Math.sign(v.b)}` }),
  show(v): Shown {
    const r2 = v.a * v.a + v.b * v.b;
    return { ask: `*P*(${signed(v.a)}, ${signed(v.b)}) is a point on the circle with equation *x*² + *y*² = ${r2}. Find an equation of the tangent to the circle at *P*.`, full: [line(answerText(frac(v.b, v.a)), "", "Gradient of the radius *OP* =")], answer: line(circleTangent.answer(v)) };
  },
});
// The family's levels pick from one draw: level set on the way out.
const tangentDraw = circleTangent.draw;
circleTangent.draw = (r, level) => { const v = tangentDraw(r, level); return v ? { ...v, level } : v; };

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a8.03-expand-binomials: A8.03 Multiply two linear expressions of the form (ax ± b)(cx ± d) (Year 9). Exam parts:
 * JUN 2018 1H Q8 ((2x + 3)(x − 4)), NOV 2017 1H Q5 ((3x − 2)(2x + 5)), MOCK SET 04 2H Q6.
 * Answer, two ways: the four products of the grid collected; and the expression's values at x = −1, 0 and 1, which
 * fix the three coefficients.
 */
type ExpValues = { level: number; a: number; b: number; c: number; d: number };
export const expandBinomials = examFamily<ExpValues>({
  id: "a8.03-expand-binomials",
  version: 1,
  objective: "A8.03",
  title: "Expanding two brackets with x terms",
  starterForm: true,
  levels: [
    { level: 1, name: "One bracket starts with a number of x", adds: "(2x + 3)(x + 4): the grid's four products, then collect the x terms." },
    { level: 2, name: "With negatives", adds: "(2x + 3)(x − 4) = 2x² − 5x − 12: keep the signs in the grid." },
    { level: 3, name: "Both brackets start with a number of x", adds: "(3x − 2)(2x + 5) = 6x² + 11x − 10." },
  ],
  draw(r, level) {
    if (level === 3) return { level, a: r.int(2, 5), b: r.pick([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7]), c: r.int(2, 5), d: r.pick([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7]) };
    const first = r.chance(0.5), k = r.int(2, 5);
    const nums = level === 1 ? [r.int(1, 9), r.int(1, 9)] : [r.int(-9, 9), r.int(-9, 9)];
    return { level, a: first ? k : 1, b: nums[0], c: first ? 1 : k, d: nums[1] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.b === 0 || v.d === 0) out.push("A number in each bracket.");
    if (level === 2 && v.b > 0 && v.d > 0) out.push("A negative number.");
    if (v.a * v.d + v.b * v.c === 0) out.push("An x term.");
    if (level === 3 && v.a === v.c && v.b === v.d) out.push("Two different brackets.");
    return out;
  },
  answer: (v) => quad(v.a * v.c, v.a * v.d + v.b * v.c, v.b * v.d),
  check(v) {
    const at = (x: number) => (v.a * x + v.b) * (v.c * x + v.d);
    const r0 = at(0), s = at(1), t = at(-1);
    const p = (s + t) / 2 - r0, q = (s - t) / 2;
    return quad(p, q, r0);
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.d}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const br = (k: number, n: number) => `(${k === 1 ? "" : k}*x* ${n < 0 ? "−" : "+"} ${Math.abs(n)})`;
    return { ask: `Expand and simplify ${br(v.a, v.b)}${br(v.c, v.d)}`, answer: line(expandBinomials.answer(v)) };
  },
});

export const EXAM6_ALGEBRA = [lineEquation, functionNotation, signChange, simultaneousLinear, linearInequality, inequalityBothSides, quadraticTerms, solveFactorising, circleTangent, expandBinomials] as const;
