/**
 * Question family: the rate of one section of a real-life graph (A7.10), as the A7.10 booklet asks it: a line graph
 * of five points 5 minutes apart, the section's two ends marked, and a ratio table from "5 along" to "1 along". The
 * rate is the bottom-right cell of the table. Replaces the hand-made Model board whiteboards of 8 December 2026
 * (make_launches.py, "The rate of a section").
 *
 * Levels:
 * 1. A section that goes up: a positive whole-number rate.
 * 2. A section that goes down: a negative rate, as when a bath empties.
 */
import type { Card } from "../schema";
import { answerText, frac } from "../engine/fraction";
import type { QuestionFamily } from "../engine/family";

/** The graph's heights at 0, 5, 10, 15 and 20 minutes (in 10s), and where the section starts. */
export type RateValues = { heights: [number, number, number, number, number]; start: 0 | 5 | 10 | 15 };

const STEP = 5;
const LEVELS = [
  { level: 1, name: "Going up", adds: "The section goes up, so the rate is positive." },
  { level: 2, name: "Going down", adds: "The section goes down, so the rate is negative: pupils keep the minus sign." },
] as const;

const at = (v: RateValues, x: number) => v.heights[x / STEP];
const change = (v: RateValues) => at(v, v.start + STEP) - at(v, v.start);
const minus = (s: string) => s.replace(/-/g, "−");

type Item = Card["items"][number];
type Diagram = Item & { diagram: { tool: string; spec?: Record<string, unknown> } };
const diagramOf = (items: Item[], tool: string) => items.find((i) => i.type === "diagram" && (i as Diagram).diagram.tool === tool) as Diagram | undefined;

function ownCard(): Card {
  return {
    title: "",
    items: [
      { type: "text", text: "Find the rate from 0 to 5 minutes." },
      {
        type: "diagram",
        diagram: {
          tool: "graph",
          spec: {
            axes: {
              x: { negativeSquares: 0, positiveSquares: 4, unitsPerSquare: 5, title: "Time (minutes)" },
              y: { negativeSquares: 0, positiveSquares: 4, unitsPerSquare: 10, title: "Depth (cm)" },
            },
            objects: [],
            originLabel: "0",
          },
        },
      },
      { type: "diagram", diagram: { tool: "ratio-table", spec: { columns: ["Time (min) →", "Depth (cm) ↑"], table: [["", ""], ["1", ""]], steps: ["right: [÷ 5]"] } } },
    ],
  } as unknown as Card;
}

export const sectionRate: QuestionFamily<RateValues> = {
  id: "a7.10-section-rate",
  version: 1,
  objective: "A7.10",
  title: "Find the rate of a section of a graph",
  levels: LEVELS,

  draw(r, level) {
    // A believable story: each 5 minutes the graph changes by at most 20, except the section asked about.
    const start = r.pick([0, 5, 10, 15] as const);
    const heights = [10 * r.int(0, 4)];
    for (let k = 0; k < 4; k++) {
      const step = k === start / STEP ? (level === 1 ? 1 : -1) * 10 * r.int(1, 3) : 10 * r.int(-2, 2);
      heights.push(heights[k] + step);
    }
    return { heights: heights as RateValues["heights"], start };
  },

  problems(v, level) {
    const out: string[] = [];
    const d = change(v);
    if (d === 0) out.push("The section is flat, so it has no rate to find.");
    if ((level === 1) !== d > 0) out.push(level === 1 ? "Level 1 sections go up." : "Level 2 sections go down.");
    if (v.heights.some((h) => h < 0 || h > 40 || h % 10)) out.push("Every point sits on a grid crossing between 0 and 40.");
    // The graph should tell a story: not a straight line throughout, and at most two flat pieces.
    const steps = v.heights.slice(1).map((h, k) => h - v.heights[k]);
    const pieces = steps.map(Math.sign);
    if (new Set(pieces).size === 1) out.push("The whole graph is one straight line.");
    if (!pieces.some((p, k) => p === 0 && k !== v.start / STEP)) out.push("A real-life graph here has a flat piece (a pause).");
    if (pieces.filter((p) => p === 0).length > 2) out.push("Too much of the graph is flat.");
    if (steps.some((d, k) => k !== v.start / STEP && Math.abs(d) > 20)) out.push("Away from the section, the graph changes by at most 20 each 5 minutes.");
    if (Math.abs(d) > 30) out.push("The section changes by at most 30.");
    return out;
  },

  answer: (v) => answerText(frac(change(v), STEP)),

  // A second way: how much it changes each minute, found one minute at a time along the section.
  check(v) {
    const d = change(v);
    let perMinute = 0;
    while (Math.abs(perMinute * STEP) < Math.abs(d)) perMinute += Math.sign(d);
    return perMinute * STEP === d ? minus(String(perMinute)) : "not whole";
  },

  key: (v) => `${v.heights.join(",")}@${v.start}`,
  features: (v) => ({ start: v.start, rate: change(v) / STEP, way: change(v) > 0 ? "up" : "down" }),

  card(v, template) {
    const card = structuredClone(template ?? ownCard()) as Card;
    const items = card.items as Item[];
    const text = items.find((i) => i.type === "text") as (Item & { text: string }) | undefined;
    const graphItem = diagramOf(items, "graph"), tableItem = diagramOf(items, "ratio-table");
    if (!text || !graphItem?.diagram.spec || !tableItem?.diagram.spec) throw new Error("The card needs its question text, a graph and a ratio table in spec form.");
    if (!/from \d+ to \d+/.test(text.text)) throw new Error('The question text must say "from … to …".');
    text.text = text.text.replace(/from \d+ to \d+/, `from ${v.start} to ${v.start + STEP}`);
    const graph = graphItem.diagram.spec as { axes: { x: { positiveSquares: number; unitsPerSquare: number }; y: { positiveSquares: number; unitsPerSquare: number } }; objects: unknown[] };
    if (graph.axes.x.unitsPerSquare !== STEP || graph.axes.x.positiveSquares < 4) throw new Error("The card's time axis must go up in 5s to 20.");
    if (graph.axes.y.unitsPerSquare !== 10 || graph.axes.y.positiveSquares < 4) throw new Error("The card's other axis must go up in 10s to 40.");
    graph.objects = [
      { kind: "curve", points: v.heights.map((y, k) => ({ x: k * STEP, y })) },
      { kind: "point", position: { x: v.start, y: at(v, v.start) } },
      { kind: "point", position: { x: v.start + STEP, y: at(v, v.start + STEP) } },
    ];
    const d = change(v);
    (tableItem.diagram.spec as { table: string[][] }).table = [[`[${STEP}]`, `[${minus(String(d))}]`], ["1", `[${minus(String(d / STEP))}]`]];
    return card;
  },
};
