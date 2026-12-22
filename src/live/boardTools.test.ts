import { describe, expect, it } from "vitest";
import { BOARD_TOOLS } from "./boardTools";
import type { BoardTool } from "./boardTool";
import { liveStateHref, readLiveState, startSetup, type BoardToolId } from "./liveLinks";
import { isGame, LIVE_TOOLS } from "./liveToolList";
import { LIVE_TOOL_INFO } from "./liveToolInfo";

const where = (href: string) => { const u = new URL(href, "https://mathsdock.co.uk/live-tools"); return { search: u.search, hash: u.hash }; };
const boardIds = LIVE_TOOLS.filter((t) => !isGame(t.id)).map((t) => t.id as BoardToolId);

// The build contract (docs/tools/LIVE-TOOLS.md): every Teaching tool is one folder that the board reaches only through
// its BoardTool, with an address that falls back to a starting setup.
describe("board tools", () => {
  it("has a board tool for every Teaching tool and none for a game", () => {
    expect(Object.keys(BOARD_TOOLS).sort()).toEqual([...boardIds].sort());
    for (const t of LIVE_TOOLS) expect(t.group === "games").toBe(isGame(t.id));
  });
  it("names real scheme units and Diagram builder tools", () => {
    for (const t of LIVE_TOOLS) {
      const info = LIVE_TOOL_INFO[t.id];
      for (const u of info.units) expect(u).toMatch(/^(GM|A|NP|SP)\d{1,2}$/);
      if (t.group === "teaching") expect(info.diagram).toBeTruthy();
    }
  });
  it("round-trips each tool's starting setup through its address, with a predict question", () => {
    for (const id of boardIds) {
      const s = { ...startSetup(id), ask: "What will happen?" };
      expect(readLiveState(where(liveStateHref(s)))).toEqual(s);
    }
  });
  it("opens each tool's starting view from nothing or from a broken saved view, and keeps it through a setup change", () => {
    for (const id of boardIds) {
      const tool = BOARD_TOOLS[id] as BoardTool<unknown, unknown>;
      const { setup } = startSetup(id);
      const fresh = tool.startView(setup, undefined);
      expect(tool.startView(setup, { nonsense: true })).toEqual(fresh);
      expect(tool.startView(setup, "broken")).toEqual(fresh);
      expect(tool.keepView(setup, setup, fresh)).toEqual(fresh);
    }
  });
  it("never saves the nets' build mode with the class's ink", () => {
    const { setup } = startSetup("nets");
    const view = { ...BOARD_TOOLS.nets.startView(setup as never, undefined), build: true };
    expect(BOARD_TOOLS.nets.saveView?.(view)).not.toHaveProperty("build");
  });
});
