/**
 * June 2026 2H Q15: a graph of an item's value (in £ thousands) against its age A years, a curve falling steeply and
 * then levelling off, on 2 mm graph paper (1 cm to half a year across, 1 cm to £2500 up). (a) Estimate the gradient
 * at A = 2.5 by drawing a tangent. (b) Say what the gradient represents (the rate the value falls: depreciation).
 * The curve is V = c + k × b^A (thousands of pounds): it starts at k + c and levels off towards c.
 * Difficulty kept: the exam's grid, axes, context and question point A = 2.5 (on a 1 cm line between numbered lines,
 * in the curve's bend); the curve keeps the exam's shape (starts at £26k to £32k, worth £14k to £20k at one year,
 * under £4k at seven years, £5k to £14k at the tangent point) and a true gradient from −2.8 to −4.2 (the exam's is about
 * −3.4), never on a rounding edge, never giving the copy's −3.4 again.
 * Marking range in (a): the exam accepts −4 to −3 around a true −3.43. On this grid (1 cm = 0.5 years across,
 * 1 cm = 2.5 thousand up) that is a tangent up to about 4.2° steeper or 3.5° flatter than the true one; each variant's
 * range keeps those angle tolerances at its own true gradient, to the nearest 0.1.
 */
import type { Features } from "../../../engine/family";
import type { ExamMaker } from "../../maker";

/** item: the context noun; k: the curve's falling part at A = 0; c: the level it tends to; b: the yearly factor. */
type V = { item: string; k: number; c: number; b: number };

const ITEMS = ["car", "van", "motorbike", "camper van", "minibus"];
const KS = [22, 23, 24, 25, 26, 27, 28, 29, 30];
const CS = [1, 1.5, 2, 2.5, 3];
const BASES = [0.45, 0.5, 0.55, 0.6];
const A0 = 2.5;
const MINUS = "\u2212";

const value = (v: V, a: number) => v.c + v.k * Math.pow(v.b, a);
/** First way: the derivative of c + k·b^A is k·b^A·ln b. */
const gradient = (v: V) => v.k * Math.pow(v.b, A0) * Math.log(v.b);
/** Second way: a symmetric chord over a tiny interval, from the values alone. */
const chord = (v: V) => {
  const h = 1e-4;
  return (value(v, A0 + h) - value(v, A0 - h)) / (2 * h);
};

/** The grid's thousands per cm up over years per cm across. */
const Y_PER_CM = 2.5, X_PER_CM = 0.5;
const angleOf = (g: number) => Math.atan((-g * X_PER_CM) / Y_PER_CM);
/** The copy's true gradient and the exam's accepted range. */
const EXAM_G = 28 * Math.pow(0.5, A0) * Math.log(0.5), EXAM_LO = -4, EXAM_HI = -3;
const STEEPER = angleOf(EXAM_LO) - angleOf(EXAM_G);
const FLATTER = angleOf(EXAM_G) - angleOf(EXAM_HI);
function acceptRange(g: number): [number, number] {
  const a = angleOf(g);
  const to = (ang: number) => -Math.round((Math.tan(ang) * Y_PER_CM * 10) / X_PER_CM) / 10;
  return [to(a + STEEPER), to(a - FLATTER)];
}
/** A number to at most 2 decimal places, trailing zeros dropped, true minus sign. */
const num = (x: number) => {
  const a = Math.round(Math.abs(x) * 100) / 100;
  return (x < 0 && a !== 0 ? MINUS : "") + String(a);
};
const oneDp = (g: number) => (g < 0 ? MINUS : "") + (Math.round(Math.abs(g) * 10) / 10).toFixed(1);
/** True when 10|g| sits within 0.15 of a rounding edge (x.x5). */
const nearEdge = (g: number) => Math.abs(((Math.abs(g) * 10) % 1) - 0.5) < 0.15;

function answerA(g: number) {
  const [lo, hi] = acceptRange(g);
  return `${oneDp(g)} (accept ${num(hi)} to ${num(lo)})`;
}
const answerB = (v: V, falls: boolean) =>
  `The rate at which the ${v.item}'s value ${falls ? "decreases" : "increases"} (its depreciation), in £ thousands per year`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q15",
  version: 1,
  title: "Tangent gradient on a depreciation curve and what it represents",
  draw(r) {
    const v: V = { item: r.pick(ITEMS), k: r.pick(KS), c: r.pick(CS), b: r.pick(BASES) };
    // Never the copy's own answer to (a).
    if (oneDp(gradient(v)) === oneDp(EXAM_G)) return null;
    return v;
  },
  problems(v) {
    const out: string[] = [];
    if (!ITEMS.includes(v.item)) out.push("The item is not one of the list.");
    if (!KS.includes(v.k) || !CS.includes(v.c) || !BASES.includes(v.b)) out.push("The curve's numbers are not from the lists.");
    const start = v.k + v.c;
    if (start < 26 || start > 32) out.push("The value when new is £26k to £32k (under the axis top of 32.5).");
    const v1 = value(v, 1), v7 = value(v, 7), vt = value(v, A0);
    if (v1 < 14 || v1 > 20) out.push("The value at one year is £14k to £20k (a steep first year, as the exam's).");
    if (v7 > 4) out.push("The value at seven years is under £4k (the curve levels off low, as the exam's).");
    if (vt < 5 || vt > 14) out.push("The tangent point is in the curve's bend (£5k to £14k).");
    const g = gradient(v);
    if (g < -4.2 || g > -2.8) out.push("The true gradient is −2.8 to −4.2 (the exam's is about −3.4).");
    if (nearEdge(g)) out.push("The gradient is too near a rounding edge at 1 d.p.");
    return out;
  },
  answers: (v) => ({ "15a": answerA(gradient(v)), "15b": answerB(v, gradient(v) < 0) }),
  checks: (v) => ({ "15a": answerA(chord(v)), "15b": answerB(v, value(v, A0 + 1) < value(v, A0 - 1)) }),
  key: (v) => `${v.item}|${v.k}|${v.c}|${v.b}`,
  features(v): Features {
    const g = gradient(v);
    return {
      gradient: g >= -4.2 && g <= -2.8 && !nearEdge(g) ? "negative, 2.8 to 4.2" : "other",
      tangentAt: "A = 2.5, in the bend",
      shape: value(v, 1) >= 14 && value(v, 1) <= 20 && value(v, 7) <= 4 && value(v, A0) >= 5 && value(v, A0) <= 14 ? "steep then level" : "other",
      partB: "rate of decrease of value",
    } as Features;
  },
  slots(v) {
    const g = gradient(v);
    const [lo, hi] = acceptRange(g);
    const vt = value(v, A0);
    return {
      item: v.item,
      k: v.k,
      c: v.c,
      b: v.b,
      A0: String(A0),
      vMid: num(Math.round(vt * 2) / 2),
      g: oneDp(g),
      lo: num(lo),
      hi: num(hi),
      loPos: num(-hi),
      hiPos: num(-lo),
      drop: num(Math.round(-g * 4 * 2) / 2),
      answerA: answerA(g),
      answerB: answerB(v, g < 0),
    };
  },
};
export default maker;
