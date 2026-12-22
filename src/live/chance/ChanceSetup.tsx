/** The relative frequency Set up card: the object, the event, trials a step, a hidden bias and New results. */
import { BATCHES, fewerSections, type ChanceSetup } from "./liveChance";

const DICE_EVENTS: { label: string; hit: number[] }[] = [
  { label: "A 6", hit: [6] }, { label: "An even number", hit: [2, 4, 6] }, { label: "1 or 2", hit: [1, 2] }, { label: "More than 4", hit: [5, 6] },
];
export function ChanceSetupCard({ setup, onSetup }: { setup: ChanceSetup; onSetup: (s: ChanceSetup) => void }) {
  const max = setup.obj === "dice" ? 6 : setup.n;
  const toggleHit = (h: number) => {
    const hit = setup.hit.includes(h) ? setup.hit.filter((x) => x !== h) : [...setup.hit, h].sort((a, b) => a - b);
    if (hit.length && hit.length < max) onSetup({ ...setup, hit });
  };
  const obj = (o: ChanceSetup["obj"]) => onSetup({ ...setup, obj: o, hit: o === "dice" ? [6] : [1] });
  return <>
    <div className="live-setup-row" role="group" aria-label="Object">
      {(["dice", "spinner", "bag"] as const).map((o) => <button key={o} type="button" aria-pressed={setup.obj === o} onClick={() => obj(o)}>{o === "dice" ? "Dice" : o === "spinner" ? "Spinner" : "Bag"}</button>)}
    </div>
    {setup.obj === "dice" && <label className="live-setup-row">Success
      <select value={DICE_EVENTS.findIndex((d) => d.hit.join() === setup.hit.join())} onChange={(e) => onSetup({ ...setup, hit: DICE_EVENTS[+e.target.value].hit })}>
        {DICE_EVENTS.findIndex((d) => d.hit.join() === setup.hit.join()) < 0 && <option value={-1}>{setup.hit.join(", ")}</option>}
        {DICE_EVENTS.map((d, i) => <option key={d.label} value={i}>{d.label}</option>)}
      </select>
    </label>}
    {setup.obj === "spinner" && <>
      <label className="live-setup-row">Sections<input type="range" min={2} max={8} step={1} value={setup.n} onChange={(e) => onSetup({ ...setup, n: +e.target.value, hit: fewerSections(setup.hit, +e.target.value) })} /><output>{setup.n}</output></label>
      <div className="live-setup-row" role="group" aria-label="Sections that count">
        {Array.from({ length: setup.n }, (_, i) => i + 1).map((h) => <button key={h} type="button" aria-pressed={setup.hit.includes(h)} onClick={() => toggleHit(h)}>{h}</button>)}
      </div>
    </>}
    {setup.obj === "bag" && <>
      <label className="live-setup-row">Red<input type="range" min={1} max={10} step={1} value={setup.red} onChange={(e) => onSetup({ ...setup, red: +e.target.value })} /><output>{setup.red}</output></label>
      <label className="live-setup-row">Blue<input type="range" min={1} max={10} step={1} value={setup.blue} onChange={(e) => onSetup({ ...setup, blue: +e.target.value })} /><output>{setup.blue}</output></label>
    </>}
    <label className="live-setup-row">Trials a step
      <select value={setup.batch} onChange={(e) => onSetup({ ...setup, batch: +e.target.value })}>{BATCHES.map((b) => <option key={b} value={b}>{b}</option>)}</select>
    </label>
    <label className="live-setup-row">Biased: real probability
      <input type="number" min={0.01} max={0.99} step={0.01} placeholder="fair" defaultValue={setup.p ?? ""}
        onChange={(e) => { const v = e.target.value.trim() === "" ? undefined : +e.target.value; if (v === undefined) { const fair = { ...setup }; delete fair.p; onSetup(fair); } else if (v > 0 && v < 1) onSetup({ ...setup, p: Math.round(v * 100) / 100 }); }} />
    </label>
    <button type="button" onClick={() => onSetup({ ...setup, seed: 1 + Math.floor(Math.random() * 999999) })}>New results</button>
  </>;
}
