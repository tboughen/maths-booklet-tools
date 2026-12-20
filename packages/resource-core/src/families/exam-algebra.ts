/**
 * Exam-first algebra families (20 Dec 2026; ./exam-helpers.ts). The exam parts each family copies are named on it.
 * Maths text: letters italic through alg(), true minus signs, powers ^2, stacked fractions {a/b}.
 */
import type { Features } from "../engine/family";
import { answerText, frac } from "../engine/fraction";
import { alg, exprText } from "./a4-helpers";
import { diagram } from "./gm8-helpers";
import { examFamily, decimalOf, gcd, line, num, text, NB, type Item, type Shown } from "./exam-helpers";

const LETTERS = ["a", "b", "c", "d", "e", "f", "g", "h", "k", "m", "n", "p", "r", "t", "w", "x", "y"] as const;

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a1.07-notation: A1.07 Know and use basic algebraic notation (Year 7). Exam parts: JUN 2019 2F Q8 (a × b × 7 = 7ab),
 * JUN 2017 1F Q3 (7 × e × f × 8 = 56ef), JUN 2018 1F Q6 (3 × 4t = 12t), JUN 2017 3F Q2 (12p + 18b from words).
 * Answer, two ways: the product of the numbers with the letters in order; and term by term from the written product.
 */
type NotationValues = { level: number; nums: number[]; letters: string[]; order: number[]; ctx: number };
// Level 3: [item 1, letter 1, item 2, letter 2] priced in pence.
const SHOP: readonly [string, string, string, string][] = [
  ["pens", "p", "books", "b"],
  ["apples", "a", "oranges", "r"],
  ["cups", "c", "plates", "p"],
  ["tickets for adults", "a", "tickets for children", "c"],
  ["bags of crisps", "c", "drinks", "d"],
];
export const notation = examFamily<NotationValues>({
  id: "a1.07-notation",
  version: 1,
  objective: "A1.07",
  title: "Algebraic notation",
  starterForm: true,
  levels: [
    { level: 1, name: "A number and letters", adds: "Simplify a product of one number and letters, such as *a* × *b* × 7 = 7*ab*." },
    { level: 2, name: "Two numbers", adds: "Multiply the numbers too, such as 7 × *e* × *f* × 8 = 56*ef* or 3 × 4*t* = 12*t*." },
    { level: 3, name: "From words", adds: "Write an expression for a total cost, such as 12*p* + 18*b*." },
  ],
  draw(r, level) {
    if (level === 3) return { level, nums: [r.int(2, 25), r.int(2, 25)], letters: [], order: [], ctx: r.int(0, SHOP.length - 1) };
    const nl = r.int(1, level === 1 ? 3 : 2);
    const letters = r.shuffle([...LETTERS]).slice(0, nl).sort();
    const nums = level === 1 ? [r.int(2, 9)] : [r.int(2, 9), r.int(2, 9)];
    // The order the factors are printed: numbers 0.. then letters.
    const order = r.shuffle(Array.from({ length: nums.length + nl }, (_, i) => i));
    return { level, nums, letters, order, ctx: r.chance(0.4) && level === 2 && nl === 1 ? 1 : 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level < 3) {
      if (new Set(v.letters).size !== v.letters.length) out.push("Different letters.");
      if (v.order.length !== v.nums.length + v.letters.length) out.push("Every factor printed once.");
      if (v.order[0] === 0 && level === 1 && v.letters.length === 1) out.push("Level 1 is not already in order.");
      if (level === 2 && v.ctx === 1 && v.letters.length !== 1) out.push("The 3 × 4t form has one letter.");
    } else if (v.nums[0] === v.nums[1]) out.push("The two prices differ.");
    return out;
  },
  answer(v) {
    if (v.level === 3) {
      const [, l1, , l2] = SHOP[v.ctx];
      return alg(`${v.nums[0]}${l1} + ${v.nums[1]}${l2}`);
    }
    return alg(`${v.nums.reduce((a, b) => a * b, 1)}${v.letters.join("")}`);
  },
  check(v) {
    if (v.level === 3) {
      const [, l1, , l2] = SHOP[v.ctx];
      return alg(exprText([{ c: v.nums[0], v: l1 }, { c: v.nums[1], v: l2 }]));
    }
    // Read the printed factors one by one: numbers multiply, letters are written in alphabetical order.
    let n = 1;
    const ls: string[] = [];
    for (const f of factors(v)) {
      if (/^\d+$/.test(f)) n *= Number(f);
      else ls.push(...f.replace(/\d/g, ""));
    }
    for (const f of factors(v)) { const m = f.match(/^(\d+)[a-z]$/); if (m) n *= Number(m[1]); }
    return alg(`${n}${ls.sort().join("")}`);
  },
  key: (v) => `${v.level}|${v.nums.join(",")}|${v.letters.join("")}|${v.order.join("")}|${v.ctx}`,
  features: (v): Features => ({ letters: v.letters.length, form: v.ctx }),
  show(v): Shown {
    if (v.level === 3) {
      const [i1, l1, i2, l2] = SHOP[v.ctx];
      return {
        ask: `Some ${i1} cost *${l1}* pence each. Some ${i2} cost *${l2}* pence each. Write an expression, in terms of *${l1}* and *${l2}*, for the total cost, in pence, of ${v.nums[0]} ${i1} and ${v.nums[1]} ${i2}.`,
        answer: line(notation.answer(v)),
      };
    }
    const e = factors(v).map((f) => alg(f)).join(" × ");
    return { ask: `Simplify ${e}`, part: e, answer: line(notation.answer(v)) };
  },
});
function factors(v: NotationValues): string[] {
  // The 3 × 4t form: the second number is stuck to the letter.
  if (v.ctx === 1 && v.level === 2) return [String(v.nums[0]), `${v.nums[1]}${v.letters[0]}`];
  const all = [...v.nums.map(String), ...v.letters];
  return v.order.map((i) => all[i]);
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a1.08-collect-like-terms: A1.08 Simplify a simple expression by collecting like terms (Year 7). Exam parts: JUN 2017
 * 2F Q1 (5p − 3p + p; 3c − 7c with a constant), JUN 2018 1F Q6 (8a − 3a + 2a), JUN 2019 3F Q9 (4e + 6f + 7e − f).
 * Answer, two ways: adding the coefficients of each letter; and reading the printed expression term by term.
 */
type CollectValues = { level: number; terms: { c: number; v: string }[] };
export const collectTerms = examFamily<CollectValues>({
  id: "a1.08-collect-like-terms",
  version: 1,
  objective: "A1.08",
  title: "Collect like terms",
  starterForm: true,
  levels: [
    { level: 1, name: "One letter", adds: "Three terms in one letter, such as 5*p* − 3*p* + *p*." },
    { level: 2, name: "Two letters", adds: "Four terms in two letters, such as 4*e* + 6*f* + 7*e* − *f*." },
    { level: 3, name: "Letters and numbers", adds: "Two letters and a number term, where a total may be negative, such as 3*c* + 5 − 7*c* + 2*d*." },
  ],
  draw(r, level) {
    const [x, y] = r.shuffle([...LETTERS]).slice(0, 2);
    const coef = () => (r.chance(0.3) ? -1 : 1) * r.int(1, 9);
    if (level === 1) return { level, terms: [{ c: r.int(2, 9), v: x }, { c: coef(), v: x }, { c: coef(), v: x }] };
    const terms: { c: number; v: string }[] = [{ c: r.int(2, 9), v: x }, { c: r.int(1, 9), v: y }, { c: coef(), v: x }, { c: coef(), v: y }];
    if (level === 3) terms.splice(r.int(1, 4), 0, { c: coef(), v: "" });
    return { level, terms: level === 2 ? [terms[0], terms[1], terms[2], terms[3]] : terms };
  },
  problems(v, level) {
    const out: string[] = [];
    const totals = collect(v.terms);
    if (totals.some((t) => t.c === 0)) out.push("No letter's terms cancel to nothing.");
    if (level < 3 && totals.some((t) => t.c < 0)) out.push("Levels 1 and 2 totals are positive.");
    if (level === 3 && !totals.some((t) => t.c < 0) && !v.terms.some((t) => t.c < 0 && t.v)) out.push("Level 3 subtracts a letter term.");
    if (v.terms[0].c < 0) out.push("The first term is positive.");
    return out;
  },
  answer: (v) => alg(exprText(collect(v.terms))),
  check(v) {
    // Read the printed expression: each term's sign, number and letter.
    const printed = exprText(v.terms).replace(/\s+/g, "");
    const totals = new Map<string, number>();
    for (const m of printed.matchAll(/([+-]?)(\d*)([a-z]?)/g)) {
      if (!m[0]) continue;
      const c = (m[1] === "-" ? -1 : 1) * (m[2] ? Number(m[2]) : 1);
      totals.set(m[3], (totals.get(m[3]) ?? 0) + c);
    }
    const order = [...totals.keys()].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a < b ? -1 : 1));
    return alg(exprText(order.map((k) => ({ c: totals.get(k)!, v: k }))));
  },
  key: (v) => `${v.level}|${exprText(v.terms)}`,
  features: (v): Features => ({ negatives: v.terms.filter((t) => t.c < 0).length }),
  show(v): Shown {
    const e = alg(exprText(v.terms));
    return { ask: `Simplify ${e}`, part: e, answer: line(collectTerms.answer(v)) };
  },
});
/** Each letter's total (alphabetical), then the number term. */
function collect(terms: readonly { c: number; v: string }[]) {
  const keys = [...new Set(terms.map((t) => t.v))].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a < b ? -1 : 1));
  return keys.map((k) => ({ c: terms.filter((t) => t.v === k).reduce((s, t) => s + t.c, 0), v: k }));
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a2.02-substitute: A2.02 Substitute positive numbers into expressions and formulae (Year 7). Exam parts: JUN 2017 3F
 * Q11 (T = 4v + 3, v = 2), JUN 2019 3F Q15 (a word formula), MOCK SET 03 2F Q12 (multiply by 1.25, then add 32).
 * Answer, two ways: in hundredths; and by repeated addition of the coefficient.
 */
type SubValues = { level: number; subject: string; a: number; x: string; xv: number; b: number; y: string; yv: number; c: number };
const DEC_COEFS = [25, 50, 75, 125, 150, 250] as const;
export const substitute = examFamily<SubValues>({
  id: "a2.02-substitute",
  version: 1,
  objective: "A2.02",
  title: "Substitute into a formula",
  starterForm: true,
  levels: [
    { level: 1, name: "One letter", adds: "Substitute into *T* = *av* + *b*, such as *T* = 4*v* + 3 when *v* = 2." },
    { level: 2, name: "Two letters", adds: "Substitute two values, such as *P* = 2*a* + 3*b*." },
    { level: 3, name: "Decimal numbers", adds: "A decimal number in the formula, such as *C* = 1.25*n* + 32." },
  ],
  draw(r, level) {
    const [subject, x, y] = r.shuffle(["A", "C", "D", "P", "T", "W"]).slice(0, 1).concat(r.shuffle(["a", "b", "h", "k", "m", "n", "t", "v", "x", "y"]).slice(0, 2));
    if (level === 3) return { level, subject, a: r.pick(DEC_COEFS), x, xv: r.int(2, 20), b: r.int(1, 50), y: "", yv: 0, c: 0 };
    return { level, subject, a: r.int(2, 12), x, xv: r.int(2, 15), b: level === 1 ? r.int(1, 30) : 0, y: level === 2 ? y : "", yv: level === 2 ? r.int(2, 15) : 0, c: level === 2 ? r.int(2, 12) : 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 2 && (v.y === v.x || v.a === v.c)) out.push("Two letters, two different numbers.");
    if (level === 3 && !DEC_COEFS.includes(v.a as never)) out.push("A level 3 coefficient is a simple decimal.");
    return out;
  },
  answer(v) {
    if (v.level === 3) return decimalOf(v.a * v.xv + v.b * 100);
    return num(v.a * v.xv + v.b + v.c * v.yv);
  },
  check(v) {
    let total = v.level === 3 ? v.b * 100 : v.b;
    for (let i = 0; i < v.xv; i++) total += v.a;
    for (let i = 0; i < v.yv; i++) total += v.c;
    return v.level === 3 ? decimalOf(total) : num(total);
  },
  key: (v) => `${v.level}|${v.a}|${v.xv}|${v.b}|${v.c}|${v.yv}`,
  features: (v): Features => ({ letters: v.level === 2 ? 2 : 1 }),
  show(v): Shown {
    if (v.level === 3) {
      const f = `*${v.subject}* = ${decimalOf(v.a)}*${v.x}* + ${v.b}`;
      return { ask: `${f}. Work out the value of *${v.subject}* when *${v.x}*${NB}=${NB}${v.xv}.`, full: [line(`${decimalOf(v.a)} × ${v.xv} + ${v.b}`, "", `*${v.subject}* =`)], answer: line(substitute.answer(v), "", `*${v.subject}* =`) };
    }
    const f = v.level === 1 ? `*${v.subject}* = ${v.a}*${v.x}* + ${v.b}` : `*${v.subject}* = ${v.a}*${v.x}* + ${v.c}*${v.y}*`;
    const when = v.level === 1 ? `*${v.x}*${NB}=${NB}${v.xv}` : `*${v.x}*${NB}=${NB}${v.xv} and *${v.y}*${NB}=${NB}${v.yv}`;
    // Help: a line for the substituted formula (the answer copy shows it; the pupil copy never does).
    const sub = v.level === 1 ? `${v.a} × ${v.xv} + ${v.b}` : `${v.a} × ${v.xv} + ${v.c} × ${v.yv}`;
    return { ask: `${f}. Work out the value of *${v.subject}* when ${when}.`, full: [line(sub, "", `*${v.subject}* =`)], answer: line(substitute.answer(v), "", `*${v.subject}* =`) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a2.03-function-machine: A2.03 Two-step function machines: outputs from inputs and inputs from outputs (Year 7). Exam
 * parts: MOCK SET 02 1F Q10 (a) output, (b) input; MOCK SET 03 3F Q9 (input 6); MOCK SET 03 2F Q12 (× 1.25 then + 32
 * backwards). Drawn by the Function machine tool.
 * Answer, two ways: through the machine (or its inverse, in reverse order); and by trying inputs until one fits.
 */
type MachineValues = { level: number; m: number; mulFirst: boolean; add: number; sub: boolean; input: number };
const apply = (v: MachineValues, x: number) => {
  const mul = (y: number) => y * v.m, addf = (y: number) => (v.sub ? y - v.add : y + v.add);
  return v.mulFirst ? addf(mul(x)) : mul(addf(x));
};
const ops = (v: MachineValues) => {
  const m = `×${NB}${v.m}`, a = `${v.sub ? "−" : "+"}${NB}${v.add}`;
  return v.mulFirst ? [m, a] : [a, m];
};
export const functionMachine = examFamily<MachineValues>({
  id: "a2.03-function-machine",
  version: 1,
  objective: "A2.03",
  title: "Two-step function machines",
  columns: 1,
  levels: [
    { level: 1, name: "Find the output", adds: "Put a number through a two-step machine." },
    { level: 2, name: "Find the input", adds: "Work backwards with the inverse operations in reverse order." },
    { level: 3, name: "Brackets first", adds: "The add or subtract comes first, so working backwards divides before subtracting, and inputs may be larger." },
  ],
  draw(r, level) {
    return { level, m: r.int(2, 9), mulFirst: level < 3, add: r.int(1, 20), sub: r.chance(0.4), input: r.int(level === 3 ? 6 : 2, level === 3 ? 30 : 15) };
  },
  problems(v, level) {
    const out: string[] = [];
    const between = v.mulFirst ? v.input * v.m : v.sub ? v.input - v.add : v.input + v.add;
    if (between <= 0 || apply(v, v.input) <= 0) out.push("Every value along the machine is positive.");
    if (level === 3 && v.mulFirst) out.push("Level 3 adds or subtracts first.");
    if (level < 3 && !v.mulFirst) out.push("Levels 1 and 2 multiply first.");
    return out;
  },
  answer: (v) => String(v.level === 1 ? apply(v, v.input) : v.input),
  check(v) {
    if (v.level === 1) {
      let x = v.input;
      for (const op of ops(v)) { const n = Number(op.slice(2)); x = op[0] === "×" ? x * n : op[0] === "+" ? x + n : x - n; }
      return String(x);
    }
    const out = apply(v, v.input);
    for (let x = 1; x <= 200; x++) if (apply(v, x) === out) return String(x);
    return "none";
  },
  key: (v) => `${v.level}|${v.m}|${v.mulFirst}|${v.add}|${v.sub}|${v.input}`,
  features: (v): Features => ({ sign: v.sub ? "subtract" : "add" }),
  show(v): Shown {
    const out = apply(v, v.input);
    const forward = v.level === 1;
    const d: Item = diagram("function-machine", { ops: ops(v), start: forward ? String(v.input) : "input", end: forward ? "output" : String(out), boxShape: "pentagon" });
    return forward
      ? { before: [text("Here is a number machine."), d], ask: `Work out the output when the input is ${v.input}.`, answer: line(String(out)) }
      : { before: [text("Here is a number machine."), d], ask: `The output is ${out}. Work out the input.`, answer: line(String(v.input)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a3.02-one-step-equations: A3.02 Solve one-step equations when the solution is a positive integer or fraction (Year
 * 7). Exam parts: JUN 2019 1F Q10 (3t = 12, x − 2 = 6), JUN 2018 2F Q11 (3x = 51, y/4 = 3), JUN 2017 1F Q3 (x/5).
 * Answer, two ways: the inverse operation; and trying the answer in the equation.
 */
type EqValues = { level: number; kind: number; a: number; b: number; x: string };
// kind: 0 x + a = b, 1 x − a = b, 2 ax = b, 3 x/a = b, 4 x + x + x (a times) = b.
export const oneStepEquation = examFamily<EqValues>({
  id: "a3.02-one-step-equations",
  version: 1,
  objective: "A3.02",
  title: "One-step equations",
  starterForm: true,
  levels: [
    { level: 1, name: "Add or subtract", adds: "Solve *x* + *a* = *b* or *x* − *a* = *b*." },
    { level: 2, name: "Multiply or divide", adds: "Solve *ax* = *b*, *x* ÷ *a* = *b* or *x* + *x* + *x* = *b*, whole-number answers." },
    { level: 3, name: "Fraction answers", adds: "Solve *ax* = *b* where the answer is a fraction, such as 4*x* = 7." },
  ],
  draw(r, level) {
    const x = r.pick(["x", "y", "t", "n", "p", "w"]);
    if (level === 1) return { level, kind: r.int(0, 1), a: r.int(2, 30), b: r.int(3, 60), x };
    if (level === 2) {
      const kind = r.pick([2, 2, 3, 4]);
      const a = kind === 4 ? r.int(2, 4) : r.int(2, 12), ans = r.int(2, 20);
      return { level, kind, a, b: kind === 3 ? ans : a * ans, x };
    }
    return { level, kind: 2, a: r.int(2, 9), b: r.int(1, 40), x };
  },
  problems(v, level) {
    const out: string[] = [];
    const s = solve(v);
    if (s.n <= 0) out.push("The solution is positive.");
    if (level < 3 && s.d !== 1) out.push("Levels 1 and 2 have whole-number solutions.");
    if (level === 3 && s.d === 1) out.push("Level 3 solutions are fractions.");
    if (level === 1 && v.kind === 0 && v.b <= v.a) out.push("x + a = b has b more than a.");
    return out;
  },
  answer: (v) => answerText(solve(v)),
  check(v) {
    // Try fractions with the equation's own denominator until one fits.
    const den = v.kind === 2 || v.kind === 4 ? v.a : 1;
    for (let k = 1; k <= 400; k++) {
      const x = k / den;
      const lhs = v.kind === 0 ? x + v.a : v.kind === 1 ? x - v.a : v.kind === 3 ? x / v.a : v.a * x;
      if (Math.abs(lhs - v.b) < 1e-9) { const g = gcd(k, den); return den / g === 1 ? String(k / g) : `{${k / g}/${den / g}}`; }
    }
    return "none";
  },
  key: (v) => `${v.level}|${v.kind}|${v.a}|${v.b}`,
  features: (v): Features => ({ kind: v.kind }),
  show(v): Shown {
    const x = `*${v.x}*`;
    const eq = v.kind === 0 ? `${x} + ${v.a} = ${v.b}` : v.kind === 1 ? `${x} − ${v.a} = ${v.b}` : v.kind === 2 ? `${v.a}${x} = ${v.b}` : v.kind === 3 ? `{${x}/${v.a}} = ${v.b}` : `${Array(v.a).fill(x).join(" + ")} = ${v.b}`;
    return { ask: `Solve ${eq}`, part: eq, answer: line(oneStepEquation.answer(v), "", `${x} =`) };
  },
});
function solve(v: EqValues) {
  if (v.kind === 0) return frac(v.b - v.a);
  if (v.kind === 1) return frac(v.b + v.a);
  if (v.kind === 3) return frac(v.b * v.a);
  return frac(v.b, v.a);
}

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a13.17-proof: A13.17 Construct algebraic proofs (Year 10, Higher). Exam parts: JUN 2017 1H Q16 (expand and factorise
 * to show a multiple), JUN 2018 1H Q12 ((2n + 1)^2 with a factor of 4), MOCK SET 01 1H Q13 (odd numbers 2n + 1).
 * Level 1: (n + a)^2 − (n − a)^2 = 4an, a multiple of m. Level 2: (2n + p)^2 − (2n ± q)^2 for odd p and q, a multiple
 * of 8. The answer is the simplified expression written as the multiple.
 * Answer, two ways: expanding each bracket term by term; and the difference of two squares, (A − B)(A + B).
 */
type ProofValues = { level: number; a: number; m: number; p: number; q: number; minus: boolean };
const times = (k: number, inner: string) => (inner.includes(" ") ? `${k}(${inner})` : `${k} × ${inner}`);
export const algebraicProof = examFamily<ProofValues>({
  id: "a13.17-proof",
  version: 1,
  objective: "A13.17",
  title: "Algebraic proof",
  columns: 2,
  levels: [
    { level: 1, name: "Difference of two squares", adds: "Prove (*n* + *a*)^2 − (*n* − *a*)^2 is a multiple of a number: expand, simplify, take out the factor." },
    { level: 2, name: "Odd numbers", adds: "Prove (2*n* + *p*)^2 − (2*n* ± *q*)^2 is a multiple of 8, for odd *p* and *q*." },
  ],
  draw(r, level) {
    if (level === 1) {
      const a = r.int(1, 9);
      const ms = [4, 2 * a, 4 * a].filter((m) => m >= 4 && (4 * a) % m === 0);
      return { level, a, m: r.pick(ms), p: 0, q: 0, minus: false };
    }
    const odds = [1, 3, 5, 7, 9];
    return { level, a: 0, m: 8, p: r.pick(odds), q: r.pick(odds), minus: r.chance(0.5) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 1 && ((4 * v.a) % v.m || v.m < 4)) out.push("m divides 4a and is at least 4.");
    if (level === 2 && !v.minus && v.p <= v.q) out.push("(2n + p)^2 − (2n + q)^2 has p bigger than q.");
    if (level === 2 && v.minus && v.p === v.q) out.push("p and q differ when the second bracket subtracts.");
    return out;
  },
  answer(v) {
    if (v.level === 1) {
      const k = (4 * v.a) / v.m;
      return alg(`${4 * v.a}n = ${times(v.m, k === 1 ? "n" : `${k}n`)}`);
    }
    // Expand term by term: (2n + p)^2 = 4n^2 + 4pn + p^2; (2n + s)^2 with s = ±q.
    const s = v.minus ? -v.q : v.q;
    const A = 4 * v.p - 4 * s, B = v.p * v.p - s * s;
    return proofLine(A, B);
  },
  check(v) {
    if (v.level === 1) {
      // (A − B)(A + B) with A = n + a, B = n − a: (2a)(2n).
      const coef = 2 * v.a * 2, k = coef / v.m;
      return alg(`${coef}n = ${times(v.m, k === 1 ? "n" : `${k}n`)}`);
    }
    const s = v.minus ? -v.q : v.q;
    // (A − B)(A + B): (p − s)(4n + p + s) = 4(p − s)n + (p − s)(p + s).
    return proofLine(4 * (v.p - s), (v.p - s) * (v.p + s));
  },
  key: (v) => `${v.level}|${v.a}|${v.m}|${v.p}|${v.q}|${v.minus}`,
  features: (v): Features => ({ sign: v.minus ? "minus" : "plus", m: v.m }),
  show(v): Shown {
    if (v.level === 1) {
      const e = alg(`(n + ${v.a})^2 − (n − ${v.a})^2`);
      return { ask: `*n* is a whole number. Prove that ${e} is always a multiple of ${v.m}.`, full: [text(alg(`(n + ${v.a})^2 = n^2 + ${2 * v.a}n + ${v.a * v.a}`))], answer: line(algebraicProof.answer(v)) };
    }
    const e = alg(`(2n + ${v.p})^2 − (2n ${v.minus ? "−" : "+"} ${v.q})^2`);
    return { ask: `*n* is a whole number. Prove that ${e} is always a multiple of 8.`, full: [text(alg(`(2n + ${v.p})^2 = 4n^2 + ${4 * v.p}n + ${v.p * v.p}`))], answer: line(algebraicProof.answer(v)) };
  },
});
function proofLine(A: number, B: number): string {
  const expr = exprText([{ c: A, v: "n" }, { c: B, v: "" }]);
  const inner = exprText([{ c: A / 8, v: "n" }, { c: B / 8, v: "" }]);
  return alg(`${expr} = ${times(8, inner)}`);
}

export const EXAM_ALGEBRA = [notation, collectTerms, substitute, functionMachine, oneStepEquation, algebraicProof] as const;
