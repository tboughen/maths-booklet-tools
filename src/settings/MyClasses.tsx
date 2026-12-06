/**
 * My classes on the Settings page (docs/tools/SETTINGS-PAGE.md, Tim 5 Dec 2026): the classes a teacher teaches this
 * school year, typed by them, each with its own "let colleagues see where this class is up to" switch (off until they
 * turn it on). Below, where colleagues' shared classes are up to: the booklet and side only, never ink.
 */
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { loadLibrary, type Library } from "../library/model";
import { day } from "../library/notices";
import { pageHref } from "../site/routes";
import { rememberSetting, type MyClass } from "../site/siteSettings";
import { classCode, lastSchoolYear, loadSharedPlaces, placeOf, schoolYear, type SharedPlace } from "./classes";
import { Row, SaveLine } from "./SettingsParts";
import { useSettings, type Undo } from "./useSettings";

const MAX_CLASSES = 20;

export function MyClassesSection() {
  const [settings, refresh] = useSettings();
  const [undo, setUndo] = useState<Undo | null>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [places, setPlaces] = useState<SharedPlace[] | null>(null);
  const [list, setList] = useState<Library | null>(null);
  const year = schoolYear();
  const all = settings.classes ?? [];
  const mine = all.filter((c) => c.year === year);
  const earlier = all.filter((c) => c.year === lastSchoolYear(year));
  useEffect(() => {
    let live = true;
    loadSharedPlaces().then((p) => live && setPlaces(p));
    loadLibrary().then((l) => live && setList(l), () => { /* Places still show by class and side. */ });
    return () => { live = false; };
  }, []);

  // Classes older than last school year are dropped when the list is next saved.
  const keep = (list: MyClass[]) => list.filter((c) => c.year === year || c.year === lastSchoolYear(year));
  function save(next: MyClass[], words: string, undoTo: MyClass[] | undefined = settings.classes) {
    rememberSetting("classes", keep(next).length ? keep(next) : undefined);
    setUndo({ words, run: () => rememberSetting("classes", undoTo) });
    refresh();
  }
  function add() {
    const code = classCode(typed);
    if (!code) { setError("Type a class, such as 9T."); return; }
    if (mine.some((c) => c.code === code)) { setError(`${code} is already in your classes.`); return; }
    if (mine.length >= MAX_CLASSES) { setError(`You can keep up to ${MAX_CLASSES} classes. Remove one first.`); return; }
    setError("");
    setTyped("");
    save([...all, { code, year }], `adding ${code}`);
  }
  const remove = (c: MyClass) => save(all.filter((x) => x !== c), `removing ${c.code}`);
  // sharedAt is kept once set, so turning sharing off and on again does not put a second line in colleagues' Inboxes.
  // Undo keeps the first-shared time too.
  function share(c: MyClass, on: boolean) {
    const sharedAt = c.sharedAt ?? (on ? new Date().toISOString() : undefined);
    const withTime = (list: MyClass[]) => list.map((x) => (x.code === c.code && x.year === c.year ? { ...x, sharedAt } : x));
    save(all.map((x) => (x === c ? { ...x, share: on || undefined, sharedAt } : x)), `${on ? "sharing" : "not sharing"} ${c.code}`, withTime(all));
  }
  const own = (code: string) => places?.find((p) => p.mine && p.class === code);
  const others = (places ?? []).filter((p) => !p.mine);

  return (
    <>
      <section className="settings-card" aria-labelledby="settings-classes">
        <h2 id="settings-classes">My classes</h2>
        <p className="settings-intro">The classes you teach in {year}. Present offers them first. Each class can share where it is up to with colleagues: the booklet and the side you stopped at in Present, never your ink.</p>
        {mine.length ? (
          <ul className="settings-classes">
            {mine.map((c) => {
              const p = own(c.code);
              return (
                <li key={c.code}>
                  <span className="settings-class-code">{c.code}</span>
                  <label className="settings-share">
                    <input type="checkbox" checked={!!c.share} onChange={(e) => share(c, e.target.checked)} />
                    Let colleagues see where {c.code} is up to
                  </label>
                  {c.share && <span className="settings-note">{p ? `Colleagues see: ${placeOf(list, p).words}` : "Colleagues will see it once it is saved on the site."}</span>}
                  <button type="button" className="settings-remove" aria-label={`Remove ${c.code}`} title={`Remove ${c.code}`} onClick={() => remove(c)}><X size={14} aria-hidden="true" /></button>
                </li>
              );
            })}
          </ul>
        ) : <p className="settings-value">No classes yet.</p>}
        <Row label="Add a class" htmlFor="settings-add-class" note={error ? undefined : "As your school writes it, such as 9T or 10B2."}>
          <span className="settings-add">
            <input id="settings-add-class" className="settings-code" value={typed} maxLength={14} autoComplete="off" aria-invalid={!!error || undefined} aria-describedby={error ? "settings-class-error" : undefined}
              onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
            <button type="button" onClick={add}>Add</button>
          </span>
          {error && <span className="settings-error" id="settings-class-error">{error}</span>}
        </Row>
        {earlier.length > 0 && <>
          <h3>Last year ({lastSchoolYear(year)}), never shared</h3>
          <ul className="settings-favourites">{earlier.map((c) => <li key={c.code}>{c.code}<button type="button" aria-label={`Remove ${c.code} (${c.year})`} onClick={() => remove(c)}><X size={14} aria-hidden="true" /></button></li>)}</ul>
        </>}
        <SaveLine undo={undo} onUndo={() => { undo?.run(); setUndo(null); refresh(); }} />
      </section>
      <section className="settings-card" aria-labelledby="settings-up-to">
        <h2 id="settings-up-to">Where classes are up to</h2>
        <p className="settings-intro">Classes colleagues have chosen to share. A grey chip shows the same on the unit in the Resource library.</p>
        {places === null ? <p className="settings-value">Loading…</p> : others.length ? (
          <ul className="settings-up-to">
            {others.map((p) => {
              const place = placeOf(list, p), r = place.resource;
              return (
                <li key={`${p.teacher}|${p.class}`}>
                  <span className="settings-class-code">{p.class}</span>
                  <span>{p.teacher || "A colleague"} · {place.words}{p.at ? ` · ${day(p.at)}` : ""}</span>
                  {r && <a href={`${pageHref("library")}?year=${r.year}&unit=${encodeURIComponent(r.unit)}`}>Open the unit</a>}
                </li>
              );
            })}
          </ul>
        ) : <p className="settings-value">No colleague shares a class yet.</p>}
      </section>
    </>
  );
}
