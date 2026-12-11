import { useRef, useState } from "react";
import { Lightbulb } from "lucide-react";
import { IDEA_TEXT_MAX, sendIdea } from "../library/ideas";
import { comparison, engine, lanes, stepName, type Lane, type Step } from "./howItWorks";

const kindWords: Record<Step["kind"], string> = { step: "", tim: "Tim decides", check: "Automatic check, must pass" };

/** How MathsDock works: the four ways work reaches the library, each step open to an improvement idea. */
export function HowItWorks() {
  return (
    <section className="how" aria-labelledby="how-title">
      <h2 id="how-title">How MathsDock works</h2>
      <p className="how-lede">How a request becomes a booklet, which checks it passes, and how Cover is different. Spotted a step that could be better? Press <b>Suggest an improvement</b> under it: your idea goes to the Noticeboard's Ideas column with the step named, for Tim to answer.</p>
      <ul className="how-key" aria-label="Key">
        <li><span className="how-swatch is-tim" aria-hidden="true" />Tim decides</li>
        <li><span className="how-swatch is-check" aria-hidden="true" />Automatic check, must pass</li>
        <li><span className="how-swatch" aria-hidden="true" />A step</li>
      </ul>
      {lanes.map((lane) => <LaneView key={lane.id} lane={lane} />)}
      <section className="how-engine" aria-labelledby="how-engine-title">
        <h3 id="how-engine-title">The question engine</h3>
        <p className="how-summary">{engine.summary}</p>
        <dl>{engine.uses.map((u) => <div key={u.id}><dt>{u.title}</dt><dd>{u.text}</dd></div>)}</dl>
      </section>
      <h3 className="how-table-title">Side by side</h3>
      <div className="how-table-wrap">
        <table className="how-table">
          <thead><tr><td />{lanes.map((l) => <th key={l.id} scope="col" className={`is-${l.id}`}>{l.title}</th>)}</tr></thead>
          <tbody>{comparison.map((row) => <tr key={row.label}><th scope="row">{row.label}</th>{lanes.map((l) => <td key={l.id} data-label={l.title}>{row.values[l.id]}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

function LaneView({ lane }: { lane: Lane }) {
  const [step, setStep] = useState<Step | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  // The Suggest an improvement button that opened the box, so focus can go back to it when the box closes.
  const opener = useRef<HTMLButtonElement | null>(null);
  function close() { setStep(null); setText(""); requestAnimationFrame(() => opener.current?.focus()); }
  async function share() {
    if (!step || !text.trim()) return;
    setBusy(true); setMessage("");
    try {
      await sendIdea({ action: "suggest", tag: "process", step: stepName(lane, step), text });
      setMessage(`Thank you. Your idea about ${step.title} is in the Noticeboard's Ideas column.`);
      close();
    } catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }
  const formId = `how-idea-${lane.id}`;
  return (
    <section className={`how-lane is-${lane.id}`} aria-labelledby={`how-lane-${lane.id}`}>
      <h3 id={`how-lane-${lane.id}`}>{lane.title} <span className="how-colour">{lane.colour}</span></h3>
      <p className="how-summary">{lane.summary}</p>
      <ol className="how-flow">
        {lane.steps.map((s) => (
          <li key={s.id} className={`how-step is-${s.kind}`}>
            <b>{s.title}</b>
            {kindWords[s.kind] && <span className="how-kind">{kindWords[s.kind]}</span>}
            <span>{s.text}</span>
            <button type="button" className="how-suggest" aria-expanded={step?.id === s.id} aria-controls={step?.id === s.id ? formId : undefined} onClick={(e) => {
              opener.current = e.currentTarget;
              // Words typed for one step are never sent under another.
              setText("");
              setStep(step?.id === s.id ? null : s);
              setMessage("");
            }}>
              Suggest an improvement<span className="sr-only"> to {s.title}</span>
            </button>
          </li>
        ))}
      </ol>
      {step && (
        <div className="how-idea" id={formId}>
          <label htmlFor={`${formId}-text`}><Lightbulb size={16} aria-hidden="true" />Your idea about <b>{stepName(lane, step)}</b></label>
          <textarea id={`${formId}-text`} rows={3} maxLength={IDEA_TEXT_MAX} value={text} onChange={(e) => setText(e.target.value)} placeholder="What would make this step better?" autoFocus />
          <span className="how-idea-actions">
            <button type="button" className="how-share" disabled={busy || !text.trim()} onClick={share}>Share idea</button>
            <button type="button" onClick={close}>Cancel</button>
          </span>
        </div>
      )}
      {message && <p className="how-status" role="status">{message}</p>}
      <details className="how-detail"><summary>Show the technical detail</summary><p>{lane.detail}</p></details>
    </section>
  );
}
