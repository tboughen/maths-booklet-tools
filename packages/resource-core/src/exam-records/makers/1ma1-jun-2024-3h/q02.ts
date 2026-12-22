/**
 * June 2024 3H Q2: (a)(i) a large number given in standard form (two significant figures, a positive power) written as
 * an ordinary number; (a)(ii) a small one (two significant figures, a negative power) the same way; (b) the sum of a
 * × 10^m and b × 10^(m+1) worked out and given in standard form.
 * Difficulty kept: (a) two non-zero significant figures, powers 3 to 5 and −4 to −6 (the exam's 4 and −5 beside
 * them); (b) the smaller power comes first with a one-decimal-place number, the larger with a two-decimal-place number
 * (every digit non-zero), the powers one apart, the answer stays in the larger power (mantissa under 10) with three
 * significant figures, and the addition carries twice when lined up (as 0.97 + 2.45 does), so the same column work.
 * Ordinary numbers are grouped with a space only from 5 digits, as exam papers print them (3400, 53 000).
 */
import type { ExamMaker } from "../../maker";
import { ordinary, ordinaryText, sfFromOrdinary, sfText } from "../../../families/np14-standard-form";

type V = {
  /** (a)(i): a1/10 × 10^n1. */ a1: number; n1: number;
  /** (a)(ii): a2/10 × 10^n2. */ a2: number; n2: number;
  /** (b): p/10 × 10^m + q/100 × 10^(m+1). */ p: number; q: number; m: number;
};

const NB = "\u00a0";
const MINUS = "\u2212";
const tenths = (k: number) => `${Math.floor(k / 10)}.${k % 10}`;
const hundredths = (k: number) => `${Math.floor(k / 100)}.${String(k % 100).padStart(2, "0")}`;
const twoNonZero = (k: number) => k >= 11 && k <= 99 && k % 10 !== 0;
const digitsNonZero = (k: number) => String(k).split("").every((d) => d !== "0");
const sf = (a: string, n: number) => sfText({ a, n });
/** An ordinary number as an exam paper prints it: digits grouped with a space only from 5 digits (3400, 53 000). */
const plain = (s: string) => (s.split(".")[0].length >= 5 ? ordinaryText(s) : s);
const pow = (n: number) => (n < 0 ? `10^{${MINUS}${-n}}` : `10^${n}`);

/** Carries when p/10 and q/100 are lined up at the point and added. */
function carries(v: V): number {
  const pT = v.p % 10, pU = Math.floor(v.p / 10);
  const qH = v.q % 10, qT = Math.floor(v.q / 10) % 10;
  const c1 = pT + qH >= 10 ? 1 : 0;
  const c2 = pU + qT + c1 >= 10 ? 1 : 0;
  return c1 + c2;
}
/** The answer's mantissa in hundredths (the larger power's): q + p/10. */
const sumH = (v: V) => v.q + v.p;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q2",
  version: 2,
  title: "Standard form to ordinary numbers; add in standard form",
  draw: (r) => {
    const nz = () => r.int(1, 9);
    return {
      a1: nz() * 10 + nz(), n1: r.int(3, 5),
      a2: nz() * 10 + nz(), n2: -r.int(4, 6),
      p: nz() * 10 + nz(), q: nz() * 100 + nz() * 10 + nz(), m: r.int(5, 7),
    };
  },
  problems: (v) => {
    const out: string[] = [];
    if (!twoNonZero(v.a1) || !twoNonZero(v.a2)) out.push("Part (a)'s numbers need two non-zero significant figures.");
    if (v.n1 < 3 || v.n1 > 5) out.push("Part (a)(i)'s power is not 3 to 5.");
    if (v.n2 > -4 || v.n2 < -6) out.push("Part (a)(ii)'s power is not −4 to −6.");
    if (v.a1 === v.a2) out.push("Parts (a)(i) and (a)(ii) use the same digits.");
    if (!twoNonZero(v.p)) out.push("Part (b)'s first number needs two non-zero digits.");
    if (v.q < 111 || v.q > 999 || !digitsNonZero(v.q)) out.push("Part (b)'s second number needs three non-zero digits.");
    if (v.m < 5 || v.m > 7) out.push("Part (b)'s smaller power is not 5 to 7.");
    if (carries(v) !== 2) out.push("Part (b)'s addition does not carry twice.");
    const s = sumH(v);
    if (s >= 950) out.push("Part (b)'s answer is too near 10 × the larger power.");
    if (s % 10 === 0 || s % 10 === 5) out.push("Part (b)'s answer needs a last digit that is not 0 or 5.");
    if (Math.floor(s / 10) % 10 === 0) out.push("Part (b)'s answer has a zero middle digit.");
    return out;
  },
  answers: (v) => {
    // Digit strings: the point moves n places.
    const b = sfFromOrdinary(
      String(BigInt(v.p) * 10n ** BigInt(v.m - 1) + BigInt(v.q) * 10n ** BigInt(v.m - 1)),
    );
    return {
      "2ai": plain(ordinary({ a: tenths(v.a1), n: v.n1 })),
      "2aii": plain(ordinary({ a: tenths(v.a2), n: v.n2 })),
      "2b": sf(b.a, b.n),
    };
  },
  // Second way: place-value arithmetic on whole numbers and fixed-point decimals, and (b) by shifting the smaller
  // number into the larger power (p/10 × 10^m = p/100 × 10^(m+1)) before adding mantissas.
  checks: (v) => {
    const whole = v.a1 * 10 ** (v.n1 - 1);
    const big = whole >= 10000 ? whole.toLocaleString("en-GB").replace(/,/g, NB) : String(whole);
    const small = (v.a2 / 10 ** (1 - v.n2)).toFixed(1 - v.n2);
    const s = sumH(v);
    return { "2ai": big, "2aii": small, "2b": sf(hundredths(s), v.m + 1) };
  },
  key: (v) => `${v.a1}|${v.n1}|${v.a2}|${v.n2}|${v.p}|${v.q}|${v.m}`,
  features: (v) => ({
    aiForm: `${v.a1 % 10 ? 2 : 1} s.f., positive power`,
    aiiForm: `${v.a2 % 10 ? 2 : 1} s.f., negative power`,
    bTerms: `${v.p % 10 ? "1 d.p." : "whole"} × 10^m + ${v.q % 10 ? "2 d.p." : "fewer d.p."} × 10^(m+1)`,
    bCarries: carries(v),
    bAnswer: sumH(v) < 1000 && sumH(v) % 10 ? "3 s.f., larger power" : "other",
  }),
  slots: (v) => {
    const s = sumH(v);
    const pOrd = BigInt(v.p) * 10n ** BigInt(v.m - 1), qOrd = BigInt(v.q) * 10n ** BigInt(v.m - 1);
    const g = (x: bigint) => plain(x.toString());
    const twoSf = Math.round(s / 10); // 3.42 → 3.4 (the last digit is never 5)
    return {
      ai: sf(tenths(v.a1), v.n1),
      aii: sf(tenths(v.a2), v.n2),
      bp: sf(tenths(v.p), v.m),
      bq: sf(hundredths(v.q), v.m + 1),
      ansAi: plain(ordinary({ a: tenths(v.a1), n: v.n1 })),
      ansAii: plain(ordinary({ a: tenths(v.a2), n: v.n2 })),
      ansB: sf(hundredths(s), v.m + 1),
      pOrd: g(pOrd), qOrd: g(qOrd), sumOrd: g(pOrd + qOrd),
      wrongPow: `${hundredths(s)}${NB}×${NB}10^*n*`,
      bPow: v.m + 1,
      twoSf: `${tenths(twoSf)}${NB}×${NB}${pow(v.m + 1)}`,
      wrongForm: `${tenths(s)}${NB}×${NB}${pow(v.m)}`,
      ready: `${tenths(v.p)}${NB}×${NB}${pow(v.m)} + ${tenths(v.q)}${NB}×${NB}${pow(v.m)}`,
    };
  },
};
export default maker;
