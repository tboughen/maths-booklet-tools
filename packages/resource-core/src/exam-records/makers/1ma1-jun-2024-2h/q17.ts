/**
 * June 2024 2H Q17: three similar solids of one material. Two masses give the first two heights' ratio (cube roots);
 * the second and third solids' total surface areas give their heights' ratio (square roots). Combine the two ratios
 * into one three-part ratio of heights in its simplest form.
 * Difficulty kept: masses are cubes a³ < b³ (a, b coprime, b/a at most 1.5, so the length ratio a : b is already
 * simplest and its decimal form is not whole); areas are (kp)² and k² with k ≥ 2, so the square-root ratio kp : k
 * simplifies to p : 1; b and p are coprime and both above 1, so both ratios must be scaled to meet (the shared term
 * becomes b × p). The third solid is the smallest and the second the largest, as the picture shows.
 * The answer a·p : b·p : b depends only on (a, b, p); k only changes the areas. So the key is (a, b, p): a new k alone
 * is not a new question, and the exam's (4, 5, 3) is never drawn. 17 triples keep every rule, 16 besides the exam's.
 */
import type { ExamMaker } from "../../maker";
import { frac, mul, type Fraction } from "../../../engine/fraction";

type V = { a: number; b: number; k: number; p: number };

const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
const lcm = (x: number, y: number) => (x / gcd(x, y)) * y;
const ratio = (xs: number[]) => xs.join(" : ");

const PAIRS: [number, number][] = [];
for (let a = 2; a <= 7; a++) for (let b = a + 1; b <= 7; b++) if (gcd(a, b) === 1 && b <= 1.5 * a) PAIRS.push([a, b]);
/** Answer-determining triples (a, b, p) with b and p coprime, the exam's own (4, 5, 3) left out. */
const TRIPLES: [number, number, number][] = [];
for (const [a, b] of PAIRS) for (let p = 2; p <= 5; p++) if (gcd(b, p) === 1 && !(a === 4 && b === 5 && p === 3)) TRIPLES.push([a, b, p]);

/** First way: simplify each ratio, then scale so the middle term matches (LCM). */
function heights(v: V): number[] {
  const g = gcd(v.k * v.p, v.k);
  const mp = [(v.k * v.p) / g, v.k / g];
  const m = lcm(v.b, mp[0]);
  return [(v.a * m) / v.b, m, (mp[1] * m) / mp[0]];
}

/** Second way: heights relative to the third solid as exact fractions from the given masses and areas, then cleared. */
function heightsFromGivens(v: V): number[] {
  const root = (x: number, n: number) => Math.round(x ** (1 / n));
  const hM_over_hP = frac(root(v.k * v.k * v.p * v.p, 2), root(v.k * v.k, 2));
  const hL_over_hM = frac(root(v.a ** 3, 3), root(v.b ** 3, 3));
  const rel: Fraction[] = [mul(hL_over_hM, hM_over_hP), hM_over_hP, frac(1)];
  const d = rel.reduce((s, f) => lcm(s, f.d), 1);
  const ints = rel.map((f) => (f.n * d) / f.d);
  const g = ints.reduce((s, x) => gcd(s, x));
  return ints.map((x) => x / g);
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q17",
  version: 2,
  minVariants: 16,
  title: "Ratio of heights of three similar solids from masses and surface areas",
  draw(r) {
    const [a, b, p] = r.pick(TRIPLES);
    const k = r.int(Math.max(2, Math.ceil(8 / p)), Math.min(6, Math.floor(20 / p)));
    return { a, b, k, p };
  },
  problems(v) {
    const out: string[] = [];
    if (!PAIRS.some(([a, b]) => a === v.a && b === v.b)) out.push("The mass cube roots are not a coprime pair from 2 to 7 with b/a at most 1.5.");
    if (v.p < 2 || v.p > 5) out.push("The area ratio's square root is not 2 to 5 : 1.");
    if (v.k < 2 || v.k > 6) out.push("The third solid's area is not a square of 2 to 6.");
    if (v.k * v.p > 20) out.push("The second solid's area is over 400 cm².");
    if (v.k * v.p < 8) out.push("The second solid's area is under 64 cm².");
    if (gcd(v.b, v.p) !== 1) out.push("The shared term would not need both ratios scaled (b and p share a factor).");
    const h = heights(v);
    if (!(h[2] < h[0] && h[0] < h[1])) out.push("The heights are not in the picture's order (third smallest, second largest).");
    return out;
  },
  answers: (v) => ({ "17": ratio(heights(v)) }),
  checks: (v) => ({ "17": ratio(heightsFromGivens(v)) }),
  key: (v) => `${v.a}|${v.b}|${v.p}`,
  features: (v) => ({
    massRoots: "coprime whole cube roots, ratio not whole",
    areaRoots: gcd(v.k * v.p, v.k) === v.k && v.k > 1 ? "whole square roots simplifying to n : 1" : "other",
    combine: gcd(v.b, v.p) === 1 && v.b > 1 && v.p > 1 ? "both ratios scaled" : "other",
  }),
  slots(v) {
    const h = heights(v);
    return {
      mL: v.a ** 3,
      mM: v.b ** 3,
      aM: (v.k * v.p) ** 2,
      aP: v.k ** 2,
      rL: v.a,
      rM: v.b,
      sM: v.k * v.p,
      sP: v.k,
      p: v.p,
      tLM: ratio([v.a * v.p, v.b * v.p]),
      tMP: ratio([v.p * v.b, v.b]),
      ans: ratio(h),
    };
  },
};
export default maker;
