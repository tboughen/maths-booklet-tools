/**
 * A13.04 families (Year 10, A13 Solving equations and inequalities, Foundation and Higher; engine-first, 14 Dec 2026).
 * Objective: "Factorise an expression involving the difference of two squares."
 *
 * - a13.04-expand-dots: expand and simplify (F + S)(F − S) to F² − S², on the school's grid (one bracket's terms down
 *   the left, the other's along the top; the two middle cells cancel).
 * - a13.04-factorise-dots: factorise F² − S² into (F + S)(F − S), on the factorising grid ("Fill the corners, split
 *   the middle term, read the brackets from the edges": the middle term is 0x, split as +ax and −ax).
 *
 * Levels climb inside A13.04 only: (x ± a), then a number in front of x, then the number first (25 − x²), then two
 * letters, then (factorise) a common factor taken out first. Kept off, as A13.03's spine sets out: non-monic
 * quadratics with a middle term (A13.11, A13.12) and solving (A14.03). No numerical shortcuts such as 51² − 49²: the
 * scheme's A13.04 wording is factorising expressions only.
 *
 * Card form (./a4-helpers.ts): question, help by the template's `help` ("full": the grid's edges printed when
 * expanding, its corners filled when factorising; "frame": an empty grid; "none": working space only), working space,
 * answer line; `form: "part"` prints only the expression. Letters italic, powers as ^2, a true minus.
 */
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { NB, a4Card, alg, answerLine, checkA4Template, exprText, formOf, gcd, helpOf, termText, text, working } from "./a4-helpers";

type Item = Card["items"][number];
type Cell = { text: string; state: "supplied" | "hidden" };

export type DotsValues = {
  /** A common factor taken out first (factorise level 5), else 1. */
  k: number;
  /** The letter term's coefficient and letter: p·u. */
  p: number;
  u: string;
  /** The other term: q, or q·w when w is a second letter. */
  q: number;
  w: string;
  /** The number (q) is the first square: q² − p²u² (level 3). */
  numberFirst: boolean;
  /** Expanding: the (+) bracket comes first. Factorising always answers (F + S)(F − S). */
  plusFirst: boolean;
};

type Term = { c: number; v: string };

const LETTERS = ["x", "y", "a", "b", "c", "d", "h", "k", "m", "n", "p", "t", "w", "z"] as const;
const PAIRS: readonly [string, string][] = [["x", "y"], ["a", "b"], ["m", "n"], ["p", "q"], ["c", "d"], ["s", "t"]];
/** Factorise level 5's common factors: never a square, so "fully" has one answer (4x² − 36 is not 2x squared twice). */
const FACTORS = [2, 3, 5, 6, 7, 10] as const;

const pickLetter = (r: Random) => (r.chance(0.55) ? "x" : r.pick(LETTERS));
const sq = (v: string) => (v ? `${v}^2` : "");
/** The first square's term and the second's, in the order the expression writes them. */
function terms(v: DotsValues): [Term, Term] {
  const letter: Term = { c: v.p, v: v.u }, other: Term = { c: v.q, v: v.w };
  return v.numberFirst ? [other, letter] : [letter, other];
}
/** A term written alone: 3x, x, 7, xy. */
const alone = (t: Term) => termText(t.c, t.v, true);
/** A term with its sign always shown, as grid edges and cells write it: +5, −3x. */
const signedCell = (c: number, v: string) => (c < 0 ? "-" : "+") + termText(Math.abs(c), v, true);
/** A product of two terms (coefficients multiplied, letters in alphabetical order, squared when the same): the two
 * middle cells read +5xy and −5xy, never −5yx, so pupils see them cancel. */
function times(a: Term, b: Term): Term {
  return { c: a.c * b.c, v: monomial(a.v + b.v) };
}
const bracket = (F: Term, S: Term, sign: 1 | -1) => `(${alone(F)} ${sign > 0 ? "+" : "-"} ${alone(S)})`;
/** The expanded form F² − S² from the squares (the answer's way). */
const difference = (F: Term, S: Term) => exprText([{ c: F.c * F.c, v: sq(F.v) }, { c: -(S.c * S.c), v: sq(S.v) }]);

/** A grid cell as a4.03's grid writes it: padded, letters italic, true minus. */
const gridCell = (s: string) => `${NB.repeat(3)}${alg(s)}${NB.repeat(3)}`;
const cell = (s: string, shown: boolean): Cell => ({ text: gridCell(s), state: shown ? "supplied" : "hidden" });
const table = (rows: Cell[][]): Item => ({ type: "table", rows }) as unknown as Item;

/**
 * The 2 by 2 grid for (F + s1·S)(F + s2·S): the first bracket down the left, the second along the top.
 * `edges` prints the brackets' terms; `corners` prints the top-left and bottom-right cells.
 */
function grid(F: Term, S: Term, s1: 1 | -1, s2: 1 | -1, edges: boolean, corners: boolean): Item {
  const left: Term[] = [F, { c: s1 * S.c, v: S.v }], top: Term[] = [F, { c: s2 * S.c, v: S.v }];
  const edge = (t: Term, i: number) => (i === 0 ? alone(t) : signedCell(t.c, t.v));
  const inCell = (a: Term, b: Term, first: boolean) => { const t = times(a, b); return first ? alone(t) : signedCell(t.c, t.v); };
  return table([
    [{ text: "×", state: "supplied" }, ...top.map((t, j) => cell(edge(t, j), edges))],
    ...left.map((l, i) => [cell(edge(l, i), edges), ...top.map((t, j) => cell(inCell(l, t, i === 0 && j === 0), corners && i === j))]),
  ]);
}

/* ---------- the second way: multiply out the brackets term by term and collect ---------- */

/** A monomial's letters in a fixed order, so like terms meet: "yx" and "xy" are the same. */
function monomial(v: string): string {
  const powers = new Map<string, number>();
  for (const m of v.matchAll(/([a-z])(?:\^(\d+))?/g)) powers.set(m[1], (powers.get(m[1]) ?? 0) + Number(m[2] ?? 1));
  return [...powers.keys()].sort().map((l) => (powers.get(l) === 1 ? l : `${l}^${powers.get(l)}`)).join("");
}
/** (a)(b) multiplied term by term, like terms collected in the order they first appear. */
function multiply(a: readonly Term[], b: readonly Term[]): Term[] {
  const out: Term[] = [];
  for (const x of a) for (const y of b) {
    const v = monomial(x.v + y.v), c = x.c * y.c;
    const same = out.find((t) => t.v === v);
    if (same) same.c += c; else out.push({ c, v });
  }
  return out.filter((t) => t.c !== 0);
}
/** The square root of a whole number by trying 1, 2, 3 ... (never Math.sqrt), or 0 when it is not a square. */
function rootByTrial(n: number): number {
  for (let r = 1; r * r <= n; r++) if (r * r === n) return r;
  return 0;
}
/** "x^2" -> "x", "x^2y^2" -> "xy", "" -> "": the letters' square root, or null when a power is odd. */
function letterRoot(v: string): string | null {
  let out = "";
  for (const m of v.matchAll(/([a-z])(?:\^(\d+))?/g)) {
    const n = Number(m[2] ?? 1);
    if (n % 2) return null;
    out += n === 2 ? m[1] : `${m[1]}^${n / 2}`;
  }
  return out;
}

/* ---------- shared ---------- */

/** The level's values: draws only, problems() keeps the rules. */
function drawDots(r: Random, level: number, factorising: boolean): DotsValues {
  const base = { k: 1, numberFirst: false, plusFirst: factorising ? true : r.chance(0.6), w: "" };
  if (level === 1) return { ...base, p: 1, u: pickLetter(r), q: r.int(1, factorising ? 15 : 12) };
  if (level === 2) return { ...base, p: r.int(2, 6), u: pickLetter(r), q: r.int(1, 11) };
  if (level === 3) return { ...base, numberFirst: true, p: r.chance(0.5) ? 1 : r.int(2, 5), u: pickLetter(r), q: r.int(1, 12) };
  if (level === 4) {
    const [u, w] = r.pick(PAIRS);
    return { ...base, p: r.chance(0.3) ? 1 : r.int(1, 6), u, q: r.chance(0.3) ? 1 : r.int(1, 7), w };
  }
  return { ...base, k: r.pick(FACTORS), p: r.chance(0.7) ? 1 : r.int(2, 3), u: pickLetter(r), q: r.chance(0.06) ? 1 : r.int(2, 10) };
}

function dotsProblems(v: DotsValues, level: number, factorising: boolean): string[] {
  const out: string[] = [];
  if (gcd(v.p, v.q) !== 1) out.push("The two terms have no common factor (it would be taken out first, or is level 5's).");
  if (!v.u || v.u === v.w) out.push("The letter term has its own letter.");
  if (factorising && !v.plusFirst) out.push("A factorised answer is written (F + S)(F − S).");
  if (level !== 5 && v.k !== 1) out.push("Only level 5 takes out a common factor.");
  if (level === 1 && (v.p !== 1 || v.w || v.numberFirst || v.q < 1 || v.q > (factorising ? 15 : 12))) out.push("Level 1 is x² − a², a from 1 to 12 (15 when factorising).");
  if (level === 2 && (v.p < 2 || v.p > 6 || v.w || v.numberFirst || v.q < 1 || v.q > 11)) out.push("Level 2 has 2 to 6 in front of the letter and a number 1 to 11.");
  if (level === 3 && (!v.numberFirst || v.w || v.p > 5 || v.q < 2 || v.q > 12)) out.push("Level 3 starts with a square number 4 to 144.");
  if (level === 4 && (!v.w || v.numberFirst || v.p > 6 || v.q > 7)) out.push("Level 4 has two letters, coefficients up to 6 and 7.");
  if (level === 5) {
    if (!factorising) out.push("Expanding has no level 5.");
    if (!FACTORS.includes(v.k as (typeof FACTORS)[number])) out.push("Level 5's common factor is 2, 3, 5, 6, 7 or 10.");
    if (v.w || v.numberFirst || v.p > 3) out.push("Level 5's bracket is x² − a² or 4x² or 9x² less a number.");
    if (v.k * v.q * v.q > 200 || v.k * v.p * v.p > 90) out.push("Level 5's numbers stay at most 200.");
  }
  if (v.numberFirst && v.q === 1) out.push("The first square number is at least 4.");
  return out;
}

const dotsKey = (v: DotsValues) => `${v.k}|${v.p}${v.numberFirst ? "N" : ""}|${v.q}${v.w ? "B" : ""}|${v.plusFirst ? "+" : "-"}`;

/* ---------- a13.04-expand-dots ---------- */

export const expandDots: QuestionFamily<DotsValues> = {
  id: "a13.04-expand-dots",
  version: 1,
  objective: "A13.04",
  title: "Expand (x + a)(x − a): the difference of two squares",
  levels: [
    { level: 1, name: "(x + a)(x − a)", adds: "One letter and a number, either bracket first: (x + 5)(x − 5) = x^2 − 25; the middle terms cancel." },
    { level: 2, name: "A number in front of x", adds: "(3x + 2)(3x − 2) = 9x^2 − 4: the coefficient is squared too." },
    { level: 3, name: "The number first", adds: "(5 + x)(5 − x) = 25 − x^2: the number's square comes first and the letter's is taken away." },
    { level: 4, name: "Two letters", adds: "(2x + 3y)(2x − 3y) = 4x^2 − 9y^2." },
  ],

  draw: (r, level) => drawDots(r, level, false),
  problems: (v, level) => dotsProblems(v, level, false),

  answer(v) {
    const [F, S] = terms(v);
    return alg(difference(F, S));
  },

  check(v) {
    const [F, S] = terms(v);
    const neg = { c: -S.c, v: S.v };
    const [a, b] = v.plusFirst ? [[F, S], [F, neg]] : [[F, neg], [F, S]];
    return alg(exprText(multiply(a, b)));
  },

  key: dotsKey,

  features(v) {
    return { letter: v.u === "x" ? "x" : "other", first: v.plusFirst ? "plus" : "minus", p: v.p === 1 ? "1" : "more", q: v.q === 1 ? "1" : v.q > 9 ? "10 or more" : "2 to 9" };
  },

  card(v, template) {
    const help = helpOf(template);
    const [F, S] = terms(v);
    const s1 = v.plusFirst ? 1 : -1;
    const expr = alg(bracket(F, S, s1) + bracket(F, S, s1 > 0 ? -1 : 1));
    const items: Item[] = [formOf(template) === "part" ? text(expr) : text(`Expand and simplify ${expr}`)];
    if (help !== "none") items.push(grid(F, S, s1, s1 > 0 ? -1 : 1, help === "full", false));
    items.push(working(help === "none" ? 30 : 14), answerLine(this.answer(v)));
    return a4Card(items);
  },

  checkTemplate: checkA4Template,
};

/* ---------- a13.04-factorise-dots ---------- */

export const factoriseDots: QuestionFamily<DotsValues> = {
  id: "a13.04-factorise-dots",
  version: 1,
  objective: "A13.04",
  title: "Factorise the difference of two squares",
  levels: [
    { level: 1, name: "x^2 − a^2", adds: "A letter squared less a square number: x^2 − 49 = (x + 7)(x − 7)." },
    { level: 2, name: "A number in front of x^2", adds: "9x^2 − 25 = (3x + 5)(3x − 5): both numbers are square." },
    { level: 3, name: "The number first", adds: "36 − x^2 = (6 + x)(6 − x) and 25 − 4x^2." },
    { level: 4, name: "Two letters", adds: "x^2 − y^2 and 4x^2 − 25y^2." },
    { level: 5, name: "Common factor first", adds: "Factorise fully: 2x^2 − 50 = 2(x + 5)(x − 5), the common factor taken out before the brackets." },
  ],

  draw: (r, level) => drawDots(r, level, true),
  problems: (v, level) => dotsProblems(v, level, true),

  answer(v) {
    const [F, S] = terms(v);
    return alg(`${v.k === 1 ? "" : v.k}${bracket(F, S, 1)}${bracket(F, S, -1)}`);
  },

  check(v) {
    // From the printed expression alone: the common factor by trial, each square's root by trial, then the brackets
    // multiplied out again to make sure they give back the expression.
    const [F, S] = terms(v);
    const expr: Term[] = [{ c: v.k * F.c * F.c, v: sq(F.v) }, { c: -v.k * S.c * S.c, v: sq(S.v) }];
    const sizes = expr.map((t) => Math.abs(t.c));
    let k = 1;
    for (let d = Math.min(...sizes); d > 1; d--) if (sizes.every((c) => c % d === 0) && rootByTrial(d) === 0) { k = d; break; }
    const roots = expr.map((t) => ({ c: rootByTrial(Math.abs(t.c) / k), v: letterRoot(t.v) }));
    if (roots.some((t) => !t.c || t.v === null)) return "not a difference of two squares";
    const [a, b] = roots as Term[];
    const back = multiply([a, b], [a, { c: -b.c, v: b.v }]).map((t) => ({ c: t.c * k, v: t.v }));
    if (back.length !== 2 || back.some((t, i) => t.c !== expr[i].c || t.v !== monomial(expr[i].v))) return "the brackets do not expand back";
    return alg(`${k === 1 ? "" : k}${bracket(a, b, 1)}${bracket(a, b, -1)}`);
  },

  key: dotsKey,

  features(v) {
    return { letter: v.u === "x" ? "x" : "other", p: v.p === 1 ? "1" : "more", q: v.q === 1 ? "1" : v.q > 9 ? "10 or more" : "2 to 9", k: v.k };
  },

  card(v, template, level) {
    const help = helpOf(template);
    const [F, S] = terms(v);
    const expr = alg(exprText([{ c: v.k * F.c * F.c, v: sq(F.v) }, { c: -v.k * S.c * S.c, v: sq(S.v) }]));
    const fully = (level ?? (v.k > 1 ? 5 : 1)) === 5;
    const items: Item[] = [formOf(template) === "part" ? text(expr) : text(`${fully ? "Factorise fully" : "Factorise"} ${expr}`)];
    if (help === "full" && v.k > 1) items.push(text("Take out the common factor first."));
    // The grid is for the bracket part; with a common factor its corners wait until that is taken out.
    if (help !== "none") items.push(grid(F, S, 1, -1, false, help === "full" && v.k === 1));
    items.push(working(help === "none" ? 30 : 14), answerLine(this.answer(v)));
    return a4Card(items);
  },

  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A13_DOTS = [expandDots, factoriseDots] as unknown as QuestionFamily<never>[];
