/**
 * June 2024 1H Q19: a triangle ABD with C on BD; the two isosceles triangles ABC (AB = AC) and DAB (AD = BD) are similar.
 * Given BC : CD as a ratio, find AB : AD.
 * Method: AB/BC = BD/AB, so AB² = BC × BD and AB : AD = √BC : √BD.
 * Difficulty kept: BC : CD is given in its simplest form, BC and BD = BC + CD are both square numbers (BC 4, 9 or 16,
 * BD at most 121) but CD is not, so AB² = BC × BD is a square, the answer is a whole-number ratio a : b already in its
 * simplest form and nothing about the squares is pointed out (a square CD would invite the naive root of the given
 * ratio). BC is the shorter part, as in the exam's picture, and AB = √(BC × BD) is at most 36 so the mental square
 * root stays near the exam's √100. The non-calculator steps are the same three every time: form the
 * similarity equation, take the square root, write the ratio.
 */
import type { ExamMaker } from "../../maker";
import { frac } from "../../../engine/fraction";

/** BC and CD as the ratio gives them. */
type V = { bc: number; cd: number };

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const root = (n: number) => {
  const r = Math.round(Math.sqrt(n));
  return r * r === n ? r : null;
};
/** Square roots a of BC and b of BD the maker draws from. */
const A_MIN = 2, A_MAX = 4, B_MAX = 11;
/** The largest AB = √(BC × BD): keeps AB² a friendly non-calculator square root. */
const AB_MAX = 36;

/**
 * Every (√BC, √BD) the rules allow, picked evenly so a class set spreads over them: coprime, BC < CD (b² > 2a²), CD not
 * a square, AB = ab ≤ AB_MAX, and never the exam's own 2, 5. Ten pairs.
 */
const PAIRS: [number, number][] = [];
for (let a = A_MIN; a <= A_MAX; a++)
  for (let b = a + 1; b <= B_MAX; b++)
    if (gcd(a, b) === 1 && a * b <= AB_MAX && b * b > 2 * a * a && root(b * b - a * a) === null && !(a === 2 && b === 5)) PAIRS.push([a, b]);

/** How the diagram is drawn (mm): BD across the page, C between B and D, A above the middle of BC (so AB = AC). */
const BD_MM = 82.6;
const r1 = (x: number) => Math.round(x * 10) / 10;
function drawing(v: V) {
  const bd = v.bc + v.cd;
  // The exam draws C a quarter of the way along BD; never closer to B than that, so C's label stays clear of B's.
  const f = Math.min(Math.max(v.bc / bd, 0.25), 0.7);
  const cx = BD_MM * f;
  const ax = cx / 2;
  // A at the height that makes AD = BD when C is a quarter of the way (the exam's shape); kept for every variant so the
  // card's layout and working space never change.
  const ay = Math.sqrt(BD_MM * BD_MM - (BD_MM - BD_MM / 8) ** 2);
  return { cx: r1(cx), dx: BD_MM, ax: r1(ax), ay: r1(ay) };
}
/** Halves and quarters are exact in binary, so two decimal places print them exactly. */
const num = (x: number) => String(Math.round(x * 100) / 100);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q19",
  version: 2,
  // Only 10 value pairs keep the exam's difficulty (BC < CD, CD not square, AB at most 6): a class set repeats some.
  minVariants: 10,
  title: "Ratio of sides from similar isosceles triangles",
  draw(r) {
    const [a, b] = r.pick(PAIRS);
    return { bc: a * a, cd: b * b - a * a };
  },
  problems(v) {
    const out: string[] = [];
    if (!Number.isInteger(v.bc) || !Number.isInteger(v.cd) || v.bc < 1 || v.cd < 1) return ["BC and CD must be positive whole numbers."];
    const a = root(v.bc), b = root(v.bc + v.cd);
    if (a === null || a < A_MIN || a > A_MAX) out.push(`BC must be a square from ${A_MIN * A_MIN} to ${A_MAX * A_MAX}.`);
    if (b === null || b > B_MAX) out.push(`BD = BC + CD must be a square no more than ${B_MAX * B_MAX}.`);
    if (gcd(v.bc, v.cd) !== 1) out.push("The ratio BC : CD is not in its simplest form.");
    if (root(v.cd) !== null) out.push("CD must not be a square (a square CD invites rooting the given ratio).");
    if (v.bc >= v.cd) out.push("BC must be shorter than CD, as in the exam's picture.");
    if (a !== null && b !== null && a * b > AB_MAX) out.push(`AB = √(BC × BD) must be no more than ${AB_MAX}.`);
    return out;
  },
  // First way: AB² = BC × BD from AB/BC = BD/AB, then AB : AD = AB : BD simplified.
  answers(v) {
    const bd = v.bc + v.cd;
    const ab = root(v.bc * bd);
    if (ab === null) return { "19": "AB is not whole" };
    const g = gcd(ab, bd);
    return { "19": `${ab / g} : ${bd / g}` };
  },
  // Second way: the scale factor from ABC to DAB is k with k² = BD/BC; AB : AD = BC·k : BC·k² = 1 : k.
  checks(v) {
    const k2 = frac(v.bc + v.cd, v.bc);
    const n = root(k2.n), d = root(k2.d);
    if (n === null || d === null) return { "19": "scale factor is not rational" };
    const k = frac(n, d);
    return { "19": `${k.d} : ${k.n}` };
  },
  key: (v) => `${v.bc}:${v.cd}`,
  features(v) {
    const bd = v.bc + v.cd;
    const a = root(v.bc), b = root(bd);
    return {
      ratioGiven: gcd(v.bc, v.cd) === 1 ? "simplest form" : "not simplest",
      bcSquare: a !== null ? "square" : "not square",
      bdSquare: b !== null ? "square" : "not square",
      answer: a !== null && b !== null && gcd(a, b) === 1 ? "whole-number ratio in simplest form" : "other",
      cdSquare: root(v.cd) !== null ? "square" : "not square",
      shorterPart: v.bc < v.cd ? "BC" : "CD",
      steps: 3,
    };
  },
  slots(v) {
    const bd = v.bc + v.cd;
    const a = Math.round(Math.sqrt(v.bc)), b = Math.round(Math.sqrt(bd));
    const d = drawing(v);
    return {
      bc: v.bc,
      cd: v.cd,
      bd,
      ab: a * b,
      ab2: v.bc * bd,
      a,
      b,
      // Scale factor BD/AB = b/a as a stacked fraction.
      sf: `{${b}/${a}}`,
      sf2: `{${bd}/${v.bc}}`,
      // Perpendicular height from A: h² = AD² − (BD − ½BC)².
      dm: num(bd - v.bc / 2),
      h2: num(bd * bd - (bd - v.bc / 2) ** 2),
      half: num(v.bc / 2),
      cx: d.cx,
      dx: d.dx,
      ax: d.ax,
      ay: d.ay,
    };
  },
};
export default maker;
