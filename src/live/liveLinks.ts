/**
 * Live tool addresses: `/live-tools?live=nets#nets=…` opens a net as the Nets tool saves it, and
 * `/live-tools?live=graph&m=2&c=1&from=-2&to=3` opens y = 2x + 1 with its table from −2 to 3. A lesson links
 * to the tool set up for its question; the same address opens the full tool.
 *
 * Any board tool's address may carry `ask=…` (Tim, 18 Dec 2026): the teacher's "Predict, then watch" question for the
 * class. It shows on the board only when the teacher taps Predict.
 */
import { create, decodeLinkHash, linkHash, newFace, validate, type Envelope } from "../../packages/net-core/src/index";
import { readSetup, writeSetup, type GraphSetup } from "./graph/liveGraph";
import { readQuad, writeQuad, type QuadSetup } from "./quad/liveQuad";
import { readChance, writeChance, type ChanceSetup } from "./chance/liveChance";

export const LIVE_TOOLS = [
  { id: "nets", name: "Folding nets" },
  { id: "graph", name: "Straight-line graphs" },
  { id: "quad", name: "Quadratic graphs" },
  { id: "chance", name: "Relative frequency" },
  { id: "escape", name: "Christmas escape room" },
  { id: "frost", name: "Christmas puzzle quiz" },
] as const;
export type LiveToolId = (typeof LIVE_TOOLS)[number]["id"];
/** The predict question is any board tool's; the games have none. */
type Ask = { ask?: string };
export type LiveState =
  | ({ tool: "nets"; envelope: Envelope } & Ask)
  | ({ tool: "graph"; setup: GraphSetup } & Ask)
  | ({ tool: "quad"; setup: QuadSetup } & Ask)
  | ({ tool: "chance"; setup: ChanceSetup } & Ask)
  | { tool: "escape" }
  | { tool: "frost" };
/** The longest predict question: a sentence on the board, never a paragraph. */
export const ASK_MAX = 160;
const readAsk = (params: URLSearchParams): Ask => {
  const a = (params.get("ask") ?? "").replace(/\s+/g, " ").trim().slice(0, ASK_MAX);
  return a ? { ask: a } : {};
};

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
  if (params.get("live") === "graph") return { tool: "graph", setup: readSetup(params), ...readAsk(params) };
  if (params.get("live") === "quad") return { tool: "quad", setup: readQuad(params), ...readAsk(params) };
  if (params.get("live") === "chance") return { tool: "chance", setup: readChance(params), ...readAsk(params) };
  if (params.get("live") === "escape") return { tool: "escape" };
  if (params.get("live") === "frost") return { tool: "frost" };
  let envelope = startNet();
  if (where.hash.startsWith("#nets="))
    try {
      envelope = decodeLinkHash(where.hash);
    } catch {
      // A broken link opens the starting net rather than an error on the board.
    }
  return { tool: "nets", envelope, ...readAsk(params) };
}

/** The query and hash for a live tool's state, to put after `/live-tools`. */
export function liveStateHref(s: LiveState): string {
  if (s.tool === "escape") return "?live=escape";
  if (s.tool === "frost") return "?live=frost";
  const ask = s.ask ? `&${new URLSearchParams({ ask: s.ask })}` : "";
  if (s.tool === "graph") return `?live=graph&${writeSetup(s.setup)}${ask}`;
  if (s.tool === "quad") return `?live=quad&${writeQuad(s.setup)}${ask}`;
  if (s.tool === "chance") return `?live=chance&${writeChance(s.setup)}${ask}`;
  return `?live=nets${ask}${linkHash(s.envelope)}`;
}
