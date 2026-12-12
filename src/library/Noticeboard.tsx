/**
 * The Noticeboard (docs/content/RESOURCE-LIBRARY.md, Tim 2 Dec 2026): one button on the library bar opens three columns
 * side by side, stacking on a narrow screen. Inbox: what is for you, then what is waiting across the department, the
 * groups the 10 PM card uses. My requests: lessons and series you asked for, until they are built. Ideas: suggest an
 * idea for the booklets or the library, Me too and reply; editors answer. Ideas never go into the nightly build queue.
 * Colours: orange is yours or new, blue new lessons and requests, purple changes, slate series, navy ideas. Teal is
 * kept for Cover alone.
 */
import { useEffect, useRef, useState } from "react";
import { Lightbulb, X } from "lucide-react";
import { pageHref } from "../site/routes";
import { requestWords, type FeedbackAction, type Library, type Thread } from "./model";
import { adaptKinds, type AdaptAsked } from "./adapt";
import { IDEA_TEXT_MAX, ideaAnswers, ideaTags, pickableIdeaTags, ideaTitle, sendIdea, type Idea, type IdeaAction, type IdeaAnswer, type IdeaTag, type Ideas } from "./ideas";
import { boardGroups, boardItems, day, isMade, isNew, isNewIdea, itemName, myWaiting, seriesName, tonightWords, type Notice, type ShownNotice } from "./notices";

type Props = {
  list: Library; threads: Thread[]; series: AdaptAsked[]; canAct: boolean; act: (a: FeedbackAction) => Promise<string>;
  notices: ShownNotice[]; seen: string; ideas: Ideas | null; ideasError: string; reloadIdeas: () => void;
  openNotice: (n: Notice) => void; dismissNotice: (n: Notice) => void; focusIdea: number | null;
  open: (year: number, unit: string, version?: string, booklet?: string | null) => void; close: () => void;
};

export default function Noticeboard(p: Props) {
  const { list, threads, series, canAct, act, notices, seen, open } = p;
  const [message, setMessage] = useState("");
  const groups = boardGroups(list, threads, series);
  const { asks, changes, units } = groups;
  const made = (t: Thread) => isMade(list, t);
  const newTag = (x: Thread | AdaptAsked) => canAct && isNew(x, seen) && <span className="library-new">New</span>;
  const queue = (t: Thread) => act({ action: "queue", year: t.year, unit: t.unit, version: t.version, lesson: t.lesson, booklet: t.booklet ?? null });
  const waitingChanges = changes.filter((t) => !t.queued);
  async function queueAll() {
    setMessage("Adding to the queue…");
    try { for (const t of waitingChanges) await queue(t); setMessage("All changes are in the queue for tonight."); }
    catch (e) { setMessage((e as Error).message); }
  }
  const lastWord = (t: Thread) => { const c = t.comments.at(-1); return c ? `${c.who}: ${c.text}` : ""; };
  const threadItem = (t: Thread, colour: string, words: string) => (
    <li key={t.number} className={`notice-item ${colour}`}>
      <span className="notice-line"><button type="button" className="notice-link" onClick={() => open(t.year, t.unit, t.version, t.booklet)}>{itemName(list, t)}</button>{newTag(t)}</span>
      {words && <span className="notice-words" title={words}>{words}</span>}
      {canAct && t.kind !== "unit" && <span className="notice-actions">
        {!t.queued && (made(t) || t.newLesson) && <button type="button" className={colour === "is-blue" ? "blue" : "violet"} onClick={() => queue(t).catch((e: Error) => setMessage(e.message))}>Add to queue</button>}
        {t.queued && t.kind === "lesson" && !made(t) && <button type="button" onClick={() => act({ action: "unqueue", year: t.year, unit: t.unit, version: t.version, lesson: t.lesson }).catch((e: Error) => setMessage(e.message))}>Take out of the queue</button>}
      </span>}
    </li>
  );
  const queuedNote = (t: Thread) => (t.queued ? " · queued for tonight" : "");
  const inboxNew = notices.filter((n) => n.state === "new").length + (canAct ? boardItems(groups).filter((x) => isNew(x, seen)).length : 0);
  const department = asks.length + changes.length + series.length + units.length;
  const mine = myWaiting(threads, series);
  const waiting = mine.lessons.length + mine.series.length;

  return (
    <div className="notice-board" role="dialog" aria-label="Noticeboard">
      <div className="notice-board-head"><h2>Noticeboard</h2><button type="button" className="notice-close" onClick={p.close} autoFocus><X size={15} aria-hidden="true" />Close</button></div>
      <div className="notice-columns">
        <section aria-label="Inbox" className="notice-col">
          <h3 className="notice-head is-inbox">Inbox{inboxNew > 0 && <>{" "}<span className="notice-count is-new">{inboxNew} new</span></>}</h3>
          {notices.length > 0 && <ul className="notice-items">{notices.map((n) => (
            <li key={n.key} className={`notice-item is-mine${n.state === "opened" ? " is-opened" : ""}`}>
              <span className="notice-line">
                <button type="button" className="notice-link" onClick={() => p.openNotice(n)}>{n.title}</button>
                {n.state === "new" && <span className="library-new">New</span>}
                <button type="button" className="notice-x" aria-label={`Dismiss ${n.title}`} title="Dismiss" onClick={() => p.dismissNotice(n)}><X size={14} aria-hidden="true" /></button>
              </span>
              <span className="notice-words" title={n.words}>{n.words}</span>
            </li>
          ))}</ul>}
          {!notices.length && !department && <p className="notice-empty">Lessons built for you and replies to your comments appear here</p>}
          {department > 0 && <p className="notice-label">Across the department</p>}
          {asks.length > 0 && <>
            <h4 className="notice-group is-blue">New lessons</h4>
            <ul className="notice-items">{asks.map((t) => threadItem(t, "is-blue", requestWords(t, day) + queuedNote(t)))}</ul>
          </>}
          {changes.length > 0 && <>
            <h4 className="notice-group is-violet">Changes</h4>
            <ul className="notice-items">{changes.map((t) => threadItem(t, "is-violet", [lastWord(t), t.queued && "queued for tonight"].filter(Boolean).join(" · ")))}</ul>
            {canAct && waitingChanges.length >= 2 && <span className="notice-actions"><button type="button" className="violet-fill" onClick={queueAll}>Add all to queue</button></span>}
          </>}
          {series.length > 0 && <>
            <h4 className="notice-group is-slate">Series</h4>
            <ul className="notice-items">{series.map((a) => (
              <li key={a.number} className="notice-item is-slate">
                <span className="notice-line"><button type="button" className="notice-link" onClick={() => open(a.year, a.unit)}>{seriesName(a, list)}</button>{newTag(a)}</span>
                <span className="notice-words">{adaptKinds[a.kind]} · {a.who} · queued for tonight</span>
              </li>
            ))}</ul>
          </>}
          {units.length > 0 && <>
            <h4 className="notice-group">Unit questions</h4>
            <ul className="notice-items">{units.map((t) => threadItem(t, "is-grey", [lastWord(t), t.agreed && "agreed, to plan"].filter(Boolean).join(" · ")))}</ul>
          </>}
          <p className="notice-foot">{tonightWords(asks.filter((t) => t.queued).length, changes.filter((t) => t.queued).length, series.length)}</p>
          {message && <p className="library-status" role="status">{message}</p>}
        </section>

        <section aria-label="My requests" className="notice-col">
          <h3 className="notice-head is-requests">My requests{waiting > 0 && <>{" "}<span className="notice-count">{waiting} waiting</span></>}</h3>
          {waiting ? <ul className="notice-items">
            {mine.lessons.map((t) => {
              const r = t.requests?.find((x) => x.mine);
              const words = [r?.class && `For ${r.class}`, r?.needed && `by ${day(r.needed)}`, t.queued ? "queued" : "waiting to be queued"].filter(Boolean).join(" · ");
              return (
                <li key={t.number} className="notice-item is-blue">
                  <button type="button" className="notice-link" onClick={() => open(t.year, t.unit, t.version, t.booklet)}>{itemName(list, t)}</button>
                  <span className="notice-words is-blue">{words}</span>
                </li>
              );
            })}
            {mine.series.map((a) => (
              <li key={a.number} className="notice-item is-slate">
                <button type="button" className="notice-link" onClick={() => open(a.year, a.unit)}>{seriesName(a, list)}</button>
                <span className="notice-words">{adaptKinds[a.kind]} series · queued</span>
              </li>
            ))}
          </ul> : <p className="notice-empty">Lessons you've asked for appear here until they're built</p>}
        </section>

        <IdeasColumn ideas={p.ideas} error={p.ideasError} reload={p.reloadIdeas} seen={seen} focus={p.focusIdea} />
      </div>
    </div>
  );
}

function IdeasColumn({ ideas, error, reload, seen, focus }: { ideas: Ideas | null; error: string; reload: () => void; seen: string; focus: number | null }) {
  const [suggesting, setSuggesting] = useState(false);
  const [tag, setTag] = useState<IdeaTag | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const list = ideas?.ideas ?? [];
  const current = list.filter((i) => !i.answer), earlier = list.filter((i) => i.answer);
  const fresh = list.filter((i) => isNewIdea(i, seen)).length;
  async function run(body: IdeaAction, done: string) {
    setBusy(true); setMessage("");
    try { await sendIdea(body); setMessage(done); reload(); return true; }
    catch (e) { setMessage((e as Error).message); return false; }
    finally { setBusy(false); }
  }
  async function suggest() {
    if (!tag || !text.trim()) return;
    if (await run({ action: "suggest", tag, text }, "Thank you. Your idea is on the board.")) { setSuggesting(false); setTag(null); setText(""); }
  }
  return (
    <section aria-label="Ideas" className="notice-col">
      <h3 className="notice-head is-ideas">Ideas{fresh > 0 && <>{" "}<span className="notice-count is-new">{fresh} new</span></>}</h3>
      {!suggesting ? <button type="button" className="notice-suggest" onClick={() => { setSuggesting(true); setMessage(""); }}><Lightbulb size={16} aria-hidden="true" />Suggest an idea</button> : (
        <div className="notice-suggest-form">
          <div className="notice-tags" role="group" aria-label="What is it about?">
            {pickableIdeaTags.map((t) => <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)}>{ideaTags[t]}</button>)}
          </div>
          <label className="sr-only" htmlFor="notice-idea-text">Your idea</label>
          <textarea id="notice-idea-text" rows={3} maxLength={IDEA_TEXT_MAX} value={text} placeholder="Your idea for the booklets or the library" onChange={(e) => setText(e.target.value)} autoFocus />
          <span className="notice-actions">
            <button type="button" className="navy-fill" disabled={busy || !tag || !text.trim()} onClick={suggest}>Share idea</button>
            <button type="button" onClick={() => setSuggesting(false)}>Cancel</button>
          </span>
        </div>
      )}
      <a className="notice-how" href={`${pageHref("settings")}?section=how-it-works`}>See how MathsDock works</a>
      {message && <p className="library-status" role="status">{message}</p>}
      {error ? <p className="notice-empty">{error}</p>
        : !ideas ? <p className="notice-empty">Loading ideas…</p>
        : !list.length ? <p className="notice-empty">Share an idea for the booklets or the library</p>
        : <>
          {current.length > 0 && <ul className="notice-items">{current.map((i) => <IdeaItem key={i.number} idea={i} canAnswer={ideas.canAnswer} fresh={isNewIdea(i, seen)} focus={focus === i.number} busy={busy} run={run} />)}</ul>}
          {earlier.length > 0 && <>
            <h4 className="notice-group is-navy">Earlier ideas</h4>
            <ul className="notice-items">{earlier.map((i) => <IdeaItem key={i.number} idea={i} canAnswer={false} fresh={false} focus={focus === i.number} busy={busy} run={run} />)}</ul>
          </>}
        </>}
    </section>
  );
}

function IdeaItem({ idea: i, canAnswer, fresh, focus, busy, run }: { idea: Idea; canAnswer: boolean; fresh: boolean; focus: boolean; busy: boolean; run: (b: IdeaAction, done: string) => Promise<boolean> }) {
  const [expanded, setExpanded] = useState(focus);
  const [mode, setMode] = useState<"" | "reply" | "answer">("");
  const [text, setText] = useState("");
  const [status, setStatus] = useState<IdeaAnswer | null>(null);
  const box = useRef<HTMLLIElement>(null);
  useEffect(() => { if (focus) { setExpanded(true); box.current?.scrollIntoView?.({ block: "nearest" }); } }, [focus]);
  const title = ideaTitle(i.text), rest = i.text.slice(title.length).trim();
  const answer = i.answer;
  return (
    <li ref={box} className={`notice-item is-navy${answer ? " is-opened" : ""}`}>
      <span className="notice-line"><button type="button" className="notice-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{title}</button>{fresh && <span className="library-new">New</span>}</span>
      <span className="notice-words">{i.step ? `How it works: ${i.step}` : ideaTags[i.tag]} · {i.who} · {day(i.when)}</span>
      {answer && <span className="notice-words is-answer" title={answer.text}><b>{ideaAnswers[answer.status]}</b>{answer.text && answer.text !== ideaAnswers[answer.status] ? ` · ${answer.who}: “${answer.text}”` : ` · ${answer.who}`}</span>}
      {expanded && <div className="notice-more">
        {rest && <p>{rest}</p>}
        {i.replies.map((r, n) => <p key={n} className="notice-reply"><b>{r.who}</b>, {day(r.when)}: {r.text}</p>)}
      </div>}
      {!answer && <span className="notice-actions">
        <button type="button" aria-pressed={i.metooMine} disabled={busy || i.mine || i.metooMine} aria-label={`Me too, ${i.metoo} so far`} onClick={() => run({ action: "metoo", number: i.number }, "Added your Me too.")}>Me too{i.metoo ? ` · ${i.metoo}` : ""}</button>
        <button type="button" aria-expanded={mode === "reply"} onClick={() => { setMode(mode === "reply" ? "" : "reply"); setText(""); setExpanded(true); }}>Reply{i.replies.length ? ` · ${i.replies.length}` : ""}</button>
        {canAnswer && <button type="button" aria-expanded={mode === "answer"} onClick={() => { setMode(mode === "answer" ? "" : "answer"); setText(""); }}>Answer</button>}
      </span>}
      {mode === "reply" && <div className="notice-suggest-form">
        <label className="sr-only" htmlFor={`idea-reply-${i.number}`}>Your reply</label>
        <textarea id={`idea-reply-${i.number}`} rows={2} maxLength={IDEA_TEXT_MAX} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
        <span className="notice-actions"><button type="button" className="navy-fill" disabled={busy || !text.trim()} onClick={async () => { if (await run({ action: "reply", number: i.number, text }, "Reply sent.")) { setText(""); setMode(""); } }}>Send reply</button></span>
      </div>}
      {mode === "answer" && <div className="notice-suggest-form">
        <div className="notice-tags" role="group" aria-label="Answer">
          {(Object.keys(ideaAnswers) as IdeaAnswer[]).map((s) => <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}>{ideaAnswers[s]}</button>)}
        </div>
        <label className="sr-only" htmlFor={`idea-answer-${i.number}`}>A few words (optional)</label>
        <textarea id={`idea-answer-${i.number}`} rows={2} maxLength={IDEA_TEXT_MAX} value={text} placeholder="A few words (optional)" onChange={(e) => setText(e.target.value)} />
        <span className="notice-actions"><button type="button" className="navy-fill" disabled={busy || !status} onClick={async () => { if (status && await run({ action: "answer", number: i.number, status, text }, "Answered. The idea moves to Earlier ideas for 30 days.")) setMode(""); }}>Send answer</button></span>
      </div>}
    </li>
  );
}
