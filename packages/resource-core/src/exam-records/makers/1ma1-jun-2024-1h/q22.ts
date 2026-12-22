/**
 * June 2024 1H Q22: (a) sketch y = sin x for 0 to 360 on axes numbered every 90 on x only (the pupil marks 1 and −1);
 * (b) solve k sin x = −k/2 for 0 to 360, i.e. sin x = −½, from sin 30 = ½ and the graph's symmetry (180 + 30, 360 − 30).
 * FIXED (copy only). Part (a) cannot vary: it is always the sine graph on 0..360. In (b) the only change that keeps the
 * difficulty is the coefficient (k sin x = −k/2: one division by a whole even number to sin x = −½, negative, so both
 * answers lie in 180..360), and that leaves the answers 210 and 330 for every variant, so a class set would share one
 * answer. Any change that moves the answers changes the difficulty: another exact value (sin 45, sin 60, a surd in the
 * equation), a positive value (30 and 150, read straight from sin 30) or another range (no longer the sketched one).
 * The rules and both ways of answering are kept general in k so a coefficient-only maker can be switched on later.
 */
import type { Features } from "../../../engine/family";
import { div, equals, frac, fractionText } from "../../../engine/fraction";
import type { ExamMaker } from "../../maker";

type V = { k: number };
const DEG = Math.PI / 180;
const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));

/** Part (a): the key points of y = sin x on 0..360 from the graph's rules (zeros every 180, max at 90, min at 270). */
const keyPoints = () => "sketch through (0, 0), (90, 1), (180, 0), (270, −1), (360, 0)";
/** Second way: scan every whole degree for the zeros, the largest and the smallest value. */
function scanPoints(): string {
  const pts: string[] = [];
  for (let x = 0; x <= 360; x++) {
    const y = Math.sin(x * DEG);
    if (Math.abs(y) < 1e-9) pts.push(`(${x}, 0)`);
    else if (Math.abs(y - 1) < 1e-12) pts.push(`(${x}, 1)`);
    else if (Math.abs(y + 1) < 1e-12) pts.push(`(${x}, −1)`);
  }
  return `sketch through ${pts.join(", ")}`;
}

/** Part (b) from sin 30 = ½: sin x = −½ in the third and fourth quadrants, 180 + 30 and 360 − 30. */
function solve(v: V): number[] {
  const s = div(frac(-v.k, 2), frac(v.k));
  if (!equals(s, frac(-1, 2))) return [];
  return [180 + 30, 360 - 30];
}
/** Second way: every whole degree where k sin x = −k/2. */
function scan(v: V): number[] {
  const out: number[] = [];
  for (let x = 0; x <= 360; x++) if (Math.abs(v.k * Math.sin(x * DEG) + v.k / 2) < 1e-9) out.push(x);
  return out;
}

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q22",
  version: 2,
  title: "Sketch y = sin x and solve k sin x = −k/2",
  fixed: true,
  draw: () => ({ k: 2 }),
  problems: (v) => [
    ...(Number.isInteger(v.k) && v.k >= 2 && v.k <= 100 ? [] : ["The coefficient is not a whole number from 2 to 100."]),
    ...(Number.isInteger(v.k / 2) ? [] : ["The right-hand side −k/2 is not a whole number."]),
  ],
  answers: (v) => ({ "22a": keyPoints(), "22b": solve(v).join(", ") }),
  checks: (v) => ({ "22a": scanPoints(), "22b": scan(v).join(", ") }),
  key: (v) => String(v.k),
  features: (v): Features => ({
    sineValue: fractionText(div(frac(-v.k, 2), frac(v.k))),
    coefficient: v.k % 2 === 0 && v.k > 0 ? "positive even whole number" : "other",
    rightSide: Number.isInteger(v.k / 2) && v.k > 0 ? "negative whole number" : "other",
    solutions: scan(v).length,
  }),
  slots: (v) => {
    const [x1, x2] = solve(v);
    return { k: v.k, rhs: minus(-v.k / 2), x1, x2, sols: `${x1}, ${x2}` };
  },
};
export default maker;
