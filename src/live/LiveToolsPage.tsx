/**
 * Live tools (docs/tools/LIVE-TOOLS.md): things to work with in front of a class, rather than diagrams to
 * print. Each tool is the full tool here; a lesson opens the same tool set up for its question.
 */
import { useEffect, useState } from "react";
import { PageHeading } from "../site/PageHeading";
import { CUBE_NET_NAMES, makeNet, type Envelope } from "../../packages/net-core/src/index";
import { LiveNets } from "./nets/LiveNets";
import { LiveGraph } from "./graph/LiveGraph";
import { axesFor, readSetup, type GraphSetup } from "./graph/liveGraph";
import { LIVE_TOOLS, liveStateHref, oneSquare, readLiveState, startNet, type LiveState } from "./liveLinks";
import "./live.css";

const netName = (e: Envelope, i: number) => {
  const c = e.document.nets[i].caption;
  return c.show === "show" && c.text ? c.text : `Net ${i + 1}`;
};

export default function LiveToolsPage({ active = true }: { active?: boolean }) {
  const [state, setState] = useState<LiveState>(() => readLiveState(location));
  const [netIndex, setNetIndex] = useState(0);
  const [build, setBuild] = useState(false);
  const [envelopes, setEnvelopes] = useState<{ nets: Envelope; graph: GraphSetup }>(() => ({
    nets: state.tool === "nets" ? state.envelope : startNet(),
    graph: state.tool === "graph" ? state.setup : readSetup(new URLSearchParams()),
  }));

  // The address always opens what is on the board, so it can be copied into a lesson.
  useEffect(() => {
    if (!active) return;
    const href = liveStateHref(state);
    if (location.search + location.hash !== href) history.replaceState(history.state, "", location.pathname + href);
  }, [state, active]);
  useEffect(() => {
    if (active) document.title = "Live tools · MathsDock";
  }, [active]);

  const choose = (tool: LiveState["tool"]) => setState(tool === "nets" ? { tool, envelope: envelopes.nets } : { tool, setup: envelopes.graph });
  const setNets = (e: Envelope) => {
    setEnvelopes((x) => ({ ...x, nets: e }));
    setState({ tool: "nets", envelope: e });
  };
  const setGraph = (s: GraphSetup) => {
    setEnvelopes((x) => ({ ...x, graph: s }));
    setState({ tool: "graph", setup: s });
  };

  return (
    <main className="live-tools" id="main-content" tabIndex={-1}>
      <PageHeading title="Live tools" description="Fold nets and build straight-line graphs in front of the class. A lesson opens the tool set up for its question.">
        <div className="live-tabs" role="tablist" aria-label="Live tools">
          {LIVE_TOOLS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={state.tool === t.id} onClick={() => choose(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
      </PageHeading>
      <div className="live-layout">
        <div className="live-board">
          {state.tool === "nets" ? (
            <LiveNets envelope={state.envelope} netIndex={netIndex} build={build} onEnvelope={setNets} />
          ) : (
            <LiveGraph setup={state.setup} full onSetup={setGraph} />
          )}
        </div>
        <aside className="live-settings" aria-label="Settings">
          {state.tool === "nets" ? (
            <>
              {state.envelope.document.nets.length > 1 && (
                <div className="live-picker" role="group" aria-label="Net">
                  {state.envelope.document.nets.map((_, i) => (
                    <button key={i} type="button" aria-pressed={i === netIndex} onClick={() => setNetIndex(i)}>
                      {netName(state.envelope, i)}
                    </button>
                  ))}
                </div>
              )}
              <label>
                Net
                <select
                  value=""
                  onChange={(e) => {
                    const v = e.target.value;
                    if (!v) return;
                    const net = state.envelope.document.nets[netIndex];
                    setBuild(false);
                    setNets(v === "cuboid" ? makeNet(state.envelope, net.id, { type: "cuboid", length: 3, width: 1, height: 2 }) : makeNet(state.envelope, net.id, { type: "cube", net: +v, side: 1 }));
                  }}
                >
                  <option value="">Choose a net…</option>
                  <optgroup label="Cube">
                    {CUBE_NET_NAMES.map((n, i) => (
                      <option key={n} value={i + 1}>
                        {n}
                      </option>
                    ))}
                  </optgroup>
                  <option value="cuboid">Cuboid</option>
                </select>
              </label>
              <button type="button" aria-pressed={build} onClick={() => setBuild(!build)}>
                Build your own
              </button>
              {build && (
                <button type="button" onClick={() => setNets(oneSquare(state.envelope, netIndex))}>
                  Start from one square
                </button>
              )}
            </>
          ) : (
            <>
              <label>
                Table from
                <input type="number" min={-8} max={state.setup.to - 1} value={state.setup.from} onChange={(e) => setGraph(withTable(state.setup, +e.target.value, state.setup.to))} />
              </label>
              <label>
                to
                <input type="number" min={state.setup.from + 1} max={8} value={state.setup.to} onChange={(e) => setGraph(withTable(state.setup, state.setup.from, +e.target.value))} />
              </label>
              <button type="button" onClick={() => setGraph({ ...state.setup, ...axesFor(state.setup) })}>
                Fit the y-axis
              </button>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}

function withTable(s: GraphSetup, from: number, to: number): GraphSetup {
  if (!Number.isInteger(from) || !Number.isInteger(to) || to <= from || from < -8 || to > 8) return s;
  return { ...s, from, to };
}
