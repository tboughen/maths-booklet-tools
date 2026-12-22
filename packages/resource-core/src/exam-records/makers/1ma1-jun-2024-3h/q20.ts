/**
 * June 2024 3H Q20: the same three linear expressions, y − p, y + q and 3y + c, are given twice. (a) With x, they are
 * consecutive terms of an arithmetic sequence: equate the two differences and solve the linear equation. (b) With y,
 * they are consecutive terms of a geometric sequence: equate the two ratios, clear the fractions, simplify to
 * 2y² + By + C = 0 and solve it for both values.
 * Difficulty kept: the exam's sign pattern (first term minus, second plus, third 3y plus), all three constants single
 * digits; x is a positive odd number of halves (one division by 2); the quadratic always has leading coefficient 2,
 * B odd and C negative, and factorises with one whole-number root and one half root of opposite signs, both at most 15
 * in size; no root makes a term zero (so both values give a real geometric sequence, as in the exam). Only 13 sets of
 * constants keep all of this, so the pool is small by design (minVariants).
 */
import type { ExamMaker } from "../../maker";
import { frac, type Fraction } from "../../../engine/fraction";

/** Terms y − p, y + q, 3y + c (p, q, c positive whole numbers). */
type V = { p: number; q: number; c: number };

const MAX = 9;
const ROOT_MAX = 15;

const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));
/** A half or whole number as a decimal: 3.5, −0.5, 8. */
const halfText = (twice: number) => (twice % 2 === 0 ? minus(twice / 2) : `${twice < 0 ? "−" : ""}${Math.floor(Math.abs(twice) / 2)}.5`);
const fracDecimal = (f: Fraction) => (f.d === 1 ? minus(f.n) : f.d === 2 ? halfText(f.n) : "not a half");
/** " + 5", " − 5" or "" after a term. */
const signed = (n: number) => (n === 0 ? "" : n > 0 ? ` + ${n}` : ` − ${-n}`);
/** A term in y with coefficient n: "15*y*", "*y*". */
const yTerm = (n: number) => `${Math.abs(n) === 1 ? "" : Math.abs(n)}*y*`;

/** Coefficients of 2y² + By + C = 0 from (y + q)² = (y − p)(3y + c). */
const quad = (v: V) => ({ B: v.c - 3 * v.p - 2 * v.q, C: -v.p * v.c - v.q * v.q });
/** Twice x: x = (2q + p − c) / 2. */
const twiceX = (v: V) => 2 * v.q + v.p - v.c;

/** Twice each root of 2y² + By + C = 0 (ascending), or null if not rational with denominator 1 or 2. */
function twiceRoots(v: V): [number, number] | null {
  const { B, C } = quad(v);
  const D = B * B - 8 * C;
  if (D < 0) return null;
  const s = Math.round(Math.sqrt(D));
  if (s * s !== D) return null;
  // y = (−B ± s) / 4, so 2y = (−B ± s) / 2.
  if ((-B - s) % 2 !== 0) return null;
  return [(-B - s) / 2, (-B + s) / 2];
}

function problems(v: V): string[] {
  const out: string[] = [];
  for (const [n, name] of [[v.p, "first"], [v.q, "second"], [v.c, "third"]] as const) {
    if (!Number.isInteger(n) || n < 1 || n > MAX) out.push(`The ${name} term's constant is not a whole number from 1 to ${MAX}.`);
  }
  const tx = twiceX(v);
  if (!(tx > 0 && tx % 2 === 1)) out.push("x is not a positive odd number of halves.");
  const { B, C } = quad(v);
  if (B % 2 === 0) out.push("The quadratic's middle coefficient is even.");
  if (C >= 0) out.push("The quadratic's constant is not negative.");
  const r = twiceRoots(v);
  if (!r) out.push("The quadratic does not factorise with a whole and a half root.");
  else {
    const [lo, hi] = r;
    if (!(lo < 0 && hi > 0)) out.push("The two values of y do not have opposite signs.");
    if ((lo % 2 === 0) === (hi % 2 === 0)) out.push("The roots are not one whole number and one half.");
    if (Math.max(-lo, hi) > 2 * ROOT_MAX) out.push(`A value of y is more than ${ROOT_MAX} in size.`);
    for (const t of r) {
      // 2y − 2p, 2y + 2q, 6y + 2c: any zero term breaks the geometric sequence.
      if (t - 2 * v.p === 0 || t + 2 * v.q === 0 || 3 * t + 2 * v.c === 0) out.push("A value of y makes a term zero.");
    }
  }
  return out;
}

const POOL: V[] = [];
for (let p = 1; p <= MAX; p++) for (let q = 1; q <= MAX; q++) for (let c = 1; c <= MAX; c++) {
  if (problems({ p, q, c }).length === 0) POOL.push({ p, q, c });
}
const EXAM = { p: 4, q: 2, c: 1 };

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q20",
  version: 1,
  title: "Arithmetic and geometric sequences from three expressions",
  // 13 sets of constants keep the exam's form, so 12 variants.
  minVariants: 12,
  draw: (r) => r.pick(POOL.filter((v) => !(v.p === EXAM.p && v.q === EXAM.q && v.c === EXAM.c))),
  problems,
  answers: (v) => {
    const roots = twiceRoots(v);
    return {
      "20a": halfText(twiceX(v)),
      "20b": roots ? `${halfText(roots[0])}, ${halfText(roots[1])}` : "none",
    };
  },
  // Second way: (a) search the halves for the x whose two differences agree; (b) search the halves for every y whose
  // ratios agree, (y + q)² = (y − p)(3y + c), tested exactly on 2y.
  checks: (v) => {
    let a = "none";
    for (let t = -200; t <= 200; t++) {
      const x = frac(t, 2);
      // (3x + c) − (x + q) = (x + q) − (x − p)  ⇔  2x + c − q = q + p, tested as fractions.
      const left = frac(2 * x.n + (v.c - v.q) * x.d, x.d);
      if (left.n === (v.q + v.p) * left.d) { a = fracDecimal(x); break; }
    }
    const ys: string[] = [];
    for (let t = -200; t <= 200; t++) {
      // On 2y = t: (t + 2q)² = (t − 2p)(3t + 2c) is 4 × (y + q)² = 4 × (y − p)(3y + c).
      if ((t + 2 * v.q) ** 2 === (t - 2 * v.p) * (3 * t + 2 * v.c)) ys.push(fracDecimal(frac(t, 2)));
    }
    return { "20a": a, "20b": ys.length ? ys.join(", ") : "none" };
  },
  key: (v) => `${v.p}|${v.q}|${v.c}`,
  features: (v) => {
    const { B, C } = quad(v);
    const r = twiceRoots(v);
    const tx = twiceX(v);
    return {
      form: [v.p, v.q, v.c].every((n) => n >= 1 && n <= MAX) ? "y − p, y + q, 3y + c, single digits" : "other",
      x: tx > 0 && tx % 2 === 1 ? "positive odd number of halves" : "other",
      quadratic: B % 2 !== 0 && C < 0 ? "2y² + By + C, B odd, C negative" : "other",
      roots: r && r[0] < 0 && r[1] > 0 && (r[0] % 2 === 0) !== (r[1] % 2 === 0) && Math.max(-r[0], r[1]) <= 2 * ROOT_MAX
        ? "one whole, one half, opposite signs, at most 15" : "other",
      zeroTerm: r && r.some((t) => t === 2 * v.p || t === -2 * v.q || 3 * t === -2 * v.c) ? "yes" : "no",
    };
  },
  slots: (v) => {
    const { B, C } = quad(v);
    const tx = twiceX(v);
    const roots = twiceRoots(v) ?? [0, 0];
    const [halfTwice, wholeTwice] = roots[0] % 2 === 0 ? [roots[1], roots[0]] : [roots[0], roots[1]];
    const quadText = `2*y*²${B > 0 ? " + " : " − "}${yTerm(B)}`;
    return {
      p: String(v.p),
      q: String(v.q),
      c: String(v.c),
      // (3x + c) − (x + q) = 2x + (c − q); (x + q) − (x − p) = q + p.
      diffA: `2*x*${signed(v.c - v.q)}`,
      diffB: String(v.q + v.p),
      x: halfText(tx),
      xFrac: `{${tx}/2}`,
      quadratic: `${quadText} ${C < 0 ? "−" : "+"} ${Math.abs(C)}`,
      quadMoved: `${quadText} = ${minus(-C)}`,
      // (2y − h)(y − w): h is twice the half root, w the whole root.
      factorised: `(2*y*${signed(-halfTwice)})(*y*${signed(-wholeTwice / 2)})`,
      y: `${halfText(roots[0])}, ${halfText(roots[1])}`,
    };
  },
};
export default maker;
