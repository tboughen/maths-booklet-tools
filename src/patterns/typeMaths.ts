/**
 * Patterns in the teacher's words (ALG-14, campaign changes 4 and 5, Dec 2026).
 *
 * - Picture presets: the shapes teachers draw (a row growing at one or both ends, L, T, cross, rectangles), each
 *   a rule of arms, so the "arms" and "columns" model stays under Build your own.
 * - Type the maths: a sequence of counts, "4, 7, 10, ?", builds a pattern with those counts. This reads structure
 *   only: the terms the teacher typed become the patterns drawn; "?" becomes a pattern for pupils to draw (the
 *   answers copy draws it from the rule, as it always has). No term is printed.
 * - Overlaps: arms that cover the same square are found, so the teacher is told instead of losing a tile silently.
 */
import { SHAPES, countOf, type Arm, type Growing, type Rule, type ShapeKind } from "../../packages/pattern-core/src";

type ArmsRule = Extract<Rule, { type: "arms" }>;
type Dir = { dx: number; dy: number };
const RIGHT: Dir = { dx: 1, dy: 0 },
  LEFT: Dir = { dx: -1, dy: 0 },
  UP: Dir = { dx: 0, dy: 1 },
  DOWN: Dir = { dx: 0, dy: -1 };
/** The cell next to a single middle tile at (0, 0) in each direction. */
const from = (d: Dir) => ({ x: d.dx, y: d.dy });
const arm = (d: Dir, grow: number, start = grow, shade: Arm["shade"] = "white"): Arm => ({ from: from(d), dx: d.dx, dy: d.dy, start, grow, shade });

export type PresetId = "row-one-end" | "row-both-ends" | "l-shape" | "t-shape" | "cross" | "rectangle" | "square";
export interface Preset {
  id: PresetId;
  name: string;
  /** Tiles added each time per arm (arm presets), so "+2 each time" is one control. */
  arms: Dir[];
}
export const PRESETS: Preset[] = [
  { id: "row-one-end", name: "Row growing at one end", arms: [RIGHT] },
  { id: "row-both-ends", name: "Row growing at both ends", arms: [LEFT, RIGHT] },
  { id: "l-shape", name: "L shape", arms: [RIGHT, UP] },
  { id: "t-shape", name: "T shape", arms: [LEFT, RIGHT, DOWN] },
  { id: "cross", name: "Cross", arms: [LEFT, RIGHT, UP, DOWN] },
  { id: "rectangle", name: "Rectangle n by n + 1", arms: [] },
  { id: "square", name: "Square n by n", arms: [] },
];

/** The rule of a preset, each arm growing by `each` tiles every time (and starting with that many). */
export function presetRule(id: PresetId, each = 1, old?: Rule): Rule {
  if (id === "rectangle") return { type: "rectangle", columns: { a: 1, b: 1 }, rows: { a: 0, b: 1 }, shade: old?.type === "rectangle" ? old.shade : "white" };
  if (id === "square") return { type: "rectangle", columns: { a: 0, b: 1 }, rows: { a: 0, b: 1 }, shade: old?.type === "rectangle" ? old.shade : "white" };
  const p = PRESETS.find((x) => x.id === id)!;
  const coreShade = old?.type === "arms" ? old.coreShade : "grey";
  return { type: "arms", core: [{ x: 0, y: 0 }], coreShade, arms: p.arms.map((d) => arm(d, each)) };
}

/** Which preset a rule is, if any, and how many tiles each arm adds. */
export function presetOf(rule: Rule): { id: PresetId; each: number } | null {
  if (rule.type === "rectangle") {
    const { columns: c, rows: r } = rule;
    if (c.a === 1 && c.b === 1 && r.a === 0 && r.b === 1) return { id: "rectangle", each: 1 };
    if (c.a === 0 && c.b === 1 && r.a === 0 && r.b === 1) return { id: "square", each: 1 };
    return null;
  }
  if (rule.core.length !== 1 || rule.core[0].x !== 0 || rule.core[0].y !== 0 || !rule.arms.length) return null;
  const each = rule.arms[0].grow;
  if (!rule.arms.every((a) => a.grow === each && a.start === each && a.from.x === a.dx && a.from.y === a.dy)) return null;
  for (const p of PRESETS) {
    if (p.arms.length !== rule.arms.length) continue;
    const used = [...rule.arms];
    if (p.arms.every((d) => {
      const k = used.findIndex((a) => a.dx === d.dx && a.dy === d.dy);
      if (k < 0) return false;
      used.splice(k, 1);
      return true;
    }))
      return { id: p.id, each };
  }
  return null;
}

/** Squares two or more arms (or an arm and the middle) both cover in any pattern drawn: tiles that silently merge. */
export function overlaps(p: Growing): { n: number; cells: number } | null {
  if (p.rule.type !== "arms") return null;
  for (const s of p.steps) {
    const seen = new Set<string>(),
      twice = new Set<string>();
    const put = (x: number, y: number) => {
      const k = `${x},${y}`;
      if (seen.has(k)) twice.add(k);
      seen.add(k);
    };
    for (const c of p.rule.core) put(c.x, c.y);
    for (const a of p.rule.arms) for (let j = 0; j < a.start + a.grow * (s.n - 1); j++) put(a.from.x + a.dx * j, a.from.y + a.dy * j);
    if (twice.size) return { n: s.n, cells: twice.size };
  }
  return null;
}

/* ---------- Type the maths ---------- */

export interface SequenceReading {
  /** The typed terms; null where the teacher typed ? (a pattern for pupils to draw). */
  terms: (number | null)[];
  rule?: Rule;
  /** "add 3 each time" or "n by n + 1": how the counts were read (for the chips). */
  read?: string;
  /** A repeating pattern typed as shape names. */
  shapes?: ShapeKind[];
  error?: string;
}

const SHAPE_WORDS: Record<string, ShapeKind> = Object.fromEntries([
  ...SHAPES.map((s) => [s, s] as const),
  ...SHAPES.map((s) => [`${s}s`, s] as const),
  ["o", "circle"],
  ["dot", "circle"],
]);

/** Reads "4, 7, 10, ?" (counts of tiles in patterns 1, 2, 3, …) or "circle, square, triangle" (a repeat). */
export function readSequence(text: string): SequenceReading {
  const parts = text
    .split(/[,;\s]+/)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t && t !== "..." && t !== "…");
  if (!parts.length) return { terms: [], error: "Type the number of tiles in each pattern, such as 4, 7, 10, ?" };
  if (parts.every((t) => SHAPE_WORDS[t])) {
    const shapes = parts.map((t) => SHAPE_WORDS[t]);
    if (shapes.length > 6) return { terms: [], error: "Type the shapes of one repeat: up to 6 shapes." };
    return { terms: [], shapes, read: `${shapes.length} shapes repeat` };
  }
  const terms: (number | null)[] = [];
  for (const t of parts) {
    if (t === "?" || /^_+$/.test(t)) terms.push(null);
    else if (/^\d+$/.test(t)) terms.push(Number(t));
    else return { terms, error: `"${t}" is not a number of tiles. Type whole numbers such as 4, 7, 10, and ? for a pattern pupils draw.` };
  }
  if (terms.length > 6) return { terms, error: "Type up to 6 patterns." };
  const known = terms.map((v, i) => ({ v, n: i + 1 })).filter((x): x is { v: number; n: number } => x.v !== null);
  if (known.length < 2) return { terms, error: "Type at least two numbers so the pattern can be seen, such as 4, 7, ?" };
  if (known.some((k) => k.v < 1)) return { terms, error: "Each pattern needs at least one tile." };
  // Linear: the same difference every time.
  const d = (known[1].v - known[0].v) / (known[1].n - known[0].n);
  const a = known[0].v - d * (known[0].n - 1);
  if (Number.isInteger(d) && known.every((k) => a + d * (k.n - 1) === k.v)) {
    if (d < 1) return { terms, error: d === 0 ? "Every pattern is the same size: type counts that grow, such as 3, 5, 7." : "The counts go down: type a pattern that grows." };
    const rule = linearRule(a, d);
    if (!rule) return { terms, error: `A pattern growing by ${d} each time from ${a} is too large to draw. Try smaller numbers.` };
    return { terms, rule, read: `adds ${d} each time` };
  }
  const rect = rectangleRule(known);
  if (rect) return { terms, rule: rect.rule, read: rect.read };
  return { terms, error: "These counts don't grow by the same amount each time, and they aren't a rectangle of tiles. Check the numbers." };
}

/** n-th pattern has a + d(n − 1) tiles: a middle tile and up to four arms. */
function linearRule(a: number, d: number): ArmsRule | null {
  const k = Math.min(4, d);
  const grows = Array.from({ length: k }, (_, i) => Math.floor(d / k) + (i < d % k ? 1 : 0));
  const rest = a - 1;
  if (rest < 0 || grows.some((g) => g > 6)) return null;
  const starts = Array.from({ length: k }, (_, i) => Math.floor(rest / k) + (i < rest % k ? 1 : 0));
  if (starts.some((s) => s > 12)) return null;
  const order = k === 1 ? [RIGHT] : k === 2 ? [LEFT, RIGHT] : k === 3 ? [LEFT, RIGHT, UP] : [LEFT, RIGHT, UP, DOWN];
  return { type: "arms", core: [{ x: 0, y: 0 }], coreShade: "grey", arms: order.map((dir, i) => arm(dir, grows[i], starts[i])) };
}

/** A rectangle of (a + b n) columns by (c + e n) rows that gives the typed counts. */
function rectangleRule(known: { v: number; n: number }[]): { rule: Rule; read: string } | null {
  for (let b = 0; b <= 4; b++)
    for (let e = b; e <= 4; e++)
      for (let a = -4; a <= 12; a++)
        for (let c = -4; c <= 12; c++) {
          if (!b && !e) continue;
          if (known.every((k) => (a + b * k.n) * (c + e * k.n) === k.v && a + b * k.n > 0 && c + e * k.n > 0)) {
            const side = (p: number, q: number) => (q === 0 ? `${p}` : `${q === 1 ? "" : q}n${p > 0 ? ` + ${p}` : p < 0 ? ` − ${-p}` : ""}`);
            return { rule: { type: "rectangle", columns: { a, b }, rows: { a: c, b: e }, shade: "white" }, read: `a rectangle ${side(a, b)} by ${side(c, e)}` };
          }
        }
  return null;
}

/**
 * The pattern for a reading: one pattern per typed term (? for pupils to draw). The teacher's picture is kept: when
 * the rule of `before` (the pattern when typing began) or of `p` already gives every typed count, only the patterns
 * drawn or left to draw change, so turning 7 into ? keeps an L-shape an L-shape. Otherwise the reading's rule is used.
 */
export function drawSequence(p: Growing, reading: SequenceReading, before?: Growing): Growing {
  if (reading.error || !reading.rule) throw Error(reading.error ?? "Type the number of tiles in each pattern, such as 4, 7, 10, ?");
  const fits = (g: Growing | undefined): g is Growing =>
    !!g && reading.terms.every((t, i) => t === null || countOf(g, i + 1) === t) && reading.terms.some((t) => t !== null);
  const rule = fits(before) ? before.rule : fits(p) ? p.rule : reading.rule;
  return {
    ...p,
    rule,
    steps: reading.terms.map((t, i) => ({ n: i + 1, state: t === null ? ("draw" as const) : ("drawn" as const) })),
  };
}
