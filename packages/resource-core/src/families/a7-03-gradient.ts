/**
 * Question family: find the gradient of a straight line drawn on a grid (A7.03, positive gradients only), as the
 * A7.03 booklet asks it: two perfect points, the dashed step drawn, a ratio table (x → | y ↑) and "Gradient =".
 * Replaces the hand-made Model board whiteboards of 5 December 2026 (launches.py), which this keeps exactly: copies of
 * the question's own card with new numbers; the grid can grow taller but never wider than the question's own grid.
 *
 * Levels (every one inside A7.03: no negative gradients, which belong to a later objective):
 * 1. Whole-number gradient, along 1 or 2 squares.
 * 2. Whole-number gradient with neither point at the origin, along 2 or 3 squares, so the table needs a divide.
 * 3. Fraction gradient (a proper fraction), along 2 to 5 squares.
 * 4. Scaled axes: each square up is worth 2; whole-number gradient, along 1 or 2 squares.
 */
import type { Card } from "../schema";
import { answerText, frac } from "../engine/fraction";
import type { QuestionFamily } from "../engine/family";

export type GradientValues = { x1: number; y1: number; x2: number; y2: number; /** Units each square up is worth. */ ys: 1 | 2 };

/** The tallest grid a gradient card may have, in squares (about 170 mm of card at printed size; the A7.03 booklet's Q1 is 140 mm). */
export const MAX_Y_SQUARES = 8;

const LEVELS = [
  { level: 1, name: "Whole-number gradients", adds: "Along 1 or 2 squares; the gradient is a whole number." },
  { level: 2, name: "Points away from O", adds: "Neither point is at the origin and the step is 2 or 3 along, so pupils read both points and divide." },
  { level: 3, name: "Fraction gradients", adds: "The line goes up less than it goes along, so the gradient is a fraction." },
  { level: 4, name: "Scaled axes", adds: "Each square up is worth 2, so pupils read the scale, not count squares." },
] as const;

/** Every (along, up) step with a proper-fraction gradient, along 2 to 5. */
const FRACTION_STEPS: [number, number][] = [2, 3, 4, 5].flatMap((a) => Array.from({ length: a - 1 }, (_, i): [number, number] => [a, i + 1]));

const run = (v: GradientValues) => v.x2 - v.x1;
const rise = (v: GradientValues) => v.y2 - v.y1;

/** A whole number or a fraction as the ratio table writes it ("2", "1/3"). */
const tableNumber = (n: number, d: number) => {
  const f = frac(n, d);
  return f.d === 1 ? String(f.n) : `${f.n}/${f.d}`;
};

type Item = Card["items"][number];
type GraphSpec = {
  axes: { x: { negativeSquares: number; positiveSquares: number; unitsPerSquare: number }; y: { negativeSquares: number; positiveSquares: number; unitsPerSquare: number } };
  objects: Array<Record<string, unknown> & { kind: string }>;
  originLabel?: string;
};
const diagramOf = (items: Item[], tool: string) => items.find((i) => i.type === "diagram" && (i as { diagram: { tool: string } }).diagram.tool === tool) as
  | (Item & { diagram: { tool: string; spec?: Record<string, unknown>; envelope?: unknown } })
  | undefined;

/**
 * Levels that may widen a narrow question's grid to the Q9 form (Tim, 9 Dec 2026): a Q1 grid three squares wide holds
 * only 9 level 2 and 4 level 3 questions, so these levels use the wider grid pupils meet at Q9 instead.
 */
const WIDENS = new Set([2, 3]);
/** The Q9 grid's width: the wider form these levels move to. */
const WIDE = 6;

/** The family's own card when there is no booklet question to copy: the A7.03 stage 1 form. */
function ownCard(v: GradientValues, minAcross = 3): Card {
  const across = Math.max(minAcross, v.x2 + 1);
  return {
    title: "",
    items: [
      {
        type: "diagram",
        diagram: {
          tool: "graph",
          spec: {
            axes: {
              x: { negativeSquares: 0, positiveSquares: across, unitsPerSquare: 1 },
              y: { negativeSquares: 0, positiveSquares: Math.max(4, v.y2 / v.ys + 1), unitsPerSquare: v.ys },
            },
            objects: [],
            originLabel: "O",
          },
        },
      },
      // As the booklet does: a grid 3 squares wide has the table beside it (Q1); a wider grid has the table below with
      // the answer line beside the table (Q9), so the card stays short.
      ...(across <= 3
        ? [
            { type: "diagram", diagram: { tool: "ratio-table", spec: { columns: ["x →", "y ↑"], table: [["", ""], ["", ""]] } }, beside: true },
            { type: "space", kind: "working", heightMm: 8 },
            { type: "answerLine", prefix: "Gradient =", suffix: "", answer: "", inline: true },
          ]
        : [
            { type: "diagram", diagram: { tool: "ratio-table", spec: { columns: ["x →", "y ↑"], table: [["", ""], ["", ""]] } } },
            { type: "answerLine", prefix: "Gradient =", suffix: "", answer: "", inline: false, beside: true },
          ]),
    ],
  } as unknown as Card;
}

export const gradientGrid: QuestionFamily<GradientValues> = {
  id: "a7.03-gradient-grid",
  version: 1,
  objective: "A7.03",
  title: "Find the gradient of a line on a grid",
  levels: LEVELS,

  draw(r, level) {
    const x1 = r.int(0, 1);
    if (level === 4) {
      // Each square up is 2: going up an odd number of squares over 2 along gives odd gradients too.
      const along = r.int(1, 2), squares = r.int(1, 5), y1 = 2 * r.int(0, 3);
      return { x1, y1, x2: x1 + along, y2: y1 + 2 * squares, ys: 2 };
    }
    if (level === 3) {
      // Every proper fraction along 2 to 5 equally likely, so no one answer (1/2) crowds the rest.
      const [along, up] = r.pick(FRACTION_STEPS);
      const y1 = r.int(0, 3);
      return { x1, y1, x2: x1 + along, y2: y1 + up, ys: 1 };
    }
    if (level === 2) {
      // Both points away from the origin: pupils read two coordinates, not count from O.
      const g = r.int(1, 3), along = g === 3 ? 2 : r.int(2, 3), up = along * g;
      const y1 = r.int(1, Math.max(1, MAX_Y_SQUARES - 1 - up));
      return { x1, y1, x2: x1 + along, y2: y1 + up, ys: 1 };
    }
    const along = r.int(1, 2), y1 = r.int(0, 3);
    return { x1, y1, x2: x1 + along, y2: y1 + along * r.int(1, 4), ys: 1 };
  },

  problems(v, level) {
    const out: string[] = [];
    const a = run(v), u = rise(v);
    if (a <= 0 || u <= 0) out.push("A7.03 lines go up from left to right.");
    if (v.ys !== (level === 4 ? 2 : 1)) out.push(level === 4 ? "Level 4 scales the y-axis by 2." : "Only level 4 scales the y-axis.");
    if (v.y1 % v.ys || v.y2 % v.ys) out.push("Both points must sit on grid crossings (perfect points).");
    const whole = u % a === 0;
    if ((level === 3) === whole) out.push(level === 3 ? "Level 3 gradients are fractions." : "This level's gradients are whole numbers.");
    if (level === 3 && u >= a) out.push("Level 3 gradients are less than 1.");
    if ((level === 1 || level === 4) && a > 2) out.push("This level goes along 1 or 2 squares.");
    if (level === 2 && (a < 2 || a > 3)) out.push("Level 2 goes along 2 or 3 squares.");
    if (level === 2 && v.y1 === 0) out.push("Level 2 points sit away from the x-axis.");
    if (v.y2 / v.ys + 1 > MAX_Y_SQUARES) out.push(`The grid would be taller than ${MAX_Y_SQUARES} squares.`);
    return out;
  },

  answer: (v) => answerText(frac(rise(v), run(v))),

  // A second way: count down from the run until a number divides both, as a pupil cancels.
  check(v) {
    let up = rise(v), along = run(v);
    for (let k = along; k > 1; k--) if (up % k === 0 && along % k === 0) { up /= k; along /= k; }
    return along === 1 ? String(up) : `{${up}/${along}}`;
  },

  key: (v) => `${v.x1},${v.y1},${v.x2},${v.y2},${v.ys}`,

  features: (v) => ({
    along: run(v),
    gradient: answerText(frac(rise(v), run(v))),
    start: v.x1 === 0 && v.y1 === 0 ? "origin" : v.x1 === 0 ? "y-axis" : "inside",
  }),

  card(v, template, level) {
    // Only a question with the same y scale widens: the scaled-axes question keeps its own skill.
    const axes = template && (diagramOf(template.items as Item[], "graph")?.diagram.spec as GraphSpec | undefined)?.axes;
    const widen = !!axes && v.x2 >= axes.x.positiveSquares && axes.y.unitsPerSquare === v.ys && level != null && WIDENS.has(level);
    const card = structuredClone(widen || !template ? ownCard(v, widen ? WIDE : 3) : template) as Card;
    const items = card.items as Item[];
    const graphItem = diagramOf(items, "graph"), tableItem = diagramOf(items, "ratio-table");
    const answer = items.find((i) => i.type === "answerLine") as (Item & { answer: string }) | undefined;
    if (!graphItem?.diagram.spec || !tableItem?.diagram.spec || !answer) throw new Error("The card needs a graph and a ratio table in spec form and an answer line.");
    const graph = graphItem.diagram.spec as unknown as GraphSpec;
    if (graph.axes.y.unitsPerSquare !== v.ys) throw new Error(`The card's y-axis goes up in ${graph.axes.y.unitsPerSquare}s, not ${v.ys}s.`);
    if (v.x2 >= graph.axes.x.positiveSquares) throw new Error("The line would reach the grid's right edge: the card keeps the question's own width.");
    graph.axes.y.positiveSquares = Math.max(graph.axes.y.positiveSquares, v.y2 / v.ys + 1);
    const start = { x: v.x1, y: v.y1 }, end = { x: v.x2, y: v.y2 }, corner = { x: v.x2, y: v.y1 };
    const kept = graph.objects.filter((o) => !["line", "point", "segment"].includes(o.kind));
    graph.objects = [
      { kind: "line", start, end },
      { kind: "point", position: start },
      { kind: "point", position: end },
      { kind: "segment", start, end: corner, strokeStyle: "dashed" },
      { kind: "segment", start: corner, end, strokeStyle: "dashed" },
      ...kept,
    ];
    const a = run(v), u = rise(v);
    (tableItem.diagram.spec as { table: string[][] }).table = a === 1
      ? [[`[${a}]`, `[${u}]`], ["", ""]]
      : [[`[${a}]`, `[${u}]`], ["[1]", `[${tableNumber(u, a)}]`]];
    answer.answer = answerText(frac(u, a));
    return card;
  },
};
