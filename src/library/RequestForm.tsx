import { useState } from "react";
import { sendLessonRequest } from "./model";

const CODE_KEY = "mathsdock.teacherCode";
const savedCode = () => { try { return localStorage.getItem(CODE_KEY) ?? ""; } catch { return ""; } };
const saveCode = (code: string) => { try { localStorage.setItem(CODE_KEY, code); } catch { /* Only a convenience. */ } };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const TEACHER_CODE = /^[A-Za-z]{2,4}$/;

/**
 * Asks for lessons not made yet to be built (Tim, 1 Dec 2026). The lessons are ticked on the unit's rows; this form
 * names the teacher they are for by their code (remembered on this computer), and optionally the class, the date
 * and a note. The request goes straight into tonight's build queue; the run builds each lesson new from the scheme.
 */
export default function RequestForm({ year, unit, picked, onSent, onPartly, onCancel }: {
  year: number; unit: string; picked: string[]; onSent: (done: string[], words: string) => void; onPartly: (done: string[]) => void; onCancel: () => void;
}) {
  const [code, setCode] = useState(savedCode);
  const [className, setClassName] = useState("");
  const [needed, setNeeded] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const by = code.trim().toUpperCase();
  const n = picked.length;
  const ready = n > 0 && TEACHER_CODE.test(by);
  async function send() {
    setBusy(true); setError("");
    try {
      const done = await sendLessonRequest({ year, unit, lessons: picked, by, ...(className.trim() ? { className: className.trim() } : {}), ...(needed ? { needed } : {}), ...(text.trim() ? { text: text.trim() } : {}) });
      saveCode(by);
      onSent(done, `Requested ${done.length} lesson${done.length === 1 ? "" : "s"} for ${by}. ${done.length === 1 ? "It is" : "They are"} in tonight's build queue.`);
    } catch (e) {
      // Lessons already requested leave the ticks, so trying again sends only the rest.
      const done = (e as { done?: string[] }).done ?? [];
      if (done.length) { saveCode(by); onPartly(done); }
      setError((e as Error).message); setBusy(false);
    }
  }
  return (
    <div className="library-adapt library-request" role="group" aria-label="Request new lessons">
      <p className="library-adapt-label">Request new lessons · Year {year} · {n ? picked.join(", ") : "tick the lessons below"}</p>
      <div className="library-adapt-row">
        <label><span>Teacher code (who it's for)</span><input type="text" className="library-code" value={code} maxLength={4} autoFocus={!code} placeholder="AMA" autoCapitalize="characters" spellCheck={false} onChange={(e) => setCode(e.target.value.replace(/[^A-Za-z]/g, ""))} /></label>
        <label><span>Class <small>(optional)</small></span><input type="text" value={className} maxLength={12} placeholder="7X2" onChange={(e) => setClassName(e.target.value)} /></label>
        <label><span>Needed by <small>(optional)</small></span><input type="date" value={needed} min={today()} onChange={(e) => setNeeded(e.target.value)} /></label>
      </div>
      <p className="library-hint">Two to four letters. It is remembered on this computer.</p>
      <label className="library-say">
        <span>Anything it must include <small>(optional)</small></span>
        <textarea rows={2} value={text} maxLength={2000} placeholder="Leave blank to build from the scheme objective." onChange={(e) => setText(e.target.value)} />
      </label>
      <p className="library-request-note">Built new from the scheme objective, to the booklet standard. {n === 1 ? "It goes" : "They go"} straight into <b>tonight's build queue</b>; at 10 PM Tim is asked whether to run it. Each lesson comes back here amber, waiting for a check.</p>
      <div className="library-actions">
        <button type="button" className="primary" disabled={busy || !ready} onClick={() => void send()}>{busy ? "Sending…" : n ? `Request ${n} lesson${n === 1 ? "" : "s"}` : "Request lessons"}</button>
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
      {error && <p className="library-status" role="alert">{error}</p>}
    </div>
  );
}
