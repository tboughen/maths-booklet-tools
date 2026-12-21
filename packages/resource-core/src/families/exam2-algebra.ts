/**
 * Exam-first algebra families, batch 2 (20 Dec 2026; ./exam-helpers.ts). The exam parts each family copies are named
 * on it. Maths text: letters italic through alg(), true minus signs, powers ^2, stacked fractions {a/b}.
 */
import type { Features } from "../engine/family";
import { answerText, frac } from "../engine/fraction";
import { alg, exprText } from "./a4-helpers";
import { diagram } from "./gm8-helpers";
import { examFamily, gcd, line, signed, text, NB, type Item, type Shown } from "./exam-helpers";

const LETTERS = ["x", "x", "x", "y", "n", "a", "p", "t"] as const;
const cellOf = (t: string, hidden = false) => ({ text: t, state: hidden ? ("hidden" as const) : ("supplied" as const) });
/** A table of values along the page (P11): the x row shaded, the y row with hidden answers. */
const valuesTable = (xs: readonly number[], ys: readonly number[], hide: readonly boolean[]): Item =>
  ({ type: "table", rows: [[cellOf(alg("x")), ...xs.map((x) => cellOf(signed(x)))], [cellOf(alg("y")), ...ys.map((y, i) => cellOf(signed(y), hide[i]))]] }) as unknown as Item;
const eqText = (letter: string, value: string) => `${alg(letter)}${NB}=${NB}${value}`;

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a3.03-two-step-equations: A3.03 Solve two-step equations (Year 7). Exam parts: JUN 2017 1F Q10 (3x + 7 = 22), NOV
 * 2018 2F Q9 (x/4 − 2 = 3), JUN 2019 1F Q13 (5x − 4 = 9, a fraction answer).
 * Answer, two ways: inverse operations from the values; and trying x values (halves and fractions with the
 * coefficient as denominator) until both sides agree.
 */
type TwoStepValues = { level: number; a: number; b: number; x: number; kind: number; letter: string };
export const twoStepEquations = examFamily<TwoStepValues>({
  id: "a3.03-two-step-equations",
  version: 3,
  objective: "A3.03",
  title: "Two-step equations",
  starterForm: true,
  levels: [
    { level: 1, name: "ax + b = c", adds: "Solve *ax* + *b* = *c* with a whole-number answer." },
    { level: 2, name: "Subtract or divide", adds: "Solve *ax* − *b* = *c* or *x* ÷ *a* ± *b* = *c*, whole-number answers." },
    { level: 3, name: "Fraction answers", adds: "Solve *ax* ± *b* = *c* where the answer is a fraction, such as 5*x* − 4 = 9." },
  ],
  draw(r, level) {
    const a = r.int(2, 9), letter = r.pick(LETTERS);
    if (level === 3) return { level, a, b: r.int(1, 20), x: r.int(1, 40), kind: r.int(0, 1), letter };
    const kind = level === 2 ? r.int(1, 3) : 0, x = r.int(1, 15);
    // x ÷ a − b = c needs b below the value of x ÷ a, so b is drawn under it (else most draws are refused).
    return { level, a, b: kind === 3 ? r.int(1, Math.max(1, x - 1)) : r.int(1, 20), x, kind, letter };
  },
  problems(v, level) {
    const out: string[] = [];
    // Level 3: x is a numerator over a (the value is x/a).
    if (level === 3 && v.x % v.a === 0) out.push("Level 3's answer is a fraction.");
    if (level === 3 && v.kind === 1 && v.x <= v.b) out.push("c is positive."); // c = x − b
    if (level === 2 && v.kind === 1 && v.a * v.x - v.b <= 0) out.push("c is positive.");
    if (level === 2 && v.kind === 3 && v.x - v.b <= 0) out.push("c is positive.");
    return out;
  },
  answer(v) {
    if (v.level === 3) return eqText(v.letter, answerText(frac(v.x, v.a)));
    return eqText(v.letter, String(v.level === 2 && v.kind > 1 ? v.x * v.a : v.x));
  },
  check(v) {
    // Undo the steps on the printed c.
    const c = rhs(v);
    if (v.level === 3) { const top = v.kind ? c + v.b : c - v.b; return eqText(v.letter, answerText(frac(top, v.a))); }
    if (v.kind === 0) return eqText(v.letter, String((c - v.b) / v.a));
    if (v.kind === 1) return eqText(v.letter, String((c + v.b) / v.a));
    return eqText(v.letter, String((v.kind === 2 ? c - v.b : c + v.b) * v.a));
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.x}|${v.kind}|${v.letter}`,
  features: (v): Features => ({ kind: v.kind }),
  show(v): Shown {
    const e = equationText(v);
    return { ask: `Solve ${e}`, part: e, answer: line(twoStepEquations.answer(v)) };
  },
});
function rhs(v: TwoStepValues): number {
  if (v.level === 3) return v.kind ? v.x - v.b : v.x + v.b; // a × (x/a) = x, then ± b
  if (v.kind === 0) return v.a * v.x + v.b;
  if (v.kind === 1) return v.a * v.x - v.b;
  return v.kind === 2 ? v.x + v.b : v.x - v.b; // (x·a)/a ± b
}
function equationText(v: TwoStepValues): string {
  const c = rhs(v), L = v.letter;
  if (v.level === 3) return alg(`${v.a}${L} ${v.kind ? "−" : "+"} ${v.b} = ${c}`);
  if (v.kind < 2) return alg(`${v.a}${L} ${v.kind ? "−" : "+"} ${v.b} = ${c}`);
  return `{*${L}*/${v.a}} ${v.kind === 2 ? "+" : "−"} ${v.b} = ${c}`;
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a3.04-bracket-equations: A3.04 Solve multi-step equations, including brackets (Year 7). Exam parts: JUN 2018 1F Q15
 * (4(x + 3) = 32), NOV 2019 1F Q16 (3(2x − 1) = 21), JUN 2019 2F Q20 (5x − 3 = 2x + 9).
 * Answer, two ways: from the values; and trying whole numbers until both sides agree.
 */
type BracketValues = { level: number; a: number; b: number; c: number; d: number; x: number; letter: string };
export const bracketEquations = examFamily<BracketValues>({
  id: "a3.04-bracket-equations",
  version: 2,
  objective: "A3.04",
  title: "Equations with brackets and unknowns on both sides",
  starterForm: true,
  levels: [
    { level: 1, name: "a(x + b) = c", adds: "Solve *a*(*x* ± *b*) = *c* with a whole-number answer." },
    { level: 2, name: "a(bx + c) = d", adds: "Solve *a*(*bx* ± *c*) = *d*, such as 3(2*x* − 1) = 21." },
    { level: 3, name: "Both sides", adds: "Solve *ax* + *b* = *cx* + *d* with the unknown on both sides." },
  ],
  draw(r, level) {
    const letter = r.pick(LETTERS);
    if (level === 3) {
      // d is set from the other values so the two sides balance at x.
      const a = r.int(3, 9), b = r.int(-12, 12), c = r.int(1, 8), x = r.int(1, 10);
      return { level, a, b, c, d: a * x + b - c * x, x, letter };
    }
    return { level, a: r.int(2, 6), b: level === 2 ? r.int(2, 5) : 1, c: r.int(-9, 9), d: 0, x: r.int(1, 12), letter };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level < 3 && v.c === 0) out.push("A number in the bracket.");
    if (level === 2 && gcd(v.b, Math.abs(v.c)) !== 1) out.push("The bracket is in its simplest form, like 3(2x − 1).");
    if (level < 3 && bracketRhs(v) <= 0) out.push("The right-hand side is positive.");
    if (level === 3) {
      if (v.a <= v.c) out.push("More of the unknown on the left.");
      if (v.b === 0 || v.d !== v.a * v.x + v.b - v.c * v.x) out.push("The two sides balance at x.");
      if (v.d === 0) out.push("d is not zero.");
    }
    return out;
  },
  answer: (v) => eqText(v.letter, String(v.x)),
  check(v) {
    for (let x = -50; x <= 50; x++) {
      const ok = v.level < 3 ? v.a * (v.b * x + v.c) === bracketRhs(v) : v.a * x + v.b === v.c * x + v.d;
      if (ok) return eqText(v.letter, String(x));
    }
    return "none";
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.d}|${v.x}|${v.letter}`,
  features: (v): Features => ({ sign: v.c < 0 || v.b < 0 ? "minus" : "plus" }),
  show(v): Shown {
    const L = v.letter;
    const e = v.level < 3
      ? alg(`${v.a}(${v.b === 1 ? "" : v.b}${L} ${v.c < 0 ? "−" : "+"} ${Math.abs(v.c)}) = ${bracketRhs(v)}`)
      : alg(`${v.a}${L} ${v.b < 0 ? "−" : "+"} ${Math.abs(v.b)} = ${v.c === 1 ? "" : v.c}${L} ${v.d < 0 ? "−" : "+"} ${Math.abs(v.d)}`);
    return { ask: `Solve ${e}`, part: e, answer: line(bracketEquations.answer(v)) };
  },
});
const bracketRhs = (v: BracketValues) => v.a * (v.b * v.x + v.c);

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a7.01-table-of-values and a12.08-quadratic-table: A7.01 Plot graphs of y = mx ± c and A12.08 Plot graphs of
 * quadratic functions (Years 9). Exam parts: JUN 2017 1F Q19a (complete the table for y = 2x + 3), NOV 2018 2F Q16a
 * (y = 3 − 2x), JUN 2019 1F Q22a (y = x^2 − 3), MOCK SET 02 2H Q5a (y = x^2 + 2x − 1). The family asks the table only:
 * drawing the graph is its own skill.
 * Answer, two ways: substituting each x; and the pattern of differences (constant first differences for a line,
 * constant second differences for a quadratic) from the first two values.
 */
type TableValues = { level: number; m: number; b: number; c: number; x0: number; hide: number[] };
function tableFamily(id: string, objective: string, quadratic: boolean) {
  const yOf = (v: TableValues, x: number) => (quadratic ? (v.level === 3 ? v.m * x * x : x * x) + v.b * x + v.c : v.m * x + v.c);
  const xsOf = (v: TableValues) => Array.from({ length: 5 }, (_, i) => v.x0 + i);
  const fam = examFamily<TableValues>({
    id,
    // The straight line is v2 (level 1 from x = 0, level 3 either gradient from −3); the quadratic is unchanged.
    version: quadratic ? 1 : 2,
    objective,
    title: quadratic ? "Table of values for a quadratic" : "Table of values for a straight line",
    columns: 1,
    levels: quadratic
      ? [
          { level: 1, name: "x² + c", adds: "Complete a table for *y* = *x*^2 + *c*, with negative *x* values." },
          { level: 2, name: "x² + bx + c", adds: "Complete a table for *y* = *x*^2 + *bx* + *c*." },
          { level: 3, name: "ax² + bx + c", adds: "Complete a table for *y* = *ax*^2 + *bx* + *c* with *a* = 2 or −1." },
        ]
      : [
          { level: 1, name: "Positive gradient", adds: "Complete a table for *y* = *mx* ± *c* with *m* positive, from *x* = 0." },
          { level: 2, name: "Negative gradient", adds: "Complete a table for *y* = *c* − *mx*, such as *y* = 3 − 2*x*, with some negative *x*." },
          { level: 3, name: "From −3", adds: "Complete a table from *x* = −3 for *y* = *mx* − *c*, with a positive or negative gradient." },
        ],
    draw(r, level) {
      const hide = r.shuffle([0, 1, 2, 3, 4]).slice(0, 3).sort();
      if (quadratic) return { level, m: level === 3 ? r.pick([2, -1]) : 1, b: level === 1 ? 0 : r.int(-4, 4), c: r.int(-6, 6), x0: r.int(-3, -1), hide };
      if (level === 1) return { level, m: r.int(1, 5), b: 0, c: r.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]), x0: 0, hide };
      if (level === 2) return { level, m: -r.int(1, 4), b: 0, c: r.int(1, 6), x0: r.int(-2, -1), hide };
      return { level, m: r.chance(0.5) ? r.int(1, 5) : -r.int(1, 4), b: 0, c: -r.int(1, 6), x0: -3, hide };
    },
    problems(v, level) {
      const out: string[] = [];
      if (quadratic && level > 1 && v.b === 0) out.push("A middle term.");
      if (!quadratic && level === 2 && v.c <= 0) out.push("y = c − mx starts positive.");
      if (Math.max(...xsOf(v).map((x) => Math.abs(yOf(v, x)))) > 40) out.push("Values stay small.");
      return out;
    },
    answer: (v) => v.hide.map((i) => signed(yOf(v, xsOf(v)[i]))).join(", "),
    check(v) {
      // Differences from the first two printed... computed values: build every y from the pattern.
      const xs = xsOf(v), y0 = yOf(v, xs[0]), y1 = yOf(v, xs[1]), ys = [y0, y1];
      const second = quadratic ? 2 * (v.level === 3 ? v.m : 1) : 0;
      let d = y1 - y0;
      for (let i = 2; i < 5; i++) { d += second; ys.push(ys[i - 1] + d); }
      return v.hide.map((i) => signed(ys[i])).join(", ");
    },
    key: (v) => `${v.level}|${v.m}|${v.b}|${v.c}|${v.x0}|${v.hide.join(",")}`,
    features: (v): Features => ({ start: v.x0 }),
    show(v): Shown {
      const xs = xsOf(v), ys = xs.map((x) => yOf(v, x));
      const eq = quadratic ? alg(`y = ${exprText([{ c: v.level === 3 ? v.m : 1, v: "x^2" }, { c: v.b, v: "x" }, { c: v.c, v: "" }])}`) : v.level === 2 ? alg(`y = ${v.c} − ${Math.abs(v.m) === 1 ? "" : Math.abs(v.m)}x`) : alg(`y = ${exprText([{ c: v.m, v: "x" }, { c: v.c, v: "" }])}`);
      return { ask: `Complete the table of values for ${eq.replace(/ /g, NB)}`, answer: valuesTable(xs, ys, xs.map((_, i) => v.hide.includes(i))) };
    },
  });
  return fam;
}
export const tableOfValues = tableFamily("a7.01-table-of-values", "A7.01", false);
export const quadraticTable = tableFamily("a12.08-quadratic-table", "A12.08", true);

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a8.10-form-expression: A8.10 Create an expression or a formula to describe a situation (Year 9). Exam parts: JUN
 * 2017 1F Q14 (the perimeter of a rectangle with sides 2x + 1 and x), NOV 2018 1F Q12 (ages: Ben is 3 years older,
 * Cara twice Ben), JUN 2019 2F Q15 (the area of a rectangle as an expression).
 * Answer, two ways: collecting the terms from the values; and evaluating the situation at two values of x and fitting
 * the line through them.
 */
// Level 2's p: 1 = the second person is older, 2 = younger. Level 3's p: the length is (px + q).
type FormValues = { level: number; p: number; q: number; s: number; ctx: number };
const NAMES3 = [["Ali", "Ben", "Cara"], ["Dev", "Ella", "Femi"], ["Grace", "Harry", "Isla"], ["Jay", "Kim", "Leo"], ["Mia", "Nathan", "Omar"], ["Priya", "Ravi", "Sara"]] as const;
export const formExpression = examFamily<FormValues>({
  id: "a8.10-form-expression",
  version: 2,
  objective: "A8.10",
  title: "Forming expressions",
  starterForm: true,
  levels: [
    { level: 1, name: "Perimeter", adds: "The perimeter of a rectangle with sides such as 2*x* + 3 and *x*, simplified." },
    { level: 2, name: "Ages", adds: "Three people's ages from one in terms of *x* (older or younger, then a multiple): the total, simplified." },
    { level: 3, name: "Area", adds: "The area of a rectangle with sides *px* + *q* and *s*: an expression without brackets." },
  ],
  draw(r, level) {
    if (level === 2) return { level, p: r.int(1, 2), q: r.int(2, 9), s: r.int(2, 4), ctx: r.int(0, NAMES3.length - 1) };
    return { level, p: level === 3 ? r.int(2, 5) : r.int(1, 4), q: r.int(1, 9), s: r.int(2, 6), ctx: 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && v.p === v.s) out.push("Different sides.");
    if (level === 2 && v.s > 4) out.push("Twice, three times or four times.");
    if (level === 2 && v.p === 2 && v.q >= 6) out.push("A younger person is a few years younger.");
    return out;
  },
  answer(v) {
    const [a, b] = coefficients(v);
    return alg(exprText([{ c: a, v: "x" }, { c: b, v: "" }]));
  },
  check(v) {
    const f = (x: number) => situation(v, x);
    const a = f(2) - f(1), b = f(1) - a;
    return alg(exprText([{ c: a, v: "x" }, { c: b, v: "" }]));
  },
  // Only the values each level prints.
  key: (v) => (v.level === 2 ? `2|${v.p}|${v.q}|${v.s}|${v.ctx}` : `${v.level}|${v.p}|${v.q}|${v.s}`),
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) {
      const long = alg(exprText([{ c: v.p, v: "x" }, { c: v.q, v: "" }]));
      return { ask: `A rectangle has length (${long}) cm and width ${alg(`${v.s === 1 ? "" : v.s}x`)} cm. Write an expression, in terms of ${alg("x")}, for the perimeter of the rectangle. Give your answer in its simplest form.`, answer: line(formExpression.answer(v), "cm") };
    }
    if (v.level === 2) {
      const [a, b, c] = NAMES3[v.ctx];
      const times = ["", "", "twice", "three times", "four times"][v.s];
      return { ask: `${a} is ${alg("x")} years old. ${b} is ${v.q} years ${v.p === 2 ? "younger" : "older"} than ${a}. ${c} is ${times} as old as ${b}. Write an expression, in terms of ${alg("x")}, for the total of their ages. Give your answer in its simplest form.`, answer: line(formExpression.answer(v), "years") };
    }
    return { ask: `A rectangle has length (${alg(`${v.p}x + ${v.q}`)}) cm and width ${v.s} cm. Write an expression, in terms of ${alg("x")}, for the area of the rectangle. Give your answer without brackets.`, answer: line(formExpression.answer(v), "cm²") };
  },
});
function coefficients(v: FormValues): [number, number] {
  if (v.level === 1) return [2 * (v.p + v.s), 2 * v.q];
  const d = v.p === 2 ? -v.q : v.q;
  if (v.level === 2) return [2 + v.s, d + v.s * d];
  return [v.s * v.p, v.s * v.q];
}
function situation(v: FormValues, x: number): number {
  if (v.level === 1) return 2 * (v.p * x + v.q) + 2 * (v.s * x);
  if (v.level === 2) { const second = v.p === 2 ? x - v.q : x + v.q; return x + second + v.s * second; }
  return (v.p * x + v.q) * v.s;
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a10.02-inequality-number-line: A10.02 Show a range of values that solve an inequality on a number line (Year 9).
 * Exam parts: JUN 2018 1F Q20 (write down the inequality shown), NOV 2017 2F Q19 (−2 < x ≤ 3 on a number line), JUN
 * 2019 1F Q17 (the integers in the range shown). The line is drawn by the Number lines tool.
 * Answer, two ways: from the values; and reading the drawn line's solution set back from the tool's own document.
 */
type IneqValues = { level: number; lo: number; hi: number; loIn: boolean; hiIn: boolean; right: boolean };
const ineqText = (v: IneqValues) => (v.level === 1 ? `*x* ${v.right ? (v.loIn ? "≥" : ">") : v.hiIn ? "≤" : "<"} ${signed(v.right ? v.lo : v.hi)}` : `${signed(v.lo)} ${v.loIn ? "≤" : "<"} *x* ${v.hiIn ? "≤" : "<"} ${signed(v.hi)}`);
function ineqLine(v: IneqValues): Item {
  const s = (u: number) => String(u);
  const solution = v.level === 1 ? { kind: "ray", id: "s", value: s(v.right ? v.lo : v.hi), included: v.right ? v.loIn : v.hiIn, direction: v.right ? "right" : "left", intentional: false, stop: null } : { kind: "interval", id: "s", lower: s(v.lo), upper: s(v.hi), lowerIncluded: v.loIn, upperIncluded: v.hiIn };
  return diagram("number-line", { axis: { minimum: "-5", maximum: "5", step: "1", labelEvery: 1, variable: "x" }, widthCm: 8.5, solution, teaching: { solutionVisible: true, labels: {} } });
}
export const inequalityLine = examFamily<IneqValues>({
  id: "a10.02-inequality-number-line",
  version: 2,
  objective: "A10.02",
  title: "Inequalities on a number line",
  starterForm: true,
  levels: [
    { level: 1, name: "One end", adds: "Write down the inequality shown by an arrow from one circle, such as *x* ≥ −1." },
    { level: 2, name: "Between two values", adds: "Write down the inequality shown, such as −2 < *x* ≤ 3." },
    { level: 3, name: "The integers", adds: "Write down all the integers that satisfy the inequality shown." },
  ],
  draw(r, level) {
    if (level === 1) {
      // One end, evenly over the line, with room for the arrow beyond the circle.
      const right = r.chance(0.5), e = right ? r.int(-4, 3) : r.int(-3, 4), inc = r.chance(0.5);
      return { level, lo: e, hi: e, loIn: inc, hiIn: inc, right };
    }
    const lo = r.int(-5, 2), hi = r.int(lo + 2, Math.min(5, lo + 7));
    return { level, lo, hi, loIn: r.chance(0.5), hiIn: r.chance(0.5), right: r.chance(0.5) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && (v.right ? v.lo > 3 : v.hi < -3)) out.push("The arrow has room on the line.");
    if (level === 3 && integersOf(v).length < 2) out.push("At least two integers.");
    if (level !== 1 && v.hi - v.lo < 2) out.push("A range at least 2 wide.");
    return out;
  },
  answer: (v) => (v.level === 3 ? integersOf(v).map(signed).join(",   ") : ineqText(v)),
  check(v) {
    const sol = (ineqLine(v) as unknown as { diagram: { spec: { solution: { kind: string; lower?: string; upper?: string; lowerIncluded?: boolean; upperIncluded?: boolean; value?: string; included?: boolean; direction?: string } } } }).diagram.spec.solution;
    if (sol.kind === "ray") {
      const value = Number(sol.value), right = sol.direction === "right";
      return `*x* ${right ? (sol.included ? "≥" : ">") : sol.included ? "≤" : "<"} ${signed(value)}`;
    }
    const lo = Number(sol.lower), hi = Number(sol.upper);
    if (v.level === 3) {
      const out: number[] = [];
      for (let n = -5; n <= 5; n++) if ((sol.lowerIncluded ? n >= lo : n > lo) && (sol.upperIncluded ? n <= hi : n < hi)) out.push(n);
      return out.map(signed).join(",   ");
    }
    return `${signed(lo)} ${sol.lowerIncluded ? "≤" : "<"} *x* ${sol.upperIncluded ? "≤" : "<"} ${signed(hi)}`;
  },
  key: (v) => (v.level === 1 ? `1|${v.right ? `${v.lo}|${v.loIn}` : `${v.hi}|${v.hiIn}`}|${v.right}` : `${v.level}|${v.lo}|${v.hi}|${v.loIn}|${v.hiIn}`),
  features: (v): Features => ({ ends: `${v.loIn ? "in" : "out"}-${v.hiIn ? "in" : "out"}` }),
  show(v): Shown {
    const before = [ineqLine(v)];
    return v.level === 3
      ? { before, ask: "Write down all the integers that satisfy the inequality shown on the number line.", answer: line(inequalityLine.answer(v)) }
      : { before, ask: "Write down the inequality shown on the number line.", answer: line(inequalityLine.answer(v)) };
  },
});
function integersOf(v: IneqValues): number[] {
  const out: number[] = [];
  for (let n = v.lo; n <= v.hi; n++) if ((v.loIn || n > v.lo) && (v.hiIn || n < v.hi)) out.push(n);
  return out;
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a20.02-composite-functions and a20.04-inverse-functions: A20.02 Composite functions and A20.04 Find the inverse of
 * a given function (Year 11, Higher). Exam parts: JUN 2017 3H Q19 (fg(3) with f(x) = 3x − 1, g(x) = x^2), NOV 2018 1H
 * Q20 (gf(x) as an expression), JUN 2019 2H Q18 (f^−1(x) for f(x) = (x + 4)/3), MOCK SET 01 1H Q20 (f^−1 of 5x − 2).
 * Answer, two ways: from the values; and evaluating at two points (composite) or checking f(f^−1(k)) = k (inverse).
 */
type FuncValues = { level: number; a: number; b: number; c: number; d: number; k: number; order: boolean };
const lin = (a: number, b: number) => alg(exprText([{ c: a, v: "x" }, { c: b, v: "" }]));
export const compositeFunctions = examFamily<FuncValues>({
  id: "a20.02-composite-functions",
  version: 2,
  objective: "A20.02",
  title: "Composite functions",
  starterForm: true,
  levels: [
    { level: 1, name: "A value", adds: "Work out fg(*k*) for two linear functions." },
    { level: 2, name: "With a square", adds: "Work out fg(*k*) or gf(*k*) when one function squares." },
    { level: 3, name: "An expression", adds: "Find fg(*x*) as a simplified expression for two linear functions." },
  ],
  draw(r, level) {
    return { level, a: r.int(2, 5), b: r.int(-9, 9), c: r.int(2, 5), d: r.int(-9, 9), k: r.int(-4, 6), order: r.chance(0.5) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.b === 0 || v.d === 0) out.push("Both functions add or subtract a number.");
    if (v.level < 3 && v.k === 0) out.push("k is not zero.");
    return out;
  },
  answer(v) {
    const f = (x: number) => v.a * x + v.b, g = (x: number) => (v.level === 2 ? x * x + v.d : v.c * x + v.d);
    if (v.level === 3) return alg(`fg(x) = ${lin(v.a * v.c, v.a * v.d + v.b)}`);
    // fg(k) = f(g(k)); only level 2 ever asks gf.
    return signed(v.level === 2 && v.order ? g(f(v.k)) : f(g(v.k)));
  },
  check(v) {
    const f = (x: number) => v.a * x + v.b, g = (x: number) => (v.level === 2 ? x * x + v.d : v.c * x + v.d);
    if (v.level === 3) { const y0 = f(g(0)), y1 = f(g(1)); return alg(`fg(x) = ${lin(y1 - y0, y0)}`); }
    // The composite expanded as one expression first, then k substituted once.
    const { a, b, c, d, k } = v;
    if (v.level === 1) return signed(a * c * k + a * d + b); // a(ck + d) + b
    return signed(v.order ? a * a * k * k + 2 * a * b * k + b * b + d : a * k * k + a * d + b); // (ak + b)^2 + d or a(k^2 + d) + b
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.d}|${v.level < 3 ? v.k : ""}|${v.level === 2 ? v.order : ""}`,
  features: (v): Features => ({ order: v.order ? "gf" : "fg" }),
  show(v): Shown {
    const f = `${alg("f(x)")} = ${lin(v.a, v.b)}`, g = `${alg("g(x)")} = ${v.level === 2 ? alg(`x^2 ${v.d < 0 ? "−" : "+"} ${Math.abs(v.d)}`) : lin(v.c, v.d)}`;
    const what = v.level === 3 ? `Find ${alg("fg(x)")}. Give your answer in its simplest form.` : `Work out ${alg(v.level === 2 && v.order ? "gf" : "fg")}(${signed(v.k)}).`;
    // Each function on its own line, as Edexcel prints them.
    return { before: [text(f.replace(/ /g, NB)), text(g.replace(/ /g, NB))], ask: what, answer: line(compositeFunctions.answer(v)) };
  },
});

type InverseValues = { level: number; a: number; b: number };
export const inverseFunctions = examFamily<InverseValues>({
  id: "a20.04-inverse-functions",
  version: 1,
  objective: "A20.04",
  title: "Inverse functions",
  starterForm: true,
  levels: [
    { level: 1, name: "ax + b", adds: "Find f^{−1}(*x*) for f(*x*) = *ax* + *b*." },
    { level: 2, name: "(x + b) ÷ a", adds: "Find f^{−1}(*x*) for f(*x*) = {(*x* + *b*)/*a*}." },
  ],
  draw(r, level) {
    return { level, a: r.int(2, 9), b: r.int(-12, 12) };
  },
  problems(v) {
    return v.b === 0 ? ["b is not zero."] : [];
  },
  answer(v) {
    // y = ax + b → x = (y − b)/a ;  y = (x + b)/a → x = ay − b.
    return v.level === 1 ? `${alg("f")}^{−1}(${alg("x")}) = {${alg(`x ${v.b < 0 ? "+" : "−"} ${Math.abs(v.b)}`)}/${v.a}}` : `${alg("f")}^{−1}(${alg("x")}) = ${lin(v.a, -v.b)}`;
  },
  check(v) {
    // The inverse undoes f: find p, q with f^−1(x) = (x + p)/q or px + q such that f^−1(f(k)) = k for two k.
    const f = (x: number) => (v.level === 1 ? v.a * x + v.b : (x + v.b) / v.a);
    if (v.level === 1) {
      for (let q = 1; q <= 9; q++) for (let p = -12; p <= 12; p++) if ([1, 5].every((k) => (f(k) + p) / q === k)) return `${alg("f")}^{−1}(${alg("x")}) = {${alg(`x ${p < 0 ? "−" : "+"} ${Math.abs(p)}`)}/${q}}`;
      return "none";
    }
    for (let p = 1; p <= 9; p++) for (let q = -12; q <= 12; q++) if ([1, 5].every((k) => p * f(k) + q === k)) return `${alg("f")}^{−1}(${alg("x")}) = ${lin(p, q)}`;
    return "none";
  },
  key: (v) => `${v.level}|${v.a}|${v.b}`,
  features: (v): Features => ({ sign: v.b < 0 ? "minus" : "plus" }),
  show(v): Shown {
    const f = v.level === 1 ? lin(v.a, v.b) : `{${alg(`x ${v.b < 0 ? "−" : "+"} ${Math.abs(v.b)}`)}/${v.a}}`;
    return { ask: `${alg("f(x)")} = ${f}. Find ${alg("f")}^{−1}(${alg("x")}).`, answer: line(inverseFunctions.answer(v)) };
  },
});

export const EXAM2_ALGEBRA = [twoStepEquations, bracketEquations, tableOfValues, quadraticTable, formExpression, inequalityLine, compositeFunctions, inverseFunctions] as const;
