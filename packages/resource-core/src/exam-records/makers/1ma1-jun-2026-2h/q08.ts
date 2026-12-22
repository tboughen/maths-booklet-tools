/**
 * June 2026 2H Q8: a box holds m items of one kind with mean weight x and n of another with mean weight y. Pupils show
 * that the combined mean is (px + qy)/(p + q): total weight mx + ny over m + n items, then cancel the common factor
 * (the highest common factor of m and n), or work through the ratio m : n = p : q.
 * Difficulty kept: m > n, both two-digit, m + n two-digit; their highest common factor k is 6 to 12 but never 10
 * (the exam's 9: a cancel that needs spotting, never the obvious ten); the simplified ratio p : q has p > q >= 2 (so
 * both letters keep a coefficient), p and q coprime, p + q a single digit (the exam's 4 : 3, total 7).
 */
import type { ExamMaker } from "../../maker";
import { frac, mul, add, fractionText } from "../../../engine/fraction";

/** m of the first kind (mean x), n of the second (mean y). */
type V = { m: number; n: number };

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const PAIRS: [number, number][] = [];
for (let p = 3; p <= 8; p++) for (let q = 2; q < p; q++) if (gcd(p, q) === 1 && p + q <= 9) PAIRS.push([p, q]);
const FACTORS = [6, 7, 8, 9, 11, 12];

const shown = (m: number, n: number, p: number, q: number) =>
  `(${m}x + ${n}y)/${m + n} = (${p}x + ${q}y)/${p + q}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q8",
  version: 1,
  title: "Show an expression for the combined mean of two groups",
  draw(r) {
    const [p, q] = r.pick(PAIRS);
    const k = r.pick(FACTORS);
    const v = { m: k * p, n: k * q };
    return maker.problems(v).length ? null : v;
  },
  problems({ m, n }) {
    const out: string[] = [];
    if (!Number.isInteger(m) || !Number.isInteger(n)) return ["The counts are not whole numbers."];
    if (m <= n) out.push("The first count is not the larger.");
    if (m < 10 || m > 99 || n < 10 || n > 99) out.push("A count is not two-digit.");
    if (m + n > 99) out.push("The total count is not two-digit.");
    const k = gcd(m, n);
    if (!FACTORS.includes(k)) out.push("The highest common factor is not 6 to 12 (not 10).");
    const p = m / k, q = n / k;
    if (q < 2) out.push("One count divides the other, so a letter would have coefficient 1.");
    if (p + q > 9) out.push("The simplified denominator is not a single digit.");
    return out;
  },
  answers({ m, n }) {
    // Cancel the highest common factor of m, n and m + n.
    const k = gcd(gcd(m, n), m + n);
    return { "8": shown(m, n, m / k, n / k) };
  },
  checks({ m, n }) {
    // Second way: the mean is x·m/(m+n) + y·n/(m+n); write both weights over their lowest common denominator.
    const wx = frac(m, m + n), wy = frac(n, m + n);
    const total = add(wx, wy);
    if (fractionText(total) !== "1") return { "8": "the weights do not add to 1" };
    const d = (wx.d * wy.d) / gcd(wx.d, wy.d);
    const p = mul(wx, frac(d)), q = mul(wy, frac(d));
    return { "8": shown(m, n, p.n, q.n) };
  },
  key: ({ m, n }) => `${m}|${n}`,
  features({ m, n }) {
    const k = gcd(m, n);
    const p = m / k, q = n / k;
    return {
      factor: FACTORS.includes(k) ? "6 to 12, not 10" : "other",
      counts: m > n && m <= 99 && n >= 10 && m + n <= 99 ? "two-digit, larger first, total two-digit" : "other",
      ratio: q >= 2 && p > q && gcd(p, q) === 1 && p + q <= 9 ? "p > q >= 2, sum single digit" : "other",
    };
  },
  slots({ m, n }) {
    const k = gcd(m, n);
    const p = m / k, q = n / k;
    return { m, n, k, p, q, total: m + n, pq: p + q };
  },
};
export default maker;
