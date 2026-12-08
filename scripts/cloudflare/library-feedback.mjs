// Resource library feedback (docs/content/RESOURCE-LIBRARY.md). Each lesson of each version, and each
// unit as a whole, has at most one open feedback thread: an issue in the private bank repository with
// the label library-feedback and a hidden marker naming what it is about. Staff comments are issue
// comments that start with a hidden marker naming the signed-in sender. Tim's actions are labels:
// "queued" puts a lesson in the nightly run (which rebuilds it, publishes the new version waiting for
// his check and closes the issue); "agreed" marks a unit comment to plan. "No change needed" and
// "Keep as it is" close the thread. "Checked" turns a lesson's current version green: the Worker
// keeps each check in library/checks.json in R2 (id -> the version date it was checked at), so a
// rebuilt lesson goes back to waiting by itself. A unit booklet (its own cover, contents, topic pages
// and assembly) is checked and commented on like a lesson, keyed by its part name ("booklet"). Anyone
// may delete a comment they wrote; a thread left with no comments closes. The Worker needs REPORT_GITHUB_TOKEN (issues read and write)
// and LIBRARY_EDITORS (comma-separated emails, a secret) for anyone to act; comments and checks need neither.
// A lesson not made yet can be requested (Tim, 1 Dec 2026): anyone signed in names the teacher it is for by
// their code (AMA), and optionally a class, a date and a note. Each requested lesson's thread gets the labels
// new-lesson and queued (straight into tonight's queue) and a hidden library-request marker in its body, so
// the nightly run builds it new from the scheme objective, never as a change to a booklet.
export const feedbackRepo = { owner: 'tboughen', name: 'mathsdock-bank' };
export const feedbackLimits = { text: 2000, threads: 100, comments: 100 };
const label = 'library-feedback';
const marker = /<!-- library-feedback (\{[^\n]*?\}) -->/;
const fromMarker = /^<!-- library-from: ([^\n]*?) -->\n?/;
// The nightly run's closing comment names the version it published: <!-- library-rebuilt {"updated":"YYYY-MM-DD"} -->.
const rebuiltMarker = /<!-- library-rebuilt (\{[^\n]*?\}) -->/;
const requestMarker = /<!-- library-request (\{[^\n]*?\}) -->/g;
// Ten lessons keep a request within the free Workers plan's 50 subrequests (one list call, at most three a lesson).
export const requestLimits = { lessons: 10, days: 120 };
const teacherCode = /^[A-Z]{2,4}$/;
const classText = /^[A-Z0-9][A-Z0-9 /-]{0,11}$/;
const lessonCode = /^[A-Z]{1,3}\d+(\.\d+[a-z]?)?$/;
const versionName = /^[A-Za-z0-9][A-Za-z0-9 ()+&,'-]{0,39}$/;
const unitCode = /^[A-Z0-9]{1,12}$/;
// Part names come from the published list, which allows any one-line name.
const bookletText = /^[^\p{Cc}<>]{1,80}$/u;
const lessonActions = new Set(['queue', 'unqueue', 'no-change', 'restore', 'check', 'uncheck']);
const bookletActions = new Set(['queue', 'unqueue', 'no-change', 'check', 'uncheck']);
export const checksKey = 'library/checks.json';
const resourceId = /^[a-z0-9][a-z0-9-]{0,150}$/;
const dateText = /^\d{4}-\d{2}-\d{2}$/;
const unitActions = new Set(['agree', 'keep']);
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

/** "sam.jones@school" -> "Sam Jones". Staff see names, never addresses. */
export function displayName(email) {
  const local = String(email || '').split('@')[0];
  const words = local.split(/[._-]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase());
  return words.join(' ') || 'A colleague';
}
/** Years 7 to 11 (GCSE), or 100 to 199 for another course such as ELC Entry 1 (src/library/model.ts isCourseKey). */
export const isCourseKey = n => Number.isInteger(n) && ((n >= 7 && n <= 11) || (n >= 100 && n <= 199));
/** "Year 9", or a course's own name ("ELC Entry 1"), for issue titles the nightly run reads. */
const yearWords = (list, year) => list?.years?.find(y => y.year === year)?.name?.trim() || `Year ${year}`;
/** The thread a request is about, or null when it is not sound. */
export function feedbackKey(body) {
  const year = Number(body?.year), unit = body?.unit, version = body?.version ?? 'Main', lesson = body?.lesson ?? null, booklet = body?.booklet ?? null;
  if (!isCourseKey(year) || !unitCode.test(unit ?? '') || !versionName.test(version) || (lesson !== null && !lessonCode.test(lesson))) return null;
  if (booklet !== null && (lesson !== null || typeof booklet !== 'string' || !bookletText.test(booklet) || booklet !== booklet.trim())) return null;
  // Lesson and unit keys stay as they were, so threads opened before unit booklets had rows still match.
  return booklet === null ? { year, unit, version, lesson } : { year, unit, version, lesson, booklet };
}
const sameKey = (a, b) => a.year === b.year && a.unit === b.unit && a.version === b.version && a.lesson === b.lesson && (a.booklet ?? null) === (b.booklet ?? null);
// The sender marker holds the encoded, lower-cased sign-in email, so no two emails share a marker.
const sender = email => encodeURIComponent(String(email || '').toLowerCase());
const fromEmail = body => { const raw = fromMarker.exec(body ?? '')?.[1] ?? ''; try { return decodeURIComponent(raw).toLowerCase(); } catch { return raw.toLowerCase(); } };
// Hidden markers belong to the Worker alone: a comment cannot forge one.
const clean = text => { let s = String(text), before; do { before = s; s = s.replace(/<!--|-->/g, ''); } while (s !== before); return s.trim(); };
const editors = env => String(env.LIBRARY_EDITORS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
/** Anyone signed in may comment and check; queueing, restoring and closing are for the named editors only. */
/** A booklet key names a unit booklet by its part, or a one-off by its id (one-offs have no lesson code). */
const bookletMatches = (r, booklet) => r?.type === 'unit-booklet' ? (r.part ?? 'Unit booklet') === booklet : r?.type === 'one-off' && r.id === booklet;
export const canAct = (env, email) => editors(env).includes(String(email || '').toLowerCase());

function github(env, fetcher) {
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.REPORT_GITHUB_TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'mathsdock-site', 'X-GitHub-Api-Version': '2022-11-28' };
  const repo = `https://api.github.com/repos/${feedbackRepo.owner}/${feedbackRepo.name}`;
  async function call(method, path, body) {
    const response = await fetcher(path.startsWith('https:') ? path : `${repo}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!response.ok && !(method === 'DELETE' && response.status === 404)) throw new Error(`GitHub ${method} ${path} ${response.status}`);
    return response.status === 204 ? null : response.json().catch(() => null);
  }
  return { call };
}

/** Every open thread, newest first, with its comments in order. One GraphQL call. */
export async function listThreads(env, fetcher, email = '', { withBody = false } = {}) {
  const query = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){issues(first:${feedbackLimits.threads},states:OPEN,labels:["${label}"],orderBy:{field:CREATED_AT,direction:DESC}){nodes{number body createdAt labels(first:10){nodes{name}} comments(first:${feedbackLimits.comments}){nodes{databaseId body createdAt}}}}}}`;
  const data = await github(env, fetcher).call('POST', 'https://api.github.com/graphql', { query, variables: feedbackRepo });
  const nodes = data?.data?.repository?.issues?.nodes;
  if (!Array.isArray(nodes)) throw new Error('GitHub gave no issues');
  const threads = [];
  for (const issue of nodes) {
    let key;
    try { key = feedbackKey(JSON.parse(marker.exec(issue.body ?? '')?.[1] ?? 'null')); } catch { key = null; }
    if (!key) continue;
    const labels = new Set((issue.labels?.nodes ?? []).map(l => l.name));
    const comments = (issue.comments?.nodes ?? []).map(c => {
      const from = fromMarker.exec(c.body ?? '');
      return { id: c.databaseId, who: from ? displayName(fromEmail(c.body)) : 'Claude (nightly run)', when: c.createdAt, text: (c.body ?? '').replace(fromMarker, '').trim(), mine: !!email && fromEmail(c.body) === String(email).toLowerCase() };
    });
    const thread = { number: issue.number, ...key, kind: key.lesson ? 'lesson' : key.booklet ? 'booklet' : 'unit', queued: labels.has('queued'), agreed: labels.has('agreed'), opened: issue.createdAt, comments };
    // The body and labels stay inside the Worker: a request appends to them without another read.
    if (withBody) Object.assign(thread, { body: issue.body ?? '', labels: [...labels] });
    if (labels.has('new-lesson') && key.lesson) {
      const requests = readRequests(issue.body);
      if (withBody) thread.rawRequests = requests;
      Object.assign(thread, { newLesson: true, requests: requests.map(r => ({ by: r.by, ...(r.class ? { class: r.class } : {}), ...(r.needed ? { needed: r.needed } : {}), when: r.when, mine: !!email && r.from === sender(email) })) });
    }
    threads.push(thread);
  }
  return threads;
}

/** The requests in an issue body, oldest first. Only the Worker writes the body, so its markers are sound. */
function readRequests(body) {
  const out = [];
  for (const m of String(body ?? '').matchAll(requestMarker)) {
    let r;
    try { r = JSON.parse(m[1]); } catch { continue; }
    if (teacherCode.test(r?.by ?? '')) out.push(r);
  }
  return out;
}
const lessonsOf = (list, key) => list?.years?.find(y => y.year === key.year)?.sections?.flatMap(s => s.units ?? []).find(u => u.code === key.unit)?.lessons ?? [];
const isoDay = d => d.toISOString().slice(0, 10);

/**
 * Asks for lessons not made yet (anyone signed in). Each lesson gets its own thread, as "Ask for this" made: an
 * earlier thread on the lesson is reused. The request goes straight into tonight's queue (Tim, 1 Dec 2026).
 */
async function requestLessons(body, env, email, gh, fetcher) {
  const year = Number(body?.year), unit = body?.unit, by = String(body?.by ?? '').trim().toUpperCase();
  const cls = String(body?.className ?? '').trim().toUpperCase().replace(/\s+/g, ' '), needed = String(body?.needed ?? '').trim();
  const lessons = Array.isArray(body?.lessons) ? [...new Set(body.lessons)] : [];
  const base = feedbackKey({ year, unit, version: 'Main', lesson: null });
  if (!base) return json(400, { error: 'The request must name a year and unit.' });
  if (!lessons.length || lessons.length > requestLimits.lessons || !lessons.every(l => typeof l === 'string' && lessonCode.test(l))) return json(400, { error: 'Tick the lessons to request.' });
  if (!teacherCode.test(by)) return json(400, { error: 'Give the teacher code: two to four letters, such as AMA.' });
  if (cls && !classText.test(cls)) return json(400, { error: 'Give the class as letters and digits, such as 7X2.' });
  const today = new Date(), last = new Date(today.getTime() + requestLimits.days * 864e5);
  if (needed && (!dateText.test(needed) || isoDay(new Date(`${needed}T00:00:00Z`)) !== needed || needed < isoDay(new Date(today.getTime() - 864e5)) || needed > isoDay(last))) return json(400, { error: 'Pick a date from today on.' });
  const text = clean(body?.text ?? '');
  if (text.length > feedbackLimits.text) return json(400, { error: `Keep the note under ${feedbackLimits.text} characters.` });
  const [list, threads] = await Promise.all([readList(env), listThreads(env, fetcher, email, { withBody: true })]);
  const planned = lessonsOf(list, base);
  if (!knownUnit(list, base)) return json(400, { error: `${unit} is not in the library.` });
  const unknown = lessons.filter(l => !planned.some(p => p.code === l));
  if (unknown.length) return json(400, { error: `${unknown.join(', ')} is not a lesson of ${unit}.` });
  const made = lessons.filter(l => list.resources?.some(r => r.year === year && r.unit === unit && (r.version ?? 'Main') === 'Main' && r.lesson === l && r.type !== 'unit-booklet'));
  if (made.length) return json(409, { error: `${made.join(', ')} ${made.length === 1 ? 'is' : 'are'} already made. Comment on ${made.length === 1 ? 'it' : 'them'} instead.` });
  const request = { by, ...(cls ? { class: cls } : {}), ...(needed ? { needed } : {}), when: today.toISOString(), from: sender(email) };
  const line = `<!-- library-request ${JSON.stringify(request)} -->`;
  const neededDay = needed && new Date(`${needed}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const words = [`Requested for ${by}`, cls && `class ${cls}`, needed && `needed by ${neededDay} (${needed})`].filter(Boolean).join(' · ');
  const from = `<!-- library-from: ${sender(email)} -->\n`;
  const done = [], failed = [];
  for (const lesson of lessons.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const key = { ...base, lesson };
    try {
      const thread = threads.findLast(t => sameKey(t, key));
      // The same person asking again for the same teacher (a retry) changes nothing.
      if (thread?.rawRequests?.some(r => r.from === request.from && r.by === by)) {
        // If the first try saved the request but not its note, the note goes on now.
        if (!thread.comments.some(c => c.mine)) await gh.call('POST', `/issues/${thread.number}/comments`, { body: `${from}${words}.${text ? `\n\n${text}` : ''}` });
        done.push(lesson); continue;
      }
      let n = thread?.number;
      if (n) {
        // An earlier thread (an "Ask for this" or an earlier request) gains this request: the note first, then
        // the marker and labels in one write, so a label never lands without the note that explains it.
        await gh.call('POST', `/issues/${n}/comments`, { body: `${from}${words}.${text ? `\n\n${text}` : ''}` });
        await gh.call('PATCH', `/issues/${n}`, { body: `${thread.body.trimEnd()}\n${line}` });
        // Labels are added, never replaced, so an editor's change in the meantime stands.
        await gh.call('POST', `/issues/${n}/labels`, { labels: ['new-lesson', 'queued'] });
        done.push(lesson);
        continue;
      } else {
        const issue = await gh.call('POST', '/issues', {
          title: `New lesson request: ${yearWords(list, year)} ${lesson} (${by})`,
          body: `New lesson request: build ${yearWords(list, year)} ${lesson} new from the scheme objective. No booklet exists yet, so this is a new build, not a change.\n\n${words}.\n\n<!-- library-feedback ${JSON.stringify(key)} -->\n${line}`,
          labels: [label, 'lesson', 'new-lesson', 'queued'],
        });
        n = issue.number;
      }
      await gh.call('POST', `/issues/${n}/comments`, { body: `${from}${words}.${text ? `\n\n${text}` : ''}` });
      done.push(lesson);
    } catch { failed.push(lesson); }
  }
  if (failed.length) return json(502, { error: `${failed.join(', ')} could not be requested. Try again in a minute.`, done });
  return json(200, { ok: true, done });
}

// The run's note as staff read it: no hidden markers, no GitHub footer.
const runNote = body => String(body ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/\n*-{3,}\s*\n_Generated by[\s\S]*$/, '').trim();
const resourceFor = (list, key) => list?.resources?.find(r => r.year === key.year && r.unit === key.unit && (r.version ?? 'Main') === key.version && (key.booklet ? bookletMatches(r, key.booklet) : r.lesson === key.lesson && r.type !== 'unit-booklet'));

/**
 * Lessons the nightly run rebuilt from this person's comments that are still waiting for them: the
 * closed thread's closing comment carries the rebuilt marker, the person commented on it, the version
 * it names is still the current one, nobody has checked that version and no newer thread is open.
 */
export async function listRebuilt(env, fetcher, email, threads, checks, list) {
  if (!email || !list) return [];
  return pickRebuilt(await closedThreads(env, fetcher), email, threads, checks, list);
}
// Started alongside the open threads, so a page load waits for one GitHub round trip, not two.
async function closedThreads(env, fetcher) {
  const query = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){issues(first:50,states:CLOSED,labels:["${label}"],orderBy:{field:UPDATED_AT,direction:DESC}){nodes{number body closedAt labels(first:10){nodes{name}} comments(first:${feedbackLimits.comments}){nodes{body createdAt}}}}}}`;
  const data = await github(env, fetcher).call('POST', 'https://api.github.com/graphql', { query, variables: feedbackRepo });
  const nodes = data?.data?.repository?.issues?.nodes;
  if (!Array.isArray(nodes)) throw new Error('GitHub gave no issues');
  return nodes;
}
function pickRebuilt(nodes, email, threads, checks, list) {
  if (!email || !list) return [];
  const me = String(email).toLowerCase(), seen = [], out = [];
  for (const issue of nodes) {
    let key;
    try { key = feedbackKey(JSON.parse(marker.exec(issue.body ?? '')?.[1] ?? 'null')); } catch { key = null; }
    // Only the most recently changed closed thread on a booklet counts: a later "No change needed" ends the notice.
    if (!key || !(key.lesson || key.booklet) || seen.some(k => sameKey(k, key))) continue;
    seen.push(key);
    const comments = issue.comments?.nodes ?? [];
    // Only the Worker or the run writes without a sender marker, and staff text can never hold a marker.
    const closing = comments.findLast(c => !fromMarker.test(c.body ?? '') && rebuiltMarker.test(c.body ?? ''));
    if (!closing) continue;
    let updated;
    try { updated = JSON.parse(rebuiltMarker.exec(closing.body)[1]).updated; } catch { updated = null; }
    const mine = comments.filter(c => fromMarker.test(c.body ?? '') && fromEmail(c.body) === me);
    const resource = resourceFor(list, key);
    if (!dateText.test(updated ?? '') || !mine.length || !resource || resource.updated !== updated) continue;
    if (threads.some(t => sameKey(t, key))) continue;
    // A checked one still shows on the Noticeboard until its teacher has seen it (Tim, 2 Dec 2026), marked checked so
    // the row chip and the top bar's count leave it out.
    const checked = checks?.[resource.id]?.updated === updated;
    const built = (issue.labels?.nodes ?? []).some(l => l.name === 'new-lesson');
    out.push({ number: issue.number, ...key, id: resource.id, updated, closed: issue.closedAt, ...(built ? { built: true } : {}), ...(checked ? { checked: true } : {}), note: runNote(closing.body), mine: mine.map(c => ({ when: c.createdAt, text: (c.body ?? '').replace(fromMarker, '').trim() })) });
  }
  return out;
}

async function readList(env) {
  const object = await env.BANK?.get('library/library.json');
  return object ? JSON.parse(await new Response(object.body).text()) : null;
}
const knownUnit = (list, key) => !!list?.years?.some(y => y.year === key.year && y.sections?.some(s => s.units?.some(u => u.code === key.unit)));

/** The saved checks: { checks: { [resource id]: { updated, by, at } } } and the object's etag. */
export async function readChecks(env) {
  const object = await env.BANK?.get(checksKey);
  if (!object) return { checks: {}, etag: null };
  let checks;
  try { checks = JSON.parse(await new Response(object.body).text()).checks; } catch { checks = null; }
  // A damaged file is never overwritten: every saved check would be lost.
  if (!checks || typeof checks !== 'object' || Array.isArray(checks)) throw new Error('library/checks.json cannot be read');
  return { checks, etag: object.etag };
}
// Read, change, write only if nobody wrote in between; one retry covers two editors at once.
async function changeChecks(env, change) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { checks, etag } = await readChecks(env);
    change(checks);
    const body = JSON.stringify({ schema: 'mathsdock-library-checks/1', checks });
    const put = await env.BANK.put(checksKey, body, { httpMetadata: { contentType: 'application/json' }, onlyIf: etag ? { etagMatches: etag } : new Headers({ 'If-None-Match': '*' }) });
    if (put) return checks;
  }
  throw new Error('Checks changed during the write');
}

/**
 * GET lists the open threads and whether this person may act on them. POST takes one action:
 * comment {text}, delete {comment}, check and uncheck {id, updated} for anyone; close and cancelQueued on a check,
 * queue, unqueue, no-change and restore {updated} for editors, for a lesson (a unit booklet: all but restore);
 * agree, keep for a unit.
 */
export async function libraryFeedback(request, env, claims, fetcher = fetch) {
  if (!env.REPORT_GITHUB_TOKEN) return json(503, { error: "Feedback isn't switched on yet." });
  const email = claims.email;
  if (request.method === 'GET') {
    try {
      // The notice is extra: if it cannot be worked out, the threads still load.
      const [threads, { checks }, list, closed] = await Promise.all([listThreads(env, fetcher, email), readChecks(env).catch(() => ({ checks: {} })), readList(env).catch(() => null), closedThreads(env, fetcher).catch(() => [])]);
      let rebuilt;
      try { rebuilt = pickRebuilt(closed, email, threads, checks, list); } catch { rebuilt = []; }
      return json(200, { threads, checks, rebuilt, canAct: canAct(env, email), me: displayName(email) });
    }
    catch { return json(502, { error: 'Feedback could not be loaded. Try again in a minute.' }); }
  }
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });
  // JSON only, so a cross-site form post cannot act without a CORS preflight.
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return json(415, { error: 'The request could not be read.' });
  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'The request could not be read.' }); }
  const action = body?.action;
  if (action === 'request') {
    try { return await requestLessons(body, env, email, github(env, fetcher), fetcher); }
    catch { return json(502, { error: 'That could not be saved. Try again in a minute.' }); }
  }
  const key = feedbackKey(body);
  if (!key) return json(400, { error: 'The request must name a year, unit and version.' });
  const isCheck = action === 'check' || action === 'uncheck';
  if (action !== 'comment' && action !== 'delete' && !(key.lesson ? lessonActions : key.booklet ? bookletActions : unitActions).has(action)) return json(400, { error: 'That action is not known.' });
  // The teacher who asked for a lesson may cancel the request ("Cancel my request"). Any teacher signed in may mark a
  // booklet Checked or take their check back (Tim, 8 Dec 2026): checks cost no tokens. Closing comments or cancelling a
  // rebuild with a check, and the rest, is for editors.
  const ownRequest = action === 'no-change' && !!key.lesson;
  if (isCheck && (body.close === true || body.cancelQueued === true) && !canAct(env, email)) return json(403, { error: 'Only the library editors can close comments. Add a comment to say it is fine now.' });
  if (action !== 'comment' && action !== 'delete' && !ownRequest && !isCheck && !canAct(env, email)) return json(403, { error: 'Only the library editors can do that.' });
  if (action === 'delete' && !Number.isSafeInteger(body.comment)) return json(400, { error: 'Name the comment to delete.' });
  const text = action === 'comment' ? clean(body.text ?? '') : '';
  if (action === 'comment' && !text) return json(400, { error: 'Write a comment before sending.' });
  if (text.length > feedbackLimits.text) return json(400, { error: `Keep the comment under ${feedbackLimits.text} characters.` });
  if (action === 'restore' && !/^\d{4}-\d{2}-\d{2}$/.test(body.updated ?? '')) return json(400, { error: 'Name the version to bring back by its date.' });
  if (isCheck && (!(key.lesson || key.booklet) || !resourceId.test(body.id ?? '') || !dateText.test(body.updated ?? ''))) return json(400, { error: 'Name the lesson booklet and its version date.' });
  const gh = github(env, fetcher);
  const from = `<!-- library-from: ${sender(email)} -->\n`;
  try {
    // A check needs no GitHub call unless an open thread on the lesson is to be closed with it.
    const needThreads = !isCheck || body.close === true;
    const [list, threads] = await Promise.all([readList(env), needThreads ? listThreads(env, fetcher, email) : []]);
    if (!knownUnit(list, key)) return json(400, { error: `${key.unit} is not in the library.` });
    if (action === 'delete') {
      // Only the person who wrote a comment can delete it, and only in an open library thread.
      const thread = threads.find(t => sameKey(t, key) && t.comments.some(c => c.id === body.comment));
      const comment = thread?.comments.find(c => c.id === body.comment);
      if (!comment) return json(404, { error: 'That comment is already gone. Reload the page.' });
      if (!comment.mine) return json(403, { error: 'You can only delete your own comments.' });
      await gh.call('DELETE', `/issues/comments/${comment.id}`);
      // Read what is left after the delete (two deletes at once both see the truth), and never close a
      // thread Tim has queued or agreed: deleting a comment must not cancel his decision.
      // The delete has happened: a failure from here on leaves the thread open, never reports an error.
      let closed = false;
      try {
        const left = thread.queued || thread.agreed ? null : await gh.call('GET', `/issues/${thread.number}/comments?per_page=1`);
        if (Array.isArray(left) && left.length === 0) { await gh.call('PATCH', `/issues/${thread.number}`, { state: 'closed', state_reason: 'not_planned' }); closed = true; }
      } catch { closed = false; }
      return json(200, { ok: true, closed });
    }
    if (isCheck) {
      const resource = list.resources?.find(r => r.id === body.id);
      const matches = key.booklet ? bookletMatches(resource, key.booklet) : resource?.lesson === key.lesson;
      if (!resource || resource.year !== key.year || resource.unit !== key.unit || (resource.version ?? 'Main') !== key.version || !matches) return json(400, { error: 'That booklet is not in the library.' });
      if (resource.updated !== body.updated) return json(409, { error: 'A newer version of this booklet has been published. Reload the page.' });
      const checks = await changeChecks(env, all => { if (action === 'check') all[body.id] = { updated: body.updated, by: displayName(email), at: new Date().toISOString() }; else delete all[body.id]; });
      // A queued thread stays open unless the editor chose to cancel the rebuild. The check is saved whatever GitHub does.
      const open = action === 'check' && body.close === true ? threads.findLast(t => sameKey(t, key) && (!t.queued || body.cancelQueued === true)) : null;
      let warning;
      if (open) {
        try { await gh.call('POST', `/issues/${open.number}/comments`, { body: `${from}Checked: no change needed.` }); await gh.call('PATCH', `/issues/${open.number}`, { state: 'closed', state_reason: 'completed' }); }
        catch { warning = 'Checked. The comments could not be closed; close them with No change needed.'; }
      }
      return json(200, { ok: true, checks, ...(warning ? { warning } : {}) });
    }
    // Oldest first if two were ever opened at once, as the page shows.
    let thread = threads.findLast(t => sameKey(t, key));
    if (!thread && action !== 'comment' && action !== 'restore') return json(404, { error: 'That thread is closed or gone. Reload the page.' });
    // Only a thread that is all theirs: every request and every comment, so nobody else's ask closes with it.
    if (ownRequest && !canAct(env, email) && !(thread.newLesson && thread.requests?.length && thread.requests.every(r => r.mine) && thread.comments.every(c => c.mine))) return json(403, { error: 'Only the library editors can do that.' });
    // A lesson not made yet is built only from a request, never queued as a change to a booklet that does not exist.
    if (action === 'queue' && key.lesson && !thread.newLesson && !resourceFor(list, key)) return json(409, { error: 'This lesson is not made yet: use Request instead.' });
    if (!thread) {
      const v = key.version === 'Main' ? '' : ` (${key.version})`;
      const where = key.lesson ? `${key.lesson}${v}` : key.booklet ? `${key.unit}${v} unit booklet, ${key.booklet}` : `${key.unit}${key.version === 'Main' ? '' : ` (${key.version})`} unit structure`;
      const issue = await gh.call('POST', '/issues', {
        title: `Library feedback: ${yearWords(list, key.year)} ${where}`,
        body: `Resource library feedback on ${yearWords(list, key.year)} ${key.unit}, ${key.version} version, ${key.lesson ?? (key.booklet ? `the unit booklet (${key.booklet})` : 'the whole unit')}.\n\n<!-- library-feedback ${JSON.stringify(key)} -->`,
        labels: [label, key.lesson ? 'lesson' : key.booklet ? 'booklet' : 'unit'],
      });
      thread = { number: issue.number };
    }
    const n = thread.number;
    const note = {
      comment: text,
      'no-change': thread?.newLesson ? 'Request closed: not building this lesson.' : 'No change needed.',
      keep: 'Keep the unit as it is.',
      agree: 'Agreed: plan the change.',
      restore: `Make the version of ${body.updated} current again (it comes back as the newest version, waiting for a check).`,
    }[action];
    // The comment first, so a label or close never lands without the note that explains it.
    if (note) await gh.call('POST', `/issues/${n}/comments`, { body: `${from}${note}` });
    // A comment asks for changes, so it takes any check off this booklet's current version.
    if (action === 'comment' && (key.lesson || key.booklet)) {
      const resource = resourceFor(list, key);
      if (resource) await changeChecks(env, all => { delete all[resource.id]; }).catch(() => undefined);
    }
    await Promise.all([
      (action === 'queue' || action === 'restore') && gh.call('POST', `/issues/${n}/labels`, { labels: ['queued'] }),
      action === 'unqueue' && gh.call('DELETE', `/issues/${n}/labels/queued`),
      action === 'agree' && gh.call('POST', `/issues/${n}/labels`, { labels: ['agreed'] }),
      (action === 'no-change' || action === 'keep') && gh.call('PATCH', `/issues/${n}`, { state: 'closed', state_reason: 'not_planned' }),
    ]);
    return json(200, { ok: true, number: n });
  } catch { return json(502, { error: 'That could not be saved. Try again in a minute.' }); }
}
