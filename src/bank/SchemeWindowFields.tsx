import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { normalizeSchemeCode, SCHEME_CODE } from "./schemeCodes";
import type { SchemeWindow, WindowBounds } from "./schemeSearch";

/**
 * The Filters panel's From and Up to boxes: any scheme unit or objective, set for this search only (it is kept in the
 * address, never remembered for a class). A box keeps what the teacher typed, with a specific error, until it is valid.
 */
export function SchemeWindowFields({window, errors, objectives, onChange, onFocus}: {
  window: SchemeWindow; errors?: WindowBounds["errors"]; objectives?: Record<string, {text: string}>;
  onChange: (next: SchemeWindow) => void; onFocus: () => void;
}) {
  const id = useId();
  return <>
    <WindowBox id={`${id}-from`} list={`${id}-codes`} label="From" hint="e.g. A5.01" value={window.from} error={errors?.from} onCommit={from => onChange({...window, from})} onFocus={onFocus}/>
    <WindowBox id={`${id}-upto`} list={`${id}-codes`} label="Up to" hint="e.g. A7.03" value={window.upTo} error={errors?.upTo} onCommit={upTo => onChange({...window, upTo})} onFocus={onFocus}/>
    {objectives && <datalist id={`${id}-codes`}>{Object.entries(objectives).map(([code, o]) => <option key={code} value={code}>{o.text}</option>)}</datalist>}
  </>;
}

function WindowBox({id, list, label, hint, value, error, onCommit, onFocus}: {
  id: string; list: string; label: string; hint: string; value?: string; error?: string; onCommit: (code: string | undefined) => void; onFocus: () => void;
}) {
  const [text, setText] = useState(value ?? ""), [typed, setTyped] = useState("");
  useEffect(() => { setText(value ?? ""); setTyped(""); }, [value]);
  const commit = () => {
    const code = normalizeSchemeCode(text);
    if (!code) { setTyped(""); if (value) onCommit(undefined); return; }
    if (!SCHEME_CODE.test(code)) { setTyped(`Type a scheme unit or objective, such as ${hint.slice(5)}.`); return; }
    setTyped("");
    if (code !== value) onCommit(code); else setText(code);
  };
  const keys = (event: KeyboardEvent) => { if (event.key === "Enter") { event.preventDefault(); commit(); } };
  const message = typed || (text === (value ?? "") ? error : "");
  return <div className="qb-window-field"><label htmlFor={id}>{label}</label><input id={id} list={list} type="text" inputMode="text" autoComplete="off" spellCheck={false} placeholder={hint} value={text}
    aria-invalid={message ? true : undefined} aria-describedby={message ? `${id}-error` : undefined}
    onFocus={onFocus} onChange={e => setText(e.target.value)} onBlur={commit} onKeyDown={keys}/>
    {message && <span id={`${id}-error`} className="qb-field-error">{message}</span>}</div>;
}
