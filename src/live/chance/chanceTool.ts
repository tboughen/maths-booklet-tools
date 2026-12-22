/** Relative frequency as a board tool (docs/tools/LIVE-TOOLS.md "Relative frequency"). */
import type { BoardTool } from "../boardTool";
import { LiveChance } from "./LiveChance";
import { chanceStart, fitChanceView, type ChanceSetup, type ChanceView } from "./liveChance";
import { ChanceSetupCard } from "./ChanceSetup";

export const chanceTool: BoardTool<ChanceSetup, ChanceView> = {
  startView: (_setup, saved) => fitChanceView(saved),
  // A new object, event or seed is a new experiment: its trials start again.
  keepView: () => chanceStart(),
  Tool: LiveChance,
  Setup: ChanceSetupCard,
};

