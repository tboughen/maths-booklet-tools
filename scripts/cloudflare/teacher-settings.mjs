// Each teacher's own settings (docs/tools/SETTINGS-PAGE.md, Tim 5 Dec 2026): teacher code and preferences, saved on
// the site so they follow the teacher between computers. One small JSON object per teacher in the private R2 bucket,
// under teacher-settings/<hash of the signed-in email>.json, like the pens. Only the signed-in teacher can read or
// write their own. Nothing here is pupil data.
import { inkPrefix, teacherFolder } from './present-ink.mjs';
import { displayName } from './library-feedback.mjs';

export const settingsPrefix = 'teacher-settings/';
export const settingsLimit = 16_000;
const views = ['pictures', 'compact', 'topics'];
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const optional = (value, test) => value === undefined || test(value);
const toolList = (list) => Array.isArray(list) && list.length <= 40 && list.every(id => typeof id === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(id));
const house = (h) => !!h && typeof h === 'object' && !Array.isArray(h) && Object.keys(h).every(k => k === 'style' || k === 'lines')
  && optional(h.style, s => s === 'standard' || s === 'large') && optional(h.lines, l => l === 'normal' || l === 'bold');
const modelTools = (m) => !!m && typeof m === 'object' && !Array.isArray(m) && Object.keys(m).every(k => k === 'after' || k === 'speed')
  && optional(m.after, a => a === 'stay' || a === 'hide') && optional(m.speed, v => v === 'normal' || v === 'slow' || v === 'off');
// The copy of each library booklet a teacher uses (Tim, 14 Dec 2026): resource id to build stamp (src/site/siteSettings.ts).
export const pinLimit = 150;
const pins = (p) => !!p && typeof p === 'object' && !Array.isArray(p) && Object.keys(p).length <= pinLimit
  && Object.entries(p).every(([id, at]) => /^[A-Za-z0-9._-]{1,100}$/.test(id) && typeof at === 'string' && /^[A-Za-z0-9.:+_-]{1,80}$/.test(at));
export const classLimit = 40;
const classCode = /^[A-Z0-9]{1,12}$/, yearName = /^\d{4}-\d{2}$/;
const isoTime = (t) => typeof t === 'string' && t.length <= 40 && !Number.isNaN(Date.parse(t));
const classList = (list) => Array.isArray(list) && list.length <= classLimit && list.every(c => !!c && typeof c === 'object' && classCode.test(c.code) && yearName.test(c.year)
  && optional(c.share, b => typeof b === 'boolean') && optional(c.sharedAt, isoTime))
  && new Set(list.map(c => `${c.year}|${c.code}`)).size === list.length;

/** The school year a day falls in, "2026-27": a year starts on 1 September in the UK (docs/tools/SETTINGS-PAGE.md, My classes). */
export function schoolYear(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: 'numeric' }).formatToParts(date).map(p => [p.type, p.value]));
  const y = Number(parts.year), start = Number(parts.month) >= 9 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}
// Midnight on 1 September in the UK is 23:00 UTC the day before (summer time).
const yearStart = (name) => `${name.slice(0, 4)}-08-31T23:00:00.000Z`;
const batches = async (items, size, run) => { const out = []; for (let i = 0; i < items.length; i += size) out.push(...await Promise.all(items.slice(i, i + size).map(run))); return out; };

/** Saved settings are sound when every part they hold has the shape the site writes (src/site/siteSettings.ts). */
export function soundSettings(s) {
  return !!s && typeof s === 'object' && s.schema === 1 && typeof s.updated === 'string' && s.updated.length <= 40 && !Number.isNaN(Date.parse(s.updated))
    && optional(s.teacherCode, c => typeof c === 'string' && /^[A-Z]{2,4}$/.test(c))
    && optional(s.libraryYear, y => Number.isInteger(y) && ((y >= 7 && y <= 13) || (y >= 100 && y <= 199)))
    && optional(s.toolsView, v => views.includes(v))
    && optional(s.favouriteTools, toolList)
    && optional(s.houseStyle, house)
    && optional(s.classes, classList)
    && optional(s.modelTools, modelTools)
    && optional(s.libraryPins, pins);
}

/** Only the parts the site knows are kept, so an old or odd client cannot grow the file. */
function kept(s) {
  const out = { schema: 1, updated: s.updated };
  if (s.teacherCode !== undefined) out.teacherCode = s.teacherCode;
  if (s.libraryYear !== undefined) out.libraryYear = s.libraryYear;
  if (s.toolsView !== undefined) out.toolsView = s.toolsView;
  if (s.favouriteTools !== undefined) out.favouriteTools = [...new Set(s.favouriteTools)];
  if (s.houseStyle !== undefined) out.houseStyle = { ...(s.houseStyle.style ? { style: s.houseStyle.style } : {}), ...(s.houseStyle.lines ? { lines: s.houseStyle.lines } : {}) };
  if (s.classes !== undefined) out.classes = s.classes.map(c => ({ code: c.code, year: c.year, ...(c.share ? { share: true } : {}), ...(c.sharedAt ? { sharedAt: c.sharedAt } : {}) }));
  if (s.modelTools !== undefined) out.modelTools = { ...(s.modelTools.after ? { after: s.modelTools.after } : {}), ...(s.modelTools.speed ? { speed: s.modelTools.speed } : {}) };
  if (s.libraryPins !== undefined) out.libraryPins = Object.fromEntries(Object.entries(s.libraryPins));
  return out;
}

/** GET: {settings (or null), version, me, email, access}, the signed-in teacher's own; `access` says whether they are staff
 * or a guest (guest-access.mjs) and, for a guest, their last day. PUT {settings, version}: saves them (JSON only). */
export async function teacherSettings(request, env, claims, who = null) {
  if (!env.BANK) return json(503, { error: 'Saving on the site is not available.' });
  const email = String(claims?.email || '').trim().toLowerCase();
  if (!email) return json(403, { error: 'Sign in again to keep your settings.' });
  const key = `${settingsPrefix}${await teacherFolder(email)}.json`;
  if (request.method === 'GET') {
    const object = await env.BANK.get(key);
    const settings = object ? await object.json().catch(() => null) : null;
    const access = who ? { role: who.role, ...(who.admin ? { admin: true } : {}), ...(who.until ? { until: who.until } : {}), ...(who.papers ? { papers: true } : {}) } : undefined;
    return json(200, { settings: soundSettings(settings) ? settings : null, version: object?.etag ?? null, me: displayName(email), email, ...(access ? { access } : {}) });
  }
  if (request.method !== 'PUT') return json(405, { error: 'Method not allowed' });
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return json(415, { error: 'Your settings could not be read.' });
  const text = await request.text();
  if (text.length > settingsLimit) return json(413, { error: 'Your settings could not be saved.' });
  let body;
  try { body = JSON.parse(text); } catch { return json(400, { error: 'Your settings could not be read.' }); }
  if (!soundSettings(body?.settings)) return json(400, { error: 'Your settings could not be read.' });
  // A save names the copy it was made from (`version`, as GET gave it; null for none), so two computers saving at once
  // cannot lose a change: the later one is told to read again (409). The site stamps the time, so no computer's clock
  // decides which copy is newer.
  const base = typeof body.version === 'string' ? body.version : null;
  const current = base === null ? await env.BANK.get(key) : null;
  if (base === null && current) return json(409, { error: 'Your settings changed on another computer. Read them again.' });
  const updated = new Date().toISOString();
  const saved = await env.BANK.put(key, JSON.stringify(kept({ ...body.settings, updated })), { httpMetadata: { contentType: 'application/json' }, ...(base ? { onlyIf: { etagMatches: base } } : {}) });
  if (!saved) return json(409, { error: 'Your settings changed on another computer. Read them again.' });
  return json(200, { ok: true, updated, version: saved.etag ?? null });
}

/**
 * GET /api/settings/classes: every class a teacher has chosen to share this school year, and where it is up to: the
 * newest booklet build Present saved for it on the site this school year and the side it stopped at. Place only: never
 * ink, never an email. `mine` marks the asker's own classes. Any signed-in member of staff may read it (Tim, 5 Dec 2026:
 * each teacher turns sharing on per class).
 */
export async function sharedClasses(request, env, claims, now = new Date()) {
  if (!env.BANK) return json(503, { error: 'Saving on the site is not available.' });
  const email = String(claims?.email || '').trim().toLowerCase();
  if (!email) return json(403, { error: 'Sign in again to see where classes are up to.' });
  if (request.method !== 'GET') return json(405, { error: 'Method not allowed' });
  const me = await teacherFolder(email), year = schoolYear(now), since = yearStart(year);
  // A Worker may make 1,000 calls a request: at most 250 teachers' files, each read in batches of 25 at once.
  const files = [];
  let cursor;
  do {
    const page = await env.BANK.list({ prefix: settingsPrefix, limit: 250, cursor });
    files.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor && files.length < 250);
  const shared = (await batches(files.slice(0, 250), 25, async (file) => {
    const folder = file.key.slice(settingsPrefix.length).replace(/\.json$/, '');
    if (!/^[0-9a-f]{32}$/.test(folder)) return [];
    const settings = await (await env.BANK.get(file.key))?.json().catch(() => null);
    if (!soundSettings(settings)) return [];
    return (settings.classes ?? []).filter(c => c.share && c.year === year).map(c => ({ folder, code: c.code, teacher: settings.teacherCode ?? '', sharedAt: c.sharedAt ?? '' }));
  })).flat().slice(0, 150);
  // Where each is up to: the newest record Present saved on the site this school year, and the side it stopped at.
  const classes = await batches(shared, 25, async (c) => {
    const prefix = `${inkPrefix}${c.folder}/${c.code}/`;
    const newest = (await env.BANK.list({ prefix, limit: 1000 })).objects
      .map(o => ({ key: o.key, uploaded: o.uploaded instanceof Date ? o.uploaded.toISOString() : String(o.uploaded) }))
      .filter(o => o.uploaded >= since).sort((a, b) => b.uploaded.localeCompare(a.uploaded))[0];
    let place = { build: null, side: null, at: null };
    if (newest) {
      const record = await (await env.BANK.get(newest.key))?.json().catch(() => null);
      const build = decodeURIComponent(newest.key.slice(prefix.length).replace(/\.json$/, ''));
      place = Number.isInteger(record?.stopped?.side)
        ? { build, side: record.stopped.side, at: isoTime(record.stopped.at) ? record.stopped.at : newest.uploaded }
        : { build, side: null, at: newest.uploaded };
    }
    return { class: c.code, teacher: c.teacher, sharedAt: c.sharedAt, mine: c.folder === me, ...place };
  });
  classes.sort((a, b) => a.class.localeCompare(b.class, 'en', { numeric: true }) || a.teacher.localeCompare(b.teacher));
  return json(200, { year, classes });
}
