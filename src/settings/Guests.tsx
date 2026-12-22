/**
 * Settings > Guests (Tim, 9 Dec 2026): only the site admins see it. A guest teacher from another school can use the
 * tools and the Resource library until their last day, never the exam papers. Guests end by themselves after their last
 * day; "End now" ends one at once and signs them out. Each change can be undone.
 */
import { useEffect, useState } from "react";
import { Undo2 } from "lucide-react";
import { Row } from "./SettingsParts";
import { accessWords, dayName, endGuest, loadGuests, saveGuest, type Guest, type GuestAnswer, type GuestList } from "./guests";

type Undo = { words: string; run: (list: GuestList) => Promise<GuestAnswer> };

export function GuestsSection() {
  const [list, setList] = useState<GuestList | null>(null);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [until, setUntil] = useState("");
  const [note, setNote] = useState("");
  const [papers, setPapers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [done, setDone] = useState("");

  useEffect(() => {
    let live = true;
    void loadGuests().then((a) => { if (!live) return; if (a.ok) { setList(a.list); setUntil(a.list.defaultUntil); } else setError(a.error); });
    return () => { live = false; };
  }, []);

  async function run(step: () => Promise<GuestAnswer>, words: string, undoStep: Undo | null) {
    setBusy(true); setError(""); setDone("");
    const a = await step();
    // Someone else changed the list: read it again and show it, without retrying the change.
    if (!a.ok && a.stale) { const fresh = await loadGuests(); if (fresh.ok) setList(fresh.list); }
    setBusy(false);
    if (!a.ok) { setError(a.error); return false; }
    setList(a.list); setDone(words); setUndo(undoStep);
    return true;
  }

  async function add() {
    if (!list) return;
    const typed = email.trim().toLowerCase();
    const before = list.guests.find((g) => g.email === typed);
    const ok = await run(() => saveGuest({ email: typed, until, note: note.trim(), ...(papers ? { papers: true } : {}) }, list.version),
      before ? `${typed} can now sign in until ${dayName(until)}.` : `Added ${typed} until ${dayName(until)}.`,
      { words: before ? `changing ${typed}` : `adding ${typed}`, run: (l) => before ? saveGuest({ email: before.email, until: before.until, note: before.note ?? "", ...(before.papers ? { papers: true } : {}) }, l.version) : endGuest(typed, l.version, fetch, true) });
    if (ok) { setEmail(""); setNote(""); setPapers(false); setUntil(list.defaultUntil); }
  }
  const end = (g: Guest) => list && run(() => endGuest(g.email, list.version), `${g.email} can no longer sign in.`,
    // Undo gives the guest back the same last day, unless it has passed.
    g.until >= list.today ? { words: `ending ${g.email}`, run: (l) => saveGuest(g, l.version) } : null);
  const back = () => list && undo && run(() => undo.run(list), `Undone: ${undo.words}.`, null);

  return (
    <section className="settings-card" aria-labelledby="settings-guests">
      <h2 id="settings-guests">Guests</h2>
      <p className="settings-intro">Teachers from other schools can use the Diagram builder, Live tools, the Worksheet, Starter and Booklet builders, and the Resource library (to view, download and Present) until their last day. They see the GCSE Question bank, Paper builder and Assessment follow-up only if you tick Exam papers, never see A level questions, and never send feedback or requests or see colleagues’ classes. Only you see this section.</p>
      {list === null ? <p className="settings-value">{error || "Loading…"}</p> : <>
        <p className="settings-note">{accessWords(list.access)}</p>
        {list.guests.length ? (
          <ul className="settings-up-to">
            {list.guests.map((g) => (
              <li key={g.email}>
                <span><b>{g.email}</b>{g.note ? ` · ${g.note}` : ""} · until {dayName(g.until)}{g.papers ? " · sees exam papers" : ""}</span>
                <button type="button" disabled={busy} onClick={() => { setEmail(g.email); setUntil(g.until); setNote(g.note ?? ""); setPapers(!!g.papers); }}>Change</button>
                <button type="button" disabled={busy} onClick={() => void end(g)}>End now</button>
              </li>
            ))}
          </ul>
        ) : <p className="settings-value">No guests.</p>}
        <Row label="Email" htmlFor="settings-guest-email">
          <input id="settings-guest-email" type="email" value={email} maxLength={200} autoComplete="off" onChange={(e) => setEmail(e.target.value)} />
        </Row>
        <Row label="Last day" htmlFor="settings-guest-until" note="They can sign in up to the end of this day. Up to a year ahead.">
          <input id="settings-guest-until" type="date" value={until} min={list.today} max={list.latestUntil} onChange={(e) => setUntil(e.target.value)} />
        </Row>
        <Row label="Note" htmlFor="settings-guest-note" note="Optional, for you: such as their school.">
          <input id="settings-guest-note" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} />
        </Row>
        <Row label="Exam papers" note="Only for a teacher at another Edexcel school. Feedback, requests and colleagues' classes stay school-only.">
          <label className="settings-share"><input type="checkbox" checked={papers} onChange={(e) => setPapers(e.target.checked)} />Can use the GCSE Question bank, Paper builder and Assessment follow-up (A level questions stay school-only)</label>
        </Row>
        <p className="settings-add"><button type="button" disabled={busy || !email.trim() || !until} onClick={() => void add()}>{list.guests.some((g) => g.email === email.trim().toLowerCase()) ? "Save changes" : "Add guest"}</button></p>
        {error && <p className="settings-error" role="alert">{error}</p>}
        <p className="settings-save">
          <span role="status">{done}</span>
          {undo && <button type="button" className="settings-undo" disabled={busy} onClick={() => void back()}><Undo2 size={15} aria-hidden="true" />Undo {undo.words}</button>}
        </p>
        {list.ended.length > 0 && <>
          <h3>Ended</h3>
          <ul className="settings-up-to">{list.ended.map((g) => <li key={g.email}><span>{g.email}{g.note ? ` · ${g.note}` : ""} · last day {dayName(g.until)}</span></li>)}</ul>
        </>}
      </>}
    </section>
  );
}
