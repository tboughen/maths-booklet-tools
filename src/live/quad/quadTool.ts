/** Quadratic graphs as a board tool (docs/tools/LIVE-TOOLS.md "Quadratic graphs"). */
import type { BoardTool } from "../boardTool";
import { LiveQuad } from "./LiveQuad";
import { fitQuadView, type QuadSetup, type QuadView } from "./liveQuad";
import { QuadSetupCard } from "./QuadSetup";

export const quadTool: BoardTool<QuadSetup, QuadView> = {
  startView: (setup, saved) => fitQuadView(setup, saved),
  // Moving a slider keeps what the class has seen, so the curve moves while they watch.
  keepView: (next, before, view) => fitQuadView(next, view, before.from, before),
  Tool: LiveQuad,
  Setup: QuadSetupCard,
};

