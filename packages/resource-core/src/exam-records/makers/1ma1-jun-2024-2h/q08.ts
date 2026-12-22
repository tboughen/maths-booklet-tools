/**
 * June 2024 2H Q8: a right-angled triangle (right angle at Q, PQ across the bottom, QR up the side) is a real space.
 * Someone draws it to a scale of 1 cm to k m. Given the drawing's area and the real length of QR, find the real
 * length of PQ (scale a length, use ½ × base × height, scale back; or scale the area by k² and use the real lengths).
 *
 * Difficulty kept: a scale of 1 cm to a whole number of metres from 2 to 8 (never 1 or 10, where scaling is trivial),
 * whole-cm drawing lengths from 5 to 12 cm with QR the longer leg (at most 1.5 times PQ, so the picture keeps the
 * exam's shape), a whole-number drawing area, real lengths of 16 to 100 m and a whole-metre answer, so every route
 * has the exam's three steps and nothing ever needs rounding.
 */
import type { Features } from "../../../engine/family";
import { div, frac, mul, type Fraction } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = {
  /** Index into PEOPLE and into PLACES. */
  who: number;
  place: number;
  /** Metres per cm of the drawing. */
  k: number;
  /** Drawing lengths of PQ (the answer, scaled) and QR, in cm. */
  p: number;
  q: number;
};

const PEOPLE: readonly (readonly [string, string])[] = [
  ["Dan", "He"], ["Amira", "She"], ["Tom", "He"], ["Leah", "She"], ["Sam", "He"], ["Priya", "She"],
  ["Jack", "He"], ["Nadia", "She"], ["Owen", "He"], ["Ruby", "She"], ["Kwame", "He"], ["Ella", "She"],
];
const PLACES = ["playground", "field", "park", "car park", "garden"];
const SCALES = [2, 3, 4, 5, 6, 7, 8];
const NB = "\u00a0";

const area = (v: V) => (v.p * v.q) / 2;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q8",
  version: 1,
  title: "Real length from a scale drawing's area",
  draw: (r) => {
    const q = r.int(6, 12);
    const p = r.int(5, q - 1);
    return { who: r.int(0, PEOPLE.length - 1), place: r.int(0, PLACES.length - 1), k: r.pick(SCALES), p, q };
  },
  problems: (v) => {
    const out: string[] = [];
    if (!PEOPLE[v.who]) out.push("The person is not one of the list.");
    if (!PLACES[v.place]) out.push("The place is not one of the list.");
    if (!SCALES.includes(v.k)) out.push("The scale is not 1 cm to a whole number of metres from 2 to 8.");
    for (const x of [v.p, v.q]) if (!Number.isInteger(x) || x < 5 || x > 12) out.push("A drawing length is not a whole number of cm from 5 to 12.");
    if (!(v.q > v.p)) out.push("QR is not the longer leg.");
    if (v.q > 1.5 * v.p) out.push("QR is more than 1.5 times PQ: the picture loses the exam's shape.");
    if ((v.p * v.q) % 2 !== 0) out.push("The drawing area is not a whole number of cm².");
    if (v.k * v.q > 100) out.push("The real length of QR is over 100 m.");
    if (v.k * v.p < 16) out.push("The real length of PQ is under 16 m.");
    return out;
  },
  // Way 1: QR on the drawing = real ÷ k; PQ on the drawing = 2 × area ÷ QR; real PQ = drawing × k.
  answers: (v) => {
    const qr: Fraction = div(frac(v.k * v.q), frac(v.k));
    const pq = div(mul(frac(2), frac(area(v))), qr);
    const real = mul(pq, frac(v.k));
    return { "8": real.d === 1 ? String(real.n) : `${real.n}/${real.d}` };
  },
  // Way 2: real area = drawing area × k²; real PQ = 2 × real area ÷ real QR.
  checks: (v) => {
    const realArea = area(v) * v.k * v.k;
    const real = (2 * realArea) / (v.k * v.q);
    return { "8": String(real) };
  },
  key: (v) => `${v.k}|${v.p}|${v.q}`,
  features: (v): Features => ({
    scale: SCALES.includes(v.k) ? "1 cm to 2-8 whole metres" : "other",
    drawing: Number.isInteger(v.p) && Number.isInteger(v.q) && v.q > v.p ? "whole cm, QR the longer leg" : "other",
    area: Number.isInteger(area(v)) ? "whole cm²" : "not whole",
    answer: "whole metres",
  }),
  slots: (v) => {
    const [name, Pron] = PEOPLE[v.who];
    const A = area(v), realQR = v.k * v.q, ans = v.k * v.p, realA = A * v.k * v.k;
    return {
      name, He: Pron, place: PLACES[v.place],
      scale: `1${NB}cm represents ${v.k}${NB}m`,
      areaText: `${A}${NB}cm²`, qrText: `${realQR}${NB}m`,
      k: v.k, A, q: v.q, p: v.p, realQR, realA, ans,
      // Picture: P bottom left, Q bottom right (right angle), R above Q; drawn in proportion to the drawing lengths.
      px: 0, py: 10 * v.q, qx: 10 * v.p, qy: 10 * v.q, rx: 10 * v.p, ry: 0,
    };
  },
};
export default maker;
