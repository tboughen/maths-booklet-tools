/**
 * Live tools (docs/tools/LIVE-TOOLS.md): things to work with in front of a class, rather than diagrams to
 * print. Each tool is the full tool here; a lesson opens the same tool set up for its question.
 */
import { useEffect, useState } from "react";
import { PageHeading } from "../site/PageHeading";
import type { Envelope } from "../../packages/net-core/src/index";
import { readSetup, type GraphSetup } from "./graph/liveGraph";
import { LiveWorkspace } from "./LiveWorkspace";
import {
  LIVE_TOOLS,
  liveStateHref,
  readLiveState,
  startNet,
  type LiveState,
} from "./liveLinks";
import "./live.css";

export default function LiveToolsPage({ active = true }: { active?: boolean }) {
  const [state, setState] = useState<LiveState>(() => readLiveState(location));
  const [kept, setKept] = useState<{ nets: Envelope; graph: GraphSetup }>(
    () => ({
      nets: state.tool === "nets" ? state.envelope : startNet(),
      graph:
        state.tool === "graph" ? state.setup : readSetup(new URLSearchParams()),
    }),
  );

  // The address always opens what is on the board, so it can be copied into a lesson.
  useEffect(() => {
    if (!active) return;
    const href = liveStateHref(state);
    if (location.search + location.hash !== href)
      history.replaceState(history.state, "", location.pathname + href);
  }, [state, active]);
  useEffect(() => {
    if (active) document.title = "Live tools · MathsDock";
  }, [active]);

  const change = (s: LiveState) => {
    setKept((k) =>
      s.tool === "nets" ? { ...k, nets: s.envelope } : { ...k, graph: s.setup },
    );
    setState(s);
  };
  const choose = (tool: LiveState["tool"]) =>
    setState(
      tool === "nets"
        ? { tool, envelope: kept.nets }
        : { tool, setup: kept.graph },
    );

  return (
    <main className="live-tools" id="main-content" tabIndex={-1}>
      <PageHeading
        title="Live tools"
        description="Fold nets and build straight-line graphs in front of the class. A lesson opens the tool set up for its question."
      >
        <div className="live-tabs" role="tablist" aria-label="Live tools">
          {LIVE_TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={state.tool === t.id}
              onClick={() => choose(t.id)}
            >
              {t.name}
            </button>
          ))}
        </div>
      </PageHeading>
      <LiveWorkspace state={state} onState={change} full />
    </main>
  );
}
