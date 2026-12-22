/** The straight-line graph's Set up card: m and c sliders, the table's range and Fit the y-axis. */
import { axesFor, type GraphSetup } from "./liveGraph";

export function GraphSetupCard({ setup, onSetup }: { setup: GraphSetup; onSetup: (s: GraphSetup) => void }) {
  // A box being cleared to type a new number is empty, not 0: the table waits for a whole number.
  const table = (from: number, to: number) => {
    if (!Number.isInteger(from) || !Number.isInteger(to) || to <= from || from < -8 || to > 8) return;
    onSetup({ ...setup, from, to });
  };
  const num = (v: string) => (v.trim() === "" ? NaN : +v);
  return <>
    <label className="live-setup-row"><i>m</i><input type="range" min={-5} max={5} step={0.5} value={setup.m} onChange={(e) => onSetup({ ...setup, m: +e.target.value })} /><output>{String(setup.m).replace("-", "−")}</output></label>
    <label className="live-setup-row"><i>c</i><input type="range" min={-10} max={10} step={1} value={setup.c} onChange={(e) => onSetup({ ...setup, c: +e.target.value })} /><output>{String(setup.c).replace("-", "−")}</output></label>
    <div className="live-setup-row">
      <label>Table from <input type="number" min={-8} max={setup.to - 1} defaultValue={setup.from} key={`f${setup.from}`} onChange={(e) => table(num(e.target.value), setup.to)} /></label>
      <label>to <input type="number" min={setup.from + 1} max={8} defaultValue={setup.to} key={`t${setup.to}`} onChange={(e) => table(setup.from, num(e.target.value))} /></label>
    </div>
    <button type="button" onClick={() => onSetup({ ...setup, ...axesFor(setup) })}>Fit the y-axis</button>
  </>;
}
