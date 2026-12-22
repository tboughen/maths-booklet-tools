/**
 * June 2026 2H Q19: triangles ABC and ABT share the side AB. With CA = a, CB = b and AT = mb, P divides AB in the
 * ratio AP : PB = p : q, and CP is parallel to BT. Find m by a vector method.
 * CP = (q/s)a + (p/s)b with s = p + q, and BT = a + (m − 1)b, so parallel means m − 1 = p/q: m = s/q.
 * Difficulty kept: the same five-mark chain (AP or BP, then CP, then BT or CT or a second AT, then compare
 * coefficients, then m). The ratio stays a proper split with P nearer A (p < q), in lowest terms, with a total of 10
 * at most (the exam's 1 : 3 gives quarters), so CP always has two fractional coefficients and m is always an improper
 * fraction that is not whole (as the exam's 4/3). The diagram keeps the exam's shape; only where P sits on AB moves.
 * Only fourteen ratios keep this form, so minVariants is 14.
 */
import type { ExamMaker } from "../../maker";
import { add, answerText, div, equals, frac, mul, sub, type Fraction } from "../../../engine/fraction";

/** AP : PB = p : q. */
type V = { p: number; q: number };

const MAX_TOTAL = 10;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

/** Every ratio that keeps the exam's form (the exam's own 1 : 3 included). */
const RATIOS: V[] = [];
for (let q = 2; q < MAX_TOTAL; q++) for (let p = 1; p < q && p + q <= MAX_TOTAL; p++) if (gcd(p, q) === 1) RATIOS.push({ p, q });

/** First way: CP = CA + AP = a + (p/s)(b − a); BT = BA + AT = a + (m − 1)b; parallel, so the b : a coefficients agree. */
function viaBT(v: V): Fraction {
  const s = v.p + v.q;
  const cpA = sub(frac(1), frac(v.p, s));
  const cpB = frac(v.p, s);
  // BT = k CP: the a coefficients give k = 1 / cpA; then m − 1 = k × cpB.
  const k = div(frac(1), cpA);
  return add(frac(1), mul(k, cpB));
}

/** Second way: CT two routes. CT = CA + AT = a + mb, and CT = CB + BT = b + k CP with CP = CB + BP = b + (q/s)(a − b). */
function viaCT(v: V): Fraction {
  const s = v.p + v.q;
  const bp = frac(v.q, s);
  const cpA = bp; // from (q/s)a
  const cpB = sub(frac(1), bp); // b − (q/s)b
  // a coefficients: 1 = k cpA; b coefficients: m = 1 + k cpB.
  const k = div(frac(1), cpA);
  const m = add(frac(1), mul(k, cpB));
  // Check by putting m back: a + mb − b must be k CP.
  if (!equals(sub(m, frac(1)), mul(k, cpB))) return frac(-1);
  return m;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q19",
  version: 1,
  // Only fourteen ratios p : q with P nearer A, in lowest terms and a total of 10 at most keep the exam's form.
  minVariants: 14,
  title: "Vectors: a point dividing a side in a ratio and a parallel line give an unknown multiple",
  draw(r) {
    const v = r.pick(RATIOS);
    return v.p === 1 && v.q === 3 ? null : { ...v };
  },
  problems(v) {
    if (!Number.isInteger(v.p) || !Number.isInteger(v.q) || v.p < 1 || v.q < 1) return ["The ratio must be two positive whole numbers."];
    const out: string[] = [];
    if (v.p >= v.q) out.push("P must be nearer A (AP : PB with the first number smaller), as the exam's 1 : 3.");
    if (gcd(v.p, v.q) !== 1) out.push("The ratio must be in its lowest terms.");
    if (v.p + v.q > MAX_TOTAL) out.push(`The ratio's total must be ${MAX_TOTAL} at most (the exam's is 4).`);
    return out;
  },
  answers: (v) => ({ "19": answerText(viaBT(v)) }),
  checks: (v) => ({ "19": answerText(viaCT(v)) }),
  key: (v) => `${v.p}:${v.q}`,
  features(v) {
    const m = viaBT(v);
    const s = v.p + v.q;
    return {
      pSide: v.p < v.q ? "nearer A" : "nearer B",
      lowestTerms: gcd(v.p, v.q) === 1 ? "yes" : "no",
      cpCoefficients: frac(v.p, s).d > 1 && frac(v.q, s).d > 1 ? "both fractions" : "a whole one",
      answer: m.d === 1 ? "whole" : m.n > m.d ? "improper fraction" : "proper fraction",
    };
  },
  slots(v) {
    const s = v.p + v.q;
    const m = viaBT(v);
    const pf = answerText(frac(v.p, s)), qf = answerText(frac(v.q, s));
    return {
      p: v.p, q: v.q, s,
      fp: pf, fq: qf,
      // CP = (q/s)a + (p/s)b
      cp: `${qf}**a** + ${pf}**b**`,
      ans: answerText(m),
      mMinus1: answerText(sub(m, frac(1))),
    };
  },
};
export default maker;
