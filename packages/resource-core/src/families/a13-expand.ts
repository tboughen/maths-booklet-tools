/**
 * A13 families for expanding and factorising (Year 10, engine-first A13, 13 Dec 2026). Shared card form: A4's
 * (`help` full / frame / none, `form` card / part; ./a4-helpers.ts). Grids in x are drawn by the expanding and
 * factorising grid tool (algebra-grid); grids with other letters or surds are the school's plain grid table, as a4.03.
 *
 * a13.01-expand-factorise        A13.01 (review of A8) Expanding and factorising: single brackets, letter factors.
 * a13.03-quadratics              A13.03 (review of A8) Expand and factorise quadratics (x^2 + bx + c).
 * a13.04-difference-of-squares   A13.04 Factorise the difference of two squares.
 * a13.09-three-binomials         A13.09 Expand the product of three binomials.
 * a13.10-surd-brackets           A13.10 Expand the product of two binomials involving surds.
 * a13.11-factorise-prime-a       A13.11 Factorise ax^2 + bx + c, a prime.
 * a13.12-factorise-composite-a   A13.12 Factorise ax^2 + bx + c, a composite.
 * a13.13-common-bracket          A13.13 Factorise with a bracket as the common factor, four terms by the grid method.
 *
 * Every answer is checked a second way: the printed answer is worked out at test values (a4-formulae `evaluate`) and
 * must equal the printed question there; a factorised answer must also leave no common factor in any bracket.
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import { answerLine, checkA4Template, formOf, helpOf, text, working, type Help } from "./a4-helpers";
import { card } from "./gm8-helpers";
import { evaluate } from "./a4-formulae";
import {
  NB, agreesAt, agreesWith, at, exprText, factorText, gcd, gcdAll, given, grid, gridCell, gridTerm, hidden, lin, m, mul, polyText, table, termText,
  type GridCell, type Poly,
} from "./a13-helpers";

type Item = Card["items"][number];
const ask = (template: Card | undefined, instruction: string, expression: string): Item =>
  text(formOf(template) === "part" ? expression : `${instruction} ${expression}`);
const ans = (answer: string, prefix = ""): Item => answerLine(answer, "", prefix);
const show = (value: string, on: boolean): GridCell => ({ value, show: on });
const nz = (r: Random, lo: number, hi: number) => (r.chance(0.5) ? 1 : -1) * r.int(lo, hi);
/** Letters for expressions: none read as numbers or as each other. */
const LETTERS = ["x", "y", "a", "b", "n", "p", "t", "m", "k", "w"] as const;
const lettersOk = (ls: string[]) => ls.every((l) => (LETTERS as readonly string[]).includes(l)) && new Set(ls).size === ls.length;
/** An empty bracket to write a two-term factor in: about 19 mm inside at body size (sign-off 13 Dec 2026). */
const EMPTY = `(${NB.repeat(17)})`;

/* =================================================================================================================
 * a13.01-expand-factorise
 * ================================================================================================================= */

export type ExpandFactoriseValues = {
  kind: "number" | "letter" | "simplify" | "factor" | "fully";
  x: string;
  /** number / letter: k(ax + b) or kx(ax + b). simplify: k(ax + b) ± j(cx + d) (j signed). factor / fully: g·x^e(ax + b). */
  k: number; a: number; b: number;
  j: number; c: number; d: number;
};
const EF_KIND: Record<number, ExpandFactoriseValues["kind"]> = { 1: "number", 2: "letter", 3: "simplify", 4: "factor", 5: "fully" };

/** The expression a question shows, as a polynomial in x. */
function efPoly(v: ExpandFactoriseValues): Poly {
  switch (v.kind) {
    case "number": return [v.k * v.b, v.k * v.a];
    case "letter": return [0, v.k * v.b, v.k * v.a];
    case "simplify": return [v.k * v.b + v.j * v.d, v.k * v.a + v.j * v.c];
    case "factor": case "fully": return [0, v.k * v.b, v.k * v.a];
  }
}
function efQuestion(v: ExpandFactoriseValues): string {
  const x = v.x, br = (a: number, b: number) => `(${exprText([{ c: a, v: x }, { c: b, v: "" }])})`;
  switch (v.kind) {
    case "number": return `${v.k}${br(v.a, v.b)}`;
    case "letter": return `${v.k === 1 ? "" : v.k}${x}${br(v.a, v.b)}`;
    case "simplify": return `${v.k}${br(v.a, v.b)} ${v.j < 0 ? "-" : "+"} ${Math.abs(v.j)}${br(v.c, v.d)}`;
    default: return polyText(efPoly(v), x);
  }
}
function efAnswer(v: ExpandFactoriseValues): string {
  if (v.kind === "factor" || v.kind === "fully") {
    const p = efPoly(v), g = gcd(p[1], p[2]);
    const outside = `${g === 1 ? "" : g}${v.x}`;
    return `${outside}(${exprText([{ c: p[2] / g, v: v.x }, { c: p[1] / g, v: "" }])})`;
  }
  return polyText(efPoly(v), v.x);
}

export const expandFactorise: QuestionFamily<ExpandFactoriseValues> = {
  id: "a13.01-expand-factorise",
  version: 1,
  objective: "A13.01",
  title: "Expand and factorise: single brackets",
  levels: [
    { level: 1, name: "Expand a number times a bracket", adds: "A number times a bracket: 4(3x − 5) = 12x − 20." },
    { level: 2, name: "A letter outside the bracket", adds: "A letter term times a bracket, so a square appears: 3x(2x + 5) = 6x^2 + 15x." },
    { level: 3, name: "Expand and simplify", adds: "Two brackets expanded, then like terms collected; a subtracted bracket changes both signs: 3(x + 4) − 2(x − 5)." },
    { level: 4, name: "Factorise: a letter in common", adds: "The common factor is the letter: x^2 + 7x = x(x + 7), 3x^2 − 5x = x(3x − 5)." },
    { level: 5, name: "Factorise fully", adds: "A number and the letter in common: 6x^2 − 9x = 3x(2x − 3)." },
  ],
  draw(r, level) {
    const kind = EF_KIND[level];
    const x = r.pick(LETTERS);
    const v: ExpandFactoriseValues = { kind, x, k: 1, a: 1, b: 1, j: 0, c: 0, d: 0 };
    if (kind === "number") { v.k = r.int(2, 9); v.a = r.int(1, 6); v.b = nz(r, 1, 9); }
    if (kind === "letter") { v.k = r.int(1, 5); v.a = r.int(1, 6); v.b = nz(r, 1, 9); }
    if (kind === "simplify") { v.k = r.int(2, 6); v.a = r.int(1, 5); v.b = nz(r, 1, 9); v.j = nz(r, 2, 6); v.c = r.int(1, 5); v.d = nz(r, 1, 9); }
    if (kind === "factor") { v.k = 1; v.a = r.chance(0.5) ? 1 : r.int(2, 9); v.b = nz(r, 1, 12); }
    if (kind === "fully") { v.k = r.int(2, 8); v.a = r.int(1, 6); v.b = nz(r, 1, 9); }
    return v;
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.kind !== EF_KIND[level]) out.push(`Level ${level} is ${EF_KIND[level]}.`);
    if (!lettersOk([v.x])) out.push("A letter from the list.");
    const p = efPoly(v);
    if (v.kind === "simplify") {
      if (p[0] === 0 || p[1] === 0) out.push("Neither collected term is 0.");
      if (p[1] < 0) out.push("The answer starts with a positive letter term.");
      if (v.a === v.c && v.b === v.d) out.push("Two different brackets.");
    }
    if (v.kind === "factor" || v.kind === "fully") {
      const g = gcd(p[1], p[2]);
      if (v.kind === "factor" && g !== 1) out.push("Level 4's numbers have no common factor: only the letter comes out.");
      if (v.kind === "fully" && gcd(v.a, v.b) !== 1) out.push("The planned factor is the highest common factor.");
      if (v.kind === "fully" && v.k < 2) out.push("Level 5 takes out a number too.");
    }
    if (p.some((c) => Math.abs(c) > 60)) out.push("Every number is at most 60.");
    return out;
  },
  answer: (v) => m(efAnswer(v)),
  check(v) {
    // Second way: the printed answer worked out at test values equals the printed question there; a factorised answer
    // keeps no common factor inside its bracket.
    const ansText = efAnswer(v);
    if (!agreesAt(ansText, v.x, (x) => evaluateQuestion(efQuestion(v), v.x, x))) return "does not equal the question";
    if (v.kind === "factor" || v.kind === "fully") {
      const inner = ansText.slice(ansText.indexOf("(") + 1, -1);
      const nums = inner.match(/\d+/g)?.map(Number) ?? [1];
      const xs = inner.split(/ [+-] /);
      if (gcdAll(nums.length === 1 ? [...nums, 1] : nums) !== 1 || xs.every((t) => t.includes(v.x))) return "not fully factorised";
    }
    return m(ansText);
  },
  key: (v) => `${v.kind}|${v.k}|${v.a}|${v.b}|${v.j}|${v.c}|${v.d}`,
  features: (v) => ({ kind: v.kind, minus: efQuestion(v).includes("-") ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template);
    const factor = v.kind === "factor" || v.kind === "fully";
    const instruction = v.kind === "number" || v.kind === "letter" ? "Expand" : v.kind === "simplify" ? "Expand and simplify" : v.kind === "factor" ? "Factorise" : "Factorise fully";
    const items: Item[] = [ask(template, instruction, m(efQuestion(v)))];
    if (help !== "none") items.push(...efGrids(v, help));
    items.push(working(factor ? 8 : 10), ans(m(efAnswer(v))));
    return card(items);
  },
  checkTemplate: checkA4Template,
};
/** The school's grid (a plain table): a multiplier row and the bracket's terms. */
function efGrids(v: ExpandFactoriseValues, help: Help): Item[] {
  const x = v.x;
  const head = (s: string) => (help === "full" ? given(gridCell(s)) : hidden(gridCell(s)));
  /** k·L times (ax + b), k signed; L is "" or the letter. */
  const one = (k: number, L: string, a: number, b: number): Item => {
    const outside = termText(k, L, true);
    const products = [termText(k * a, L ? `${x}^2` : x, true), termText(k * b, L, false)];
    return table([[given("×"), head(termText(a, x, true)), head(termText(b, "", false))], [head(outside), ...products.map((t) => hidden(gridCell(t)))]]);
  };
  if (v.kind === "number") return [one(v.k, "", v.a, v.b)];
  if (v.kind === "letter") return [one(v.k, x, v.a, v.b)];
  if (v.kind === "simplify") return [one(v.k, "", v.a, v.b), one(v.j, "", v.c, v.d)];
  // Factorising: the expression's terms in the cells; the common factor and the bracket's terms for the pupil at every
  // help level (finding the common factor is the skill levels 4 and 5 practise; sign-off 13 Dec 2026).
  const p = efPoly(v), g = gcd(p[1], p[2]);
  const hcf = `${g === 1 ? "" : g}${x}`;
  const inside = [termText(p[2] / g, x, true), termText(p[1] / g, "", false)];
  const outside = [termText(p[2], `${x}^2`, true), termText(p[1], x, false)];
  return [table([[given("×"), ...inside.map((t) => hidden(gridCell(t)))], [hidden(gridCell(hcf)), ...outside.map((t) => given(gridCell(t)))]])];
}
/** A printed question worked out at a value of its letter (podium order). */
const evaluateQuestion = (q: string, letter: string, x: number) => evalAt(q, { [letter]: x });
const evalAt = (s: string, vars: Record<string, number>) => evaluate(s.replace(/²/g, "^2").replace(/³/g, "^3"), vars);

/* =================================================================================================================
 * a13.03-quadratics
 * ================================================================================================================= */

export type QuadValues = { mode: "expand" | "square" | "factor"; a: number; b: number };
const QUAD_MODE: Record<number, QuadValues["mode"]> = { 1: "expand", 2: "expand", 3: "square", 4: "factor", 5: "factor" };
const quadPoly = (v: QuadValues): Poly => mul(lin(1, v.a), lin(1, v.b));
const ordered = (a: number, b: number) => (a <= b ? [a, b] : [b, a]);
function quadQuestion(v: QuadValues): string {
  if (v.mode === "square") return `${factorText(1, v.a)}^2`;
  if (v.mode === "expand") return `${factorText(1, v.a)}${factorText(1, v.b)}`;
  return polyText(quadPoly(v));
}
function quadAnswer(v: QuadValues): string {
  if (v.mode !== "factor") return polyText(quadPoly(v));
  const [p, q] = ordered(v.a, v.b);
  return `${factorText(1, p)}${factorText(1, q)}`;
}
/** The grid for (x + a)(x + b): headings x, a on the top and x, b down the side. */
function quadGrid(top: [number, number][], left: [number, number][], which: (r: number, c: number) => boolean, headings: boolean, leftHeadings = headings): Item {
  const cell = (c: number, p: number, first: boolean) => gridTerm(c, p, first);
  return grid(
    top.map(([c, p], i) => show(cell(c, p, i === 0), headings)),
    left.map(([c, p], i) => show(cell(c, p, i === 0), leftHeadings)),
    left.map(([lc, lp], r) => top.map(([tc, tp], c) => show(cell(lc * tc, lp + tp, r === 0 && c === 0), which(r, c)))),
  );
}

export const quadratics: QuestionFamily<QuadValues> = {
  id: "a13.03-quadratics",
  version: 1,
  objective: "A13.03",
  title: "Expand and factorise quadratics",
  levels: [
    { level: 1, name: "Expand: both numbers added", adds: "Expand and simplify (x + a)(x + b) with the grid: (x + 3)(x + 5) = x^2 + 8x + 15." },
    { level: 2, name: "Expand: negative numbers", adds: "One or both numbers negative: (x + 2)(x − 7) = x^2 − 5x − 14." },
    { level: 3, name: "Expand a square", adds: "A bracket squared is the bracket times itself: (x − 4)^2 = x^2 − 8x + 16." },
    { level: 4, name: "Factorise: all added", adds: "Factorise x^2 + bx + c with b and c positive: x^2 + 7x + 12 = (x + 3)(x + 4)." },
    { level: 5, name: "Factorise: negative numbers", adds: "b or c negative, so a factor pair has a negative number: x^2 − 2x − 15 = (x − 5)(x + 3)." },
  ],
  draw(r, level) {
    const mode = QUAD_MODE[level];
    if (mode === "square") { const a = nz(r, 1, 12); return { mode, a, b: a }; }
    if (level === 1 || level === 4) return { mode, a: r.int(1, 9), b: r.int(1, 10) };
    return { mode, a: nz(r, 1, 9), b: nz(r, 1, 10) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.mode !== QUAD_MODE[level]) out.push(`Level ${level} is ${QUAD_MODE[level]}.`);
    if (v.a === 0 || v.b === 0) out.push("No zero in a bracket.");
    if (v.a + v.b === 0) out.push("No zero middle term (that is a difference of two squares, A13.04).");
    if ((level === 1 || level === 4) && (v.a < 0 || v.b < 0)) out.push(`Level ${level} adds both numbers.`);
    if ((level === 2 || level === 5) && v.a > 0 && v.b > 0) out.push(`Level ${level} has a negative number.`);
    if (level === 3 && v.a !== v.b) out.push("Level 3 squares one bracket.");
    if (level !== 3 && v.a === v.b) out.push("A repeated bracket is level 3's.");
    if (Math.abs(v.a * v.b) > (v.mode === "square" ? 144 : 90)) out.push("The number term is at most 90 (144 for a square).");
    return out;
  },
  answer: (v) => m(quadAnswer(v)),
  // Second way: the printed answer worked out at test values equals (x + a)(x + b) there.
  check: (v) => (agreesAt(quadAnswer(v), "x", (x) => at(quadPoly(v), x)) && agreesAt(quadQuestion(v), "x", (x) => evalAt(quadAnswer(v), { x })) ? m(quadAnswer(v)) : "does not equal the question"),
  key: (v) => `${v.mode}|${ordered(v.a, v.b).join(",")}`,
  features: (v) => ({ mode: v.mode, signs: v.a > 0 && v.b > 0 ? "both +" : v.a < 0 && v.b < 0 ? "both −" : "mixed" }),
  card(v, template) {
    const help = helpOf(template);
    const instruction = v.mode === "factor" ? "Factorise" : "Expand and simplify";
    const items: Item[] = [ask(template, instruction, m(quadQuestion(v)))];
    if (help !== "none") {
      const [p, q] = v.mode === "factor" ? ordered(v.a, v.b) : [v.b, v.a];
      const top: [number, number][] = [[1, 1], [p, 0]], left: [number, number][] = [[1, 1], [q, 0]];
      // Expanding: the headings are the brackets (given in full help). Factorising: the corners x^2 and c (full help).
      const corner = (r: number, c: number) => v.mode === "factor" && help === "full" && r === c;
      items.push(quadGrid(top, left, corner, v.mode !== "factor" && help === "full"));
    }
    items.push(working(8), ans(m(quadAnswer(v))));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a13.04-difference-of-squares
 * ================================================================================================================= */

/** g(pX + qY)(pX − qY); Y "" for a number. `numberFirst`: q^2 − p^2X^2 printed number first, (q + pX)(q − pX). */
export type DotsValues = { g: number; p: number; q: number; X: string; Y: string; numberFirst: boolean };
const sqTerm = (c: number, L: string) => (L ? `${c === 1 ? "" : c}${L}^2` : String(c));
function dotsQuestion(v: DotsValues): string {
  const A = sqTerm(v.g * v.p * v.p, v.X), B = sqTerm(v.g * v.q * v.q, v.Y);
  return v.numberFirst ? `${B} - ${A}` : `${A} - ${B}`;
}
function dotsAnswer(v: DotsValues): string {
  const A = `${v.p === 1 ? "" : v.p}${v.X}`, B = v.Y ? `${v.q === 1 ? "" : v.q}${v.Y}` : String(v.q);
  const [s, t] = v.numberFirst ? [B, A] : [A, B];
  return `${v.g === 1 ? "" : v.g}(${s} + ${t})(${s} - ${t})`;
}

export const differenceOfSquares: QuestionFamily<DotsValues> = {
  id: "a13.04-difference-of-squares",
  version: 1,
  objective: "A13.04",
  title: "Factorise the difference of two squares",
  levels: [
    { level: 1, name: "x^2 minus a square number", adds: "x^2 − 25 = (x + 5)(x − 5): the two square roots, one bracket adds and one subtracts." },
    { level: 2, name: "A number in front of x^2", adds: "A square number times x^2, or the number first: 4x^2 − 9 = (2x + 3)(2x − 3), 36 − y^2." },
    { level: 3, name: "Two letters", adds: "Both terms have letters: x^2 − 16y^2 = (x + 4y)(x − 4y), 9a^2 − 4b^2." },
    { level: 4, name: "A common factor first", adds: "Take out the common factor, then factorise the difference of two squares: 3x^2 − 48 = 3(x + 4)(x − 4)." },
  ],
  draw(r, level) {
    const [X, Y] = r.shuffle(LETTERS);
    if (level === 1) return { g: 1, p: 1, q: r.int(1, 12), X, Y: "", numberFirst: false };
    if (level === 2) {
      if (r.chance(0.3)) return { g: 1, p: 1, q: r.int(2, 12), X, Y: "", numberFirst: true };
      return { g: 1, p: r.int(2, 6), q: r.int(1, 11), X, Y: "", numberFirst: false };
    }
    if (level === 3) return { g: 1, p: r.int(1, 5), q: r.int(1, 6), X: X < Y ? X : Y, Y: X < Y ? Y : X, numberFirst: false };
    return { g: r.pick([2, 3, 5, 2, 3, 4, 5, 6, 7]), p: r.chance(0.7) ? 1 : r.int(2, 3), q: r.int(1, 7), X, Y: "", numberFirst: false };
  },
  problems(v, level) {
    const out: string[] = [];
    if (!lettersOk(v.Y ? [v.X, v.Y] : [v.X])) out.push("Letters from the list, different.");
    if (gcd(v.p, v.q) !== 1) out.push("The two square roots share no factor (that would be level 4's common factor).");
    if (level === 1 && (v.p !== 1 || v.g !== 1 || v.Y || v.numberFirst)) out.push("Level 1 is x^2 minus a square number.");
    if (level === 2 && (v.g !== 1 || v.Y || (v.p === 1 && !v.numberFirst))) out.push("Level 2 has a number in front of x^2, or the number first.");
    if (level === 3 && (!v.Y || v.g !== 1)) out.push("Level 3 has two letters.");
    if (level === 4 && (v.g < 2 || v.Y)) out.push("Level 4 takes out a common factor.");
    if (level === 4 && [4, 9].includes(v.g) && v.p === 1) out.push("A square common factor would hide inside the square.");
    if (v.g * v.q * v.q > 200 || v.g * v.p * v.p > 50) out.push("Numbers stay at 200 or less.");
    return out;
  },
  answer: (v) => m(dotsAnswer(v)),
  check(v) {
    // Second way: the answer at test values equals the question; and each bracket's numbers share no factor.
    const sets = [{ [v.X]: 2.5, [v.Y || "z"]: 1.3 }, { [v.X]: -3.7, [v.Y || "z"]: 4.1 }, { [v.X]: 7.3, [v.Y || "z"]: -2.9 }];
    return agreesWith(dotsAnswer(v), sets, (vars) => evalAt(dotsQuestion(v), vars)) && gcd(v.p, v.q) === 1 ? m(dotsAnswer(v)) : "does not equal the question";
  },
  key: (v) => `${v.g}|${v.p}|${v.q}|${v.Y ? "two" : "one"}|${v.numberFirst ? 1 : 0}`,
  features: (v) => ({ form: v.Y ? "two letters" : v.numberFirst ? "number first" : v.g > 1 ? "common factor" : v.p > 1 ? "number in front" : "x^2 − n" }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [ask(template, v.g > 1 ? "Factorise fully" : "Factorise", m(dotsQuestion(v)))];
    if (help !== "none") {
      // Full: the frame with the first term of each bracket written; frame: the empty brackets.
      const A = `${v.p === 1 ? "" : v.p}${v.X}`;
      const first = v.numberFirst ? String(v.q) : A;
      const g = v.g > 1 ? (help === "full" ? String(v.g) : NB.repeat(4)) : "";
      items.push(text(help === "full" ? `${g}(${m(first)} +${NB.repeat(6)})(${m(first)} ${"−"}${NB.repeat(6)})` : `${g}${EMPTY}${EMPTY}`));
    }
    items.push(working(8), ans(m(dotsAnswer(v))));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a13.09-three-binomials
 * ================================================================================================================= */

/** (px + a)(x + b)(x + c). */
export type ThreeValues = { p: number; a: number; b: number; c: number; squared: boolean };
const threePoly = (v: ThreeValues) => mul(mul(lin(v.p, v.a), lin(1, v.b)), lin(1, v.c));
function threeQuestion(v: ThreeValues): string {
  if (v.squared) return `${factorText(1, v.a)}^2${factorText(1, v.c)}`;
  return `${factorText(v.p, v.a)}${factorText(1, v.b)}${factorText(1, v.c)}`;
}

export const threeBinomials: QuestionFamily<ThreeValues> = {
  id: "a13.09-three-binomials",
  version: 1,
  objective: "A13.09",
  title: "Expand the product of three binomials",
  levels: [
    { level: 1, name: "All numbers added", adds: "Expand two brackets, then multiply by the third: (x + 1)(x + 2)(x + 4) = x^3 + 7x^2 + 14x + 8." },
    { level: 2, name: "Negative numbers", adds: "Some numbers negative: (x − 3)(x + 2)(x − 1)." },
    { level: 3, name: "A squared bracket", adds: "A bracket squared times another: (x + 3)^2(x − 2) is (x + 3)(x + 3)(x − 2)." },
    { level: 4, name: "A number in front of x", adds: "One bracket has 2x or 3x: (2x + 1)(x − 3)(x + 4), so the x^3 term is not 1x^3." },
  ],
  draw(r, level) {
    if (level === 1) return { p: 1, a: r.int(1, 6), b: r.int(1, 6), c: r.int(1, 7), squared: false };
    if (level === 2) return { p: 1, a: nz(r, 1, 6), b: nz(r, 1, 6), c: nz(r, 1, 7), squared: false };
    if (level === 3) { const a = nz(r, 1, 6); return { p: 1, a, b: a, c: nz(r, 1, 7), squared: true }; }
    return { p: r.pick([2, 3]), a: nz(r, 1, 5), b: nz(r, 1, 5), c: nz(r, 1, 6), squared: false };
  },
  problems(v, level) {
    const out: string[] = [];
    const negatives = [v.a, v.b, v.c].filter((n) => n < 0).length;
    if (level === 1 && negatives) out.push("Level 1 adds every number.");
    if (level > 1 && !negatives) out.push(`Level ${level} has a negative number.`);
    if (level === 3 !== v.squared) out.push("Only level 3 squares a bracket.");
    if (v.squared && v.a !== v.b) out.push("A squared bracket is one bracket twice.");
    if (v.squared && v.c === v.a) out.push("The third bracket differs from the squared one (not a cube).");
    if (gcd(v.p, v.a) !== 1) out.push("No bracket has a common factor of its own (2x + 2 is not exam style).");
    if (!v.squared && (v.a === v.b || v.b === v.c || (v.p === 1 && v.a === v.c))) out.push("Three different brackets (a square is level 3's).");
    if (level === 4 !== (v.p > 1)) out.push("Only level 4 has a number in front of x.");
    if (v.p === 1 && v.a + v.b === 0) out.push("The first two brackets' product has an x term.");
    const p = threePoly(v);
    if (p.length !== 4) out.push("A cubic.");
    if (p.slice(0, 3).filter((c) => c === 0).length > 1) out.push("At most one term collects to 0.");
    if (p.some((c) => Math.abs(c) > 120)) out.push("Every number is at most 120.");
    return out;
  },
  answer: (v) => m(polyText(threePoly(v))),
  check: (v) => (agreesAt(polyText(threePoly(v)), "x", (x) => evalAt(threeQuestion(v), { x })) ? m(polyText(threePoly(v))) : "does not equal the question"),
  key: (v) => `${v.p}|${v.p > 1 ? `${v.a}|${[v.b, v.c].sort((a, b) => a - b).join(",")}` : [v.a, v.b, v.c].sort((a, b) => a - b).join(",")}|${v.squared ? 1 : 0}`,
  features: (v) => ({ negatives: [v.a, v.b, v.c].filter((n) => n < 0).length, front: v.p }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [ask(template, "Expand and simplify", m(threeQuestion(v)))];
    if (help !== "none") {
      // Two grids: the first two brackets, then their product (top) times the third bracket (side).
      const full = help === "full";
      const first = mul(lin(v.p, v.a), lin(1, v.b));
      items.push(quadGrid([[v.p, 1], [v.a, 0]], [[1, 1], [v.b, 0]], () => false, full));
      const top: [number, number][] = [[first[2], 2], [first[1], 1], [first[0], 0]].filter(([c]) => c !== 0) as [number, number][];
      items.push(quadGrid(top, [[1, 1], [v.c, 0]], () => false, false, full));
    }
    items.push(working(8), ans(m(polyText(threePoly(v)))));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a13.10-surd-brackets
 * ================================================================================================================= */

/** (a + b√n)(c + d√n). */
export type SurdValues = { a: number; b: number; c: number; d: number; n: number; squared: boolean };
const SURDS = [2, 3, 5, 6, 7, 10, 11] as const;
const surdTerm = (b: number, n: number, first: boolean) => {
  const body = `${Math.abs(b) === 1 ? "" : Math.abs(b)}√${n}`;
  return first ? (b < 0 ? `-${body}` : body) : (b < 0 ? ` - ${body}` : ` + ${body}`);
};
const surdBracket = (a: number, b: number, n: number) => `(${a}${surdTerm(b, n, false)})`;
const surdResult = (v: SurdValues) => ({ p: v.a * v.c + v.b * v.d * v.n, q: v.a * v.d + v.b * v.c });
function surdAnswer(v: SurdValues): string {
  const { p, q } = surdResult(v);
  if (q === 0) return String(p);
  if (p === 0) return surdTerm(q, v.n, true);
  return `${p}${surdTerm(q, v.n, false)}`;
}
const surdQuestion = (v: SurdValues) => (v.squared ? `${surdBracket(v.a, v.b, v.n)}^2` : `${surdBracket(v.a, v.b, v.n)}${surdBracket(v.c, v.d, v.n)}`);
/** A surd expression as a decimal (√n -> Math.sqrt), the second method's way. */
const surdValue = (s: string) => evalAt(s.replace(/(\d*)√(\d+)/g, (_x, k: string, n: string) => `(${k || 1}×${Math.sqrt(Number(n))})`).replace(/\)\(/g, ")×("), {});

export const surdBrackets: QuestionFamily<SurdValues> = {
  id: "a13.10-surd-brackets",
  version: 1,
  objective: "A13.10",
  title: "Expand brackets with surds",
  levels: [
    { level: 1, name: "Both surds added", adds: "(3 + √5)(2 + √5) = 11 + 5√5: √5 × √5 = 5, then collect." },
    { level: 2, name: "A minus sign", adds: "One bracket subtracts the surd: (4 + √3)(1 − √3) = 1 − 3√3." },
    { level: 3, name: "A bracket squared", adds: "(5 − √2)^2 is (5 − √2)(5 − √2) = 27 − 10√2, not 25 + 2." },
    { level: 4, name: "A number times the surd", adds: "(2 + 3√5)(4 − √5): 3√5 × √5 = 15." },
    { level: 5, name: "The surds cancel", adds: "(a + √n)(a − √n) or (a + b√n)(a − b√n) gives a whole number: (6 + √7)(6 − √7) = 29." },
  ],
  draw(r, level) {
    const n = r.pick(SURDS);
    if (level === 1) return { a: r.int(1, 9), b: 1, c: r.int(1, 9), d: 1, n, squared: false };
    if (level === 2) { const minus = r.chance(0.5); return { a: r.int(1, 9), b: minus ? 1 : -1, c: r.int(1, 9), d: minus ? -1 : 1, n, squared: false }; }
    if (level === 3) { const b = r.chance(0.5) ? 1 : -1; const a = r.int(1, 9); return { a, b, c: a, d: b, n, squared: true }; }
    if (level === 4) return { a: r.int(1, 9), b: nz(r, 1, 4), c: r.int(1, 9), d: nz(r, 1, 4), n, squared: false };
    const a = r.int(1, 9), b = r.chance(0.5) ? 1 : r.int(2, 3);
    return { a, b, c: a, d: -b, n, squared: false };
  },
  problems(v, level) {
    const out: string[] = [];
    const { p, q } = surdResult(v);
    if (level === 1 && (v.b !== 1 || v.d !== 1)) out.push("Level 1 adds both surds.");
    if (level === 2 && v.b * v.d !== -1) out.push("Level 2 subtracts one surd.");
    if (level === 3 !== v.squared) out.push("Only level 3 squares a bracket.");
    if (level === 4 && Math.abs(v.b) === 1 && Math.abs(v.d) === 1) out.push("Level 4 has a number times a surd.");
    if (level === 5 && q !== 0) out.push("Level 5's surds cancel.");
    if (level < 5 && q === 0) out.push("Only level 5's surds cancel.");
    if (level !== 3 && level !== 5 && v.a === v.c && v.b === v.d) out.push("Two different brackets.");
    if (level < 5 && p === 0) out.push("The answer has a whole-number part.");
    if (Math.abs(p) > 150 || Math.abs(q) > 60) out.push("Numbers stay small.");
    return out;
  },
  answer: (v) => surdAnswer(v).replace(/-/g, "−"),
  check: (v) => (Math.abs(surdValue(surdAnswer(v)) - surdValue(surdQuestion(v))) < 1e-7 ? surdAnswer(v).replace(/-/g, "−") : "does not equal the question"),
  key: (v) => `${v.a}|${v.b}|${v.c}|${v.d}|${v.n}|${v.squared ? 1 : 0}`,
  features: (v) => ({ n: v.n, minus: v.b < 0 || v.d < 0 ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [ask(template, "Expand and simplify", surdQuestion(v).replace(/-/g, "−"))];
    if (help !== "none") {
      const full = help === "full";
      const cell = (s: string) => `${NB.repeat(2)}${s.replace(/ /g, "").replace(/-/g, "−").replace(/^\+/, "+")}${NB.repeat(2)}`;
      const head = (s: string) => (full ? given(cell(s)) : hidden(cell(s)));
      /** The product of x (a surd when xs) and y (a surd when ys), as a grid term. */
      const prod = (x: number, y: number, xs: boolean, ys: boolean, first: boolean) => {
        if (xs !== ys) return surdTerm(x * y, v.n, first).replace(/ /g, "");
        return termText(xs ? x * y * v.n : x * y, "", first).replace(/ /g, "");
      };
      const rows = [
        [given("×"), head(String(v.c)), head(surdTerm(v.d, v.n, false).trim().replace(/ /g, ""))],
        [head(String(v.a)), hidden(cell(prod(v.a, v.c, false, false, true))), hidden(cell(prod(v.a, v.d, false, true, false)))],
        [head(surdTerm(v.b, v.n, false).trim().replace(/ /g, "")), hidden(cell(prod(v.b, v.c, true, false, false))), hidden(cell(prod(v.b, v.d, true, true, false)))],
      ];
      items.push(table(rows));
    }
    items.push(working(8), ans(surdAnswer(v).replace(/-/g, "−")));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/* =================================================================================================================
 * a13.11-factorise-prime-a and a13.12-factorise-composite-a
 * ================================================================================================================= */

/** k(px + q)(rx + s), p ≥ r. */
export type NonMonicValues = { k: number; p: number; q: number; r: number; s: number };
const nmInner = (v: NonMonicValues) => mul(lin(v.p, v.q), lin(v.r, v.s));
const nmPoly = (v: NonMonicValues) => nmInner(v).map((c) => c * v.k);
function nmAnswer(v: NonMonicValues): string {
  const f = [[v.p, v.q], [v.r, v.s]].sort((x, y) => y[0] - x[0] || x[1] - y[1]);
  return `${v.k === 1 ? "" : v.k}${factorText(f[0][0], f[0][1])}${factorText(f[1][0], f[1][1])}`;
}
const signsOk = (v: NonMonicValues, level: number) => {
  const [, b, ] = nmInner(v), c = v.q * v.s;
  if (level === 1) return v.q > 0 && v.s > 0;
  if (level === 2) return c > 0 && b < 0;
  if (level === 3) return c < 0;
  return true;
};
/**
 * Level 2 (both brackets subtract) comes before level 3 (c negative: a pair with a difference, and which bracket takes
 * the minus) since the a13.11 sign-off of 13 Dec 2026; a13.12 swapped with it at its version 2.
 */
function nonMonic(id: string, objective: string, title: string, aValues: readonly number[], fourth: boolean, version: number): QuestionFamily<NonMonicValues> {
  const levels = [
    { level: 1, name: "All added", adds: "b and c positive: find the factor pair of a × c that adds to b, split the middle term, read the brackets from the grid." },
    { level: 2, name: "b negative, c positive", adds: "Both brackets subtract: 2x^2 − 11x + 5 = (2x − 1)(x − 5)." },
    { level: 3, name: "c negative", adds: "c is negative, so one bracket subtracts: 3x^2 + 5x − 2 = (3x − 1)(x + 2)." },
  ];
  if (fourth) levels.push({ level: 4, name: "A common factor first", adds: "Take out the common factor, then factorise the quadratic left: 12x^2 + 2x − 4 = 2(3x + 2)(2x − 1)." });
  return {
    id, version, objective, title, levels,
    draw(r, level) {
      const sign = () => (r.chance(0.5) ? 1 : -1);
      let k = 1, a: number;
      if (level === 4) { k = r.int(2, 5); a = r.pick([2, 3, 4, 5, 6]); } else a = r.pick(aValues);
      const pairs: [number, number][] = [];
      for (let p = a; p >= 1; p--) if (a % p === 0 && p >= a / p) pairs.push([p, a / p]);
      const [p, rr] = r.pick(pairs);
      let q = r.int(1, 9), s = r.int(1, 9);
      if (level === 3 || (level === 4 && r.chance(0.5))) { if (r.chance(0.5)) q = -q; else s = -s; }
      if (level === 2) { q = -q; s = -s; }
      if (level === 4 && r.chance(0.3)) { q *= sign(); }
      return { k, p, q, r: rr, s };
    },
    problems(v, level) {
      const out: string[] = [];
      const a = v.p * v.r;
      if (level < 4 && (!aValues.includes(a) || v.k !== 1)) out.push(`a is one of ${aValues.join(", ")}.`);
      if (level === 4 && (v.k < 2 || v.k * a > 24)) out.push("Level 4 takes out a number and leaves a quadratic.");
      if (gcd(v.p, v.q) !== 1 || gcd(v.r, v.s) !== 1) out.push("No bracket has a common factor of its own.");
      if (!signsOk(v, level)) out.push(`Level ${level}'s signs.`);
      const [c, b] = nmInner(v);
      if (b === 0) out.push("A middle term (no difference of two squares).");
      if (v.p === v.r && v.q === v.s) out.push("Two different brackets.");
      if (Math.abs(c) > 60 || Math.abs(b) > 40) out.push("Numbers stay small.");
      if (v.r === 1 && v.p === 1) out.push("a is more than 1.");
      return out;
    },
    answer: (v) => m(nmAnswer(v)),
    check(v) {
      // Second way: the printed answer at test values equals the printed quadratic; no bracket keeps a factor.
      const prime = gcd(v.p, v.q) === 1 && gcd(v.r, v.s) === 1;
      return prime && agreesAt(nmAnswer(v), "x", (x) => evalAt(polyText(nmPoly(v)), { x })) ? m(nmAnswer(v)) : "does not equal the question";
    },
    key: (v) => `${v.k}|${[[v.p, v.q], [v.r, v.s]].sort((x, y) => y[0] - x[0] || x[1] - y[1]).flat().join(",")}`,
    features: (v) => ({ a: v.p * v.r * v.k, split: v.r === 1 ? "a × 1" : "both > 1", c: v.q * v.s < 0 ? "negative" : "positive" }),
    card(v, template) {
      const help = helpOf(template);
      const poly = nmPoly(v);
      const items: Item[] = [ask(template, v.k > 1 ? "Factorise fully" : "Factorise", m(polyText(poly)))];
      if (v.k > 1 && help === "full") items.push(text(`First take out the common factor ${v.k}.`));
      if (help !== "none") {
        // The grid for the quadratic left: corners given in full help (ax^2 and c), the split middle and headings blank.
        const f = [[v.p, v.q], [v.r, v.s]].sort((x, y) => y[0] - x[0] || x[1] - y[1]);
        const top: [number, number][] = [[f[0][0], 1], [f[0][1], 0]], left: [number, number][] = [[f[1][0], 1], [f[1][1], 0]];
        items.push(quadGrid(top, left, (r, c) => help === "full" && r === c, false));
      }
      items.push(working(8), ans(m(nmAnswer(v))));
      return card(items);
    },
    checkTemplate: checkA4Template,
  };
}
export const factorisePrimeA = nonMonic("a13.11-factorise-prime-a", "A13.11", "Factorise ax^2 + bx + c (a prime)", [2, 3, 5, 7], false, 1);
export const factoriseCompositeA = nonMonic("a13.12-factorise-composite-a", "A13.12", "Factorise ax^2 + bx + c (a composite)", [4, 6, 8, 9, 10, 12], true, 2);

/* =================================================================================================================
 * a13.13-common-bracket
 * ================================================================================================================= */

/** (pA + d)(B + c): A outside letter, B the letter in the common bracket. four: printed as four terms. */
export type BracketValues = { four: boolean; A: string; B: string; p: number; c: number; d: number };
function cbQuestion(v: BracketValues): string {
  const inner = `(${v.B}${termText(v.c, "", false)})`;
  // ±1 in front of the second bracket is not printed: 2b(n + 6) + (n + 6).
  const second = Math.abs(v.d) === 1 ? (v.d < 0 ? " - " : " + ") : termText(v.d, "", false);
  if (!v.four) return `${v.p === 1 ? "" : v.p}${v.A}${inner}${second}${inner}`;
  const AB = [v.A, v.B].sort().join("");
  return exprText([{ c: v.p, v: AB }, { c: v.p * v.c, v: v.A }, { c: v.d, v: v.B }, { c: v.d * v.c, v: "" }]);
}
function cbAnswer(v: BracketValues): string {
  const f1 = `(${exprText([{ c: v.p, v: v.A }, { c: v.d, v: "" }])})`, f2 = `(${v.B}${termText(v.c, "", false)})`;
  return v.A < v.B ? `${f1}${f2}` : `${f2}${f1}`;
}
export const commonBracket: QuestionFamily<BracketValues> = {
  id: "a13.13-common-bracket",
  version: 1,
  objective: "A13.13",
  title: "Factorise: a bracket in common, four terms",
  levels: [
    { level: 1, name: "A bracket in common", adds: "The common factor is a whole bracket: x(y + 3) + 5(y + 3) = (x + 5)(y + 3)." },
    { level: 2, name: "With minus signs", adds: "The bracket or the second term subtracts: a(b − 4) − 3(b − 4) = (a − 3)(b − 4)." },
    { level: 3, name: "Four terms", adds: "Four terms in the grid, read the brackets from its edges: xy + 4x + 3y + 12 = (x + 3)(y + 4)." },
    { level: 4, name: "Four terms with minus signs", adds: "Negative terms: ab − 5a + 2b − 10 = (a + 2)(b − 5), xy − 3x − 4y + 12 = (x − 4)(y − 3)." },
  ],
  draw(r, level) {
    const [A, B] = r.shuffle(LETTERS);
    const four = level >= 3;
    const p = r.chance(0.7) ? 1 : r.int(2, 4);
    if (level === 1 || level === 3) return { four, A, B, p, c: r.int(1, 9), d: r.int(1, 9) };
    return { four, A, B, p, c: nz(r, 1, 9), d: nz(r, 1, 9) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (!lettersOk([v.A, v.B])) out.push("Two different letters from the list.");
    if ((level >= 3) !== v.four) out.push("Levels 3 and 4 print four terms.");
    if ((level === 1 || level === 3) && (v.c < 0 || v.d < 0)) out.push(`Level ${level} adds.`);
    if ((level === 2 || level === 4) && v.c > 0 && v.d > 0) out.push(`Level ${level} has a minus sign.`);
    if (gcd(v.p, v.d) !== 1) out.push("No common number factor besides the bracket.");
    if (Math.abs(v.p * v.c) > 40 || Math.abs(v.c * v.d) > 81) out.push("Numbers stay small.");
    return out;
  },
  answer: (v) => m(cbAnswer(v)),
  check(v) {
    const sets = [{ [v.A]: 2.5, [v.B]: 1.3 }, { [v.A]: -3.7, [v.B]: 4.1 }, { [v.A]: 7.3, [v.B]: -2.9 }];
    return agreesWith(cbAnswer(v), sets, (vars) => evalAt(cbQuestion(v), vars)) ? m(cbAnswer(v)) : "does not equal the question";
  },
  key: (v) => `${v.four ? 4 : 2}|${v.p}|${v.c}|${v.d}|${v.A < v.B ? "AB" : "BA"}`,
  features: (v) => ({ minus: v.c < 0 && v.d < 0 ? "both" : v.c < 0 || v.d < 0 ? "one" : "none", number: v.p > 1 ? "yes" : "no" }),
  card(v, template) {
    const help = helpOf(template);
    const items: Item[] = [ask(template, "Factorise", m(cbQuestion(v)))];
    const inner = `(${v.B}${termText(v.c, "", false)})`;
    if (help !== "none" && !v.four) items.push(text(help === "full" ? `${m(inner)}${EMPTY}` : `${EMPTY}${EMPTY}`));
    if (help !== "none" && v.four) {
      // The grid: the four terms in the cells (given), the brackets on its edges for the pupil (hidden).
      const full = help === "full";
      const AB = [v.A, v.B].sort().join("");
      const cell = (s: string, on: boolean) => (on ? given(gridCell(s)) : hidden(gridCell(s)));
      items.push(table([
        [given("×"), hidden(gridCell(v.B)), hidden(gridCell(termText(v.c, "", false)))],
        [hidden(gridCell(termText(v.p, v.A, true))), cell(termText(v.p, AB, true), full), cell(termText(v.p * v.c, v.A, false), full)],
        [hidden(gridCell(termText(v.d, "", false))), cell(termText(v.d, v.B, false), full), cell(termText(v.d * v.c, "", false), full)],
      ]));
    }
    items.push(working(8), ans(m(cbAnswer(v))));
    return card(items);
  },
  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A13_EXPAND = [expandFactorise, quadratics, differenceOfSquares, threeBinomials, surdBrackets, factorisePrimeA, factoriseCompositeA, commonBracket] as unknown as QuestionFamily<never>[];
