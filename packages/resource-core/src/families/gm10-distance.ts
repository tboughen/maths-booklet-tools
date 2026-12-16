/**
 * gm10.11-distance-points: GM10.11 Find the distance between two points (Year 9, Calculating space).
 * Edexcel Higher: "A and B are the ends of a diameter of a circle; A (2, 13), B (10, 3): work out the circumference"
 * (June 2026 3H Q8).
 *
 * Levels: 1 The distance AB, correct to 3 significant figures · 2 A circle on the diameter AB: its circumference
 * (π × AB), correct to 3 significant figures.
 *
 * The distance is a square root and the circumference has π, so answers are decimals: worked out two ways
 * (√(dx² + dy²) by Math.hypot and by Math.sqrt; π × d and 2 × π × radius), and a value too near a rounding boundary to
 * trust is refused, so both always agree. The distance itself is never a whole number (Pythagorean triples are left
 * to GM10.10).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { checkA4Template, line, oneQuestion } from "./retrieval-helpers";

export type DistanceValues = { level: number; x1: number; y1: number; x2: number; y2: number };

const sq = (v: DistanceValues) => (v.x2 - v.x1) ** 2 + (v.y2 - v.y1) ** 2;
/** 3 significant figures, as written (keeps a final 0: "45.0"). Values are from 1 to 999. */
const sf3 = (x: number) => x.toPrecision(3);
/** True when x is within a hair of a 3 s.f. rounding boundary. */
function nearBoundary(x: number): boolean {
  const p = 2 - Math.floor(Math.log10(x));
  const scaled = x * 10 ** p;
  return Math.abs(scaled - Math.floor(scaled) - 0.5) < 1e-6;
}
export const distanceOf = (v: DistanceValues) => Math.hypot(v.x2 - v.x1, v.y2 - v.y1);
const valueOf = (v: DistanceValues) => (v.level === 1 ? distanceOf(v) : Math.PI * distanceOf(v));
const point = (x: number, y: number) => `(${x < 0 ? `−${-x}` : x}, ${y < 0 ? `−${-y}` : y})`;

export const distancePoints: QuestionFamily<DistanceValues> = {
  id: "gm10.11-distance-points",
  version: 1,
  objective: "GM10.11",
  title: "Distance between two points",
  levels: [
    { level: 1, name: "The distance", adds: "Across and up from A to B, then Pythagoras: √(across² + up²), correct to 3 significant figures." },
    { level: 2, name: "A circle on a diameter", adds: "AB is the diameter: find it with Pythagoras, then circumference = π × diameter." },
  ],
  draw(r, level) {
    return { level, x1: r.int(-4, 6), y1: r.int(6, 16), x2: r.int(7, 16), y2: r.int(-3, 6) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const d2 = sq(v);
    if (Number.isInteger(Math.sqrt(d2))) out.push("The distance is not a whole number.");
    if (v.x1 === v.x2 || v.y1 === v.y2) out.push("A and B differ across and up.");
    if (nearBoundary(valueOf(v))) out.push("Not too near a rounding boundary.");
    return out;
  },
  answer: (v) => sf3(valueOf(v)),
  check(v) {
    const d = Math.sqrt(sq(v));
    return sf3(v.level === 1 ? d : 2 * Math.PI * (d / 2));
  },
  key: (v) => `${v.level}|${v.x1},${v.y1}|${v.x2},${v.y2}`,
  features: (v): Features => ({ level: v.level, quadrant: v.x1 < 0 || v.y2 < 0 ? "negative" : "positive" }),
  card(v, template) {
    const A = point(v.x1, v.y1), B = point(v.x2, v.y2);
    const ask = v.level === 1
      ? `A is the point ${A}. B is the point ${B}. Work out the length of AB. Give your answer correct to 3 significant figures.`
      : `A circle has diameter AB. A is the point ${A}. B is the point ${B}. Work out the circumference of the circle. Give your answer correct to 3 significant figures.`;
    return oneQuestion(template, {
      ask,
      full: [line(String(sq(v)), "", "AB^2 =")],
      answer: line(distancePoints.answer(v)),
    });
  },
  checkTemplate: checkA4Template,
};

export const GM10_DISTANCE = [distancePoints] as unknown as QuestionFamily<never>[];
