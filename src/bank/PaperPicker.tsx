import { useEffect, useMemo, useState, type FormEvent } from "react";
import { bankPapers, type BankCatalogue, type BankListQuestion } from "./model";

/** "Practice set 18, Paper 2F/3F" offers "Paper 2F/3F" once its set is chosen; "Problem-solving set 2, Higher" offers "Higher". */
const paperShortTitle = (title = ""): string => title.replace(/^.*,\s*/, "");

const PAPER_NAMES: Record<string, string> = {"1": "Paper 1 (non-calculator)", "2": "Paper 2 (calculator)", "3": "Paper 3 (calculator)"};

/** Series, paper and tier: opens one paper whole, in paper order. */
export function PaperPicker({catalogue, current, onOpen, label = "Open a paper", action = "Open"}: {catalogue?: BankCatalogue<BankListQuestion>; current?: string; onOpen: (paperId: string) => void; label?: string; action?: string}) {
  const papers = useMemo(() => catalogue ? bankPapers(catalogue) : [], [catalogue]);
  const sets = useMemo(() => [...new Set(papers.map(p => p.set))], [papers]);
  const [set, setSet] = useState(""), [paper, setPaper] = useState("1"), [tier, setTier] = useState<"F" | "H">("H");
  // ELC and practice papers are chosen by title within their set (a problem-solving set has no paper number).
  const [elcId, setElcId] = useState("");
  // The picker shows the open paper, so the teacher can step to its other tier or number.
  // Leaving a paper clears the series, so the picker does not look as if a paper were still open.
  const [shown, setShown] = useState<string | undefined>(undefined);
  useEffect(() => {
    const open = papers.find(p => p.id === current);
    if (open) {setSet(open.set); setPaper(open.paper); setTier(open.tier === "H" ? "H" : "F"); if (open.elc || open.practice) setElcId(open.id); setShown(open.id);}
    else if (shown && !current) {setSet(""); setShown(undefined);}
  }, [papers, current, shown]);
  const elcPapers = papers.filter(p => (p.elc || p.practice) && p.set === set);
  const chosen = elcPapers.length ? elcPapers.find(p => p.id === elcId) ?? elcPapers[0] : papers.find(p => p.set === set && p.paper === paper && p.tier === tier);
  const group = (mock: boolean, elc = false, practice = false) => sets.filter(s => papers.some(p => p.set === s && p.mock === mock && Boolean(p.elc) === elc && Boolean(p.practice) === practice)).map(s => <option key={s} value={s}>{s}</option>);
  function submit(event: FormEvent) {event.preventDefault(); if (chosen) onOpen(chosen.id);}
  return <form className="qb-paper-picker" aria-label={label} onSubmit={submit}>
    <span>{label}</span>
    <select aria-label="Paper series" value={set} disabled={!papers.length} onChange={e => setSet(e.target.value)}>
      <option value="" disabled>Series…</option>
      <optgroup label="Exam series">{group(false)}</optgroup>
      <optgroup label="Mock sets">{group(true)}</optgroup>
      {papers.some(p => p.practice) && <optgroup label="Practice papers">{group(false, false, true)}</optgroup>}
      {papers.some(p => p.elc) && <optgroup label="Entry Level Certificate">{group(false, true)}</optgroup>}
    </select>
    {elcPapers.length ? <select aria-label={elcPapers[0].practice ? "Practice paper" : "ELC paper"} value={chosen?.id ?? ""} onChange={e => setElcId(e.target.value)}>{elcPapers.map(p => <option key={p.id} value={p.id}>{p.practice ? paperShortTitle(p.title) : p.title}</option>)}</select> : <>
      <select aria-label="Paper number" value={paper} onChange={e => setPaper(e.target.value)}>{["1", "2", "3"].map(n => <option key={n} value={n}>{PAPER_NAMES[n]}</option>)}</select>
      <select aria-label="Paper tier" value={tier} onChange={e => setTier(e.target.value as "F" | "H")}><option value="F">Foundation</option><option value="H">Higher</option></select>
    </>}
    <button className="qb-button" type="submit" disabled={!chosen}>{action}</button>
  </form>;
}
