/**
 * What Present remembers for a class (docs/tools/PRESENT-BOOKLETS.md): its ink on each side of one exact build, the
 * side it stopped at, and the teacher's recent classes. Each record is kept in this browser at once and on the site
 * (scripts/cloudflare/present-ink.mjs, behind staff sign-in) a few seconds later, so it follows the teacher between
 * computers; the newer copy wins. A class is only a short label the teacher types, such as 9X: no pupil data.
 *
 * This browser's copies are labelled with the signed-in teacher (setTeacher), so two teachers who share a browser on
 * a classroom computer never see, or save over, each other's ink, recent classes or remembered class (Tim, 8 Dec 2026).
 * Ink drawn before a class is chosen is kept in this browser as the teacher's draft for that build, and goes with the
 * class when one is chosen; the class last taught from each booklet opens with it next time.
 */
import type { Stroke } from "../../bank/annotations";
import { siteBase } from "../../site/routes";

/** Where a class stopped. `of` is the booklet's side count when it was saved (since 15 Dec 2026, for My classes). */
export type Stopped = { side: number; at: string; flag: boolean; of?: number; /** A unit booklet's lesson there ("L3") and the next lesson and its first side. */ lesson?: string; nextLesson?: string; nextFrom?: number };
/** What the class saw on a live tool, by its ink key (`live-…`): the board's own record (src/live/LiveBoard.tsx). */
export type LiveViews = Record<string, { href: string; [k: string]: unknown }>;
export type ClassRecord = { schema: 1; sides: Record<string, Stroke[]>; stopped?: Stopped; live?: LiveViews; updated: string };
export type RecentClass = { name: string; last: string };

let teacher = "";
/**
 * The signed-in teacher, from the site's settings answer: the email is stored only as a short hash. An empty label
 * (no sign-in, as on the dev server) is a label of its own.
 */
export function setTeacher(email: string | undefined) {
  const text = String(email ?? "").trim().toLowerCase();
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  teacher = text ? (h >>> 0).toString(16).padStart(8, "0") : "";
}
const recentKey = () => `present-classes|${teacher}`;
const inkPrefix = (className: string) => `present-ink|${teacher}|${className}|`;
const recordKey = (className: string, buildKey: string) => inkPrefix(className) + buildKey;
const draftKey = (buildKey: string) => `present-draft|${teacher}|${buildKey}`;
const lastClassKey = (resourceId: string) => `present-last-class|${teacher}|${resourceId}`;
const MAX_RECENT = 8;

/** "9 x", "9X " and "9-x" are the same class: letters and digits only, as the site keeps them. */
export function className(text: string) {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
}

function read<T>(key: string): T | undefined {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : undefined; } catch { return undefined; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export function recentClasses(): RecentClass[] {
  const list = read<RecentClass[]>(recentKey());
  return Array.isArray(list) ? list.filter((c) => typeof c?.name === "string" && c.name).slice(0, MAX_RECENT) : [];
}
export function rememberClass(name: string, now = new Date().toISOString()) {
  const next = [{ name, last: now }, ...recentClasses().filter((c) => c.name !== name)].slice(0, MAX_RECENT);
  write(recentKey(), next);
  return next;
}

export function loadClass(name: string, buildKey: string): ClassRecord | undefined {
  const record = read<ClassRecord>(recordKey(name, buildKey));
  return record?.schema === 1 && record.sides && typeof record.sides === "object" ? record : undefined;
}

/** Ink drawn on a build before a class was chosen, kept in this browser until a class takes it. */
export function loadDraft(buildKey: string): ClassRecord | undefined {
  const record = read<ClassRecord>(draftKey(buildKey));
  return record?.schema === 1 && record.sides && typeof record.sides === "object" ? record : undefined;
}
/** Keeps the draft (an empty one is removed). Returns false when the browser refuses. */
export function saveDraft(buildKey: string, record: ClassRecord) {
  if (!Object.keys(record.sides).length) { dropDraft(buildKey); return true; }
  return write(draftKey(buildKey), record);
}
export function dropDraft(buildKey: string) {
  try { localStorage.removeItem(draftKey(buildKey)); } catch { /* Storage blocked: nothing was kept. */ }
}

// My classes' Carry on (Tim, 15 Dec 2026): the next time Present opens this booklet it goes straight to where the
// class stopped, as the starter's Lesson button does, instead of offering "Go to where we stopped".
// It holds one build key and lasts for the next booklet Present opens only, whichever that is.
// With a side (My classes' Next in a unit booklet), it opens on that side instead of where the class stopped.
let carryOnFor = "", carryOnSide: number | undefined;
export function carryOnNext(buildKey: string, side?: number) { carryOnFor = buildKey; carryOnSide = side; }
/** True to go where the class stopped, a side number to go there, false when this booklet was not asked for. */
export function takeCarryOn(buildKey: string): boolean | number { const yes = !!buildKey && carryOnFor === buildKey, side = carryOnSide; carryOnFor = ""; carryOnSide = undefined; return yes ? side ?? true : false; }

/** The class this teacher last taught from a booklet (any of its builds), which Present opens with next time. */
export function lastClass(resourceId: string) {
  const name = read<string>(lastClassKey(resourceId));
  return typeof name === "string" && className(name) === name && name ? name : undefined;
}
export function rememberLastClass(resourceId: string, name: string | undefined) {
  if (name) write(lastClassKey(resourceId), name);
  else try { localStorage.removeItem(lastClassKey(resourceId)); } catch { /* as above */ }
}

/** Points to a tenth of a PDF point: plenty for ink, and a booklet's ink stays small. */
const tidy = (strokes: Stroke[]) => strokes.map((s) => ({ ...s, points: s.points.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as [number, number]) }));

/** The record Present saves: empty sides left out, points tidied. */
export function classRecord(sides: Record<string, Stroke[]>, stopped: Stopped | undefined, now = new Date().toISOString(), live?: LiveViews): ClassRecord {
  const kept: Record<string, Stroke[]> = {};
  for (const [side, strokes] of Object.entries(sides)) if (strokes.length) kept[side] = tidy(strokes);
  const views = live && Object.keys(live).length ? { live } : {};
  return { schema: 1, sides: kept, stopped, ...views, updated: now };
}

/** Saves a class's ink and place for one build in this browser. Returns false when the browser refuses (storage full or blocked). */
export function saveClass(name: string, buildKey: string, record: ClassRecord) {
  return write(recordKey(name, buildKey), record);
}

/** The newer of two copies of a record (this browser's and the site's). */
export function newerRecord(a: ClassRecord | undefined, b: ClassRecord | undefined) {
  return !a ? b : !b ? a : b.updated > a.updated ? b : a;
}

/** Every build this browser holds a record for, for this class, with when it was saved. */
export function localBuilds(name: string): { build: string; updated: string }[] {
  const out: { build: string; updated: string }[] = [];
  try {
    const prefix = inkPrefix(name);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      const record = loadClass(name, key.slice(prefix.length));
      if (record?.updated) out.push({ build: key.slice(prefix.length), updated: record.updated });
    }
  } catch { /* Storage blocked: the site's list still answers. */ }
  return out;
}

/** The newest build this class has saved anything for, among the booklet's builds, here or on the site. */
export function lastBuildFor(name: string, buildKeys: string[], site: { build: string; updated: string }[] = []) {
  let best: { key: string; updated: string } | undefined;
  for (const key of buildKeys) {
    const record = loadClass(name, key);
    const updated = [record?.updated, site.find((b) => b.build === key)?.updated].filter((u): u is string => !!u).sort().pop();
    if (updated && (!best || updated > best.updated)) best = { key, updated };
  }
  return best?.key;
}

// The site copy. Every call answers undefined when the site cannot be reached or saving there is not available
// (a preview, or signed out), so Present carries on with this browser's copy.
const inkUrl = (query: Record<string, string>) => `${siteBase()}api/present/ink?${new URLSearchParams(query)}`;
async function siteJson<T>(response: Response): Promise<T | undefined> {
  if (!response.ok || !/^application\/json/i.test(response.headers.get("Content-Type") || "")) return undefined;
  return (await response.json().catch(() => undefined)) as T | undefined;
}

/** The site's copy of a class's record for one build: null when the site has none. */
export async function loadClassSite(name: string, buildKey: string, fetcher: typeof fetch = fetch): Promise<ClassRecord | null | undefined> {
  try {
    const body = await siteJson<{ record: ClassRecord | null }>(await fetcher(inkUrl({ class: name, build: buildKey }), { cache: "no-store" }));
    if (!body || !("record" in body)) return undefined;
    return body.record?.schema === 1 && body.record.sides ? body.record : null;
  } catch { return undefined; }
}

/** The builds the site holds ink for, for this class. */
export async function siteBuilds(name: string, fetcher: typeof fetch = fetch) {
  try {
    const body = await siteJson<{ builds: { build: string; updated: string }[] }>(await fetcher(inkUrl({ class: name }), { cache: "no-store" }));
    return Array.isArray(body?.builds) ? body.builds : undefined;
  } catch { return undefined; }
}

/** Saves the record on the site. keepalive lets a save started as the page closes finish (small records only). */
export async function saveClassSite(name: string, buildKey: string, record: ClassRecord, options: { keepalive?: boolean; fetcher?: typeof fetch } = {}) {
  const body = JSON.stringify({ class: name, build: buildKey, record });
  try {
    const response = await (options.fetcher ?? fetch)(`${siteBase()}api/present/ink`, { method: "PUT", headers: { "Content-Type": "application/json" }, body, keepalive: !!options.keepalive && body.length < 60_000 });
    return !!(await siteJson<{ ok: boolean }>(response))?.ok;
  } catch { return false; }
}
