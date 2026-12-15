/**
 * Shared pieces for the A13 families (Year 10, Solving equations and inequalities: algebraic manipulation; engine-first
 * A13, 13 Dec 2026). The card form is A4's (./a4-helpers.ts): `help` "full" / "frame" / "none" and `form` "card" /
 * "part" through the template; the values, key and answer of a seed never change with either.
 *
 * Maths text: plain algebra ("2x^2 - 5x + 3", "{x + 1/3}") goes through `m()`: letters italic outside stacked
 * fractions (a fraction's letters print italic on their own), a true minus everywhere. A stacked fraction holds at most
 * 12 characters a side (text.ts FRACTION; x² counts as x^2), so a draw that would print a longer side is refused.
 *
 * Polynomials in one letter are arrays of whole-number coefficients by power: [6, 5, 1] is x^2 + 5x + 6.
 */
import type { Card } from "../schema";
import { evaluate } from "./a4-formulae";
import { diagram } from "./gm8-helpers";

type Item = Card["items"][number];
export const NB = " ";
export const MINUS = "−";

/* ---------- Maths text ---------- */

/** Plain algebra in booklet maths markup: letters italic outside fractions, a true minus everywhere. */
export function m(plain: string): string {
  return plain
    .split(/(\{[^{}]*\})/)
    .map((part) => (part.startsWith("{") ? part.replace(/-/g, MINUS) : part.replace(/-/g, MINUS).replace(/(^|[^^A-Za-z])([A-Za-z]+)/g, (_x, pre: string, w: string) => `${pre}*${w}*`)))
    .join("");
}
/** −5 with a true minus. */
export const signed = (n: number) => (n < 0 ? `${MINUS}${-n}` : String(n));

/** A term c·letters as plain algebra: 1x -> x, −1x -> −x. `first` leaves out a leading +; later terms get " + " / " - ". */
export function termText(c: number, letters: string, first: boolean): string {
  const size = Math.abs(c);
  const body = letters ? (size === 1 ? letters : `${size}${letters}`) : String(size);
  if (first) return (c < 0 ? "-" : "") + body;
  return (c < 0 ? " - " : " + ") + body;
}
/** Terms joined as plain algebra; zero terms dropped; "0" when none are left. */
export function exprText(terms: readonly { c: number; v: string }[]): string {
  const kept = terms.filter((t) => t.c !== 0);
  if (!kept.length) return "0";
  return kept.map((t, i) => termText(t.c, t.v, i === 0)).join("");
}

/* ---------- Polynomials in one letter ---------- */

export type Poly = number[];
/** Drops zero coefficients from the top. */
export const trim = (p: Poly): Poly => { const q = [...p]; while (q.length > 1 && q[q.length - 1] === 0) q.pop(); return q; };
export function mul(a: Poly, b: Poly): Poly {
  const out = Array<number>(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => { out[i + j] += x * y; }));
  return trim(out);
}
export const add = (a: Poly, b: Poly): Poly => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] ?? 0) + (b[i] ?? 0)));
export const scale = (a: Poly, k: number): Poly => trim(a.map((x) => x * k));
/** px + q */
export const lin = (p: number, q: number): Poly => [q, p];
/**
 * A polynomial as plain algebra, highest power first: [6, -5, 2] -> "2x^2 - 5x + 6". `sq` writes squares and cubes as
 * x² and x³ (inside a stacked fraction, where every character counts).
 */
export function polyText(p: Poly, x = "x", sq = false): string {
  const pow = (k: number) => (k === 0 ? "" : k === 1 ? x : sq && k === 2 ? `${x}²` : sq && k === 3 ? `${x}³` : `${x}^${k}`);
  const terms: { c: number; v: string }[] = [];
  for (let k = p.length - 1; k >= 0; k--) terms.push({ c: p[k] ?? 0, v: pow(k) });
  return exprText(terms);
}
/** A linear factor as plain algebra in brackets: (2x + 1), (x - 3). */
export const factorText = (p: number, q: number, x = "x", spaced = true) => {
  const inner = exprText([{ c: p, v: x }, { c: q, v: "" }]);
  return `(${spaced ? inner : inner.replace(/ /g, "")})`;
};
/** The value of a polynomial at x. */
export const at = (p: Poly, x: number) => p.reduce((s, c, k) => s + c * x ** k, 0);

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const gcdAll = (xs: readonly number[]) => xs.reduce((g, x) => gcd(g, x), 0);
export const lcm = (a: number, b: number) => Math.abs(a * b) / gcd(a, b);

/** Test values for second-method checks: several, none 0 or ±1, none making a bracket 0 in the families' ranges. */
export const TEST_X = [2.5, -3.7, 7.3, 11.9, -13.1];
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));

/**
 * The second method for an answer written as plain algebra (or markup): works the printed answer out at test values
 * (a4-formulae `evaluate`, podium order) and compares with `value(x)`. True when every test agrees.
 */
export function agreesAt(answerText: string, letter: string, value: (x: number) => number, xs: readonly number[] = TEST_X): boolean {
  return xs.every((x) => {
    const want = value(x);
    if (!Number.isFinite(want)) return true;
    return close(evaluate(answerText.replace(/²/g, "^2").replace(/³/g, "^3"), { [letter]: x }), want);
  });
}
/** The same with several letters: `values` gives each test's letter values. */
export function agreesWith(answerText: string, sets: readonly Record<string, number>[], value: (v: Record<string, number>) => number): boolean {
  return sets.every((vars) => {
    const want = value(vars);
    if (!Number.isFinite(want)) return true;
    return close(evaluate(answerText.replace(/²/g, "^2").replace(/³/g, "^3"), vars), want);
  });
}

/** The longest side of every stacked fraction in a text, so a family can refuse values a fraction cannot print. */
export function longestFractionSide(text: string): number {
  let most = 0;
  for (const f of text.matchAll(/\{([^{}]*)\}/g)) {
    // The renderer reads x² as x^2 before it finds fractions, so a square counts two characters.
    const [num, den] = f[1].replace(/[²³]/g, "^2").split("/");
    most = Math.max(most, num?.length ?? 0, den?.length ?? 99);
    if (f[1].split("/").length !== 2) most = 99;
  }
  return most;
}

/* ---------- Card pieces ---------- */

type Cell = { text: string; state: "supplied" | "hidden" };
export const given = (s: string): Cell => ({ text: s, state: "supplied" });
export const hidden = (s: string): Cell => ({ text: s, state: "hidden" });
/** A plain table (the school's grid for terms in letters other than x, and for surds). */
export const table = (rows: Cell[][]): Item => ({ type: "table", rows }) as unknown as Item;
/** A grid cell as a4lib writes it: padded, maths markup. */
export const gridCell = (s: string) => `${NB.repeat(2)}${m(s.replace(/ /g, ""))}${NB.repeat(2)}`;

/**
 * The expanding and factorising grid (algebra-grid tool) for terms in x: `top` and `left` headings and `cells`
 * products (row by row), each `{ value, show }`; a hidden cell prints only on the answers copy.
 */
export type GridCell = { value: string; show: boolean };
export function grid(top: GridCell[], left: GridCell[], cells: GridCell[][]): Item {
  const out: { rowId: string; columnId: string; value: string; hidden: boolean }[] = [];
  const put = (r: number, c: number, g: GridCell) => out.push({ rowId: `r${r}`, columnId: `c${c}`, value: g.value, hidden: !g.show });
  top.forEach((g, c) => put(0, c + 1, g));
  left.forEach((g, r) => put(r + 1, 0, g));
  cells.forEach((row, r) => row.forEach((g, c) => put(r + 1, c + 1, g)));
  return diagram("algebra-grid", { rowCount: left.length + 1, columnCount: top.length + 1, cells: out });
}
/** A grid term for a coefficient and power of x, signed after the first: "x^2", "+5x", "-3". */
export function gridTerm(c: number, power: number, first: boolean): string {
  const v = power === 0 ? "" : power === 1 ? "x" : `x^${power}`;
  return termText(c, v, first).replace(/ /g, "");
}
