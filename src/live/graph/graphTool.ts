/** Straight-line graphs as a board tool (docs/tools/LIVE-TOOLS.md "Straight-line graphs"). */
import type { BoardTool } from "../boardTool";
import { LiveGraph } from "./LiveGraph";
import { fitGraphView, type GraphSetup, type GraphView } from "./liveGraph";
import { GraphSetupCard } from "./GraphSetup";

export const graphTool: BoardTool<GraphSetup, GraphView> = {
  startView: (setup, saved) => fitGraphView(setup, saved),
  // Moving a slider keeps what the class has seen, so the line moves while they watch.
  keepView: (next, before, view) => fitGraphView(next, view, before.from),
  Tool: LiveGraph,
  Setup: GraphSetupCard,
};

