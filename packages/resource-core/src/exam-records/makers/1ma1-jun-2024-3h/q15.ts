/**
 * June 2024 3H Q15, three algebra parts.
 *   (a) Simplify (L − n)² over k(L − n): cancel the one shared bracket, leaving (L − n) over k.
 *   (b) Factorise 3L² + bL + c, where it is (3L + p)(L + q) (leading coefficient 3, constant negative).
 *   (c) Divide (N² − x²) over (x² + Mx) by (x + N) over (x + M): factorise the reversed difference of two squares and
 *       the common factor x, multiply by the reciprocal and cancel two brackets, leaving (N − x) over x.
 * Difficulty kept: (a) a minus bracket, single-digit n and k (k ≠ n), square on top; (b) leading coefficient 3, b
 * positive and at least 2, c negative with a composite size 4 to 12 (several factor pairs to try, as −4 has), no common
 * factor; (c) the number first in the difference of squares (the sign trap stays), N from 2 to 7, M from 2 to 9, M ≠ N,
 * and M ≠ N² (no number repeated between the numerator and x² + Mx, which would invite a false cancel), so the same two
 * brackets cancel and the answer is always (N − x) over x. Letters in (a) and (b) may change.
 */
import type { ExamMaker } from "../../maker";
import { agreesAt, factorText, gcd, m, mul, lin, polyText } from "../../../families/a13-helpers";

type V = { la: string; n: number; k: number; lb: string; p: number; q: number; nc: number; mc: number };

const LETTERS_A = ["a", "b", "c", "d", "m", "n", "p", "t", "w", "y"];
const LETTERS_B = ["k", "m", "n", "p", "t", "w", "y"];
const isComposite = (n: number) => n > 3 && [2, 3].some((d) => n % d === 0 && n !== d);

/* Plain algebra (hyphen minus, x^2), turned into markup by m() only for printing. */
const qa = (v: V) => `{(${v.la} - ${v.n})²/${v.k}(${v.la} - ${v.n})}`;
const ansA = (v: V) => `{${v.la} - ${v.n}/${v.k}}`;
const bCoef = (v: V) => 3 * v.q + v.p;
const cCoef = (v: V) => v.p * v.q;
const polyB = (v: V) => [cCoef(v), bCoef(v), 3];
const ansB = (v: V) => `${factorText(3, v.p, v.lb)}${factorText(1, v.q, v.lb)}`;
const qc = (v: V) => `{${v.nc * v.nc} - x²/x² + ${v.mc}x} ÷ {x + ${v.nc}/x + ${v.mc}}`;
const ansC = (v: V) => `{${v.nc} - x/x}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q15",
  version: 2,
  title: "Cancel a squared bracket; factorise 3k² + bk − c; divide with a reversed difference of two squares",
  draw(r) {
    const la = r.pick(LETTERS_A), lb = r.pick(LETTERS_B);
    const n = r.int(2, 9), k = r.int(2, 9);
    const p = -r.pick([1, 2, 4, 5, 7]), q = r.int(1, 7);
    const nc = r.int(2, 7), mc = r.int(2, 9);
    return { la, n, k, lb, p, q, nc, mc };
  },
  problems(v) {
    const out: string[] = [];
    if (!LETTERS_A.includes(v.la) || !LETTERS_B.includes(v.lb)) out.push("A letter is not one of the lists.");
    if (v.n < 2 || v.n > 9 || v.k < 2 || v.k > 9) out.push("(a): n and k are single digits from 2.");
    if (v.n === v.k) out.push("(a): k differs from n.");
    if (v.p === 0 || v.q === 0 || Math.abs(v.p) > 7 || Math.abs(v.q) > 7) out.push("(b): bracket numbers are 1 to 7 in size.");
    if (gcd(3, v.p) !== 1) out.push("(b): no common factor (p is not a multiple of 3).");
    if (cCoef(v) >= 0) out.push("(b): the constant is negative.");
    if (bCoef(v) < 2 || bCoef(v) > 20) out.push("(b): the k coefficient is positive, 2 to 20.");
    if (!isComposite(-cCoef(v)) || -cCoef(v) > 12) out.push("(b): the constant's size is composite, 4 to 12.");
    if (v.nc < 2 || v.nc > 7 || v.mc < 2 || v.mc > 9) out.push("(c): N is 2 to 7 and M is 2 to 9.");
    if (v.nc === v.mc) out.push("(c): M differs from N.");
    if (v.mc === v.nc * v.nc) out.push("(c): M is not N² (the same number in the numerator and in x² + Mx invites a false cancel the exam does not have).");
    return out;
  },
  answers: (v) => ({ "15a": m(ansA(v)), "15b": m(ansB(v)), "15c": m(ansC(v)) }),
  // Second ways: (a) and (c) the printed answer equals the question's value at test numbers; (b) the brackets expand
  // back to 3L² + bL + c and the answer is printed only if they do.
  checks(v) {
    const xs = [2.55, 7.35, 11.95, 13.45, -5.15];
    const a = agreesAt(ansA(v), v.la, (x) => (x - v.n) ** 2 / (v.k * (x - v.n)), xs) ? m(ansA(v)) : "(a) does not equal the question";
    const expanded = mul(lin(3, v.p), lin(1, v.q));
    const b = expanded.join() === polyB(v).join() ? m(ansB(v)) : "(b) does not expand back";
    const c = agreesAt(ansC(v), "x", (x) => ((v.nc ** 2 - x * x) / (x * x + v.mc * x)) / ((x + v.nc) / (x + v.mc)), xs)
      ? m(ansC(v))
      : "(c) does not equal the question";
    return { "15a": a, "15b": b, "15c": c };
  },
  key: (v) => `${v.n},${v.k}|${v.p},${v.q}|${v.nc},${v.mc}`,
  features: (v) => ({
    a: "minus bracket squared over a number times it",
    bLead: 3,
    bSigns: cCoef(v) < 0 && bCoef(v) > 1 ? "b positive, c negative" : "other",
    bConstant: isComposite(-cCoef(v)) && -cCoef(v) <= 12 ? "composite 4 to 12" : "other",
    c: v.nc !== v.mc ? "reversed difference of squares, two brackets cancel" : "other",
  }),
  slots(v) {
    const L = v.lb, P = Math.abs(v.p), Q = Math.abs(v.q);
    const x2 = `${v.nc * v.nc} − *x*²`;
    return {
      qa: m(qa(v)),
      ansA: m(ansA(v)),
      qb: m(polyText(polyB(v), L, true)),
      ansB: m(ansB(v)),
      // M1: the right brackets with either signs.
      bSignsEither: m(`(3${L} ± ${P})(${L} ± ${Q})`),
      bAlt1: m(`3${L}${factorText(1, v.q, L)} ${v.p < 0 ? "-" : "+"} ${P === 1 ? "" : P}${factorText(1, v.q, L)}`),
      bAlt2: m(`${L}${factorText(3, v.p, L)} ${v.q < 0 ? "-" : "+"} ${Q === 1 ? "" : Q}${factorText(3, v.p, L)}`),
      qc: m(qc(v)),
      ansC: m(ansC(v)),
      ansCAlt: m(`{${v.nc}/x} - 1`),
      nc2: v.nc * v.nc,
      dos: `${x2} = (${v.nc} − *x*)(${v.nc} + *x*)`,
      cf: `*x*² + ${v.mc}*x* = *x*(*x* + ${v.mc})`,
      recip: m(`{${v.nc * v.nc} - x²/x² + ${v.mc}x} × {x + ${v.mc}/x + ${v.nc}}`),
      both: m(`{(${v.nc}-x)(${v.nc}+x)/x(x + ${v.mc})} × {x + ${v.mc}/x + ${v.nc}}`),
      workA: m(`${qa(v)} = ${ansA(v)}`),
      workC: m(`{(${v.nc}-x)(${v.nc}+x)/x(x + ${v.mc})} × {x + ${v.mc}/x + ${v.nc}} = ${ansC(v)}`),
    };
  },
};
export default maker;
