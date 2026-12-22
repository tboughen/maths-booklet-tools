/**
 * June 2026 2H Q22: a cuboid's volume is given as a two-term surd expression (P − Q√x), with its height h and the force
 * F it exerts on a table. Pupils find the base area (P − Q√x) ÷ h = q(k − √x), write pressure = F over that area and
 * rationalise the two-term denominator to show the pressure is (a + b√x)/(c − x) with a, b, c integers.
 * Values: area = qk − q√x (q > 1 a common factor, k = P/Q), F = m·q with m a multiple of q (so F/q² is whole, as on the
 * exam), giving a = mk, b = m, c = k².
 * Difficulty kept: the same three steps (divide the volume by the height, rationalise a minus-sign two-term surd
 * denominator, simplify to the integer form); a common factor 2 to 4 in the area; a two-digit height (not 10) that
 * divides both volume coefficients; a three-digit constant and a two-digit surd coefficient in the volume; a whole
 * force divisible by q²; c a square 9 to 36; a and b both cancel down by the same common factor in the last step.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { div, frac, isWhole, mul, type Fraction } from "../../../engine/fraction";

/** q: common factor of the base area; k: area constant ÷ q; h: height; j: F = j·q². */
type V = { q: number; k: number; h: number; j: number };

const Q = [2, 3, 4];
const K = [3, 4, 5, 6];

const force = (v: V) => v.j * v.q * v.q;
const volP = (v: V) => v.h * v.q * v.k;
const volQ = (v: V) => v.h * v.q;

/** The answer in the card's markup: {a + b√x/c − x}. */
const form = (a: number, b: number, c: number) => `{${a} + ${b}√*x*/${c} − *x*}`;

// First way: area = q(k − √x); F/(q(k − √x)) × (k + √x)/(k + √x) = (F/q)(k + √x)/(k² − x).
function byArea(v: V) {
  const m = force(v) / v.q;
  return { a: m * v.k, b: m, c: v.k * v.k };
}

// Second way: pressure = F·h / (P − Q√x); rationalise with (P + Q√x): F·h(P + Q√x)/(P² − Q²x), then divide top and
// bottom by Q² using exact fractions, and require every coefficient to come out whole.
function byVolume(v: V): { a: Fraction; b: Fraction; c: Fraction } {
  const P = frac(volP(v)), Qc = frac(volQ(v)), Fh = frac(force(v) * v.h);
  const Q2 = mul(Qc, Qc);
  return { a: div(mul(Fh, P), Q2), b: div(mul(Fh, Qc), Q2), c: div(mul(P, P), Q2) };
}

const answerOf = (v: V) => { const r = byArea(v); return form(r.a, r.b, r.c); };

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q22",
  version: 1,
  title: "Pressure from a surd volume: rationalise a two-term denominator",
  draw: (r) => ({ q: r.pick(Q), k: r.pick(K), h: r.int(11, 19), j: r.int(2, 6) }),
  problems(v) {
    const out: string[] = [];
    if (!Q.includes(v.q)) out.push("The area's common factor q is 2, 3 or 4.");
    if (!K.includes(v.k)) out.push("k is 3 to 6, so c = k² is a square from 9 to 36.");
    if (!Number.isInteger(v.h) || v.h < 11 || v.h > 19) out.push("The height is a whole number of centimetres from 11 to 19.");
    if (!Number.isInteger(v.j) || v.j < 2) out.push("The force is a whole multiple (at least 2) of q².");
    const P = volP(v), Qc = volQ(v), F = force(v);
    if (P < 100 || P > 399) out.push("The volume's constant is a three-digit number below 400.");
    if (Qc < 20 || Qc > 99) out.push("The volume's surd coefficient is a two-digit number.");
    if (F < 16 || F > 72) out.push("The force is a believable whole number of newtons, 16 to 72.");
    const r = byArea(v);
    const exam = v.q === 3 && v.k === 4 && v.h === 14 && v.j === 4;
    if (!exam && r.a === 48 && r.b === 12 && r.c === 16) out.push("A variant's answer is the exam's published answer.");
    return out;
  },
  answers: (v) => ({ "22": answerOf(v) }),
  checks(v) {
    const r = byVolume(v);
    if (!isWhole(r.a) || !isWhole(r.b) || !isWhole(r.c)) return { "22": "not integers" };
    // Confirm numerically at x = 2 that the form equals F ÷ (volume ÷ height).
    const x = 2, direct = (force(v) * v.h) / (volP(v) - volQ(v) * Math.sqrt(x));
    const viaForm = (r.a.n + r.b.n * Math.sqrt(x)) / (r.c.n - x);
    if (Math.abs(direct - viaForm) > 1e-9 * Math.abs(direct)) return { "22": "numerical mismatch" };
    return { "22": form(r.a.n, r.b.n, r.c.n) };
  },
  key: (v) => `${v.q}|${v.k}|${v.h}|${v.j}`,
  features(v): Features {
    const P = volP(v), Qc = volQ(v), F = force(v), r = byArea(v);
    return {
      steps: "volume ÷ height, rationalise (k − √x), simplify",
      areaCommonFactor: v.q > 1 ? "yes" : "no",
      heightDigits: String(v.h).length,
      heightIsTen: v.h === 10 ? "yes" : "no",
      volConstDigits: String(P).length,
      volSurdDigits: String(Qc).length,
      forceDivByQ2: F % (v.q * v.q) === 0 ? "yes" : "no",
      cSquare: Number.isInteger(Math.sqrt(r.c)) && r.c >= 9 && r.c <= 36 ? "yes" : "no",
      abCommonFactor: r.b > 1 && r.a % r.b === 0 ? "yes" : "no",
      surdSign: "minus in denominator",
    };
  },
  slots(v) {
    const P = volP(v), Qc = volQ(v), F = force(v), r = byArea(v);
    const p = v.q * v.k;
    return {
      P, Q: Qc, h: v.h, F,
      p, q: v.q, k: v.k,
      m: r.b,
      a: r.a, b: r.b, c: r.c,
      // F(p + q√x) over p² − q²x, before cancelling.
      numA: F * p, numB: F * v.q, denC: p * p, denD: v.q * v.q,
      // The volume route: F·h(P + Q√x) over P² − Q²x.
      Fh: F * v.h, bigA: F * v.h * P, bigB: F * v.h * Qc, bigC: P * P, bigD: Qc * Qc,
      answer: answerOf(v),
    };
  },
};
export default maker;
