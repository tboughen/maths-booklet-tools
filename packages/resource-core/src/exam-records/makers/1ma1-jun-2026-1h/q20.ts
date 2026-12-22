/**
 * June 2026 1H Q20 (non-calculator): a trapezium has parallel sides (p − √2) cm and (q + r√2) cm and perpendicular
 * height (s − √8) cm. Pupils simplify √8 = 2√2, add the parallel sides, multiply by the height (expanding a pair of
 * surd brackets, four terms) and halve, giving the area as a + b√2 with a and b whole numbers.
 * Difficulty kept: the same three forms (the top side always minus one √2; the bottom side a whole number plus r√2
 * with r from 3 to 6; the height always s − √8, so the same simplification is needed), the parallel sum A + B√2 with B
 * odd (halving it first gives halves, as on the exam) and s even (halving the height gives whole numbers, as on the
 * exam), every expansion term with the exam's signs, and a, b positive whole numbers (b at least 2, a at most 40). The
 * top side is always clearly shorter than the bottom side, as the fixed picture shows. The exam's answer is never drawn.
 */
import type { ExamMaker } from "../../maker";
import { add, frac, mul, type Fraction } from "../../../engine/fraction";

/** Top (p − √2), bottom (q + r√2), height (s − √8), all in cm. */
type V = { p: number; q: number; r: number; s: number };

const R2 = Math.SQRT2;
const sumA = (v: V) => v.p + v.q;
const sumB = (v: V) => v.r - 1;
/** The whole product (A + B√2)(s − 2√2) = P + Q√2, before halving. */
const prodP = (v: V) => sumA(v) * v.s - 4 * sumB(v);
const prodQ = (v: V) => sumB(v) * v.s - 2 * sumA(v);
const surd = (k: number) => (k === 1 ? "√2" : `${k}√2`);
const form = (a: number, b: number) => `${a} + ${surd(b)}`;
const fText = (f: Fraction) => (f.d === 1 ? String(f.n) : `${f.n}/${f.d}`);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q20",
  version: 1,
  title: "Area of a trapezium with surd lengths, as a + b√2",
  draw(r) {
    const v: V = { p: r.int(3, 8), q: r.int(1, 6), r: r.pick([4, 6]), s: r.pick([4, 6, 8]) };
    // Never the exam's own answer.
    if (prodP(v) / 2 === 12 && prodQ(v) / 2 === 3) return null;
    return v;
  },
  problems(v) {
    const out: string[] = [];
    if (![v.p, v.q, v.r, v.s].every(Number.isInteger)) return ["A value is not a whole number."];
    if (v.p < 3 || v.p > 8) out.push("The top side's whole number is not 3 to 8.");
    if (v.q < 1 || v.q > 6) out.push("The bottom side's whole number is not 1 to 6.");
    if (v.r < 3 || v.r > 6) out.push("The bottom side's √2 coefficient is not 3 to 6.");
    if (v.s < 4 || v.s > 8) out.push("The height's whole number is not 4 to 8 (it must exceed √8).");
    const top = v.p - R2, bottom = v.q + v.r * R2;
    if (bottom - top < 1.5) out.push("The top side is not clearly shorter than the bottom side, as the picture shows.");
    const P = prodP(v), Q = prodQ(v);
    if (P % 2 !== 0 || Q % 2 !== 0) out.push("The area's parts are not whole numbers.");
    if (P / 2 < 2 || P / 2 > 40) out.push("a is not from 2 to 40.");
    if (Q / 2 < 2) out.push("b is not 2 or more.");
    return out;
  },
  answers: (v) => ({ "20": form(prodP(v) / 2, prodQ(v) / 2) }),
  // Second way: halve the parallel sum first (as exact fractions), then multiply by the height, using √2 × √2 = 2.
  checks(v) {
    const x1 = frac(sumA(v), 2), y1 = frac(sumB(v), 2), x2 = frac(v.s), y2 = frac(-2);
    const a = add(mul(x1, x2), mul(frac(2), mul(y1, y2)));
    const b = add(mul(x1, y2), mul(x2, y1));
    return { "20": a.d === 1 && b.d === 1 ? form(a.n, b.n) : `${fText(a)} + ${fText(b)}√2` };
  },
  key: (v) => `${v.p}|${v.q}|${v.r}|${v.s}`,
  features: (v) => ({
    forms: "(p − √2), (q + r√2), (s − √8)",
    sumSurdCoefficient: sumB(v) % 2 === 0 ? "even" : "odd",
    heightWhole: v.s % 2 === 0 ? "even" : "odd",
    answer: prodP(v) > 0 && prodQ(v) > 0 && prodP(v) % 2 === 0 && prodQ(v) % 2 === 0 ? "a + b√2, a and b positive whole numbers" : "other",
  }),
  slots(v) {
    const A = sumA(v), B = sumB(v), P = prodP(v), Q = prodQ(v);
    return {
      top: `(${v.p} − √2) cm`,
      bottom: `(${v.q} + ${surd(v.r)}) cm`,
      height: `(${v.s} − √8) cm`,
      p: v.p,
      q: v.q,
      r: surd(v.r),
      s: v.s,
      sum: form(A, B),
      halfS: v.s / 2,
      t1: A * v.s,
      t2: surd(2 * A),
      t3: surd(B * v.s),
      t4: 4 * B,
      t2h: surd(A),
      t3h: surd((B * v.s) / 2),
      t1h: (A * v.s) / 2,
      t4h: 2 * B,
      P,
      Q: surd(Q),
      ans: form(P / 2, Q / 2),
      a: P / 2,
      b: Q / 2,
    };
  },
};
export default maker;
