/**
 * June 2026 1H Q15: (a) sketch y = sin x for 0 to 360 on blank axes numbered 90, 180, 270, 360 on x only (the pupil
 * marks 1 and −1); (b) a pupil's sketch claimed to be y = tan x for −180 to 180 is really the tan graph moved 90 along
 * (asymptotes at 0 and ±180, crossing the x-axis at ±90): explain why it is wrong.
 * FIXED (copy only). Part (a) is always the sine graph on 0..360. In (b) the wrong sketch is y = tan(x + 90): moving it
 * 90 the other way draws the same curve, and any other error (a reflection, the wrong period, a stretch) is a different
 * mistake to spot, so it would change what the question tests and its difficulty. Values are kept general in the shift
 * so the rules and both ways of answering still say something if a maker is ever switched on.
 */
import type { Features } from "../../../engine/family";
import type { ExamMaker } from "../../maker";

/** shift: the wrong sketch is y = tan(x + shift) on −180..180. */
type V = { shift: number };
const DEG = Math.PI / 180;
const minus = (n: number) => (n < 0 ? `−${-n}` : String(n));
const list = (xs: number[]) => xs.map(minus).join(", ");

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

/** Zeros and asymptotes of y = tan(x + s) on −180..180 from the rules: zeros where x + s = 180k, asymptotes where x + s = 90 + 180k. */
function rules(s: number) {
  const zeros: number[] = [], asym: number[] = [];
  for (let k = -3; k <= 3; k++) {
    const z = 180 * k - s, a = 90 + 180 * k - s;
    if (z >= -180 && z <= 180) zeros.push(z);
    if (a >= -180 && a <= 180) asym.push(a);
  }
  return { zeros: zeros.sort((p, q) => p - q), asym: asym.sort((p, q) => p - q) };
}
/** Second way: scan every whole degree of −180..180 for where cos(x + s) or sin(x + s) is zero. */
function scan(s: number) {
  const zeros: number[] = [], asym: number[] = [];
  for (let x = -180; x <= 180; x++) {
    if (Math.abs(Math.sin((x + s) * DEG)) < 1e-9) zeros.push(x);
    if (Math.abs(Math.cos((x + s) * DEG)) < 1e-9) asym.push(x);
  }
  return { zeros, asym };
}
const reason = (r: { zeros: number[]; asym: number[] }, t: { zeros: number[]; asym: number[] }) =>
  `tan 0 = 0, so y = tan x crosses the x-axis at ${list(t.zeros)} with asymptotes at ${list(t.asym)}; the sketch has asymptotes at ${list(r.asym)} and crosses at ${list(r.zeros)}`;

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q15",
  version: 1,
  title: "Sketch y = sin x and explain a wrong sketch of y = tan x",
  fixed: true,
  draw: () => ({ shift: 90 }),
  problems: (v) => [
    ...(v.shift % 90 === 0 && v.shift % 180 !== 0 ? [] : ["The wrong sketch is not the tan graph moved an odd multiple of 90."]),
  ],
  answers: (v) => ({ "15a": keyPoints(), "15b": reason(rules(v.shift), rules(0)) }),
  checks: (v) => ({ "15a": scanPoints(), "15b": reason(scan(v.shift), scan(0)) }),
  key: (v) => String(v.shift),
  features: (v): Features => ({
    error: v.shift % 180 !== 0 && v.shift % 90 === 0 ? "tan moved 90 (asymptotes and zeros swapped)" : "other",
    asymptotesInSketch: rules(v.shift).asym.length,
  }),
  slots: (v) => {
    const r = rules(v.shift), t = rules(0);
    return {
      sketchAsym: list(r.asym), sketchZeros: list(r.zeros), tanAsym: list(t.asym), tanZeros: list(t.zeros),
      a1: `tan 0 = 0, so y = tan x crosses the x-axis at ${list(t.zeros)} with asymptotes at ${list(t.asym)}`,
      a2: `the sketch has asymptotes at ${list(r.asym)} and crosses at ${list(r.zeros)}`,
    };
  },
};
export default maker;
