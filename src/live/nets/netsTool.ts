/** Folding nets as a board tool (docs/tools/LIVE-TOOLS.md "Folding nets"). */
import type { BoardTool } from "../boardTool";
import { NetsSetup, NetsTool } from "./NetsBoard";
import type { NetsSetup as Net } from "./netsAddress";
import { fitNetsView, type NetsView } from "./netsView";

export const netsTool: BoardTool<Net, NetsView> = {
  setupLabel: "Choose net",
  wideSetup: true,
  startView: (setup, saved) => fitNetsView(saved, setup.document.nets.length),
  // Adding or taking away a square keeps the folds and dots; choosing a net starts it flat (Setup passes the view).
  keepView: (_next, _before, view) => view,
  Tool: NetsTool,
  Setup: NetsSetup,
};

