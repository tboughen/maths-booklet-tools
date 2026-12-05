// Ideas (docs/content/RESOURCE-LIBRARY.md, Tim 2 Dec 2026): anyone signed in may suggest an idea for the booklets
// or the library as a whole, tagged Booklet layout, A year group, Formats, How MathsDock works or Something else.
// An idea about How MathsDock works may name the step it is about (Suggest an improvement on the Settings page's
// How it works section). Each idea is an issue in the private bank repository with the label library-idea and a hidden marker naming its tag and sender. Colleagues
// add "Me too" (a hidden marker comment, one per person) or a reply. Ideas never go into the nightly build queue: an
// editor answers with Planned, Not now or Done (and optional words), which closes the idea; answered ideas stay
// listed for 30 days. The Worker needs REPORT_GITHUB_TOKEN, and LIBRARY_EDITORS for answers.
import { canAct, displayName, feedbackRepo } from './library-feedback.mjs';

export const ideaLimits = { text: 2000, step: 80, list: 50, comments: 100, answeredDays: 30 };
export const ideaTags = { layout: 'Booklet layout', year: 'A year group', formats: 'Formats', process: 'How MathsDock works', other: 'Something else' };
export const ideaAnswers = { planned: 'Planned', 'not-now': 'Not now', done: 'Done' };
const label = 'library-idea';
const marker = /<!-- library-idea (\{[^\n]*?\}) -->/;
const fromMarker = /^<!-- library-from: ([^\n]*?) -->\n?/;
const metooMarker = /<!-- library-metoo -->/;
const answerMarker = /<!-- library-idea-answer (\{[^\n]*?\}) -->/;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
// Hidden markers belong to the Worker alone: an idea or reply cannot forge one.
const clean = text => { let s = String(text ?? ''), before; do { before = s; s = s.replace(/<!--|-->/g, ''); } while (s !== before); return s.trim(); };
const sender = email => encodeURIComponent(String(email || '').toLowerCase());
const fromEmail = body => { const raw = fromMarker.exec(body ?? '')?.[1] ?? ''; try { return decodeURIComponent(raw).toLowerCase(); } catch { return raw.toLowerCase(); } };
const titleOf = text => { const line = text.split('\n')[0].trim(); return line.length > 70 ? `${line.slice(0, 67).trimEnd()}…` : line; };

function github(env, fetcher) {
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.REPORT_GITHUB_TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'mathsdock-site', 'X-GitHub-Api-Version': '2022-11-28' };
  const repo = `https://api.github.com/repos/${feedbackRepo.owner}/${feedbackRepo.name}`;
  return async (method, path, body) => {
    const response = await fetcher(path.startsWith('https:') ? path : `${repo}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!response.ok) throw new Error(`GitHub ${method} ${path} ${response.status}`);
    return response.status === 204 ? null : response.json().catch(() => null);
  };
}

/** One idea as the page shows it, or null when its marker is not sound. Emails never leave the Worker. */
export function readIdea(issue, email, now = Date.now()) {
  let meta;
  try { meta = JSON.parse(marker.exec(issue.body ?? '')?.[1] ?? 'null'); } catch { meta = null; }
  if (!meta || !Object.hasOwn(ideaTags, String(meta.tag)) || typeof meta.from !== 'string') return null;
  const me = sender(email);
  let who = 'A colleague';
  try { who = displayName(decodeURIComponent(meta.from)); } catch { /* keep the default */ }
  const text = String(issue.body ?? '').replace(marker, '').trim();
  const comments = issue.comments?.nodes ?? [];
  const metoo = new Set(), replies = [];
  let answer = null;
  for (const c of comments) {
    const body = c.body ?? '';
    const from = fromMarker.test(body) ? fromEmail(body) : null;
    if (from && metooMarker.test(body)) { metoo.add(from); continue; }
    const a = answerMarker.exec(body);
    if (!from && a) {
      let parsed;
      try { parsed = JSON.parse(a[1]); } catch { parsed = null; }
      if (parsed && Object.hasOwn(ideaAnswers, String(parsed.status))) answer = { status: parsed.status, who: displayName(parsed.by ?? ''), when: c.createdAt, text: body.replace(answerMarker, '').trim() };
      continue;
    }
    if (from) replies.push({ who: displayName(from), when: c.createdAt, text: body.replace(fromMarker, '').trim(), mine: !!email && from === String(email).toLowerCase() });
  }
  // An answer counts only once the idea is closed.
  if (!issue.closedAt) answer = null;
  if (issue.closedAt && !answer) return null;
  if (answer && now - Date.parse(answer.when) > ideaLimits.answeredDays * 86400000) return null;
  const step = meta.tag === 'process' && typeof meta.step === 'string' && meta.step ? { step: meta.step.slice(0, ideaLimits.step) } : {};
  return { number: issue.number, tag: meta.tag, ...step, text, who, when: issue.createdAt, mine: !!email && meta.from === me, metoo: metoo.size, metooMine: !!email && metoo.has(String(email).toLowerCase()), replies, ...(answer ? { answer } : {}) };
}

export async function listIdeas(env, fetcher, email) {
  const fields = `nodes{number body createdAt closedAt comments(first:${ideaLimits.comments}){nodes{body createdAt}}}`;
  const query = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){open:issues(first:${ideaLimits.list},states:OPEN,labels:["${label}"],orderBy:{field:CREATED_AT,direction:DESC}){${fields}} answered:issues(first:${ideaLimits.list},states:CLOSED,labels:["${label}"],orderBy:{field:UPDATED_AT,direction:DESC}){${fields}}}}`;
  const data = await github(env, fetcher)('POST', 'https://api.github.com/graphql', { query, variables: feedbackRepo });
  const repo = data?.data?.repository;
  if (!Array.isArray(repo?.open?.nodes) || !Array.isArray(repo?.answered?.nodes)) throw new Error('GitHub gave no ideas');
  return [...repo.open.nodes, ...repo.answered.nodes].map(i => readIdea(i, email)).filter(Boolean);
}

export async function libraryIdeas(request, env, claims, fetcher = fetch) {
  if (!env.REPORT_GITHUB_TOKEN) return json(503, { error: 'Ideas are not switched on yet.' });
  const email = String(claims.email || '').toLowerCase();
  if (request.method === 'GET') {
    try { return json(200, { ideas: await listIdeas(env, fetcher, email), canAnswer: canAct(env, email) }); }
    catch { return json(502, { error: 'Ideas could not be loaded. Try again in a minute.' }); }
  }
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });
  // JSON only, so a cross-site form post cannot send an idea without a CORS preflight.
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return json(415, { error: 'The idea could not be read.' });
  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'The idea could not be read.' }); }
  const gh = github(env, fetcher);
  const from = `<!-- library-from: ${sender(email)} -->`;
  const action = body?.action;
  try {
    if (action === 'suggest') {
      const text = clean(body.text);
      if (!Object.hasOwn(ideaTags, String(body.tag))) return json(400, { error: 'Choose what the idea is about.' });
      if (!text) return json(400, { error: 'Write your idea first.' });
      if (text.length > ideaLimits.text) return json(400, { error: `Keep it under ${ideaLimits.text} characters.` });
      // The step an idea about How MathsDock works points at, such as "Cover › Script checks only"; one line.
      const step = body.tag === 'process' && typeof body.step === 'string' ? clean(body.step.slice(0, ideaLimits.step * 4)).replace(/\s+/g, ' ').slice(0, ideaLimits.step).trim() : '';
      const meta = { tag: body.tag, ...(step ? { step } : {}), from: sender(email), when: new Date().toISOString() };
      const issue = await gh('POST', '/issues', { title: `Idea (${step || ideaTags[body.tag]}): ${titleOf(text)}`, body: `<!-- library-idea ${JSON.stringify(meta)} -->\n${text}`, labels: [label] });
      return json(201, { number: Number.isInteger(issue?.number) ? issue.number : null });
    }
    const number = Number(body?.number);
    if (!Number.isInteger(number) || number < 1) return json(400, { error: 'Choose an idea.' });
    // Only an open library idea can be added to or answered.
    const issue = await gh('GET', `/issues/${number}`).catch(e => { if (/ 404$/.test(e.message)) return null; throw e; });
    if (!issue || issue.state !== 'open' || !(issue.labels ?? []).some(l => (l?.name ?? l) === label) || !marker.test(issue.body ?? '')) return json(404, { error: 'That idea is not open any more.' });
    if (action === 'metoo') {
      let owner = null;
      try { owner = JSON.parse(marker.exec(issue.body)[1])?.from; } catch { /* no owner */ }
      if (owner === sender(email)) return json(200, { ok: true }); // Not on your own idea.
      const comments = await gh('GET', `/issues/${number}/comments?per_page=${ideaLimits.comments}`);
      const already = (comments ?? []).some(c => metooMarker.test(c.body ?? '') && fromEmail(c.body) === email);
      if (!already) await gh('POST', `/issues/${number}/comments`, { body: `${from}\n<!-- library-metoo -->\nMe too.` });
      return json(200, { ok: true });
    }
    if (action === 'reply') {
      const text = clean(body.text);
      if (!text) return json(400, { error: 'Write your reply first.' });
      if (text.length > ideaLimits.text) return json(400, { error: `Keep it under ${ideaLimits.text} characters.` });
      await gh('POST', `/issues/${number}/comments`, { body: `${from}\n${text}` });
      return json(200, { ok: true });
    }
    if (action === 'answer') {
      if (!canAct(env, email)) return json(403, { error: 'Only editors can answer an idea.' });
      if (!Object.hasOwn(ideaAnswers, String(body.status))) return json(400, { error: 'Choose Planned, Not now or Done.' });
      const text = clean(body.text ?? '');
      if (text.length > ideaLimits.text) return json(400, { error: `Keep it under ${ideaLimits.text} characters.` });
      // Closed first, so a failure part way never leaves an open idea that looks answered.
      await gh('PATCH', `/issues/${number}`, { state: 'closed', state_reason: body.status === 'not-now' ? 'not_planned' : 'completed' });
      await gh('POST', `/issues/${number}/comments`, { body: `<!-- library-idea-answer ${JSON.stringify({ status: body.status, by: email })} -->\n${text || ideaAnswers[body.status]}` });
      return json(200, { ok: true });
    }
    return json(400, { error: 'That action is not known.' });
  } catch { return json(502, { error: 'That could not be saved. Try again in a minute.' }); }
}
