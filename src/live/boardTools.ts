/**
 * The board tools, by id (docs/tools/LIVE-TOOLS.md "Build contract"). A new board tool is one folder in src/live
 * that exports a `BoardTool`, a line here (and its view type in Views), its line in liveToolList.ts and its address in liveLinks.ts.
 */
import type { BoardTool } from "./boardTool";
import type { BoardToolId, Setups } from "./liveLinks";
import { netsTool } from "./nets/netsTool";
import type { NetsView } from "./nets/netsView";
import type { GraphView } from "./graph/liveGraph";
import type { QuadView } from "./quad/liveQuad";
import type { ChanceView } from "./chance/liveChance";
import { graphTool } from "./graph/graphTool";
import { quadTool } from "./quad/quadTool";
import { chanceTool } from "./chance/chanceTool";

/** What each board tool remembers the class has seen. */
type Views = { nets: NetsView; graph: GraphView; quad: QuadView; chance: ChanceView };

export const BOARD_TOOLS: { [K in BoardToolId]: BoardTool<Setups[K], Views[K]> } = {
  nets: netsTool,
  graph: graphTool,
  quad: quadTool,
  chance: chanceTool,
};
