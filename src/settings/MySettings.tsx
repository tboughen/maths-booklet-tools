/** Me and Preferences on the Settings page: each teacher's own settings, saved as they change, with Undo. */
import { useEffect, useState, type ReactNode } from "react";
import { Star, Undo2, X } from "lucide-react";
import { HOUSE_STYLES, HOUSE_STYLE_NAMES, LINE_WEIGHTS, LINE_WEIGHT_NAMES, type HouseStyle, type LineWeight } from "../../packages/envelope-core/src/house-style";
import { setHousePreference, useHousePreference } from "../site/houseStyle";
import { toggleFavouriteTool, useFavouriteToolList } from "../site/favouriteTools";
import { pageHref } from "../site/routes";
import { readSettings, rememberSetting, useSettingsSync, type SiteSettings } from "../site/siteSettings";

const TEACHER_CODE = /^[A-Z]{2,4}$/;
// GCSE years, then the library's other courses by key (docs/content/RESOURCE-LIBRARY.md, "Courses outside GCSE").
const YEARS: [number, string][] = [[7, "Year 7"], [8, "Year 8"], [9, "Year 9"], [10, "Year 10"], [11, "Year 11"], [101, "ELC Entry 1"]];
const VIEWS = [{ id: "pictures", name: "Pictures" }, { id: "compact", name: "Compact" }, { id: "topics", name: "Topics" }] as const;

/** The settings as this browser holds them, kept fresh when they change here or arrive from the site. */
function useSettings(): [SiteSettings, () => void] {
  const [settings, setSettings] = useState(readSettings);
  const sync = useSettingsSync();
  useEffect(() => setSettings(readSettings()), [sync]);
  useEffect(() => {
    const changed = () => setSettings(readSettings());
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  return [settings, () => setSettings(readSettings())];
}

/** One step back for the last change on the page. */
type Undo = { words: string; run: () => void };

function SaveLine({ undo, onUndo }: { undo: Undo | null; onUndo: () => void }) {
  const { status } = useSettingsSync();
  const words = status === "saving" ? "Saving…" : status === "saved" ? "Saved on the site. Only you can see your settings." : status === "error" ? "Could not save on the site just now. Your settings are kept on this computer and saved next time." : "Saved on this computer.";
  return (
    <p className="settings-save">
      <span role="status">{words}</span>
      {undo && <button type="button" className="settings-undo" onClick={onUndo}><Undo2 size={15} aria-hidden="true" />Undo {undo.words}</button>}
    </p>
  );
}

function Row({ label, htmlFor, children, note }: { label: string; htmlFor?: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="settings-row">
      {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span className="settings-label">{label}</span>}
      <div className="settings-control">{children}{note && <span className="settings-note">{note}</span>}</div>
    </div>
  );
}

export function MeSection() {
  const [settings, refresh] = useSettings();
  const { email, me } = useSettingsSync();
  const [draft, setDraft] = useState(settings.teacherCode ?? "");
  const [undo, setUndo] = useState<Undo | null>(null);
  useEffect(() => setDraft(settings.teacherCode ?? ""), [settings.teacherCode]);
  const code = draft.trim().toUpperCase();
  const invalid = code !== "" && !TEACHER_CODE.test(code);
  function saveCode() {
    if (invalid || code === (settings.teacherCode ?? "")) return;
    const before = settings.teacherCode;
    rememberSetting("teacherCode", code || undefined);
    setUndo({ words: "teacher code", run: () => rememberSetting("teacherCode", before) });
    refresh();
  }
  return (
    <section className="settings-card" aria-labelledby="settings-me">
      <h2 id="settings-me">Me</h2>
      <Row label="Signed in as" note="From staff sign-in. It can't be changed here.">
        <span className="settings-value">{email ? `${me ? `${me} · ` : ""}${email}` : "Your school email (shown once the site has answered)"}</span>
      </Row>
      <Row label="Teacher code" htmlFor="settings-code" note={invalid ? undefined : "Two to four letters, such as TB. It goes on your lesson requests."}>
        <input id="settings-code" className="settings-code" value={draft} maxLength={4} autoComplete="off" aria-invalid={invalid || undefined} aria-describedby={invalid ? "settings-code-error" : undefined}
          onChange={(e) => setDraft(e.target.value)} onBlur={saveCode} onKeyDown={(e) => { if (e.key === "Enter") saveCode(); }} />
        {invalid && <span className="settings-error" id="settings-code-error">A teacher code is two to four letters, with no numbers or spaces.</span>}
      </Row>
      <SaveLine undo={undo} onUndo={() => { undo?.run(); setUndo(null); refresh(); }} />
    </section>
  );
}

export function PreferencesSection() {
  const [settings, refresh] = useSettings();
  const house = useHousePreference();
  const favourites = useFavouriteToolList();
  const [undo, setUndo] = useState<Undo | null>(null);
  const year = settings.libraryYear ?? 7;
  const view = settings.toolsView ?? "pictures";
  function change<K extends keyof SiteSettings>(name: K, value: SiteSettings[K], words: string) {
    const before = readSettings()[name];
    rememberSetting(name, value);
    setUndo({ words, run: () => rememberSetting(name, before) });
    refresh();
  }
  function setHouse(next: { style: HouseStyle; lines: LineWeight }, words: string) {
    const before = house;
    setHousePreference(next);
    setUndo({ words, run: () => setHousePreference(before) });
  }
  return (
    <section className="settings-card" aria-labelledby="settings-preferences">
      <h2 id="settings-preferences">Preferences</h2>
      <h3>Resource library</h3>
      <Row label="Open on" htmlFor="settings-year" note="The year the Resource library shows first. Picking a year there changes it too.">
        <select id="settings-year" value={year} onChange={(e) => change("libraryYear", Number(e.target.value), "library year")}>
          {YEARS.map(([y, name]) => <option key={y} value={y}>{name}</option>)}
        </select>
      </Row>
      <h3>Diagram builder</h3>
      <Row label="Show tools as">
        <span className="settings-choices" role="group" aria-label="Show tools as">
          {VIEWS.map((v) => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => view !== v.id && change("toolsView", v.id, "tool view")}>{v.name}</button>)}
        </span>
      </Row>
      <Row label="Text in new diagrams" htmlFor="settings-text">
        <select id="settings-text" value={house.style} onChange={(e) => setHouse({ ...house, style: e.target.value as HouseStyle }, "text size")}>
          {HOUSE_STYLES.map((s) => <option key={s} value={s}>{s === "large" ? `${HOUSE_STYLE_NAMES[s]} (12 pt)` : `${HOUSE_STYLE_NAMES[s]} (11 pt)`}</option>)}
        </select>
      </Row>
      <Row label="Lines in new diagrams" htmlFor="settings-lines" note="Each diagram keeps its own settings. Saved files do not change.">
        <select id="settings-lines" value={house.lines} onChange={(e) => setHouse({ ...house, lines: e.target.value as LineWeight }, "lines")}>
          {LINE_WEIGHTS.map((w) => <option key={w} value={w}>{LINE_WEIGHT_NAMES[w]}</option>)}
        </select>
      </Row>
      <Row label="Favourite tools" note={<>Star a tool on the <a href={pageHref("booklet-tools")}>Diagram builder</a> to add it.</>}>
        {favourites.length ? (
          <ul className="settings-favourites">
            {favourites.map((tool) => (
              <li key={tool.id}><Star size={14} aria-hidden="true" />{tool.name}
                <button type="button" aria-label={`Remove ${tool.name} from favourites`} onClick={() => { const before = readSettings().favouriteTools; toggleFavouriteTool(tool.id); setUndo({ words: `removing ${tool.name}`, run: () => rememberSetting("favouriteTools", before) }); }}><X size={14} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        ) : <span className="settings-value">None yet</span>}
      </Row>
      <h3>Pens</h3>
      <Row label="Pens and highlighters"><span className="settings-value">Already saved on the site: the pens you set up in the Question bank or Present follow you to any computer.</span></Row>
      <h3>This computer only</h3>
      <Row label="Print size check"><span className="settings-value">Measured for each screen, so it stays on this computer. Use Calibrate… beside Actual size in any diagram tool to measure again.</span></Row>
      <SaveLine undo={undo} onUndo={() => { undo?.run(); setUndo(null); refresh(); }} />
    </section>
  );
}

