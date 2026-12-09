/**
 * The straight-line graph on the board. The axes, grid, crosses, line and gradient triangle come from
 * graph-core, so the board matches the Graph tool and the exam papers. The table runs along the page, above the graph.
 *
 * The board is laid out at a fixed size for its setup and scaled to its card, so ink drawn over it stays on the same
 * line and value on any screen and at any zoom (Tim, 9 December 2026).
 */
import { useMemo } from "react";
import { renderDiagramSvg } from "../../../packages/graph-core/src/svg";
import { graphAt, graphBack, graphDocument, graphNext, graphNextName, graphShow, graphSteps, tableXs, valueText, yAt, type GraphSetup, type GraphView } from "./liveGraph";
import type { LiveFrame } from "../liveFrame";

/** The graph's height on the board; the board is as wide as the graph or its table, whichever is wider. */
const GRAPH_H = 640;
const PAD = 16, GAP = 20;

/** The gradient triangle's two legs as separate paths, so colour can show the run and the rise apart. */
const splitLegs = (svg: string) =>
  svg.replace(/<path class="gradient-triangle"([^>]*) d="M ([-\d.]+) ([-\d.]+) H ([-\d.]+) V ([-\d.]+)"([^>]*)\/>/, (_all, a, x0, y0, x1, y1, b) =>
    `<path class="gradient-triangle live-run"${a} d="M ${x0} ${y0} H ${x1}"${b}/><path class="gradient-triangle live-rise"${a} d="M ${x1} ${y0} V ${y1}"${b}/>`);

export function LiveGraph({ setup, view, onView, children }: { setup: GraphSetup; view: GraphView; onView: (v: GraphView) => void; children: (frame: LiveFrame) => React.ReactNode }) {
  const xs = tableXs(setup);
  const show = graphShow(setup, view);
  const svg = useMemo(
    () =>
      splitLegs(renderDiagramSvg(graphDocument(setup, show)))
        .replace(/^<\?xml[^>]*>\s*/, "")
        .replace(/ width="[\d.]+cm" height="[\d.]+cm"/, ' class="live-graph-svg" preserveAspectRatio="xMidYMid meet"'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setup, view],
  );
  const cell = 84;
  // The board fits its drawing: the table's width or the graph's, and the two heights, so it fills its card.
  const [, , vw, vh] = (/viewBox="([^"]+)"/.exec(svg)?.[1] ?? "0 0 1 1").split(/\s+/).map(Number);
  const graphW = Math.round(GRAPH_H * (vw / vh || 1));
  const tableH = Math.round(cell * 0.8) * 2 + 4;
  const size = { w: Math.max(graphW, (xs.length + 1) * cell + 4) + 2 * PAD, h: tableH + GAP + GRAPH_H + 2 * PAD };
  const toggle = (i: number) => {
    const filled = view.filled.map((f, k) => (k === i ? !f : f));
    // Emptying a cell takes the points and line away again: they come after the whole table.
    onView({ filled, stage: filled.every(Boolean) ? view.stage : 0 });
  };
  const stage = (
    <div className="live-graph" style={{ width: size.w, height: size.h, padding: PAD, gap: GAP }}>
      <table className="live-graph-table" style={{ fontSize: Math.round(cell * 0.42) }}>
        <tbody>
          <tr>
            <th scope="row" style={{ width: cell, height: cell * 0.8 }}><i>x</i></th>
            {xs.map((x) => <td key={x} style={{ width: cell }}>{valueText(x)}</td>)}
          </tr>
          <tr>
            <th scope="row" style={{ height: cell * 0.8 }}><i>y</i></th>
            {xs.map((x, i) => (
              <td key={x}>
                <button type="button" className="live-graph-cell" aria-label={view.filled[i] ? `y is ${valueText(yAt(setup, x))} when x is ${valueText(x)}` : `Fill in y when x is ${valueText(x)}`} onClick={() => toggle(i)}>
                  {view.filled[i] ? valueText(yAt(setup, x)) : ""}
                </button>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <div className="live-graph-plot" style={{ height: GRAPH_H, flex: "none" }} dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  );
  return children({
    stage,
    size,
    steps: { at: graphAt(view), count: graphSteps(setup), nextName: graphNextName(setup, view), next: () => onView(graphNext(setup, view)), back: () => onView(graphBack(setup, view)) },
  });
}
