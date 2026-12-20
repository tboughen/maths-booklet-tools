/**
 * A13.17 Construct algebraic proofs, e.g. using 2n and 2n + 1 (Year 10 Higher, engine-first A13, 20 Dec 2026; replaces
 * the A13.17 booklet's hand-written proofs Q2 to Q4 and Q9 to Q12, delivered 19 Dec 2026).
 *
 * a13.17-proofs   "Prove algebraically that the sum of any three consecutive integers is a multiple of 3." The steps
 *                 are the Edexcel mark scheme's and the booklet's: write each number in algebra (n, n + 1; 2n, 2n + 1,
 *                 where n is an integer), expand and simplify (squares and products with the school's grid), take out
 *                 the factor that shows the property, then a conclusion ("n + 1 is an integer, so the sum is a
 *                 multiple of 3").
 *
 * Every statement is TRUE and the STRONGEST natural one (review 20 Dec 2026). The values' own pattern is found by brute
 * force: K = the gcd of f(n) − f(0) over many n, r = f(0) mod K, so f(n) ≡ r (mod K) and nothing stronger holds. The
 * claim is then "a multiple of K" (r = 0; K = 2 is "even"), "odd" (K = 2), "1 more" (r = 1), "1 less" (r = K − 1) or
 * "2 more" (r = 2) "than a multiple of K"; for any other r, "a multiple of gcd(K, r)" (the gcd of the values, 3 or
 * more), or "odd" only when the values share no factor at all (7(2n + 1) is a multiple of 7, never just odd).
 * Refused: a multiple the numbers make anyway (a sum of multiples of 5 is a multiple of 5; 2n × 2n is a multiple of 4),
 * an odd or even claim from parity alone (every number even or every number odd), and a claim the pupil's factorised
 * line cannot show. The line takes out the coefficients' common factor k0 (k0 = K), or k0 = K / 2 with n(n + a) left,
 * a odd, which is even: 2n(2n + 2) = 4n(n + 1), a multiple of 8. The check finds the polynomial a second way, from the
 * numbers' values at n = 0 to 4 (differences, not algebra), tests the claim on every integer n from −60 to 60 and finds
 * the strongest claim again from those values.
 *
 * The answer (what the blind solver writes) is the factorised line: 3(n + 1), 4(n + 1) + 2, 4n(n + 1) + 1, 8 × n.
 *
 * Card form: A4's (`help` full / frame / none, `form` card / part; ./a4-helpers.ts), laid out as the booklet's cards:
 * - full: the booklet's four numbered steps, each with its line ("Numbers: ____", "where n is an integer", "Sum = ____",
 *   "= 3(____)") and the two conclusion lines, every blank a hidden answer (the answers copy prints them in red, the
 *   pupil copy has blanks); squares and products print the school's grid with every edge and product hidden (A13.17 Q9
 *   and Q10);
 * - frame: the same lines without the steps or grids ("= ____", the factor not given);
 * - none: working space (model working on the answers copy), the "=" line and the conclusion lines (A13.17 Q4, Q11, Q12).
 * No always / sometimes / never form: a counter-example has no single answer to check, so Q5 stays hand-written.
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import { checkA4Template, formOf, helpOf, working } from "./a4-helpers";
import { card, text, line, longLine } from "./np4-helpers";
import { add, gcd, gridCell, hidden, lin, m, mul, polyText, scale, table, termText, trim, type Poly } from "./a13-helpers";

type Item = Card["items"][number];
/** pn + q */
export type Num = [number, number];
export type Op = "sum" | "product" | "square" | "diff" | "sumSquares";
export type Claim = "multiple" | "odd" | "more" | "less" | "more2";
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
const polyAt = (p: Poly, n: number) => p.reduce((s, c, i) => s + c * n ** i, 0);
/** What is taken away before dividing by k: 0 (a multiple), 1 (odd and 1 more), −1 (1 less), 2 (2 more). */
const offset = (claim: Claim) => (claim === "multiple" ? 0 : claim === "less" ? -1 : claim === "more2" ? 2 : 1);
const mod = (a: number, k: number) => ((a % k) + k) % k;
/** True when the claim holds for this value (the brute-force test). */
export function holds(claim: Claim, k: number, x: number): boolean {
  if (claim === "odd") return mod(x, 2) === 1;
  return mod(x, k) === mod(offset(claim), k);
}
/**
 * The strongest natural claims the VALUES make (brute force over n from −40 to 40): f(n) ≡ r (mod K), K the gcd of
 * f(n) − f(0). One claim when r is 0, 1, K − 1 or 2; otherwise the gcd of the values (3 or more) and/or "odd".
 */
export function strongestClaims(f: (n: number) => number): { claim: Claim; k: number }[] {
  let K = 0;
  for (let n = -40; n <= 40; n++) K = gcd(K, f(n) - f(0));
  if (K === 0) return [];
  const r = mod(f(0), K);
  if (r === 0) return K >= 2 ? [{ claim: "multiple", k: K }] : [];
  if (K === 2) return [{ claim: "odd", k: 2 }];
  if (r === 1) return [{ claim: "more", k: K }];
  if (r === K - 1) return [{ claim: "less", k: K }];
  if (r === 2) return [{ claim: "more2", k: K }];
  const out: { claim: Claim; k: number }[] = [];
  const G = gcd(K, r);
  if (G >= 3) out.push({ claim: "multiple", k: G });
  // "Odd" only when the values share no factor (review round 2: 7(2n + 1) is a multiple of 7, not just odd).
  if (G === 1 && K % 2 === 0 && r % 2 === 1) out.push({ claim: "odd", k: 2 });
  return out;
}
/** p − offset, the part divided by k. */
function shifted(p: Poly, claim: Claim): Poly {
  const q = [...p];
  q[0] = (q[0] ?? 0) - offset(claim);
  return trim(q);
}
/**
 * How the pupil's line shows the claim: k divides every coefficient ("plain", k0 = k), or k0 = k / 2 divides them and
 * n^2 + an is left with a odd ("even", n(n + a) is even); null when neither, so the claim is not set.
 */
export function proofForm(p: Poly, claim: Claim, k: number): { k0: number; q: Poly; even: boolean } | null {
  const s = shifted(p, claim);
  if (s.every((c) => c % k === 0)) return { k0: k, q: trim(s.map((c) => c / k)), even: false };
  if (k % 2 === 0 && s.every((c) => c % (k / 2) === 0)) {
    const q = trim(s.map((c) => c / (k / 2)));
    if (q.length === 3 && q[0] === 0 && q[2] === 1 && mod(q[1], 2) === 1) return { k0: k / 2, q, even: true };
  }
  return null;
}
/** A polynomial with one term whose coefficient is 1 (n, n^2): written k × n, not k(n). */
const monomial = (q: Poly) => q.filter((c) => c !== 0).length === 1 && q[0] === 0 && q.some((c) => c === 1);
const plusText = (claim: Claim) => (claim === "multiple" ? "" : claim === "less" ? " - 1" : claim === "more2" ? " + 2" : " + 1");
/** n(n + 3) */
const evenText = (q: Poly) => `n(${polyText([q[1], 1], "n")})`;
/** The factorised line as plain algebra: 3(n + 1), 2(3n + 4) + 1, 4n(n + 1) + 1, 8 × n. */
function factorText(p: Poly, claim: Claim, k: number): string {
  const f = proofForm(p, claim, k);
  if (!f) return "";
  const body = f.even ? `${f.k0 === 1 ? "" : f.k0}${evenText(f.q)}` : monomial(f.q) ? `${k} × ${polyText(f.q, "n")}` : `${k}(${polyText(f.q, "n")})`;
  return body + plusText(claim);
}
/** gcd of a number's own factor: 2n + 2 is 2, 3n is 3, 2n + 1 is 1. */
const content = ([p, q]: Num) => gcd(p, q);
/** Refused claims: a multiple the numbers make anyway, and an odd or even claim from parity alone. */
function trivial(v: Pick<ProofValues, "op" | "nums">, claim: Claim, k: number): boolean {
  const parityFixed = v.nums.every(([p]) => p % 2 === 0);
  if (parityFixed && (claim === "odd" || (claim === "multiple" && k === 2))) return true;
  if (claim !== "multiple") return false;
  const cs = v.nums.map(content);
  if (v.op === "sum") return cs.every((c) => c % k === 0);
  if (v.op === "product") return (cs[0] * cs[1]) % k === 0;
  return cs.every((c) => (c * c) % k === 0);
}
/** Every claim a statement may make: true, strongest, not trivial, and shown by the factorised line. */
export function claimsFor(v: Pick<ProofValues, "op" | "nums">): { claim: Claim; k: number }[] {
  const p = proofPoly(v);
  return strongestClaims((n) => polyAt(p, n)).filter((c) => !trivial(v, c.claim, c.k) && proofForm(p, c.claim, c.k));
}

/* ---------- Statements ---------- */

const COUNT = ["", "", "two", "three", "four", "five", "six", "seven"];
const SUBJECT: Record<Op, string> = { sum: "sum", product: "product", square: "square", diff: "difference", sumSquares: "sum" };
type Base = Pick<ProofValues, "op" | "nums" | "words">;
const run = (first: Num, step: number, count: number): Num[] => Array.from({ length: count }, (_, i) => [first[0], first[1] + i * step] as Num);
const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

/** Level 1: sums of consecutive integers, even numbers, odd numbers and multiples (A13.17 stage 1, Q2 to Q4). */
const SUMS: Base[] = [
  ...range(2, 7).map((c) => ({ op: "sum" as const, nums: run([1, 0], 1, c), words: `the sum of any ${COUNT[c]} consecutive integers` })),
  ...range(2, 6).map((c) => ({ op: "sum" as const, nums: run([2, 0], 2, c), words: `the sum of any ${COUNT[c]} consecutive even numbers` })),
  ...range(2, 6).map((c) => ({ op: "sum" as const, nums: run([2, 1], 2, c), words: `the sum of any ${COUNT[c]} consecutive odd numbers` })),
  ...range(3, 9).flatMap((mm) => range(3, 6).map((c) => ({ op: "sum" as const, nums: run([mm, 0], mm, c), words: `the sum of any ${COUNT[c]} consecutive multiples of ${mm}` }))),
];
/** Level 2: products of two numbers (A13.17 Q10), expanded with the grid. */
const PRODUCTS: Base[] = [
  { op: "product", nums: [[2, 0], [2, 2]], words: "the product of any two consecutive even numbers" },
  { op: "product", nums: [[2, 1], [2, 3]], words: "the product of any two consecutive odd numbers" },
  ...[6, 10, 14, 18, 22].map((d) => ({ op: "product" as const, nums: [[2, 0], [2, d]] as Num[], words: `the product of any two even numbers that differ by ${d}` })),
  ...range(2, 12).map((h) => 2 * h).map((d) => ({ op: "product" as const, nums: [[2, 1], [2, 1 + d]] as Num[], words: `the product of any two odd numbers that differ by ${d}` })),
  ...range(3, 12).map((mm) => ({ op: "product" as const, nums: [[mm, 0], [mm, mm]] as Num[], words: `the product of any two consecutive multiples of ${mm}` })),
  ...range(3, 7).flatMap((mm) => [3, 5].map((t) => ({ op: "product" as const, nums: [[mm, 0], [mm, t * mm]] as Num[], words: `the product of any two multiples of ${mm} that differ by ${t * mm}` }))),
  ...[3, 4].map((mm) => ({ op: "product" as const, nums: [[mm, 0], [mm, 7 * mm]] as Num[], words: `the product of any two multiples of ${mm} that differ by ${7 * mm}` })),
];
/** Level 3: squares, differences and sums of squares (A13.17 stage 2, Q9, the Our turn and the worked example). */
const SQUARES: Base[] = [
  { op: "square", nums: [[2, 1]], words: "the square of any odd number" },
  // Numbers written as the booklet does: 1 less than a multiple of 4 is 4n − 1, not 4n + 3.
  ...[[3, 1], [3, -1], [4, 1], [4, -1], [5, 1], [5, -1], [5, 2], [5, -2], [7, 1], [7, -1], [9, 1], [9, -1]].map(([mm, a]) => ({ op: "square" as const, nums: [[mm, a]] as Num[], words: `the square of any number that is ${Math.abs(a)} ${a > 0 ? "more" : "less"} than a multiple of ${mm}` })),
  { op: "diff", nums: [[1, 1], [1, 0]], words: "the difference between the squares of any two consecutive integers" },
  { op: "diff", nums: [[2, 3], [2, 1]], words: "the difference between the squares of any two consecutive odd numbers" },
  ...range(2, 10).map((d) => ({ op: "diff" as const, nums: [[1, d], [1, 0]] as Num[], words: `the difference between the squares of any two integers that differ by ${d}` })),
  ...range(2, 8).map((h) => 2 * h).map((d) => ({ op: "diff" as const, nums: [[2, d], [2, 0]] as Num[], words: `the difference between the squares of any two even numbers that differ by ${d}` })),
  ...range(2, 8).map((h) => 2 * h).map((d) => ({ op: "diff" as const, nums: [[2, 1 + d], [2, 1]] as Num[], words: `the difference between the squares of any two odd numbers that differ by ${d}` })),
  { op: "sumSquares", nums: [[1, 0], [1, 1]], words: "the sum of the squares of any two consecutive integers" },
  { op: "sumSquares", nums: [[1, 0], [1, 1], [1, 2]], words: "the sum of the squares of any three consecutive integers" },
  { op: "sumSquares", nums: [[2, 1], [2, 3]], words: "the sum of the squares of any two consecutive odd numbers" },
];
/** Each level's statements, keeping only those with a claim to make. */
const BASES: Record<number, Base[]> = { 1: SUMS, 2: PRODUCTS, 3: SQUARES };
for (const l of [1, 2, 3]) BASES[l] = BASES[l].filter((b) => claimsFor(b).length > 0);
const OPS: Record<number, Op[]> = { 1: ["sum"], 2: ["product"], 3: ["square", "diff", "sumSquares"], 4: ["diff"] };

/** The given expression of a level 4 statement: (n + 5)^2 - (n + 1)^2. */
const squareText = (x: Num) => (x[1] === 0 && x[0] === 1 ? "n^2" : `(${numText(x)})^2`);
const givenExpr = (v: Pick<ProofValues, "nums">) => v.nums.map(squareText).join(" - ");

function claimWords(claim: Claim, k: number): string {
  if (claim === "multiple") return k === 2 ? "is even" : `is a multiple of ${k}`;
  if (claim === "odd") return "is odd";
  return `is ${claim === "more2" ? "2 more" : claim === "more" ? "1 more" : "1 less"} than a multiple of ${k}`;
}
/** The statement as printed (booklet markup): words plain, algebra italic. */
function statement(v: ProofValues, part: boolean): string {
  const claim = claimWords(v.claim, v.k);
  if (!v.words) return part ? `${m(givenExpr(v))} ${claim} for all positive integer values of *n*.` : `Prove that ${m(givenExpr(v))} ${claim} for all positive integer values of *n*.`;
  return part ? `${v.words[0].toUpperCase()}${v.words.slice(1)} ${claim}.` : `Prove algebraically that ${v.words} ${claim}.`;
}
/** The conclusion's two lines: "n + 1 is an integer," "so the sum is a multiple of 3." */
function conclusion(v: ProofValues, p: Poly): [string, string] {
  const f = proofForm(p, v.claim, v.k)!;
  // "so it is 1 more than a multiple of 8": "the square" does not fit the line beside the longer claims.
  const subject = v.words && (v.claim === "multiple" || v.claim === "odd") ? `the ${SUBJECT[v.op]}` : "it";
  const end = `so ${subject} ${claimWords(v.claim, v.k)}.`;
  if (f.even) return [`${m(evenText(f.q))} is even, as ${m("n")} or ${m(polyText([f.q[1], 1], "n"))} is even,`, end];
  return [`${m(polyText(f.q, "n"))} is an integer,`, end];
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
/** Working space with model working printed on the answers copy only (a line break starts a new line). */
const modelSpace = (heightMm: number, answer: string): Item => ({ type: "space", kind: "working", heightMm, answer }) as unknown as Item;
/** A card holds at most 16 items: two squares to expand by grid and a 1 more line drop the 8 mm working spaces (the
 * grids give room), last first. */
function fitItems(items: Item[]): Item[] {
  const out = [...items];
  for (let i = out.length - 1; i >= 0 && out.length > 16; i--) {
    const it = out[i] as unknown as { type: string; heightMm?: number };
    if (it.type === "space" && it.heightMm === 8) out.splice(i, 1);
  }
  return out;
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
    { level: 1, name: "Sums of consecutive numbers", adds: "Consecutive integers, even or odd numbers, or multiples: n + (n + 1) + (n + 2) = 3(n + 1), a multiple of 3; 4n + 6 = 4(n + 1) + 2." },
    { level: 2, name: "Products", adds: "Two even, odd or multiple numbers multiplied with the grid: 2n(2n + 2) = 4n(n + 1), a multiple of 8, as n(n + 1) is even." },
    { level: 3, name: "Squares", adds: "Squares, differences and sums of squares: (2n + 1)^2 = 4n(n + 1) + 1, 1 more than a multiple of 8; (n + 1)^2 − n^2 = 2n + 1, odd." },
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
    const claims = claimsFor(base);
    if (!claims.length) return null;
    return { ...base, ...r.pick(claims) };
  },
  problems(v, level) {
    const out: string[] = [];
    const p = proofPoly(v);
    if (!OPS[level].includes(v.op)) out.push(`Level ${level} proves a ${OPS[level].join(" or ")}.`);
    if ((level === 4) === !!v.words) out.push("Only level 4 gives the expression.");
    if (p.length < 2 || (p[p.length - 1] ?? 0) <= 0) out.push("The expanded statement has a positive n term.");
    if (!claimsFor(v).some((c) => c.claim === v.claim && c.k === v.k)) out.push("The claim is the strongest true one, not trivial, and shown by the factorised line.");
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
  // Second way: the polynomial from the statement's values at n = 0 to 4 (differences), every n from −60 to 60, and
  // the strongest claim found again from the values.
  check(v) {
    const f = (n: number) => valueAt(v, n);
    const d2 = f(2) - 2 * f(1) + f(0);
    const c2 = d2 / 2, c1 = f(1) - f(0) - c2, c0 = f(0);
    const p = trim([c0, c1, c2]);
    for (const n of [3, 4]) if (c2 * n * n + c1 * n + c0 !== f(n)) return "not a quadratic in n";
    for (let n = -60; n <= 60; n++) if (!holds(v.claim, v.k, f(n))) return `false when n = ${n}`;
    if (!strongestClaims(f).some((c) => c.claim === v.claim && c.k === v.k)) return "not the strongest claim";
    return m(factorText(p, v.claim, v.k));
  },
  key: (v) => `${v.op}|${v.nums.join(";")}|${v.claim}|${v.k}`,
  features: (v) => ({ claim: v.claim, numbers: v.op === "diff" && !v.words ? "given" : v.nums.some(([p]) => p === 1) ? "integers" : v.nums.every(([p, q]) => p === 2 && q % 2 === 1) ? "odd" : v.nums.every(([p]) => p === 2) ? "even" : "multiples" }),
  card(v, template) {
    const help = helpOf(template);
    const p = proofPoly(v);
    const form = proofForm(p, v.claim, v.k)!;
    const [c1, c2] = conclusion(v, p);
    const items: Item[] = [text(statement(v, formOf(template) === "part"))];
    const ending = [longLine(c1), longLine(c2)];
    const factored = m(factorText(p, v.claim, v.k));
    const subject = `${SUBJECT[v.op][0].toUpperCase()}${SUBJECT[v.op].slice(1)}`;
    // Five or more numbers: the first two, "…" and the last (n, n + 1, …, n + 6), as the booklet writes them.
    const ordered = [...v.nums].sort((a, b) => a[1] - b[1]).map(numText);
    const numbersText = m((ordered.length >= 5 ? [ordered[0], ordered[1], "…", ordered[ordered.length - 1]] : ordered).join(", "));
    const squaresText = (v.op === "diff" || v.op === "sumSquares" ? v.nums.filter((x) => !isMono(x)) : []).map((x) => `${m(squareText(x))} = ${m(polyText(sq(x), "n"))}`);
    if (help === "none") {
      // Model working on the answers copy only: the numbers (with "where n is an integer"), the squares, the value.
      const model = [...(v.words ? [`${v.nums.length === 1 ? "Number" : "Numbers"}: ${numbersText}, where *n* is an integer`] : []), ...squaresText, `${subject} = ${m(polyText(p, "n"))}`];
      items.push(modelSpace(v.op === "sum" ? 20 : v.words ? 26 : 30, model.join("\n")), longLine(factored, "="), ...ending);
      return card(items);
    }
    const full = help === "full";
    const value = line(m(polyText(p, "n")), `${subject} =`);
    // Neutral labels (review round 2): "First square =", never "(2n + 1)^2 =", which would give step 1 away.
    const ORD = ["First", "Second", "Third", "Fourth"];
    const bracketSquares = v.op === "diff" || v.op === "sumSquares"
      ? v.nums.flatMap((x, i) => (isMono(x) ? [] : [line(m(polyText(sq(x), "n")), `${ORD[i]} square =`)]))
      : [];
    // Step 3's line: full help gives the factor (= 3(____), = 2(____) + 1, = 8 × ____) and, when n(n + a) is what
    // shows it, a second "=" line for 4n(n + 1); frame gives only "=".
    const plus = plusText(v.claim).replace("-", "−").trim();
    const factorLines = !full
      ? [longLine(factored, "=")]
      : form.even
      ? [line(m(polyText(form.q, "n")), `= ${form.k0}(`, plus ? `) ${plus}` : ")"), longLine(factored, "=")]
      : monomial(form.q)
      ? [line(m(polyText(form.q, "n")), `= ${v.k} ×`, plus)]
      : [line(m(polyText(form.q, "n")), `= ${v.k}(`, plus ? `) ${plus}` : ")")];
    const split = v.claim !== "multiple";
    const stepThree = (v.claim === "multiple" ? "Take out the factor you need." : `Write it as ${form.k0} × an integer ${plus}.`) + (form.even ? " Then factorise the bracket." : "");
    if (v.words) {
      const numbers = longLine(numbersText, v.nums.length === 1 ? "Number:" : "Numbers:");
      const where = longLine(`${m("n")} is an integer`, "where");
      const g = full ? grids(v) : [];
      const n = grids(v).length;
      const roomForGrids = !full && n ? [working(n === 1 ? 14 : 22)] : [];
      if (full) items.push(step(1, "Write each number in algebra."));
      items.push(numbers, where);
      if (full) items.push(step(2, "Expand and simplify."));
      items.push(...g, ...roomForGrids, ...bracketSquares, working(8), value);
      if (full) items.push(step(3, stepThree));
      if (split) items.push(working(8));
      items.push(...factorLines);
      if (full) items.push(step(4, "Write a conclusion."));
      items.push(...ending);
      return card(fitItems(items));
    }
    // Level 4: the expression is given (A13.17 worked example "two squares").
    if (full) items.push(step(1, "Expand each square with a grid."), ...grids(v));
    else items.push(working(22));
    items.push(...bracketSquares);
    if (full) items.push(step(2, "Subtract all of the second square: keep its bracket."));
    items.push(working(10), value);
    if (full) items.push(step(3, stepThree));
    if (split) items.push(working(8));
    items.push(...factorLines);
    if (full) items.push(step(4, "Write a conclusion."));
    items.push(...ending);
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A13_PROOFS = [proofs] as unknown as QuestionFamily<never>[];
