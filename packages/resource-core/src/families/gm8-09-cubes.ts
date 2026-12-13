/**
 * Question family for GM8.09 stage 1: a solid of centimetre cubes from its plan, front elevation and side elevation
 * (13 Dec 2026). Pupils draw the solid on isometric dot paper and count its cubes, as the lesson's stage 1 does. No
 * Edexcel paper asks for an isometric drawing (the nearest, Nov 2022 2F Q19, gives two views and asks for the third),
 * so this is the scheme's own first step before GM8.09's exam form (gm8.09-sketch-from-views).
 *
 * gm8.09-cubes-from-views  Levels: 1 two rows, at most 2 cubes tall (4 to 7 cubes); 2 two rows of three, up to 3
 *                          tall (6 to 9 cubes); 3 a bigger solid, three rows or four columns (8 to 12 cubes).
 *
 * Every solid is the only one its three views fit, so the count and the drawing have one answer. Row 0 of `heights`
 * is the FRONT row (the plan's bottom row), column 0 the left, as the elevations tool reads them.
 */
import type { QuestionFamily } from "../engine/family";
import type { Card } from "../schema";
import { flatView, type ElevationDocument } from "../../../elevation-core/src/index";
import { everyColumnShows, faceJoined } from "./gm8-elevations";
import { answerLine, card, diagram, text } from "./gm8-helpers";

export type CubeValues = { heights: number[][] };
type Help = "none" | "heights" | "table";

const SHAPE: Record<number, { rows: number[]; cols: number[]; tall: number; cubes: [number, number] }> = {
  1: { rows: [2], cols: [2, 3], tall: 2, cubes: [4, 7] },
  2: { rows: [2], cols: [3], tall: 3, cubes: [6, 9] },
  3: { rows: [2, 3], cols: [3, 4], tall: 3, cubes: [8, 12] },
};
const total = (H: number[][]) => H.flat().reduce((a, b) => a + b, 0);
const front = (H: number[][]) => H[0].map((_, c) => Math.max(...H.map((row) => row[c])));
const side = (H: number[][]) => H.map((row) => Math.max(...row));

/**
 * The only solid that fits the views, or null. Every solid that fits is at most min(front column, side row) tall in
 * each plan square, and that tallest solid fits whenever any does. It is the only one when no square can come down a
 * cube: each square is the one place its column reaches the front height, or its row the side height.
 */
export function onlySolid(plan: boolean[][], fr: number[], sd: number[]): number[][] | null {
  const M = plan.map((row, r) => row.map((on, c) => (on ? Math.min(fr[c], sd[r]) : 0)));
  if (fr.some((h, c) => Math.max(...M.map((row) => row[c])) !== h) || sd.some((h, r) => Math.max(...M[r]) !== h)) return null;
  for (let r = 0; r < M.length; r++)
    for (let c = 0; c < M[0].length; c++) {
      const h = M[r][c];
      if (h <= 1) continue;
      const soleInColumn = h === fr[c] && M.filter((row) => row[c] === h).length === 1;
      const soleInRow = h === sd[r] && M[r].filter((x) => x === h).length === 1;
      if (!soleInColumn && !soleInRow) return null;
    }
  return M;
}

function help(template?: Card): Help {
  const h = (template as { help?: unknown } | undefined)?.help ?? "none";
  if (h !== "none" && h !== "heights" && h !== "table") throw new Error(`gm8.09-cubes-from-views: help is "none", "heights" or "table", not ${JSON.stringify(h)}.`);
  return h;
}
const describe = (H: number[][]) =>
  `${total(H)} cubes; heights ${H.map((row, r) => `${r === 0 ? "front" : r === H.length - 1 ? "back" : "middle"} ${row.join(", ")}`).join(" / ")}`;

export const cubesFromViews: QuestionFamily<CubeValues> = {
  id: "gm8.09-cubes-from-views",
  version: 1,
  objective: "GM8.09",
  title: "Draw a solid of cubes from its plan and elevations",
  columns: 2,
  levels: [
    { level: 1, name: "Two rows, low", adds: "Two rows of two or three squares, at most 2 cubes tall: 4 to 7 cubes." },
    { level: 2, name: "Two rows, taller", adds: "Two rows of three squares, up to 3 cubes tall: 6 to 9 cubes." },
    { level: 3, name: "Bigger solid", adds: "Three rows or four columns, up to 3 cubes tall: 8 to 12 cubes." },
  ],
  draw: (r, level) => {
    const s = SHAPE[level];
    for (let k = 0; k < 60; k++) {
      const rows = r.pick(s.rows), cols = r.pick(s.cols);
      if (level === 3 && rows === 2 && cols === 3) continue;
      const H = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (r.chance(0.2) ? 0 : r.int(1, s.tall))));
      // Cheap tests first: the drawing test (everyColumnShows) is slow, so it runs only on a solid that passes these.
      const n = total(H);
      if (n < s.cubes[0] || n > s.cubes[1] || Math.max(...H.flat()) < s.tall || !faceJoined(H)) continue;
      const only = onlySolid(H.map((row) => row.map((h) => h > 0)), front(H), side(H));
      if (!only || JSON.stringify(only) !== JSON.stringify(H)) continue;
      if (cubesFromViews.problems({ heights: H }, level).length === 0) return { heights: H };
    }
    return null;
  },
  problems(v, level) {
    const out: string[] = [];
    const H = v.heights, s = SHAPE[level], n = total(H);
    if (!s.rows.includes(H.length) || !s.cols.includes(H[0].length)) out.push(`Level ${level} has ${s.rows.join(" or ")} rows of ${s.cols.join(" or ")} squares.`);
    if (level === 3 && H.length === 2 && H[0].length === 3) out.push("Level 3 is bigger than two rows of three.");
    if (H.flat().some((h) => h > s.tall)) out.push(`At level ${level} a column is at most ${s.tall} cubes tall.`);
    if (n < s.cubes[0] || n > s.cubes[1]) out.push(`Level ${level} has ${s.cubes[0]} to ${s.cubes[1]} cubes.`);
    if (Math.max(...H.flat()) < s.tall) out.push(`Some column is ${s.tall} cubes tall, so the level's height is used.`);
    if (H.some((row) => row.every((h) => h === 0)) || H[0].some((_, c) => H.every((row) => row[c] === 0))) out.push("No empty row or column.");
    if (!faceJoined(H)) out.push("Every column joins the solid face to face.");
    // An empty square with filled squares on all four sides draws on the plan as a closed square, just like the top
    // of a column, so a pupil can't tell it is empty (sign-off review, 13 Dec 2026).
    if (H.some((row, r) => row.some((h, c) => h === 0 && r > 0 && r < H.length - 1 && c > 0 && c < row.length - 1 && H[r - 1][c] > 0 && H[r + 1][c] > 0 && row[c - 1] > 0 && row[c + 1] > 0)))
      out.push("No empty square is closed in on all four sides, so the plan never shows a hole as a square.");
    if (!everyColumnShows(H)) out.push("Every column shows on the isometric answer drawing: its top and a side of its top cube.");
    const plan = H.map((row) => row.map((h) => h > 0));
    const only = onlySolid(plan, front(H), side(H));
    if (!only || JSON.stringify(only) !== JSON.stringify(H)) out.push("The three views fit this solid and no other, so the drawing and the count have one answer.");
    // The front elevation alone must not give the count: a pupil counting its squares is marked wrong (Ella, GM8.09 Q6).
    if (front(H).reduce((a, b) => a + b, 0) === n) out.push("Some cubes are hidden behind the front row, so counting the front elevation's squares is wrong.");
    return out;
  },
  answer: (v) => describe(v.heights),
  // A second way: rebuild the solid from the elevations tool's own three views (the squares it fills on each grid).
  check(v) {
    const d = { heights: v.heights, panels: [], unitCm: 1, arrows: false, isoDots: true, maxWidthCm: 26 } as unknown as ElevationDocument;
    const cols = (view: "front" | "side") => flatView(d, view).filled.map((col) => col.filter(Boolean).length);
    const pf = flatView(d, "plan");
    // Plan: filled[a][b], a across from the left, b up from the front row.
    const plan = Array.from({ length: pf.up }, (_, b) => pf.filled.map((col) => !!col[b]));
    // Side from the left: its left column is the back row.
    const sd = cols("side").reverse();
    const H = onlySolid(plan, cols("front"), sd);
    return H ? describe(H) : "no single solid fits the views";
  },
  key: (v) => JSON.stringify(v.heights),
  features: (v) => ({ rows: v.heights.length, cols: v.heights[0].length, cubes: total(v.heights), tallest: Math.max(...v.heights.flat()) }),
  checkTemplate: (template) => void help(template),
  // Template options (booklets): help "heights" prints the front row's heights, help "table" says to write the heights
  // in a table first.
  card(v, template) {
    const h = help(template);
    const items = [
      text("Here are the plan, the front elevation and the side elevation of a solid made from centimetre cubes."),
      // Which way each view looks, as gm8.08 shows with arrows: without it a side seen from the right fits too (sign-off review).
      text("The front of the solid is at the bottom of the plan. The side elevation is the view from the left."),
      text("On the isometric grid, draw the solid. How many cubes make the solid?"),
    ];
    if (h === "heights") items.push(text(`Help: the heights on the front row are ${v.heights[0].join(", ")}.`));
    if (h === "table") items.push(text("Help: write the heights in a table like the plan first."));
    items.push(
      diagram("elevations", {
        heights: v.heights,
        panels: [
          { view: "plan", state: "drawn" },
          { view: "front", state: "drawn" },
          { view: "side", state: "drawn" },
          // Dot paper with room round the solid (pupils start anywhere): its isometric squares across and up.
          { view: "isometric", state: "answer", labelHidden: true, across: v.heights.length + v.heights[0].length + 2, up: Math.max(...v.heights.flat()) + v.heights.length + 1 },
        ],
        settings: { unitCm: 1, arrows: false, isoDots: true, maxWidthCm: 18 },
      }),
    );
    items.push(answerLine(String(total(v.heights)), "cubes"));
    // Full width, as the paper prints its grids: in a column the three views and the dot paper stack too tall.
    return { ...card(items), wide: true };
  },
};
