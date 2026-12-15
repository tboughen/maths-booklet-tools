import { useState } from "react";
import { ChevronDown, ChevronUp, MonitorPlay } from "lucide-react";
import { pageHref } from "../site/routes";
import { findBuild } from "./present/presentModel";
import { carryOnNext, rememberLastClass } from "./present/presentStore";
import { runName, type Library, type Resource } from "./model";
import { lastTaught, lessonName, lessonWords, starterWords, type ClassPlace } from "./myClasses";

const FOLD_KEY = "mathsdock.myClassesFolded";
const savedFold = () => { try { return localStorage.getItem(FOLD_KEY) === "1"; } catch { return false; } };

/** One dot a starter page: used, today's (amber) and still to come. */
function Dots({ p }: { p: ClassPlace }) {
  const s = p.starter;
  if (!s) return null;
  return <span className="my-classes-dots" aria-hidden="true">{Array.from({ length: s.pages }, (_, i) => <i key={i} className={s.done || i + 1 < s.page ? "is-done" : i + 1 === s.page ? "is-today" : ""} />)}</span>;
}

/**
 * My classes (Tim, 15 Dec 2026; docs/tools/PRESENT-BOOKLETS.md "My classes"): one card per class at the top of the
 * library. Start opens today's silent starter for the class, and Present's Lesson button then goes on to its booklet
 * where it stopped; Carry on and Next open the booklet directly. Only the teacher who taught the class sees it.
 */
export default function MyClassesStrip({ list, classes, places, open }: { list: Library; classes: string[]; places: ClassPlace[] | null; open: (id: string, at?: string, page?: number) => void }) {
  const [folded, setFolded] = useState(savedFold);
  const fold = (value: boolean) => { setFolded(value); try { localStorage.setItem(FOLD_KEY, value ? "1" : "0"); } catch { /* Only a convenience. */ } };
  // Present opens the booklet on the class it was opened for (it remembers the last class on each booklet).
  // Carry on names the exact build the class used, even the current one, so a pinned older copy never takes its place.
  const go = (cls: string, r: Resource, at?: string) => {
    rememberLastClass(r.id, cls);
    const build = at ? findBuild(list, r.id, at).build : undefined;
    if (build) carryOnNext(build.key);
    open(r.id, build ? build.at : undefined);
  };
  if (!classes.length) return (
    <p className="my-classes-empty">Add your classes in <a href={`${pageHref("settings")}?section=classes`}>Settings › My classes</a> to see here where each class is up to.</p>
  );
  return (
    <section className={`my-classes${folded ? " is-folded" : ""}`} aria-label="My classes">
      <div className="my-classes-head">
        <h2>My classes</h2>
        <span className="library-hint">Only you see this: where Present last left each class.</span>
        <button type="button" className="library-link" aria-expanded={!folded} onClick={() => fold(!folded)}>
          {folded ? <><ChevronDown size={14} aria-hidden="true" />Show {classes.length} {classes.length === 1 ? "class" : "classes"}</> : <><ChevronUp size={14} aria-hidden="true" />Fold away</>}
        </button>
      </div>
      {!folded && (!places ? <p className="library-hint" role="status">Finding where your classes are up to…</p> : (
        <ul className="my-classes-cards">
          {places.map((p) => {
            const s = p.starter, l = p.lesson;
            return (
              <li key={p.cls} className="my-classes-card">
                <div className="my-classes-top"><b className="my-classes-code">{p.cls}</b><span>{lastTaught(p.last)}</span></div>
                <div className="my-classes-row"><span>Starter</span><span>{starterWords(p)}<Dots p={p} /></span></div>
                <div className="my-classes-row"><span>Booklet</span><span>{lessonWords(p)}</span></div>
                {s && !s.done && <button type="button" className="library-file is-present my-classes-start" title={`Opens starter ${s.number} of ${runName(s.run)} for ${p.cls}. L then goes to the lesson.`} onClick={() => go(p.cls, s.run)}><MonitorPlay size={15} aria-hidden="true" />Start {p.cls}</button>}
                <div className="my-classes-links">
                  {p.newRun && <button type="button" className="library-chip" onClick={() => go(p.cls, p.newRun!)}>New run: {runName(p.newRun)}</button>}
                  {l && !l.finished && <button type="button" className="library-chip" onClick={() => go(p.cls, l.resource, l.at)}>Carry on {lessonName(l.resource)}</button>}
                  {p.next && <button type="button" className="library-chip" onClick={() => go(p.cls, p.next!)}>{l?.finished ? "Start" : "Next"} {lessonName(p.next)}</button>}
                </div>
              </li>
            );
          })}
        </ul>
      ))}
    </section>
  );
}
