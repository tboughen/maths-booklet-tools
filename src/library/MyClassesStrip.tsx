import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, FileText, MonitorPlay, Rows3, Table2 } from "lucide-react";
import { pageHref } from "../site/routes";
import type { LibraryPins } from "../site/siteSettings";
import { findBuild } from "./present/presentModel";
import { carryOnNext, rememberLastClass } from "./present/presentStore";
import { fileHref, runName, starterNumbers, type Library, type Resource } from "./model";
import { bookletPdfs, lastTaught, lessonBooklet, lessonName, sideWords, wholeBooklet, type ClassPlace, type LessonPlace, type StarterPlace } from "./myClasses";

const FOLD_KEY = "mathsdock.myClassesFolded", VIEW_KEY = "mathsdock.myClassesView", TAB_KEY = "mathsdock.myClassesTab";
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Only a convenience. */ } };

type View = "table" | "tabs";
/** One PDF or link the class's starter or booklet offers: a file, a file made in the browser, or a place in the library. */
type Pdf = { label: string; note?: string; answers?: boolean; href?: string; make?: () => void } | { label: string; go: () => void };
const isGo = (p: Pdf): p is { label: string; go: () => void } => "go" in p;

export type OpenUnit = (year: number, unit: string, version?: string, booklet?: string | null) => void;

/**
 * My classes (Tim, 15 Dec 2026; docs/tools/PRESENT-BOOKLETS.md "My classes"): where each of the teacher's classes is up
 * to, at the top of the library. A Table shows the whole day at once, a row a class laid out like a class tab (Tim, 15 Dec 2026, round 4: no table lines); Class tabs show one class. Each class has its
 * silent starter (Present on today's starter, a button per starter, PDFs) and its booklet lesson (Present where it
 * stopped, Next, PDFs), each with its own buttons. Only the teacher who taught the class sees it.
 */
export default function MyClassesStrip({ list, classes, places, pins, open, openUnit }: {
  list: Library; classes: string[]; places: ClassPlace[] | null; pins: LibraryPins;
  open: (id: string, at?: string, page?: number) => void; openUnit: OpenUnit;
}) {
  // Open once the teacher has classes; a fold they chose is kept.
  const [folded, setFolded] = useState(() => read(FOLD_KEY) === "1");
  const [view, setView] = useState<View>(() => (read(VIEW_KEY) === "tabs" ? "tabs" : "table"));
  const [tab, setTab] = useState(() => read(TAB_KEY) ?? "");
  const [message, setMessage] = useState("");
  const fold = (value: boolean) => { setFolded(value); write(FOLD_KEY, value ? "1" : "0"); };
  const pickView = (v: View) => { setView(v); write(VIEW_KEY, v); };
  const pickTab = (cls: string) => { setTab(cls); write(TAB_KEY, cls); };

  // Present opens the booklet on the class it was opened for (it remembers the last class on each booklet). Present on a
  // lesson names the exact build the class used, so a pinned older copy never takes its place; a side opens there.
  const go = (cls: string, r: Resource, at?: string, side?: number) => {
    rememberLastClass(r.id, cls);
    const build = at ? findBuild(list, r.id, at).build : undefined;
    if (build) carryOnNext(build.key, side);
    open(r.id, build ? build.at : undefined);
  };
  // With no page, Present works out today's starter itself when it opens (the next one on a new day).
  const openStarter = (cls: string, run: Resource, page?: number) => { rememberLastClass(run.id, cls); open(run.id, undefined, page); };
  async function printStarter(run: Resource, which: "one" | "all", index = 0) {
    const pupil = run.files.find((f) => f.role === "pupil" && f.format === "pdf");
    if (!pupil) return;
    setMessage("");
    const tab = window.open("", "_blank"); // Inside the click, before anything loads, so a pop-up blocker lets it through.
    try {
      const { openPrintFile, printAll, printOne } = await import("./starterPrint");
      const stem = pupil.name.replace(/_pupil\.pdf$/, ""), numbers = starterNumbers(run);
      await openPrintFile(tab, fileHref(pupil), (bytes) => (which === "one" ? printOne(bytes, index) : printAll(bytes)), which === "one" ? `${stem}_starter-${numbers[index]}.pdf` : `${stem}_all.pdf`);
    } catch (e) { tab?.close(); setMessage((e as Error).message); }
  }

  function starterPdfs(s: StarterPlace): Pdf[] {
    const run = s.run, numbers = starterNumbers(run), out: Pdf[] = [];
    if (run.files.some((f) => f.role === "pupil" && f.format === "pdf")) {
      if (!s.done) out.push({ label: `Starter ${s.number} PDF`, note: "twice on A4", make: () => void printStarter(run, "one", s.page - 1) });
      if (numbers.length > 1) out.push({ label: `All ${numbers.length} PDF`, note: "two a sheet", make: () => void printStarter(run, "all") });
    }
    const answers = run.files.find((f) => f.role === "answers" && f.format === "pdf");
    if (answers) out.push({ label: "Answers PDF", answers: true, href: fileHref(answers) });
    out.push({ label: "Go to the run in Silent starters", go: () => openUnit(run.year, run.unit, undefined, run.id) });
    return out;
  }
  function lessonPdfs(l: LessonPlace): Pdf[] {
    const r = l.resource, inBook = r.type === "unit-booklet";
    const lesson = inBook ? lessonBooklet(list, r, l.code) : r, book = inBook ? r : wholeBooklet(list, r, l.code);
    const files = (x: Resource | undefined, name: string): Pdf[] => {
      if (!x) return [];
      const { pupil, answers } = bookletPdfs(x, pins);
      return [pupil && { label: `${name} PDF`, href: fileHref(pupil) }, answers && { label: `${name} answers PDF`, answers: true, href: fileHref(answers) }].filter((p): p is { label: string; href: string; answers?: boolean } => !!p);
    };
    const own = files(lesson, l.code ?? lessonName(r)), whole = files(book, book?.part ? `Whole booklet ${book.part}` : "Whole unit booklet");
    const where = l.code && !l.code.startsWith("Lesson") ? `${l.code} in ${r.unit}` : r.unit;
    // Teaching from a unit booklet, the whole booklet comes first; from lesson booklets, the lesson.
    return [...(inBook ? [...whole, ...own] : [...own, ...whole]), { label: `Go to ${where}`, go: () => openUnit(r.year, r.unit, r.version) }];
  }

  if (!classes.length) return (
    <section className="my-classes is-folded" aria-label="My classes">
      <div className="my-classes-head">
        <h2>My classes</h2>
        <span className="library-hint">Add your classes in Settings › My classes to see here where each class is up to.</span>
        <a className="library-link" href={`${pageHref("settings")}?section=classes`}>Open Settings</a>
      </div>
    </section>
  );
  const picked = places?.find((p) => p.cls === tab) ?? places?.[0];
  return (
    <section className={`my-classes${folded ? " is-folded" : ""}`} aria-label="My classes">
      <div className="my-classes-head">
        <h2>My classes</h2>
        <span className="library-hint">Only you see this: where Present last left each class.</span>
        {!folded && <span className="library-views my-classes-views" role="group" aria-label="Show my classes as">
          <button type="button" aria-pressed={view === "table"} onClick={() => pickView("table")}><Table2 size={14} aria-hidden="true" />Table</button>
          <button type="button" aria-pressed={view === "tabs"} onClick={() => pickView("tabs")}><Rows3 size={14} aria-hidden="true" />Class tabs</button>
        </span>}
        <button type="button" className="library-link my-classes-fold" aria-expanded={!folded} onClick={() => fold(!folded)}>
          {folded ? <><ChevronDown size={14} aria-hidden="true" />Show {classes.length} {classes.length === 1 ? "class" : "classes"}</> : <><ChevronUp size={14} aria-hidden="true" />Fold away</>}
        </button>
      </div>
      {!folded && (!places ? <p className="library-hint" role="status">Finding where your classes are up to…</p> : view === "table" ? (
        <ul className="my-classes-rows">
          {places.map((p) => (
            <li key={p.cls} className="my-classes-row">
              <div className="my-classes-class"><b className="my-classes-pill">{p.cls}</b><small>{lastTaught(p.last)}</small></div>
              <div><span className="my-classes-label">Silent starter</span><StarterCell p={p} openStarter={openStarter} go={go}>{p.starter && <PdfMenu label={`Starter PDFs for ${p.cls}`} items={starterPdfs(p.starter)} />}</StarterCell></div>
              <div><span className="my-classes-label">Booklet lesson</span><LessonCell p={p} go={go}>{p.lesson && <PdfMenu label={`Booklet PDFs for ${p.cls}`} items={lessonPdfs(p.lesson)} />}</LessonCell></div>
            </li>
          ))}
        </ul>
      ) : picked && (
        <div className="my-classes-tabbed">
          <div className="library-tabs my-classes-tabs" role="group" aria-label="Class">
            {places.map((p) => <button key={p.cls} type="button" aria-pressed={p === picked} onClick={() => pickTab(p.cls)}>{p.cls}</button>)}
            <span className="library-hint">{lastTaught(picked.last)}</span>
          </div>
          <div className="my-classes-panel">
            <span className="my-classes-label">Silent starter</span>
            <StarterCell p={picked} openStarter={openStarter} go={go}>{picked.starter && <PdfButtons items={starterPdfs(picked.starter)} />}</StarterCell>
            <span className="my-classes-label">Booklet lesson</span>
            <LessonCell p={picked} go={go}>{picked.lesson && <PdfButtons items={lessonPdfs(picked.lesson)} />}</LessonCell>
          </div>
        </div>
      ))}
      {message && <p className="library-status" role="status">{message}</p>}
    </section>
  );
}

type Go = (cls: string, r: Resource, at?: string, side?: number) => void;

/** The run and today's starter, Present on it, a button per starter (today's navy, used ones grey) and the PDFs. */
function StarterCell({ p, openStarter, go, children }: { p: ClassPlace; openStarter: (cls: string, run: Resource, page?: number) => void; go: Go; children?: ReactNode }) {
  const s = p.starter;
  return (
    <div className="my-classes-cell">
      <span className="my-classes-what">{s ? <><b>{runName(s.run)}</b> · {s.done ? "run finished" : `today starter ${s.number}`}</> : "No starter run yet"}</span>
      <span className="my-classes-buttons">
        {s && !s.done && <button type="button" className="library-file is-present" aria-label={`Present starter ${s.number} for ${p.cls}`} onClick={() => openStarter(p.cls, s.run)}><MonitorPlay size={14} aria-hidden="true" />Present</button>}
        {s && <span className="library-starter-numbers" role="group" aria-label={`Open one starter of ${runName(s.run)}`}>
          {starterNumbers(s.run).map((n, i) => {
            const state = !s.done && i + 1 === s.page ? " is-today" : s.done || i + 1 < s.page ? " is-used" : "";
            return <button key={`${n}-${i}`} type="button" className={`library-starter-number${state}`} aria-label={`Open starter ${n}`} aria-current={state === " is-today" ? "true" : undefined} title={`Open starter ${n}`} onClick={() => openStarter(p.cls, s.run, i + 1)}>{n}</button>;
          })}
        </span>}
        {p.newRun && <button type="button" className="library-file" onClick={() => go(p.cls, p.newRun!)}>New run: {runName(p.newRun)}</button>}
        {children}
      </span>
    </div>
  );
}

/** The lesson (in a unit booklet, the booklet and the lesson in it) and where it stopped, Present there, Next and the PDFs. */
function LessonCell({ p, go, children }: { p: ClassPlace; go: Go; children?: ReactNode }) {
  const l = p.lesson;
  if (!l) return <div className="my-classes-cell"><span className="my-classes-what">Not shown in Present yet</span></div>;
  const r = l.resource, inBook = r.type === "unit-booklet", where = sideWords(l);
  const next = l.nextInBook ? { name: l.nextInBook.code, run: () => go(p.cls, r, l.at, l.nextInBook!.side) } : p.next && !inBook ? { name: lessonName(p.next), run: () => go(p.cls, p.next!) } : undefined;
  return (
    <div className="my-classes-cell">
      <span className="my-classes-what">
        <span className="library-lesson-pill my-classes-lesson"><i className={`library-sq is-${r.status}`} aria-hidden="true" />{inBook && <b>{lessonName(r)}</b>}{l.code ? <b>{l.code}</b> : !inBook && <b>{lessonName(r)}</b>}{l.title && <span className="my-classes-title">{l.title}</span>}</span>
        {where && <> · {where}</>}
      </span>
      <span className="my-classes-buttons">
        {!(l.finished && next) && <button type="button" className="library-file is-present" aria-label={`Present ${l.code ?? lessonName(r)} for ${p.cls}`} onClick={() => go(p.cls, r, l.at)}><MonitorPlay size={14} aria-hidden="true" />Present</button>}
        {next && <button type="button" className={`library-file${l.finished ? " is-present" : ""}`} onClick={next.run}>{l.finished && <MonitorPlay size={14} aria-hidden="true" />}Next: {next.name}</button>}
        {children}
      </span>
    </div>
  );
}

const fileLink = (p: Exclude<Pdf, { go: () => void }>, className: string, close?: (e: React.MouseEvent) => void) => p.href
  ? <a key={p.label} href={p.href} className={className} target="_blank" rel="noreferrer" onClick={close}><FileText size={13} aria-hidden="true" />{p.label}{p.note && <small>{p.note}</small>}</a>
  : <button key={p.label} type="button" className={className} onClick={(e) => { close?.(e); p.make?.(); }}><FileText size={13} aria-hidden="true" />{p.label}{p.note && <small>{p.note}</small>}</button>;

/** The Table's "PDF ▾" menu: each file, then a link to where it lives in the library. */
function PdfMenu({ label, items }: { label: string; items: Pdf[] }) {
  if (!items.some((p) => !isGo(p))) return <GoLinks items={items} />;
  const close = (e: React.MouseEvent) => { (e.currentTarget.closest("details") as HTMLDetailsElement).open = false; };
  return (
    <details className="library-print-menu my-classes-pdf">
      <summary className="library-file" aria-label={label}><FileText size={13} aria-hidden="true" />PDF<ChevronDown size={13} aria-hidden="true" /></summary>
      <span className="library-print-list">
        {items.map((p) => (isGo(p) ? <button key={p.label} type="button" className="my-classes-go" onClick={(e) => { close(e); p.go(); }}>{p.label} ›</button> : fileLink(p, p.answers ? "is-answers" : "", close)))}
      </span>
    </details>
  );
}

/** Class tabs show every PDF as its own button, answers pink, then the link to the library. */
function PdfButtons({ items }: { items: Pdf[] }) {
  return <>{items.map((p) => (isGo(p) ? <button key={p.label} type="button" className="library-link my-classes-go" onClick={p.go}>{p.label} ›</button> : fileLink(p, `library-file${p.answers ? " is-answers" : ""}`)))}</>;
}
const GoLinks = ({ items }: { items: Pdf[] }) => <PdfButtons items={items} />;

