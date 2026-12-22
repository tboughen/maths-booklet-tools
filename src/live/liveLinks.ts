/**
 * Live tool addresses: `/live-tools?live=nets#nets=…` opens a net as the Nets tool saves it, and
 * `/live-tools?live=graph&m=2&c=1&from=-2&to=3` opens y = 2x + 1 with its table from −2 to 3. A lesson links
 * to the tool set up for its question; the same address opens the full tool.
 *
 * The address is the setup (docs/tools/LIVE-TOOLS.md rule 12): each board tool reads and writes only its own plain
 * named values, and anything missing or broken falls back to the tool's starting setup. Each tool's address lives in
 * its own folder; this file only lists them.
 *
 * Any board tool's address may carry `ask=…` (Tim, 18 Dec 2026): the teacher's "Predict, then watch" question for the
 * class. It shows on the board only when the teacher taps Predict.
 */
import { readSetup, writeSetup, type GraphSetup } from "./graph/liveGraph";
import { readQuad, writeQuad, type QuadSetup } from "./quad/liveQuad";
import { readChance, writeChance, type ChanceSetup } from "./chance/liveChance";
import { netsAddress, oneSquare, startNet, type NetsSetup } from "./nets/netsAddress";
import { LIVE_TOOLS, type BoardToolId, type LiveToolId } from "./liveToolList";

export { LIVE_TOOLS, oneSquare, startNet, type BoardToolId, type LiveToolId };

/** How a board tool's setup goes into its address and back. */
export type LiveAddress<S> = {
  /** The setup from the address's query and hash; missing or broken values fall back. */
  read: (params: URLSearchParams, hash: string) => S;
  /** The tool's own query values (without `live=`) and hash. */
  write: (s: S) => { query: string; hash?: string };
};

/** Each board tool's setup. A new tool adds one line here and one in ADDRESSES. */
export type Setups = { nets: NetsSetup; graph: GraphSetup; quad: QuadSetup; chance: ChanceSetup };
const ADDRESSES: { [K in BoardToolId]: LiveAddress<Setups[K]> } = {
  nets: netsAddress,
  graph: { read: (p) => readSetup(p), write: (s) => ({ query: String(writeSetup(s)) }) },
  quad: { read: (p) => readQuad(p), write: (s) => ({ query: String(writeQuad(s)) }) },
  chance: { read: (p) => readChance(p), write: (s) => ({ query: String(writeChance(s)) }) },
};

/** What a board shows: a tool, its setup and the teacher's predict question. */
export type BoardState = { [K in BoardToolId]: { tool: K; setup: Setups[K]; ask?: string } }[BoardToolId];
export type LiveState = BoardState | { tool: Exclude<LiveToolId, BoardToolId> };

/** The longest predict question: a sentence on the board, never a paragraph. */
export const ASK_MAX = 160;
const readAsk = (params: URLSearchParams): { ask?: string } => {
  const a = (params.get("ask") ?? "").replace(/\s+/g, " ").trim().slice(0, ASK_MAX);
  return a ? { ask: a } : {};
};

const isBoardTool = (id: string | null): id is BoardToolId => !!id && id in ADDRESSES;
const isLiveTool = (id: string | null): id is LiveToolId => LIVE_TOOLS.some((t) => t.id === id);

/** A board tool's starting setup: what its address gives when it says nothing. */
export const startSetup = <K extends BoardToolId>(tool: K): BoardState =>
  ({ tool, setup: ADDRESSES[tool].read(new URLSearchParams(), "") }) as BoardState;

export function readLiveState(where: { search: string; hash: string }): LiveState {
  const params = new URLSearchParams(where.search);
  const tool = params.get("live");
  // No tool, or one MathsDock does not have, opens the folding nets: the first live tool.
  const id: LiveToolId = isLiveTool(tool) ? tool : "nets";
  if (!isBoardTool(id)) return { tool: id } as LiveState;
  return { tool: id, setup: ADDRESSES[id].read(params, where.hash), ...readAsk(params) } as BoardState;
}

/** The query and hash for a live tool's state, to put after `/live-tools`. */
export function liveStateHref(s: LiveState): string {
  if (!("setup" in s)) return `?live=${s.tool}`;
  const { query, hash = "" } = (ADDRESSES[s.tool] as LiveAddress<unknown>).write(s.setup);
  const ask = s.ask ? `&${new URLSearchParams({ ask: s.ask })}` : "";
  return `?live=${s.tool}${query ? `&${query}` : ""}${ask}${hash}`;
}
