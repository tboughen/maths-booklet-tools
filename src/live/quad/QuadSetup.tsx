/** The quadratic graph's Set up card: a, b and c sliders, the table's range and Fit the y-axis. */
import { quadAxesFor, A_RANGE, B_RANGE, QC_RANGE, type QuadSetup } from "./liveQuad";

/** Signed numbers on a slider's readout, with a true minus sign. */
const signed = (v: number) => String(v).replace("-", "−");

export function QuadSetupCard({ setup, onSetup }: { setup: QuadSetup; onSetup: (s: QuadSetup) => void }) {
  const table = (from: number, to: number) => {
    if (!Number.isInteger(from) || !Number.isInteger(to) || to <= from || from < -8 || to > 8) return;
    onSetup({ ...setup, from, to });
  };
  const num = (v: string) => (v.trim() === "" ? NaN : +v);
  // a is never 0: the slider steps over it, so a quadratic stays a quadratic.
  const setA = (v: number) => onSetup({ ...setup, a: v === 0 ? (setup.a > 0 ? -1 : 1) : v });
  return <>
    <label className="live-setup-row"><i>a</i><input type="range" min={A_RANGE.min} max={A_RANGE.max} step={1} value={setup.a} onChange={(e) => setA(+e.target.value)} /><output>{signed(setup.a)}</output></label>
    <label className="live-setup-row"><i>b</i><input type="range" min={B_RANGE.min} max={B_RANGE.max} step={1} value={setup.b} onChange={(e) => onSetup({ ...setup, b: +e.target.value })} /><output>{signed(setup.b)}</output></label>
    <label className="live-setup-row"><i>c</i><input type="range" min={QC_RANGE.min} max={QC_RANGE.max} step={1} value={setup.c} onChange={(e) => onSetup({ ...setup, c: +e.target.value })} /><output>{signed(setup.c)}</output></label>
    <div className="live-setup-row">
      <label>Table from <input type="number" min={-8} max={setup.to - 1} defaultValue={setup.from} key={`f${setup.from}`} onChange={(e) => table(num(e.target.value), setup.to)} /></label>
      <label>to <input type="number" min={setup.from + 1} max={8} defaultValue={setup.to} key={`t${setup.to}`} onChange={(e) => table(setup.from, num(e.target.value))} /></label>
    </div>
    <button type="button" onClick={() => onSetup({ ...setup, ...quadAxesFor(setup) })}>Fit the y-axis</button>
  </>;
}
