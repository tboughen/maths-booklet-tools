/**
 * The quadratic graph on the board (docs/tools/LIVE-TOOLS.md "Quadratic graphs"; Tim, 18 Dec 2026): y = ax² + bx + c
 * with a table that runs along the page, filled one value a step, then the points, the curve, the line of symmetry,
 * the turning point, the roots and the equation, each only when asked for. graph-core draws it, as the Graph tool does.
 */
import type { DiagramDocumentV1, GraphObject } from "../../../packages/graph-core/src/types";
import { formatFunction } from "../../../packages/graph-core/src/function";
import { tableXs, valueText } from "../graph/liveGraph";

export type QuadSetup = { a: number; b: number; c: number; from: number; to: number; yMin: number; yMax: number };
export const A_RANGE = { min: -3, max: 3, step: 1 } as const;
export const B_RANGE = { min: -10, max: 10, step: 1 } as const;
export const QC_RANGE = { min: -12, max: 12, step: 1 } as const;
const MAX_Y_SQUARES = 26;

export const quadAt = (s: Pick<QuadSetup, "a" | "b" | "c">, x: number) => Math.round((s.a * x * x + s.b * x + s.c) * 1000) / 1000;

/** A y-axis that holds every value in the table, the turning point when it is inside the table, and the origin. */
export function quadAxesFor(s: Omit<QuadSetup, "yMin" | "yMax">): { yMin: number; yMax: number } {
  const ys = tableXs(s).map((x) => quadAt(s, x));
  const tx = -s.b / (2 * s.a);
  if (tx > s.from && tx < s.to) ys.push(quadAt(s, tx));
  let yMin = Math.min(0, Math.floor(Math.min(...ys))) - 1,
    yMax = Math.max(0, Math.ceil(Math.max(...ys))) + 1;
  while (yMax - yMin > MAX_Y_SQUARES) {
    if (-yMin > yMax) yMin++;
    else yMax--;
  }
  return { yMin, yMax };
}

/** The setup a link describes; anything missing or out of range falls back to y = x² − 2x − 3, x from −2 to 4. */
export function readQuad(params: URLSearchParams): QuadSetup {
  const num = (k: string, d: number, lo: number, hi: number) => {
    const v = Number(params.get(k));
    if (!params.has(k) || !Number.isFinite(v)) return d;
    return Math.min(hi, Math.max(lo, Math.round(v)));
  };
  let a = num("a", 1, A_RANGE.min, A_RANGE.max);
  if (a === 0) a = 1;
  const b = num("b", -2, B_RANGE.min, B_RANGE.max),
    c = num("c", -3, QC_RANGE.min, QC_RANGE.max);
  let from = num("from", -2, -8, 7),
    to = num("to", 4, -7, 8);
  if (to <= from) [from, to] = [-2, 4];
  const auto = quadAxesFor({ a, b, c, from, to });
  const yMin = num("ymin", auto.yMin, -25, 0),
    yMax = num("ymax", auto.yMax, 1, 25);
  return { a, b, c, from, to, yMin, yMax: yMax - yMin > MAX_Y_SQUARES ? yMin + MAX_Y_SQUARES : yMax };
}
export function writeQuad(s: QuadSetup): URLSearchParams {
  return new URLSearchParams({ a: String(s.a), b: String(s.b), c: String(s.c), from: String(s.from), to: String(s.to), ymin: String(s.yMin), ymax: String(s.yMax) });
}

/**
 * A value as the board prints it: a whole number or a short decimal (0.5, 0.25) as it is, an exact fraction such as
 * 1/3 (drawn stacked on the board), or, when it is neither (an irrational root), rounded to 1 dp after ≈.
 */
export function quadText(v: number): string {
  const r = Math.round(v * 100) / 100;
  if (Math.abs(r - v) < 1e-9) return `= ${valueText(r)}`;
  for (let d = 3; d <= 24; d++) {
    const top = Math.round(v * d);
    if (Math.abs(v * d - top) < 1e-9) return `= ${top < 0 ? "−" : ""}${Math.abs(top)}/${d}`;
  }
  return `≈ ${valueText(Math.round(v * 10) / 10)}`;
}
/** A value inside brackets, with no = sign: (1/3, −4). */
const bare = (v: number) => quadText(v).replace(/^= /, "");
export const turningPoint = (s: Pick<QuadSetup, "a" | "b" | "c">) => { const x = -s.b / (2 * s.a); return { x, y: s.a * x * x + s.b * x + s.c }; };
/** Where the curve crosses the x-axis, smallest first: none, one (touching) or two. */
export function roots(s: Pick<QuadSetup, "a" | "b" | "c">): number[] {
  const d = s.b * s.b - 4 * s.a * s.c;
  if (d < 0) return [];
  if (d === 0) return [-s.b / (2 * s.a)];
  const r = Math.sqrt(d);
  return [(-s.b - r) / (2 * s.a), (-s.b + r) / (2 * s.a)].sort((p, q) => p - q);
}
/** The roots the board can show: those on the drawn curve, inside the table. */
export const shownRoots = (s: QuadSetup) => roots(s).filter((x) => x >= s.from - 1e-9 && x <= s.to + 1e-9);

export type QuadStage = "plot" | "curve" | "symmetry" | "turning" | "roots" | "equation";
const STAGE_NAMES: Record<QuadStage, string> = { plot: "Plot", curve: "Draw curve", symmetry: "Line of symmetry", turning: "Turning point", roots: "Roots", equation: "Equation" };
/** The steps after the table. The turning point and its line wait until it is on the curve; roots until there are some to show. */
export function quadStages(s: QuadSetup): QuadStage[] {
  const t = turningPoint(s).x, inside = t >= s.from && t <= s.to;
  return ["plot", "curve", ...(inside ? (["symmetry", "turning"] as const) : []), ...(shownRoots(s).length ? (["roots"] as const) : []), "equation"];
}

export type QuadView = { filled: boolean[]; stage: number };
export const quadStart = (s: Pick<QuadSetup, "from" | "to">): QuadView => ({ filled: tableXs(s).map(() => false), stage: 0 });
/**
 * A saved or carried-over view made to fit this setup. A table that now starts at another x keeps each value with its
 * own x. When the coefficients change (`before` was the old setup), the steps are matched by name, not by number: the
 * new curve may have no roots or no turning point in the table, and a step the class has not been shown never appears.
 */
export function fitQuadView(s: QuadSetup, v: unknown, fromBefore = s.from, before?: QuadSetup): QuadView {
  const n = tableXs(s).length, shift = s.from - fromBefore;
  const raw = (v && typeof v === "object" ? v : {}) as { filled?: unknown; stage?: unknown };
  const filled = Array.from({ length: n }, (_, i) => Array.isArray(raw.filled) && raw.filled[i + shift] === true);
  let stage = Number.isInteger(raw.stage) ? Math.max(0, Math.min(quadStages(before ?? s).length, raw.stage as number)) : 0;
  if (before) {
    const seen = new Set(quadStages(before).slice(0, stage)), next = quadStages(s);
    stage = 0;
    while (stage < next.length && seen.has(next[stage])) stage++;
  }
  return { filled, stage: filled.every(Boolean) ? stage : 0 };
}
export const quadSteps = (s: QuadSetup) => tableXs(s).length + quadStages(s).length;
export const quadAtStep = (v: QuadView) => v.filled.filter(Boolean).length + v.stage;
export function quadNext(s: QuadSetup, v: QuadView): QuadView {
  const i = v.filled.indexOf(false);
  if (i >= 0) return { filled: v.filled.map((f, k) => f || k === i), stage: 0 };
  return { ...v, stage: Math.min(quadStages(s).length, v.stage + 1) };
}
export function quadBack(_s: QuadSetup, v: QuadView): QuadView {
  if (v.stage > 0) return { ...v, stage: v.stage - 1 };
  const i = v.filled.lastIndexOf(true);
  return i < 0 ? v : { filled: v.filled.map((f, k) => f && k !== i), stage: 0 };
}
export function quadNextName(s: QuadSetup, v: QuadView): string {
  if (v.filled.includes(false)) return "Next value";
  return STAGE_NAMES[quadStages(s)[v.stage]] ?? "Next step";
}
export const quadShown = (s: QuadSetup, v: QuadView) => new Set(quadStages(s).slice(0, v.stage));

/** The facts written beside the graph so far, in order: what the class has been shown, nothing more. */
export function quadFacts(s: QuadSetup, v: QuadView): { key: QuadStage; text: string }[] {
  const done = quadShown(s, v), t = turningPoint(s), r = shownRoots(s);
  const out: { key: QuadStage; text: string }[] = [];
  if (done.has("symmetry")) out.push({ key: "symmetry", text: `Line of symmetry: x ${quadText(t.x)}` });
  if (done.has("turning")) out.push({ key: "turning", text: `Turning point: (${bare(t.x)}, ${bare(t.y)})` });
  if (done.has("roots")) out.push({ key: "roots", text: `Roots: ${r.map((x) => `x ${quadText(x)}`).join(" and ")}` });
  if (done.has("equation")) out.push({ key: "equation", text: formatFunction({ family: "polynomial", a: s.a, b: s.b, c: s.c }) });
  return out;
}

/** The graph-core drawing for what the class has seen so far. */
export function quadDocument(s: QuadSetup, v: QuadView): DiagramDocumentV1 {
  const xs = tableXs(s), done = quadShown(s, v), t = turningPoint(s);
  const objects: GraphObject[] = [];
  if (done.has("plot")) xs.forEach((x, i) => { if (v.filled[i]) objects.push({ id: `p${i}`, kind: "point", position: { x, y: quadAt(s, x) } }); });
  if (done.has("curve")) objects.push({ id: "curve", kind: "function", equation: { family: "polynomial", a: s.a, b: s.b, c: s.c }, from: s.from, to: s.to });
  if (done.has("symmetry")) objects.push({ id: "sym", kind: "straight", display: "segment", strokeStyle: "dashed", start: { x: t.x, y: s.yMin }, end: { x: t.x, y: s.yMax }, equationVisible: false });
  if (done.has("turning")) objects.push({ id: "tp", kind: "point", position: { x: t.x, y: t.y } });
  if (done.has("roots")) shownRoots(s).forEach((x, i) => objects.push({ id: `r${i}`, kind: "point", position: { x, y: 0 } }));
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
