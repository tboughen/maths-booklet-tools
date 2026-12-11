// Series requests (docs/content/RESOURCE-LIBRARY.md, Tim 28 Nov and 1 Dec 2026). A teacher presses Adapt on a lesson
// row or a whole unit in the Resource library and asks for an easier, harder or differently taught series, for
// everyone teaching the unit or for one class. The Worker keeps each request as an issue in the private bank
// repository, labelled adapt-request and queued and assigned to Tim: it goes straight into tonight's queue, which Tim
// triages on the 10 PM card. The built booklet joins the library as the named series (stored as the `version` field,
// a tab beside Main), waiting for a check, and the build closes the issue.
// Needs REPORT_GITHUB_TOKEN (issues read and write).
export const adaptRepo = { owner: 'tboughen', name: 'mathsdock-bank' };
export const adaptLimits = { text: 2000, list: 100 };
export const adaptAlertTo = 'tboughen';
export const adaptKinds = { easier: 'Easier', harder: 'Harder', different: 'Different approach' };
export const adaptAudiences = { everyone: 'everyone teaching the unit', class: 'one class' };
// Lesson formats (Tim, 1 Dec 2026). Only the 8-side booklet can be asked for until the other page layouts are agreed.
export const adaptFormats = { 'lesson-8': { name: 'Lesson booklet, 8 sides', open: true }, 'long-12': { name: 'Long lesson, 12 sides', open: false }, 'long-10': { name: 'Long lesson, 10 sides', open: false }, 'short-6': { name: 'Short lesson, 6 sides', open: false } };
const label = 'adapt-request';
// Straight into tonight's queue (Tim, 1 Dec 2026); the 10 PM card still asks him before anything is built.
const queued = 'queued';
const marker = /<!-- adapt-request (\{[^\n]*?\}) -->/;
// The same rules as library versions (scripts/library/library.mjs) and feedback keys (library-feedback.mjs).
const versionName = /^[A-Za-z0-9][A-Za-z0-9 ()+&,'-]{0,39}$/;
const unitCode = /^[A-Z]{1,3}\d+$/;
const lessonCode = /^[A-Z]{1,3}\d+\.\d+[a-z]?$/;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
// Hidden markers belong to the Worker alone: a request cannot forge one.
const clean = text => { let s = String(text ?? ''), before; do { before = s; s = s.replace(/<!--|-->/g, ''); } while (s !== before); return s.trim(); };
const nameOf = email => String(email || '').split('@')[0].split(/[._-]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ') || 'A colleague';

// Years 7 to 11, or 100 to 199 for another course such as ELC Entry 1 (library-feedback.mjs isCourseKey).
const isCourseKey = n => Number.isInteger(n) && ((n >= 7 && n <= 11) || (n >= 100 && n <= 199));
// A course's key names it in docs/content/RESOURCE-LIBRARY.md ("Courses outside GCSE"): 101 is ELC (Entry 1, 2 and 3 on one page).
const yearWords = n => (n >= 100 ? `course ${n}${n === 101 ? ' (ELC)' : ''}` : `Year ${n}`);
/** The request as the build reads it, or a message saying what to fix. */
export function adaptRequest(body) {
  const year = Number(body?.year);
  if (!isCourseKey(year)) return { error: 'Choose a year group.' };
  const unit = String(body?.unit ?? '');
  if (!unitCode.test(unit)) return { error: 'Only a scheme unit can be adapted.' };
  const lesson = body?.lesson ?? null;
  if (lesson !== null && (!lessonCode.test(String(lesson)) || !String(lesson).startsWith(`${unit}.`))) return { error: 'Choose a lesson of this unit.' };
  if (!Object.hasOwn(adaptKinds, String(body?.kind))) return { error: 'Choose easier, harder or a different approach.' };
  const name = String(body?.name ?? '').replace(/\s+/g, ' ').trim();
  if (/^main$/i.test(name) || !versionName.test(name)) return { error: 'Give the series a short name, up to 40 letters, digits and spaces.' };
  // Absent when a lesson joins a series the unit already has: that series keeps whoever it was for.
  const audience = body?.audience ?? null;
  if (audience !== null && (typeof audience !== 'string' || !Object.hasOwn(adaptAudiences, audience))) return { error: 'Choose everyone teaching the unit or one class.' };
  // A series for one class carries the class in its name, as "Easier (9X)".
  if (audience === 'class' && !/\([^()]+\)$/.test(name)) return { error: 'Say which class the series is for.' };
  const format = body?.format ?? 'lesson-8';
  if (typeof format !== 'string' || !Object.hasOwn(adaptFormats, format)) return { error: 'Choose a lesson format.' };
  if (!adaptFormats[format].open) return { error: 'Only the 8-side lesson booklet can be asked for at the moment.' };
  const text = clean(body?.text);
  if (!text) return { error: 'Say what should change.' };
  if (text.length > adaptLimits.text) return { error: `Keep it under ${adaptLimits.text} characters.` };
  // More modelling (rule N39, Tim 29 Nov 2026): 2 or 3 our turns (we dos) a stage instead of the usual 1.
  const ourTurns = body?.ourTurns === undefined || body?.ourTurns === null ? 1 : Number(body.ourTurns);
  if (![1, 2, 3].includes(ourTurns)) return { error: 'Choose 1, 2 or 3 we dos a stage.' };
  return { year, unit, lesson, kind: body.kind, name, text, format, ...(audience ? { audience } : {}), ...(ourTurns > 1 ? { ourTurns } : {}) };
}

function github(env, fetcher) {
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.REPORT_GITHUB_TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'mathsdock-site', 'X-GitHub-Api-Version': '2022-11-28' };
  const repo = `https://api.github.com/repos/${adaptRepo.owner}/${adaptRepo.name}`;
  return async (method, path, body) => {
    const response = await fetcher(`${repo}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!response.ok) throw new Error(`GitHub ${method} ${path} ${response.status}`);
    return response.status === 204 ? null : response.json().catch(() => null);
  };
}

/** The issue body: a hidden marker the build reads, then the request in words for Tim's email. */
export function issueBody(request, email, when) {
  const meta = { year: request.year, unit: request.unit, lesson: request.lesson, kind: request.kind, name: request.name, ...(request.audience ? { audience: request.audience } : {}), format: request.format, ...(request.ourTurns ? { ourTurns: request.ourTurns } : {}), from: encodeURIComponent(String(email).toLowerCase()), at: when };
  const what = request.lesson ? `lesson ${request.lesson}` : `the whole of unit ${request.unit}`;
  return [
    `<!-- adapt-request ${JSON.stringify(meta)} -->`,
    `**${nameOf(email)}** (${String(email).replace(/[\r\n`]+/g, ' ').slice(0, 200)}) asked for a series of ${what}, ${yearWords(request.year)}: **${adaptKinds[request.kind]}**${request.audience ? `, for ${adaptAudiences[request.audience]}` : ''}, to sit beside Main as "${request.name}". Format: ${adaptFormats[request.format].name}.`,
    '', '> ' + request.text.split('\n').join('\n> '),
    ...(request.ourTurns ? ['', `More modelling: ${request.ourTurns} our turns (we dos) in each stage instead of 1. Give each worked section the reason in ourTurnsReason (rule N39).`] : []),
    '', `Build it from Main, keep the lesson structure, and add it to the Resource library as series "${request.name}" (the version field), waiting for a check. It is in tonight's queue; take off the queued label to hold it, or close this issue to say no.`,
  ].join('\n');
}

/** Open requests for one unit, or for the whole library when no unit is given (the Queue), oldest first. */
export async function listRequests(env, fetcher, email, year, unit) {
  // Newest first, so a cap drops the oldest, never what just came in; then oldest first again for the page.
  const issues = [...(await github(env, fetcher)('GET', `/issues?labels=${label}&state=open&sort=created&direction=desc&per_page=${adaptLimits.list}`) ?? [])].reverse();
  const me = encodeURIComponent(String(email || '').toLowerCase());
  return issues.flatMap(issue => {
    let meta;
    try { meta = JSON.parse(marker.exec(issue.body ?? '')?.[1] ?? 'null'); } catch { meta = null; }
    if (!meta || (unit !== null && (meta.year !== year || meta.unit !== unit))) return [];
    if (!isCourseKey(meta.year) || typeof meta.unit !== 'string' || !unitCode.test(meta.unit)) return [];
    let who = 'A colleague';
    try { who = nameOf(decodeURIComponent(meta.from)); } catch { /* keep the default */ }
    const lesson = typeof meta.lesson === 'string' && lessonCode.test(meta.lesson) ? meta.lesson : null;
    if (!Object.hasOwn(adaptKinds, String(meta.kind)) || !versionName.test(meta.name ?? '')) return [];
    return [{ number: issue.number, when: issue.created_at, year: meta.year, unit: meta.unit, lesson, kind: meta.kind, name: meta.name, who, mine: meta.from === me }];
  });
}

export async function adaptRequests(request, env, claims, fetcher = fetch) {
  if (!env.REPORT_GITHUB_TOKEN) return json(503, { error: 'Requests for a series are not switched on yet.' });
  const email = String(claims.email || '').toLowerCase();
  if (request.method === 'GET') {
    const params = new URL(request.url).searchParams;
    // No year or unit: every open request, for the Queue (Tim, 1 Dec 2026).
    const all = !params.has('year') && !params.has('unit');
    const year = Number(params.get('year')), unit = all ? null : params.get('unit') ?? '';
    if (!all && (!isCourseKey(year) || !unitCode.test(unit))) return json(400, { error: 'Choose a unit.' });
    try { return json(200, { requests: await listRequests(env, fetcher, email, year, unit) }); }
    catch { return json(502, { error: 'The requests could not be loaded. Try again in a minute.' }); }
  }
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });
  // JSON only, so a cross-site form post cannot send a request without a CORS preflight.
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return json(415, { error: 'The request could not be read.' });
  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'The request could not be read.' }); }
  const parsed = adaptRequest(body);
  if (parsed.error) return json(400, { error: parsed.error });
  const when = new Date().toISOString();
  let issue;
  try {
    issue = await github(env, fetcher)('POST', '/issues', { title: `Adapt ${parsed.lesson ?? `unit ${parsed.unit}`} (${yearWords(parsed.year)}): ${parsed.name}, from ${nameOf(email)}`, body: issueBody(parsed, email, when), labels: [label, queued], assignees: [adaptAlertTo] });
  } catch { return json(502, { error: 'The request could not be sent. Try again, or tell Tim.' }); }
  return json(201, { number: Number.isInteger(issue?.number) ? issue.number : null });
}
