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
  // v2 (12 Dec 2026, GM8 gaps): every cube joins the solid face to face (v1 let cubes meet only along an edge); the
  // front and side arrows show on plan questions too, so pupils know which face is the front; the grid is one square
  // taller than the solid (at least 3), not always 5.
  version: 2,
  objective: "GM8.08",
  title: "Draw the plan or an elevation of a solid of cubes",
  columns: 1,
  levels: [
    { level: 1, name: "Front elevation", adds: "A solid of 5 to 11 cubes; pupils draw the view from the front." },
    { level: 2, name: "Side elevation", adds: "The view from the left, so the back of the solid is on the left of the drawing." },
    { level: 3, name: "Plan", adds: "The view from above, with a line wherever the height changes." },
  ],
  draw: (r, level) => {
    // Most random stacks hide a column from the front-left view, so try a few here before giving up on this draw.
    for (let k = 0; k < 40; k++) {
      const rows = r.int(2, 3), cols = level === 3 ? r.int(3, 4) : r.int(2, 4);
      const heights = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (r.chance(level === 3 ? 0.4 : 0.25) ? 0 : r.int(1, 4))));
      const cubes = heights.flat().reduce((a, b) => a + b, 0);
      if (cubes >= 5 && cubes <= 11 && everyColumnShows(heights)) return { heights, view: VIEW_OF[level - 1] };
    }
    return null;
  },
  problems(v, level) {
    const out: string[] = [];
    const H = v.heights, cubes = H.flat().reduce((a, b) => a + b, 0);
    if (VIEW_OF[level - 1] !== v.view) out.push("The level sets the view.");
    if (cubes < 5 || cubes > 11) out.push("The solid has 5 to 11 cubes, so every cube can be counted on the drawing.");
    if (H.some((row) => row.every((h) => h === 0)) || H[0].some((_, c) => H.every((row) => row[c] === 0))) out.push("No empty row or column.");
    if (H.flat().every((h) => h === H[0][0])) out.push("The heights are not all the same.");
    if (!everyColumnShows(H)) out.push("Every column shows on the isometric drawing: its top face and a side of its top cube.");
    if (!faceJoined(H)) out.push("Every column joins the solid face to face, not only along an edge or at a corner.");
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
    // One instruction, Edexcel style (sign-off review): the arrow names the direction for an elevation.
    const from = v.view === "plan" ? "" : ` from the direction of the arrow marked ${v.view}`;
    return card([
      text("The drawing shows a solid made from centimetre cubes."),
      text(`On the centimetre grid, draw the ${NAME[v.view]} of the solid${from}.`),
      diagram("elevations", {
        heights: v.heights,
        panels: [
          { view: "isometric", state: "drawn", label: "", labelHidden: true },
          { view: v.view, state: "answer", across: Math.max(v.heights.length, v.heights[0].length) + 2, up: v.view === "plan" ? v.heights.length + 2 : Math.max(3, Math.max(...v.heights.flat()) + 1) },
        ],
        // The arrows show which face is the front and which the side, on plan questions too (GM8 build flag, 10 Dec).
        settings: { unitCm: 1, arrows: true },
      }),
    ]);
  },
};
function doc(v: ElevationValues): ElevationDocument {
  return { heights: v.heights, panels: [], unitCm: 1, arrows: true, isoDots: false, maxWidthCm: 26 } as unknown as ElevationDocument;
}
/** The columns (plan squares with cubes) are one piece when squares sharing a side are joined: a flood fill from one. */
export function faceJoined(H: number[][]): boolean {
  const cells = H.flatMap((row, r) => row.map((h, c) => (h > 0 ? `${r},${c}` : ""))).filter(Boolean);
  if (cells.length === 0) return false;
  const seen = new Set([cells[0]]), todo = [cells[0]];
  while (todo.length) {
    const [r, c] = todo.pop()!.split(",").map(Number);
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${r + dr},${c + dc}`;
      if (cells.includes(k) && !seen.has(k)) {
        seen.add(k);
        todo.push(k);
      }
    }
  }
  return seen.size === cells.length;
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

/**
 * The elevations tool draws the solid from the front left (its iso(): x right, d back from the front, z up), so a
 * point is seen if the line from it towards the viewer, (-1, -1, +1), meets no cube. A column reads clearly only if
 * its top face and at least one side face (front or left) of its top cube are seen: a top face alone could be a
 * shorter column one step further back.
 */
export function everyColumnShows(H: number[][]): boolean {
  // Cubes are grown by 0.03 cm here, so a face that only lines up with another cube's edge on the drawing (the same
  // place on the page) counts as hidden.
  const g = 0.03;
  const filled = (x: number, d: number, z: number) =>
    [Math.floor(x - g), Math.floor(x + g)].some((c) =>
      [Math.floor(d - g), Math.floor(d + g)].some((r) => r >= 0 && r < H.length && c >= 0 && c < H[0].length && z >= -g && z < H[r][c] + g),
    );
  const seen = (p: [number, number, number]) => {
    for (let t = 0.1; t < 12; t += 0.05) if (filled(p[0] - t, p[1] - t, p[2] + t)) return false;
    return true;
  };
  for (let r = 0; r < H.length; r++)
    for (let c = 0; c < H[0].length; c++) {
      const h = H[r][c];
      if (!h) continue;
      const top = seen([c + 0.5, r + 0.5, h + 0.001]);
      const front = (r === 0 || H[r - 1][c] < h) && seen([c + 0.5, r - 0.001, h - 0.5]);
      const left = (c === 0 || H[r][c - 1] < h) && seen([c - 0.001, r + 0.5, h - 0.5]);
      if (!top || !(front || left)) return false;
    }
  return true;
}
