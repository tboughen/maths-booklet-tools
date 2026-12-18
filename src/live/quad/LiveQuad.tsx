/**
 * The quadratic graph on the board (liveQuad.ts). Laid out like the straight-line graph: the table along the page,
 * the graph under it, and what the class has been shown (line of symmetry, turning point, roots, equation) in a
 * column beside the graph. The board is a fixed size for its setup, so the class's ink stays put at any zoom.
 */
import { useMemo } from "react";
import { renderDiagramSvg } from "../../../packages/graph-core/src/svg";
import { tableXs, valueText } from "../graph/liveGraph";
import { quadAt, quadAtStep, quadBack, quadDocument, quadFacts, quadNext, quadNextName, quadSteps, type QuadSetup, type QuadView } from "./liveQuad";
import type { LiveFrame } from "../liveFrame";
import { Frac } from "../Frac";

/** x and y as letters print italic, as the papers print them, also after a number (2x); "symmetry" keeps its y. */
const letters = (t: string, k: string) => t.split(/(?<![A-Za-z])([xy])(?![A-Za-z])/).map((p, i) => (i % 2 ? <i key={`${k}${i}`}>{p}</i> : p));
/** A fact as the board writes it: fractions such as 1/3 stacked, x and y italic. */
const mathsLetters = (t: string) => t.split(/(\d+\/\d+)/).flatMap((p, i) => (i % 2 ? [<Frac key={`f${i}`} top={p.split("/")[0]} bottom={p.split("/")[1]} />] : letters(p, `t${i}`)));

const GRAPH_H = 640, FACTS_W = 400;
const PAD = 16, GAP = 20;

export function LiveQuad({ setup, view, onView, children }: { setup: QuadSetup; view: QuadView; onView: (v: QuadView) => void; children: (frame: LiveFrame) => React.ReactNode }) {
  const xs = tableXs(setup);
  const svg = useMemo(
    () => renderDiagramSvg(quadDocument(setup, view)).replace(/^<\?xml[^>]*>\s*/, "").replace(/ width="[\d.]+cm" height="[\d.]+cm"/, ' class="live-graph-svg" preserveAspectRatio="xMidYMid meet"'),
    [setup, view],
  );
  const facts = quadFacts(setup, view);
  const cell = 84;
  const [, , vw, vh] = (/viewBox="([^"]+)"/.exec(svg)?.[1] ?? "0 0 1 1").split(/\s+/).map(Number);
  const graphW = Math.round(GRAPH_H * (vw / vh || 1));
  const tableH = Math.round(cell * 0.8) * 2 + 4;
  const size = { w: Math.max(graphW + GAP + FACTS_W, (xs.length + 1) * cell + 4) + 2 * PAD, h: tableH + GAP + GRAPH_H + 2 * PAD };
  const toggle = (i: number) => {
    const filled = view.filled.map((f, k) => (k === i ? !f : f));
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
                <button type="button" className="live-graph-cell" aria-label={view.filled[i] ? `y is ${valueText(quadAt(setup, x))} when x is ${valueText(x)}` : `Fill in y when x is ${valueText(x)}`} onClick={() => toggle(i)}>
                  {view.filled[i] ? valueText(quadAt(setup, x)) : ""}
                </button>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <div className="live-quad-row" style={{ height: GRAPH_H, gap: GAP }}>
        <div className="live-graph-plot" style={{ height: GRAPH_H, width: graphW, flex: "none" }} dangerouslySetInnerHTML={{ __html: svg }} />
        <ul className="live-facts" style={{ width: FACTS_W }} aria-live="polite">
          {facts.map((f) => <li key={f.key} className={f.key === "equation" ? "live-equation" : undefined}>{mathsLetters(f.text)}</li>)}
        </ul>
      </div>
    </div>
  );
  return children({
    stage,
    size,
    steps: { at: quadAtStep(view), count: quadSteps(setup), nextName: quadNextName(setup, view), next: () => onView(quadNext(setup, view)), back: () => onView(quadBack(setup, view)) },
  });
}
