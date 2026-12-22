/**
 * June 2024 3H Q9: a cube of edge a cm has the same volume as a square-based pyramid with base edge b cm. Find the
 * pyramid's perpendicular height h: a³ = ⅓ × b² × h, so h = 3a³ ÷ b².
 * Difficulty kept: whole-number edges, the pyramid's base wider than the cube (b from a + 1 to 2a, as drawn), and an
 * exact answer that is a terminating decimal but not whole (at most 4 decimal places), so no rounding instruction is
 * needed and the ⅓ cannot be dropped without the answer looking wrong. Heights 3 to 26 cm keep the picture believable.
 * Few edge pairs give an exact non-whole answer: the pool is every pair from a = 3 to 15 and b up to 20.
 */
import type { ExamMaker } from "../../maker";
import { div, frac, mul } from "../../../engine/fraction";

type V = { a: number; b: number };

/** h × 10^4 as a whole number when h = 3a³/b² has at most 4 decimal places, otherwise null. */
function scaled(a: number, b: number): number | null {
  const top = 3 * a ** 3 * 10_000;
  return top % (b * b) === 0 ? top / (b * b) : null;
}

/** First way: 3a³/b² scaled by 10^4 in whole numbers, then the decimal point put back. */
function heightText(v: V): string {
  const s = scaled(v.a, v.b);
  if (s === null) return "not exact";
  const whole = Math.floor(s / 10_000), rest = String(s % 10_000).padStart(4, "0").replace(/0+$/, "");
  return rest ? `${whole}.${rest}` : String(whole);
}

/** Second way: h = V_cube ÷ (⅓ × base area) as an exact fraction, then written out by long division. */
function heightByDivision(v: V): string {
  const h = div(frac(v.a * v.a * v.a), mul(frac(1, 3), frac(v.b * v.b)));
  let out = String(Math.floor(h.n / h.d)), r = h.n % h.d, digits = "";
  for (let i = 0; i < 8 && r !== 0; i++) { r *= 10; digits += String(Math.floor(r / h.d)); r %= h.d; }
  if (r !== 0) return "recurring";
  if (digits) out += `.${digits}`;
  return out;
}

const ok = (a: number, b: number) => {
  const s = scaled(a, b);
  return s !== null && s % 10_000 !== 0 && s >= 30_000 && s <= 260_000;
};
const PAIRS: [number, number][] = [];
for (let a = 3; a <= 15; a++) for (let b = a + 1; b <= Math.min(2 * a, 20); b++) if (ok(a, b)) PAIRS.push([a, b]);
const VARIANT_PAIRS = PAIRS.filter(([a, b]) => !(a === 6 && b === 8));

const r1 = (x: number) => Math.round(x * 10) / 10;
const B = 27; // the pyramid's base edge in the picture, mm

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_3H_Q9",
  version: 1,
  title: "Height of a pyramid with the same volume as a cube",
  draw(r) {
    const [a, b] = r.pick(VARIANT_PAIRS);
    return { a, b };
  },
  problems(v) {
    const out: string[] = [];
    if (!Number.isInteger(v.a) || !Number.isInteger(v.b)) out.push("The edges are not whole numbers of centimetres.");
    if (v.a < 3 || v.a > 15) out.push("The cube's edge is not 3 to 15 cm.");
    if (v.b <= v.a || v.b > 2 * v.a || v.b > 20) out.push("The pyramid's base edge is not wider than the cube (up to twice as wide, at most 20 cm).");
    if (!ok(v.a, v.b)) out.push("The height is not a terminating decimal (not whole, at most 4 decimal places) from 3 to 26 cm.");
    return out;
  },
  answers: (v) => ({ "9": heightText(v) }),
  checks: (v) => ({ "9": heightByDivision(v) }),
  key: (v) => `${v.a}|${v.b}`,
  features: (v) => ({
    edges: "whole cm, pyramid base wider than the cube",
    answer: ok(v.a, v.b) ? "terminating decimal, not whole" : "other",
  }),
  slots(v) {
    const h = heightText(v);
    const hNum = (3 * v.a ** 3) / (v.b * v.b);
    // Picture (not to scale): pyramid base 27 mm, the cube in proportion, the height a sketch kept 22 to 40 mm (lower and the apex lines up with a back edge).
    const A = r1((B * v.a) / v.b);
    const H = r1(Math.min(40, Math.max(22, ((B * hNum) / v.b) * 0.65)));
    const px = r1(A + 43);
    return {
      a: v.a,
      b: v.b,
      V: v.a ** 3,
      b2: v.b * v.b,
      h,
      A,
      H,
      px,
      qx: r1(px + B),
    };
  },
};
export default maker;
