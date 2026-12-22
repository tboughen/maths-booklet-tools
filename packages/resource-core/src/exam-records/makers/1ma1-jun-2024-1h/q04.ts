/**
 * June 2024 1H Q4: a completed two-set Venn diagram of nine consecutive whole numbers (each number written in its
 * region). (a) list the numbers in the complement of the first set; (b) the probability that a number picked at
 * random from the universal set is in the union of the two sets.
 * Difficulty kept: nine consecutive two-digit numbers in no rule-based pattern; every region holds numbers (first set
 * only 1 to 3, both 1 or 2, second set only 1 to 3, outside 4 or 5), so the complement is always the second set's
 * own part AND the outside numbers (the trap in (a)), 5 to 7 numbers long; the union holds 4 or 5 of the 9, so the
 * fraction out of 9 never simplifies.
 */
import type { ExamMaker } from "../../maker";
import { answerText, frac, sub } from "../../../engine/fraction";

type V = { p: string; q: string; pOnly: number[]; both: number[]; qOnly: number[]; out: number[] };

const PAIRS: readonly [string, string][] = [["P", "Q"], ["A", "B"], ["S", "T"], ["M", "N"], ["C", "D"], ["F", "G"]];
const N = 9;

const list = (xs: number[]) => [...xs].sort((a, b) => a - b).join(", ");
const universe = (v: V) => [...v.pOnly, ...v.both, ...v.qOnly, ...v.out].sort((a, b) => a - b);
const sorted = (xs: number[]) => xs.every((x, i) => i === 0 || xs[i - 1] < x);
const sizesOk = (a: number, i: number, b: number, o: number) =>
  a >= 1 && a <= 3 && i >= 1 && i <= 2 && b >= 1 && b <= 3 && (o === 4 || o === 5) && a + i + b + o === N && b + o >= 5 && b + o <= 7;

const SIZES: [number, number, number, number][] = [];
for (let a = 1; a <= 3; a++) for (let i = 1; i <= 2; i++) for (let b = 1; b <= 3; b++) {
  const o = N - a - i - b;
  if (sizesOk(a, i, b, o)) SIZES.push([a, i, b, o]);
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q4",
  version: 1,
  title: "Complement and union probability from a Venn diagram of numbers",
  draw: (r) => {
    const start = r.int(10, 21);
    const [p, q] = r.pick(PAIRS);
    const [a, i, b] = r.pick(SIZES);
    const nums = r.shuffle(Array.from({ length: N }, (_, k) => start + k));
    const take = (from: number, n: number) => nums.slice(from, from + n).sort((x, y) => x - y);
    return { p, q, pOnly: take(0, a), both: take(a, i), qOnly: take(a + i, b), out: take(a + i + b, N - a - i - b) };
  },
  problems: (v) => {
    const u = universe(v);
    const out: string[] = [];
    if (!PAIRS.some(([p, q]) => p === v.p && q === v.q)) out.push("The set letters are not one of the pairs.");
    if (u.length !== N || !u.every((x, k) => Number.isInteger(x) && x === u[0] + k)) out.push("The universal set is not nine different consecutive whole numbers.");
    if (u[0] < 10 || u[N - 1] > 99) out.push("The numbers are not all two-digit.");
    if (![v.pOnly, v.both, v.qOnly, v.out].every(sorted)) out.push("A region's numbers are not in order.");
    if (!sizesOk(v.pOnly.length, v.both.length, v.qOnly.length, v.out.length)) out.push("The region sizes are not like the exam's (1-3, 1-2, 1-3, 4-5; complement 5 to 7).");
    return out;
  },
  answers: (v) => ({
    "4a": list([...v.qOnly, ...v.out]),
    "4b": answerText(frac(v.pOnly.length + v.both.length + v.qOnly.length, N)),
  }),
  // Second way: test every number of the universal set for membership of P (and of Q); the union is everything
  // minus the outside region.
  checks: (v) => {
    const inP = new Set([...v.pOnly, ...v.both]);
    const inQ = new Set([...v.qOnly, ...v.both]);
    const u = universe(v);
    const union = sub(frac(1), frac(u.filter((x) => !inP.has(x) && !inQ.has(x)).length, u.length));
    return { "4a": u.filter((x) => !inP.has(x)).join(", "), "4b": answerText(union) };
  },
  key: (v) => `${v.p}${v.q}|${v.pOnly}|${v.both}|${v.qOnly}|${v.out}`,
  features: (v) => {
    const k = v.pOnly.length + v.both.length + v.qOnly.length;
    const compl = v.qOnly.length + v.out.length;
    return {
      universe: `${universe(v).length} consecutive two-digit numbers`,
      regions: [v.pOnly, v.both, v.qOnly, v.out].every((r) => r.length > 0) ? "every region filled" : "an empty region",
      complement: compl >= 5 && compl <= 7 ? "5 to 7 numbers, from two regions" : `${compl} numbers`,
      union: (k === 4 || k === 5) ? "4 or 5 out of 9, already simplest" : `${k} out of 9`,
    };
  },
  slots: (v) => {
    const k = v.pOnly.length + v.both.length + v.qOnly.length;
    return {
      P: v.p,
      Q: v.q,
      pOnly: list(v.pOnly),
      both: list(v.both),
      qOnly: list(v.qOnly),
      out: list(v.out),
      compl: list([...v.qOnly, ...v.out]),
      union: list([...v.pOnly, ...v.both, ...v.qOnly]),
      k,
      n: N,
      kMax: N - 1,
      prob: answerText(frac(k, N)),
    };
  },
};
export default maker;
