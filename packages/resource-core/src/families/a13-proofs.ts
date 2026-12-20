/**
 * A13.17 Construct algebraic proofs, e.g. using 2n and 2n + 1 (Year 10 Higher, engine-first A13, 20 Dec 2026; replaces
 * the A13.17 booklet's hand-written proofs Q2 to Q4 and Q9 to Q12, delivered 19 Dec 2026).
 *
 * a13.17-proofs   "Prove that the sum of any three consecutive integers is a multiple of 3." The steps are the
 *                 Edexcel mark scheme's and the booklet's: write each number in algebra (n, n + 1; 2n, 2n + 1), expand
 *                 and simplify (squares and products with the school's grid), take out the factor that shows the
 *                 property, then a conclusion ("n + 1 is an integer, so the sum is a multiple of 3").
 *
 * Every statement is TRUE: a claim is made only from the expanded polynomial's own coefficients (all divisible by k, or
 * all but the number term, which is 1 more or 1 less than a multiple of k), which is exactly the proof the pupil
 * writes. The check finds the polynomial a second way, from the numbers' values at n = 0 to 4 (differences, not
 * algebra), and tests the claim on every integer n from −60 to 60, so a false statement can never be printed.
 *
 * The answer (what the blind solver writes) is the factorised line: 3(n + 1), 2(3n + 4) + 1, 4(n^2 + n) + 1, 8 × n.
 *
 * Card form: A4's (`help` full / frame / none, `form` card / part; ./a4-helpers.ts), laid out as the booklet's cards:
 * - full: the booklet's four numbered steps, each with its line ("Numbers: ____", "Sum = ____", "= 3(____)") and the
 *   two conclusion lines, every blank a hidden answer (the answers copy prints them in red, the pupil copy has blanks);
 *   squares and products print the school's grid with every edge and product hidden (A13.17 Q9 and Q10);
 * - frame: the same lines without the steps or grids ("= ____", the factor not given);
 * - none: working space, the "=" line and the conclusion lines (A13.17 Q4, Q11 and Q12).
 * No always / sometimes / never form: a counter-example has no single answer to check, so Q5 stays hand-written.
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import { checkA4Template, formOf, helpOf, working } from "./a4-helpers";
import { card, text, line, longLine } from "./np4-helpers";
import { add, gcdAll, gridCell, hidden, lin, m, mul, polyText, scale, table, termText, trim, type Poly } from "./a13-helpers";

type Item = Card["items"][number];
/** pn + q */
export type Num = [number, number];
export type Op = "sum" | "product" | "square" | "diff" | "sumSquares";
export type Claim = "multiple" | "odd" | "more" | "less";
export type ProofValues = {
  op: Op;
  /** The numbers in algebra, in the order the proof writes them (the larger square first in a difference). */
  nums: Num[];
  /** The statement's subject in words ("the sum of any three consecutive integers"); "" when the expression is given. */
  words: string;
  claim: Claim;
  k: number;
};

/* ---------- Algebra ---------- */

const numText = ([p, q]: Num) => polyText([q, p], "n");
const isMono = ([, q]: Num) => q === 0;
const sq = (a: Num): Poly => mul(lin(a[0], a[1]), lin(a[0], a[1]));
/** The expanded statement, worked out with polynomials (the answer's way). */
export function proofPoly(v: Pick<ProofValues, "op" | "nums">): Poly {
  const L = v.nums.map(([p, q]) => lin(p, q));
  switch (v.op) {
    case "sum": return L.reduce((s, x) => add(s, x), [0]);
    case "product": return mul(L[0], L[1]);
    case "square": return sq(v.nums[0]);
    case "diff": return add(sq(v.nums[0]), scale(sq(v.nums[1]), -1));
    case "sumSquares": return v.nums.reduce((s, x) => add(s, sq(x)), [0] as Poly);
  }
}
/** The statement's value at a whole number n, worked out from the numbers themselves (the check's way). */
function valueAt(v: Pick<ProofValues, "op" | "nums">, n: number): number {
  const xs = v.nums.map(([p, q]) => p * n + q);
  switch (v.op) {
    case "sum": return xs.reduce((s, x) => s + x, 0);
    case "product": return xs[0] * xs[1];
    case "square": return xs[0] * xs[0];
    case "diff": return xs[0] * xs[0] - xs[1] * xs[1];
    case "sumSquares": return xs.reduce((s, x) => s + x * x, 0);
  }
}
/** What is added before dividing by k: 0 (a multiple), −1 (odd and 1 more), +1 (1 less). */
const shift = (claim: Claim) => (claim === "multiple" ? 0 : claim === "less" ? 1 : -1);
/** Every claim a polynomial's coefficients prove, with its k (k ≥ 2; "more" and "less" need k ≥ 3, odd is k = 2). */
export function claimsOf(p: Poly): { claim: Claim; k: number }[] {
  const top = p.slice(1), c = p[0] ?? 0;
  const out: { claim: Claim; k: number }[] = [];
  const all = gcdAll(p);
  if (all >= 2) out.push({ claim: "multiple", k: all });
  const g = gcdAll(top);
  if (g % 2 === 0 && Math.abs(c) % 2 === 1) out.push({ claim: "odd", k: 2 });
  const more = gcdAll([...top, c - 1]), less = gcdAll([...top, c + 1]);
  if (more >= 3) out.push({ claim: "more", k: more });
  if (less >= 3) out.push({ claim: "less", k: less });
  return out;
}
const mod = (a: number, k: number) => ((a % k) + k) % k;
/** True when the claim holds for this value (the brute-force test). */
function holds(claim: Claim, k: number, x: number): boolean {
  if (claim === "multiple") return mod(x, k) === 0;
  if (claim === "odd") return mod(x, 2) === 1;
  return mod(x, k) === (claim === "more" ? 1 : k - 1);
}
/** The polynomial left inside the factor: (p + shift) / k. */
function inside(p: Poly, claim: Claim, k: number): Poly {
  const q = [...p];
  q[0] = (q[0] ?? 0) + shift(claim);
  return trim(q.map((c) => c / k));
}
/** A polynomial with one term whose coefficient is 1 (n, n^2): written k × n, not k(n). */
const monomial = (q: Poly) => q.filter((c) => c !== 0).length === 1 && q[0] === 0 && q.some((c) => c === 1);
/** The factorised line as plain algebra: 3(n + 1), 2(3n + 4) + 1, 4(n^2 + 2n + 1) - 1, 8 × n. */
function factorText(p: Poly, claim: Claim, k: number): string {
  const q = inside(p, claim, k);
  const body = monomial(q) ? `${k} × ${polyText(q, "n")}` : `${k}(${polyText(q, "n")})`;
  return body + (claim === "multiple" ? "" : claim === "less" ? " - 1" : " + 1");
}

/* ---------- Statements ---------- */

const COUNT = ["", "", "two", "three", "four", "five", "six", "seven"];
const SUBJECT: Record<Op, string> = { sum: "sum", product: "product", square: "square", diff: "difference", sumSquares: "sum" };
type Base = Pick<ProofValues, "op" | "nums" | "words">;
const run = (first: Num, step: number, count: number): Num[] => Array.from({ length: count }, (_, i) => [first[0], first[1] + i * step] as Num);

/** Level 1: sums of consecutive integers, even numbers, odd numbers and multiples (A13.17 stage 1, Q2 to Q4). */
const SUMS: Base[] = [
  ...[2, 3, 4, 5].map((c) => ({ op: "sum" as const, nums: run([1, 0], 1, c), words: `the sum of any ${COUNT[c]} consecutive integers` })),
  ...[2, 3, 4].map((c) => ({ op: "sum" as const, nums: run([2, 0], 2, c), words: `the sum of any ${COUNT[c]} consecutive even numbers` })),
  ...[2, 3, 4].map((c) => ({ op: "sum" as const, nums: run([2, 1], 2, c), words: `the sum of any ${COUNT[c]} consecutive odd numbers` })),
  ...[3, 5, 7].map((mm) => ({ op: "sum" as const, nums: run([mm, 0], mm, 2), words: `the sum of any two consecutive multiples of ${mm}` })),
  ...[3, 4, 5].flatMap((mm) => [3, 4].map((c) => ({ op: "sum" as const, nums: run([mm, 0], mm, c), words: `the sum of any ${COUNT[c]} consecutive multiples of ${mm}` }))),
];
/** Level 2: products of two numbers (A13.17 Q10), expanded with the grid. */
const PRODUCTS: Base[] = [
  { op: "product", nums: [[2, 0], [2, 2]], words: "the product of any two consecutive even numbers" },
  { op: "product", nums: [[2, 1], [2, 3]], words: "the product of any two consecutive odd numbers" },
  ...[4, 6, 8, 10].map((d) => ({ op: "product" as const, nums: [[2, 0], [2, d]] as Num[], words: `the product of any two even numbers that differ by ${d}` })),
  ...[4, 6, 8, 10].map((d) => ({ op: "product" as const, nums: [[2, 1], [2, 1 + d]] as Num[], words: `the product of any two odd numbers that differ by ${d}` })),
  ...[3, 4, 5, 6, 10].map((mm) => ({ op: "product" as const, nums: [[mm, 0], [mm, mm]] as Num[], words: `the product of any two consecutive multiples of ${mm}` })),
];
/** Level 3: squares, differences and sums of squares (A13.17 stage 2, Q9, the Our turn and the worked example). */
const SQUARES: Base[] = [
  { op: "square", nums: [[2, 1]], words: "the square of any odd number" },
  { op: "square", nums: [[2, 0]], words: "the square of any even number" },
  ...[3, 5].map((mm) => ({ op: "square" as const, nums: [[mm, 0]] as Num[], words: `the square of any multiple of ${mm}` })),
  { op: "diff", nums: [[1, 1], [1, 0]], words: "the difference between the squares of any two consecutive integers" },
  { op: "diff", nums: [[2, 2], [2, 0]], words: "the difference between the squares of any two consecutive even numbers" },
  { op: "diff", nums: [[2, 3], [2, 1]], words: "the difference between the squares of any two consecutive odd numbers" },
  ...[2, 3, 4, 5].map((d) => ({ op: "diff" as const, nums: [[1, d], [1, 0]] as Num[], words: `the difference between the squares of any two integers that differ by ${d}` })),
  ...[4, 6].map((d) => ({ op: "diff" as const, nums: [[2, d], [2, 0]] as Num[], words: `the difference between the squares of any two even numbers that differ by ${d}` })),
  ...[4, 6].map((d) => ({ op: "diff" as const, nums: [[2, 1 + d], [2, 1]] as Num[], words: `the difference between the squares of any two odd numbers that differ by ${d}` })),
  { op: "sumSquares", nums: [[1, 0], [1, 1]], words: "the sum of the squares of any two consecutive integers" },
  { op: "sumSquares", nums: [[2, 0], [2, 2]], words: "the sum of the squares of any two consecutive even numbers" },
  { op: "sumSquares", nums: [[2, 1], [2, 3]], words: "the sum of the squares of any two consecutive odd numbers" },
];
const BASES: Record<number, Base[]> = { 1: SUMS, 2: PRODUCTS, 3: SQUARES };
const OPS: Record<number, Op[]> = { 1: ["sum"], 2: ["product"], 3: ["square", "diff", "sumSquares"], 4: ["diff"] };

/** The given expression of a level 4 statement: (n + 5)^2 - (n + 1)^2. */
const squareText = (x: Num) => (x[1] === 0 && x[0] === 1 ? "n^2" : `(${numText(x)})^2`);
const givenExpr = (v: Pick<ProofValues, "nums">) => v.nums.map(squareText).join(" - ");

function claimWords(claim: Claim, k: number): string {
  if (claim === "multiple") return k === 2 ? "is even" : `is a multiple of ${k}`;
  if (claim === "odd") return "is odd";
  return `is 1 ${claim === "more" ? "more" : "less"} than a multiple of ${k}`;
}
/** The statement as printed (booklet markup): words plain, algebra italic. */
function statement(v: ProofValues, part: boolean): string {
  const claim = claimWords(v.claim, v.k);
  if (!v.words) return part ? `${m(givenExpr(v))} ${claim} for all positive integer values of *n*.` : `Prove that ${m(givenExpr(v))} ${claim} for all positive integer values of *n*.`;
  return part ? `${v.words[0].toUpperCase()}${v.words.slice(1)} ${claim}.` : `Prove that ${v.words} ${claim}.`;
}
/** The conclusion's two lines: "n + 1 is an integer," "so the sum is a multiple of 3." */
function conclusion(v: ProofValues, p: Poly): [string, string] {
  const q = polyText(inside(p, v.claim, v.k), "n");
  const subject = v.words ? `the ${SUBJECT[v.op]}` : "it";
  const end = v.claim === "multiple" || v.claim === "odd" ? `so ${subject} ${claimWords(v.claim, v.k)}.` : `so it ${claimWords(v.claim, v.k)}.`;
  return [`${m(q)} is an integer,`, end];
}

/* ---------- The card ---------- */

const step = (label: number, words: string): Item => ({ type: "steps", steps: [{ label: String(label), text: words }] }) as unknown as Item;
/** The school's grid (A13.17 Q9, Q10) for a × b, every edge and product hidden: the pupil fills it in. */
function proofGrid(a: Num, b: Num): Item {
  const terms = (x: Num) => [{ c: x[0], v: "n" }, { c: x[1], v: "" }].filter((t) => t.c !== 0);
  const ta = terms(a), tb = terms(b);
  const prodTerm = (s: { c: number; v: string }, t: { c: number; v: string }, first: boolean) => {
    const v = s.v && t.v ? "n^2" : s.v || t.v;
    return termText(s.c * t.c, v, first).replace(/ /g, "");
  };
  const head = (ts: { c: number; v: string }[]) => ts.map((t, i) => hidden(gridCell(termText(t.c, t.v, i === 0).replace(/ /g, ""))));
  return table([
    [{ text: "×", state: "supplied" }, ...head(tb)],
    ...ta.map((s, i) => [hidden(gridCell(termText(s.c, s.v, i === 0).replace(/ /g, ""))), ...tb.map((t, j) => hidden(gridCell(prodTerm(s, t, i === 0 && j === 0))))]),
  ]);
}
/** The grids a proof needs: one a product, one a square of a bracket (a square of 2n needs none). */
function grids(v: ProofValues): Item[] {
  if (v.op === "sum") return [];
  if (v.op === "product") return [proofGrid(v.nums[0], v.nums[1])];
  return v.nums.filter((x) => !isMono(x)).map((x) => proofGrid(x, x));
}

export const proofs: QuestionFamily<ProofValues> = {
  id: "a13.17-proofs",
  version: 1,
  objective: "A13.17",
  title: "Algebraic proof: even, odd, consecutive and multiples",
  levels: [
    { level: 1, name: "Sums of consecutive numbers", adds: "Consecutive integers, even numbers, odd numbers or multiples: n + (n + 1) + (n + 2) = 3n + 3 = 3(n + 1), a multiple of 3; 6n + 9 = 2(3n + 4) + 1, odd." },
    { level: 2, name: "Products", adds: "Two even, odd or multiple numbers multiplied with the grid: (2n + 1)(2n + 3) = 4n^2 + 8n + 3 = 2(2n^2 + 4n + 1) + 1, odd; or 1 less than a multiple of 4." },
    { level: 3, name: "Squares", adds: "The square of an odd number, differences and sums of two squares: (2n + 1)^2 = 4(n^2 + n) + 1; (n + 1)^2 − n^2 = 2n + 1, odd." },
    { level: 4, name: "Given expressions", adds: "The expression is given: (n + 5)^2 − (n + 1)^2 is a multiple of 8 for all positive integer values of n; expand both squares, subtract all of the second." },
  ],
  draw(r, level) {
    let base: Base;
    if (level === 4) {
      // (n + a)^2 − (n + b)^2 or (2n + a)^2 − (2n + b)^2 with a and b odd (no bracket with a factor of its own, as
      // Edexcel writes them), a > b, b may be negative or (with n) 0: (2n + 3)^2 − (2n − 3)^2 = 24n.
      const p = r.chance(0.6) ? 1 : 2;
      const pick = () => (p === 1 ? r.int(-9, 9) : 2 * r.int(-5, 4) + 1);
      const [a, b] = [pick(), pick()].sort((x, y) => y - x);
      base = { op: "diff", nums: [[p, a], [p, b]], words: "" };
    } else base = r.pick(BASES[level]);
    const claims = claimsOf(proofPoly(base));
    if (!claims.length) return null;
    return { ...base, ...r.pick(claims) };
  },
  problems(v, level) {
    const out: string[] = [];
    const p = proofPoly(v);
    if (!OPS[level].includes(v.op)) out.push(`Level ${level} proves a ${OPS[level].join(" or ")}.`);
    if ((level === 4) === !!v.words) out.push("Only level 4 gives the expression.");
    if (p.length < 2 || (p[p.length - 1] ?? 0) <= 0) out.push("The expanded statement has a positive n term.");
    if (!claimsOf(p).some((c) => c.claim === v.claim && c.k === v.k)) out.push("The claim is what the expanded coefficients prove.");
    if (level === 4) {
      const [[pa, a], [pb, b]] = v.nums;
      if (pa !== pb || a <= b) out.push("Level 4: the same n term, the larger number first.");
      if (a <= 0) out.push("Level 4: the first bracket adds a number.");
      if (pa === 2 && (a % 2 === 0 || b % 2 === 0)) out.push("Level 4: (2n + a) with a odd, so no bracket has a factor of its own.");
      if (a === -b && v.claim !== "multiple") out.push("A difference that is a multiple of n is asked as a multiple.");
      if (v.claim === "multiple" && v.k < 3) out.push("Level 4 multiples are of 3 or more (even is level 1's).");
      if (Math.max(...p.map(Math.abs)) > 80) out.push("Numbers stay small.");
    }
    return out;
  },
  answer: (v) => m(factorText(proofPoly(v), v.claim, v.k)),
  // Second way: the polynomial from the statement's values at n = 0 to 4 (differences), then every n from −60 to 60.
  check(v) {
    const f = (n: number) => valueAt(v, n);
    const d2 = f(2) - 2 * f(1) + f(0);
    const c2 = d2 / 2, c1 = f(1) - f(0) - c2, c0 = f(0);
    const p = trim([c0, c1, c2]);
    for (const n of [3, 4]) if (c2 * n * n + c1 * n + c0 !== f(n)) return "not a quadratic in n";
    for (let n = -60; n <= 60; n++) if (!holds(v.claim, v.k, f(n))) return `false when n = ${n}`;
    return m(factorText(p, v.claim, v.k));
  },
  key: (v) => `${v.op}|${v.nums.join(";")}|${v.claim}|${v.k}`,
  features: (v) => ({ claim: v.claim, numbers: v.op === "diff" && !v.words ? "given" : v.nums.some(([p]) => p === 1) ? "integers" : v.nums.every(([p, q]) => p === 2 && q % 2 === 1) ? "odd" : v.nums.every(([p]) => p === 2) ? "even" : "multiples" }),
  card(v, template) {
    const help = helpOf(template);
    const p = proofPoly(v);
    const [c1, c2] = conclusion(v, p);
    const items: Item[] = [text(statement(v, formOf(template) === "part"))];
    const ending = [longLine(c1), longLine(c2)];
    const factored = m(factorText(p, v.claim, v.k));
    if (help === "none") {
      items.push(working(v.op === "sum" ? 20 : v.words ? 26 : 30), line(factored, "="), ...ending);
      return card(items);
    }
    const full = help === "full";
    const value = line(m(polyText(p, "n")), `${SUBJECT[v.op][0].toUpperCase()}${SUBJECT[v.op].slice(1)} =`);
    const bracketSquares = v.op === "diff" || v.op === "sumSquares" ? v.nums.filter((x) => !isMono(x)).map((x) => line(m(polyText(sq(x), "n")), `${m(squareText(x))} =`)) : [];
    // Step 3's line: full help gives the factor (= 3(____), = 2(____) + 1, = 8 × ____); frame gives only "=".
    const q = inside(p, v.claim, v.k);
    const plus = v.claim === "multiple" ? "" : v.claim === "less" ? "− 1" : "+ 1";
    const factorLine = !full
      ? line(factored, "=")
      : monomial(q)
      ? line(m(polyText(q, "n")), `= ${v.k} ×`, plus)
      : line(m(polyText(q, "n")), `= ${v.k}(`, plus ? `) ${plus}` : ")");
    const split = v.claim !== "multiple";
    const stepThree = v.claim === "multiple" ? "Take out the factor you need." : `Write it as ${v.k} × an integer ${v.claim === "less" ? "−" : "+"} 1.`;
    if (v.words) {
      const numbers = longLine(m([...v.nums].sort((a, b) => a[1] - b[1]).map(numText).join(", ")), v.nums.length === 1 ? "Number:" : "Numbers:");
      const g = full ? grids(v) : [];
      const n = grids(v).length;
      const roomForGrids = !full && n ? [working(n === 1 ? 14 : 22)] : [];
      if (full) items.push(step(1, "Write each number in algebra."));
      items.push(numbers);
      if (full) items.push(step(2, "Expand and simplify."));
      items.push(...g, ...roomForGrids, ...bracketSquares, working(8), value);
      if (full) items.push(step(3, stepThree));
      if (split) items.push(working(8));
      items.push(factorLine);
      if (full) items.push(step(4, "Write a conclusion."));
      items.push(...ending);
      return card(items);
    }
    // Level 4: the expression is given (A13.17 worked example "two squares").
    if (full) items.push(step(1, "Expand each square with a grid."), ...grids(v));
    else items.push(working(22));
    items.push(...bracketSquares);
    if (full) items.push(step(2, "Subtract all of the second square: keep its bracket."));
    items.push(working(10), value);
    if (full) items.push(step(3, stepThree));
    if (split) items.push(working(8));
    items.push(factorLine);
    if (full) items.push(step(4, "Write a conclusion."));
    items.push(...ending);
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A13_PROOFS = [proofs] as unknown as QuestionFamily<never>[];
