import { useEffect, useState, type ReactNode } from "react";
import { drawable, GRID_STEPS, gridSpecFrom, kindDef, loadMathsCore, mathsCore, objectImage, sameThing, type Field, type FieldValue, type GridSpec, type Thing } from "./mathsObjects";

const row = { display: "grid", gridTemplateColumns: "1fr 150px", gap: 6, alignItems: "center" } as const;

/**
 * A maths object's settings (Tim, 19-20 Dec 2026): its presets as pictures and the teacher's own default, then More
 * settings. The rail shows it before an object goes down (Drop this); an object's card shows it to change that object
 * in place. Styled with the pen pop-up's classes.
 */
export function ObjectOptions({ thing, mine, onChange, onPreset, children, open }: {
  thing: Thing;
  /** The teacher's own default, shown as a last picture (the rail's menu only). */
  mine?: Thing; onChange: (thing: Thing) => void;
  /** A preset picture was pressed (the rail drops it at once; a card changes the object). */
  onPreset: (thing: Thing) => void;
  children?: ReactNode; open?: boolean;
}) {
  const [, setReady] = useState(0);
  useEffect(() => { if (!mathsCore()) void loadMathsCore().then(() => setReady(n => n + 1)); }, []);
  const core = mathsCore(), def = kindDef(thing.kind);
  const presets: { id: string; name: string; thing: Thing }[] = [...def.presets.map(p => ({ id: p.id, name: p.name, thing: { kind: thing.kind, spec: p.spec } as Thing })), ...(mine ? [{ id: "mine", name: "My default", thing: mine }] : [])];
  return <>
    <div role="group" aria-label={`${def.name} presets`} style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4 }}>
      {presets.map(p => { const src = core && objectImage(core, p.thing); return <button key={p.id} type="button" className="qb-button" aria-pressed={sameThing(p.thing, thing)} title={p.name} onClick={() => onPreset(p.thing)}
        style={{ display: "grid", justifyItems: "center", gap: 2, minWidth: 0, padding: 4, height: "auto", fontSize: 11, lineHeight: 1.2, whiteSpace: "normal", textAlign: "center" }}>
        {src ? <img src={src} alt="" width={52} height={52} style={{ objectFit: "contain" }}/> : <span style={{ height: 52 }}/>}{p.name}
      </button>; })}
    </div>
    <details open={open} style={{ marginTop: 6 }}>
      <summary className="qb-pen-label" style={{ cursor: "pointer" }}>More settings</summary>
      {thing.kind === "grid" ? <GridFields spec={thing.spec} onChange={(spec) => onChange({ kind: "grid", spec })}/> : <Fields thing={thing} fields={def.fields ?? []} onChange={onChange}/>}
    </details>
    {children}
  </>;
}

/** A kind's own few settings: numbers commit on Enter or leaving the box (an unsound value goes back), choices at once. */
function Fields({ thing, fields, onChange }: { thing: Thing; fields: readonly Field[]; onChange: (thing: Thing) => void }) {
  const spec = thing.spec as unknown as Record<string, FieldValue>;
  const set = (key: string, value: FieldValue) => { const next = drawable(thing.kind, { ...spec, [key]: value }); if (next) onChange(next); return !!next; };
  return <>{fields.map(field => field.type === "number"
    ? <label key={field.key} className="qb-pen-row" style={row}>{field.label}
        <input key={`${field.key}${String(spec[field.key])}`} type="number" inputMode="decimal" min={field.min} max={field.max} step={field.step ?? "any"} defaultValue={String(spec[field.key])}
          onBlur={(e) => { const v = Number(e.currentTarget.value); if (!(e.currentTarget.value.trim() && Number.isFinite(v) && set(field.key, v))) e.currentTarget.value = String(spec[field.key]); }}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} style={{ width: "100%", minHeight: 32, font: "inherit" }}/></label>
    : <label key={field.key} className="qb-pen-row" style={row}>{field.label}
        <select value={String(spec[field.key])} onChange={(e) => { const chosen = field.options.find(([v]) => String(v) === e.currentTarget.value); if (chosen) set(field.key, chosen[0]); }}>
          {field.options.map(([v, name]) => <option key={String(v)} value={String(v)} disabled={!drawable(thing.kind, { ...spec, [field.key]: v })}>{name}</option>)}
        </select></label>)}</>;
}

/** The coordinate grid's settings: the Diagram Builder's graph choices (range, scale, squares, axes, origin). */
function GridFields({ spec, onChange }: { spec: GridSpec; onChange: (spec: GridSpec) => void }) {
  const set = (patch: Partial<GridSpec>) => { const next = gridSpecFrom({ ...spec, ...patch }); if (next) onChange(next); };
  const field = (label: string, lo: "xMin" | "yMin", hi: "xMax" | "yMax") => <div className="qb-pen-row" role="group" aria-label={label} style={{ display: "grid", gridTemplateColumns: "1fr 64px 64px", gap: 6, alignItems: "center" }}>
    <span>{label}</span>
    {([lo, hi] as const).map(k => <input key={`${k}${spec[k]}`} type="number" inputMode="decimal" step={spec.step} aria-label={`${label} ${k.endsWith("Min") ? "from" : "to"}`} defaultValue={spec[k]}
      onBlur={(e) => { const v = Number(e.currentTarget.value); if (e.currentTarget.value.trim() && Number.isFinite(v)) set({ [k]: v }); else e.currentTarget.value = String(spec[k]); }}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} style={{ width: "100%", minHeight: 32, font: "inherit" }}/>)}
  </div>;
  return <>
      {field("x-axis", "xMin", "xMax")}
      {field("y-axis", "yMin", "yMax")}
      <label className="qb-pen-row" style={row}>Each square is worth
        <select value={spec.step} onChange={(e) => set({ step: Number(e.currentTarget.value), xMin: spec.xMin / spec.step * Number(e.currentTarget.value), xMax: spec.xMax / spec.step * Number(e.currentTarget.value), yMin: spec.yMin / spec.step * Number(e.currentTarget.value), yMax: spec.yMax / spec.step * Number(e.currentTarget.value) })}>
          {GRID_STEPS.map(s => <option key={s} value={s}>{s}</option>)}
        </select></label>
      <label className="qb-pen-row" style={row}>Squares
        <select value={spec.grid} onChange={(e) => set({ grid: e.currentTarget.value as GridSpec["grid"] })}>
          <option value="1cm">1 cm</option><option value="5mm">5 mm</option><option value="2mm">2 mm</option>{spec.axes && <option value="none">None (sketch)</option>}
        </select></label>
      <label className="qb-pen-row" style={row}>Axes
        <select value={spec.axes ? "yes" : "no"} onChange={(e) => set({ axes: e.currentTarget.value === "yes" })}>
          <option value="yes">x and y axes</option><option value="no">None (plain squares)</option>
        </select></label>
      {spec.axes && <label className="qb-pen-row" style={row}>Origin
        <select value={spec.origin} onChange={(e) => set({ origin: e.currentTarget.value as GridSpec["origin"] })}>
          <option value="O">O (exam style)</option><option value="0">0</option>
        </select></label>}
  </>;
}
