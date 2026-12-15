/**
 * A2.01 and A2.04 families (Year 7, A2 Algebraic proficiency: tinkering part; engine-first, 14 Dec 2026).
 * Objectives: A2.01 "Manipulate expressions by multiplying an integer over a bracket (the distributive law)" and
 * A2.04 "Manipulate expressions by multiplying a term over a bracket (the distributive law)".
 *
 * School method (scheme): "Expanding a single bracket: Algebra tiles, then the grid method. Tiles first to show the
 * meaning, then the grid: one row or column per term, products in the cells, then collect."
 *
 * - a2.01-expand-integer: 3(x + 2) = 3x + 6. Level 1 draws the tiles (Algebra tiles tool: one row of x + 2 tiles for
 *   each lot), then a grid; later levels use the grid alone.
 * - a2.01-expand-simplify: 3(x + 2) + 2(x + 1) = 5x + 8: expand, then collect like terms (A1.08).
 * - a2.04-expand-term: x(x + 3) = x² + 3x, a(b + 4) = ab + 4a, 3y(2y − 1) = 6y² − 3y.
 *
 * Year 7 has met A1 (notation, collecting like terms) and NP7/NP8 (negatives) only, so nothing here substitutes
 * (A2.02), factorises (A4.03), multiplies two brackets (A8) or uses an index law beyond x × x = x².
 *
 * Card form (./a4-helpers.ts): question, help by the template's `help` ("full": the grid's edges printed, the products
 * left for the pupil; "frame": an empty grid; "none": working space only), working space, answer line; `form: "part"`
 * prints only the expression. The tiles of a2.01 level 1 print in every help: they are the question. Answers keep the
 * bracket's order (4(5 − x) = 20 − 4x), letters in a term in alphabetical order (b × a = ab).
 */
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { NB, a4Card, alg, answerLine, ask, checkA4Template, exprText, gcdAll, helpOf, termText, text, working } from "./a4-helpers";
import { diagram } from "./gm8-helpers";

type Item = Card["items"][number];
/** A term: coefficient and letters ("x", "x^2", "ab", "" for a number). */
export type Term = { c: number; v: string };
/** One piece of the expression: a term times a bracket, or a term on its own (inside null). */
export type Piece = { out: Term; inside: Term[] | null };
export type ExpandValues = {
  pieces: Piece[];
  /** a2.01 level 1: the tiles are drawn. */
  tiles: boolean;
};

const LETTERS = ["x", "y", "a", "b", "c", "d", "h", "k", "m", "n", "p", "t", "w"] as const;
const PAIRS: readonly [string, string][] = [["a", "b"], ["x", "y"], ["m", "n"], ["c", "d"], ["p", "q"], ["s", "t"]];
const pickLetter = (r: Random) => (r.chance(0.5) ? "x" : r.pick(LETTERS));
const sign = (r: Random, p: number) => (r.chance(p) ? -1 : 1);

/* ---------- terms ---------- */

/** A term's letters in alphabetical order with powers: "yx" -> "xy", "xx" -> "x^2". */
export function monomial(v: string): string {
  const powers = new Map<string, number>();
  for (const m of v.matchAll(/([a-z])(?:\^(\d+))?/g)) powers.set(m[1], (powers.get(m[1]) ?? 0) + Number(m[2] ?? 1));
  return [...powers.keys()].sort().map((l) => (powers.get(l) === 1 ? l : `${l}^${powers.get(l)}`)).join("");
}
const times = (a: Term, b: Term): Term => ({ c: a.c * b.c, v: monomial(a.v + b.v) });
const lettersOf = (v: ExpandValues) => [...new Set(v.pieces.flatMap((p) => [p.out, ...(p.inside ?? [])]).flatMap((t) => t.v.match(/[a-z]/g) ?? []))].sort();
/** Every product the grid (or a lone term) gives, in reading order. */
const products = (v: ExpandValues): Term[] => v.pieces.flatMap((p) => (p.inside ? p.inside.map((t) => times(p.out, t)) : [{ ...p.out, v: monomial(p.out.v) }]));
/** Like terms collected in the order they first appear; zero totals drop out. */
function collect(terms: Term[]): Term[] {
  const out: Term[] = [];
  for (const t of terms) {
    const same = out.find((o) => o.v === t.v);
    if (same) same.c += t.c; else out.push({ ...t });
  }
  return out.filter((t) => t.c !== 0);
}
/** A term with its sign always shown and no spaces, as grid edges and cells write it: +5, −3x. */
const signed = (t: Term) => (t.c < 0 ? "-" : "+") + termText(Math.abs(t.c), t.v, true);
const alone = (t: Term) => termText(t.c, t.v, true);

/** The expression as printed (plain algebra): "3(x + 2) - 2(x - 1)", "x(x + 4) + 3x". */
export function expression(v: ExpandValues): string {
  return v.pieces.map((p, i) => {
    const out = i === 0 ? alone(p.out) : `${p.out.c < 0 ? " - " : " + "}${termText(Math.abs(p.out.c), p.out.v, true)}`;
    return p.inside ? `${out}(${exprText(p.inside)})` : out;
  }).join("");
}

/* ---------- the second way: values put in, coefficients read back ---------- */

/** The expression's value with numbers in place of its letters (the printed structure, never expanded). */
function evaluate(v: ExpandValues, at: Record<string, number>): number {
  const val = (t: Term) => t.c * [...t.v.matchAll(/([a-z])(?:\^(\d+))?/g)].reduce((s, m) => s * at[m[1]] ** Number(m[2] ?? 1), 1);
  return v.pieces.reduce((s, p) => s + val(p.out) * (p.inside ? p.inside.reduce((t, q) => t + val(q), 0) : 1), 0);
}
/**
 * The expanded expression found by putting numbers in for the letters (u, w = 0, 1, 2) and reading each coefficient
 * back by differences, then written in the order the grid gives its terms. Up to two letters, each at most squared.
 */
function expandByValues(v: ExpandValues): string {
  const [u = "u", w = "w"] = lettersOf(v);
  const f = (a: number, b: number) => evaluate(v, { [u]: a, [w]: b });
  const f00 = f(0, 0);
  const cuu = (f(2, 0) - 2 * f(1, 0) + f00) / 2, cu = f(1, 0) - f00 - cuu;
  const cww = (f(0, 2) - 2 * f(0, 1) + f00) / 2, cw = f(0, 1) - f00 - cww;
  const cuw = f(1, 1) - f00 - cu - cuu - cw - cww;
  const coef = new Map<string, number>([["", f00], [u, cu], [w, cw], [`${u}^2`, cuu], [`${w}^2`, cww], [monomial(u + w), cuw]]);
  const order = [...new Set(products(v).map((t) => t.v))];
  if (order.some((k) => !coef.has(k))) return "a term the check cannot read";
  if ([...coef.keys()].some((k) => !order.includes(k) && coef.get(k) !== 0)) return "a term from nowhere";
  return alg(exprText(order.map((k) => ({ c: coef.get(k)!, v: k }))));
}

/* ---------- cards ---------- */

const gridCell = (s: string) => `${NB.repeat(3)}${alg(s)}${NB.repeat(3)}`;
type Cell = { text: string; state: "supplied" | "hidden" };
const cell = (s: string, shown: boolean): Cell => ({ text: gridCell(s), state: shown ? "supplied" : "hidden" });
/** The grid for one bracket: the bracket's terms along the top, the term outside down the left, products to fill. */
function grid(p: Piece, edges: boolean): Item {
  const inside = p.inside!;
  return {
    type: "table",
    rows: [
      [{ text: "×", state: "supplied" }, ...inside.map((t, j) => cell(j === 0 ? alone(t) : signed(t), edges))],
      [cell(alone(p.out), edges), ...inside.map((t, j) => { const x = times(p.out, t); return cell(j === 0 ? alone(x) : signed(x), false); })],
    ],
  } as unknown as Item;
}
/** One row of algebra tiles (Algebra tiles tool) for a bracket of a letter plus a number: x + 2. */
function tilesRow(u: string, b: number): Item {
  return diagram("algebra-tiles", { tiles: `${u} + ${b}`, letters: { long: u, short: u === "y" ? "x" : "y" } });
}

function expandCard(v: ExpandValues, template: Card | undefined, answer: string): Card {
  const help = helpOf(template);
  const expr = alg(expression(v));
  const brackets = v.pieces.filter((p) => p.inside);
  const items: Item[] = [ask(v.pieces.length > 1 ? "Expand and simplify" : "Expand", expr, template)];
  if (v.tiles) {
    const p = v.pieces[0], u = p.inside![0].v, b = p.inside![1].c;
    items.push(text(`The tiles show ${expr}: ${p.out.c} rows of ${alg(`${u} + ${b}`)}.`));
    for (let i = 0; i < p.out.c; i++) items.push(tilesRow(u, b));
  }
  if (help !== "none") for (const p of brackets) items.push(grid(p, help === "full"));
  items.push(working(help === "none" ? (v.pieces.length > 1 ? 34 : 26) : v.pieces.length > 1 ? 18 : 12), answerLine(answer));
  return a4Card(items);
}

/* ---------- shared rules ---------- */

const inRange = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;
/** Rules every expanding question keeps, whatever its level. */
function commonProblems(v: ExpandValues): string[] {
  const out: string[] = [];
  for (const p of v.pieces) {
    if (p.out.c === 0 || (p.inside && p.inside.some((t) => t.c === 0))) out.push("No term is zero.");
    if (p.inside) {
      const vs = p.inside.map((t) => t.v);
      if (new Set(vs).size !== vs.length) out.push("A bracket has no like terms (they would be collected first).");
      if (p.inside.length < 2) out.push("A bracket holds two or three terms.");
      if (!p.inside.some((t) => t.v)) out.push("A bracket holds a letter.");
      if (p.out.c === 1 && !p.out.v) out.push("The number outside is not 1.");
      if (gcdAll(p.inside.map((t) => t.c)) !== 1) out.push("The bracket's numbers have no common factor (7(7x + 7) reads as 49(x + 1)).");
    }
  }
  if (products(v).some((t) => Math.abs(t.c) > 100)) out.push("Every product is at most 100.");
  const collected = collect(products(v));
  if (!collected.length) out.push("The answer is not 0.");
  const letterTerms = new Set(products(v).filter((t) => t.v).map((t) => t.v));
  if ([...letterTerms].some((k) => !collected.some((t) => t.v === k))) out.push("No letter term cancels out.");
  if (collected.some((t) => Math.abs(t.c) > 100)) out.push("The answer's numbers are at most 100.");
  if (lettersOf(v).length > 2) out.push("At most two letters.");
  return out;
}
const keyOf = (v: ExpandValues) => `${v.tiles ? "T" : ""}${expression(v)}`;
const bracketShape = (p: Piece | undefined) => (p?.inside ? p.inside.map((t) => (t.v ? "L" : "N") + (t.c < 0 ? "-" : "+")).join("") : "");

/* ---------- a2.01-expand-integer ---------- */

const num = (c: number): Term => ({ c, v: "" });
const let1 = (c: number, v: string): Term => ({ c, v });

export const expandInteger: QuestionFamily<ExpandValues> = {
  id: "a2.01-expand-integer",
  version: 1,
  objective: "A2.01",
  title: "Expand a bracket: an integer times a bracket",
  levels: [
    { level: 1, name: "Tiles", adds: "Rows of algebra tiles show 3(x + 2) as three lots of x + 2, then the grid: 3x + 6." },
    { level: 2, name: "A letter and a number", adds: "4(x + 5) = 4x + 20 with the grid alone, numbers up to 10 outside." },
    { level: 3, name: "A number in front of the letter", adds: "5(2x + 3) = 10x + 15, and the number first: 4(3 + 2y) = 12 + 8y." },
    { level: 4, name: "Subtraction in the bracket", adds: "3(2y − 4) = 6y − 12 and 4(5 − x) = 20 − 4x." },
    { level: 5, name: "Two letters", adds: "2(a + 3b) = 2a + 6b and three terms: 3(a − 2b + 4) = 3a − 6b + 12." },
    { level: 6, name: "A negative number outside", adds: "−2(x + 3) = −2x − 6 and −3(x − 4) = −3x + 12 (NP8: multiplying negatives)." },
  ],

  draw(r, level) {
    const u = pickLetter(r);
    const one = (out: Term, inside: Term[], tiles = false): ExpandValues => ({ pieces: [{ out, inside }], tiles });
    if (level === 1) return one(num(r.int(2, 4)), [let1(1, u), num(r.int(1, 6))], true);
    if (level === 2) return one(num(r.int(2, 10)), [let1(1, u), num(r.int(1, 12))]);
    if (level === 3) {
      const t = [let1(r.int(2, 9), u), num(r.int(1, 12))];
      return one(num(r.int(2, 9)), r.chance(0.3) ? [t[1], t[0]] : t);
    }
    if (level === 4) {
      const p = r.chance(0.3) ? 1 : r.int(2, 9), b = r.int(1, 12);
      return one(num(r.int(2, 9)), r.chance(0.3) ? [num(b), let1(-p, u)] : [let1(p, u), num(-b)]);
    }
    if (level === 5) {
      const [a, b] = r.pick(PAIRS);
      const inside = [let1(r.chance(0.4) ? 1 : r.int(2, 6), a), let1(sign(r, 0.4) * (r.chance(0.4) ? 1 : r.int(2, 6)), b)];
      if (r.chance(0.5)) inside.push(num(sign(r, 0.4) * r.int(1, 9)));
      return one(num(r.int(2, 6)), inside);
    }
    return one(num(-r.int(2, 9)), [let1(r.chance(0.5) ? 1 : r.int(2, 6), u), num(sign(r, 0.5) * r.int(1, 10))]);
  },

  problems(v, level) {
    const out = commonProblems(v);
    const p = v.pieces[0], k = p.out.c, ins = p.inside ?? [];
    if (v.pieces.length !== 1 || !p.inside || p.out.v) return [...out, "One integer times one bracket."];
    if (v.tiles !== (level === 1)) out.push("Only level 1 draws the tiles.");
    const letter = ins.find((t) => t.v), nums = ins.filter((t) => !t.v);
    if (level <= 2 && (ins.length !== 2 || ins[0].c !== 1 || !ins[0].v || ins[1].v || ins[1].c < 1 || ins[1].c > (level === 1 ? 6 : 12) || !inRange(k, 2, level === 1 ? 4 : 10)))
      out.push(level === 1 ? "Level 1 is 2 to 4 rows of tiles for x + b, b from 1 to 6." : "Level 2 is k(x + b), k from 2 to 10, b from 1 to 12.");
    if (level === 3 && (ins.length !== 2 || ins.some((t) => t.c < 0) || !letter || !inRange(letter.c, 2, 9) || !inRange(k, 2, 9)))
      out.push("Level 3 has 2 to 9 in front of the letter, all adding.");
    if (level === 4 && (ins.length !== 2 || ins[0].c < 0 || ins[1].c > 0 || !letter || !inRange(k, 2, 9)))
      out.push("Level 4 takes the second term away.");
    if (level === 5 && (ins.filter((t) => t.v).length !== 2 || nums.length > 1 || !inRange(k, 2, 6) || ins[0].c < 0))
      out.push("Level 5 has two letters (and maybe a number), 2 to 6 outside.");
    if (level === 6 && (ins.length !== 2 || !inRange(-k, 2, 9) || !letter || letter.c < 1 || ins[0] !== letter))
      out.push("Level 6 has −2 to −9 outside a bracket like (x + 3) or (2x − 5).");
    if (level < 6 && k < 0) out.push("Only level 6 has a negative number outside.");
    return out;
  },

  answer: (v) => alg(exprText(collect(products(v)))),
  check: expandByValues,
  key: keyOf,

  features(v) {
    const p = v.pieces[0], k = Math.abs(p.out.c), letter = p.inside!.find((t) => t.v)!;
    return { shape: bracketShape(p), k: k <= 3 ? "2 or 3" : k <= 6 ? "4 to 6" : "7 or more", letter: letter.v === "x" || letter.v === "a" ? "x or a" : "other", one: Math.abs(letter.c) === 1 ? "yes" : "no" };
  },

  card(v, template) {
    return expandCard(v, template, this.answer(v));
  },

  checkTemplate: checkA4Template,
};

/* ---------- a2.01-expand-simplify ---------- */

export const expandSimplify: QuestionFamily<ExpandValues> = {
  id: "a2.01-expand-simplify",
  version: 1,
  objective: "A2.01",
  title: "Expand and simplify: integers times brackets",
  levels: [
    { level: 1, name: "Add two brackets", adds: "3(x + 2) + 2(x + 1) = 5x + 8: expand both, then collect like terms." },
    { level: 2, name: "A bracket and a term", adds: "4(x + 3) + 2x = 6x + 12 and 5(2y + 1) − 3 = 10y + 2." },
    { level: 3, name: "Subtraction in the brackets", adds: "2(3x − 1) + 4(x + 2) = 10x + 6: a negative product to collect." },
    { level: 4, name: "Take away a bracket", adds: "5(x + 2) − 2(x + 3) = 3x + 4: the number outside is −2 (NP8)." },
  ],

  draw(r, level) {
    const u = pickLetter(r);
    const br = (k: number, inside: Term[]): Piece => ({ out: num(k), inside });
    if (level === 1) return { tiles: false, pieces: [br(r.int(2, 6), [let1(1, u), num(r.int(1, 9))]), br(r.int(2, 6), [let1(1, u), num(r.int(1, 9))])] };
    if (level === 2) {
      const first = br(r.int(2, 6), [let1(r.chance(0.5) ? 1 : r.int(2, 4), u), num(r.int(1, 9))]);
      const lone: Piece = { out: r.chance(0.5) ? let1(sign(r, 0.4) * r.int(1, 9), u) : num(sign(r, 0.5) * r.int(1, 12)), inside: null };
      return { tiles: false, pieces: [first, lone] };
    }
    const bracket = (minus: boolean) => [let1(r.chance(0.4) ? 1 : r.int(2, 4), u), num((minus ? -1 : 1) * r.int(1, 9))];
    if (level === 3) {
      const which = r.int(0, 2);
      return { tiles: false, pieces: [br(r.int(2, 6), bracket(which !== 1)), br(r.int(2, 6), bracket(which !== 0))] };
    }
    return { tiles: false, pieces: [br(r.int(2, 6), bracket(r.chance(0.3))), br(-r.int(2, 5), bracket(r.chance(0.4)))] };
  },

  problems(v, level) {
    const out = commonProblems(v);
    if (v.tiles) out.push("No tiles here.");
    const [a, b] = v.pieces;
    if (v.pieces.length !== 2 || !a.inside || a.out.v || a.out.c < 2 || a.out.c > 6) return [...out, "A bracket with 2 to 6 outside comes first, then one more piece."];
    const allPlus = (p: Piece) => (p.inside ?? []).every((t) => t.c > 0);
    const lettersFirst = (p: Piece) => !p.inside || (p.inside.length === 2 && !!p.inside[0].v && !p.inside[1].v && p.inside[0].c > 0);
    if (!lettersFirst(a) || !lettersFirst(b)) out.push("Each bracket is a letter term then a number.");
    if (level === 1 && (!b.inside || b.out.c < 2 || b.out.c > 6 || !allPlus(a) || !allPlus(b) || a.inside[0].c !== 1 || b.inside[0].c !== 1)) out.push("Level 1 adds two brackets like 3(x + 2).");
    if (level === 2 && (b.inside || !allPlus(a))) out.push("Level 2 is a bracket and one term.");
    if (level === 3 && (!b.inside || b.out.c < 2 || allPlus(a) && allPlus(b))) out.push("Level 3 adds two brackets, at least one taking away.");
    if (level === 4 && (!b.inside || b.out.c > -2 || b.out.c < -5)) out.push("Level 4 takes away a bracket: −2 to −5 outside.");
    if (keyOf({ ...v, pieces: [b, a] }) === keyOf(v)) out.push("The two pieces differ.");
    if (b.inside && JSON.stringify(a) === JSON.stringify(b)) out.push("The two brackets differ.");
    return out;
  },

  answer: (v) => alg(exprText(collect(products(v)))),
  check: expandByValues,
  key: keyOf,

  features(v) {
    const [a, b] = v.pieces;
    return { second: b.inside ? (b.out.c < 0 ? "take away" : "add") : b.out.v ? "letter" : "number", shape: bracketShape(a), letter: a.inside![0].v === "x" ? "x" : "other" };
  },

  card(v, template) {
    return expandCard(v, template, this.answer(v));
  },

  checkTemplate: checkA4Template,
};

/* ---------- a2.04-expand-term ---------- */

export const expandTerm: QuestionFamily<ExpandValues> = {
  id: "a2.04-expand-term",
  version: 1,
  objective: "A2.04",
  title: "Expand a bracket: a term times a bracket",
  levels: [
    { level: 1, name: "A letter outside", adds: "x(x + 3) = x^2 + 3x: x × x = x^2 and x × 3 = 3x." },
    { level: 2, name: "A different letter inside", adds: "a(b + 4) = ab + 4a and b(a + 2) = ab + 2b: letters in alphabetical order." },
    { level: 3, name: "A number and a letter outside", adds: "2x(x + 5) = 2x^2 + 10x and 3a(2b + 1) = 6ab + 3a." },
    { level: 4, name: "Subtraction in the bracket", adds: "3y(2y − 1) = 6y^2 − 3y and y(5 − y) = 5y − y^2." },
    { level: 5, name: "Expand and simplify", adds: "x(x + 2) + 3x = x^2 + 5x and x(x + 4) + 2(x + 1) = x^2 + 6x + 2." },
  ],

  draw(r, level) {
    const u = pickLetter(r);
    const one = (out: Term, inside: Term[]): ExpandValues => ({ tiles: false, pieces: [{ out, inside }] });
    if (level === 1) return one(let1(1, u), [let1(1, u), num(r.int(1, 12))]);
    if (level === 2) {
      const [a, b] = r.pick(PAIRS);
      const [o, i] = r.chance(0.5) ? [a, b] : [b, a];
      return one(let1(1, o), [let1(r.chance(0.5) ? 1 : r.int(2, 5), i), num(r.int(1, 12))]);
    }
    if (level === 3) {
      if (r.chance(0.3)) {
        const [a, b] = r.pick(PAIRS);
        const [o, i] = r.chance(0.5) ? [a, b] : [b, a];
        return one(let1(r.int(2, 6), o), [let1(r.chance(0.5) ? 1 : r.int(2, 4), i), num(r.int(1, 10))]);
      }
      return one(let1(r.int(2, 6), u), [let1(r.chance(0.5) ? 1 : r.int(2, 4), u), num(r.int(1, 10))]);
    }
    if (level === 4) {
      const p = r.chance(0.3) ? 1 : r.int(2, 6), q = r.chance(0.4) ? 1 : r.int(2, 4), b = r.int(1, 10);
      const form = r.int(0, 3);
      if (form === 0) return one(let1(p, u), [num(b), let1(-q, u)]);
      if (form === 1) {
        const [a, c] = r.pick(PAIRS);
        return one(let1(p, a), [let1(q, c), num(-b)]);
      }
      return one(let1(p, u), [let1(q, u), num(-b)]);
    }
    const first: Piece = { out: let1(1, u), inside: [let1(1, u), num(sign(r, 0.3) * r.int(1, 9))] };
    const second: Piece = r.chance(0.5) ? { out: let1(sign(r, 0.3) * r.int(1, 9), u), inside: null } : { out: num(r.int(2, 5)), inside: [let1(1, u), num(r.int(1, 9))] };
    return { tiles: false, pieces: [first, second] };
  },

  problems(v, level) {
    const out = commonProblems(v);
    if (v.tiles) out.push("No tiles here.");
    const [a, b] = v.pieces;
    if (!a.inside || !a.out.v || a.out.c < 1) return [...out, "A positive letter term times a bracket comes first."];
    const ins = a.inside;
    const same = ins.some((t) => t.v === a.out.v);
    if (ins.length !== 2) out.push("The bracket has two terms.");
    if (level <= 4 && v.pieces.length !== 1) out.push("Levels 1 to 4 have one bracket.");
    if (level === 1 && (a.out.c !== 1 || ins[0].c !== 1 || ins[0].v !== a.out.v || ins[1].v || !inRange(ins[1].c, 1, 12))) out.push("Level 1 is x(x + b), b from 1 to 12.");
    if (level === 2 && (a.out.c !== 1 || same || ins[1].v || ins[1].c < 1 || ins[0].c < 1 || ins[0].c > 5)) out.push("Level 2 is a(qb + c) with two letters.");
    if (level === 3 && (!inRange(a.out.c, 2, 6) || ins.some((t) => t.c < 0) || ins[1].v)) out.push("Level 3 has 2 to 6 and a letter outside, all adding.");
    if (level === 4 && (!inRange(a.out.c, 1, 6) || !(ins[0].c > 0 && ins[1].c < 0))) out.push("Level 4 takes the second term away.");
    if (level === 5) {
      if (v.pieces.length !== 2 || a.out.c !== 1 || ins[0].c !== 1 || ins[0].v !== a.out.v) out.push("Level 5 is x(x ± b) and one more piece.");
      if (b && b.inside && (b.out.v || b.out.c < 2)) out.push("Level 5's second bracket has 2 to 5 outside.");
      if (b && !b.inside && b.out.v !== a.out.v) out.push("Level 5's lone term is a letter term to collect.");
    }
    return out;
  },

  answer: (v) => alg(exprText(collect(products(v)))),
  check: expandByValues,
  key: keyOf,

  features(v) {
    const [a, b] = v.pieces;
    const two = a.inside!.some((t) => t.v && t.v !== a.out.v);
    return { letters: two ? "two" : "one", outside: a.out.c === 1 ? "letter" : "number and letter", shape: bracketShape(a), second: b ? (b.inside ? "bracket" : "term") : "none" };
  },

  card(v, template) {
    return expandCard(v, template, this.answer(v));
  },

  checkTemplate: checkA4Template,
};

/** This file's families, registered in ./index.ts. */
export const A2_EXPAND = [expandInteger, expandSimplify, expandTerm] as unknown as QuestionFamily<never>[];
