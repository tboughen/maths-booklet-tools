import { useState } from "react";
import { ADAPT_CLASS_MAX, ADAPT_NAME_MAX, ADAPT_TEXT_MAX, adaptKinds, adaptName, kindOf, lessonFormats, sendAdaptRequest, type AdaptAsked, type AdaptAudience, type AdaptKind } from "./adapt";

/**
 * Adapt (Tim, 28 Nov and 1 Dec): asks for a series of one lesson, or a whole unit: easier, harder or a different
 * approach, for everyone teaching the unit or for one class, saying what should change. It can join a series the unit
 * already has, or start a new one with the teacher's own name ("Foundation") or one made from kind and class. Only
 * the 8-side format can be chosen yet; the others show greyed. The request goes straight into tonight's queue, which
 * Tim triages; the booklet arrives beside Main as waiting.
 */
export default function AdaptForm({ year, unit, lesson, title, existing, current, kinds, onSent, onCancel }: {
  year: number; unit: string; lesson: string | null; title: string; existing: string[]; current: string;
  kinds: Record<string, AdaptKind | undefined>; onSent: (asked: AdaptAsked, words: string) => void; onCancel: () => void;
}) {
  const [target, setTarget] = useState(existing.includes(current) ? current : "");
  const [kind, setKind] = useState<AdaptKind>("easier");
  const [audience, setAudience] = useState<AdaptAudience>("everyone");
  const [className, setClassName] = useState("");
  const [own, setOwn] = useState("");
  const [text, setText] = useState("");
  const [ourTurns, setOurTurns] = useState<1 | 2 | 3>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const group = audience === "class" ? className : "";
  const name = target || adaptName(kind, group, own);
  const needsClass = !target && audience === "class" && !className.trim();
  // A new series may not reuse Main or a series the unit already has: that one is chosen under "Add to" instead.
  const clash = !target && [...existing, "Main"].find((v) => v.toLowerCase() === name.toLowerCase());
  const sentKind = target ? kindOf(target, kinds[target]) : kind;
  const id = `adapt-${lesson ?? unit}`;
  async function send() {
    setBusy(true); setError("");
    try {
      const { number } = await sendAdaptRequest({ year, unit, lesson, kind: sentKind, name, text: text.trim(), format: "lesson-8", ...(target ? {} : { audience }), ...(ourTurns > 1 ? { ourTurns: ourTurns as 2 | 3 } : {}) });
      onSent({ number: number ?? 0, when: new Date().toISOString(), year, unit, lesson, kind: sentKind, name, who: "You", mine: true }, `In tonight's queue. ${lesson ?? `The whole of ${unit}`} arrives under “${name}” as waiting.`);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return (
    <div className="library-adapt" role="group" aria-label={`Adapt ${lesson ?? `the whole of ${unit}`}`}>
      <p className="library-adapt-label">Adapt {lesson ? `${lesson} ${title}` : `the whole of ${unit} ${title}`}</p>
      {existing.length > 0 && (
        <fieldset>
          <legend>Add to</legend>
          {existing.map((v) => <label key={v}><input type="radio" name={`${id}-to`} checked={target === v} onChange={() => setTarget(v)} />{v}</label>)}
          <label><input type="radio" name={`${id}-to`} checked={!target} onChange={() => setTarget("")} />A new series</label>
        </fieldset>
      )}
      {!target && (
        <>
          <fieldset>
            <legend>Why?</legend>
            {(Object.keys(adaptKinds) as AdaptKind[]).map((k) => <label key={k}><input type="radio" name={`${id}-kind`} checked={kind === k} onChange={() => setKind(k)} />{adaptKinds[k]}</label>)}
          </fieldset>
          <fieldset>
            <legend>Who is it for?</legend>
            <label><input type="radio" name={`${id}-who`} checked={audience === "everyone"} onChange={() => setAudience("everyone")} />Everyone teaching {unit}</label>
            <label><input type="radio" name={`${id}-who`} checked={audience === "class"} onChange={() => setAudience("class")} />One class</label>
          </fieldset>
          <div className="library-adapt-row">
            {audience === "class" && <label><span>Which class?</span><input type="text" required aria-required="true" value={className} maxLength={ADAPT_CLASS_MAX} placeholder="9X" onChange={(e) => setClassName(e.target.value)} /></label>}
            <label><span>Name <small>(optional)</small></span><input type="text" value={own} maxLength={ADAPT_NAME_MAX} placeholder={kind === "easier" ? "Foundation" : kind === "harder" ? "Extra challenge" : "Bar models first"} onChange={(e) => setOwn(e.target.value)} /></label>
          </div>
          <p className="library-hint">{clash ? `“${clash}” is already a series of this unit: choose it under Add to, or give a different name.` : needsClass ? "Enter the class to send." : `It will sit beside Main as “${name}”.`}</p>
          <fieldset>
            <legend>Format</legend>
            {lessonFormats.map((f) => <label key={f.id} className={f.available ? undefined : "is-off"}><input type="radio" name={`${id}-format`} checked={f.id === "lesson-8"} disabled={!f.available} readOnly />{f.name} · {f.sides} sides <small>({f.note}{f.available ? "" : ", not yet"})</small></label>)}
          </fieldset>
        </>
      )}
      <label className="library-say">
        <span>What should change?</span>
        <textarea rows={3} value={text} maxLength={ADAPT_TEXT_MAX} autoFocus placeholder="For example: more whole-number questions first, no fraction gradients, scaled axes in stage 2." onChange={(e) => setText(e.target.value)} />
      </label>
      <fieldset>
        <legend>We dos (our turns) in each stage</legend>
        {([1, 2, 3] as const).map((n) => <label key={n}><input type="radio" name={`${id}-turns`} checked={ourTurns === n} onChange={() => setOurTurns(n)} />{n === 1 ? "1 (usual)" : `${n}: more modelling`}</label>)}
      </fieldset>
      <div className="library-actions">
        <button type="button" className="primary" disabled={busy || !text.trim() || needsClass || !!clash} onClick={() => void send()}>{busy ? "Sending…" : "Send request"}</button>
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
      <p className="library-hint">It goes into tonight's queue and arrives here as waiting.</p>
      {error && <p className="library-status" role="alert">{error}</p>}
    </div>
  );
}
