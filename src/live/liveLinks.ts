/**
 * Live tool addresses: `/live-tools?live=nets#nets=…` opens a net as the Nets tool saves it, and
 * `/live-tools?live=graph&m=2&c=1&from=-2&to=3` opens y = 2x + 1 with its table from −2 to 3. A lesson links
 * to the tool set up for its question; the same address opens the full tool.
 */
import { create, decodeLinkHash, linkHash, newFace, validate, type Envelope } from "../../packages/net-core/src/index";
import { readSetup, writeSetup, type GraphSetup } from "./graph/liveGraph";

export const LIVE_TOOLS = [
  { id: "nets", name: "Folding nets" },
  { id: "graph", name: "Straight-line graphs" },
  { id: "escape", name: "Christmas escape room" },
  { id: "frost", name: "Christmas puzzle quiz" },
] as const;
export type LiveToolId = (typeof LIVE_TOOLS)[number]["id"];
export type LiveState = { tool: "nets"; envelope: Envelope } | { tool: "graph"; setup: GraphSetup } | { tool: "escape" } | { tool: "frost" };

/** The cross net of a cube, one square a face: the net most lessons start from. */
export const startNet = (): Envelope => create({ type: "cube", net: 5, side: 1 });
/** One square, to build a net from. */
export function oneSquare(e: Envelope, netIndex = 0): Envelope {
  const n = structuredClone(e);
  const net = n.document.nets[netIndex];
  Object.assign(net, { faces: [newFace("f1", [[1, 1], [2, 1], [2, 2], [1, 2]])], vertices: [], edges: [], size: { across: 0, down: 0 } });
  return validate(n);
}

export function readLiveState(where: { search: string; hash: string }): LiveState {
  const params = new URLSearchParams(where.search);
  if (params.get("live") === "graph") return { tool: "graph", setup: readSetup(params) };
  if (params.get("live") === "escape") return { tool: "escape" };
  if (params.get("live") === "frost") return { tool: "frost" };
  let envelope = startNet();
  if (where.hash.startsWith("#nets="))
    try {
      envelope = decodeLinkHash(where.hash);
    } catch {
      // A broken link opens the starting net rather than an error on the board.
    }
  return { tool: "nets", envelope };
}

/** The query and hash for a live tool's state, to put after `/live-tools`. */
export function liveStateHref(s: LiveState): string {
  if (s.tool === "graph") return `?live=graph&${writeSetup(s.setup)}`;
  if (s.tool === "escape") return "?live=escape";
  if (s.tool === "frost") return "?live=frost";
  return `?live=nets${linkHash(s.envelope)}`;
}
