/**
 * June 2026 2H Q3: the interior angle of a regular polygon is given (a whole number of degrees); find how many sides
 * it has. Method: exterior angle = 180 − interior, then sides = 360 ÷ exterior.
 * Difficulty kept: the polygon has from 9 to 36 sides with a whole two-digit exterior angle (10° to 40°), so the
 * interior angle is a whole number from 140° to 170°, never a well-known small polygon (pentagon, hexagon, octagon)
 * whose angle pupils may simply remember, and never a single-digit exterior angle. Two steps every time, whole-number
 * answer. Only eight other polygons keep these rules, so a class set repeats some.
 */
import type { ExamMaker } from "../../maker";

type V = { sides: number };

const EXT_MIN = 10, EXT_MAX = 40;
/** Every number of sides whose exterior angle is a whole number of degrees from 10 to 40. */
const SIDES = Array.from({ length: 36 }, (_, i) => i + 1).filter((n) => 360 % n === 0 && 360 / n >= EXT_MIN && 360 / n <= EXT_MAX);
const PINNED = 15;

const interiorOf = (n: number) => ((n - 2) * 180) / n;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_2H_Q3",
  version: 1,
  title: "Number of sides of a regular polygon from its interior angle",
  minVariants: 8,
  maxAnswerShare: 0.2,
  draw: (r) => ({ sides: r.pick(SIDES.filter((n) => n !== PINNED)) }),
  problems(v) {
    if (!Number.isInteger(v.sides) || v.sides < 3) return ["The number of sides must be a whole number of at least 3."];
    const out: string[] = [];
    if (360 % v.sides !== 0) out.push("The exterior angle 360 ÷ n must be a whole number of degrees.");
    else if (360 / v.sides < EXT_MIN || 360 / v.sides > EXT_MAX) out.push(`The exterior angle must be from ${EXT_MIN}° to ${EXT_MAX}°.`);
    return out;
  },
  // First way: exterior angle = 180 − interior, sides = 360 ÷ exterior.
  answers(v) {
    const exterior = 180 - interiorOf(v.sides);
    return { "3": String(360 / exterior) };
  },
  // Second way: the interior-angle sum (n − 2) × 180 = n × interior, tried for each n until it holds.
  checks(v) {
    const interior = interiorOf(v.sides);
    for (let n = 3; n <= 400; n++) if ((n - 2) * 180 === n * interior) return { "3": String(n) };
    return { "3": "none" };
  },
  key: (v) => String(v.sides),
  features(v) {
    const interior = interiorOf(v.sides);
    const exterior = 180 - interior;
    return {
      steps: 2,
      interior: Number.isInteger(interior) && interior >= 140 && interior <= 170 ? "whole, 140° to 170°" : "other",
      exterior: Number.isInteger(exterior) && exterior >= EXT_MIN && exterior <= EXT_MAX ? "whole, two digits" : "other",
      answer: v.sides >= 9 && v.sides <= 36 ? "whole number, 9 to 36" : "other",
    };
  },
  slots(v) {
    const interior = interiorOf(v.sides);
    return { interior, exterior: 180 - interior, n: v.sides, sum: (v.sides - 2) * 180 };
  },
};
export default maker;
