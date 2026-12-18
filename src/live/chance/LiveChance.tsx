/**
 * Relative frequency on the board (liveChance.ts): the object on the left with the running totals under it, and the
 * relative frequency graph on the right, drawn by graph-core. The board is a fixed size, so ink stays put at any zoom.
 */
import { useMemo } from "react";
import { renderDiagramSvg } from "../../../packages/graph-core/src/svg";
import { renderSvg } from "../../../packages/probability-objects-core/src/index";
import { valueText } from "../graph/liveGraph";
import { chanceAt, chanceBack, chanceDocument, chanceNext, chanceNextName, chancePicture, chanceSteps, chanceTotals, eventName, fairProbability, type ChanceSetup, type ChanceView } from "./liveChance";
import type { LiveFrame } from "../liveFrame";

const GRAPH_H = 640, SIDE_W = 420;
const PAD = 16, GAP = 28;

/** A fraction stacked, as MathsDock always prints one. */
const Frac = ({ top, bottom }: { top: number; bottom: number }) => <span className="live-frac" aria-label={`${top} over ${bottom}`}><span>{top}</span><span>{bottom}</span></span>;
const fixed = (v: number) => valueText(Math.round(v * 1000) / 1000);
const strip = (svg: string, cls: string) => svg.replace(/^<\?xml[^>]*>\s*/, "").replace(/ width="[\d.]+(cm|mm)" height="[\d.]+(cm|mm)"/, ` class="${cls}" preserveAspectRatio="xMidYMid meet"`);

export function LiveChance({ setup, view, onView, children }: { setup: ChanceSetup; view: ChanceView; onView: (v: ChanceView) => void; children: (frame: LiveFrame) => React.ReactNode }) {
  const graph = useMemo(() => strip(renderDiagramSvg(chanceDocument(setup, view)), "live-graph-svg"), [setup, view]);
  const picture = useMemo(() => strip(renderSvg(chancePicture(setup)), "live-chance-svg"), [setup]);
  const { trials, hits } = chanceTotals(setup, view);
  const [t, b] = fairProbability(setup);
  const [, , vw, vh] = (/viewBox="([^"]+)"/.exec(graph)?.[1] ?? "0 0 1 1").split(/\s+/).map(Number);
  const graphW = Math.round(GRAPH_H * (vw / vh || 1));
  const size = { w: SIDE_W + GAP + graphW + 2 * PAD, h: GRAPH_H + 2 * PAD };
  const stage = (
    <div className="live-chance" style={{ width: size.w, height: size.h, padding: PAD, gap: GAP }}>
      <div className="live-chance-side" style={{ width: SIDE_W }}>
        <div className="live-chance-picture" dangerouslySetInnerHTML={{ __html: picture }} />
        <table className="live-chance-table">
          <tbody>
            <tr><th scope="row">Number of trials</th><td>{trials}</td></tr>
            <tr><th scope="row">Frequency of {eventName(setup)}</th><td>{trials ? hits : ""}</td></tr>
            <tr><th scope="row">Relative frequency</th><td>{trials ? <><Frac top={hits} bottom={trials} /> = {fixed(hits / trials)}</> : ""}</td></tr>
            <tr><th scope="row">Probability</th><td className="live-equation">{view.line ? <Frac top={t} bottom={b} /> : ""}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="live-graph-plot" style={{ height: GRAPH_H, width: graphW, flex: "none" }} dangerouslySetInnerHTML={{ __html: graph }} />
    </div>
  );
  return children({
    stage,
    size,
    steps: { at: chanceAt(view), count: chanceSteps(), nextName: chanceNextName(setup, view), next: () => onView(chanceNext(view)), back: () => onView(chanceBack(view)) },
  });
}
