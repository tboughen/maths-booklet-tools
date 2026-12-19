/**
 * A5 growing patterns (Year 8, Pattern sniffing, taught from 4 February 2027; ./a5-helpers.ts), drawn by the Patterns
 * tool (packages/pattern-core, growing mode: the pattern stores its rule, so any pattern number can be asked; a "draw"
 * pattern is blank grid or dotty paper, the pattern itself printed only on the answers copy).
 *
 * - a5.11-growing-pattern (A5.11; serves A5.02, A5.03, A5.08): "Here is a sequence of patterns made with dots.
 *   (a) In the space below, draw Pattern number 4 (b) How many dots are there in Pattern number 8?" (JUN 2026 3F Q7;
 *   MOCK SET 08 1F Q13 grey squares on a grid, (c) "In pattern number 100 there are 203 grey squares. Find the total
 *   number of grey squares in pattern number 99"; JUN 2022 1F Q9, NOV 2025 3F Q9 hexagons, NOV 2017 3F Q18 counters
 *   and the nth term, JUN 2017 1F Q11 tiles). Level 4 asks the nth term of the pattern, so the family's objective is
 *   A5.11 (every level stays inside it; the earlier levels serve A5.02, A5.03 and A5.08 lessons).
 *
 * Every card is full width (`columns: 1`): three patterns and a fourth to draw do not fit a half-width column.
 */
import type { Features, QuestionFamily } from "../engine/family";
import { cellsOf, countOf, layout, RENDERER_VERSION, validate, type Arm, type Growing, type Rule } from "../../../pattern-core/src/index";
import { a5Card, checkTemplate, line, nthText, sn, text, type Item } from "./a5-helpers";

const arm = (x: number, y: number, dx: number, dy: number, start: number, grow: number, shade: "white" | "grey" = "white"): Arm => ({ from: { x, y }, dx, dy, start, grow, shade });
const core = (shade: "white" | "grey" = "grey") => ({ core: [{ x: 0, y: 0 }], coreShade: shade });

/**
 * The patterns: a rule, its tile and paper, the words for its tiles, and the count c0 + g·n worked out by hand. A draw
 * may lengthen every growing arm (or the rectangle) by `e` cells from pattern 1 on, which adds `per` × e to the count.
 */
type Design = { name: string; tile: Growing["tile"]; rule: Rule; cellMm: number; paper: Growing["paper"]; noun: string; made: string; g: number; c0: number; per: number };
export const DESIGNS: readonly Design[] = [
  { name: "L of squares", tile: "square", rule: { type: "arms", ...core(), arms: [arm(1, 0, 1, 0, 1, 1), arm(0, 1, 0, 1, 1, 1)] }, cellMm: 6, paper: "grid", noun: "squares", made: "grey and white squares", g: 2, c0: 1, per: 2 },
  { name: "Row of squares", tile: "square", rule: { type: "arms", ...core(), arms: [arm(-1, 0, -1, 0, 1, 1), arm(1, 0, 1, 0, 1, 1)] }, cellMm: 6, paper: "grid", noun: "squares", made: "grey and white squares", g: 2, c0: 1, per: 2 },
  { name: "T of squares", tile: "square", rule: { type: "arms", ...core(), arms: [arm(-1, 0, -1, 0, 1, 1), arm(1, 0, 1, 0, 1, 1), arm(0, -1, 0, -1, 1, 1)] }, cellMm: 4.5, paper: "grid", noun: "squares", made: "grey and white squares", g: 3, c0: 1, per: 3 },
  { name: "Cross of squares", tile: "square", rule: { type: "arms", ...core(), arms: [arm(1, 0, 1, 0, 1, 1), arm(-1, 0, -1, 0, 1, 1), arm(0, 1, 0, 1, 1, 1), arm(0, -1, 0, -1, 1, 1)] }, cellMm: 4.5, paper: "grid", noun: "squares", made: "grey and white squares", g: 4, c0: 1, per: 4 },
  { name: "Long cross", tile: "square", rule: { type: "arms", ...core(), arms: [arm(1, 0, 1, 0, 1, 1, "grey"), arm(-1, 0, -1, 0, 1, 1, "grey"), arm(0, 1, 0, 1, 1, 0, "grey"), arm(0, -1, 0, -1, 1, 0, "grey")] }, cellMm: 4.5, paper: "grid", noun: "grey squares", made: "grey squares", g: 2, c0: 3, per: 2 },
  { name: "Two rows of squares", tile: "square", rule: { type: "rectangle", columns: { a: 1, b: 1 }, rows: { a: 2, b: 0 }, shade: "grey" }, cellMm: 6, paper: "grid", noun: "squares", made: "grey squares", g: 2, c0: 2, per: 2 },
  { name: "T of dots", tile: "dot", rule: { type: "arms", core: [{ x: 0, y: 2 }], coreShade: "white", arms: [arm(-1, 2, -1, 0, 1, 1), arm(1, 2, 1, 0, 1, 1), arm(0, 1, 0, -1, 1, 1)] }, cellMm: 4.5, paper: "dots", noun: "dots", made: "dots", g: 3, c0: 1, per: 3 },
  { name: "V of dots", tile: "dot", rule: { type: "arms", ...core("white"), arms: [arm(-1, 1, -1, 1, 1, 1), arm(1, 1, 1, 1, 1, 1)] }, cellMm: 4.5, paper: "dots", noun: "dots", made: "dots", g: 2, c0: 1, per: 2 },
  { name: "Counters in two rows", tile: "counter", rule: { type: "arms", ...core(), arms: [arm(1, 0, 1, 0, 1, 1), arm(1, 1, 1, 0, 1, 1)] }, cellMm: 7, paper: "none", noun: "counters", made: "grey and white counters", g: 2, c0: 1, per: 2 },
  { name: "Hexagons", tile: "hexagon", rule: { type: "arms", ...core("white"), arms: [arm(1, 0, 1, 0, 1, 2)] }, cellMm: 7, paper: "none", noun: "hexagons", made: "hexagons", g: 2, c0: 0, per: 1 },
  { name: "Matchstick squares", tile: "matchstick", rule: { type: "arms", ...core("white"), arms: [arm(1, 0, 1, 0, 0, 1)] }, cellMm: 7, paper: "none", noun: "sticks", made: "sticks", g: 3, c0: 1, per: 3 },
  { name: "Matchstick two rows", tile: "matchstick", rule: { type: "rectangle", columns: { a: 0, b: 1 }, rows: { a: 2, b: 0 }, shade: "white" }, cellMm: 6, paper: "none", noun: "sticks", made: "sticks", g: 5, c0: 2, per: 5 },
  { name: "Matchstick L", tile: "matchstick", rule: { type: "arms", ...core("white"), arms: [arm(1, 0, 1, 0, 0, 1), arm(0, 1, 0, 1, 0, 1)] }, cellMm: 6, paper: "none", noun: "sticks", made: "sticks", g: 6, c0: -2, per: 6 },
];

export type PatternV = { level: number; design: number; e: number; k: number; ask: "which" | "before" | "after" | ""; big: number };
/** The design with every growing arm (or the rectangle's columns) e cells longer. */
function designOf(v: { design: number; e: number }): Design {
  const d = DESIGNS[v.design];
  const rule: Rule = d.rule.type === "rectangle" ? { ...d.rule, columns: { ...d.rule.columns, a: d.rule.columns.a + v.e } } : { ...d.rule, arms: d.rule.arms.map((a) => (a.grow ? { ...a, start: a.start + v.e } : a)) };
  return { ...d, rule, c0: d.c0 + d.per * v.e };
}
const countBy = (d: Design, n: number) => d.c0 + d.g * n;
function growing(d: Design, drawFour: boolean): Growing {
  return { mode: "growing", tile: d.tile, rule: d.rule, steps: [...[1, 2, 3].map((n) => ({ n, state: "drawn" as "drawn" | "draw" })), ...(drawFour ? [{ n: 4, state: "draw" as const }] : [])], cellMm: d.cellMm, paper: d.paper, caption: "Pattern number" };
}
const patternItem = (g: Growing): Item => ({ type: "diagram", diagram: { tool: "patterns", spec: { pattern: g } } }) as unknown as Item;
/** The count by the Patterns tool itself (the cells, or matchstick edges, it draws): the second way. */
const drawnCount = (d: Design, n: number) => countOf(growing(d, false), n);

export const growingPattern: QuestionFamily<PatternV> = {
  id: "a5.11-growing-pattern",
  version: 1,
  objective: "A5.11",
  title: "Growing patterns",
  columns: 1,
  levels: [
    { level: 1, name: "Draw the next pattern", adds: "Draw Pattern number 4 on the grid or dotty paper, and count what it has." },
    { level: 2, name: "A later pattern", adds: "How many in Pattern number 6 to 20: keep adding what each pattern adds." },
    { level: 3, name: "Work backwards", adds: "Which pattern has a given number, or the pattern before Pattern number 50 or 100." },
    { level: 4, name: "The nth pattern", adds: "Find an expression, in terms of n, for the number in Pattern number n." },
  ],

  draw(r, level) {
    const design = r.int(0, DESIGNS.length - 1), e = r.int(0, 2);
    if (level === 1) return { level, design, e, k: 4, ask: "", big: 0 };
    if (level === 2) return { level, design, e, k: r.int(6, 20), ask: "", big: 0 };
    if (level === 4) return { level, design, e, k: 0, ask: "", big: 0 };
    // Only backwards asks: "Pattern number 50 has N, find Pattern number 51" works forwards in one step, easier than
    // level 2 (dropped in sign-off round 1, 19 Dec 2026).
    const ask = r.pick(["which", "which", "before"] as const);
    return ask === "which" ? { level, design, e, k: r.int(8, 40), ask, big: 0 } : { level, design, e, k: 0, ask, big: r.pick([50, 100]) };
  },

  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (!DESIGNS[v.design] || v.e < 0 || v.e > 2) return ["No such pattern."];
    const d = designOf(v);
    for (const n of [1, 2, 3, 4]) if (countBy(d, n) !== drawnCount(d, n)) out.push(`The ${d.name} count is wrong at pattern ${n}.`);
    if (layout(validate({ kind: "patterns", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: { pattern: growing(d, true) } })).inner > 172) out.push("The patterns fit across the page.");
    if (cellsOf(d.rule, 3).length > 40) out.push("Pattern number 3 has at most 40 tiles to count.");
    if (cellsOf(d.rule, 1).length < 1) out.push("Pattern 1 has tiles.");
    if (level === 2 && (v.k < 6 || v.k > 20)) out.push("Level 2 asks Pattern number 6 to 20.");
    if (level === 3 && v.ask === "which" && v.k < 8) out.push("The pattern number is beyond those shown.");
    if (level === 3 && v.ask !== "which" && v.big < 50) out.push("A big pattern number.");
    if (level === 3 && v.ask === "after") out.push("Level 3 works backwards: never the pattern after a big one.");
    return out;
  },

  answer(v) {
    const d = designOf(v);
    if (v.level <= 2) return `${countBy(d, v.k)} ${d.noun}`;
    if (v.level === 4) return nthText(d.g, d.c0);
    if (v.ask === "which") return `Pattern number ${v.k}`;
    return `${countBy(d, v.big + (v.ask === "after" ? 1 : -1))} ${d.noun}`;
  },

  // A second way: count the tiles the Patterns tool draws for patterns 1, 2 and 3 (its own cells or matchstick edges),
  // then add on the difference; level 3 "which" counts on pattern by pattern until it reaches the number; level 4 reads
  // the difference and the zero pattern off the drawn counts.
  check(v) {
    const d = designOf(v);
    const c1 = drawnCount(d, 1), g = drawnCount(d, 2) - c1;
    const at = (n: number) => c1 + (n - 1) * g;
    if (v.level <= 2) return `${at(v.k)} ${d.noun}`;
    if (v.level === 4) return nthText(g, c1 - g);
    if (v.ask === "which") {
      const target = countBy(d, v.k);
      let n = 1;
      while (at(n) < target) n++;
      return at(n) === target ? `Pattern number ${n}` : "none";
    }
    const known = at(v.big);
    return `${v.ask === "after" ? known + g : known - g} ${d.noun}`;
  },

  key: (v) => `${v.level}|${v.design}|${v.e}|${v.k}|${v.ask}|${v.big}`,
  features: (v): Features => ({ tile: DESIGNS[v.design].tile, grows: DESIGNS[v.design].g, longer: v.e, ...(v.level === 3 ? { ask: v.ask } : {}) }),

  card(v, template) {
    const d = designOf(v);
    const intro = text(`Here is a sequence of patterns made with ${d.made}.`);
    const counts = [1, 2, 3].map((n) => countBy(d, n));
    const table = { type: "table", rows: [["Pattern number", "1", "2", "3", "4"].map((t) => ({ text: t, state: "supplied" })), [`Number of ${d.noun}`, ...counts.map(String), String(countBy(d, 4))].map((t, i) => ({ text: t, state: i ? "hidden" : "supplied" }))] } as unknown as Item;
    const noun = d.noun;
    if (v.level === 1) {
      return a5Card(template, {
        ask: [intro, patternItem(growing(d, true)), text(`Draw Pattern number 4${d.paper === "grid" ? " on the grid" : d.paper === "dots" ? " on the dotty paper" : " in the space"}. How many ${noun} are in Pattern number 4?`)],
        full: [table],
        frame: [text(`Count the ${noun} in each pattern. What is added each time?`)],
        work: [8, 8, 8],
        answers: [line(String(countBy(d, 4)), "", noun)],
      });
    }
    const pic = patternItem(growing(d, false));
    if (v.level === 2) {
      return a5Card(template, {
        ask: [intro, pic, text(`How many ${noun} are there in Pattern number ${v.k}?`)],
        full: [table],
        frame: [text(`Count the ${noun} in each pattern. How many more each time?`)],
        work: [10, 14, 16],
        answers: [line(String(countBy(d, v.k)), "", noun)],
      });
    }
    if (v.level === 3) {
      const q = v.ask === "which"
        ? [text(`Which pattern number has ${countBy(d, v.k)} ${noun}?`)]
        : [text(`In Pattern number ${v.big} there are ${countBy(d, v.big)} ${noun}.`), text(`Find the number of ${noun} in Pattern number ${v.big + (v.ask === "after" ? 1 : -1)}.`)];
      return a5Card(template, {
        ask: [intro, pic, ...q],
        full: [table],
        frame: [text(v.ask === "which" ? `How many ${noun} are added each time? Count on, or work backwards.` : "Next-door patterns differ by the number added each time.")],
        work: [10, 14, 16],
        answers: [v.ask === "which" ? line(String(v.k), "Pattern number") : line(String(countBy(d, v.big + (v.ask === "after" ? 1 : -1))), "", noun)],
      });
    }
    return a5Card(template, {
      ask: [intro, pic, text(`Find an expression, in terms of *n*, for the number of ${noun} in Pattern number *n*.`)],
      full: [table],
      frame: [text(`Count the ${noun} in each pattern: the number added each time goes in front of *n*.`)],
      work: [10, 14, 16],
      answers: [line(nthText(d.g, d.c0))],
    });
  },
  checkTemplate,
};

export const A5_PATTERNS = [growingPattern] as unknown as QuestionFamily<never>[];
export { sn };
