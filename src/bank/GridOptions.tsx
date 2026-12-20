import { useEffect, useState, type ReactNode } from "react";
import { GRID_PRESETS, GRID_STEPS, graphCore, gridImage, gridSpecFrom, loadGraphCore, sameSpec, type GridSpec } from "./mathsObjects";

/**
 * A coordinate grid's settings (Tim, 19 Dec 2026): five presets as pictures and the teacher's own default, then More
 * settings with the Diagram Builder's graph choices (range, scale, squares, axes, origin). The rail shows it before a
 * grid goes down (Drop this); a grid's card shows it to change that grid in place. Styled with the pen pop-up's classes.
 */
export function GridOptions({ spec, mine, onChange, onPreset, children, open }: {
  spec: GridSpec;
  /** The teacher's own default, shown as a sixth picture (the rail's menu only). */
  mine?: GridSpec; onChange: (spec: GridSpec) => void;
  /** A preset picture was pressed (the rail drops it at once; a grid's card changes the grid). */
  onPreset: (spec: GridSpec) => void;
  children?: ReactNode; open?: boolean;
}) {
  const [, setReady] = useState(0);
  useEffect(() => { if (!graphCore()) void loadGraphCore().then(() => setReady(n => n + 1)); }, []);
  const core = graphCore();
  const presets = mine ? [...GRID_PRESETS, { id: "mine", name: "My default", spec: mine }] : GRID_PRESETS;
  const set = (patch: Partial<GridSpec>) => { const next = gridSpecFrom({ ...spec, ...patch }); if (next) onChange(next); };
  const field = (label: string, lo: "xMin" | "yMin", hi: "xMax" | "yMax") => <div className="qb-pen-row" role="group" aria-label={label} style={{ display: "grid", gridTemplateColumns: "1fr 64px 64px", gap: 6, alignItems: "center" }}>
    <span>{label}</span>
    {([lo, hi] as const).map(k => <input key={`${k}${spec[k]}`} type="number" inputMode="decimal" step={spec.step} aria-label={`${label} ${k.endsWith("Min") ? "from" : "to"}`} defaultValue={spec[k]}
      onBlur={(e) => { const v = Number(e.currentTarget.value); if (e.currentTarget.value.trim() && Number.isFinite(v)) set({ [k]: v }); else e.currentTarget.value = String(spec[k]); }}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} style={{ width: "100%", minHeight: 32, font: "inherit" }}/>)}
  </div>;
  return <>
    <div role="group" aria-label="Grid presets" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4 }}>
      {presets.map(p => <button key={p.id} type="button" className="qb-button" aria-pressed={sameSpec(p.spec, spec)} title={p.name} onClick={() => onPreset(p.spec)}
        style={{ display: "grid", justifyItems: "center", gap: 2, minWidth: 0, padding: 4, height: "auto", fontSize: 11, lineHeight: 1.2, whiteSpace: "normal", textAlign: "center" }}>
        {core ? <img src={gridImage(core, p.spec)} alt="" width={52} height={52} style={{ objectFit: "contain" }}/> : <span style={{ height: 52 }}/>}{p.name}
      </button>)}
    </div>
    <details open={open} style={{ marginTop: 6 }}>
      <summary className="qb-pen-label" style={{ cursor: "pointer" }}>More settings</summary>
      {field("x-axis", "xMin", "xMax")}
      {field("y-axis", "yMin", "yMax")}
      <label className="qb-pen-row" style={{ display: "grid", gridTemplateColumns: "1fr 150px", gap: 6, alignItems: "center" }}>Each square is worth
        <select value={spec.step} onChange={(e) => set({ step: Number(e.currentTarget.value), xMin: spec.xMin / spec.step * Number(e.currentTarget.value), xMax: spec.xMax / spec.step * Number(e.currentTarget.value), yMin: spec.yMin / spec.step * Number(e.currentTarget.value), yMax: spec.yMax / spec.step * Number(e.currentTarget.value) })}>
          {GRID_STEPS.map(s => <option key={s} value={s}>{s}</option>)}
        </select></label>
      <label className="qb-pen-row" style={{ display: "grid", gridTemplateColumns: "1fr 150px", gap: 6, alignItems: "center" }}>Squares
        <select value={spec.grid} onChange={(e) => set({ grid: e.currentTarget.value as GridSpec["grid"] })}>
          <option value="1cm">1 cm</option><option value="5mm">5 mm</option><option value="2mm">2 mm</option>{spec.axes && <option value="none">None (sketch)</option>}
        </select></label>
      <label className="qb-pen-row" style={{ display: "grid", gridTemplateColumns: "1fr 150px", gap: 6, alignItems: "center" }}>Axes
        <select value={spec.axes ? "yes" : "no"} onChange={(e) => set({ axes: e.currentTarget.value === "yes" })}>
          <option value="yes">x and y axes</option><option value="no">None (plain squares)</option>
        </select></label>
      {spec.axes && <label className="qb-pen-row" style={{ display: "grid", gridTemplateColumns: "1fr 150px", gap: 6, alignItems: "center" }}>Origin
        <select value={spec.origin} onChange={(e) => set({ origin: e.currentTarget.value as GridSpec["origin"] })}>
          <option value="O">O (exam style)</option><option value="0">0</option>
        </select></label>}
    </details>
    {children}
  </>;
}
