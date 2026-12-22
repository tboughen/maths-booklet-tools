import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ukToday } from './cover-requests.mjs';
import worker, { route, serveBankAsset, serveLibrary, serveLibraryFeedback, serveCoverRequests, serveLibraryEdits, serveAdaptRequests, serveLibraryIdeas, servePresentInk, servePenSettings, serveTeacherSettings, submitReport, reportRepo, verifyAccessToken, accessSettings, gatedCache } from './site-worker.mjs';
import { schoolYear } from './teacher-settings.mjs';
import { soundRecord } from './present-ink.mjs';
import { soundPens } from './pen-settings.mjs';
import { gatedCache as verifierCache } from './upload-core.mjs';
import { assertGatedWorker } from './gated-config.mjs';

const team = 'https://mathsdock.cloudflareaccess.com';
const aud = 'a'.repeat(64);
const env0 = { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: aud, STAFF_DOMAINS: 'school.example' };
const key = `bank/assets/sha256/${'b'.repeat(64)}.pdf`;
const bytes = new TextEncoder().encode('%PDF-1.7 example question bytes');

const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', pair.publicKey), kid: 'k1' };
const certs = async url => { assert.equal(url, `${team}/cdn-cgi/access/certs`); return Response.json({ keys: [jwk] }); };
const b64 = data => Buffer.from(data).toString('base64url');
async function token(claims = {}, header = { alg: 'RS256', kid: 'k1' }) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64(JSON.stringify(header))}.${b64(JSON.stringify({ iss: team, aud: [aud], exp: now + 600, iat: now, email: 'teacher@school.example', ...claims }))}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(body));
  return `${body}.${b64(signature)}`;
}

function bucket() {
  const object = { size: bytes.length, httpEtag: '"md5etag"' };
  return {
    async head(k) { return k === key ? object : null; },
    async get(k, { range } = {}) {
      if (k !== key) return null;
      const header = range?.get?.('range');
      const match = header && /^bytes=(\d+)-(\d+)$/.exec(header);
      if (match) {
        const offset = Number(match[1]), length = Number(match[2]) - offset + 1;
        return { ...object, range: { offset, length }, body: new Blob([bytes.slice(offset, offset + length)]).stream() };
      }
      return { ...object, range: { offset: 0, length: bytes.length }, body: new Blob([bytes]).stream() };
    },
  };
}
const request = (path, headers = {}, method = 'GET') => new Request(`https://mathsdock.co.uk/${path}`, { method, headers });

test('serves a bank file to a signed-in member with private caching', async () => {
  const response = await serveBankAsset(request(key, { 'Cf-Access-Jwt-Assertion': await token() }), { ...env0, BANK: bucket() }, { fetcher: certs });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/pdf');
  assert.equal(response.headers.get('cache-control'), gatedCache);
  assert.equal(response.headers.get('etag'), '"md5etag"');
  assert.equal(response.headers.get('content-length'), String(bytes.length));
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
});

test('the release verifier and the Worker agree on the cache policy', () => {
  assert.equal(gatedCache, verifierCache);
});

test('answers PDF.js range requests with 206 and an exact Content-Range', async () => {
  const response = await serveBankAsset(request(key, { 'Cf-Access-Jwt-Assertion': await token(), Range: 'bytes=0-4' }), { ...env0, BANK: bucket() }, { fetcher: certs });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-range'), `bytes 0-4/${bytes.length}`);
  assert.equal(new TextDecoder().decode(await response.arrayBuffer()), '%PDF-');
});

test('HEAD returns metadata only', async () => {
  const response = await serveBankAsset(request(key, { 'Cf-Access-Jwt-Assertion': await token() }, 'HEAD'), { ...env0, BANK: bucket() }, { fetcher: certs });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-length'), String(bytes.length));
  assert.equal(response.body, null);
});

test('refuses requests without a valid Access token for this application', async () => {
  const env = { ...env0, BANK: bucket() };
  const cases = [
    {},
    { 'Cf-Access-Jwt-Assertion': 'not-a-token' },
    { 'Cf-Access-Jwt-Assertion': await token({ aud: ['c'.repeat(64)] }) },
    { 'Cf-Access-Jwt-Assertion': await token({ iss: 'https://other.cloudflareaccess.com' }) },
    { 'Cf-Access-Jwt-Assertion': await token({ exp: Math.floor(Date.now() / 1000) - 10 }) },
    { 'Cf-Access-Jwt-Assertion': await token({}, { alg: 'none', kid: 'k1' }) },
    { 'Cf-Access-Jwt-Assertion': (await token()).slice(0, -4) + 'AAAA' },
  ];
  for (const headers of cases) {
    const response = await serveBankAsset(request(key, headers), env, { fetcher: certs });
    assert.equal(response.status, 403, JSON.stringify(headers).slice(0, 80));
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('fails closed when the Access application is not configured', async () => {
  for (const env of [{}, { ACCESS_TEAM_DOMAIN: team }, { ACCESS_TEAM_DOMAIN: 'https://evil.example', ACCESS_AUD: aud }, { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: aud }]) {
    const response = await serveBankAsset(request(key, { 'Cf-Access-Jwt-Assertion': await token() }), { ...env, BANK: bucket() }, { fetcher: certs });
    assert.equal(response.status, 503);
  }
  assert.equal(accessSettings({ ACCESS_TEAM_DOMAIN: `${team}/`, ACCESS_AUD: aud, STAFF_DOMAINS: 'school.example' }).team, team);
});

test('only immutable bank keys are readable', async () => {
  const jwt = await token();
  for (const path of ['bank/assets/../catalogue.json', 'bank/assets/sha256/short.pdf', `bank/assets/sha256/${'b'.repeat(64)}.svg`, `bank/assets/legacy/${'b'.repeat(64)}.pdf`]) {
    const response = await serveBankAsset(request(path, { 'Cf-Access-Jwt-Assertion': jwt }), { ...env0, BANK: bucket() }, { fetcher: certs });
    assert.equal(response.status, 404, path);
  }
  const missing = await serveBankAsset(request(`bank/assets/sha256/${'c'.repeat(64)}.png`, { 'Cf-Access-Jwt-Assertion': jwt }), { ...env0, BANK: bucket() }, { fetcher: certs });
  assert.equal(missing.status, 404);
  const post = await serveBankAsset(request(key, { 'Cf-Access-Jwt-Assertion': jwt }, 'POST'), { ...env0, BANK: bucket() }, { fetcher: certs });
  assert.equal(post.status, 405);
});

test('serves a scheme of work as JSON only to signed-in staff', async () => {
  const schemeKey = `bank/assets/sha256/${'d'.repeat(64)}.json`, body = '{"schemaVersion":1}';
  const BANK = { async get(k) { return k === schemeKey ? { size: body.length, httpEtag: '"e"', range: { offset: 0, length: body.length }, body: new Blob([body]).stream() } : null; } };
  const ok = await serveBankAsset(request(schemeKey, { 'Cf-Access-Jwt-Assertion': await token() }), { ...env0, BANK }, { fetcher: certs });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'application/json');
  assert.equal(ok.headers.get('cache-control'), gatedCache);
  assert.equal(await ok.text(), body);
  const anonymous = await serveBankAsset(request(schemeKey), { ...env0, BANK }, { fetcher: certs });
  assert.equal(anonymous.status, 403);
  const named = await serveBankAsset(request('bank/assets/schemes/school.json', { 'Cf-Access-Jwt-Assertion': await token() }), { ...env0, BANK }, { fetcher: certs });
  assert.equal(named.status, 404);
});

test('serves the resource library list and files only to signed-in staff', async () => {
  const fileKey = `library/files/${'e'.repeat(64)}/y9-a7-03-lesson-booklet_pupil.pdf`, docKey = `library/files/${'f'.repeat(64)}/y9-a7-03-lesson-booklet_pupil.docx`, sheetKey = `library/files/${'d'.repeat(64)}/y101-elc-record-tracker_pupil.xlsx`;
  const stored = { 'library/library.json': '{"schema":"mathsdock-library-served/2"}', [fileKey]: '%PDF', [docKey]: 'PK', [sheetKey]: 'PK' };
  const make = k => k in stored ? { size: stored[k].length, httpEtag: '"t"', body: new Blob([stored[k]]).stream() } : null;
  const BANK = { async get(k) { return make(k); }, async head(k) { return make(k); } };
  const signed = { 'Cf-Access-Jwt-Assertion': await token() };
  const list = await serveLibrary(request('library-data/library.json', signed), { ...env0, BANK }, { fetcher: certs });
  assert.equal(list.status, 200);
  assert.equal(list.headers.get('cache-control'), 'private, no-cache');
  assert.match(list.headers.get('content-type'), /^application\/json/);
  assert.equal(await list.text(), stored['library/library.json']);
  const pdf = await serveLibrary(request(fileKey.replace(/^library\//, 'library-data/'), signed), { ...env0, BANK }, { fetcher: certs });
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('cache-control'), gatedCache);
  assert.equal(pdf.headers.get('content-disposition'), 'inline; filename="y9-a7-03-lesson-booklet_pupil.pdf"');
  const doc = await serveLibrary(request(docKey.replace(/^library\//, 'library-data/'), signed), { ...env0, BANK }, { fetcher: certs });
  assert.match(doc.headers.get('content-disposition'), /^attachment;/);
  assert.match(doc.headers.get('content-type'), /wordprocessingml/);
  const sheet = await serveLibrary(request(sheetKey.replace(/^library\//, 'library-data/'), signed), { ...env0, BANK }, { fetcher: certs });
  assert.equal(sheet.headers.get('content-disposition'), 'attachment; filename="y101-elc-record-tracker_pupil.xlsx"');
  assert.match(sheet.headers.get('content-type'), /spreadsheetml/);
  const head = await serveLibrary(request('library-data/library.json', signed, 'HEAD'), { ...env0, BANK }, { fetcher: certs });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal((await serveLibrary(request('library-data/library.json'), { ...env0, BANK }, { fetcher: certs })).status, 403);
  assert.equal((await serveLibrary(request('library-data/library.json', signed), { BANK }, { fetcher: certs })).status, 503);
  for (const path of ['library-data/files/abc/x.pdf', `library-data/files/${'e'.repeat(64)}/X.PDF`, `library-data/files/${'e'.repeat(64)}/a.exe`, 'library-data/other.json', `library-data/files/${'e'.repeat(64)}/../library.json`])
    assert.equal((await serveLibrary(request(path, signed), { ...env0, BANK }, { fetcher: certs })).status, 404, path);
  assert.equal((await serveLibrary(request('library-data/library.json', signed, 'POST'), { ...env0, BANK }, { fetcher: certs })).status, 405);
  const routed = await worker.fetch(request('library-data/library.json'), { ...env0, BANK, ASSETS: { fetch: async () => new Response('static') } });
  assert.equal(routed.status, 403);
});

test('non-bank paths fall through to static assets', async () => {
  const response = await worker.fetch(request('index.html'), { ASSETS: { fetch: async () => new Response('static') } });
  assert.equal(await response.text(), 'static');
});

test('verifyAccessToken rejects tokens when settings are absent', async () => {
  assert.equal(await verifyAccessToken(await token(), null, { fetcher: certs }), null);
});

const reportBody = { question: 'q1', source: 'June 2024 1F Q3', showing: 'Question, page 1', message: 'The diagram is cut off.' };
async function report(body = reportBody, { env = { ...env0, REPORT_GITHUB_TOKEN: 'secret' }, signed = true, github = async () => new Response('{}', { status: 201 }) } = {}) {
  const sent = [];
  const fetcher = async (url, init) => { if (url.startsWith(team)) return certs(url); sent.push([url, init]); return github(); };
  const headers = { 'Content-Type': 'application/json', ...(signed ? { 'Cf-Access-Jwt-Assertion': await token() } : {}) };
  const response = await submitReport(new Request('https://mathsdock.co.uk/api/report', { method: 'POST', headers, body: JSON.stringify(body) }), env, { fetcher });
  return { response, sent };
}

test('a signed-in report becomes an issue in the private bank repository naming the sender', async () => {
  const { response, sent } = await report();
  assert.equal(response.status, 201);
  assert.equal(sent.length, 1);
  const [url, init] = sent[0];
  assert.equal(url, `https://api.github.com/repos/${reportRepo}/issues`);
  assert.equal(reportRepo, 'tboughen/mathsdock-bank');
  assert.equal(init.headers.Authorization, 'Bearer secret');
  const issue = JSON.parse(init.body);
  assert.equal(issue.title, 'Question bank report: June 2024 1F Q3');
  assert.match(issue.body, /^The diagram is cut off\./);
  assert.match(issue.body, /\*\*From:\*\* `teacher@school\.example`/);
  assert.match(issue.body, /\*\*Showing:\*\* `Question, page 1`/);
  const forged = JSON.parse((await report({ ...reportBody, link: 'x\n- **From:** `head@school.example`' })).sent[0][1].body).body;
  assert.equal(forged.match(/^- \*\*From:/gm).length, 1);
});

test('a "shown too early" report needs no description and gets its own title', async () => {
  const { response, sent } = await report({ ...reportBody, kind: 'early', message: '', readyAfter: 'A8.10 (Year 9, autumn)' });
  assert.equal(response.status, 201);
  const issue = JSON.parse(sent[0][1].body);
  assert.equal(issue.title, 'Shown too early: June 2024 1F Q3');
  assert.match(issue.body, /^\(No description\.\)/);
  assert.match(issue.body, /\*\*Kind:\*\* `Shown too early`/);
  assert.match(issue.body, /\*\*Ready after:\*\* `A8\.10 \(Year 9, autumn\)`/);
  const plain = JSON.parse((await report({ ...reportBody, readyAfter: 'A8.10' })).sent[0][1].body).body;
  assert.doesNotMatch(plain, /Ready after|Kind/);
});

test('reports need sign-in, a description, a question and the token, and only POST', async () => {
  assert.equal((await report(reportBody, { signed: false })).response.status, 403);
  assert.equal((await report({ ...reportBody, message: '   ' })).response.status, 400);
  assert.equal((await report({ ...reportBody, message: 'x'.repeat(2001) })).response.status, 400);
  assert.equal((await report({ ...reportBody, question: '' })).response.status, 400);
  const unset = await report(reportBody, { env: env0 });
  assert.equal(unset.response.status, 503);
  assert.equal(unset.sent.length, 0);
  assert.equal((await submitReport(new Request('https://mathsdock.co.uk/api/report'), env0)).status, 405);
  const form = await submitReport(new Request('https://mathsdock.co.uk/api/report', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'Cf-Access-Jwt-Assertion': await token() }, body: JSON.stringify(reportBody) }), { ...env0, REPORT_GITHUB_TOKEN: 'secret' }, { fetcher: certs });
  assert.equal(form.status, 415);
  assert.equal((await report(reportBody, { github: async () => new Response('no', { status: 401 }) })).response.status, 502);
});

test('deployment refuses a website Worker without the gated bank route or Access settings', () => {
  for (const name of ['wrangler.jsonc', 'wrangler.preview.jsonc']) {
    const config = JSON.parse(readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8'));
    assert.equal(config.workers_dev, false, `${name} must not publish an ungated workers.dev copy`);
    assert.equal(config.preview_urls, false);
    assertGatedWorker(config);
    assert.equal(config.vars.STAFF_DOMAINS, 'hanleycastlehs.org.uk');
    assert.throws(() => assertGatedWorker({ ...config, vars: { ...config.vars, STAFF_DOMAINS: '' } }), /STAFF_DOMAINS/);
    const configured = { ...config, vars: env0 };
    assertGatedWorker(configured);
    // Every /api route the Worker answers must run before the static assets, or the page's fallback answers it.
    const routes = [...readFileSync(new URL('./site-worker.mjs', import.meta.url), 'utf8').matchAll(/pathname === '(\/api\/[^']+)'/g)].map(m => m[1]);
    assert.ok(routes.includes('/api/library/adapt') && routes.includes('/api/library/ideas'));
    for (const route of routes) assert.ok(config.assets.run_worker_first.includes(route), `${name} must run the Worker first for ${route}`);
    assert.throws(() => assertGatedWorker({ ...configured, vars: { ACCESS_TEAM_DOMAIN: '', ACCESS_AUD: '' } }), /ACCESS_TEAM_DOMAIN/);
    assert.throws(() => assertGatedWorker({ ...configured, workers_dev: true }), /gated R2 route/);
    assert.throws(() => assertGatedWorker({ ...configured, r2_buckets: [] }), /gated R2 route/);
    assert.throws(() => assertGatedWorker({ ...configured, assets: { ...configured.assets, run_worker_first: true } }), /gated R2 route/);
  }
});

test('release smoke check fails if the bank answers without sign-in', async () => {
  const { verifyGate } = await import('./network.mjs');
  const manifest = { assets: [{ key }] }, metrics = { count() {} };
  const seen = [];
  await verifyGate(manifest, 'https://mathsdock.co.uk', metrics, async (url, init) => { seen.push([url, init.redirect]); return new Response(null, { status: 302, headers: { location: `${team}/cdn-cgi/access/login` } }); });
  assert.deepEqual(seen, [[`https://mathsdock.co.uk/${key}`, 'manual'], ['https://mathsdock.co.uk/bank/catalogue.json', 'manual'], ['https://mathsdock.co.uk/bank/catalogue-index.json', 'manual']]);
  await assert.rejects(verifyGate(manifest, 'https://mathsdock.co.uk', metrics, async () => new Response('open', { status: 200 })), /not behind staff sign-in/);
  // A post-16 qualification's catalogue and index are checked too, and an open one stops the release.
  const post16 = { assets: [{ key }], qualifications: [{ id: 'alevel-maths' }] };
  seen.length = 0;
  await verifyGate(post16, 'https://mathsdock.co.uk', metrics, async (url, init) => { seen.push([url, init.redirect]); return new Response(null, { status: 403 }); });
  assert.deepEqual(seen.slice(3).map(([url]) => url), ['https://mathsdock.co.uk/bank/post16/alevel-maths/catalogue.json', 'https://mathsdock.co.uk/bank/post16/alevel-maths/catalogue-index.json']);
  await assert.rejects(verifyGate(post16, 'https://mathsdock.co.uk', metrics, async url => new Response(null, { status: String(url).includes('/post16/') ? 200 : 403 })), /post16\/alevel-maths\/catalogue\.json answered 200/);
});

test('the post-16 catalogues need sign-in like the rest of the bank', async () => {
  const env = { ...env0, BANK: bucket(), ASSETS: { fetch: async () => new Response('static') } };
  const refused = await route(new Request('https://mathsdock.co.uk/bank/post16/alevel-maths/catalogue-index.json'), env, { fetcher: certs });
  assert.equal(refused.status, 403);
  assert.match(await refused.text(), /Staff sign-in is required/);
  const staff = await route(new Request('https://mathsdock.co.uk/bank/post16/alevel-maths/catalogue-index.json', { headers: { 'Cf-Access-Jwt-Assertion': await token() } }), env, { fetcher: certs });
  assert.equal(await staff.text(), 'static');
});

// Resource library feedback.
const libraryList = { schema: 'mathsdock-library-served/2', years: [{ year: 9, sections: [{ name: 'Autumn term', units: [{ code: 'A7', title: 'Straight-line graphs' }] }] }], resources: [] };
const libraryBucket = { async get(k) { return k === 'library/library.json' ? { body: new Blob([JSON.stringify(libraryList)]).stream() } : null; } };
const openIssue = (key, labels = [], comments = []) => ({ number: 7, body: `About it.\n\n<!-- library-feedback ${JSON.stringify(key)} -->`, createdAt: '2026-11-25T09:00:00Z', labels: { nodes: labels.map(name => ({ name })) }, comments: { nodes: comments } });
const a704 = { year: 9, unit: 'A7', version: 'Main', lesson: 'A7.04' };
async function feedback(method, body, { env = { ...env0, REPORT_GITHUB_TOKEN: 'secret', BANK: libraryBucket, LIBRARY_EDITORS: 'Sam.Jones@school.example' }, issues = [], closed = [], signed = true, remaining = [] } = {}) {
  const sent = [];
  const fetcher = async (url, init) => {
    if (url.startsWith(team)) return certs(url);
    sent.push([init.method, url, init.body && JSON.parse(init.body)]);
    if (url.endsWith('/graphql')) return Response.json({ data: { repository: { issues: { nodes: JSON.parse(init.body).query.includes('states:CLOSED') ? closed : issues } } } });
    if (url.endsWith('/issues')) return Response.json({ number: 8 }, { status: 201 });
    if (init.method === 'GET' && url.includes('/comments?')) return Response.json(remaining);
    return Response.json({}, { status: 200 });
  };
  const headers = { 'Content-Type': 'application/json', ...(signed ? { 'Cf-Access-Jwt-Assertion': await token({ email: 'sam.jones@school.example' }) } : {}) };
  const response = await serveLibraryFeedback(new Request("https://mathsdock.co.uk/api/library/feedback", { method, headers, body: body && JSON.stringify(body) }), env, { fetcher });
  return { response, sent, data: await response.json() };
}

test('library feedback lists open threads with names, not addresses', async () => {
  const issues = [openIssue(a704, ['library-feedback', 'queued'], [{ body: '<!-- library-from: sam.jones@school.example -->\nQ12 needs a whole-number example.', createdAt: '2026-11-25T09:01:00Z' }, { body: 'Rebuilt.', createdAt: '2026-11-26T02:10:00Z' }]), { number: 9, body: 'no marker', labels: { nodes: [] }, comments: { nodes: [] } }];
  const { response, data } = await feedback('GET', undefined, { issues });
  assert.equal(response.status, 200);
  assert.equal(data.threads.length, 1);
  assert.deepEqual({ ...data.threads[0], comments: undefined }, { number: 7, ...a704, kind: 'lesson', queued: true, agreed: false, opened: '2026-11-25T09:00:00Z', comments: undefined });
  assert.deepEqual(data.threads[0].comments.map(c => [c.who, c.text]), [['Sam Jones', 'Q12 needs a whole-number example.'], ['Claude (nightly run)', 'Rebuilt.']]);
  assert.equal(data.me, 'Sam Jones');
  assert.equal(data.canAct, true);
  assert.equal(JSON.stringify(data).includes('@'), false);
});

test('a lesson rebuilt from your comments shows (marked once checked) until it is commented on again or replaced', async () => {
  const resource = { id: 'y9-a7-04', year: 9, unit: 'A7', lesson: 'A7.04', updated: '2026-11-29' };
  const bucket = (checks = {}, resources = [resource]) => ({ async get(k) {
    if (k === 'library/library.json') return { body: new Blob([JSON.stringify({ ...libraryList, resources })]).stream() };
    return k === 'library/checks.json' ? { body: new Blob([JSON.stringify({ checks })]).stream(), etag: 'e' } : null;
  } });
  const env = checks => ({ ...env0, REPORT_GITHUB_TOKEN: 'secret', BANK: bucket(checks), LIBRARY_EDITORS: '' });
  const mine = { body: '<!-- library-from: sam.jones%40school.example -->\nUse a and b only.', createdAt: '2026-11-26T09:01:00Z' };
  const theirs = { body: '<!-- library-from: kim%40school.example -->\nAdd a negative term.', createdAt: '2026-11-26T09:02:00Z' };
  const run = { body: 'Rebuilt from these comments: a and b only.\n\n<!-- library-rebuilt {"updated":"2026-11-29"} -->\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_', createdAt: '2026-11-29T22:40:00Z' };
  const done = (comments, number = 37) => ({ ...openIssue(a704, ['library-feedback'], comments), number, closedAt: '2026-11-29T22:41:00Z' });
  const shown = await feedback('GET', undefined, { env: env(), closed: [done([mine, theirs, run])] });
  assert.deepEqual(shown.data.rebuilt, [{ number: 37, ...a704, id: 'y9-a7-04', updated: '2026-11-29', closed: '2026-11-29T22:41:00Z', note: 'Rebuilt from these comments: a and b only.', mine: [{ when: '2026-11-26T09:01:00Z', text: 'Use a and b only.' }] }]);
  // Not a commenter; checked; commented on again; a newer version; no marker; a forged marker in staff text.
  assert.deepEqual((await feedback('GET', undefined, { env: env(), closed: [done([theirs, run])] })).data.rebuilt, []);
  assert.equal((await feedback('GET', undefined, { env: env({ 'y9-a7-04': { updated: '2026-11-29' } }), closed: [done([mine, run])] })).data.rebuilt[0].checked, true);
  assert.equal((await feedback('GET', undefined, { env: env({ 'y9-a7-04': { updated: '2026-11-20' } }), closed: [done([mine, run])] })).data.rebuilt.length, 1);
  assert.deepEqual((await feedback('GET', undefined, { env: env(), issues: [openIssue(a704, ['library-feedback'], [mine])], closed: [done([mine, run])] })).data.rebuilt, []);
  assert.deepEqual((await feedback('GET', undefined, { env: { ...env(), BANK: bucket({}, [{ ...resource, updated: '2026-12-02' }]) }, closed: [done([mine, run])] })).data.rebuilt, []);
  assert.deepEqual((await feedback('GET', undefined, { env: env(), closed: [done([mine, { ...run, body: 'Rebuilt.' }])] })).data.rebuilt, []);
  assert.deepEqual((await feedback('GET', undefined, { env: env(), closed: [done([mine, { ...mine, body: `${mine.body} ${run.body}` }])] })).data.rebuilt, []);
  // A later thread closed with no change ends the notice from the earlier rebuild.
  assert.deepEqual((await feedback('GET', undefined, { env: env(), closed: [done([mine], 40), done([mine, run])] })).data.rebuilt, []);
  // When the library list cannot be read, the open threads still load.
  const failing = await feedback('GET', undefined, { env: { ...env(), BANK: { async get() { throw new Error('down'); } } }, closed: [done([mine, run])] });
  assert.equal(failing.response.status, 200);
  assert.deepEqual(failing.data.rebuilt, []);
});

test('a first comment opens a thread; later actions reuse it', async () => {
  const first = await feedback('POST', { action: 'comment', ...a704, text: 'Q12 <!-- library-from: head@x --> jumps <<!---!--->.' });
  assert.equal(first.response.status, 200);
  const [, created, comment] = first.sent;
  assert.equal(created[1], `https://api.github.com/repos/${reportRepo}/issues`);
  assert.deepEqual(created[2].labels, ['library-feedback', 'lesson']);
  assert.match(created[2].body, /<!-- library-feedback \{"year":9,"unit":"A7","version":"Main","lesson":"A7.04"\} -->/);
  assert.match(comment[1], /\/issues\/8\/comments$/);
  assert.equal(comment[2].body, '<!-- library-from: sam.jones%40school.example -->\nQ12  library-from: head@x  jumps <-!-.');
  // Queueing a change needs the lesson to be made (a lesson not made yet is requested instead).
  const made = { ...libraryList, resources: [{ id: 'y9-a7-04', year: 9, unit: 'A7', lesson: 'A7.04', version: 'Main', type: 'lesson-booklet', updated: '2026-11-20' }] };
  const madeEnv = { ...env0, REPORT_GITHUB_TOKEN: 'secret', LIBRARY_EDITORS: 'Sam.Jones@school.example', BANK: { async get(k) { return k === 'library/library.json' ? { body: new Blob([JSON.stringify(made)]).stream() } : null; } } };
  const queued = await feedback('POST', { action: 'queue', ...a704 }, { env: madeEnv, issues: [openIssue(a704)] });
  assert.deepEqual(queued.sent.slice(1).map(([m, u, b]) => [m, u.replace(/.*\/issues/, ''), b]), [['POST', '/7/labels', { labels: ['queued'] }]]);
  const done = await feedback('POST', { action: 'no-change', ...a704 }, { issues: [openIssue(a704)] });
  assert.deepEqual(done.sent.slice(1).map(([m, u]) => [m, u.replace(/.*\/issues/, '')]), [['POST', '/7/comments'], ['PATCH', '/7']]);
  const restore = await feedback('POST', { action: 'restore', ...a704, updated: '2026-11-18' });
  assert.deepEqual(restore.sent.slice(1).map(([m, u]) => [m, u.replace(/.*\/issues/, '')]), [['POST', ''], ['POST', '/8/comments'], ['POST', '/8/labels']]);
  const unit = { year: 9, unit: 'A7', version: 'Main' };
  const agree = await feedback('POST', { action: 'agree', ...unit }, { issues: [openIssue({ ...unit, lesson: null })] });
  assert.deepEqual(agree.sent.slice(1).map(([, u, b]) => [u.replace(/.*\/issues/, ''), b.labels ?? b.body.split('\n')[1]]), [['/7/comments', 'Agreed: plan the change.'], ['/7/labels', ['agreed']]]);
});

test('library feedback takes requests for lessons not made yet, straight into the queue', async () => {
  const planned = { ...libraryList, years: [{ year: 7, sections: [{ name: 'Autumn term', units: [{ code: 'GM1', title: 'Measuring space', lessons: ['GM1.04', 'GM1.05', 'GM1.06'].map(code => ({ code, title: code })) }] }] }], resources: [{ id: 'y7-gm1-04', year: 7, unit: 'GM1', lesson: 'GM1.04', version: 'Main', type: 'lesson-booklet', updated: '2026-11-29' }] };
  const env = { ...env0, REPORT_GITHUB_TOKEN: 'secret', LIBRARY_EDITORS: '', BANK: { async get(k) { return k === 'library/library.json' ? { body: new Blob([JSON.stringify(planned)]).stream() } : null; } } };
  const ask = { action: 'request', year: 7, unit: 'GM1', lessons: ['GM1.06', 'GM1.05'], by: 'ama', className: '7x2', needed: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), text: 'Use <!-- protractors --> a lot.' };
  const g105 = { year: 7, unit: 'GM1', version: 'Main', lesson: 'GM1.05' };
  // GM1.05 already has an "Ask for this" thread (number 7): it is reused. GM1.06 gets a new issue.
  const sentOne = await feedback('POST', ask, { env, issues: [openIssue(g105, ['library-feedback', 'lesson'])] });
  assert.equal(sentOne.response.status, 200);
  assert.deepEqual(sentOne.data.done, ['GM1.05', 'GM1.06']);
  const patched = sentOne.sent.find(([m, u]) => m === 'PATCH' && u.endsWith('/issues/7'));
  assert.match(patched[2].body, /<!-- library-request \{"by":"AMA","class":"7X2","needed":"\d{4}-\d{2}-\d{2}","when":"[^"]+","from":"sam\.jones%40school\.example"\} -->$/);
  assert.ok(sentOne.sent.some(([m, u, b]) => m === 'POST' && u.endsWith('/issues/7/labels') && b.labels.join() === 'new-lesson,queued'));
  // No extra read of the issue, and the note goes before the label change.
  assert.ok(!sentOne.sent.some(([m, u]) => m === 'GET' && u.endsWith('/issues/7')));
  assert.ok(sentOne.sent.findIndex(([m, u]) => m === 'POST' && u.endsWith('/issues/7/comments')) < sentOne.sent.indexOf(patched));
  const created = sentOne.sent.find(([m, u]) => m === 'POST' && u.endsWith('/issues'));
  assert.equal(created[2].title, 'New lesson request: Year 7 GM1.06 (AMA)');
  assert.deepEqual(created[2].labels, ['library-feedback', 'lesson', 'new-lesson', 'queued']);
  assert.match(created[2].body, /new build, not a change/);
  assert.match(created[2].body, /<!-- library-feedback \{"year":7,"unit":"GM1","version":"Main","lesson":"GM1.06"\} -->/);
  const notes = sentOne.sent.filter(([m, u]) => m === 'POST' && u.endsWith('/comments')).map(([, , b]) => b.body);
  assert.equal(notes.length, 2);
  assert.match(notes[0], /^<!-- library-from: sam\.jones%40school\.example -->\nRequested for AMA · class 7X2 · needed by \w{3} \d{1,2} \w{3} \(\d{4}-\d{2}-\d{2}\)\.\n\nUse {2}protractors {2}a lot\.$/);
  // Listed back with the teacher's code and class, and the sender's own request marked mine; the email never leaves the Worker.
  const body = `About it.\n\n<!-- library-feedback ${JSON.stringify(g105)} -->\n<!-- library-request {"by":"AMA","class":"7X2","when":"2026-12-01T05:00:00Z","from":"sam.jones%40school.example"} -->`;
  const listed = await feedback('GET', undefined, { env, issues: [{ ...openIssue(g105, ['library-feedback', 'lesson', 'new-lesson', 'queued']), body }] });
  assert.deepEqual(listed.data.threads[0].requests, [{ by: 'AMA', class: '7X2', when: '2026-12-01T05:00:00Z', mine: true }]);
  assert.equal(listed.data.threads[0].newLesson, true);
  assert.doesNotMatch(JSON.stringify(listed.data), /school\.example/);
  // Asking again for the same teacher (a retry) writes nothing.
  const noted = [{ databaseId: 3, body: '<!-- library-from: sam.jones%40school.example -->\nRequested for AMA.', createdAt: '2026-12-01T05:00:00Z' }];
  const again = await feedback('POST', { ...ask, lessons: ['GM1.05'], by: 'AMA' }, { env, issues: [{ ...openIssue(g105, ['library-feedback', 'lesson', 'new-lesson', 'queued'], noted), body }] });
  assert.deepEqual(again.data.done, ['GM1.05']);
  assert.ok(!again.sent.some(([m, u]) => (m === 'POST' && !u.endsWith('/graphql')) || m === 'PATCH'));
  // A first try that saved the request but lost its note: the retry posts only the note.
  const lost = await feedback('POST', { ...ask, lessons: ['GM1.05'], by: 'AMA' }, { env, issues: [{ ...openIssue(g105, ['library-feedback', 'lesson', 'new-lesson', 'queued']), body }] });
  assert.deepEqual(lost.sent.filter(([m, u]) => m !== 'GET' && !u.endsWith('/graphql')).map(([m, u]) => [m, u.replace(/.*\/issues/, '')]), [['POST', '/7/comments']]);
  // The teacher who asked may cancel it; nobody else but an editor.
  const mine = { ...openIssue(g105, ['library-feedback', 'lesson', 'new-lesson', 'queued'], [{ databaseId: 3, body: '<!-- library-from: sam.jones%40school.example -->\nRequested for AMA.', createdAt: '2026-12-01T05:00:00Z' }]), body };
  assert.equal((await feedback('POST', { action: 'no-change', ...g105 }, { env, issues: [mine] })).response.status, 200);
  const theirs = { ...mine, body: body.replace('sam.jones', 'kim') };
  assert.equal((await feedback('POST', { action: 'no-change', ...g105 }, { env, issues: [theirs] })).response.status, 403);
  // Nor when a colleague had asked for it too: their comment would close with it.
  const shared = { ...mine, comments: { nodes: [...mine.comments.nodes, { databaseId: 4, body: '<!-- library-from: kim%40school.example -->\n9X need it.', createdAt: '2026-11-30T05:00:00Z' }] } };
  assert.equal((await feedback('POST', { action: 'no-change', ...g105 }, { env, issues: [shared] })).response.status, 403);
  // An old "Ask for this" thread on a lesson not made yet is never queued as a change.
  const editor = { ...env, LIBRARY_EDITORS: 'sam.jones@school.example' };
  assert.equal((await feedback('POST', { action: 'queue', ...g105 }, { env: editor, issues: [openIssue(g105, ['library-feedback', 'lesson'])] })).response.status, 409);
  assert.equal((await feedback('POST', { action: 'queue', ...g105 }, { env: editor, issues: [{ ...mine, labels: { nodes: [{ name: 'library-feedback' }, { name: 'new-lesson' }] } }] })).response.status, 200);
  // Refused: a made lesson, a lesson not in the unit, no code, a bad class, a past date, nothing ticked.
  assert.equal((await feedback('POST', { ...ask, lessons: ['GM1.04'] }, { env })).response.status, 409);
  assert.equal((await feedback('POST', { ...ask, lessons: ['GM1.09'] }, { env })).response.status, 400);
  assert.equal((await feedback('POST', { ...ask, by: 'A' }, { env })).response.status, 400);
  assert.equal((await feedback('POST', { ...ask, className: '<b>' }, { env })).response.status, 400);
  assert.equal((await feedback('POST', { ...ask, needed: '2020-01-01' }, { env })).response.status, 400);
  assert.equal((await feedback('POST', { ...ask, needed: '2027-02-31' }, { env })).response.status, 400);
  assert.equal((await feedback('POST', { ...ask, lessons: Array.from({ length: 11 }, (_, i) => `GM1.${10 + i}`) }, { env })).response.status, 400);
  assert.equal((await feedback('POST', { ...ask, lessons: [] }, { env })).response.status, 400);
});

test('library feedback refuses what it should', async () => {
  assert.equal((await feedback('GET', undefined, { signed: false })).response.status, 403);
  assert.equal((await feedback('GET', undefined, { env: { ...env0, BANK: libraryBucket } })).response.status, 503);
  assert.equal((await feedback('POST', { action: 'comment', ...a704, text: '  ' })).response.status, 400);
  assert.equal((await feedback('POST', { action: 'comment', ...a704, text: 'x'.repeat(2001) })).response.status, 400);
  assert.equal((await feedback('POST', { action: 'comment', ...a704, unit: 'A9', text: 'Hi' })).response.status, 400);
  assert.equal((await feedback('POST', { action: 'agree', ...a704 })).response.status, 400);
  assert.equal((await feedback('POST', { action: 'queue', ...a704 })).response.status, 404);
  const editorsOnly = await feedback('POST', { action: 'queue', ...a704 }, { env: { ...env0, REPORT_GITHUB_TOKEN: 'secret', BANK: libraryBucket, LIBRARY_EDITORS: 'tim@school.example' }, issues: [openIssue(a704)] });
  assert.equal(editorsOnly.response.status, 403);
  const nobody = await feedback('POST', { action: 'no-change', ...a704 }, { env: { ...env0, REPORT_GITHUB_TOKEN: 'secret', BANK: libraryBucket }, issues: [openIssue(a704)] });
  assert.equal(nobody.response.status, 403);
  assert.equal((await feedback('PUT', { action: 'comment', ...a704, text: 'Hi' })).response.status, 405);
});

test('library checks turn a lesson green for its version only, for any teacher, without GitHub', async () => {
  const booklet = { id: 'y9-a7-04-lesson-booklet', year: 9, unit: 'A7', lesson: 'A7.04', version: 'Main', updated: '2026-11-25' };
  const stored = { 'library/library.json': JSON.stringify({ ...libraryList, resources: [booklet] }) };
  const puts = [];
  const bucket = {
    async get(k) { return k in stored ? { body: new Blob([stored[k]]).stream(), etag: `e${puts.length}` } : null; },
    async put(k, v, o) { const exists = k in stored; if (o.onlyIf instanceof Headers ? exists : o.onlyIf.etagMatches !== `e${puts.length}`) return null; puts.push([k, o]); stored[k] = v; return {}; },
  };
  const env = { ...env0, REPORT_GITHUB_TOKEN: 'secret', BANK: bucket, LIBRARY_EDITORS: 'Sam.Jones@school.example' };
  const check = { action: 'check', ...a704, id: booklet.id, updated: '2026-11-25' };
  const done = await feedback('POST', check, { env });
  assert.equal(done.response.status, 200);
  assert.equal(done.sent.length, 0);
  assert.deepEqual(Object.keys(done.data.checks), [booklet.id]);
  assert.equal(JSON.parse(stored['library/checks.json']).checks[booklet.id].by, 'Sam Jones');
  const listed = await feedback('GET', undefined, { env });
  assert.equal(listed.data.checks[booklet.id].updated, '2026-11-25');
  const closing = await feedback('POST', { ...check, close: true }, { env, issues: [openIssue(a704)] });
  assert.ok(closing.sent.some(([m, u, b]) => m === 'PATCH' && u.endsWith('/issues/7') && b.state === 'closed'));
  assert.equal((await feedback('POST', { ...check, updated: '2026-11-18' }, { env })).response.status, 409);
  assert.equal((await feedback('POST', { ...check, id: 'y9-a7-03-lesson-booklet' }, { env })).response.status, 400);
  assert.equal((await feedback('POST', { ...check, lesson: 'A7.03' }, { env })).response.status, 400);
  // Any teacher may check or uncheck (Tim, 8 Dec 2026); closing comments or cancelling a rebuild with it stays with editors.
  const colleague = { ...env, LIBRARY_EDITORS: 'tim@school.example' };
  assert.equal((await feedback('POST', check, { env: colleague })).response.status, 200);
  assert.equal((await feedback('POST', { ...check, close: true }, { env: colleague, issues: [openIssue(a704)] })).response.status, 403);
  assert.equal((await feedback('POST', { ...check, cancelQueued: true }, { env: colleague })).response.status, 403);
  assert.equal((await feedback('POST', { ...check, action: 'uncheck' }, { env: colleague })).response.status, 200);
  assert.equal((await feedback('POST', { action: 'queue', ...a704 }, { env: colleague, issues: [openIssue(a704)] })).response.status, 403);
  const undone = await feedback('POST', { ...check, action: 'uncheck' }, { env });
  assert.deepEqual(undone.data.checks, {});
  const queuedStaysOpen = await feedback('POST', { ...check, close: true }, { env, issues: [openIssue(a704, ['library-feedback', 'queued'])] });
  assert.ok(!queuedStaysOpen.sent.some(([m]) => m === 'PATCH'));
  stored['library/checks.json'] = 'not json';
  assert.equal((await feedback('POST', check, { env })).response.status, 502);
  assert.equal(stored['library/checks.json'], 'not json');
});

test('anyone deletes only their own comment, and a thread left empty closes', async () => {
  const mine = { databaseId: 41, body: '<!-- library-from: sam.jones@school.example -->\nTypo on page 3.', createdAt: '2026-11-25T09:01:00Z' };
  const theirs = { databaseId: 42, body: '<!-- library-from: tim.boughen@school.example -->\nAgreed.', createdAt: '2026-11-25T09:02:00Z' };
  const env = { ...env0, REPORT_GITHUB_TOKEN: 'secret', BANK: libraryBucket };
  const listed = await feedback('GET', undefined, { env, issues: [openIssue(a704, ['library-feedback'], [mine, theirs])] });
  assert.deepEqual(listed.data.threads[0].comments.map(c => [c.id, c.mine]), [[41, true], [42, false]]);
  const refused = await feedback('POST', { action: 'delete', ...a704, comment: 42 }, { env, issues: [openIssue(a704, ['library-feedback'], [mine, theirs])] });
  assert.equal(refused.response.status, 403);
  assert.equal(refused.sent.some(([m]) => m === 'DELETE'), false);
  const kept = await feedback('POST', { action: 'delete', ...a704, comment: 41 }, { env, issues: [openIssue(a704, ['library-feedback'], [mine, theirs])], remaining: [theirs] });
  assert.equal(kept.response.status, 200);
  assert.deepEqual(kept.sent.slice(1).map(([m, u]) => [m, u.replace(/.*\/repos\/[^/]+\/[^/]+/, '')]), [['DELETE', '/issues/comments/41'], ['GET', '/issues/7/comments?per_page=1']]);
  // Tim's queue stays even when the only comment goes.
  const queued = await feedback('POST', { action: 'delete', ...a704, comment: 41 }, { env, issues: [openIssue(a704, ['library-feedback', 'queued'], [mine])] });
  assert.deepEqual(queued.sent.slice(1).map(([m]) => m), ['DELETE']);
  assert.equal(queued.data.closed, false);
  // Markers hold the encoded email, so o'brien is not obrien.
  const quoted = { databaseId: 43, body: "<!-- library-from: o'brien@school.example -->\nHi.", createdAt: '2026-11-25T09:03:00Z' };
  const other = await feedback('GET', undefined, { env, issues: [openIssue(a704, ['library-feedback'], [quoted])] });
  assert.equal(other.data.threads[0].comments[0].mine, false);
  const said = await feedback('POST', { action: 'comment', ...a704, text: 'x' }, { env, issues: [openIssue(a704, ['library-feedback'], [])] });
  assert.match(said.sent.find(([, u]) => u.endsWith('/comments'))[2].body, /^<!-- library-from: sam\.jones%40school\.example -->/);
  const last = await feedback('POST', { action: 'delete', ...a704, comment: 41 }, { env, issues: [openIssue(a704, ['library-feedback'], [mine])] });
  assert.deepEqual(last.sent.slice(1).map(([m, u, b]) => [m, u.replace(/.*\/repos\/[^/]+\/[^/]+/, ''), b?.state]), [['DELETE', '/issues/comments/41', undefined], ['GET', '/issues/7/comments?per_page=1', undefined], ['PATCH', '/issues/7', 'closed']]);
  assert.equal(last.data.closed, true);
  const gone = await feedback('POST', { action: 'delete', ...a704, comment: 99 }, { env, issues: [openIssue(a704, ['library-feedback'], [mine])] });
  assert.equal(gone.response.status, 404);
});

test('a unit booklet is checked and commented on apart from its unit and lessons', async () => {
  const booklet = { id: 'y9-a7-unit-booklet-part-1', year: 9, unit: 'A7', type: 'unit-booklet', part: 'Part 1', version: 'Main', updated: '2026-11-25' };
  const stored = { 'library/library.json': JSON.stringify({ ...libraryList, resources: [booklet] }) };
  const bucket = { async get(k) { return k in stored ? { body: new Blob([stored[k]]).stream(), etag: 'e' } : null; }, async put(k, v) { stored[k] = v; return {}; } };
  const env = { ...env0, REPORT_GITHUB_TOKEN: 'secret', BANK: bucket, LIBRARY_EDITORS: 'Sam.Jones@school.example' };
  const key = { year: 9, unit: 'A7', version: 'Main', lesson: null, booklet: 'Part 1' };
  const checked = await feedback('POST', { action: 'check', ...key, id: booklet.id, updated: '2026-11-25' }, { env });
  assert.equal(checked.response.status, 200);
  assert.equal(JSON.parse(stored['library/checks.json']).checks[booklet.id].by, 'Sam Jones');
  assert.equal((await feedback('POST', { action: 'check', ...key, booklet: 'Part 2', id: booklet.id, updated: '2026-11-25' }, { env })).response.status, 400);
  assert.equal((await feedback('POST', { action: 'restore', ...key, updated: '2026-11-20' }, { env })).response.status, 400);
  assert.equal((await feedback('POST', { action: 'comment', ...key, lesson: 'A7.01', text: 'x' }, { env })).response.status, 400);
  const commented = await feedback('POST', { action: 'comment', ...key, text: 'Contents lists A7.06 twice.' }, { env });
  // A comment takes the check off: the booklet needs changes now.
  assert.deepEqual(JSON.parse(stored['library/checks.json']).checks, {});
  assert.equal((await feedback('POST', { action: 'comment', ...key, booklet: 'Part 1: Linear graphs – A', text: 'x' }, { env })).response.status, 200);
  const issue = commented.sent.find(([, u]) => u.endsWith('/issues'))[2];
  assert.match(issue.title, /A7 unit booklet, Part 1/);
  assert.deepEqual(issue.labels, ['library-feedback', 'booklet']);
  const unitThread = openIssue({ year: 9, unit: 'A7', version: 'Main', lesson: null }, ['library-feedback'], []);
  const listed = await feedback('GET', undefined, { env, issues: [openIssue(key, ['library-feedback'], []), { ...unitThread, number: 9 }] });
  assert.deepEqual(listed.data.threads.map(t => [t.number, t.kind, t.booklet ?? null]), [[7, 'booklet', 'Part 1'], [9, 'unit', null]]);
});

// Cover lesson requests.
async function cover(method, body, { env = { ...env0, REPORT_GITHUB_TOKEN: 'secret' }, issues = [], signed = true, taskOk = true, query = '' } = {}) {
  const sent = [];
  const fetcher = async (url, init) => {
    if (url.startsWith(team)) return certs(url);
    sent.push([init.method, url, init.body && JSON.parse(init.body), init.headers]);
    if (url === 'https://api.anthropic.com/task/fire') return new Response('{}', { status: taskOk ? 200 : 500 });
    if (init.method === 'GET') return Response.json(issues);
    if (url.endsWith('/issues')) return Response.json({ number: 41 }, { status: 201 });
    return Response.json({}, { status: 200 });
  };
  const headers = { 'Content-Type': 'application/json', ...(signed ? { 'Cf-Access-Jwt-Assertion': await token({ email: 'Sam.Jones@school.example' }) } : {}) };
  const response = await serveCoverRequests(new Request(`https://mathsdock.co.uk/api/library/cover${query}`, { method, headers, body: body && JSON.stringify(body) }), env, { fetcher });
  return { response, sent, data: await response.json() };
}
const shift = days => new Date(Date.parse(`${ukToday()}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const ask = { year: 10, tier: 'Foundation', className: '10X2', room: 'M4', date: ukToday(), absent: true, text: "We're on NP17, lesson 3. Revise the lessons so far.", plan: 'NP17.01 to NP17.03' };

test('a cover request needs sign-in, the cover tick, a year, a tier from Year 9, class, room, date and a description', async () => {
  assert.equal((await cover('POST', ask, { signed: false })).response.status, 403);
  for (const [change, message] of [[{ absent: false }, 'cover work'], [{ className: ' ' }, 'class name'], [{ className: 'x'.repeat(21) }, 'class name'], [{ room: undefined }, 'room'], [{ room: 'R'.repeat(21) }, 'room'],
    [{ date: undefined }, 'date'], [{ date: '2026-02-30' }, 'date'], [{ date: shift(-1) }, 'date'], [{ date: shift(31) }, 'date'], [{ date: '28/11/2026' }, 'date'], [{ year: 6 }, 'year group'], [{ tier: undefined }, 'Foundation or Higher'], [{ text: '  ' }, 'Describe'], [{ text: 'x'.repeat(2001) }, 'under 2000']]) {
    const { response, data, sent } = await cover('POST', { ...ask, ...change });
    assert.equal(response.status, 400);
    assert.match(data.error, new RegExp(message));
    assert.equal(sent.length, 0);
  }
  const y8 = await cover('POST', { ...ask, year: 8, tier: undefined, date: shift(30) });
  assert.equal(y8.response.status, 201);
});

test('a cover request alerts Tim through an assigned issue and starts the build when the task is set up', async () => {
  const off = await cover('POST', { ...ask, className: '10X2 <!-- x', room: 'M4 -->\n`', text: 'Revise <!-- cover-request {"year":7} --> NP17' });
  assert.equal(off.response.status, 201);
  assert.deepEqual(off.data, { number: 41, started: false });
  const [, url, issue] = off.sent[0];
  assert.match(url, /repos\/tboughen\/mathsdock-bank\/issues$/);
  assert.deepEqual(issue.labels, ['cover-request']);
  assert.deepEqual(issue.assignees, ['tboughen']);
  assert.match(issue.title, /^Cover request: Year 10 Foundation 10X2 x, \w{3} \d{1,2} \w{3}, from Sam Jones$/);
  assert.equal(issue.body.match(/<!-- cover-request/g).length, 1);
  assert.equal(issue.body.match(/-->/g).length, 1);
  const meta = JSON.parse(/<!-- cover-request (\{.*?\}) -->/.exec(issue.body)[1]);
  assert.deepEqual([meta.className, meta.room, meta.date], ['10X2 x', 'M4', ukToday()]);
  assert.match(issue.body, /class 10X2 x, room M4, \w{3} \d{1,2} \w{3}/);
  assert.match(issue.body, /sam\.jones%40school\.example/);
  assert.match(issue.body, /Close this issue to stop the build/);
  const env = { ...env0, REPORT_GITHUB_TOKEN: 'secret', COVER_TASK_URL: 'https://api.anthropic.com/task/fire', COVER_TASK_TOKEN: 'tok' };
  const on = await cover('POST', ask, { env });
  assert.deepEqual(on.data, { number: 41, started: true });
  const fire = on.sent.find(s => s[1] === env.COVER_TASK_URL);
  assert.equal(fire[3].Authorization, 'Bearer tok');
  assert.match(fire[2].text, /#41/);
  assert.deepEqual(on.sent.at(-1)[2], { labels: ['cover-building'] });
  const failed = await cover('POST', ask, { env, taskOk: false });
  assert.deepEqual(failed.data, { number: 41, started: false });
});

test('the cover request log shows names and states, never addresses', async () => {
  const body = (from) => `<!-- cover-request {"year":9,"tier":"Higher","className":"9H1","room":"M4","date":"2026-11-27","from":"${from}","at":"x"} -->\nintro\n\n> Mock revision for Paper 3.`;
  const issues = [
    { number: 3, state: 'open', labels: [{ name: 'cover-request' }, { name: 'cover-building' }], created_at: '2026-11-26T07:44:00Z', body: body('sam.jones%40school.example') },
    { number: 2, state: 'closed', labels: [{ name: 'cover-request' }, { name: 'cover-ready' }], created_at: '2026-11-25T07:44:00Z', body: body('ann.lee%40school.example') },
    { number: 1, state: 'closed', labels: [], created_at: '2026-11-24T07:44:00Z', body: 'no marker' },
  ];
  const { data } = await cover('GET', undefined, { issues });
  assert.deepEqual(data.requests.map(r => [r.number, r.who, r.state, r.mine, r.text]), [[3, 'Sam Jones', 'building', true, 'Mock revision for Paper 3.'], [2, 'Ann Lee', 'ready', false, 'Mock revision for Paper 3.']]);
  assert.deepEqual([data.requests[0].className, data.requests[0].room, data.requests[0].date], ['9H1', 'M4', '2026-11-27']);
  assert.equal(JSON.stringify(data).includes('@'), false);
  assert.equal(JSON.stringify(data).includes('%40'), false);
  assert.equal(data.building, false);
});

test('a library editor can delete a cover lesson from the list, and nothing else', async () => {
  const stored = { 'library/library.json': JSON.stringify({ resources: [
    { id: 'y11-cover-2026-11-26-41', unit: 'REVIEW', note: 'Cover request #41' },
    { id: 'y11-mock-revision', unit: 'REVIEW', note: 'Mock revision' },
    { id: 'y9-a7-03', unit: 'A7', note: 'Cover request #9' },
    { id: 'y9-a7-cover-lesson-2', unit: 'REVIEW', note: 'Cover lesson, 2026-11-27' },
  ] }) };
  const BANK = {
    async get(k) { return k in stored ? { body: new Blob([stored[k]]).stream(), etag: 'e' } : null; },
    async put(k, v) { stored[k] = v; return {}; },
  };
  const base = { ...env0, REPORT_GITHUB_TOKEN: 'secret', BANK };
  const colleague = await cover('POST', { action: 'remove', id: 'y11-cover-2026-11-26-41' }, { env: base });
  assert.equal(colleague.response.status, 403);
  const editor = { ...base, LIBRARY_EDITORS: 'sam.jones@school.example' };
  for (const id of ['y11-mock-revision', 'y9-a7-03', 'missing', 42])
    assert.equal((await cover('POST', { action: 'remove', id }, { env: editor })).response.status, 400, String(id));
  assert.ok(!('library/cover-removed.json' in stored));
  const done = await cover('POST', { action: 'remove', id: 'y11-cover-2026-11-26-41' }, { env: editor });
  assert.equal(done.response.status, 200);
  assert.deepEqual(done.data.removed, ['y11-cover-2026-11-26-41']);
  assert.equal(done.sent.length, 0, 'deleting makes no GitHub call');
  // The deleted list needs no GitHub at all, so it survives GitHub being down or switched off.
  const listed = await cover('GET', undefined, { env: { ...editor, REPORT_GITHUB_TOKEN: undefined }, query: '?only=removed' });
  assert.equal(listed.response.status, 200);
  assert.deepEqual(listed.data.removed, ['y11-cover-2026-11-26-41']);
  assert.equal(listed.data.canDelete, true);
  assert.equal(listed.sent.length, 0);
  assert.equal((await cover('GET', undefined, { env: base, query: '?only=removed' })).data.canDelete, false);
  // A hand-made cover lesson moved to the Cover library ("Cover lesson" note) can be deleted too.
  assert.equal((await cover('POST', { action: 'remove', id: 'y9-a7-cover-lesson-2' }, { env: editor })).response.status, 200);
});

test('a one-off can be deleted by the person who asked for it or an editor, and nobody else', async () => {
  const stored = { 'library/library.json': JSON.stringify({ resources: [
    { id: 'y11-mock-p1', unit: 'ONEOFFS', type: 'one-off', owner: 'ann.lee@school.example' },
    { id: 'y8-follow-up', unit: 'ONEOFFS', type: 'one-off' },
  ] }) };
  const BANK = {
    async get(k) { return k in stored ? { body: new Blob([stored[k]]).stream(), etag: 'e' } : null; },
    async put(k, v) { stored[k] = v; return {}; },
  };
  const base = { ...env0, REPORT_GITHUB_TOKEN: 'secret', BANK };
  // Signed in as sam.jones: not the owner, not an editor.
  assert.equal((await cover('POST', { action: 'remove', id: 'y11-mock-p1' }, { env: base })).response.status, 403);
  assert.equal((await cover('POST', { action: 'remove', id: 'y8-follow-up' }, { env: base })).response.status, 403);
  const owned = { ...env0, REPORT_GITHUB_TOKEN: 'secret', BANK: { ...BANK, async get(k) { return k === 'library/library.json' ? { body: new Blob([stored[k].replace('ann.lee', 'sam.jones')]).stream(), etag: 'e' } : BANK.get(k); } } };
  const mine = await cover('POST', { action: 'remove', id: 'y11-mock-p1' }, { env: owned });
  assert.equal(mine.response.status, 200);
  assert.deepEqual(mine.data.removed, ['y11-mock-p1']);
  const editor = { ...base, LIBRARY_EDITORS: 'sam.jones@school.example' };
  assert.equal((await cover('POST', { action: 'remove', id: 'y8-follow-up' }, { env: editor })).response.status, 200);
  const listed = await cover('GET', undefined, { env: base, query: '?only=removed' });
  assert.equal(listed.data.me, 'sam.jones@school.example');
});

// Booklets edited on the site and saved to the library (library-edits.mjs).
function memoryBank(start = {}) {
  const stored = new Map(Object.entries(start).map(([k, v]) => [k, { text: v, etag: 'e0' }]));
  let n = 0;
  return {
    stored,
    async get(k) { const o = stored.get(k); return o ? { etag: o.etag, httpEtag: `"${o.etag}"`, size: o.text.length, body: new Blob([o.text]).stream() } : null; },
    async head(k) { const o = stored.get(k); return o ? { etag: o.etag, httpEtag: `"${o.etag}"`, size: o.text.length } : null; },
    async put(k, text, options = {}) {
      const only = options.onlyIf;
      if (only?.etagMatches && stored.get(k)?.etag !== only.etagMatches) return null;
      if (only instanceof Headers && only.get('If-None-Match') === '*' && stored.has(k)) return null;
      stored.set(k, { text, etag: `e${++n}`, meta: options.customMetadata });
      return { etag: `e${n}` };
    },
  };
}
const lessonSource = JSON.stringify({ code: 'A7.03', working: [], sides: 6, booklet: { tool: 'resource', schemaVersion: 1, document: { kind: 'booklet-a4', title: 'A7', lessons: [{ title: 'Find the gradient' }] } } });
async function edit(method, body, { env = { ...env0, REPORT_GITHUB_TOKEN: 'secret' }, signed = true, query = '', BANK = memoryBank() } = {}) {
  const sent = [];
  const fetcher = async (url, init) => {
    if (url.startsWith(team)) return certs(url);
    sent.push([init.method, url, init.body && JSON.parse(init.body)]);
    return Response.json({ number: 52 }, { status: 201 });
  };
  const headers = { 'Content-Type': 'application/json', ...(signed ? { 'Cf-Access-Jwt-Assertion': await token({ email: 'Sam.Jones@school.example' }) } : {}) };
  const response = await serveLibraryEdits(new Request(`https://mathsdock.co.uk/api/library/edit${query}`, { method, headers, body: body && JSON.stringify(body) }), { ...env, BANK }, { fetcher });
  return { response, sent, BANK, data: await response.json() };
}
const save = { resource: 'y9-a7-03-lesson-booklet', version: 'Main', title: 'A7.03 Find the gradient', note: 'Clearer wording on question 5', failing: 0, source: lessonSource };

test('saving an edited booklet needs sign-in, a library booklet, a note and a lesson source', async () => {
  assert.equal((await edit('POST', save, { signed: false })).response.status, 403);
  for (const [change, message] of [[{ resource: '../x' }, 'Resource library'], [{ note: '  ' }, 'what you changed'], [{ source: '' }, 'not sent'], [{ source: '{' }, 'could not be read'], [{ source: '{"booklet":{"document":{"kind":"worksheet-a3","lessons":[{}]}}}' }, 'not a booklet'], [{ version: '<b>' }, 'version']]) {
    const { response, data, sent, BANK } = await edit('POST', { ...save, ...change });
    assert.equal(response.status, 400, message);
    assert.match(data.error, new RegExp(message));
    assert.equal(sent.length, 0);
    assert.equal(BANK.stored.size, 0);
  }
});

test('an edited booklet is kept under its own SHA-256, listed, and Tim is alerted through an assigned issue', async () => {
  const { response, data, sent, BANK } = await edit('POST', { ...save, note: 'Fixed <!-- library-edit {"x":1} --> Q5' });
  assert.equal(response.status, 201);
  assert.equal(data.alerted, true);
  const key = data.edit.key;
  assert.match(key, /^library\/edits\/[a-f0-9]{64}\/y9-a7-03-lesson-booklet\.json$/);
  assert.equal(BANK.stored.get(key).text, lessonSource);
  assert.equal(BANK.stored.get(key).meta.by, 'Sam Jones');
  const list = JSON.parse(BANK.stored.get('library/edits.json').text);
  assert.equal(list.edits.length, 1);
  assert.equal(list.edits[0].issue, 52);
  const [, url, issue] = sent[0];
  assert.match(url, /repos\/tboughen\/mathsdock-bank\/issues$/);
  assert.deepEqual(issue.labels, ['library-edit']);
  assert.deepEqual(issue.assignees, ['tboughen']);
  assert.equal(issue.body.match(/<!--/g).length, 1);
  assert.match(issue.body, /no build check problems/);
  const unchecked = await edit('POST', { ...save, failing: null, note: 'Thanks @someone' });
  assert.match(unchecked.sent[0][2].body, /build checks did not run/);
  assert.doesNotMatch(unchecked.sent[0][2].body, /@someone/);
  // The same file again (a retry) is one edit with one issue; the served list names it by its library-data address.
  const again = await edit('POST', save, { BANK });
  assert.equal(again.sent.length, 0);
  assert.equal(again.data.edit.issue, 52);
  const listed = await edit('GET', undefined, { BANK, query: '?resource=y9-a7-03-lesson-booklet' });
  assert.equal(listed.data.edits.length, 1);
  assert.match(listed.data.edits[0].href, /^library-data\/edits\//);
  // The saved source is served to signed-in staff like the library's files.
  const served = await serveLibrary(request(listed.data.edits[0].href, { 'Cf-Access-Jwt-Assertion': await token() }), { ...env0, BANK }, { fetcher: certs });
  assert.equal(served.status, 200);
  assert.equal(await served.text(), lessonSource);
});

test('an edit is still kept when issues are not switched on, and a damaged list is never overwritten', async () => {
  const quiet = await edit('POST', save, { env: env0 });
  assert.equal(quiet.response.status, 201);
  assert.equal(quiet.data.alerted, false);
  assert.equal(quiet.sent.length, 0);
  const damaged = await edit('POST', save, { BANK: memoryBank({ 'library/edits.json': 'not json' }) });
  assert.equal(damaged.response.status, 500);
  assert.equal(damaged.BANK.stored.get('library/edits.json').text, 'not json');
});

test('a teacher saves their own silent starter run from the Starter tool: kept, listed, and Tim is told whose it is and for which classes', async () => {
  const run = JSON.stringify({ tool: 'resource', schemaVersion: 1, document: { kind: 'starter-run', title: 'Run 3', starters: [{ cards: [] }] } });
  const ask = { kind: 'starter', classes: '9x1, 9-X4 9x1', note: 'For my two groups', source: run };
  for (const [change, message] of [[{ classes: ' ' }, 'Name the classes'], [{ source: lessonSource }, 'not a starter run'], [{ source: '' }, 'not sent']]) {
    const { response, data, BANK } = await edit('POST', { ...ask, ...change });
    assert.equal(response.status, 400, message);
    assert.match(data.error, new RegExp(message));
    assert.equal(BANK.stored.size, 0);
  }
  const { response, data, sent, BANK } = await edit('POST', ask);
  assert.equal(response.status, 201);
  assert.match(data.edit.key, /^library\/edits\/[a-f0-9]{64}\/starter-run\.json$/);
  assert.deepEqual(data.edit.classes, ['9X1', '9X4']);
  assert.equal(data.edit.kind, 'starter');
  assert.equal(BANK.stored.get(data.edit.key).text, run);
  const issue = sent[0][2];
  assert.match(issue.title, /^Silent starter run: Run 3, from Sam Jones$/);
  assert.match(issue.body, /<!-- library-starter .*"classes":\["9X1","9X4"\]/);
  assert.match(issue.body, /owned by sam\.jones@\u200bschool\.example/);
  // The same file for other classes is a new save with its own issue, not a retry.
  const other = await edit('POST', { ...ask, classes: '9Y2' }, { BANK });
  assert.notEqual(other.data.edit.key, data.edit.key);
  assert.equal(other.sent.length, 1);
});

// Adaptation requests.
async function adapt(method, body, { env = { ...env0, REPORT_GITHUB_TOKEN: 'secret' }, issues = [], signed = true, query = '' } = {}) {
  const sent = [];
  const fetcher = async (url, init) => {
    if (url.startsWith(team)) return certs(url);
    sent.push([init.method, url, init.body && JSON.parse(init.body)]);
    if (init.method === 'GET') return Response.json(issues);
    return Response.json({ number: 52 }, { status: 201 });
  };
  const headers = { 'Content-Type': 'application/json', ...(signed ? { 'Cf-Access-Jwt-Assertion': await token({ email: 'Sam.Jones@school.example' }) } : {}) };
  const response = await serveAdaptRequests(new Request(`https://mathsdock.co.uk/api/library/adapt${query}`, { method, headers, body: body && JSON.stringify(body) }), env, { fetcher });
  return { response, sent, data: await response.json() };
}
const adaptAsk = { year: 9, unit: 'A7', lesson: 'A7.03', kind: 'easier', name: 'Easier (9X)', text: 'Whole-number gradients first.' };

test('an adaptation request needs sign-in, a scheme unit, a lesson of it, a kind, a short name and what should change', async () => {
  assert.equal((await adapt('POST', adaptAsk, { signed: false })).response.status, 403);
  assert.equal((await adapt('POST', adaptAsk, { env: env0 })).response.status, 503);
  for (const [change, message] of [[{ year: 6 }, 'year'], [{ unit: 'STARTERS' }, 'scheme unit'], [{ lesson: 'A4.03' }, 'lesson'], [{ kind: 'bespoke' }, 'easier'], [{ kind: 'constructor' }, 'easier'],
    [{ name: 'Main' }, 'short name'], [{ name: 'Easier · 9X' }, 'short name'], [{ name: 'x'.repeat(41) }, 'short name'], [{ text: ' ' }, 'change'], [{ text: 'x'.repeat(2001) }, '2000'], [{ ourTurns: 4 }, 'we dos'], [{ ourTurns: 'two' }, 'we dos'],
    [{ audience: 'department' }, 'one class'], [{ audience: ['class'] }, 'one class'], [{ format: ['lesson-8'] }, 'format'], [{ name: 'main' }, 'short name'], [{ audience: 'class', name: 'Harder' }, 'which class'], [{ format: 'top-trumps' }, 'format'], [{ format: 'long-12' }, '8-side'], [{ format: 'short-6' }, '8-side']]) {
    const { response, data, sent } = await adapt('POST', { ...adaptAsk, ...change });
    assert.equal(response.status, 400, JSON.stringify(change));
    assert.match(data.error, new RegExp(message), JSON.stringify(change));
    assert.equal(sent.length, 0);
  }
  assert.equal((await adapt('POST', { ...adaptAsk, lesson: null })).response.status, 201);
});

test('an adaptation request alerts Tim through an assigned issue and lists only its own unit', async () => {
  const { response, data, sent } = await adapt('POST', { ...adaptAsk, text: 'Easier <!-- adapt-request {"year":7} --> please' });
  assert.equal(response.status, 201);
  assert.deepEqual(data, { number: 52 });
  const [, url, issue] = sent[0];
  assert.match(url, /repos\/tboughen\/mathsdock-bank\/issues$/);
  assert.deepEqual(issue.labels, ['adapt-request', 'queued']);
  assert.deepEqual(issue.assignees, ['tboughen']);
  assert.equal(issue.title, 'Adapt A7.03 (Year 9): Easier (9X), from Sam Jones');
  assert.equal(issue.body.match(/<!-- adapt-request/g).length, 1);
  assert.equal(issue.body.match(/-->/g).length, 1);
  assert.match(issue.body, /series "Easier \(9X\)" \(the version field\), waiting for a check/);
  assert.match(issue.body, /\*\*Easier\*\*, to sit beside Main as "Easier \(9X\)"\. Format: Lesson booklet, 8 sides\./);
  const meta = JSON.parse(/<!-- adapt-request (\{.*?\}) -->/.exec(issue.body)[1]);
  const mine = { number: 52, created_at: '2026-11-28T09:00:00Z', body: issue.body };
  const other = { number: 53, created_at: '2026-11-28T10:00:00Z', body: issue.body.replace('"unit":"A7"', '"unit":"A4"') };
  // GitHub sends them newest first (direction=desc); the list comes back oldest first.
  const listed = await adapt('GET', undefined, { issues: [other, mine], query: '?year=9&unit=A7' });
  assert.deepEqual(listed.data.requests, [{ number: 52, when: mine.created_at, year: 9, unit: 'A7', lesson: 'A7.03', kind: 'easier', name: 'Easier (9X)', who: 'Sam Jones', mine: true }]);
  // With no unit the Queue gets every open request, and a bad unit in a marker is left out.
  const broken = { number: 54, created_at: '2026-11-28T11:00:00Z', body: issue.body.replace('"unit":"A7"', '"unit":"../x"') };
  const everything = await adapt('GET', undefined, { issues: [broken, other, mine], query: '' });
  assert.deepEqual(everything.data.requests.map((x) => [x.number, x.unit]), [[52, 'A7'], [53, 'A4']]);
  const arrayUnit = { number: 55, created_at: '2026-11-28T12:00:00Z', body: issue.body.replace('"unit":"A7"', '"unit":["A7"]') };
  assert.deepEqual((await adapt('GET', undefined, { issues: [arrayUnit], query: '' })).data.requests, []);
  assert.equal((await adapt('GET', undefined, { query: '?year=9' })).response.status, 400);
  assert.equal(meta.from, 'sam.jones%40school.example');
  assert.deepEqual([meta.audience, meta.format], [undefined, 'lesson-8']);
  assert.equal((await adapt('GET', undefined, { query: '?year=9&unit=../x' })).response.status, 400);
  assert.equal(meta.ourTurns, undefined);
  assert.doesNotMatch(issue.body, /More modelling/);
});

test('a series is for everyone or one class and names its format', async () => {
  const { response, sent } = await adapt('POST', { ...adaptAsk, audience: 'class', format: 'lesson-8' });
  assert.equal(response.status, 201);
  const body = sent[0][2].body;
  const meta = JSON.parse(/<!-- adapt-request (\{.*?\}) -->/.exec(body)[1]);
  assert.deepEqual([meta.audience, meta.format], ['class', 'lesson-8']);
  assert.match(body, /for one class/);
  assert.match((await adapt('POST', { ...adaptAsk, audience: 'everyone', name: 'Foundation' })).sent[0][2].body, /for everyone teaching the unit/);
});

test('an adaptation can ask for more modelling: 2 or 3 we dos a stage (N39)', async () => {
  const { response, sent } = await adapt('POST', { ...adaptAsk, ourTurns: 2 });
  assert.equal(response.status, 201);
  const body = sent[0][2].body;
  assert.equal(JSON.parse(/<!-- adapt-request (\{.*?\}) -->/.exec(body)[1]).ourTurns, 2);
  assert.match(body, /More modelling: 2 our turns \(we dos\) in each stage instead of 1/);
  assert.doesNotMatch((await adapt('POST', { ...adaptAsk, ourTurns: 1 })).sent[0][2].body, /More modelling/);
});

// Present's saved ink (present-ink.mjs).
function inkBucket() {
  const store = new Map();
  let etags = 0;
  return {
    store,
    async get(k) { const v = store.get(k); return v ? { etag: v.etag, json: async () => JSON.parse(v.body) } : null; },
    async put(k, body, options) {
      const match = options?.onlyIf?.etagMatches;
      if (match !== undefined && store.get(k)?.etag !== match) return null;
      const etag = `e${++etags}`;
      store.set(k, { body, etag, uploaded: new Date(Date.UTC(2026, 10, 28, 9, store.size)) });
      return { etag };
    },
    async list({ prefix, limit }) { return { objects: [...store].filter(([k]) => k.startsWith(prefix)).slice(0, limit).map(([k, v]) => ({ key: k, uploaded: v.uploaded })) }; },
  };
}
const inkRecord = { schema: 1, sides: { 3: [{ id: 's1', kind: 'pen', colour: '#111', size: 3.5, scale: 1, points: [[1, 2], [3, 4]] }] }, stopped: { side: 3, at: '2026-11-28T09:00:00Z', flag: true }, updated: '2026-11-28T09:00:00Z' };
async function ink(method, { query = '', body, email = 'Teacher@School.example', signed = true, env, type = 'application/json' } = {}) {
  const headers = { 'Content-Type': type, ...(signed ? { 'Cf-Access-Jwt-Assertion': await token({ email }) } : {}) };
  const response = await servePresentInk(new Request(`https://mathsdock.co.uk/api/present/ink${query}`, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env, { fetcher: certs });
  return { response, data: await response.json() };
}

test('Present ink is saved per teacher, class and build, under a hashed folder', async () => {
  const BANK = inkBucket(), env = { ...env0, BANK };
  const build = 'y9-a7-04-lesson-booklet@2026-11-25';
  assert.deepEqual((await ink('GET', { query: `?class=9X&build=${encodeURIComponent(build)}`, env })).data, { record: null });
  const saved = await ink('PUT', { body: { class: '9X', build, record: inkRecord }, env });
  assert.equal(saved.response.status, 200);
  const [objectKey] = BANK.store.keys();
  assert.match(objectKey, /^present-ink\/[0-9a-f]{32}\/9X\/y9-a7-04-lesson-booklet%402026-11-25\.json$/);
  assert.doesNotMatch(objectKey, /teacher|school/i);
  assert.deepEqual((await ink('GET', { query: `?class=9X&build=${encodeURIComponent(build)}`, env, email: ' teacher@school.example ' })).data, { record: inkRecord });
  assert.deepEqual((await ink('GET', { query: `?class=9X&build=${encodeURIComponent(build)}`, env, email: 'colleague@school.example' })).data, { record: null });
  assert.deepEqual((await ink('GET', { query: `?class=9Y&build=${encodeURIComponent(build)}`, env })).data, { record: null });
  await ink('PUT', { body: { class: '9X', build: 'y9-a7-04-lesson-booklet@2026-11-27', record: inkRecord }, env });
  assert.deepEqual((await ink('GET', { query: '?class=9X', env })).data.builds.map(b => b.build), ['y9-a7-04-lesson-booklet@2026-11-27', build]);
});

test('Present ink refuses what it should', async () => {
  const env = { ...env0, BANK: inkBucket() };
  const build = 'y9-a7-04-lesson-booklet@2026-11-25';
  assert.equal((await ink('GET', { query: '?class=9X', env, signed: false })).response.status, 403);
  assert.equal((await ink('GET', { query: '?class=9X', env: env0 })).response.status, 503);
  assert.equal((await servePresentInk(new Request('https://mathsdock.co.uk/api/present/ink?class=9X'), { BANK: env.BANK })).status, 503);
  assert.equal((await ink('GET', { query: '?class=9x%2F..', env })).response.status, 400);
  assert.equal((await ink('GET', { query: '?class=9X&build=..%2Fx', env })).response.status, 400);
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: inkRecord }, env, type: 'text/plain' })).response.status, 415);
  assert.equal((await ink('PUT', { body: '{', env })).response.status, 400);
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, schema: 2 } }, env })).response.status, 400);
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, sides: { x: [] } } }, env })).response.status, 400);
  // Model board cards are L1e (worked example), L1o (Our turn), L1y1 to L1y10, the Working paper L1w1 to L1w10, and the
  // board's own ink L1b, L1by1 to L1by10 and L1bw1 to L1bw10; the old launch board's L1i and L1w still save; other names
  // are refused. Board numbers run to four digits (unit whiteboards-only boards from 1000, 12 Dec 2026).
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, sides: { L1q: [] } } }, env })).response.status, 400);
  for (const bad of ['L0e', 'L1y0', 'L1y11', 'L10000o', 'L0100o', 'L1x', 'L1by0', 'L1by11', 'L1bb', 'L1w0', 'L1w11', 'L1bw0', 'L1bw11', 'L1bw']) assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, sides: { [bad]: [] } } }, env })).response.status, 400);
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, sides: { 1: [{ id: 'a', kind: 'eraser', points: [] }] } } }, env })).response.status, 400);
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, pad: 'x'.repeat(1_500_001) } }, env })).response.status, 413);
  assert.equal((await ink('DELETE', { env })).response.status, 405);
  assert.equal(env.BANK.store.size, 0);
});

test('Present ink keeps the ink drawn on a live tool', async () => {
  const env = { ...env0, BANK: inkBucket() };
  const build = 'y7-gm2-07-lesson-booklet@2026-12-05';
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, sides: { 'live-1a2b': inkRecord.sides[3] } } }, env })).response.status, 200);
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, sides: { 'live-x/y': [] } } }, env })).response.status, 400);
  // What the class saw on a live tool rides with the record, under the tool's own key, as a small object with its address.
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, live: { 'live-1a2b': { href: '?live=graph&m=2', graph: { filled: [true], stage: 0 } } } } }, env })).response.status, 200);
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, live: { 'side-3': { href: '?live=graph' } } } }, env })).response.status, 400);
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, live: { 'live-1a2b': { graph: {} } } } }, env })).response.status, 400);
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, live: [] } }, env })).response.status, 400);
});

test('Present ink keeps a launch card\'s ink with the sides', async () => {
  const env = { ...env0, BANK: inkBucket() };
  const build = 'y9-a7-03-lesson-booklet@2026-12-05';
  const sides = { 2: inkRecord.sides[3], L1e: inkRecord.sides[3], L1o: inkRecord.sides[3], L1i: inkRecord.sides[3], L3y10: inkRecord.sides[3], L1b: inkRecord.sides[3], L2by10: inkRecord.sides[3] };
  assert.equal((await ink('PUT', { body: { class: '9X', build, record: { ...inkRecord, sides } }, env })).response.status, 200);
  assert.deepEqual(Object.keys(JSON.parse([...env.BANK.store.values()][0].body).sides).sort(), ['2', 'L1b', 'L1e', 'L1i', 'L1o', 'L2by10', 'L3y10']);
});

// Each teacher's pens (pen-settings.mjs).
const savedPens = { schema: 1, updated: '2026-11-29T05:40:00.000Z', pens: [{ colour: '#1b1b1b', size: 3 }, { colour: 'rainbow', size: 2 }], highlighters: [{ colour: '#fffc00', size: 2 }], pen: 1, highlighter: 0, recentPens: ['#e8343a'], recentHighlighters: [] };
async function pens(method, { body, email = 'Teacher@School.example', signed = true, env, type = 'application/json' } = {}) {
  const headers = { 'Content-Type': type, ...(signed ? { 'Cf-Access-Jwt-Assertion': await token({ email }) } : {}) };
  const response = await servePenSettings(new Request('https://mathsdock.co.uk/api/pens', { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env, { fetcher: certs });
  return { response, data: await response.json() };
}

test('pens are saved per teacher under a hashed name, and follow them', async () => {
  const BANK = inkBucket(), env = { ...env0, BANK };
  assert.deepEqual((await pens('GET', { env })).data, { pens: null });
  assert.equal((await pens('PUT', { body: { pens: { ...savedPens, extra: 'dropped' } }, env })).response.status, 200);
  const [key] = BANK.store.keys();
  assert.match(key, /^pen-settings\/[0-9a-f]{32}\.json$/);
  assert.deepEqual((await pens('GET', { env, email: ' teacher@school.example ' })).data, { pens: savedPens });
  assert.deepEqual((await pens('GET', { env, email: 'colleague@school.example' })).data, { pens: null });
  assert.equal(new TextEncoder().encode(BANK.store.get(key).body).length < 1000, true);
});

test('pens keep the rail\'s place and the shapes\' line, so the pen is set up the same everywhere', async () => {
  const env = { ...env0, BANK: inkBucket() };
  for (const rail of ['left', { x: 120.5, y: 64 }]) {
    const kept = { ...savedPens, rail, shapeLine: { colour: '#e8343a', size: 3 } };
    assert.equal((await pens('PUT', { body: { pens: kept }, env })).response.status, 200);
    assert.deepEqual((await pens('GET', { env })).data, { pens: kept });
  }
  for (const bad of [{ rail: 'middle' }, { rail: { x: 'a', y: 1 } }, { rail: { x: 1, y: 2, z: 3 } }, { shapeLine: { colour: 'rainbow', size: 2 } }, { shapeLine: { colour: '#1b1b1b', size: 6 } }])
    assert.equal((await pens('PUT', { body: { pens: { ...savedPens, ...bad } }, env })).response.status, 400, JSON.stringify(bad));
});

test('pens keep the spotlight and magnifier settings, and refuse odd ones', async () => {
  const env = { ...env0, BANK: inkBucket() };
  const kept = { ...savedPens, spot: { shape: 'strip', size: 0.25, black: true }, loupe: { size: 260, zoom: 4 } };
  assert.equal((await pens('PUT', { body: { pens: kept }, env })).response.status, 200);
  assert.deepEqual((await pens('GET', { env })).data, { pens: kept });
  for (const bad of [{ spot: { shape: 'square', size: 0.2, black: false } }, { spot: { shape: 'circle', size: 0.9, black: false } }, { spot: { shape: 'circle', size: 0.2 } }, { loupe: { size: 500, zoom: 3 } }, { loupe: { size: 190.5, zoom: 3 } }, { loupe: { size: 190, zoom: 9 } }])
    assert.equal((await pens('PUT', { body: { pens: { ...savedPens, ...bad } }, env })).response.status, 400, JSON.stringify(bad));
});

test('pens refuse what they should', async () => {
  const env = { ...env0, BANK: inkBucket() };
  assert.equal((await pens('GET', { env, signed: false })).response.status, 403);
  assert.equal((await pens('GET', { env: env0 })).response.status, 503);
  assert.equal((await pens('PUT', { body: { pens: savedPens }, env, type: 'text/plain' })).response.status, 415);
  assert.equal((await pens('PUT', { body: '{', env })).response.status, 400);
  assert.equal((await pens('PUT', { body: { pens: { ...savedPens, pens: [{ colour: 'url(x)', size: 1 }] } }, env })).response.status, 400);
  assert.equal((await pens('PUT', { body: { pens: { ...savedPens, pen: 5 } }, env })).response.status, 400);
  assert.equal((await pens('PUT', { body: { pens: { ...savedPens, recentPens: Array(7).fill('#111111') } }, env })).response.status, 400);
  assert.equal((await pens('PUT', { body: { pens: savedPens, pad: 'x'.repeat(8_001) }, env })).response.status, 413);
  assert.equal((await pens('DELETE', { env })).response.status, 405);
  assert.equal(env.BANK.store.size, 0);
});

// Ideas for the booklets or the library.
const ideaBody = (meta, text) => `<!-- library-idea ${JSON.stringify(meta)} -->\n${text}`;
const ideaFrom = email => `<!-- library-from: ${encodeURIComponent(email)} -->`;
async function idea(method, body, { env = { ...env0, REPORT_GITHUB_TOKEN: 'secret', LIBRARY_EDITORS: 'tim.b@school.example' }, issue = null, comments = [], graph = null, signed = true, email = 'Sam.Jones@school.example' } = {}) {
  const sent = [];
  const fetcher = async (url, init) => {
    if (url.startsWith(team)) return certs(url);
    sent.push([init.method, url, init.body && JSON.parse(init.body)]);
    if (url.endsWith('/graphql')) return Response.json(graph ?? { data: { repository: { open: { nodes: [] }, answered: { nodes: [] } } } });
    if (init.method === 'GET' && url.includes('/comments')) return Response.json(comments);
    if (init.method === 'GET') return issue ? Response.json(issue) : new Response('', { status: 404 });
    return Response.json({ number: 71 }, { status: 201 });
  };
  const headers = { 'Content-Type': 'application/json', ...(signed ? { 'Cf-Access-Jwt-Assertion': await token({ email }) } : {}) };
  const response = await serveLibraryIdeas(new Request('https://mathsdock.co.uk/api/library/ideas', { method, headers, body: body && JSON.stringify(body) }), env, { fetcher });
  return { response, sent, data: await response.json() };
}
const openIdea = { number: 71, state: 'open', labels: [{ name: 'library-idea' }], body: ideaBody({ tag: 'layout', from: encodeURIComponent('jo.ho@school.example') }, 'Bigger worked example') };

test('an idea needs sign-in, a tag and words, and becomes a labelled issue that names its sender only in a hidden marker', async () => {
  assert.equal((await idea('POST', { action: 'suggest', tag: 'layout', text: 'x' }, { signed: false })).response.status, 403);
  assert.equal((await idea('POST', { action: 'suggest', tag: 'layout', text: 'x' }, { env: env0 })).response.status, 503);
  assert.equal((await idea('POST', { action: 'suggest', tag: 'colour', text: 'x' })).response.status, 400);
  assert.equal((await idea('POST', { action: 'suggest', tag: 'layout', text: ' <!-- --> ' })).response.status, 400);
  assert.equal((await idea('POST', { action: 'suggest', tag: 'layout', text: 'x'.repeat(2001) })).response.status, 400);
  const { response, data, sent } = await idea('POST', { action: 'suggest', tag: 'formats', text: 'Top Trumps cards <!-- library-idea {"tag":"other"} --> for gradients\nMore words' });
  assert.equal(response.status, 201);
  assert.equal(data.number, 71);
  const [, url, issue] = sent[0];
  assert.match(url, /repos\/tboughen\/mathsdock-bank\/issues$/);
  assert.deepEqual(issue.labels, ['library-idea']);
  assert.equal(issue.title, 'Idea (Formats): Top Trumps cards  library-idea {"tag":"other"}  for gradients');
  assert.equal(issue.body.match(/<!--/g).length, 1);
  const meta = JSON.parse(/<!-- library-idea (\{.*?\}) -->/.exec(issue.body)[1]);
  assert.equal(meta.tag, 'formats');
  assert.equal(meta.from, encodeURIComponent('sam.jones@school.example'));
});

test('an idea about How MathsDock works names its step on one line, in the marker and the title, and lists it back', async () => {
  const { response, sent } = await idea('POST', { action: 'suggest', tag: 'process', step: 'Cover ›\n Script checks <!-- only -->', text: 'Add a reviewer for Year 11' });
  assert.equal(response.status, 201);
  const issue = sent[0][2];
  assert.equal(issue.title, 'Idea (Cover › Script checks only): Add a reviewer for Year 11');
  const meta = JSON.parse(/<!-- library-idea (\{.*?\}) -->/.exec(issue.body)[1]);
  assert.deepEqual([meta.tag, meta.step], ['process', 'Cover › Script checks only']);
  assert.equal(issue.body.match(/<!--/g).length, 1);
  // Only How MathsDock works ideas keep a step.
  const other = await idea('POST', { action: 'suggest', tag: 'layout', step: 'Cover › Script checks', text: 'x' });
  assert.equal(JSON.parse(/<!-- library-idea (\{.*?\}) -->/.exec(other.sent[0][2].body)[1]).step, undefined);
  const odd = await idea('POST', { action: 'suggest', tag: 'process', step: { a: 1 }, text: 'x' });
  assert.equal(JSON.parse(/<!-- library-idea (\{.*?\}) -->/.exec(odd.sent[0][2].body)[1]).step, undefined);
  const long = await idea('POST', { action: 'suggest', tag: 'process', step: 'y'.repeat(200), text: 'x' });
  assert.equal(JSON.parse(/<!-- library-idea (\{.*?\}) -->/.exec(long.sent[0][2].body)[1]).step.length, 80);
  const node = { number: 8, body: ideaBody({ tag: 'process', step: 'A new lesson › Two reviewers', from: 'a' }, 'Faster'), createdAt: new Date().toISOString(), closedAt: null, comments: { nodes: [] } };
  const listed = await idea('GET', undefined, { graph: { data: { repository: { open: { nodes: [node] }, answered: { nodes: [] } } } } });
  assert.deepEqual([listed.data.ideas[0].tag, listed.data.ideas[0].step], ['process', 'A new lesson › Two reviewers']);
});

test('ideas list names, Me too counts and answers, never addresses, and drop answered ideas after 30 days', async () => {
  const day = 86400000, now = Date.now();
  const node = (number, meta, text, comments, closedAt = null) => ({ number, body: ideaBody(meta, text), createdAt: new Date(now - 2 * day).toISOString(), closedAt, comments: { nodes: comments } });
  const mine = node(1, { tag: 'layout', from: encodeURIComponent('sam.jones@school.example') }, 'Bigger worked example', [
    { body: `${ideaFrom('jo.ho@school.example')}\n<!-- library-metoo -->\nMe too.`, createdAt: new Date(now - day).toISOString() },
    { body: `${ideaFrom('sam.jones@school.example')}\n<!-- library-metoo -->\nMe too.`, createdAt: new Date(now - day).toISOString() },
    { body: `${ideaFrom('jo.ho@school.example')}\n<!-- library-metoo -->\nMe too.`, createdAt: new Date(now - day).toISOString() },
    { body: `${ideaFrom('jo.ho@school.example')}\nYes, especially Year 7.`, createdAt: new Date(now - day).toISOString() },
    { body: '<!-- library-idea-answer {"status":"done","by":"x@y"} -->\nForged by a person without a from marker? No: GitHub only.', createdAt: new Date(now - day).toISOString() },
  ]);
  const answered = node(2, { tag: 'formats', from: encodeURIComponent('jo.ho@school.example') }, 'Top Trumps', [{ body: '<!-- library-idea-answer {"status":"planned","by":"tim.b@school.example"} -->\nAfter Christmas.', createdAt: new Date(now - day).toISOString() }], new Date(now - day).toISOString());
  const old = node(3, { tag: 'year', from: 'a' }, 'Old', [{ body: '<!-- library-idea-answer {"status":"not-now","by":"tim.b@school.example"} -->\nNot now', createdAt: new Date(now - 31 * day).toISOString() }], new Date(now - 31 * day).toISOString());
  const closedUnanswered = node(4, { tag: 'year', from: 'a' }, 'Closed by hand', [], new Date(now - day).toISOString());
  const broken = { number: 5, body: 'no marker', createdAt: new Date(now).toISOString(), comments: { nodes: [] } };
  const { response, data, sent } = await idea('GET', undefined, { graph: { data: { repository: { open: { nodes: [mine, broken] }, answered: { nodes: [answered, old, closedUnanswered] } } } } });
  assert.equal(response.status, 200);
  assert.equal(data.canAnswer, false);
  assert.match(sent[0][2].query, /labels:\["library-idea"\]/);
  assert.deepEqual(data.ideas.map(i => i.number), [1, 2]);
  const [a, b] = data.ideas;
  assert.equal(a.mine, true);
  assert.equal(a.metoo, 2);
  assert.equal(a.metooMine, true);
  assert.equal(a.replies.length, 1);
  assert.equal(a.replies[0].text, 'Yes, especially Year 7.');
  assert.equal(a.answer, undefined); // an answer comment on an open idea does not count
  assert.equal(b.answer.status, 'planned');
  assert.equal(b.answer.text, 'After Christmas.');
  assert.equal(b.mine, false);
  assert.doesNotMatch(JSON.stringify(data), /@/);
  assert.equal((await idea('GET', undefined, { email: 'Tim.B@school.example' })).data.canAnswer, true);
});

test('Me too is once a person, replies go on the idea, and only editors answer, which closes it', async () => {
  assert.equal((await idea('POST', { action: 'metoo', number: 71 })).response.status, 404);
  assert.equal((await idea('POST', { action: 'metoo', number: 'x' }, { issue: openIdea })).response.status, 400);
  assert.equal((await idea('POST', { action: 'metoo', number: 71 }, { issue: { ...openIdea, state: 'closed' } })).response.status, 404);
  assert.equal((await idea('POST', { action: 'metoo', number: 71 }, { issue: { ...openIdea, labels: [{ name: 'library-feedback' }] } })).response.status, 404);
  const first = await idea('POST', { action: 'metoo', number: 71 }, { issue: openIdea });
  assert.equal(first.response.status, 200);
  assert.equal(first.sent.at(-1)[0], 'POST');
  assert.match(first.sent.at(-1)[2].body, /^<!-- library-from: sam\.jones%40school\.example -->\n<!-- library-metoo -->/);
  const again = await idea('POST', { action: 'metoo', number: 71 }, { issue: openIdea, comments: [{ body: `${ideaFrom('sam.jones@school.example')}\n<!-- library-metoo -->\nMe too.` }] });
  assert.equal(again.sent.filter(s => s[0] === 'POST').length, 0);
  assert.equal((await idea('POST', { action: 'reply', number: 71, text: '' }, { issue: openIdea })).response.status, 400);
  const reply = await idea('POST', { action: 'reply', number: 71, text: 'Yes <!-- library-metoo --> please' }, { issue: openIdea });
  assert.equal(reply.response.status, 200);
  assert.equal(reply.sent.at(-1)[2].body.match(/<!--/g).length, 1);
  assert.equal((await idea('POST', { action: 'answer', number: 71, status: 'planned' }, { issue: openIdea })).response.status, 403);
  assert.equal((await idea('POST', { action: 'answer', number: 71, status: 'maybe' }, { issue: openIdea, email: 'tim.b@school.example' })).response.status, 400);
  const answer = await idea('POST', { action: 'answer', number: 71, status: 'not-now' }, { issue: openIdea, email: 'tim.b@school.example' });
  assert.equal(answer.response.status, 200);
  const [close, comment] = answer.sent.slice(-2);
  assert.match(comment[2].body, /^<!-- library-idea-answer \{"status":"not-now","by":"tim\.b@school\.example"\} -->\nNot now$/);
  assert.deepEqual([close[0], close[2]], ['PATCH', { state: 'closed', state_reason: 'not_planned' }]);
  assert.equal((await idea('POST', { action: 'nope', number: 71 }, { issue: openIdea })).response.status, 400);
  assert.equal((await idea('PUT', {})).response.status, 405);
  const form = await serveLibraryIdeas(new Request('https://mathsdock.co.uk/api/library/ideas', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'Cf-Access-Jwt-Assertion': await token() }, body: '{}' }), { ...env0, REPORT_GITHUB_TOKEN: 's' }, { fetcher: certs });
  assert.equal(form.status, 415);
});

test('Me too is never added to your own idea, and an answer counts only on a closed idea', async () => {
  const own = { ...openIdea, body: ideaBody({ tag: 'layout', from: encodeURIComponent('sam.jones@school.example') }, 'Mine') };
  const { response, sent } = await idea('POST', { action: 'metoo', number: 71 }, { issue: own });
  assert.equal(response.status, 200);
  assert.equal(sent.filter(s => s[0] === 'POST').length, 0);
  const half = { number: 9, body: ideaBody({ tag: 'other', from: 'a' }, 'Half answered'), createdAt: new Date().toISOString(), closedAt: null, comments: { nodes: [{ body: '<!-- library-idea-answer {"status":"done","by":"t@x"} -->\nDone', createdAt: new Date().toISOString() }] } };
  const listed = await idea('GET', undefined, { graph: { data: { repository: { open: { nodes: [half] }, answered: { nodes: [] } } } } });
  assert.equal(listed.data.ideas[0].answer, undefined);
});

// Each teacher's settings (teacher-settings.mjs).
const savedSettings = { schema: 1, updated: '2026-12-05T07:30:00.000Z', teacherCode: 'TB', libraryYear: 9, toolsView: 'compact', favouriteTools: ['graph', 'ratio-table'], houseStyle: { style: 'large', lines: 'bold' }, modelTools: { after: 'hide', speed: 'slow' }, libraryPins: { 'y10-np17-unit-booklet-part-2': '2026-12-03.ab12cd34' } };
async function teacher(method, { body, email = 'Teacher@School.example', signed = true, env, type = 'application/json' } = {}) {
  const headers = { 'Content-Type': type, ...(signed ? { 'Cf-Access-Jwt-Assertion': await token({ email }) } : {}) };
  const response = await serveTeacherSettings(new Request('https://mathsdock.co.uk/api/settings', { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env, { fetcher: certs });
  return { response, data: await response.json() };
}

test('settings are saved per teacher under a hashed name, follow them, and tell them who they are signed in as', async () => {
  const BANK = inkBucket(), env = { ...env0, BANK };
  const empty = (await teacher('GET', { env })).data;
  assert.equal(empty.settings, null);
  assert.equal(empty.email, 'teacher@school.example');
  assert.equal(typeof empty.me, 'string');
  const put = await teacher('PUT', { body: { settings: { ...savedSettings, updated: '2031-01-01T00:00:00.000Z', extra: 'dropped', houseStyle: { style: 'large', lines: 'bold' } } }, env });
  assert.equal(put.response.status, 200);
  // The site stamps the time itself, so a computer with a wrong clock cannot make its copy look newer.
  assert.ok(Math.abs(Date.parse(put.data.updated) - Date.now()) < 60_000);
  const [key] = BANK.store.keys();
  assert.match(key, /^teacher-settings\/[0-9a-f]{32}\.json$/);
  assert.doesNotMatch(key, /@|school/);
  assert.deepEqual((await teacher('GET', { env, email: ' teacher@school.example ' })).data.settings, { ...savedSettings, updated: put.data.updated });
  assert.equal((await teacher('GET', { env, email: 'colleague@school.example' })).data.settings, null);
  // A save made from an older copy, or from none when one exists, is refused so that it reads again.
  assert.equal((await teacher('PUT', { body: { settings: savedSettings }, env })).response.status, 409);
  assert.equal((await teacher('PUT', { body: { settings: savedSettings, version: 'old' }, env })).response.status, 409);
  const version = (await teacher('GET', { env })).data.version;
  assert.equal(version, put.data.version);
  // Only what is set is kept; a repeated favourite is kept once.
  assert.equal((await teacher('PUT', { body: { settings: { schema: 1, updated: savedSettings.updated, favouriteTools: ['graph', 'graph'] } , version }, env })).response.status, 200);
  const { updated, ...rest } = (await teacher('GET', { env })).data.settings;
  assert.deepEqual(rest, { schema: 1, favouriteTools: ['graph'] });
  assert.equal(typeof updated, 'string');
});

test('settings refuse what they should', async () => {
  const env = { ...env0, BANK: inkBucket() };
  assert.equal((await teacher('GET', { env, signed: false })).response.status, 403);
  assert.equal((await teacher('GET', { env: env0 })).response.status, 503);
  assert.equal((await teacher('PUT', { body: { settings: savedSettings }, env, type: 'text/plain' })).response.status, 415);
  assert.equal((await teacher('PUT', { body: '{', env })).response.status, 400);
  for (const bad of [{ schema: 2 }, { updated: 'soon' }, { teacherCode: 'tb' }, { teacherCode: 'TOOLONG' }, { libraryYear: 6 }, { libraryYear: 9.5 }, { toolsView: 'grid' }, { favouriteTools: ['../x'] }, { favouriteTools: Array(41).fill('graph') }, { houseStyle: { style: 'huge' } }, { houseStyle: { colour: 'red' } }, { houseStyle: [] }, { modelTools: { after: 'aside' } }, { modelTools: { speed: 'fast' } }, { modelTools: { colour: 'red' } }, { modelTools: [] }, { libraryPins: [] }, { libraryPins: { '../x': '2026-12-03' } }, { libraryPins: { a: 3 } }, { libraryPins: { a: '<b>' } }, { libraryPins: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`r${i}`, '2026-12-03'])) }])
    assert.equal((await teacher('PUT', { body: { settings: { ...savedSettings, ...bad } }, env })).response.status, 400, JSON.stringify(bad));
  assert.equal((await teacher('PUT', { body: { settings: savedSettings, pad: 'x'.repeat(16_001) }, env })).response.status, 413);
  assert.equal((await teacher('DELETE', { env })).response.status, 405);
  assert.equal(env.BANK.store.size, 0);
});

test('feedback and adaptation keys take GCSE Years 7 to 11 and course keys from 100 (Tim, 6 Dec 2026)', async () => {
  const { feedbackKey, isCourseKey } = await import('./library-feedback.mjs');
  const { adaptRequest } = await import('./adapt-requests.mjs');
  assert.deepEqual(feedbackKey({ year: 101, unit: 'ELC4', lesson: 'ELC4.01' }), { year: 101, unit: 'ELC4', version: 'Main', lesson: 'ELC4.01' });
  for (const year of [6, 12, 99, 200, 10.5]) assert.equal(feedbackKey({ year, unit: 'A7', lesson: null }), null, String(year));
  assert.deepEqual([7, 11, 100, 199].map(isCourseKey), [true, true, true, true]);
  assert.equal(adaptRequest({ year: 12, unit: 'A7', kind: 'easier', name: 'Support' }).error, 'Choose a year group.');
  assert.notEqual(adaptRequest({ year: 101, unit: 'ELC4', kind: 'easier', name: 'Support' }).error, 'Choose a year group.');
});

test('an ELC adaptation request (course 101) is listed back for its unit and in the Queue', async () => {
  const ask = { ...adaptAsk, year: 101, unit: 'ELC4', lesson: 'ELC4.01', name: 'Easier' };
  const { response, sent } = await adapt('POST', ask);
  assert.equal(response.status, 201);
  const issue = sent[0][2];
  assert.equal(issue.title, 'Adapt ELC4.01 (course 101 (ELC)): Easier, from Sam Jones');
  const mine = { number: 52, created_at: '2026-12-06T09:00:00Z', body: issue.body };
  const listed = await adapt('GET', undefined, { issues: [mine], query: '?year=101&unit=ELC4' });
  assert.equal(listed.response.status, 200);
  assert.deepEqual(listed.data.requests.map((x) => [x.year, x.unit, x.lesson]), [[101, 'ELC4', 'ELC4.01']]);
  assert.deepEqual((await adapt('GET', undefined, { issues: [mine], query: '' })).data.requests.map((x) => x.year), [101]);
});

test('shared classes list only classes turned on this school year, with their place and never their ink', async () => {
  const BANK = inkBucket(), env = { ...env0, BANK };
  const classes = async (email) => (await serveTeacherSettings(new Request('https://mathsdock.co.uk/api/settings/classes', { headers: { 'Cf-Access-Jwt-Assertion': await token({ email }) } }), env, { fetcher: certs, now: new Date('2026-12-05T09:00:00Z') })).json();
  const year = schoolYear(new Date('2026-12-05T09:00:00Z'));
  const tim = { schema: 1, updated: '2026-12-05T07:30:00.000Z', teacherCode: 'TB', classes: [
    { code: '9T', year, share: true, sharedAt: '2026-12-05T07:00:00.000Z' }, { code: '10B', year }, { code: '8X', year: '2020-21', share: true },
  ] };
  assert.equal((await teacher('PUT', { body: { settings: tim }, env, email: 'tim@school.example' })).response.status, 200);
  const build = 'y9-a7-06-lesson-booklet@2026-12-01';
  assert.equal((await ink('PUT', { body: { class: '9T', build, record: { ...inkRecord, stopped: { side: 5, at: '2026-12-04T10:00:00.000Z', flag: true } } }, env, email: 'tim@school.example' })).response.status, 200);
  // Ink saved before this school year began never counts as the place.
  const folder = [...BANK.store.keys()].find(k => k.startsWith('present-ink/')).split('/')[1];
  BANK.store.set(`present-ink/${folder}/9T/old%402026-06-01.json`, { body: JSON.stringify({ ...inkRecord, stopped: { side: 30, at: '2026-06-01T10:00:00Z', flag: true } }), etag: 'x', uploaded: new Date(Date.UTC(2026, 5, 1)) });
  const seen = await classes('colleague@school.example');
  assert.equal(seen.year, year);
  assert.deepEqual(seen.classes, [{ class: '9T', teacher: 'TB', sharedAt: '2026-12-05T07:00:00.000Z', mine: false, build, side: 5, at: '2026-12-04T10:00:00.000Z' }]);
  assert.doesNotMatch(JSON.stringify(seen), /points|sides|tim@|school\.example/);
  assert.equal((await classes('tim@school.example')).classes[0].mine, true);
  // Newer ink with no stop saved is the place: the booklet, with no side, never an older stop.
  const later = 'y9-a7-07-lesson-booklet@2026-12-05';
  await ink('PUT', { body: { class: '9T', build: later, record: { ...inkRecord, stopped: undefined } }, env, email: 'tim@school.example' });
  BANK.store.get(`present-ink/${folder}/9T/${encodeURIComponent(later)}.json`).uploaded = new Date(Date.UTC(2026, 11, 5, 8));
  assert.deepEqual((await classes('colleague@school.example')).classes[0], { class: '9T', teacher: 'TB', sharedAt: '2026-12-05T07:00:00.000Z', mine: false, build: later, side: null, at: '2026-12-05T08:00:00.000Z' });
  // A class shared but never shown in Present still lists, with no place.
  const sam = { schema: 1, updated: '2026-12-05T07:30:00.000Z', classes: [{ code: '7Y', year, share: true, sharedAt: '2026-12-05T08:00:00.000Z' }] };
  assert.equal((await teacher('PUT', { body: { settings: sam }, env, email: 'sam@school.example' })).response.status, 200);
  assert.deepEqual((await classes('tim@school.example')).classes.find(c => c.class === '7Y'), { class: '7Y', teacher: '', sharedAt: '2026-12-05T08:00:00.000Z', mine: false, build: null, side: null, at: null });
  // Settings with a malformed class list are refused.
  assert.equal((await teacher('PUT', { body: { settings: { ...sam, classes: [{ code: '7y', year }] } }, env, email: 'x@school.example' })).response.status, 400);
  assert.equal(schoolYear(new Date('2026-08-31T23:30:00Z')), '2026-27');
  assert.equal((await teacher('PUT', { body: { settings: { ...sam, classes: [{ code: '7Y', year }, { code: '7Y', year }] } }, env, email: 'x@school.example' })).response.status, 400);
});

test('Present ink keeps the Model board\'s cards, Working paper and board ink', () => {
  for (const good of ['1', 'L1e', 'L1o', 'L1y10', 'L1w1', 'L1w10', 'L1bw1', 'L12bw10', 'L1by3', 'L1b', 'L1w', 'L1i'])
    assert.equal(soundRecord({ schema: 1, updated: '2026-12-09T12:00:00Z', sides: { [good]: [] } }), true, good);
  // Whiteboards on every engine question (12 Dec 2026): unit boards number from 1000, so up to four digits.
  for (const good of ['L1060y1', 'L2259by10', 'L999b'])
    assert.equal(soundRecord({ schema: 1, updated: '2026-12-12T06:00:00Z', sides: { [good]: [] } }), true, good);
  for (const bad of ['L0y1', 'L10000y1', 'L01y1'])
    assert.equal(soundRecord({ schema: 1, updated: '2026-12-12T06:00:00Z', sides: { [bad]: [] } }), false, bad);
});

test('Present ink keeps coordinate grids from the Maths button, and the writing that belongs to them', () => {
  const spec = { xMin: -5, xMax: 5, yMin: -5, yMax: 5, step: 1, grid: '1cm', axes: true, origin: 'O' };
  const grid = { id: 'o1', kind: 'object', colour: '#000000', size: 0, scale: 1, points: [[10, 10], [330, 330]], object: { kind: 'grid', spec, origin: [170, 170] } };
  const record = (strokes) => ({ schema: 1, updated: '2026-12-19T10:00:00Z', sides: { 1: strokes } });
  assert.equal(soundRecord(record([grid, { id: 's1', kind: 'pen', points: [[170, 170]], on: 'o1' }])), true);
  for (const bad of [{ object: undefined }, { object: { ...grid.object, kind: 'clock' } }, { object: { ...grid.object, origin: [1] } }, { object: { ...grid.object, spec: { ...spec, grid: '3mm' } } }, { points: [] }, { points: [[1, 2], [3]] }, { points: [[1, 2], [3, 'x']] }])
    assert.equal(soundRecord(record([{ ...grid, ...bad }])), false, JSON.stringify(bad));
});

test('pens keep the teacher\'s default coordinate grid, and refuse odd ones', () => {
  const base = { schema: 1, updated: '2026-12-19T10:00:00Z', pens: [{ colour: '#1b1b1b', size: 3 }], highlighters: [{ colour: '#fffc00', size: 2 }], pen: 0, highlighter: 0, recentPens: [], recentHighlighters: [] };
  const grid = { xMin: 0, xMax: 10, yMin: 0, yMax: 10, step: 1, grid: '5mm', axes: true, origin: '0' };
  assert.equal(soundPens({ ...base, grid }), true);
  for (const bad of [{ step: 3 }, { xMin: 2 }, { grid: '3mm' }, { axes: 'yes' }, { origin: 'o' }, { yMax: Infinity }])
    assert.equal(soundPens({ ...base, grid: { ...grid, ...bad } }), false, JSON.stringify(bad));
});

test('Present ink and pens keep the other maths objects (number line, paper, table, bar model, Venn) and refuse odd ones', () => {
  const object = (kind, spec) => ({ id: 'o2', kind: 'object', colour: '#000000', size: 0, scale: 1, points: [[10, 10], [300, 80]], object: { kind, spec, origin: [10, 10] } });
  const record = (strokes) => ({ schema: 1, updated: '2026-12-20T06:00:00Z', sides: { 1: strokes } });
  for (const [kind, spec] of [['line', { from: -5, to: 5, step: 1, every: 1, numbers: true, widthCm: 14 }], ['paper', { style: 'iso', spacing: 10, cols: 12, rows: 12 }], ['table', { cols: 2, rows: 2, totals: true }], ['bar', { style: 'ratio', a: 3, b: 5 }], ['venn', { sets: 3 }]])
    assert.equal(soundRecord(record([object(kind, spec)])), true, kind);
  for (const [kind, spec] of [['clock', { sets: 1 }], ['venn', null], ['venn', { sets: { deep: 1 } }], ['table', { 'bad key': 1 }], ['line', { text: 'x'.repeat(40) }]])
    assert.equal(soundRecord(record([object(kind, spec)])), false, `${kind} ${JSON.stringify(spec)}`);
  const base = { schema: 1, updated: '2026-12-20T06:00:00Z', pens: [{ colour: '#1b1b1b', size: 3 }], highlighters: [{ colour: '#fffc00', size: 2 }], pen: 0, highlighter: 0, recentPens: [], recentHighlighters: [] };
  assert.equal(soundPens({ ...base, maths: { venn: { sets: 3 }, line: { from: 0, to: 20, step: 1, every: 2, numbers: true, widthCm: 18 } } }), true);
  for (const bad of [{ grid: { sets: 1 } }, { venn: [1] }, { clock: {} }, []]) assert.equal(soundPens({ ...base, maths: bad }), false, JSON.stringify(bad));
});
