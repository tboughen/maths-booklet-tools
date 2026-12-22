/**
 * June 2024 1H Q2.
 * (a) Subtract one mixed number from another (different denominators), answer a mixed number.
 * (b) A pupil multiplies a mixed number by a proper fraction correctly as far as the improper fraction N/D (between 1
 *     and 2), then turns it into a wrong mixed number (remainder 2 too small); say what the mistake is.
 * Difficulty kept:
 *   (a) denominators two of 3, 4 and 5 (coprime, so the common denominator is their product, 12 to 20); the first
 *       fraction is the bigger (no exchange); wholes 3 or 4 (improper numerators stay near the exam's size); the answer a mixed number whose fraction part needs no
 *       cancelling (always so with coprime denominators).
 *   (b) the mixed number has 2 wholes; nothing cancels anywhere, so the working's N/D is in lowest terms; N/D lies
 *       between 1 and 2 with a two-digit correct numerator (10 to 30) and the pupil's numerator 2 less, as on the paper;
 *       N at most 60, D at most 40, so the check (N − D) is mental.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { frac, sub } from "../../../engine/fraction";

type V = {
  w1: number; n1: number; d1: number; w2: number; n2: number; d2: number;
  name: string; w: number; n: number; d: number; p: number; q: number;
};

/** Names with the possessive the card uses. */
const NAMES: Record<string, string> = {
  Kevin: "his", Amir: "his", Tom: "his", Ravi: "his", Jack: "his", Leo: "his",
  Sofia: "her", Grace: "her", Mia: "her", Priya: "her", Ella: "her", Zara: "her",
};
const DENS_A = [3, 4, 5];
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const mixedOf = (w: number, n: number, d: number) => frac(w * d + n, d);
/** A fraction over 1 as a mixed number, 2{2/15}. */
const mixedText = (n: number, d: number) => {
  const whole = Math.floor(n / d), top = n % d;
  return top === 0 ? String(whole) : `${whole}{${top}/${d}}`;
};

const workB = (v: V) => {
  const imp = v.w * v.d + v.n, N = imp * v.p, D = v.d * v.q;
  return { imp, N, D, r: N - D, wrong: N - D - 2 };
};

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q2",
  version: 2,
  title: "Subtract mixed numbers; find the mistake in a mixed-number product",
  draw(r) {
    const d1 = r.pick(DENS_A), d2 = r.pick(DENS_A.filter((x) => x !== d1));
    const w1 = r.int(3, 4), d = r.int(2, 5), q = r.int(5, 12);
    return {
      w1, n1: r.int(1, d1 - 1), d1, w2: r.int(1, w1 - 1), n2: r.int(1, d2 - 1), d2,
      name: r.pick(Object.keys(NAMES)), w: 2, n: r.int(1, d - 1), d, p: r.int(2, q - 1), q,
    };
  },
  problems(v) {
    const out: string[] = [];
    const ints = [v.w1, v.n1, v.d1, v.w2, v.n2, v.d2, v.w, v.n, v.d, v.p, v.q];
    if (!ints.every((x) => Number.isInteger(x) && x > 0)) return ["Every number is a positive whole number."];
    // (a)
    if (!DENS_A.includes(v.d1) || !DENS_A.includes(v.d2) || v.d1 === v.d2) out.push("(a) Two different denominators from 3, 4 and 5.");
    if (v.n1 >= v.d1 || v.n2 >= v.d2 || gcd(v.n1, v.d1) !== 1 || gcd(v.n2, v.d2) !== 1) out.push("(a) Proper fractions in lowest terms.");
    if (v.w1 < 3 || v.w1 > 4 || v.w2 < 1 || v.w2 >= v.w1) out.push("(a) Wholes 3 or 4 take away fewer wholes (improper numerators near the exam's size).");
    if (v.n1 * v.d2 <= v.n2 * v.d1) out.push("(a) The first fraction is the bigger (no exchange).");
    // (b)
    if (!(v.name in NAMES)) out.push("(b) A name from the list.");
    if (v.w !== 2) out.push("(b) The mixed number has 2 wholes.");
    if (v.n >= v.d || gcd(v.n, v.d) !== 1 || v.d > 5) out.push("(b) The mixed number's fraction is proper, in lowest terms, denominator at most 5.");
    if (v.p >= v.q || gcd(v.p, v.q) !== 1 || v.q < 5 || v.q > 12) out.push("(b) The second fraction is proper, in lowest terms, denominator 5 to 12.");
    const b = workB(v);
    if (gcd(b.N, b.D) !== 1) out.push("(b) Nothing cancels: the product is in lowest terms.");
    if (!(b.N > b.D && b.N < 2 * b.D)) out.push("(b) The product is between 1 and 2.");
    if (b.r < 10 || b.r > 30) out.push("(b) The correct numerator has two digits (10 to 30).");
    if (b.N > 60 || b.D > 40) out.push("(b) Numerator at most 60 and denominator at most 40.");
    return out;
  },
  answers(v) {
    const a = sub(mixedOf(v.w1, v.n1, v.d1), mixedOf(v.w2, v.n2, v.d2));
    const prod = frac((v.w * v.d + v.n) * v.p, v.d * v.q);
    const rest = sub(prod, frac(1));
    const b = workB(v);
    return {
      "2a": mixedText(a.n, a.d),
      "2b": `{${prod.n}/${prod.d}} = 1{${rest.n}/${rest.d}}, so the ${b.wrong} should be ${rest.n}`,
    };
  },
  checks(v) {
    // (a) wholes and fractions apart over the product of the denominators (coprime), no exchange needed.
    const L = v.d1 * v.d2, whole = v.w1 - v.w2, top = v.n1 * v.d2 - v.n2 * v.d1;
    let t = top, l = L;
    for (let k = t; k > 1; k--) if (t % k === 0 && l % k === 0) { t /= k; l /= k; }
    // (b) multiply the pupil's mixed number back: 1 wrong/D gives D + wrong, which is 2 short of N.
    const b = workB(v);
    const backTop = b.D + b.wrong, correct = b.wrong + (b.N - backTop);
    return {
      "2a": t === 0 ? String(whole) : `${whole}{${t}/${l}}`,
      "2b": `{${b.N}/${b.D}} = 1{${correct}/${b.D}}, so the ${b.wrong} should be ${correct}`,
    };
  },
  key: (v) => `${v.w1} ${v.n1}/${v.d1}-${v.w2} ${v.n2}/${v.d2}|${v.name}|${v.w} ${v.n}/${v.d}x${v.p}/${v.q}`,
  features(v): Features {
    const b = workB(v);
    return {
      aDenominators: v.d1 !== v.d2 && gcd(v.d1, v.d2) === 1 && v.d1 * v.d2 >= 12 && v.d1 * v.d2 <= 20 ? "coprime, 12 to 20" : "other",
      aExchange: v.n1 * v.d2 > v.n2 * v.d1 ? "none" : "exchange",
      aAnswer: (() => { const a = sub(mixedOf(v.w1, v.n1, v.d1), mixedOf(v.w2, v.n2, v.d2)); return a.d > 1 && a.n > a.d ? "mixed number" : "other"; })(),
      bWholes: v.w,
      bCancel: gcd(b.N, b.D) === 1 ? "none" : "cancels",
      bProduct: b.N > b.D && b.N < 2 * b.D ? "between 1 and 2" : "other",
      bNumerator: b.r >= 10 && b.r <= 30 ? "two digits" : "other",
      bSlip: b.r - b.wrong,
    };
  },
  slots(v) {
    const b = workB(v);
    const ans = maker.answers(v);
    const L = v.d1 * v.d2;
    return {
      w1: v.w1, n1: v.n1, d1: v.d1, w2: v.w2, n2: v.n2, d2: v.d2,
      L, i1: (v.w1 * v.d1 + v.n1) * v.d2, i2: (v.w2 * v.d2 + v.n2) * v.d1, f1: v.n1 * v.d2, f2: v.n2 * v.d1,
      ansA: ans["2a"], ansAImp: `{${(v.w1 * v.d1 + v.n1) * v.d2 - (v.w2 * v.d2 + v.n2) * v.d1}/${L}}`,
      name: v.name, his: NAMES[v.name] ?? "their",
      w: v.w, n: v.n, d: v.d, p: v.p, q: v.q, imp: b.imp, N: b.N, D: b.D, r: b.r, wrong: b.wrong, back: b.D + b.wrong,
      ansB: ans["2b"],
    };
  },
};
export default maker;
