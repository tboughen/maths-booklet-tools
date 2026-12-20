/**
 * Every live tool, once (docs/tools/LIVE-TOOLS.md "Build contract"). Home, the top bar, the Live tools page and the
 * board all read this list, so a new tool is one folder in src/live plus one line here (and its address in
 * liveLinks.ts). It imports nothing, so Home and the top bar do not load the tools' code.
 *
 * - `group`: Teaching tools are board tools (the Live board, steps, Set up); Games are whole-class screens of their own.
 * - `units`: the V3.1 scheme units the tool serves (school.json codes), for a gallery by unit later.
 * - `diagram`: the Diagram builder tool that draws the same picture at true size, for "Open as diagram" later.
 */
export const LIVE_TOOLS = [
  { id: "nets", group: "teaching", name: "Folding nets", short: "Fold a net and see if it makes the solid", units: ["GM2"], diagram: "nets" },
  { id: "graph", group: "teaching", name: "Straight-line graphs", short: "y = mx + c with sliders and a table", units: ["A7", "A12"], diagram: "graph" },
  { id: "quad", group: "teaching", name: "Quadratic graphs", short: "y = ax² + bx + c: table, curve, turning point and roots", units: ["A12", "A14"], diagram: "value-table-graph" },
  { id: "chance", group: "teaching", name: "Relative frequency", short: "Roll, spin or pick many times and watch it settle", units: ["SP5"], diagram: "probability-objects" },
  { id: "escape", group: "games", name: "Christmas escape room", short: "Lights Out at the North Pole: Year 11 Higher or Foundation tier, on the board", units: [], diagram: null },
  { id: "frost", group: "games", name: "Christmas puzzle quiz", short: "The Frozen Window: tutor-time emoji and word puzzles, up to 12 teams", units: [], diagram: null },
] as const;

export type LiveToolId = (typeof LIVE_TOOLS)[number]["id"];
/** The tools shown on the Live board: every Teaching tool. */
export type BoardToolId = Extract<(typeof LIVE_TOOLS)[number], { group: "teaching" }>["id"];
export const isGame = (id: LiveToolId) => LIVE_TOOLS.some((t) => t.id === id && t.group === "games");
export const liveToolName = (id: LiveToolId) => LIVE_TOOLS.find((t) => t.id === id)!.name;
