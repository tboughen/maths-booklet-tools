/**
 * Question families for ELC Entry 1, ELC3 Halves and patterns (spec 3.1 halves, 7.1 equipment, 13.2 copy, continue
 * and make patterns; ELC Entry 1 plan from the spec, 11 Dec 2026, lessons 12 to 15). Booklet profile "elc" (N48):
 * short sentences, numbers to 10, answers hidden on the pupil copy. Pictures from the fraction shapes tool (shapes cut
 * into equal parts, groups of objects; hidden shading shows only on the answers copy) and the patterns tool
 * (repeating patterns with dashed boxes whose shapes are hidden answers).
 *
 * elc3.shade-half     Shade half of a shape (two or four parts · six, eight or ten parts) · is half shaded?
 * elc3.half-of-set    Half of a set: in two rows · in one row · sharing stories
 * elc3.pattern-next   Repeating patterns: what comes next (two shapes) · next two (three in the repeat) · fill the gaps
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import { NAMES, card, line, text } from "./elc2-add-subtract";

type Item = Card["items"][number];
const fractionShapes = (items: unknown[], extra: Record<string, unknown> = {}): Item =>
  ({ type: "diagram", diagram: { tool: "fraction-shapes", spec: { items, ...extra } } }) as unknown as Item;
const patterns = (pattern: unknown): Item => ({ type: "diagram", diagram: { tool: "patterns", spec: { pattern } } }) as unknown as Item;
const range = (n: number) => Array.from({ length: n }, (_, k) => k);

/* ---------- elc3.shade-half ---------- */

/** A shape cut into equal parts: a circle (sectors), a regular polygon (triangles from its centre) or a grid of squares (a rectangle, or a square when it is 2 by 2). */
export type Shape = { type: "circle"; parts: number } | { type: "polygon"; sides: number } | { type: "rectangle"; columns: number; rows: number };
const SHAPES_TWO_FOUR: Shape[] = [
  { type: "circle", parts: 2 }, { type: "rectangle", columns: 2, rows: 1 }, { type: "rectangle", columns: 1, rows: 2 },
  { type: "circle", parts: 4 }, { type: "polygon", sides: 4 }, { type: "rectangle", columns: 2, rows: 2 }, { type: "rectangle", columns: 4, rows: 1 },
];
const SHAPES_MORE: Shape[] = [
  { type: "circle", parts: 6 }, { type: "circle", parts: 8 }, { type: "polygon", sides: 6 }, { type: "polygon", sides: 8 },
  { type: "rectangle", columns: 3, rows: 2 }, { type: "rectangle", columns: 4, rows: 2 }, { type: "rectangle", columns: 5, rows: 2 },
  { type: "rectangle", columns: 6, rows: 1 }, { type: "rectangle", columns: 2, rows: 3 }, { type: "circle", parts: 10 },
];
export const partsOf = (s: Shape) => (s.type === "circle" ? s.parts : s.type === "polygon" ? s.sides : s.columns * s.rows);
/** Square cells in a rectangle (big enough to shade with a pencil: a 5 by 2 is 70 mm wide). */
const CELL_MM = 14;
/** The shape's name as Entry 1 pupils learn it: a grid as wide as it is tall (2 by 2) is a square, not a rectangle. */
export const SHAPE_WORD = (s: Shape) =>
  s.type === "circle" ? "circle"
  : s.type === "polygon" ? (s.sides === 4 ? "square" : s.sides === 6 ? "hexagon" : "octagon")
  : s.columns * CELL_MM === s.rows * CELL_MM ? "square" : "rectangle";
/** The parts that make one half: the first half of the sectors or triangles; the left half of a rectangle (or its top half when it has one column). */
export function halfParts(s: Shape): number[] {
  const n = partsOf(s);
  if (s.type !== "rectangle") return range(n / 2);
  if (s.columns % 2 === 0) return range(n).filter((k) => k % s.columns < s.columns / 2);
  return range(n / 2);
}
function shapeItem(s: Shape, shaded: number[], answer: number[]): Record<string, unknown> {
  // Big enough to shade with a pencil: 45 mm round shapes, 14 mm squares in a rectangle.
  if (s.type === "circle") return { type: "circle", parts: s.parts, sizeMm: 45, shaded, answer };
  if (s.type === "polygon") return { type: "polygon", sides: s.sides, sizeMm: 45, shaded, answer };
  return { type: "rectangle", columns: s.columns, rows: s.rows, cellMm: { w: CELL_MM, h: CELL_MM }, shaded, answer };
}

export type HalfShapeValues = { lv: number; shape: number; shaded: number };

export const shadeHalf: QuestionFamily<HalfShapeValues> = {
  id: "elc3.shade-half",
  version: 1,
  objective: "ELC3.01",
  title: "Shade half of a shape",
  levels: [
    { level: 1, name: "Two or four parts", adds: "A circle, square or rectangle cut into 2 or 4 equal parts: shade half." },
    { level: 2, name: "Six, eight or ten parts", adds: "More equal parts: count them, then shade half of them." },
    { level: 3, name: "Is half shaded?", adds: "Some parts already shaded: pupils say yes or no." },
  ],
  draw(r, level) {
    if (level === 1) return { lv: level, shape: r.int(0, SHAPES_TWO_FOUR.length - 1), shaded: 0 };
    // Six, eight or ten parts evenly, then a shape with that many, so no one answer crowds in.
    if (level === 2) { const n = r.pick([6, 8, 10]); return { lv: level, shape: r.pick(range(SHAPES_MORE.length).filter((k) => partsOf(SHAPES_MORE[k]) === n)), shaded: 0 }; }
    const pool = [...SHAPES_TWO_FOUR.slice(3), ...SHAPES_MORE];
    const shape = r.int(0, pool.length - 1), n = partsOf(pool[shape]);
    // Half shaded about half the time; otherwise one part more or fewer than half.
    const shaded = r.chance(0.5) ? n / 2 : n / 2 + r.pick([-1, 1]);
    return { lv: level, shape, shaded };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.lv !== level) out.push("The values are for another level.");
    const s = shapeOf(v);
    if (!s) return ["No such shape."];
    if (partsOf(s) % 2) out.push("A shape has an even number of equal parts.");
    if (level === 3 && (v.shaded < 1 || v.shaded >= partsOf(s))) out.push("Some parts are shaded and some are not.");
    return out;
  },
  answer(v) {
    const s = shapeOf(v)!, n = partsOf(s);
    if (v.lv === 3) return v.shaded * 2 === n ? "Yes" : "No";
    return `${n / 2} of the ${n} parts`;
  },
  // A second way: pair the parts off (one shaded, one not) and see whether any are left over.
  check(v) {
    const s = shapeOf(v)!, n = partsOf(s);
    if (v.lv === 3) {
      let shaded = v.shaded, white = n - v.shaded;
      while (shaded > 0 && white > 0) { shaded--; white--; }
      return shaded === 0 && white === 0 ? "Yes" : "No";
    }
    return `${halfParts(s).length} of the ${n} parts`;
  },
  key: (v) => `${v.lv}|${v.shape}|${v.shaded}`,
  features: (v) => ({ shape: SHAPE_WORD(shapeOf(v)!), parts: partsOf(shapeOf(v)!), ...(v.lv === 3 ? { half: v.shaded * 2 === partsOf(shapeOf(v)!) ? "yes" : "no" } : {}) }),
  card(v) {
    const s = shapeOf(v)!;
    if (v.lv === 3)
      return card([text(`Is half of the ${SHAPE_WORD(s)} shaded?`), fractionShapes([shapeItem(s, range(v.shaded), [])]), text("Write yes or no."), line(shadeHalf.answer(v))]);
    return card([text(`Shade half of the ${SHAPE_WORD(s)}.`), fractionShapes([shapeItem(s, [], halfParts(s))]), line(String(partsOf(s) / 2), "How many parts did you shade?")]);
  },
};
function shapeOf(v: HalfShapeValues): Shape | undefined {
  return (v.lv === 1 ? SHAPES_TWO_FOUR : v.lv === 2 ? SHAPES_MORE : [...SHAPES_TWO_FOUR.slice(3), ...SHAPES_MORE])[v.shape];
}

/* ---------- elc3.half-of-set ---------- */

const SET_OBJECTS = [["circle", "counters"], ["square", "squares"], ["triangle", "triangles"], ["star", "stars"]] as const;
const SHARE = [["apple", "apples"], ["sweet", "sweets"], ["sticker", "stickers"], ["grape", "grapes"], ["card", "cards"], ["biscuit", "biscuits"]] as const;

export type HalfSetValues = { lv: number; n: number; perRow: number; object: number; who: number; other: number; form: 0 | 1 };

export const halfOfSet: QuestionFamily<HalfSetValues> = {
  id: "elc3.half-of-set",
  version: 1,
  objective: "ELC3.02",
  title: "Half of a set of objects",
  levels: [
    { level: 1, name: "In two rows", adds: "2 to 10 objects in two equal rows: shade one row." },
    { level: 2, name: "Not in two rows", adds: "4 to 6 objects in one row, or 4 to 10 in rows of 3, 4 or 5 that do not show the half: pupils split them into two equal groups." },
    { level: 3, name: "Sharing stories", adds: "No picture: two people share 2 to 10 things equally, or half are given away." },
  ],
  draw(r, level) {
    const n = 2 * r.int(level === 2 ? 2 : 1, 5);
    const who = r.int(0, NAMES.length - 1);
    let other = r.int(0, NAMES.length - 2);
    if (other >= who) other++;
    // Level 2 never lays the half out: one row (up to 6: a row of 8 is wider than a column) or rows of 3, 4 or 5 that are not n ÷ 2.
    const rows = [3, 4, 5].filter((k) => k < n && k !== n / 2);
    const perRow = level === 1 ? n / 2 : level === 2 ? (n <= 6 && r.chance(0.4) ? n : r.pick(rows)) : n;
    return { lv: level, n, perRow, object: r.int(0, level === 3 ? SHARE.length - 1 : SET_OBJECTS.length - 1), who, other, form: r.pick([0, 1] as const) };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.lv !== level) out.push("The values are for another level.");
    if (v.n % 2 || v.n < 2 || v.n > 10) out.push("An even number from 2 to 10.");
    if (level === 2 && v.n < 4) out.push("A row of 4 or more.");
    if (level === 1 && v.perRow * 2 !== v.n) out.push("Level 1 is two equal rows.");
    if (level === 2 && (v.perRow === v.n / 2 || v.perRow > 6)) out.push("Level 2 never shows the half as two rows, and a row holds at most 6.");
    if (v.who === v.other) out.push("Two different people.");
    return out;
  },
  answer: (v) => String(v.n / 2),
  // A second way: deal the objects out one at a time to two groups and count one group.
  check(v) {
    const groups = [0, 0];
    for (let k = 0; k < v.n; k++) groups[k % 2]++;
    return groups[0] === groups[1] ? String(groups[0]) : "not equal";
  },
  key: (v) => (v.lv === 3 ? `${v.lv}|${v.n}|${v.object}|${v.form}` : `${v.lv}|${v.n}|${v.perRow}|${v.object}`),
  features: (v) => ({ n: v.n, ...(v.lv === 3 ? { form: v.form } : { object: SET_OBJECTS[v.object][1] }) }),
  card(v) {
    const half = String(v.n / 2);
    if (v.lv === 3) {
      const [, many] = SHARE[v.object], p = NAMES[v.who], q = NAMES[v.other];
      const lines = v.form === 0 ? [`${p} and ${q} share ${v.n} ${many} equally.`, `How many ${many} does each one get?`] : [`${p} has ${v.n} ${many}.`, `${p} gives half of them to ${q}.`, `How many ${many} does ${q} get?`];
      return card([...lines.map(text), line(half)]);
    }
    const [object, many] = SET_OBJECTS[v.object];
    return card([
      text(`Shade half of the ${many}.`),
      fractionShapes([{ type: "objects", count: v.n, object, perRow: v.perRow, sizeMm: 10, answer: range(v.n / 2) }]),
      line(half, `Half of ${v.n} is`),
    ]);
  },
};

/* ---------- elc3.pattern-next ---------- */

const SHAPES = ["circle", "square", "triangle", "star", "hexagon", "heart"] as const;
const FILLS = ["white", "grey", "black"] as const;
type Piece = { shape: (typeof SHAPES)[number]; fill: (typeof FILLS)[number] };
/** The repeat's pieces, as indexes into the unit: AB, ABC, ABB, AAB. */
const UNITS: Record<string, number[]> = { AB: [0, 1], ABC: [0, 1, 2], ABB: [0, 1, 1], AAB: [0, 0, 1] };

export type PatternValues = { lv: number; unit: keyof typeof UNITS; pieces: Piece[]; length: number; gaps: number[]; next: number };
const pieceName = (p: Piece) => `${p.fill} ${p.shape}`;
const unitOf = (v: PatternValues): Piece[] => UNITS[v.unit].map((k) => v.pieces[k]);

export const patternNext: QuestionFamily<PatternValues> = {
  id: "elc3.pattern-next",
  version: 1,
  objective: "ELC3.03",
  title: "Repeating patterns: what comes next?",
  columns: 1,
  levels: [
    { level: 1, name: "What comes next?", adds: "Two shapes take turns (AB): draw the next one." },
    { level: 2, name: "The next two", adds: "Three in the repeat (ABC, ABB, AAB): draw the next two." },
    { level: 3, name: "Fill the gaps", adds: "One or two gaps inside the pattern, after the first repeat and before the last shape." },
  ],
  draw(r, level) {
    const unit = level === 1 ? "AB" : r.pick(level === 2 ? (["ABC", "ABB", "AAB"] as const) : (["AB", "ABC", "ABB", "AAB"] as const));
    const kinds = new Set(UNITS[unit]).size;
    // Pieces differ by shape, by fill, or both; never two pieces the same.
    const way = r.pick(["shape", "fill", "both"] as const);
    const shapes = r.shuffle(SHAPES), fills = r.shuffle(FILLS);
    const pieces: Piece[] = range(kinds).map((k) => ({ shape: way === "fill" ? shapes[0] : shapes[k], fill: way === "shape" ? (fills[0] === "white" ? "grey" : fills[0]) : fills[k] }));
    const size = UNITS[unit].length;
    if (level === 1) return { lv: level, unit, pieces, length: r.int(4, 7), gaps: [], next: 1 };
    if (level === 2) return { lv: level, unit, pieces, length: r.pick([6, 7, 8]), gaps: [], next: 2 };
    const length = size === 2 ? 8 : 9;
    // Gaps sit inside the pattern: after the first repeat (so it can be seen) and never last (that would be "what comes next").
    const first = r.pick(range(length - 1).filter((k) => k >= size));
    const second = r.chance(0.5) ? range(length - 1).filter((k) => k >= size && Math.abs(k - first) > 1) : [];
    const gaps = second.length ? [first, r.pick(second)] : [first];
    return { lv: level, unit, pieces, length, gaps: gaps.sort((a, b) => a - b), next: 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.lv !== level) out.push("The values are for another level.");
    const unit = unitOf(v);
    if (v.length < unit.length * 2) out.push("The repeat shows at least twice.");
    if (new Set(v.pieces.map(pieceName)).size !== v.pieces.length) out.push("The pieces are different.");
    if (v.gaps.some((g) => g < unit.length || g >= v.length)) out.push("Gaps come after the first repeat.");
    if (v.gaps.some((g, i) => i > 0 && g === v.gaps[i - 1] + 1)) out.push("Two gaps never sit side by side.");
    if (level === 3 && !v.gaps.length) out.push("Level 3 has a gap.");
    if (level === 3 && v.gaps.includes(v.length - 1)) out.push("Level 3 never hides the last shape: gaps sit inside the pattern.");
    return out;
  },
  // The hidden places, read by their place in the repeat.
  answer(v) {
    const unit = unitOf(v);
    const places = [...v.gaps, ...range(v.next).map((k) => v.length + k)];
    return places.map((k) => pieceName(unit[k % unit.length])).join(", ");
  },
  // A second way: write the pattern out by repeating the unit, piece by piece, then read the hidden places off it.
  check(v) {
    const unit = unitOf(v), row: Piece[] = [];
    while (row.length < v.length + v.next) for (const p of unit) row.push(p);
    return [...v.gaps.map((k) => row[k]), ...row.slice(v.length, v.length + v.next)].map(pieceName).join(", ");
  },
  key: (v) => `${v.lv}|${v.unit}|${v.pieces.map(pieceName).join("/")}|${v.length}|${v.gaps.join(".")}`,
  features: (v) => ({ unit: v.unit, length: v.length, gaps: v.gaps.length }),
  card(v) {
    const ask = v.next === 1 ? "What comes next? Draw it in the box." : v.next === 2 ? "Draw the next two shapes in the boxes." : v.gaps.length === 1 ? "Draw the missing shape in the box." : "Draw the missing shapes in the boxes.";
    return card([text(ask), patterns({ mode: "repeating", unit: unitOf(v), length: v.length, gaps: v.gaps, next: v.next, sizeMm: v.length + v.next > 9 ? 12 : 14 })]);
  },
};

export const ELC3_FAMILIES = [shadeHalf, halfOfSet, patternNext] as unknown as QuestionFamily<never>[];
