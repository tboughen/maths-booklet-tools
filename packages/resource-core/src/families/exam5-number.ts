/**
 * Exam-first number and algebra families, batch 5 (20 Dec 2026; ./exam-helpers.ts). The next scheme objectives that
 * the most Edexcel exam parts practise and that had no family. The exam parts each family copies are named on it.
 */
import type { Features } from "../engine/family";
import { examFamily, index, line, money, NAMES, NB, num, signed, type Shown } from "./exam-helpers";

const gcdOf = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcdOf(b, a % b));
const PRIMES = [2, 3, 5, 7] as const;

/** 2^3 × 3 × 5: a product of primes in index form (a power of 1 prints bare). */
function indexForm(powers: readonly number[]): string {
  return PRIMES.map((p, i) => (powers[i] === 0 ? "" : powers[i] === 1 ? String(p) : `${p}${index(powers[i])}`)).filter(Boolean).join(" × ");
}
const valueOf = (powers: readonly number[]) => PRIMES.reduce((t, p, i) => t * p ** powers[i], 1);

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np10.03-hcf-prime-factors: NP10.03 Use prime factorisations to find the highest common factor of two numbers (Year
 * 8). Exam parts: JUN 2018 1F Q20 / 1H Q2 (A = 2^3 × 3 × 5, B = 2^2 × 3^2: the HCF), NOV 2017 1F Q25 (the HCF of 60
 * and 84), MOCK SET 03 1H Q3.
 * Answer, two ways: the smaller power of each prime multiplied; and Euclid's method on the two numbers.
 */
type HcfValues = { level: number; a: number[]; b: number[] };
export const hcfPrimeFactors = examFamily<HcfValues>({
  id: "np10.03-hcf-prime-factors",
  version: 1,
  objective: "NP10.03",
  title: "Highest common factor from prime factors",
  starterForm: true,
  levels: [
    { level: 1, name: "From index form", adds: "Two numbers are given as products of prime factors: the HCF is the smaller power of each shared prime." },
    { level: 2, name: "From two numbers", adds: "Find the HCF of two numbers such as 60 and 84: write each as a product of primes first." },
    { level: 3, name: "As a product of primes", adds: "Bigger powers given in index form: write the HCF as a product of its prime factors." },
  ],
  draw(r, level) {
    const top = level === 3 ? 5 : 3;
    const pick = () => [r.int(0, top), r.int(0, level === 3 ? 3 : 2), r.int(0, 2), r.int(0, level === 3 ? 2 : 1)];
    return { level, a: pick(), b: pick() };
  },
  problems(v, level) {
    const out: string[] = [];
    const A = valueOf(v.a), B = valueOf(v.b), h = gcdOf(A, B);
    if (A === B) out.push("Two different numbers.");
    if (h === 1 || h === A || h === B) out.push("The HCF is neither 1 nor one of the numbers.");
    if (v.a.reduce((n, x, i) => n + Math.min(x, v.b[i]), 0) < 2) out.push("The HCF has at least two prime factors.");
    if (level === 3 && v.a.filter((x, i) => x > 0 && v.b[i] > 0).length < 2) out.push("At least two shared primes.");
    if (level === 2 && (A > 200 || B > 200 || A < 20 || B < 20)) out.push("Numbers from 20 to 200 to factorise.");
    if (level === 1 && (A > 2000 || B > 2000)) out.push("Numbers under 2000.");
    if (level === 3 && v.a.filter((x, i) => x !== v.b[i] && x > 0 && v.b[i] > 0).length < 2) out.push("Two primes with different powers.");
    if (level === 3 && indexForm(v.a.map((x, i) => Math.min(x, v.b[i]))).indexOf("^") < 0) out.push("An HCF with a power in it.");
    return out;
  },
  answer(v) {
    const m = v.a.map((x, i) => Math.min(x, v.b[i]));
    return v.level === 3 ? indexForm(m) : String(valueOf(m));
  },
  check(v) {
    const h = gcdOf(valueOf(v.a), valueOf(v.b));
    if (v.level !== 3) return String(h);
    // Divide the HCF by each prime as often as it goes.
    let n = h; const powers = PRIMES.map((p) => { let k = 0; while (n % p === 0) { n /= p; k++; } return k; });
    return indexForm(powers);
  },
  key: (v) => `${v.level}|${v.a.join("")}|${v.b.join("")}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 2) return { ask: `Find the highest common factor (HCF) of ${valueOf(v.a)} and ${valueOf(v.b)}.`, answer: line(hcfPrimeFactors.answer(v)) };
    const tail = v.level === 3 ? " Give your answer as a product of its prime factors." : "";
    return { ask: `*A* = ${indexForm(v.a)} and *B* = ${indexForm(v.b)}. Find the highest common factor (HCF) of *A* and *B*.${tail}`, answer: line(hcfPrimeFactors.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np1.14-square-roots: NP1.14 Define and find square roots, using the √ symbol (Year 7). Exam parts: JUN 2019 1F Q2
 * (√64), NOV 2018 1F Q4 (√0.25), MOCK SET 05 1F Q5 (√50 lies between which two whole numbers).
 * Answer, two ways: the root; and counting up whole numbers (or tenths) until the square is reached.
 */
type RootValues = { level: number; n: number };
export const squareRoots = examFamily<RootValues>({
  id: "np1.14-square-roots",
  version: 1,
  objective: "NP1.14",
  title: "Square roots",
  starterForm: true,
  levels: [
    { level: 1, name: "Square numbers", adds: "Work out the square root of a square number up to 225, such as √81." },
    { level: 2, name: "Hundreds and decimals", adds: "Square roots such as √900 or √0.49: think of 30² or 0.7²." },
    { level: 3, name: "Between two whole numbers", adds: "A number that is not square: which two consecutive whole numbers does its square root lie between?" },
  ],
  draw(r, level) {
    if (level === 1) return { level, n: r.int(4, 15) ** 2 };
    if (level === 2) return { level, n: r.chance(0.5) ? (r.int(2, 12) * 10) ** 2 : -(r.int(1, 12) ** 2) };
    return { level, n: r.int(5, 200) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level === 3 && Number.isInteger(Math.sqrt(v.n))) out.push("Not a square number.");
    if (level === 2 && v.n < 0 && -v.n === 100) out.push("Not √1.");
    if (level === 2 && v.n > 0 && v.n > 14400) out.push("At most √14 400.");
    return out;
  },
  answer(v) {
    if (v.level === 3) { const k = Math.floor(Math.sqrt(v.n)); return `${k} and ${k + 1}`; }
    if (v.n < 0) return (Math.round(Math.sqrt(-v.n)) / 10).toString();
    return String(Math.round(Math.sqrt(v.n)));
  },
  check(v) {
    if (v.level === 3) { let k = 0; while ((k + 1) * (k + 1) < v.n) k++; return `${k} and ${k + 1}`; }
    if (v.n < 0) { let t = 0; while (t * t < -v.n) t++; return (t / 10).toString(); }
    let k = 0; while (k * k < v.n) k++;
    return String(k);
  },
  key: (v) => `${v.level}|${v.n}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 3) return { ask: `√${v.n} lies between two consecutive whole numbers. Write down these two whole numbers.`, answer: line(squareRoots.answer(v)) };
    const shown = v.n < 0 ? (-v.n / 100).toString() : num(v.n);
    return { ask: `Work out √${shown}`, answer: line(squareRoots.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np6.02-simple-percentages: NP6.02 Calculate simple percentages mentally and with a calculator (Year 7). Exam parts:
 * JUN 2017 1F Q6 (10% of £40), NOV 2019 1F Q9 (25% of 60), MOCK SET 02 1F Q11 (35% of £80).
 * Answer, two ways: the percentage times the amount; and building it from 10%, 5% and 1% pieces.
 */
type PctValues = { level: number; p: number; amount: number; ctx: number };
// [stem with {p} and {a}, money?, amount range, amount step]
const PCT_CTX: readonly [string, boolean, [number, number], number][] = [
  ["Work out {p}% of {a}", false, [20, 400], 20],
  ["Work out {p}% of £{a}", true, [20, 300], 10],
  ["A coat costs £{a}. In a sale the price is reduced by {p}%. Work out how much is taken off the price.", true, [40, 180], 10],
  ["There are {a} students in a year group. {p}% of them walk to school. Work out how many students walk to school.", false, [100, 300], 20],
];
export const simplePercentages = examFamily<PctValues>({
  id: "np6.02-simple-percentages",
  version: 1,
  objective: "NP6.02",
  title: "Simple percentages of amounts",
  starterForm: true,
  levels: [
    { level: 1, name: "10%, 50% and 25%", adds: "Find 10%, 50% or 25% of an amount: divide by 10, 2 or 4." },
    { level: 2, name: "Build from 10%", adds: "Find 5%, 20%, 30%, 15% or 75%: build it from 10%, 5% and 25%." },
    { level: 3, name: "Any whole percentage", adds: "Find a percentage such as 35% or 12% of an amount, in context." },
  ],
  draw(r, level) {
    const ctx = level === 3 ? r.int(1, PCT_CTX.length - 1) : r.int(0, 1);
    const [, , [lo, hi], step] = PCT_CTX[ctx];
    const p = level === 1 ? r.pick([10, 50, 25]) : level === 2 ? r.pick([5, 20, 30, 15, 75]) : r.pick([12, 35, 45, 65, 85, 18, 24, 36]);
    return { level, p, amount: step * r.int(Math.ceil(lo / step), Math.floor(hi / step)), ctx };
  },
  problems(v) {
    const out: string[] = [];
    const hundredths = v.p * v.amount; // the answer in hundredths
    if (!PCT_CTX[v.ctx][1] && hundredths % 100 !== 0) out.push("A whole number of things.");
    if (PCT_CTX[v.ctx][1] && hundredths % 1 !== 0) out.push("Whole pence.");
    if (v.amount === 100) out.push("Not out of 100.");
    if (v.ctx === 2 && v.p > 50) out.push("A believable sale: at most 50% off.");
    return out;
  },
  answer(v) {
    const pence = v.p * v.amount; // p% of £a in pence
    return PCT_CTX[v.ctx][1] ? money(pence) : num(pence / 100);
  },
  check(v) {
    // 10% pieces, then 5%, then 1% pieces, all in hundredths.
    let left = v.p, total = 0;
    const ten = v.amount * 10, five = v.amount * 5, one = v.amount;
    while (left >= 10) { total += ten; left -= 10; }
    if (left >= 5) { total += five; left -= 5; }
    while (left > 0) { total += one; left -= 1; }
    return PCT_CTX[v.ctx][1] ? money(total) : num(total / 100);
  },
  key: (v) => `${v.level}|${v.p}|${v.amount}|${v.ctx}`,
  features: (v): Features => ({ p: String(v.p) }),
  show(v): Shown {
    const ask = PCT_CTX[v.ctx][0].replace("{p}", String(v.p)).replace("{a}", num(v.amount));
    return { ask, answer: line(simplePercentages.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/** Algebra written as the worksheet prints it: italic letters, true minus signs, "x" for 1x. */
function term(coef: number, letter: string, first: boolean): string {
  if (coef === 0) return "";
  const sign = coef < 0 ? (first ? "−" : " − ") : first ? "" : " + ";
  const a = Math.abs(coef);
  return `${sign}${letter && a === 1 ? "" : a}${letter}`;
}
function linear(a: number, b: number, letter = "*x*"): string {
  const s = term(a, letter, true) + term(b, "", a === 0);
  return s || "0";
}

/**
 * a6.05-brackets-both-sides: A6.05 Solve linear equations with the unknown on both sides when the equation involves
 * brackets (Year 8). Exam parts: JUN 2019 1F Q23 (5(x + 3) = 2x + 27), MOCK SET 04 1F Q24 / 1H Q5, NOV 2018 2F Q22
 * (4(2x − 1) = 3(x + 7)).
 * Answer, two ways: expand and collect (the x terms one side, the numbers the other); and trying values of x in
 * tenths until both sides agree.
 */
type BothValues = { level: number; a: number; b: number; c: number; d: number; e: number; x10: number };
// a(x·e + b) = c(x + d) when level 2/3, a(x·e + b) = c x + d when level 1; x10 is the solution in tenths.
export const bracketsBothSides = examFamily<BothValues>({
  id: "a6.05-brackets-both-sides",
  version: 1,
  objective: "A6.05",
  title: "Equations with brackets and x on both sides",
  starterForm: true,
  levels: [
    { level: 1, name: "One bracket", adds: "Solve an equation such as 5(x + 3) = 2x + 27: expand, then collect the x terms on one side." },
    { level: 2, name: "Two brackets", adds: "Solve an equation such as 4(2x − 1) = 3(x + 7): expand both brackets first." },
    { level: 3, name: "Negative or decimal answers", adds: "The same, where the solution is negative or a decimal such as 2.5." },
  ],
  draw(r, level) {
    const a = r.int(2, 6), e = level === 1 ? 1 : r.int(1, 3), c = level === 1 ? r.int(1, a * e - 1) : r.int(2, 5);
    const x10 = level === 3 ? (r.chance(0.5) ? -10 * r.int(1, 6) : 5 * (2 * r.int(1, 6) + 1)) : 10 * r.int(1, 9);
    const b = r.int(-9, 9);
    if (level === 1) {
      // a(e x + b) = c x + d: d from the solution.
      const d10 = a * (e * x10 + 10 * b) - c * x10;
      return { level, a, b, c, d: d10 / 10, e, x10 };
    }
    // a(e x + b) = c(x + d): d from the solution.
    const d10 = (a * (e * x10 + 10 * b) - c * x10) / c;
    return { level, a, b, c, d: d10 / 10, e, x10 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (!Number.isInteger(v.d)) out.push("Whole numbers in the equation.");
    if (v.b === 0 || v.d === 0) out.push("Numbers in both brackets.");
    if (Math.abs(v.d) > 40) out.push("Small numbers.");
    if (level > 1 && v.a * v.e === v.c) out.push("x is left after collecting.");
    if (level > 1 && v.a === v.c) out.push("Two different multipliers.");
    if (level === 2 && v.x10 % 10 !== 0) out.push("A whole-number solution at level 2.");
    return out;
  },
  answer(v) {
    const x = v.x10 / 10;
    return `*x* = ${signed(x).replace("−", "−")}`;
  },
  check(v) {
    // Try x in tenths from −10 to 10.
    for (let t = -100; t <= 100; t++) {
      const left = v.a * (v.e * t + 10 * v.b), right = v.level === 1 ? v.c * t + 10 * v.d : v.c * (t + 10 * v.d);
      if (left === right) return `*x* = ${signed(t / 10)}`;
    }
    return "none";
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.d}|${v.e}`,
  features: (v): Features => ({ sign: v.x10 < 0 ? "negative" : "positive" }),
  show(v): Shown {
    const left = `${v.a}(${linear(v.e, v.b)})`;
    const right = v.level === 1 ? linear(v.c, v.d) : `${v.c}(${linear(1, v.d)})`;
    return { ask: `Solve ${left} = ${right}`, answer: line(bracketsBothSides.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a15.06-quadratic-nth-term: A15.06 Find the nth term of a sequence of the form ax² + bx + c (Year 10, Higher). Exam
 * parts: JUN 2018 1H Q15 (4, 9, 16, 25: n² + 2n + 1), MOCK SET 04 3H Q18 (2n² + n), NOV 2019 2H Q17.
 * Answer, two ways: half the second difference gives a, then the rest is linear; and solving three equations from the
 * first three terms (a + b + c, 4a + 2b + c, 9a + 3b + c) by elimination.
 */
type QuadSeqValues = { level: number; a: number; b: number; c: number };
function quadText(a: number, b: number, c: number): string {
  return (term(a, "*n*²", true) + term(b, "*n*", false) + term(c, "", false)).trim();
}
export const quadraticNthTerm = examFamily<QuadSeqValues>({
  id: "a15.06-quadratic-nth-term",
  version: 1,
  objective: "A15.06",
  title: "The nth term of a quadratic sequence",
  levels: [
    { level: 1, name: "n² plus a number", adds: "Second difference 2: compare with n² (1, 4, 9, 16, ...); the rest is a number." },
    { level: 2, name: "n² + bn + c", adds: "Second difference 2: take away n², then find the nth term of the linear sequence left." },
    { level: 3, name: "an² + bn + c", adds: "Second difference 4 or 6: a = 2 or 3, then take away an² and find the linear part." },
  ],
  draw(r, level) {
    const a = level === 3 ? r.int(2, 3) : 1;
    return { level, a, b: level === 1 ? 0 : r.int(-6, 6), c: r.int(-9, 9) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (level > 1 && v.b === 0) out.push("An n term.");
    if (level === 1 && v.c === 0) out.push("A number added.");
    const t = [1, 2, 3, 4, 5].map((n) => v.a * n * n + v.b * n + v.c);
    if (t.some((x) => x < -20 || x > 120)) out.push("Terms from −20 to 120.");
    if (new Set(t).size < 5) out.push("Five different terms.");
    return out;
  },
  answer: (v) => quadText(v.a, v.b, v.c),
  check(v) {
    const t = [1, 2, 3].map((n) => v.a * n * n + v.b * n + v.c);
    // (2)−(1): 3a + b = t2 − t1; (3)−(2): 5a + b = t3 − t2; so 2a = second difference.
    const a = ((t[2] - t[1]) - (t[1] - t[0])) / 2, b = t[1] - t[0] - 3 * a, c = t[0] - a - b;
    return quadText(a, b, c);
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}`,
  features: (v): Features => ({ a: String(v.a) }),
  show(v): Shown {
    const t = [1, 2, 3, 4, 5].map((n) => signed(v.a * n * n + v.b * n + v.c));
    return { ask: `Here are the first five terms of a quadratic sequence. ${t.join(",   ")}. Find an expression, in terms of *n*, for the *n*th term of this sequence.`, answer: line(quadraticNthTerm.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a21.04-simultaneous-quadratic: A21.04 Solve simultaneous equations in two variables where one is quadratic (Year 11,
 * Higher). Exam parts: JUN 2018 1H Q20 (x² + y² = 25 and y = x + 1), NOV 2017 1H Q19 (y = x² − 3x + 2 and y = 2x − 2),
 * MOCK SET 06 1H Q21.
 * Answer, two ways: substitute the line into the quadratic and factorise; and testing every whole-number point on the
 * line from x = −12 to 12.
 */
type SimQValues = { level: number; p: number; q: number; m: number; k: number };
// Level 1: y = x² + p x + q and y = m x + k (integer meeting points). Levels 2 and 3: x² + y² = q and y = m x + k.
const meets = (v: SimQValues): [number, number][] => {
  const out: [number, number][] = [];
  for (let x = -12; x <= 12; x++) {
    const y = v.m * x + v.k;
    if (v.level === 1 ? y === x * x + v.p * x + v.q : x * x + y * y === v.q) out.push([x, y]);
  }
  return out;
};
const pair = ([x, y]: [number, number]) => `*x* = ${signed(x)}, *y* = ${signed(y)}`;
export const simultaneousQuadratic = examFamily<SimQValues>({
  id: "a21.04-simultaneous-quadratic",
  version: 1,
  objective: "A21.04",
  title: "Simultaneous equations: a line and a curve",
  columns: 1,
  levels: [
    { level: 1, name: "Line and parabola", adds: "Solve y = x² + px + q and y = mx + k: set them equal, rearrange to = 0 and factorise." },
    { level: 2, name: "Line and circle", adds: "Solve x² + y² = r² and y = x + k: substitute, expand the bracket, factorise." },
    { level: 3, name: "Steeper line and circle", adds: "Solve x² + y² = r² and y = mx + k with m = 2, 3, −2 or −3: the bracket squares to m²x²." },
  ],
  draw(r, level) {
    if (level === 1) return { level, p: r.int(-6, 6), q: r.int(-8, 8), m: r.int(-3, 3), k: r.int(-8, 8) };
    // Through a whole-number point of the circle, so the line meets it there (the other point is checked in problems).
    const x1 = r.int(-7, 7), y1 = r.int(-7, 7), m = level === 2 ? r.pick([1, -1]) : r.pick([2, 3, -2, -3]);
    return { level, p: 0, q: x1 * x1 + y1 * y1, m, k: y1 - m * x1 };
  },
  problems(v) {
    const out: string[] = [];
    const m = meets(v);
    if (m.length !== 2) out.push("Two whole-number meeting points.");
    else if (m.some(([x, y]) => x === 0 || y === 0)) out.push("No meeting point on an axis.");
    if (v.k === 0) out.push("The line does not go through the origin.");
    if (v.level === 1 && v.m === 0) out.push("A sloping line.");
    if (v.level === 1 && v.p === 0) out.push("An x term in the quadratic.");
    if (v.level > 1 && (v.q < 5 || v.q > 100)) out.push("A circle with r² from 5 to 100.");
    return out;
  },
  answer: (v) => meets(v).map(pair).join(" or "),
  check(v) {
    // Substitute and solve the quadratic A x² + B x + C = 0 by the formula.
    const A = v.level === 1 ? 1 : 1 + v.m * v.m, B = v.level === 1 ? v.p - v.m : 2 * v.m * v.k, C = v.level === 1 ? v.q - v.k : v.k * v.k - v.q;
    const disc = B * B - 4 * A * C, s = Math.sqrt(disc);
    const xs = [(-B - s) / (2 * A), (-B + s) / (2 * A)].map((x) => Math.round(x * 1e9) / 1e9).sort((a, b) => a - b);
    return xs.map((x) => pair([x, v.m * x + v.k] as [number, number])).join(" or ");
  },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.m}|${v.k}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const lineEq = `*y* = ${linear(v.m, v.k)}`;
    const curve = v.level === 1 ? `*y* = ${(term(1, "*x*²", true) + term(v.p, "*x*", false) + term(v.q, "", false)).trim()}` : `*x*² + *y*² = ${v.q}`;
    return { ask: `Solve the simultaneous equations ${curve} and ${lineEq}`, more: [line(pair(meets(v)[0] ?? [0, 0]))], answer: line(pair(meets(v)[1] ?? [0, 0]), "", "or") };
  },
});

export const EXAM5_NUMBER = [hcfPrimeFactors, squareRoots, simplePercentages, bracketsBothSides, quadraticNthTerm, simultaneousQuadratic] as const;
void NAMES; void NB;
