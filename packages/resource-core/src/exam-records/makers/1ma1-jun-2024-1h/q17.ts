/**
 * June 2024 1H Q17: (a) rationalise the denominator of 1 over the square root of a prime p (answer √p over p);
 * (b) simplify fully √(16q) − √q, q square-free, to 3√q.
 * Difficulty kept: (a) numerator 1 and a prime under the root, so the answer is √p/p with nothing to cancel;
 * (b) a two-digit radicand whose largest square factor is 16 (so 4 is a tempting smaller square factor too), one
 * plain √q taken away, and the answer 3√q. Only p and q change.
 */
import type { ExamMaker } from "../../maker";

type V = { p: number; q: number };

// Allowed values (the exam's 7 and 5 included). 2 and 3 are left out of (a): 1/√2 and 1/√3 are the most familiar
// cases and a little easier than the exam's 1/√7.
const PRIMES = [5, 7, 11, 13, 17, 19, 23, 29];
const QS = [2, 3, 5, 6];
// Draw lists: neither exam part is ever repeated, so p ≠ 7 and q ≠ 5 separately (q ≠ 5 also keeps p ≠ q for p = 5).
const DRAW_PRIMES = PRIMES.filter((p) => p !== 7);
const DRAW_QS = QS.filter((q) => q !== 5);
const S = 4; // the root of the largest square factor of the radicand in (b)

const isSquareFree = (n: number) => {
  for (let d = 2; d * d <= n; d++) if (n % (d * d) === 0) return false;
  return n > 1;
};
const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
/** n = k² m with m square-free: [k, m]. */
const splitRoot = (n: number): [number, number] => {
  let k = 1;
  for (let d = Math.floor(Math.sqrt(n)); d >= 2; d--) if (n % (d * d) === 0) { k = d; break; }
  return [k, n / (k * k)];
};
/** Square factors of n bigger than 1. */
const squareFactors = (n: number) => {
  const out: number[] = [];
  for (let d = 2; d * d <= n; d++) if (n % (d * d) === 0) out.push(d * d);
  return out;
};
const surd = (k: number, m: number) => (k === 1 ? `√${m}` : `${k}√${m}`);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q17",
  version: 2,
  title: "Rationalise 1 over a root; simplify a surd difference",
  // The exam's own values are the faithful copy only: no variant repeats either part (p ≠ 7, q ≠ 5).
  draw: (r) => ({ p: r.pick(DRAW_PRIMES), q: r.pick(DRAW_QS) }),
  problems: (v) => [
    ...(PRIMES.includes(v.p) && isPrime(v.p) ? [] : ["The number under the root in (a) is not a prime from the list."]),
    ...(QS.includes(v.q) && isSquareFree(v.q) ? [] : ["The root taken away in (b) is not square-free from the list."]),
    ...(S * S * v.q >= 10 && S * S * v.q <= 99 ? [] : ["The radicand in (b) is not two digits."]),
    ...(v.p !== v.q ? [] : ["Parts (a) and (b) use the same root."]),
  ],
  answers: (v) => ({ "17a": `{√${v.p}/${v.p}}`, "17b": surd(S - 1, v.q) }),
  // Second ways: (a) searched numerically as c√p/d in lowest terms equal to 1/√p; (b) the radicand split by its
  // largest square factor, then the root's value taken away and matched to k√q.
  checks: (v) => {
    let a = "?";
    for (let d = 1; d <= 400 && a === "?"; d++)
      for (let c = 1; c <= 20; c++)
        if (Math.abs((c * Math.sqrt(v.p)) / d - 1 / Math.sqrt(v.p)) < 1e-12) {
          a = c === 1 ? `{√${v.p}/${d}}` : `{${c}√${v.p}/${d}}`;
          break;
        }
    const [k, m] = splitRoot(S * S * v.q);
    const value = Math.sqrt(S * S * v.q) - Math.sqrt(v.q);
    const coef = Math.round(value / Math.sqrt(m));
    const b = Math.abs(coef * Math.sqrt(m) - value) < 1e-9 && m === v.q && k === S ? surd(coef, m) : "?";
    return { "17a": a, "17b": b };
  },
  key: (v) => `${v.p}|${v.q}`,
  features: (v) => {
    const R = S * S * v.q;
    const [k, m] = splitRoot(R);
    return {
      a: isPrime(v.p) ? "1 over √prime, nothing cancels" : "not 1 over √prime",
      bRadicandDigits: String(R).length,
      bLargestSquare: k * k,
      bSquareFactors: squareFactors(R).length,
      bTakeAway: m === v.q ? "plain √q (same surd)" : "a different surd",
      bAnswerCoefficient: k - 1,
    };
  },
  slots: (v) => {
    const R = S * S * v.q;
    return {
      p: v.p,
      q: v.q,
      R,
      sq: S * S,
      s: S,
      ansA: `{√${v.p}/${v.p}}`,
      ansB: surd(S - 1, v.q),
      rootSurd: surd(S, v.q),
      altB: `√${(S - 1) * (S - 1) * v.q}`,
    };
  },
};
export default maker;
