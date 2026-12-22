/**
 * June 2024 3H Q19: R = P ÷ Q, with P given in standard form to 3 significant figures and Q in standard form to
 * 2 significant figures; find the lower bound of R as an ordinary number to the nearest integer.
 * Difficulty kept: P's mantissa has 3 s.f. (last digit not 0) and Q's 2 s.f. (last digit not 0); both powers of ten
 * are positive with P's three more than Q's, so the answer is a four-digit whole number; the mantissa ratio stays
 * near the exam's (1.2 to 2.5), and the exact lower bound is never within 0.05 of a half, so rounding is never
 * borderline. The pupil must pick P's lower bound and Q's upper bound.
 */
import type { ExamMaker } from "../../maker";
import { div, frac, type Fraction } from "../../../engine/fraction";

/** pm = P's mantissa in hundredths (588 is 5.88), pe = P's power of ten; qm = Q's mantissa in tenths (36 is 3.6), qe. */
type V = { pm: number; pe: number; qm: number; qe: number };

const PES = [7, 8, 9];
const GAP = 3;
const PINNED_KEY = "588|8|36|5";
const key = (v: V) => `${v.pm}|${v.pe}|${v.qm}|${v.qe}`;

/** The exact lower bound: (pm − ½)/100 × 10^pe ÷ ((qm + ½)/10 × 10^qe) = (2pm − 1) × 10^(pe − qe − 1) ÷ (2qm + 1). */
const lbExact = (v: V): Fraction => div(frac((2 * v.pm - 1) * 10 ** (v.pe - v.qe - 1)), frac(2 * v.qm + 1));
/** Nearest integer by whole numbers: floor((2n + d) ÷ 2d). */
const roundFrac = (f: Fraction) => Math.floor((2 * f.n + f.d) / (2 * f.d));
/** Second way: the bounds as ordinary numbers in floating point, divided, then rounded. */
const lbFloat = (v: V) => ((v.pm - 0.5) * 10 ** (v.pe - 2)) / ((v.qm + 0.5) * 10 ** (v.qe - 1));

const ratio = (v: V) => v.pm / 100 / (v.qm / 10);
const fracPart = (v: V) => { const f = lbExact(v); return (f.n % f.d) / f.d; };

/** "3.65" → "3.649̇ (3.64999…)": the final 5 written as 4 followed by 9 recurring (the same value). */
const nineRec = (b: string) => {
  const head = b.slice(0, -1);
  return `${head}49\u0307 (${head}4999…)`;
};

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q19",
  version: 1,
  title: "Lower bound of a quotient of numbers in standard form",
  draw: (r) => {
    const pe = r.pick(PES);
    const v = { pm: r.int(101, 999), pe, qm: r.int(11, 99), qe: pe - GAP };
    return key(v) === PINNED_KEY ? null : v;
  },
  problems: (v) => {
    const out: string[] = [];
    if (!Number.isInteger(v.pm) || v.pm < 101 || v.pm > 999 || v.pm % 10 === 0) out.push("P's mantissa is not 3 s.f. from 1.01 to 9.99 ending in a non-zero digit.");
    if (!Number.isInteger(v.qm) || v.qm < 11 || v.qm > 99 || v.qm % 10 === 0) out.push("Q's mantissa is not 2 s.f. from 1.1 to 9.9 ending in a non-zero digit.");
    if (!PES.includes(v.pe) || v.qe !== v.pe - GAP) out.push("The powers of ten are not 7, 8 or 9 for P and three less for Q.");
    const r = ratio(v);
    if (r < 1.2 || r > 2.5) out.push("P's mantissa is not 1.2 to 2.5 times Q's.");
    if (Math.abs(fracPart(v) - 0.5) < 0.05) out.push("The lower bound is too close to a half: rounding would be borderline.");
    return out;
  },
  answers: (v) => ({ "19": String(roundFrac(lbExact(v))) }),
  checks: (v) => ({ "19": String(Math.round(lbFloat(v))) }),
  key,
  features: (v) => {
    const a = roundFrac(lbExact(v));
    return {
      pSigFigs: v.pm % 10 !== 0 ? 3 : 2,
      qSigFigs: v.qm % 10 !== 0 ? 2 : 1,
      powerGap: v.pe - v.qe,
      powersPositive: v.qe > 0 ? "yes" : "no",
      answerDigits: String(a).length,
    };
  },
  slots: (v) => {
    const f = lbExact(v);
    const a = roundFrac(f);
    const exact = f.n / f.d;
    return {
      P: (v.pm / 100).toFixed(2),
      Pe: String(v.pe),
      Q: (v.qm / 10).toFixed(1),
      Qe: String(v.qe),
      Plb: ((2 * v.pm - 1) / 200).toFixed(3),
      Pub: ((2 * v.pm + 1) / 200).toFixed(3),
      Qlb: ((2 * v.qm - 1) / 20).toFixed(2),
      Qub: ((2 * v.qm + 1) / 20).toFixed(2),
      // An upper bound (always ending in 5) written with that 5 as a 4 then 9 recurring: 3.65 as 3.649̇ (3.64999…).
      PubRec: nineRec(((2 * v.pm + 1) / 200).toFixed(3)),
      QubRec: nineRec(((2 * v.qm + 1) / 20).toFixed(2)),
      digits: [5 * (2 * v.pm - 1), 5 * (2 * v.pm + 1), 5 * (2 * v.qm - 1), 5 * (2 * v.qm + 1)].join(", "),
      R: String(a),
      exact: `${(Math.floor(exact * 100) / 100).toFixed(2)}...`,
      lo: String(Math.floor(exact)),
      hi: String(Math.ceil(exact)),
    };
  },
};
export default maker;
