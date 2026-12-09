/**
 * Question family for plans and elevations of solids made of cubes (GM8.08). The elevations tool draws the solid on
 * isometric paper and an empty centimetre grid; the view itself prints only on the answers copy.
 *
 * gm8.08-plans-elevations  Levels: 1 front elevation, 2 side elevation (from the left), 3 plan (with lines where the
 *                          height changes).
 */
import type { QuestionFamily } from "../engine/family";
import { flatView, type ElevationDocument } from "../../../elevation-core/src/index";
import { card, diagram, text } from "./gm8-helpers";

export type ElevationValues = { heights: number[][]; view: "front" | "side" | "plan" };
const VIEW_OF = ["front", "side", "plan"] as const;
const NAME = { front: "front elevation", side: "side elevation", plan: "plan" } as const;

export const plansElevations: QuestionFamily<ElevationValues> = {
  id: "gm8.08-plans-elevations",
  version: 1,
  objective: "GM8.08",
  title: "Draw the plan or an elevation of a solid of cubes",
  columns: 1,
  levels: [
    { level: 1, name: "Front elevation", adds: "A solid of 4 to 9 cubes; pupils draw the view from the front." },
    { level: 2, name: "Side elevation", adds: "The view from the left, so the back of the solid is on the left of the drawing." },
    { level: 3, name: "Plan", adds: "The view from above, with a line wherever the height changes." },
  ],
  draw: (r, level) => {
    const rows = r.int(2, 3), cols = r.int(2, 4);
    const heights = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (r.chance(0.2) ? 0 : r.int(1, 3))));
    return { heights, view: VIEW_OF[level - 1] };
  },
  problems(v, level) {
    const out: string[] = [];
    const H = v.heights, cubes = H.flat().reduce((a, b) => a + b, 0);
    if (VIEW_OF[level - 1] !== v.view) out.push("The level sets the view.");
    if (cubes < 4 || cubes > 9) out.push("The solid has 4 to 9 cubes, so every cube can be counted on the drawing.");
    if (H.some((row) => row.every((h) => h === 0)) || H[0].some((_, c) => H.every((row) => row[c] === 0))) out.push("No empty row or column.");
    if (H.flat().every((h) => h === H[0][0])) out.push("The heights are not all the same.");
    // A cube hidden from the isometric view (behind and below taller cubes) would make the drawing ambiguous.
    for (let rr = 1; rr < H.length; rr++)
      for (let c = 0; c < H[0].length - 1; c++)
        if (H[rr][c] > 0 && H[rr - 1][c] >= H[rr][c] && H[rr][c + 1] >= H[rr][c] && H[rr - 1][c + 1] >= H[rr][c]) out.push("Every cube shows on the isometric drawing.");
    const answer = describe(v.view, viewByHand(v));
    const others = (["front", "side", "plan"] as const).filter((x) => x !== v.view).map((x) => describe(v.view, viewByHand({ ...v, view: x })));
    if (others.includes(answer)) out.push("The asked view differs from the other two, so a pupil drawing the wrong view is marked wrong.");
    return [...new Set(out)];
  },
  answer: (v) => describe(v.view, viewByHand(v)),
  // A second way: the elevations tool's own view of the solid (the squares it fills on the grid).
  check(v) {
    const flat = flatView(doc(v), v.view);
    const cols = flat.filled.map((col) => col.reduce((n, f) => n + (f ? 1 : 0), 0));
    if (v.view !== "plan") return describe(v.view, cols);
    // The plan as rows from the back: flat.filled[a][b] with b = 0 the front row.
    return describe(v.view, Array.from({ length: flat.up }, (_, k) => flat.up - 1 - k).map((b) => flat.filled.map((col) => (col[b] ? 1 : 0)).join("")) as unknown as number[]);
  },
  key: (v) => `${v.view}|${JSON.stringify(v.heights)}`,
  features: (v) => ({ view: v.view, rows: v.heights.length, cols: v.heights[0].length, cubes: v.heights.flat().reduce((a, b) => a + b, 0) }),
  card(v) {
    const side = v.view === "side" ? " Draw the side elevation as seen from the left." : "";
    return card([
      text(`The drawing shows a solid made from centimetre cubes.${side}`),
      text(`On the centimetre grid, draw the ${NAME[v.view]} of the solid.`),
      diagram("elevations", {
        heights: v.heights,
        panels: [
          { view: "isometric", state: "drawn", label: "", labelHidden: true },
          { view: v.view, state: "answer", across: Math.max(v.heights.length, v.heights[0].length) + 2, up: v.view === "plan" ? v.heights.length + 2 : 5 },
        ],
        settings: { unitCm: 1, arrows: v.view !== "plan" },
      }),
    ]);
  },
};
function doc(v: ElevationValues): ElevationDocument {
  return { heights: v.heights, panels: [], unitCm: 1, arrows: true, isoDots: false, maxWidthCm: 26 } as unknown as ElevationDocument;
}
/** The view worked out by hand: the tallest cube in each column seen, or the plan's filled squares row by row from the back. */
function viewByHand(v: ElevationValues): number[] {
  const H = v.heights, rows = H.length, cols = H[0].length;
  if (v.view === "front") return Array.from({ length: cols }, (_, c) => Math.max(...H.map((row) => row[c])));
  // From the left: the back row is on the left of the view.
  if (v.view === "side") return Array.from({ length: rows }, (_, k) => Math.max(...H[rows - 1 - k]));
  return Array.from({ length: rows }, (_, k) => H[rows - 1 - k].map((h) => (h > 0 ? 1 : 0)).join("")) as unknown as number[];
}
function describe(view: "front" | "side" | "plan", parts: (number | string)[]): string {
  if (view === "plan") return `plan, rows from the back: ${parts.map((p) => String(p).replace(/1/g, "■").replace(/0/g, "□")).join(" / ")}`;
  return `${NAME[view]}: columns ${parts.join(", ")} squares tall, left to right`;
}
