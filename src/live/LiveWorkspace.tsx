/** One live tool: the board and, in the full tool, its settings column (docs/tools/LIVE-TOOLS.md). */
import { useState } from "react";
import {
  CUBE_NET_NAMES,
  makeNet,
  type Envelope,
} from "../../packages/net-core/src/index";
import { LiveNets } from "./nets/LiveNets";
import { LiveGraph } from "./graph/LiveGraph";
import { axesFor, type GraphSetup } from "./graph/liveGraph";
import { oneSquare, type LiveState } from "./liveLinks";
import "./live.css";

const netName = (e: Envelope, i: number) => {
  const c = e.document.nets[i].caption;
  return c.show === "show" && c.text ? c.text : `Net ${i + 1}`;
};

/**
 * One live tool: the board and, in the full tool, its settings column. A lesson opens it with only the board's own
 * controls (`full` off); "Full tool" shows the settings too.
 */
export function LiveWorkspace({
  state,
  onState,
  full,
}: {
  state: LiveState;
  onState: (s: LiveState) => void;
  full: boolean;
}) {
  const [netIndex, setNetIndex] = useState(0);
  const [build, setBuild] = useState(false);
  const setNets = (e: Envelope) => onState({ tool: "nets", envelope: e });
  const setGraph = (s: GraphSetup) => onState({ tool: "graph", setup: s });
  return (
    <div className={`live-layout${full ? "" : " is-board-only"}`}>
      <div className="live-board">
        {/* A question's nets A, B, C… are on the board itself, so a lesson can pick one too. */}
        {state.tool === "nets" && state.envelope.document.nets.length > 1 && (
          <div className="live-picker" role="group" aria-label="Net">
            {state.envelope.document.nets.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={i === netIndex}
                onClick={() => setNetIndex(i)}
              >
                {netName(state.envelope, i)}
              </button>
            ))}
          </div>
        )}
        {state.tool === "nets" ? (
          <LiveNets
            envelope={state.envelope}
            netIndex={netIndex}
            build={full && build}
            onEnvelope={setNets}
          />
        ) : (
          <LiveGraph setup={state.setup} full={full} onSetup={setGraph} />
        )}
      </div>
      {full && (
        <aside className="live-settings" aria-label="Settings">
          {state.tool === "nets" ? (
            <>
              <label>
                Net
                <select
                  value=""
                  onChange={(e) => {
                    const v = e.target.value;
                    if (!v) return;
                    const net = state.envelope.document.nets[netIndex];
                    setBuild(false);
                    setNets(
                      v === "cuboid"
                        ? makeNet(state.envelope, net.id, {
                            type: "cuboid",
                            length: 3,
                            width: 1,
                            height: 2,
                          })
                        : makeNet(state.envelope, net.id, {
                            type: "cube",
                            net: +v,
                            side: 1,
                          }),
                    );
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
              <button
                type="button"
                aria-pressed={build}
                onClick={() => setBuild(!build)}
              >
                Build your own
              </button>
              {build && (
                <button
                  type="button"
                  onClick={() => setNets(oneSquare(state.envelope, netIndex))}
                >
                  Start from one square
                </button>
              )}
            </>
          ) : (
            <>
              <label>
                Table from
                <input
                  type="number"
                  min={-8}
                  max={state.setup.to - 1}
                  value={state.setup.from}
                  onChange={(e) =>
                    setGraph(
                      withTable(state.setup, e.target.value.trim() === "" ? NaN : +e.target.value, state.setup.to),
                    )
                  }
                />
              </label>
              <label>
                to
                <input
                  type="number"
                  min={state.setup.from + 1}
                  max={8}
                  value={state.setup.to}
                  onChange={(e) =>
                    setGraph(
                      withTable(state.setup, state.setup.from, e.target.value.trim() === "" ? NaN : +e.target.value),
                    )
                  }
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setGraph({ ...state.setup, ...axesFor(state.setup) })
                }
              >
                Fit the y-axis
              </button>
            </>
          )}
        </aside>
      )}
    </div>
  );
}

function withTable(s: GraphSetup, from: number, to: number): GraphSetup {
  // A box being cleared to type a new number is empty, not 0.
  if (Number.isNaN(from) || Number.isNaN(to) || 
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    to <= from ||
    from < -8 ||
    to > 8
  )
    return s;
  return { ...s, from, to };
}
