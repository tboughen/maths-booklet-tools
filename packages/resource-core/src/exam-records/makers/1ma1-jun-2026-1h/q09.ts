/**
 * June 2026 1H Q9 (non-calculator).
 * (a) Recall one exact trigonometric value whose answer is a plain rational number (no surd).
 * (b) Two right-angled triangles share the vertical side BD, standing on the straight line ADC. The hypotenuse BC and
 *     the side DC of the right-hand triangle are given, with the whole length AC. Find tan x, where x is the angle at A:
 *     BD by Pythagoras (BC² − DC²), AD = AC − DC, then tan x = BD/AD.
 * Difficulty kept:
 *   (a) one of sin 30°, cos 60°, tan 45°: the three table values at 30°, 45° and 60° with a rational answer (the surd
 *       values are harder; 0° and 90° are a different kind of recall).
 *   (b) BD, DC, BC a Pythagorean triple with hypotenuse 10 to 15 (6-8-10, 9-12-15, 5-12-13), so BC² − DC² is a
 *       non-calculator subtraction of squares up to 225 with a square answer; the unknown side BD is always the
 *       shorter leg, as in the exam; AD is from DC + 2 to 2 × DC (at most 20) so the left triangle is the wider one as
 *       drawn; BD/AD is a proper fraction already in lowest terms and not a unit fraction (as 6/13). Four marks, three
 *       process steps every time. No variant gives the exam's own (b) answer.
 */
import type { ExamMaker } from "../../maker";
import { frac, type Fraction } from "../../../engine/fraction";

type Trig = "sin30" | "cos60" | "tan45";
/** trig: part (a); bd, dc, bc: the right-hand triangle (bd found in (b)); ac: the whole base AC. */
type V = { trig: Trig; bd: number; dc: number; bc: number; ac: number };

const TRIGS: Trig[] = ["sin30", "cos60", "tan45"];
const TRIPLES: [number, number, number][] = [
  [6, 8, 10],
  [9, 12, 15],
  [5, 12, 13],
];
const AD_MAX = 20;
/** The exam's own (b) answer: no variant may give it. */
const EXAM_B = "6/13";

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const fracText = (f: Fraction) => (f.d === 1 ? String(f.n) : `{${f.n}/${f.d}}`);
const plain = (f: Fraction) => `${f.n}/${f.d}`;

/** (a) from the table of exact values. */
const tableA: Record<Trig, string> = { sin30: "0.5", cos60: "0.5", tan45: "1" };

/** (a) from the special triangles: half an equilateral triangle of side 2 (1, √3, 2) and half a unit square (1, 1). */
function triangleA(t: Trig): string {
  // sin 30 = opposite/hypotenuse in the 30-60-90 triangle; cos 60 = adjacent/hypotenuse in the same triangle (adjacent to 60 is 1); tan 45 = 1/1.
  const f = t === "sin30" ? frac(1, 2) : t === "cos60" ? frac(1, 2) : frac(1, 1);
  return f.d === 1 ? String(f.n) : String(f.n / f.d);
}

/** (b) first way: BD = √(BC² − DC²), AD = AC − DC, tan x = BD/AD. */
function tanB(v: V): Fraction {
  const bd = Math.sqrt(v.bc * v.bc - v.dc * v.dc);
  return frac(bd, v.ac - v.dc);
}

/** (b) second way: tan² x = (BC² − DC²)/(AC − DC)², cancelled, then the square root of top and bottom (never finds BD alone). */
function tanBSquared(v: V): Fraction | null {
  const t2 = frac(v.bc * v.bc - v.dc * v.dc, (v.ac - v.dc) * (v.ac - v.dc));
  const root = (n: number) => {
    for (let r = 0; r * r <= n; r++) if (r * r === n) return r;
    return null;
  };
  const n = root(t2.n), d = root(t2.d);
  return n === null || d === null ? null : frac(n, d);
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q9",
  version: 1,
  title: "Exact trig value; Pythagoras then tan in two right-angled triangles",
  draw(r) {
    const [bd, dc, bc] = r.pick(TRIPLES);
    const ad = r.int(dc + 2, Math.min(2 * dc, AD_MAX));
    if (gcd(bd, ad) !== 1) return null;
    if (plain(frac(bd, ad)) === EXAM_B) return null;
    return { trig: r.pick(TRIGS), bd, dc, bc, ac: ad + dc };
  },
  problems(v) {
    const out: string[] = [];
    if (!TRIGS.includes(v.trig)) out.push("Part (a) must ask for sin 30°, cos 60° or tan 45°.");
    if (![v.bd, v.dc, v.bc, v.ac].every((n) => Number.isInteger(n) && n > 0)) return [...out, "Lengths must be positive whole numbers."];
    if (!TRIPLES.some(([a, b, c]) => a === v.bd && b === v.dc && c === v.bc)) out.push("BD, DC, BC must be 6-8-10, 9-12-15 or 5-12-13 (BD the shorter leg).");
    if (v.bd * v.bd + v.dc * v.dc !== v.bc * v.bc) out.push("BD² + DC² must equal BC².");
    const ad = v.ac - v.dc;
    if (ad < v.dc + 2 || ad > Math.min(2 * v.dc, AD_MAX)) out.push(`AD = AC − DC must be from DC + 2 to 2 × DC, and at most ${AD_MAX}.`);
    if (gcd(v.bd, ad) !== 1) out.push("tan x = BD/AD must already be in lowest terms.");
    if (v.bd >= ad) out.push("tan x must be a proper fraction (BD shorter than AD).");
    return out;
  },
  answers: (v) => ({ "9a": tableA[v.trig], "9b": fracText(tanB(v)) }),
  checks(v) {
    const t = tanBSquared(v);
    return { "9a": triangleA(v.trig), "9b": t ? fracText(t) : "?" };
  },
  key: (v) => `${v.trig}|${v.bd},${v.dc},${v.bc}|${v.ac}`,
  features(v) {
    const ad = v.ac - v.dc;
    const t = frac(v.bd, ad);
    return {
      aRecall: TRIGS.includes(v.trig) ? "table value at 30°, 45° or 60° with a rational answer" : "other",
      triple: TRIPLES.some(([a, b, c]) => a === v.bd && b === v.dc && c === v.bc) ? "hypotenuse 10 to 15, unknown leg the shorter" : "other",
      adOverDc: ad >= v.dc + 2 && ad <= 2 * v.dc ? "AD from DC + 2 to 2DC" : "other",
      tanForm: t.n === v.bd && t.d === ad && t.n > 1 && t.n < t.d ? "proper, lowest terms, not a unit fraction" : "other",
      steps: 3,
    };
  },
  slots(v) {
    const ad = v.ac - v.dc;
    const t = frac(v.bd, ad);
    const fn = v.trig.slice(0, 3);
    const angle = v.trig.slice(3);
    // 0.46… style: the decimal cut (not rounded) to two places, or the whole decimal when it ends there.
    const cut = Math.floor((100 * t.n) / t.d);
    const ends = (100 * t.n) % t.d === 0;
    return {
      fn,
      angle,
      ansA: tableA[v.trig],
      altA: v.trig === "tan45" ? "" : ", eg {1/2}",
      bc: v.bc,
      dc: v.dc,
      ac: v.ac,
      bc2: v.bc * v.bc,
      dc2: v.dc * v.dc,
      bd2: v.bd * v.bd,
      bd: v.bd,
      ad,
      ansB: fracText(t),
      decB: `0.${String(cut).padStart(2, "0").replace(/0$/, "")}${ends ? "" : "…"}`,
    };
  },
};
export default maker;
