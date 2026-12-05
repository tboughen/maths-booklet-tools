/**
 * The straight-line graph on the board. The axes, grid, crosses, line and gradient triangle come from
 * graph-core, so the board matches the Graph tool and the exam papers. The table runs along the page.
 */
import { useEffect, useMemo, useState } from "react";
import { renderDiagramSvg } from "../../../packages/graph-core/src/svg";
import { C_RANGE, graphDocument, M_RANGE, tableXs, valueText, yAt, type GraphSetup } from "./liveGraph";

export function LiveGraph({ setup, full = false, onSetup }: { setup: GraphSetup; full?: boolean; onSetup?: (s: GraphSetup) => void }) {
  const xs = tableXs(setup);
  const [filled, setFilled] = useState<boolean[]>(() => xs.map(() => false));
  const [points, setPoints] = useState(false);
  const [line, setLine] = useState(false);
  const [triangle, setTriangle] = useState(false);
  const [equation, setEquation] = useState(false);

  // A new table starts empty. Moving m or c keeps what the class has seen, so the line moves with the sliders.
  const { from, to } = setup;
  useEffect(() => {
    setFilled(tableXs({ from, to }).map(() => false));
  }, [from, to]);

  const svg = useMemo(
    () =>
      renderDiagramSvg(graphDocument(setup, { filled, points, line, triangle, equation }))
        .replace(/^<\?xml[^>]*>\s*/, "")
        .replace(/ width="[\d.]+cm" height="[\d.]+cm"/, ' class="live-graph-svg" preserveAspectRatio="xMidYMid meet"'),
    [setup, filled, points, line, triangle, equation],
  );
  const fillNext = () => {
    const i = filled.indexOf(false);
    if (i >= 0) setFilled(filled.map((f, k) => f || k === i));
  };

  return (
    <div className="live-graph">
      <div className="live-graph-plot" dangerouslySetInnerHTML={{ __html: svg }} />
      <table className="live-graph-table">
        <tbody>
          <tr>
            <th scope="row">
              <i>x</i>
            </th>
            {xs.map((x) => (
              <td key={x}>{valueText(x)}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">
              <i>y</i>
            </th>
            {xs.map((x, i) => (
              <td key={x}>
                <button
                  type="button"
                  className="live-graph-cell"
                  aria-label={filled[i] ? `y is ${valueText(yAt(setup, x))} when x is ${valueText(x)}` : `Fill in y when x is ${valueText(x)}`}
                  onClick={() => (filled[i] ? setFilled(filled.map((f, k) => (k === i ? false : f))) : setFilled(filled.map((f, k) => f || k === i)))}
                >
                  {filled[i] ? valueText(yAt(setup, x)) : ""}
                </button>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <div className="live-controls" role="group" aria-label="Graph">
        {full && (
          <>
            <label>
              <i>m</i>
              <input type="range" min={M_RANGE.min} max={M_RANGE.max} step={M_RANGE.step} value={setup.m} onChange={(e) => onSetup?.({ ...setup, m: +e.target.value })} />
              <output>{valueText(setup.m)}</output>
            </label>
            <label>
              <i>c</i>
              <input type="range" min={C_RANGE.min} max={C_RANGE.max} step={C_RANGE.step} value={setup.c} onChange={(e) => onSetup?.({ ...setup, c: +e.target.value })} />
              <output>{valueText(setup.c)}</output>
            </label>
          </>
        )}
        <button type="button" onClick={fillNext} disabled={!filled.includes(false)}>
          Next value
        </button>
        <button type="button" aria-pressed={points} onClick={() => setPoints(!points)}>
          Plot
        </button>
        <button type="button" aria-pressed={line} onClick={() => setLine(!line)}>
          Draw line
        </button>
        <button type="button" aria-pressed={triangle} disabled={!line || setup.m === 0} onClick={() => setTriangle(!triangle)}>
          Gradient
        </button>
        <button type="button" aria-pressed={equation} disabled={!line} onClick={() => setEquation(!equation)}>
          Equation
        </button>
      </div>
    </div>
  );
}
