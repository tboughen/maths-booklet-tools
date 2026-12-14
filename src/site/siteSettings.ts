/**
 * Each teacher's settings, saved on the site (docs/tools/SETTINGS-PAGE.md). The site keeps working from the copies in
 * this browser's storage, as before; this module also saves them on the site (/api/settings, one private file per
 * teacher) and brings the site's copy into this browser, so a teacher's settings follow them from computer to computer. Without the site (the dev server, a private window, offline) everything stays in the browser.
 *
 * Every place that changes one of these settings calls rememberSetting(), never localStorage directly.
 */
import { useSyncExternalStore } from "react";
import { siteBase } from "./routes";

export type HouseStyleSetting = { style?: "standard" | "large"; lines?: "normal" | "bold" };
/** A class a teacher teaches in one school year ("2026-27"), and whether colleagues may see where it is up to. */
export type MyClass = { code: string; year: string; share?: boolean; sharedAt?: string };
/** The maths tools on a construction's Model board (Tim, 12 Dec 2026): after a step they stay put (default) or hide;
 *  they move at normal speed (default), slowly, or not at all. */
export type ModelToolsSetting = { after?: "stay" | "hide"; speed?: "normal" | "slow" | "off" };
export type SiteSettings = {
  teacherCode?: string;
  libraryYear?: number;
  toolsView?: "pictures" | "compact" | "topics";
  favouriteTools?: string[];
  houseStyle?: HouseStyleSetting;
  classes?: MyClass[];
  modelTools?: ModelToolsSetting;
  /** The copy of a library booklet each teacher uses (Tim, 14 Dec 2026): resource id to that copy's build stamp. A
   *  teacher who has printed v1 keeps opening v1 after v2 is published, until they choose another. */
  libraryPins?: LibraryPins;
};
export type LibraryPins = Record<string, string>;
/** Most pins kept: at most about 115 bytes each, so 100 stay well inside the site's 16 kB settings file. */
export const PIN_LIMIT = 100;
type Name = keyof SiteSettings;
type Saved = SiteSettings & { schema: 1; updated: string };

/** Each setting's browser key, as the pages already used them, and how it is written there. */
const stored: { [K in Name]-?: { key: string; raw?: true } } = {
  teacherCode: { key: "mathsdock.teacherCode", raw: true },
  libraryYear: { key: "mathsdock.libraryYear", raw: true },
  toolsView: { key: "mathsdock.toolsView" },
  favouriteTools: { key: "mathsdock.favouriteTools" },
  houseStyle: { key: "mathsdock.houseStyle" },
  classes: { key: "mathsdock.myClasses" },
  modelTools: { key: "mathsdock.modelTools" },
  libraryPins: { key: "mathsdock.libraryPins" },
};
const names = Object.keys(stored) as Name[];
/** The site copy this browser last matched: the time the site stamped on it, never this computer's own clock. */
export const SETTINGS_STAMP = "mathsdock.settingsUpdated";
/** The settings changed on this computer and not yet saved on the site: only these override the site's copy. */
export const SETTINGS_DIRTY = "mathsdock.settingsChanged";
export const settingsKey = (name: Name) => stored[name].key;

const views = ["pictures", "compact", "topics"];
const valid: { [K in Name]-?: (v: unknown) => boolean } = {
  teacherCode: (v) => typeof v === "string" && /^[A-Z]{2,4}$/.test(v),
  // Years 7 to 13, or a library course key from 100 (ELC Entry 1 is 101; docs/content/RESOURCE-LIBRARY.md).
  libraryYear: (v) => Number.isInteger(v) && (((v as number) >= 7 && (v as number) <= 13) || ((v as number) >= 100 && (v as number) <= 199)),
  toolsView: (v) => typeof v === "string" && views.includes(v),
  favouriteTools: (v) => Array.isArray(v) && v.length <= 40 && v.every((id) => typeof id === "string" && /^[a-z][a-z0-9-]{0,39}$/.test(id)),
  houseStyle: (v) => !!v && typeof v === "object" && !Array.isArray(v),
  classes: (v) => Array.isArray(v) && v.length <= 40 && v.every((c) => !!c && typeof c === "object" && /^[A-Z0-9]{1,12}$/.test(c.code) && /^\d{4}-\d{2}$/.test(c.year)
    && (c.share === undefined || typeof c.share === "boolean") && (c.sharedAt === undefined || typeof c.sharedAt === "string")),
  modelTools: (v) => !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).every((k) => k === "after" || k === "speed") && [undefined, "stay", "hide"].includes((v as ModelToolsSetting).after) && [undefined, "normal", "slow", "off"].includes((v as ModelToolsSetting).speed),
  libraryPins: (v) => !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length <= PIN_LIMIT
    && Object.entries(v).every(([id, at]) => /^[A-Za-z0-9._-]{1,64}$/.test(id) && typeof at === "string" && /^[A-Za-z0-9.:+_-]{1,40}$/.test(at)),
};

function readOne(name: Name): unknown {
  try {
    const text = localStorage.getItem(stored[name].key);
    if (text === null) return undefined;
    const value: unknown = stored[name].raw ? (name === "libraryYear" ? Number(text) : text.toUpperCase()) : JSON.parse(text);
    if (name === "houseStyle" && value && typeof value === "object") {
      const h = value as Record<string, unknown>;
      return { ...(h.style === "standard" || h.style === "large" ? { style: h.style } : {}), ...(h.lines === "normal" || h.lines === "bold" ? { lines: h.lines } : {}) };
    }
    return valid[name](value) ? value : undefined;
  } catch {
    return undefined;
  }
}
function writeOne(name: Name, value: unknown) {
  try {
    if (value === undefined) localStorage.removeItem(stored[name].key);
    else localStorage.setItem(stored[name].key, stored[name].raw ? String(value) : JSON.stringify(value));
  } catch {
    /* Private windows may refuse storage: the choice still applies until the page closes. */
  }
}
const stamp = () => { try { return localStorage.getItem(SETTINGS_STAMP) ?? ""; } catch { return ""; } };
const setStamp = (at: string) => { try { localStorage.setItem(SETTINGS_STAMP, at); } catch { /* as above */ } };
function dirty(): Name[] {
  try { const list: unknown = JSON.parse(localStorage.getItem(SETTINGS_DIRTY) ?? "[]"); return Array.isArray(list) ? names.filter((n) => list.includes(n)) : []; } catch { return []; }
}
const setDirty = (list: Name[]) => { try { if (list.length) localStorage.setItem(SETTINGS_DIRTY, JSON.stringify(list)); else localStorage.removeItem(SETTINGS_DIRTY); } catch { /* as above */ } };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Tells pages that listen (favourites, house style) that a setting changed, as another tab's change would. */
const announce = (name: Name) => { try { window.dispatchEvent(new StorageEvent("storage", { key: stored[name].key })); } catch { /* old browsers */ } };

/** The settings this browser holds now. */
export function readSettings(): SiteSettings {
  const out: Record<string, unknown> = {};
  for (const name of names) { const v = readOne(name); if (v !== undefined) out[name] = v; }
  return out as SiteSettings;
}

// What the Settings page shows about saving: who is signed in, and whether the site has the latest copy.
export type SyncState = { status: "idle" | "saving" | "saved" | "local" | "error"; me?: string; email?: string; access?: SiteAccess };
/**
 * Who the site says is signed in (docs/release/STAFF-SIGN-IN.md, Guests): school staff, or a guest teacher from another
 * school with their last day. `admin` marks the staff who may change the guest list (Settings > Guests).
 */
export type SiteAccess = { role: "staff" | "guest" | "service"; admin?: boolean; until?: string; papers?: boolean };
/**
 * True for a guest teacher from another school who may not see the exam papers: the Question bank, Paper builder and
 * Assessment follow-up are hidden and say so. A guest marked `papers` (another Edexcel school) sees them.
 */
export function useIsGuest(): boolean {
  const access = useSettingsSync().access;
  return access?.role === "guest" && !access.papers;
}
let state: SyncState = { status: "idle" };
const listeners = new Set<() => void>();
const setState = (next: Partial<SyncState>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
export function useSettingsSync(): SyncState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
}

const endpoint = () => `${siteBase()}api/settings`;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Set once the site has answered: until then nothing is sent, and without the site (the dev server, a booklet) never. */
let synced = false;
let running: Promise<void> | null = null;
let again: typeof fetch | null = null;
let first409 = false;
let watching = false;
/** A save that failed (offline, a hiccup) is tried again when the computer is back online or the tab is shown again. */
function watchForRetry(fetcher: typeof fetch) {
  if (watching || typeof window === "undefined") return;
  watching = true;
  const retry = () => { if (synced && dirty().length && document.visibilityState !== "hidden") void reconcile(fetcher); };
  window.addEventListener("online", retry);
  document.addEventListener("visibilitychange", retry);
}

/**
 * Saves one setting in this browser at once and marks it changed; a moment later reconcile() saves it on the site.
 * undefined removes it.
 */
export function rememberSetting<K extends Name>(name: K, value: SiteSettings[K] | undefined, fetcher: typeof fetch = fetch) {
  writeOne(name, value);
  setDirty([...new Set([...dirty(), name])]);
  announce(name);
  listeners.forEach((l) => l());
  if (!synced) return;
  clearTimeout(timer);
  timer = setTimeout(() => void reconcile(fetcher), 600);
}

/** Run once when the site opens (SiteApp): reconciles this browser with the site's copy. */
export function syncSettings(fetcher: typeof fetch = fetch): Promise<void> {
  return reconcile(fetcher, true);
}

/**
 * Reads the site's copy, then keeps the settings changed on this computer and takes every other one from the site, so a
 * tab left open for hours cannot undo a change made on another computer, and no computer's clock decides anything. The
 * first time a computer meets the site it also keeps the settings it had that the site lacks. Anything changed is
 * saved back; the site stamps the time. Settings that the site brings are announced like another tab's change, so pages
 * that listen update at once; other pages use them the next time they open. One runs at a time.
 */
function reconcile(fetcher: typeof fetch, first = false): Promise<void> {
  if (running) { if (!first) again = fetcher; return running; }
  running = (async () => {
    let data: { settings?: Saved | null; version?: string | null; me?: string; email?: string; access?: SiteAccess };
    try {
      const response = await fetcher(endpoint(), { cache: "no-store" });
      // An unread body holds the request open (Playwright's networkidle never comes), so drop it before giving up.
      if (!response.ok || !/json/.test(response.headers.get("Content-Type") ?? "")) { await response.body?.cancel(); throw new Error("no site"); }
      data = await response.json();
    } catch {
      setState({ status: first ? "local" : "error" });
      return;
    }
    synced = true;
    watchForRetry(fetcher);
    setState({ me: data.me, email: data.email, access: data.access });
    const site = data.settings ?? null;
    const changed = new Set(dirty());
    if (!site || !stamp()) for (const n of names) if (readOne(n) !== undefined && site?.[n] === undefined) changed.add(n);
    const merged: Record<string, unknown> = {};
    for (const n of names) {
      const value = changed.has(n) || !site ? readOne(n) : site[n];
      if (!changed.has(n) && !same(value, readOne(n))) { writeOne(n, value); announce(n); }
      if (value !== undefined) merged[n] = value;
    }
    listeners.forEach((l) => l());
    if (!changed.size) {
      if (site) setStamp(site.updated);
      setState({ status: "saved" });
      return;
    }
    setState({ status: "saving" });
    try {
      const response = await fetcher(endpoint(), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: { schema: 1, updated: new Date().toISOString(), ...merged }, version: data.version ?? null }) });
      // Another computer saved in between: read again and merge with what it saved.
      if (response.status === 409 && !first409) { await response.body?.cancel(); first409 = true; again = fetcher; return; }
      if (!response.ok) { await response.body?.cancel(); throw new Error("not saved"); }
      const body = (await response.json().catch(() => ({}))) as { updated?: string };
      if (body.updated) setStamp(body.updated);
      // A setting changed again while saving stays marked, for the next save.
      setDirty(dirty().filter((n) => !changed.has(n) || !same(readOne(n), merged[n])));
      first409 = false;
      setState({ status: "saved" });
    } catch {
      first409 = false;
      setState({ status: "error" });
    }
  })().finally(() => {
    running = null;
    if (again) { const next = again; again = null; void reconcile(next); }
  });
  return running;
}

/** Tests start from a clean slate. */
export function resetSettingsSyncForTests() {
  clearTimeout(timer);
  synced = false;
  running = null;
  again = null;
  first409 = false;
  state = { status: "idle" };
}
