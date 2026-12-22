/**
 * June 2024 3H Q16: f(x) = A/(x + p) and g(x) = c − dx. (a) evaluate f at a negative whole number; (b) evaluate the
 * composite fg at a small positive whole number; (c) evaluate the inverse g⁻¹ at a positive whole number.
 * Difficulty kept: A is a whole number with many factors (12 to 36) over x + p with p from 1 to 3; (a) the input is
 * negative and x + p is −2 to −4, so the answer is a negative whole number (never just −A); (b) g gives a small
 * positive whole number and f of it is a whole number from 2 to 12; (c) g is c − dx with 4 ≤ c ≤ 9 and 3 ≤ d ≤ 7
 * (a decreasing linear function, so the inverse needs care with the sign), and g⁻¹(t) = (c − t)/d is a positive
 * proper fraction in its lowest terms (never a whole number), with t a positive whole number below c.
 */
import type { ExamMaker } from "../../maker";
import { answerText, div, frac, sub, type Fraction } from "../../../engine/fraction";

/** f(x) = A/(x + p); g(x) = c − dx; a0 = the input in (a), b0 = the input in (b), t = the input of g⁻¹ in (c). */
type V = { A: number; p: number; c: number; d: number; a0: number; b0: number; t: number };

const AS = [12, 18, 20, 24, 30, 36];
const PINNED_KEY = "12|1|5|3|-3|1|4";

const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

const g = (v: V, x: number) => v.c - v.d * x;
const fWhole = (v: V, x: number) => v.A / (x + v.p);
/** Inverse by rearranging y = c − dx: x = (c − y)/d. */
const gInv = (v: V, y: number): Fraction => frac(v.c - y, v.d);

const key = (v: V) => `${v.A}|${v.p}|${v.c}|${v.d}|${v.a0}|${v.b0}|${v.t}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q16",
  version: 1,
  title: "Evaluate f, a composite fg and an inverse g⁻¹",
  draw: (r) => {
    const v: V = {
      A: r.pick(AS),
      p: r.int(1, 3),
      c: r.int(4, 9),
      d: r.int(3, 7),
      a0: 0,
      b0: r.int(1, 2),
      t: 0,
    };
    v.a0 = r.int(-4, -2) - v.p;
    v.t = v.c - r.int(1, v.d - 1);
    if (maker.problems(v).length) return null;
    return key(v) === PINNED_KEY ? null : v;
  },
  problems: (v) => {
    const out: string[] = [];
    if (!AS.includes(v.A)) out.push("The numerator of f is not 12, 18, 20, 24, 30 or 36.");
    if (!(Number.isInteger(v.p) && v.p >= 1 && v.p <= 3)) out.push("f's denominator is not x + 1, x + 2 or x + 3.");
    if (!(Number.isInteger(v.c) && v.c >= 4 && v.c <= 9)) out.push("g's constant is not 4 to 9.");
    if (!(Number.isInteger(v.d) && v.d >= 3 && v.d <= 7) || v.d === v.c) out.push("g's coefficient is not 3 to 7 (and different from the constant).");
    const s = v.a0 + v.p;
    if (!(Number.isInteger(v.a0) && s >= -4 && s <= -2)) out.push("In (a), x + p is not −2, −3 or −4.");
    else if (v.A % s !== 0) out.push("f(a) is not a whole number.");
    if (!(Number.isInteger(v.b0) && v.b0 >= 1 && v.b0 <= 2)) out.push("The input in (b) is not 1 or 2.");
    const gb = g(v, v.b0);
    if (gb < 1) out.push("g of the input in (b) is not a positive whole number.");
    else {
      const fb = fWhole(v, gb);
      if (!Number.isInteger(fb) || fb < 2 || fb > 12) out.push("fg(b) is not a whole number from 2 to 12.");
    }
    const num = v.c - v.t;
    if (!(Number.isInteger(v.t) && v.t >= 1 && num >= 1 && num < v.d)) out.push("g⁻¹(t) is not a positive proper fraction.");
    else if (gcd(num, v.d) !== 1) out.push("g⁻¹(t) is not in its lowest terms as (c − t)/d.");
    return out;
  },
  answers: (v) => ({
    "16a": minus(fWhole(v, v.a0)),
    "16b": minus(fWhole(v, g(v, v.b0))),
    "16c": answerText(gInv(v, v.t)),
  }),
  // Second ways: exact fractions; fg as one expression A/(c − dx + p) at b0; solve c − dx = t as dx = c − t.
  checks: (v) => ({
    "16a": answerText(div(frac(v.A), frac(v.a0 + v.p))),
    "16b": answerText(div(frac(v.A), frac(v.c + v.p - v.d * v.b0))),
    "16c": answerText(div(sub(frac(v.c), frac(v.t)), frac(v.d))),
  }),
  key,
  features: (v) => {
    const fa = v.A / (v.a0 + v.p);
    const fb = v.A / (g(v, v.b0) + v.p);
    const ci = gInv(v, v.t);
    return {
      f: "whole-number numerator over x + p",
      g: "c − dx (decreasing linear)",
      aAnswer: Number.isInteger(fa) && fa < 0 && fa !== -v.A ? "negative whole number" : "other",
      bInner: g(v, v.b0) >= 1 ? "positive whole number" : "other",
      bAnswer: Number.isInteger(fb) && fb >= 2 ? "positive whole number" : "other",
      cAnswer: ci.d > 1 && ci.n > 0 && ci.n < ci.d ? "positive proper fraction" : "other",
    };
  },
  slots: (v) => {
    const gb = g(v, v.b0);
    const ci = gInv(v, v.t);
    return {
      A: v.A,
      p: v.p,
      c: v.c,
      d: v.d,
      a0: minus(v.a0),
      b0: v.b0,
      t: v.t,
      aDen: minus(v.a0 + v.p),
      aAns: minus(fWhole(v, v.a0)),
      gb,
      gbp: gb + v.p,
      bAns: minus(fWhole(v, gb)),
      cNum: v.c - v.t,
      cAns: answerText(ci),
    };
  },
};
export default maker;
