import { useEffect, useMemo, useRef, useState } from "react";
import "./scheme-unit-picker.css";
import { formatCount } from "./format";
import { TERM_NAMES, unitSummary, type SchemeUnit } from "./schemeSearch";

/**
 * Choose scheme units by term: Years 7 to 10 by term and Year 11 as one block, so at most 13 ticks. A term's tick
 * switches all its units on or off; each unit then switches on its own. Nothing changes until Show questions, and
 * the choice is for this search only (it goes in the address, never into a saved class setting).
 */
export function SchemeUnitPicker({open, units, chosen, anyTaught, count, onApply, onClose}: {
  open: boolean; units: SchemeUnit[]; chosen: string[]; anyTaught: boolean;
  /** How many questions the choice would show with the page's other filters. */
  count: (chosen: ReadonlySet<string>, anyTaught: boolean) => number;
  onApply: (chosen: string[], anyTaught: boolean) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [on, setOn] = useState<Set<string>>(() => new Set(chosen)), [any, setAny] = useState(anyTaught);
  useEffect(() => {
    const d = dialog.current; if (!d) return;
    if (open && !d.open) { setOn(new Set(chosen)); setAny(anyTaught); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open, chosen, anyTaught]);
  const blocks = useMemo(() => [...new Set(units.map(u => u.year))].map(year => ({year, terms: [...new Set(units.filter(u => u.year === year).map(u => u.term))].map(term => ({term, units: units.filter(u => u.year === year && u.term === term)}))})), [units]);
  const total = useMemo(() => open ? count(on, any) : 0, [open, count, on, any]);
  const toggle = (codes: string[], value: boolean) => setOn(previous => { const next = new Set(previous); codes.forEach(code => value ? next.add(code) : next.delete(code)); return next; });
  return <dialog ref={dialog} className="qb-units-dialog" aria-labelledby="qb-units-title" onClose={onClose} onCancel={onClose}>
    <form method="dialog" onSubmit={e => { e.preventDefault(); onApply(units.filter(u => on.has(u.code)).map(u => u.code), any); }}>
      <div className="qb-units-bar">
        <h2 id="qb-units-title">Choose terms and units</h2>
        <span aria-live="polite"><span className="qb-units-count">{formatCount(total)}</span> question{total === 1 ? "" : "s"}</span>
        <span className="qb-units-summary">{unitSummary(units, on) || "Nothing chosen yet. Tick a term to start."}</span>
        <label><input type="checkbox" checked={!any} onChange={e => setAny(!e.target.checked)}/> Only what's been taught</label>
        <div className="qb-units-actions">
          <button type="button" className="qb-button" onClick={() => setOn(new Set())}>Clear</button>
          <button type="button" className="qb-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="qb-button qb-primary">Show questions</button>
        </div>
      </div>
      {blocks.map(({year, terms}) => <div key={year} className="qb-units-year"><b>Y{year}</b><div className={`qb-units-terms${terms.length === 1 ? " one" : ""}`}>
        {terms.map(({term, units: termUnits}) => {
          const codes = termUnits.map(u => u.code), n = codes.filter(code => on.has(code)).length, name = year >= 11 ? `Year ${year}` : TERM_NAMES[term], id = `qb-term-${year}-${term}`;
          return <section key={term} role="group" aria-label={year >= 11 ? `Year ${year}` : `Year ${year} ${name.toLowerCase()}`} className={`qb-units-term${n ? " active" : ""}`}>
            <div className="qb-units-term-head"><label htmlFor={id}><input id={id} type="checkbox" checked={n === codes.length} ref={el => { if (el) el.indeterminate = n > 0 && n < codes.length; }} onChange={() => toggle(codes, n < codes.length)} aria-label={year >= 11 ? `All Year ${year} units` : `Year ${year} ${name.toLowerCase()}`}/>{name}</label><span>{n} of {codes.length} unit{codes.length === 1 ? "" : "s"}</span></div>
            <div className="qb-units-list">{termUnits.map(u => <button key={u.code} type="button" className="qb-unit" aria-pressed={on.has(u.code)} title={u.title} onClick={() => toggle([u.code], !on.has(u.code))}><i aria-hidden="true">{on.has(u.code) ? "✓" : ""}</i><b>{u.code}</b><span>{u.title}</span></button>)}</div>
          </section>;
        })}
      </div></div>)}
    </form>
  </dialog>;
}
