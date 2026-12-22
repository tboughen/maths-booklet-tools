/**
 * What each live tool is for (docs/tools/LIVE-TOOLS.md "Build contract"), kept apart from liveToolList.ts so Home's
 * first load stays inside its budget.
 * - `units`: the V3.1 scheme units the tool serves (school.json codes), for a gallery by unit later.
 * - `diagram`: the Diagram builder tool that draws the same picture at true size, for "Open as diagram" later.
 */
import type { LiveToolId } from "./liveToolList";

export const LIVE_TOOL_INFO: Record<LiveToolId, { units: readonly string[]; diagram: string | null }> = {
  nets: { units: ["GM2"], diagram: "nets" },
  graph: { units: ["A7", "A12"], diagram: "graph" },
  quad: { units: ["A12", "A14"], diagram: "value-table-graph" },
  chance: { units: ["SP5"], diagram: "probability-objects" },
  escape: { units: [], diagram: null },
  frost: { units: [], diagram: null },
};
