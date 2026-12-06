// Each teacher's own settings (docs/tools/SETTINGS-PAGE.md, Tim 5 Dec 2026): teacher code and preferences, saved on
// the site so they follow the teacher between computers. One small JSON object per teacher in the private R2 bucket,
// under teacher-settings/<hash of the signed-in email>.json, like the pens. Only the signed-in teacher can read or
// write their own. Nothing here is pupil data.
import { teacherFolder } from './present-ink.mjs';
import { displayName } from './library-feedback.mjs';

export const settingsPrefix = 'teacher-settings/';
export const settingsLimit = 16_000;
const views = ['pictures', 'compact', 'topics'];
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const optional = (value, test) => value === undefined || test(value);
const toolList = (list) => Array.isArray(list) && list.length <= 40 && list.every(id => typeof id === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(id));
const house = (h) => !!h && typeof h === 'object' && !Array.isArray(h) && Object.keys(h).every(k => k === 'style' || k === 'lines')
  && optional(h.style, s => s === 'standard' || s === 'large') && optional(h.lines, l => l === 'normal' || l === 'bold');

/** Saved settings are sound when every part they hold has the shape the site writes (src/site/siteSettings.ts). */
export function soundSettings(s) {
  return !!s && typeof s === 'object' && s.schema === 1 && typeof s.updated === 'string' && s.updated.length <= 40 && !Number.isNaN(Date.parse(s.updated))
    && optional(s.teacherCode, c => typeof c === 'string' && /^[A-Z]{2,4}$/.test(c))
    && optional(s.libraryYear, y => Number.isInteger(y) && ((y >= 7 && y <= 13) || (y >= 100 && y <= 199)))
    && optional(s.toolsView, v => views.includes(v))
    && optional(s.favouriteTools, toolList)
    && optional(s.houseStyle, house);
}

/** Only the parts the site knows are kept, so an old or odd client cannot grow the file. */
function kept(s) {
  const out = { schema: 1, updated: s.updated };
  if (s.teacherCode !== undefined) out.teacherCode = s.teacherCode;
  if (s.libraryYear !== undefined) out.libraryYear = s.libraryYear;
  if (s.toolsView !== undefined) out.toolsView = s.toolsView;
  if (s.favouriteTools !== undefined) out.favouriteTools = [...new Set(s.favouriteTools)];
  if (s.houseStyle !== undefined) out.houseStyle = { ...(s.houseStyle.style ? { style: s.houseStyle.style } : {}), ...(s.houseStyle.lines ? { lines: s.houseStyle.lines } : {}) };
  return out;
}

/** GET: {settings (or null), version, me, email}, the signed-in teacher's own. PUT {settings, version}: saves them (JSON only). */
export async function teacherSettings(request, env, claims) {
  if (!env.BANK) return json(503, { error: 'Saving on the site is not available.' });
  const email = String(claims?.email || '').trim().toLowerCase();
  if (!email) return json(403, { error: 'Sign in again to keep your settings.' });
  const key = `${settingsPrefix}${await teacherFolder(email)}.json`;
  if (request.method === 'GET') {
    const object = await env.BANK.get(key);
    const settings = object ? await object.json().catch(() => null) : null;
    return json(200, { settings: soundSettings(settings) ? settings : null, version: object?.etag ?? null, me: displayName(email), email });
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
