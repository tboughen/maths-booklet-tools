/**
 * The straight-line graph on the board (docs/tools/LIVE-TOOLS.md): y = mx + c on exam-style axes, a table of
 * values that the teacher fills one value at a time, then the points, the line, a gradient triangle and the
 * equation, each only when asked for. The graph itself is drawn by graph-core, as the Graph tool draws it.
 */
import type { DiagramDocumentV1, GraphObject } from "../../../packages/graph-core/src/types";

export type GraphSetup = {
  m: number;
  c: number;
  /** The table's first and last x, whole numbers. */
  from: number;
  to: number;
  /** The y-axis, in whole units. The x-axis runs one square past the table each way. */
  yMin: number;
  yMax: number;
};
export type GraphShow = { filled: readonly boolean[]; points: boolean; line: boolean; triangle: boolean; equation: boolean };

export const M_RANGE = { min: -5, max: 5, step: 0.5 } as const;
export const C_RANGE = { min: -10, max: 10, step: 1 } as const;
const MAX_Y_SQUARES = 26;

export const yAt = (s: Pick<GraphSetup, "m" | "c">, x: number) => Math.round((s.m * x + s.c) * 1000) / 1000;
export function tableXs(s: Pick<GraphSetup, "from" | "to">): number[] {
  const out: number[] = [];
  for (let x = s.from; x <= s.to; x++) out.push(x);
  return out;
}
/** How a table value prints: a true minus sign, as the exam papers print it. */
export const valueText = (v: number) => String(Math.round(v * 1000) / 1000 + 0).replace("-", "−");

/** A y-axis that holds every value in the table and the origin, at most 26 squares tall. */
export function axesFor(s: Pick<GraphSetup, "m" | "c" | "from" | "to">): { yMin: number; yMax: number } {
  const ys = tableXs(s).map((x) => yAt(s, x));
  let yMin = Math.min(0, Math.floor(Math.min(...ys))) - 1,
    yMax = Math.max(0, Math.ceil(Math.max(...ys))) + 1;
  while (yMax - yMin > MAX_Y_SQUARES) {
    if (-yMin > yMax) yMin++;
    else yMax--;
  }
  return { yMin, yMax };
}

/** The setup a link describes, with anything missing or out of range set to the classic y = 2x + 1, x from −2 to 3. */
export function readSetup(params: URLSearchParams): GraphSetup {
  const num = (k: string, d: number, lo: number, hi: number, step = 1) => {
    const v = Number(params.get(k));
    if (!params.has(k) || !Number.isFinite(v)) return d;
    return Math.min(hi, Math.max(lo, Math.round(v / step) * step));
  };
  const m = num("m", 2, M_RANGE.min, M_RANGE.max, M_RANGE.step),
    c = num("c", 1, C_RANGE.min, C_RANGE.max);
  let from = num("from", -2, -8, 7),
    to = num("to", 3, -7, 8);
  if (to <= from) [from, to] = [-2, 3];
  const auto = axesFor({ m, c, from, to });
  const yMin = num("ymin", auto.yMin, -25, 0),
    yMax = num("ymax", auto.yMax, 1, 25);
  return { m, c, from, to, yMin, yMax: yMax - yMin > MAX_Y_SQUARES ? yMin + MAX_Y_SQUARES : yMax };
}
export function writeSetup(s: GraphSetup): URLSearchParams {
  return new URLSearchParams({ m: String(s.m), c: String(s.c), from: String(s.from), to: String(s.to), ymin: String(s.yMin), ymax: String(s.yMax) });
}

/** The graph-core drawing for what the class has seen so far. Nothing appears until it is asked for. */
export function graphDocument(s: GraphSetup, show: GraphShow): DiagramDocumentV1 {
  const xs = tableXs(s);
  const objects: GraphObject[] = [];
  if (show.points)
    xs.forEach((x, i) => {
      if (show.filled[i]) objects.push({ id: `p${i}`, kind: "point", position: { x, y: yAt(s, x) } });
    });
  if (show.line) {
    // The triangle and the equation belong to the line, so they show only once it is drawn.
    // A gradient triangle one square wide, or two when the gradient is a half, sits where the line crosses x = 0 or the table starts.
    const run = Number.isInteger(s.m) ? 1 : 2;
    const tx = s.from <= 0 && s.to >= run ? 0 : s.from;
    objects.push({
      id: "line",
      kind: "straight",
      display: "line",
      start: { x: s.from, y: yAt(s, s.from) },
      end: { x: s.to, y: yAt(s, s.to) },
      equationVisible: show.equation,
      ...(show.triangle && s.m !== 0 ? { gradientTriangle: { x: tx, run, labels: "values" as const } } : {}),
    } as GraphObject);
  }
  return {
    version: 1,
    styleProfile: "portable-v1",
    axes: {
      x: { negativeSquares: Math.max(1, 1 - Math.min(s.from, 0)), positiveSquares: Math.max(1, Math.max(s.to, 0) + 1), unitsPerSquare: 1 },
      y: { negativeSquares: Math.max(1, -s.yMin), positiveSquares: Math.max(1, s.yMax), unitsPerSquare: 1 },
    },
    originLabel: "O",
    objects,
  };
}
