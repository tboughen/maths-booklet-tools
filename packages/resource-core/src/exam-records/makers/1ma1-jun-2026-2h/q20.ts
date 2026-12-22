/**
 * June 2026 2H Q20 (calculator): f(x) = (p − qx)/r and g(x) = (sx − u)³.
 * (a) evaluate the composite gf at a small negative whole number; (b) evaluate the inverse g⁻¹ at a perfect cube.
 * Difficulty kept: f is a single fraction (p − qx)/r with p, q single digits, r from 3 to 5 that does not divide p
 * and shares no factor with q (so f never simplifies); the input of gf is −1 or −2, so p − q × (negative) is a sign
 * step, and f of it is a positive whole number from 3 to 9. g is the cube of sx − u with s from 2 to 5 and u from 3
 * to 9 (no common factor), and g(f(a)) cubes a positive whole number 2 to 5 (never 3, the exam's, never 1), so the
 * answer to (a) is a positive cube. In (b) the input is a three-digit cube k³ (k from 5 to 9) and g⁻¹ of it,
 * (k + u)/s, is a whole number of at least 3 (never the exam's 8): one cube root, add, divide.
 */
import type { Features } from "../../../engine/family";
import { add, answerText, div, frac, mul, sub, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

/** f(x) = (p − qx)/r; g(x) = (sx − u)³; a0 = the input of gf; k³ = the input of g⁻¹. */
type V = { p: number; q: number; r: number; a0: number; s: number; u: number; k: number };

const NB = "\u00a0";
const PINNED_KEY = "7|8|3|-1|2|7|9";
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));
const key = (v: V) => `${v.p}|${v.q}|${v.r}|${v.a0}|${v.s}|${v.u}|${v.k}`;
const inRange = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;

/** First way, step by step in whole numbers: f(a0), then g of it; and g⁻¹ by undoing g: cube root, + u, ÷ s. */
const fa = (v: V) => (v.p - v.q * v.a0) / v.r;
const inner = (v: V) => v.s * fa(v) - v.u;
const gf = (v: V) => inner(v) ** 3;
const gInv = (v: V) => (Math.cbrt(v.k ** 3) + v.u) / v.s;

/** Second way for (a): the composite gf(x) = (s(p − qx)/r − u)³ as one exact expression at x = a0. */
const gfExact = (v: V): Fraction => {
  const f = div(sub(frac(v.p), mul(frac(v.q), frac(v.a0))), frac(v.r));
  const i = sub(mul(frac(v.s), f), frac(v.u));
  return mul(mul(i, i), i);
};
/** Second way for (b): solve g(x) = k³ by trying every whole x (g is increasing), exact fractions if none works. */
const gInvSearch = (v: V): string => {
  const T = v.k ** 3;
  for (let x = -100; x <= 100; x++) if ((v.s * x - v.u) ** 3 === T) return String(x);
  return answerText(div(add(frac(v.k), frac(v.u)), frac(v.s)));
};

/** Every rule the values must keep. */
const rules = (v: V): string[] => {
  const out: string[] = [];
  if (!inRange(v.p, 2, 9) || !inRange(v.q, 2, 9) || v.p === v.q) out.push("f's numerator is not p − qx with different single digits p and q from 2 to 9.");
  if (!inRange(v.r, 3, 5)) out.push("f's denominator is not 3, 4 or 5.");
  else if (v.p % v.r === 0 || gcd(v.q, v.r) !== 1) out.push("f would simplify (r divides p or shares a factor with q).");
  if (v.a0 !== -1 && v.a0 !== -2) out.push("The input of gf is not −1 or −2.");
  const f = fa(v);
  if (!inRange(f, 3, 9)) out.push("f(a) is not a whole number from 3 to 9.");
  if (!inRange(v.s, 2, 5) || !inRange(v.u, 3, 9) || gcd(v.s, v.u) !== 1) out.push("g is not (sx − u)³ with s from 2 to 5, u from 3 to 9 and no common factor.");
  const m = inner(v);
  if (!inRange(m, 2, 5)) out.push("g(f(a)) does not cube a whole number from 2 to 5.");
  else if (m === 3 && key(v) !== PINNED_KEY) out.push("gf(a) would be 27, the exam's own answer.");
  if (!inRange(v.k, 5, 9)) out.push("The input of g⁻¹ is not a three-digit cube 125 to 729.");
  const x = (v.k + v.u) / v.s;
  if (!Number.isInteger(x) || x < 3) out.push("g⁻¹ of the cube is not a whole number of at least 3.");
  else if (x === 8 && key(v) !== PINNED_KEY) out.push("g⁻¹ would be 8, the exam's own answer.");
  return out;
};

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
/** Every set of values that keeps the rules (the exam's own left out), so a draw never fails. */
const POOL: V[] = range(2, 9).flatMap((p) =>
  range(2, 9).flatMap((q) =>
    range(3, 5).flatMap((r) =>
      [-1, -2].flatMap((a0) =>
        range(2, 5).flatMap((s) =>
          range(3, 9).flatMap((u) => range(5, 9).map((k) => ({ p, q, r, a0, s, u, k }))),
        ),
      ),
    ),
  ),
).filter((v) => key(v) !== PINNED_KEY && rules(v).length === 0);
/** The pool by g's bracket value, drawn evenly so no cube answer to (a) crowds out the others. */
const BRACKETS = [...new Set(POOL.map(inner))].sort((a, b) => a - b);
const BY_BRACKET = BRACKETS.map((m) => POOL.filter((v) => inner(v) === m));

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q20",
  version: 1,
  title: "Evaluate a composite gf and an inverse g⁻¹ (g a cube)",
  draw: (rand) => ({ ...rand.pick(rand.pick(BY_BRACKET)) }),
  problems: rules,
  answers: (v) => ({ "20a": minus(gf(v)), "20b": minus(Math.round(gInv(v))) }),
  checks: (v) => ({ "20a": answerText(gfExact(v)), "20b": gInvSearch(v) }),
  key,
  features: (v): Features => {
    const f = fa(v), m = inner(v), x = (v.k + v.u) / v.s;
    return {
      f: v.r >= 3 && v.p % v.r !== 0 && gcd(v.q, v.r) === 1 ? "(p − qx)/r, no simplifying" : "other",
      input: v.a0 < 0 ? "negative whole number" : "other",
      fValue: Number.isInteger(f) && f >= 3 && f <= 9 ? "whole 3–9" : "other",
      g: "(sx − u)³",
      aAnswer: Number.isInteger(m) && m >= 2 ? "positive whole cube" : "other",
      bInput: v.k >= 5 && v.k <= 9 ? "three-digit cube" : "other",
      bAnswer: Number.isInteger(x) && x >= 3 ? "whole number, at least 3" : "other",
    };
  },
  slots: (v) => ({
    p: v.p,
    q: v.q,
    r: v.r,
    a0: minus(v.a0),
    s: v.s,
    u: v.u,
    T: v.k ** 3,
    k: v.k,
    fa: fa(v),
    m: inner(v),
    aAns: minus(gf(v)),
    ku: v.k + v.u,
    bAns: minus(Math.round(gInv(v))),
    fDef: `f(*x*)${NB}=${NB}{${v.p}${NB}−${NB}${v.q}*x*/${v.r}}`,
    gDef: `g(*x*)${NB}=${NB}(${v.s}*x*${NB}−${NB}${v.u})^3`,
  }),
};
export default maker;
