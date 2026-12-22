import { parseNumber } from "../../ratio-table-core/src/numbers";
import { equationFamily, evaluateCurve } from "./families";
import type { ValueDocument } from "./schema";

/**
 * Graph paper that fits the table (ALG-08): the x-axis runs over the table's x values and the y-axis over the
 * values the equation reaches there, each end on a numbered line, at a scale that keeps the graph a sensible
 * size (60–180 mm wide, 40–240 mm high, aiming for at most 160 mm). Layout only: nothing is printed or filled.
 * Returns the graph settings to set, or null when the table cannot fit any allowed scale.
 */
export type GraphFit = Pick<ValueDocument["graph"], "bounds" | "xUnitsPer10mm" | "yUnitsPer10mm" | "xLabelEvery" | "yLabelEvery">;

const num = (v: string) => {
  const r = parseNumber(v);
  return Number(r.n) / Number(r.d);
};
const clean = (v: number) => {
  const r = Math.round(v * 1e9) / 1e9;
  return Object.is(r, -0) ? "0" : String(r);
};
const scales = (current: number) => [...new Set([current, 0.25, 0.5, 1, 2, 5, 10])].filter((s) => s > 0 && s <= 10).sort((a, b) => a - b);

/** One axis: lowest and highest values to show, the preferred scale and the size limits in mm. */
function fitAxis(lo: number, hi: number, current: number, min: number, max: number, target: number) {
  const options = scales(current).map((s) => {
    // Numbers every whole unit on a stretched scale (2 cm or 4 cm to 1), else every centimetre.
    const every = s < 1 ? 1 : s;
    const a = Math.floor(lo / every + 1e-9) * every;
    let b = Math.ceil(hi / every - 1e-9) * every;
    if (b - a < 1e-9) b = a + every;
    // Too short: lengthen the positive end, on the scale's numbered lines.
    while (((b - a) * 10) / s < min - 1e-6) b += every;
    return { s, every, a, b, size: ((b - a) * 10) / s };
  });
  const fits = (o: (typeof options)[number], limit: number) => o.size <= limit + 1e-6 && o.size >= min - 1e-6;
  // The largest drawing that stays within the target, else within the limit.
  return options.find((o) => fits(o, target)) ?? options.find((o) => fits(o, max)) ?? null;
}

export function fitGraph(d: ValueDocument): GraphFit | null {
  const xs = d.columns.map((c) => num(c.x));
  if (!xs.length) return null;
  const xLo = Math.min(0, ...xs),
    xHi = Math.max(0, ...xs);
  const ys: number[] = [];
  const at = (x: number) => {
    const y = evaluateCurve(d.equation, x).y;
    if (Number.isFinite(y)) ys.push(y);
  };
  xs.forEach((x) => {
    if (!(x === 0 && equationFamily(d.equation) === "reciprocal")) at(x);
  });
  // Between the table's values a quadratic or cubic may turn; a reciprocal is judged at its table values only.
  if (equationFamily(d.equation) !== "reciprocal") {
    const a = Math.min(...xs),
      b = Math.max(...xs);
    for (let i = 0; i <= 120; i++) at(a + ((b - a) * i) / 120);
  }
  const yLo = Math.min(0, ...ys),
    yHi = Math.max(0, ...ys);
  const x = fitAxis(xLo, xHi, num(d.graph.xUnitsPer10mm), 60, 180, 160);
  const y = fitAxis(yLo, yHi, num(d.graph.yUnitsPer10mm), 40, 240, 160);
  if (!x || !y) return null;
  return {
    bounds: { xMin: clean(x.a), xMax: clean(x.b), yMin: clean(y.a), yMax: clean(y.b) },
    xUnitsPer10mm: clean(x.s),
    yUnitsPer10mm: clean(y.s),
    xLabelEvery: clean(x.every),
    yLabelEvery: clean(y.every),
  };
}

/** True when the curve over the table's x values leaves the present grid: a teacher-only layout warning. */
export function graphTooSmall(d: ValueDocument): boolean {
  const fit = fitGraph(d);
  if (!fit) return false;
  const b = d.graph.bounds;
  return num(fit.bounds.xMin) < num(b.xMin) - 1e-9 || num(fit.bounds.xMax) > num(b.xMax) + 1e-9 || num(fit.bounds.yMin) < num(b.yMin) - 1e-9 || num(fit.bounds.yMax) > num(b.yMax) + 1e-9;
}
