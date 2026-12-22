// Guest teachers from other schools (Tim, 9 Dec 2026; docs/release/STAFF-SIGN-IN.md, Guests).
//
// Cloudflare Access lets in school staff (STAFF_DOMAINS) and the members of one Access group, "MathsDock guests".
// The guest list lives here, in the private R2 bucket at site-access/guests.json, and Tim edits it from
// Settings > Guests. Each change rewrites the Access group through the Cloudflare API, so adding a guest needs no
// dashboard visit. The Worker also checks every request it sees: a guest never reaches exam papers (the question bank)
// or school-only pages, and a guest whose end date has passed is refused even before the daily clean-up runs.
import { ukToday } from './cover-requests.mjs';

export const guestsKey = 'site-access/guests.json';
export const guestLimit = 50;
export const endedLimit = 20;
const emailPattern = /^[a-z0-9._%+'-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const list = value => String(value || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const day = (value) => dayPattern.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const addDays = (value, n) => new Date(Date.parse(`${value}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const defaultGuestDays = 30;
export const longestGuestDays = 366;

/** The school's email domains, from STAFF_DOMAINS ("hanleycastlehs.org.uk"). Empty means not configured: fail closed. */
export const staffDomains = env => list(env.STAFF_DOMAINS).filter(d => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d));
const isStaffEmail = (email, domains) => domains.some(d => email.endsWith(`@${d}`));

/** An empty list, or the saved one when it has the shape this file writes. */
export function soundGuests(g) {
  return !!g && g.schema === 1 && Array.isArray(g.guests) && g.guests.length <= guestLimit && Array.isArray(g.ended) && g.ended.length <= endedLimit
    && [...g.guests, ...g.ended].every(x => !!x && typeof x === 'object' && emailPattern.test(x.email) && day(x.until)
      && typeof x.addedBy === 'string' && x.addedBy.length <= 200 && typeof x.added === 'string' && x.added.length <= 40
      && (x.note === undefined || (typeof x.note === 'string' && x.note.length <= 120)) && (x.papers === undefined || x.papers === true));
}
const emptyGuests = () => ({ schema: 1, guests: [], ended: [] });

export async function readGuests(env) {
  const object = await env.BANK?.get(guestsKey);
  if (!object) return { data: emptyGuests(), version: null };
  const data = await object.json().catch(() => null);
  // A damaged list lets nobody in as a guest (fail closed) and is replaced by the next save.
  return { data: soundGuests(data) ? data : emptyGuests(), version: object.etag ?? null, damaged: !soundGuests(data) };
}

/**
 * Who the signed-in person is: 'staff' (school email), 'service' (the release checks' Access service token),
 * 'guest' (on the guest list and not past their end date), 'ended' (a guest whose date has passed) or 'none'.
 * `admin` is true for staff named in GUEST_ADMINS, who may change the guest list.
 */
export async function whoIsIt(claims, env, now = Date.now()) {
  const email = String(claims?.email || '').trim().toLowerCase();
  // Access issues tokens without an email only for service tokens (here, the release checks' own token). A service
  // token carries its client ID as common_name; RELEASE_SERVICE_TOKEN_ID, when set, pins the one token that counts.
  if (!email) {
    const id = String(claims?.common_name || ''), pinned = String(env.RELEASE_SERVICE_TOKEN_ID || '').trim();
    return { role: id && (!pinned || id === pinned) ? 'service' : 'none', email: '' };
  }
  const domains = staffDomains(env);
  if (isStaffEmail(email, domains)) return { role: 'staff', email, admin: list(env.GUEST_ADMINS).includes(email) };
  const { data } = await readGuests(env);
  const guest = data.guests.find(g => g.email === email);
  if (!guest) return { role: data.ended.some(g => g.email === email) ? 'ended' : 'none', email };
  return guest.until >= ukToday(new Date(now)) ? { role: 'guest', email, until: guest.until, ...(guest.papers ? { papers: true } : {}) } : { role: 'ended', email };
}

/**
 * What a guest may reach among the paths the Worker sees (Tim's choice, 9 Dec 2026: tools and the Resource library to
 * view, download and Present). A guest marked `papers` (a teacher at another Edexcel school, Tim 9 Dec 2026) may also
 * read the GCSE question bank. Everything else here is school-only: problem reports, library feedback and requests,
 * the list of shared classes, and the post-16 (A level) questions under /bank/post16/ (Tim, 22 Dec 2026), which no
 * guest reaches even with Exam papers ticked. Their files are named by content hash, so keeping guests from the
 * post-16 catalogues keeps them from the questions.
 */
export function guestMay(pathname, method, papers = false) {
  // Odd spellings (encoded characters, dot segments, doubled slashes) are refused rather than reasoned about.
  if (/%|\/\.\.?(\/|$)|\/\//.test(pathname)) return false;
  // Case-insensitive, so no other spelling of the folder (/bank/POST16/) slips past.
  const lower = pathname.toLowerCase();
  if (lower === '/bank/post16' || lower.startsWith('/bank/post16/')) return false;
  if (pathname.startsWith('/bank/pdfjs/')) return true; // PDF.js fonts and maps, used by Present too
  if (papers && pathname.startsWith('/bank/')) return method === 'GET' || method === 'HEAD';
  if (pathname.startsWith('/library-data/')) return method === 'GET' || method === 'HEAD';
  return pathname === '/api/present/ink' || pathname === '/api/pens' || pathname === '/api/settings';
}

// Cloudflare API: the Access group holds exactly the current guests. An Access group needs at least one rule, so an
// empty list keeps one that matches no real address.
const noGuests = { email_domain: { domain: 'no-guests.invalid' } };
export const accessApiReady = env => !!(env.CF_API_TOKEN && /^[a-f0-9]{32}$/.test(String(env.CF_ACCOUNT_ID || '')) && /^[0-9a-f-]{36}$/.test(String(env.ACCESS_GUEST_GROUP_ID || '')));
async function cloudflare(env, fetcher, method, path, body) {
  const response = await fetcher(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}${path}`, {
    method, headers: { Authorization: `Bearer ${env.CF_API_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return response.ok;
}

/** Makes the Access group match the guest list. Returns 'synced', 'not-set-up' or 'failed'. */
export async function syncAccessGroup(env, guests, fetcher = fetch) {
  if (!accessApiReady(env)) return 'not-set-up';
  const include = guests.length ? guests.map(g => ({ email: { email: g.email } })) : [noGuests];
  try {
    return await cloudflare(env, fetcher, 'PUT', `/access/groups/${env.ACCESS_GUEST_GROUP_ID}`, { name: env.ACCESS_GUEST_GROUP_NAME || 'MathsDock guests', include }) ? 'synced' : 'failed';
  } catch { return 'failed'; }
}

/** Signs a removed guest out of Access everywhere, so an open browser cannot carry on. */
async function revoke(env, email, fetcher) {
  if (!accessApiReady(env)) return false;
  try { return await cloudflare(env, fetcher, 'POST', '/access/organizations/revoke_user', { email }); } catch { return false; }
}

async function save(env, data, version) {
  const saved = await env.BANK.put(guestsKey, JSON.stringify(data), { httpMetadata: { contentType: 'application/json' }, ...(version ? { onlyIf: { etagMatches: version } } : {}) });
  return saved ? saved.etag ?? 'saved' : null;
}
const view = (data, version, today, extra = {}) => ({ guests: data.guests, ended: data.ended, version, today, defaultUntil: addDays(today, defaultGuestDays), latestUntil: addDays(today, longestGuestDays), ...extra });

/**
 * /api/guests, for the guest admins only (GUEST_ADMINS). GET: the list. POST {email, until, note?, version}: adds a
 * guest or changes their end date. DELETE {email, version}: ends a guest's access now and signs them out.
 * Each change rewrites the Access group; `access` in the answer says whether that worked.
 */
export async function guestAdmin(request, env, who, { fetcher = fetch, now: clock = Date.now() } = {}) {
  const now = new Date(clock);
  if (who.role !== 'staff' || !who.admin) return json(403, { error: 'Only the site admins can change guests.' });
  if (!env.BANK) return json(503, { error: 'Saving on the site is not available.' });
  const today = ukToday(now);
  const { data, version } = await readGuests(env);
  if (request.method === 'GET') return json(200, view(data, version, today, { access: accessApiReady(env) ? 'ready' : 'not-set-up' }));
  if (request.method !== 'POST' && request.method !== 'DELETE') return json(405, { error: 'Method not allowed' });
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return json(415, { error: 'The guest could not be read.' });
  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'The guest could not be read.' }); }
  const base = typeof body?.version === 'string' ? body.version : null;
  if (base !== version) return json(409, { error: 'The guest list changed. Read it again.' });
  const email = String(body?.email || '').trim().toLowerCase();
  if (!emailPattern.test(email)) return json(400, { error: 'Type a whole email address.' });
  const next = { schema: 1, guests: data.guests.filter(g => g.email !== email), ended: data.ended.filter(g => g.email !== email) };
  const existing = data.guests.find(g => g.email === email);
  if (request.method === 'POST') {
    if (isStaffEmail(email, staffDomains(env))) return json(400, { error: 'School staff can already sign in.' });
    const until = String(body?.until || '');
    if (!day(until)) return json(400, { error: 'Choose the last day of access.' });
    if (until < today) return json(400, { error: 'The last day of access cannot be in the past.' });
    if (until > addDays(today, longestGuestDays)) return json(400, { error: 'Guest access can last a year at most.' });
    if (!existing && next.guests.length >= guestLimit) return json(400, { error: `There can be ${guestLimit} guests at most.` });
    // A note sent (even empty) replaces the old one; no note keeps it. Someone given access again keeps who first added them.
    const earlier = existing ?? data.ended.find(g => g.email === email);
    const note = typeof body?.note === 'string' ? body.note.replace(/[\r\n]+/g, ' ').trim().slice(0, 120) : earlier?.note ?? '';
    // Exam papers only when asked for each time (`papers: true`): a changed date without it takes them away.
    next.guests.push({ email, until, addedBy: earlier?.addedBy ?? who.email, added: earlier?.added ?? now.toISOString(), ...(note ? { note } : {}), ...(body?.papers === true ? { papers: true } : {}) });
    next.guests.sort((a, b) => a.email.localeCompare(b.email));
  } else {
    if (!existing) return json(404, { error: 'That guest is not on the list.' });
    // `undo: true` takes back a guest just added by mistake: gone from the list, not listed as ended.
    next.ended = body?.undo === true ? data.ended.filter(g => g.email !== email) : [{ ...existing, until: existing.until < today ? existing.until : today }, ...next.ended].slice(0, endedLimit);
  }
  const saved = await save(env, next, version);
  if (!saved) return json(409, { error: 'The guest list changed. Read it again.' });
  const access = await syncAccessGroup(env, next.guests, fetcher);
  if (request.method === 'DELETE') await revoke(env, email, fetcher);
  return json(200, view(next, saved, today, { access }));
}

/** The daily clean-up (Worker cron): guests past their end date leave the list and the Access group and are signed out. */
export async function endExpiredGuests(env, { fetcher = fetch, now = Date.now() } = {}) {
  if (!env.BANK) return { ended: [] };
  const today = ukToday(new Date(now));
  const { data, version } = await readGuests(env);
  const expired = data.guests.filter(g => g.until < today);
  if (expired.length) {
    const next = { schema: 1, guests: data.guests.filter(g => g.until >= today), ended: [...expired, ...data.ended.filter(g => !expired.some(e => e.email === g.email))].slice(0, endedLimit) };
    if (!await save(env, next, version)) return { ended: [], retry: true };
    data.guests = next.guests;
  }
  // Sync every day, not only after a change, so a group edited by hand in the dashboard is put back.
  const access = await syncAccessGroup(env, data.guests, fetcher);
  for (const g of expired) await revoke(env, g.email, fetcher);
  return { ended: expired.map(g => g.email), access };
}
