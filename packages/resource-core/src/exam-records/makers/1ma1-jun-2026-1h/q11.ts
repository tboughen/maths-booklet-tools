/**
 * June 2026 1H Q11.
 * (a) Simplify a stacked fraction c·q x^a y^b over c x y^e: divide the numbers, subtract the indices, so q x^(a−1) y^(b−e).
 * (b) A named pupil solves {(2d − 2)x − s}/2d + {x + s}/d = R. Their working writes the second fraction over 2d but
 *     doubles only the x term (2x + s, not 2x + 2s); the constants then cancel and they get x = R. The pupil says what
 *     the mistake is. The correct solution is x = R − s/2d, a mixed number.
 * Difficulty kept: (a) the bottom has x with no written index and y squared or cubed, the numbers divide exactly to a
 * times-table fact (divisor and answer 2 to 9, top two-digit), and every letter keeps an index of 2 or more (nothing
 * cancels completely, no negative index). (b) the multiplier between the denominators is always 2, the first top is
 * "px − s" and the second "x + s" (so the wrong working cancels the constants and gives a neat whole x = R exactly as
 * the exam's does), the wrong working has the same four lines, and the correct answer is a mixed number with a proper
 * fraction s/2d in lowest terms.
 */
import type { ExamMaker } from "../../maker";
import { add, div, equals, frac, mul, sub, type Fraction } from "../../../engine/fraction";

type V = {
  /** Who does the working. */
  name: string;
  /** (a): bottom coefficient c, answer coefficient q, top x index xa, top y index yb, bottom y index ye. */
  c: number; q: number; xa: number; yb: number; ye: number;
  /** (b): second denominator d (first is 2d), constant s, right-hand side R. */
  d: number; s: number; R: number;
};

const NAMES: readonly (readonly [string, "she" | "he"])[] = [
  ["Florrie", "she"], ["Amira", "she"], ["Jess", "she"], ["Priya", "she"], ["Megan", "she"], ["Hannah", "she"],
  ["Tom", "he"], ["Ravi", "he"], ["Owen", "he"], ["Liam", "he"], ["Callum", "he"], ["Yusuf", "he"],
];
const pronoun = (name: string) => NAMES.find(([n]) => n === name)?.[1] ?? "she";
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const MINUS = "−";

/** Plain algebra as card maths: letters italic outside stacked fractions, true minus signs. */
const m = (plain: string) =>
  plain
    .split(/(\{[^{}]*\})/)
    .map((p) => (p.startsWith("{") ? p.replace(/-/g, MINUS) : p.replace(/-/g, MINUS).replace(/(^|[^^A-Za-z])([A-Za-z]+)/g, (_x, pre: string, w: string) => `${pre}*${w}*`)))
    .join("");
const idx = (b: string, e: number) => (e === 1 ? b : `${b}^${e}`);

// ---------- (a) ----------
const answerA = (v: V) => m(`${v.q}${idx("x", v.xa - 1)}${idx("y", v.yb - v.ye)}`);
/** Second way: write every factor out, cancel matching letters one at a time, count what is left. */
function checkA(v: V): string {
  const top = [...Array<string>(v.xa).fill("x"), ...Array<string>(v.yb).fill("y")];
  for (const l of ["x", ...Array<string>(v.ye).fill("y")]) top.splice(top.indexOf(l), 1);
  // The numbers by repeated subtraction: how many times the bottom number goes into the top.
  let rest = v.c * v.q, coef = 0;
  while (rest >= v.c) { rest -= v.c; coef++; }
  if (rest !== 0) throw new Error("The numbers do not divide exactly.");
  const nx = top.filter((l) => l === "x").length, ny = top.filter((l) => l === "y").length;
  return m(`${coef}${idx("x", nx)}${idx("y", ny)}`);
}

// ---------- (b) ----------
const D = (v: V) => 2 * v.d;
const P = (v: V) => 2 * v.d - 2;
const mixed = (f: Fraction) => `${Math.floor(f.n / f.d)}{${f.n % f.d}/${f.d}}`;
/** Correct solution: multiply both sides by 2d, (px − s) + 2(x + s) = 2dR, so 2d·x = 2dR − s. */
const rightX = (v: V) => div(frac(D(v) * v.R - (2 * v.s - v.s)), frac(P(v) + 2));
/** Second way: her working dropped s/2d from the left, so the true x is R − s/2d; checked by putting it back in. */
function rightX2(v: V): Fraction {
  const x = sub(frac(v.R), frac(v.s, D(v)));
  const lhs = add(div(sub(mul(frac(P(v)), x), frac(v.s)), frac(D(v))), div(add(x, frac(v.s)), frac(v.d)));
  if (!equals(lhs, frac(v.R))) throw new Error("The corrected x does not solve the equation.");
  return x;
}
const reasonB = (v: V, x: Fraction, twoS: number) => {
  const p = pronoun(v.name);
  return `${p === "she" ? "She" : "He"} did not multiply the ${v.s} by 2: it should be ${m(`2x + ${twoS}`)}, not ${m(`2x + ${v.s}`)} (so ${m("x")} = ${mixed(x)})`;
};

/** The exam's own answers: (a) coefficient and indices; (b) d, s and R. */
const PINNED_A = "4|7|3", PINNED_B = "3|5|9";

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q11",
  version: 1,
  title: "Divide terms with indices; find the mistake in adding algebraic fractions",
  draw(r) {
    const [name] = r.pick(NAMES);
    const c = r.int(2, 9), q = r.int(2, 9);
    const xa = r.int(4, 9), ye = r.int(2, 3), yb = r.int(ye + 2, 9);
    const d = r.pick([2, 3, 4, 5]);
    const s = r.pick([3, 5, 7, 9].filter((k) => k < 2 * d && gcd(k, 2 * d) === 1));
    const R = r.int(4, 12);
    const v: V = { name, c, q, xa, yb, ye, d, s, R };
    // A variant answer never repeats the exam's published answers.
    if (`${q}|${xa - 1}|${yb - ye}` === PINNED_A) return null;
    if (`${d}|${s}|${R}` === PINNED_B) return null;
    return v;
  },
  problems(v) {
    const out: string[] = [];
    if (!NAMES.some(([n]) => n === v.name)) out.push("The name is not one of the list.");
    if (v.c < 2 || v.c > 9 || v.q < 2 || v.q > 9) out.push("(a) The numbers divide as a times-table fact (divisor and answer 2 to 9).");
    if (v.c * v.q < 10) out.push("(a) The top number has two digits.");
    if (v.xa < 4 || v.xa > 9 || v.yb > 9) out.push("(a) The top indices are at most 9, x's at least 4.");
    if (v.ye < 2 || v.ye > 3) out.push("(a) y on the bottom is squared or cubed.");
    if (v.yb - v.ye < 2) out.push("(a) Every letter keeps an index of 2 or more.");
    if (![2, 3, 4, 5].includes(v.d)) out.push("(b) The second denominator is 2 to 5 (the first is twice it).");
    if (v.s < 3 || v.s >= D(v) || gcd(v.s, D(v)) !== 1) out.push("(b) The constant is 3 or more, below the first denominator and shares no factor with it.");
    if (v.R < 4 || v.R > 12) out.push("(b) The right-hand side is 4 to 12.");
    return out;
  },
  answers: (v) => ({ "11a": answerA(v), "11b": reasonB(v, rightX(v), 2 * v.s) }),
  checks: (v) => ({ "11a": checkA(v), "11b": reasonB(v, rightX2(v), (D(v) / v.d) * v.s) }),
  key: (v) => `${v.name}|${v.c}|${v.q}|${v.xa}|${v.yb}|${v.ye}|${v.d}|${v.s}|${v.R}`,
  features: (v) => {
    const x = rightX(v);
    return {
      aCoefficients: v.c >= 2 && v.c <= 9 && v.q >= 2 && v.q <= 9 && v.c * v.q >= 10 ? "times-table fact, two-digit top" : "other",
      aBottomX: "unwritten index 1",
      aIndicesLeft: v.xa - 1 >= 2 && v.yb - v.ye >= 2 ? "all 2 or more" : "some below 2",
      bMultiplier: D(v) / v.d,
      bSigns: "px − s, x + s",
      bWrongAnswer: "x = R, whole",
      bRightAnswer: x.d !== 1 && x.n > x.d ? "mixed number" : "other",
    };
  },
  slots(v) {
    const p = pronoun(v.name);
    const x = rightX(v);
    const A = `${P(v)}x - ${v.s}`, B = `x + ${v.s}`, Bw = `2x + ${v.s}`, Br = `2x + ${2 * v.s}`;
    return {
      name: v.name, she: p, She: p === "she" ? "She" : "He", her: p === "she" ? "her" : "his",
      fracA: `{${v.c * v.q}${idx("x", v.xa)}${idx("y", v.yb)}/${v.c}x${idx("y", v.ye)}}`,
      ansA: answerA(v),
      coefA: v.q, xIdx: v.xa - 1, yIdx: v.yb - v.ye,
      partA: m(`${v.q}`), xPart: m(idx("x", v.xa - 1)), yPart: m(idx("y", v.yb - v.ye)),
      eq: m(`{${A}/${D(v)}} + {${B}/${v.d}} = ${v.R}`),
      line2: m(`{${A}/${D(v)}} + {${Bw}/${D(v)}} = ${v.R}`),
      line3: m(`{${D(v)}x/${D(v)}} = ${v.R}`),
      line4: m(`x = ${v.R}`),
      s: v.s, d: v.d, D: D(v), R: v.R,
      wrongTop: m(Bw), rightTop: m(Br), rightFrac: m(`{${Br}/${D(v)}}`),
      rightEq: m(`${D(v)}x + ${v.s} = ${D(v) * v.R}`),
      rightX: mixed(x),
      reason: reasonB(v, x, 2 * v.s),
    };
  },
};
export default maker;
