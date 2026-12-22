import { test } from 'node:test';
import assert from 'node:assert/strict';
import { route } from './site-worker.mjs';
import { endExpiredGuests, guestMay, guestsKey, whoIsIt } from './guest-access.mjs';

// Guest teachers (guest-access.mjs): who may reach what, Settings > Guests, and the daily clean-up.
const team = 'https://mathsdock.cloudflareaccess.com';
const aud = 'a'.repeat(64);
const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', pair.publicKey), kid: 'k1' };
const b64 = data => Buffer.from(data).toString('base64url');
async function token(claims) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64(JSON.stringify({ alg: 'RS256', kid: 'k1' }))}.${b64(JSON.stringify({ iss: team, aud: [aud], exp: now + 600, iat: now, ...claims }))}`;
  return `${body}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(body)))}`;
}
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const shift = n => new Date(Date.parse(`${today}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

function bucket(initial) {
  const store = new Map(initial ? [[guestsKey, JSON.stringify(initial)]] : []);
  let n = 0;
  const etags = new Map(initial ? [[guestsKey, 'e0']] : []);
  return {
    store,
    async get(k) { return store.has(k) ? { etag: etags.get(k), async json() { return JSON.parse(store.get(k)); }, body: new Blob([store.get(k)]).stream() } : null; },
    async put(k, v, { onlyIf } = {}) { if (onlyIf?.etagMatches && onlyIf.etagMatches !== etags.get(k)) return null; store.set(k, v); etags.set(k, `e${++n}`); return { etag: etags.get(k) }; },
    async head() { return null; },
  };
}
function harness(initial, extra = {}) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    if (url === `${team}/cdn-cgi/access/certs`) return Response.json({ keys: [jwk] });
    calls.push({ url, method: init.method, body: JSON.parse(init.body || 'null') });
    return Response.json({ success: true });
  };
  const env = { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: aud, STAFF_DOMAINS: 'school.example', GUEST_ADMINS: 'tim@school.example', BANK: bucket(initial), ASSETS: { fetch: async () => new Response('static') },
    CF_API_TOKEN: 'secret', CF_ACCOUNT_ID: 'c'.repeat(32), ACCESS_GUEST_GROUP_ID: '12345678-1234-1234-1234-123456789abc', ...extra };
  const call = async (path, email, { method = 'GET', body } = {}) => route(new Request(`https://mathsdock.co.uk${path}`, {
    method, headers: { 'Cf-Access-Jwt-Assertion': await token(email ? { email } : { common_name: 'release' }), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
  }), env, { fetcher });
  return { env, calls, call };
}
const listed = (until) => ({ schema: 1, guests: [{ email: 'zjc@other.example', until, addedBy: 'tim@school.example', added: '2026-12-09T10:00:00.000Z' }], ended: [] });

test('staff reach everything; a guest reaches the tools, the library and their own things, never the question bank', async () => {
  const { call } = harness(listed(shift(5)));
  assert.equal((await call('/bank/catalogue-index.json', 'sam@school.example')).status, 200);
  assert.equal((await call('/bank/catalogue-index.json')).status, 200, 'release service token');
  for (const path of ['/bank/catalogue-index.json', '/bank/catalogue-papers/1.json', `/bank/assets/sha256/${'b'.repeat(64)}.pdf`, '/bank/schemes.json', '/api/settings/classes', '/api/library/feedback', '/api/library/cover', '/api/guests']) {
    const response = await call(path, 'zjc@other.example');
    assert.equal(response.status, 403, path);
  }
  assert.equal((await call('/api/report', 'zjc@other.example', { method: 'POST', body: {} })).status, 403);
  assert.equal((await call('/library-data/library.json', 'zjc@other.example', { method: 'POST', body: {} })).status, 403);
  assert.equal(await (await call('/bank/pdfjs/cmaps/a.bcmap', 'zjc@other.example')).text(), 'static');
  for (const odd of ['/bank/pdfjs/..%2fcatalogue.json', '/bank/pdfjs/%2e%2e/catalogue.json', '//library-data/library.json', '/api/pens/'])
    assert.equal((await call(odd, 'zjc@other.example')).status, 403, odd);
  assert.notEqual((await call('/library-data/library.json', 'zjc@other.example')).status, 403);
  const settings = await (await call('/api/settings', 'zjc@other.example')).json();
  assert.deepEqual(settings.access, { role: 'guest', until: shift(5) });
  const staff = await (await call('/api/settings', 'tim@school.example')).json();
  assert.deepEqual(staff.access, { role: 'staff', admin: true });
});

test('a guest marked for exam papers also reads the question bank, but nothing else school-only', async () => {
  const start = listed(shift(5)); start.guests[0].papers = true;
  const { call } = harness(start);
  assert.equal((await call('/bank/catalogue-index.json', 'zjc@other.example')).status, 200);
  assert.equal((await call('/bank/catalogue-index.json', 'zjc@other.example', { method: 'POST', body: {} })).status, 403);
  for (const path of ['/api/settings/classes', '/api/library/feedback', '/api/guests']) assert.equal((await call(path, 'zjc@other.example')).status, 403, path);
  assert.equal((await call('/api/report', 'zjc@other.example', { method: 'POST', body: {} })).status, 403);
  assert.deepEqual((await (await call('/api/settings', 'zjc@other.example')).json()).access, { role: 'guest', until: shift(5), papers: true });
});

test('no guest reaches the post-16 (A level) questions, even with exam papers ticked; staff and the release checks do', async () => {
  const post16 = ['/bank/post16/qualifications.json', '/bank/post16/alevel-maths/catalogue.json', '/bank/post16/alevel-maths/catalogue-index.json',
    `/bank/post16/alevel-maths/catalogue-papers/9MA0_JUN_2023_03.${'c'.repeat(16)}.json`, '/bank/post16/alevel-further/catalogue-index.json', '/bank/post16', '/bank/post16/'];
  for (const papers of [false, true]) {
    const start = listed(shift(5)); if (papers) start.guests[0].papers = true;
    const { call } = harness(start);
    for (const path of post16) {
      const response = await call(path, 'zjc@other.example');
      assert.equal(response.status, 403, `${path} (papers: ${papers})`);
      assert.match(await response.text(), /school staff only/);
      assert.equal((await call(path, 'zjc@other.example', { method: 'HEAD' })).status, 403, `HEAD ${path}`);
    }
    if (papers) assert.equal((await call('/bank/catalogue-index.json', 'zjc@other.example')).status, 200, 'the GCSE bank is still open to them');
    assert.equal((await call('/bank/post16/alevel-maths/catalogue-index.json', 'sam@school.example')).status, 200, 'staff');
    assert.equal((await call('/bank/post16/alevel-maths/catalogue-index.json')).status, 200, 'release service token');
  }
  for (const method of ['GET', 'HEAD', 'POST']) for (const papers of [false, true]) {
    assert.equal(guestMay('/bank/post16/alevel-maths/catalogue-index.json', method, papers), false);
    assert.equal(guestMay('/bank/post16/qualifications.json', method, papers), false);
  }
  assert.equal(guestMay('/bank/catalogue-index.json', 'GET', true), true);
  for (const path of ['/bank/POST16/alevel-maths/catalogue-index.json', '/bank/Post16/qualifications.json', '/bank/POST16']) assert.equal(guestMay(path, 'GET', true), false, path);
  assert.equal(guestMay('/bank/post16x/catalogue.json', 'GET', true), true, 'only the post16 folder itself is held back');
});

test('exam papers are given per guest and taken away by a change without them', async () => {
  const { call } = harness();
  let list = await (await call('/api/guests', 'tim@school.example')).json();
  list = await (await call('/api/guests', 'tim@school.example', { method: 'POST', body: { email: 'zjc@other.example', until: shift(3), papers: true, version: list.version } })).json();
  assert.equal(list.guests[0].papers, true);
  list = await (await call('/api/guests', 'tim@school.example', { method: 'POST', body: { email: 'zjc@other.example', until: shift(4), version: list.version } })).json();
  assert.equal(list.guests[0].papers, undefined);
});

test('a guest past their last day, or anyone else Access lets in, is refused', async () => {
  const { call } = harness(listed(shift(-1)));
  const ended = await call('/api/settings', 'zjc@other.example');
  assert.equal(ended.status, 403);
  assert.match((await ended.json()).error, /ended/);
  assert.equal((await call('/library-data/library.json', 'stranger@other.example')).status, 403);
  assert.equal((await call('/bank/pdfjs/x', 'stranger@other.example')).status, 403);
  // The last day itself still counts.
  assert.equal((await whoIsIt({ email: 'zjc@other.example' }, harness(listed(today)).env)).role, 'guest');
});

test('a token without an email counts as the release token only with a client ID, the pinned one when set', async () => {
  const { env } = harness();
  assert.equal((await whoIsIt({ common_name: 'abc.access' }, env)).role, 'service');
  assert.equal((await whoIsIt({}, env)).role, 'none');
  assert.equal((await whoIsIt({ common_name: 'other.access' }, { ...env, RELEASE_SERVICE_TOKEN_ID: 'abc.access' })).role, 'none');
  assert.equal((await whoIsIt({ common_name: 'abc.access' }, { ...env, RELEASE_SERVICE_TOKEN_ID: 'abc.access' })).role, 'service');
});

test('undo takes back a new guest without listing them as ended; a note can be cleared; a returning guest keeps who added them', async () => {
  const { call } = harness({ schema: 1, guests: [], ended: [{ email: 'old@other.example', until: shift(-3), addedBy: 'sam@school.example', added: '2026-11-01T00:00:00.000Z', note: 'Old note' }] });
  let list = await (await call('/api/guests', 'tim@school.example')).json();
  list = await (await call('/api/guests', 'tim@school.example', { method: 'POST', body: { email: 'new@other.example', until: shift(3), version: list.version } })).json();
  list = await (await call('/api/guests', 'tim@school.example', { method: 'DELETE', body: { email: 'new@other.example', undo: true, version: list.version } })).json();
  assert.deepEqual(list.ended.map(g => g.email), ['old@other.example']);
  list = await (await call('/api/guests', 'tim@school.example', { method: 'POST', body: { email: 'old@other.example', until: shift(3), version: list.version } })).json();
  assert.deepEqual([list.guests[0].addedBy, list.guests[0].note, list.ended.length], ['sam@school.example', 'Old note', 0]);
  list = await (await call('/api/guests', 'tim@school.example', { method: 'POST', body: { email: 'old@other.example', until: shift(3), note: '', version: list.version } })).json();
  assert.equal(list.guests[0].note, undefined);
});

test('without the school domains the site fails closed', async () => {
  const { call } = harness(listed(shift(5)), { STAFF_DOMAINS: '' });
  assert.equal((await call('/bank/catalogue-index.json', 'sam@school.example')).status, 503);
  assert.equal((await call('/api/settings', 'sam@school.example')).status, 503);
});

test('only guest admins change the list; each change rewrites the Access group', async () => {
  const { call, calls, env } = harness();
  assert.equal((await call('/api/guests', 'sam@school.example')).status, 403);
  const list = await (await call('/api/guests', 'tim@school.example')).json();
  assert.equal(list.access, 'ready');
  assert.equal(list.defaultUntil, shift(30));
  const bad = [[{ email: 'nope', until: shift(3) }, /email/], [{ email: 'a@other.example', until: shift(-1) }, /past/], [{ email: 'a@other.example', until: shift(400) }, /year/], [{ email: 'b@school.example', until: shift(3) }, /staff/], [{ email: 'a@other.example', until: '2026-02-30' }, /last day/]];
  for (const [body, error] of bad) {
    const response = await call('/api/guests', 'tim@school.example', { method: 'POST', body: { ...body, version: list.version } });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, error);
  }
  const added = await (await call('/api/guests', 'tim@school.example', { method: 'POST', body: { email: ' ZJC@Other.Example ', until: shift(30), note: 'Balcarras', version: list.version } })).json();
  assert.equal(added.access, 'synced');
  assert.deepEqual(added.guests.map(g => [g.email, g.until, g.note, g.addedBy]), [['zjc@other.example', shift(30), 'Balcarras', 'tim@school.example']]);
  assert.deepEqual(calls.at(-1), { url: `https://api.cloudflare.com/client/v4/accounts/${'c'.repeat(32)}/access/groups/${env.ACCESS_GUEST_GROUP_ID}`, method: 'PUT', body: { name: 'MathsDock guests', include: [{ email: { email: 'zjc@other.example' } }] } });
  // A stale copy is told to read again.
  assert.equal((await call('/api/guests', 'tim@school.example', { method: 'POST', body: { email: 'x@other.example', until: shift(3), version: list.version } })).status, 409);
  const removed = await (await call('/api/guests', 'tim@school.example', { method: 'DELETE', body: { email: 'zjc@other.example', version: added.version } })).json();
  assert.deepEqual(removed.guests, []);
  assert.equal(removed.ended[0].email, 'zjc@other.example');
  assert.deepEqual(calls.slice(-2).map(c => [c.method, c.url.split('/access/')[1], c.body]), [['PUT', `groups/${env.ACCESS_GUEST_GROUP_ID}`, { name: 'MathsDock guests', include: [{ email_domain: { domain: 'no-guests.invalid' } }] }], ['POST', 'organizations/revoke_user', { email: 'zjc@other.example' }]]);
  assert.equal((await call('/api/settings', 'zjc@other.example')).status, 403, 'an ended guest is refused at once');
});

test('the guest list is kept even before the Cloudflare API token is set up', async () => {
  const { call, calls } = harness(undefined, { CF_API_TOKEN: '' });
  const added = await (await call('/api/guests', 'tim@school.example', { method: 'POST', body: { email: 'zjc@other.example', until: shift(3), version: null } })).json();
  assert.equal(added.access, 'not-set-up');
  assert.equal(added.guests.length, 1);
  assert.equal(calls.length, 0);
});

test('the daily clean-up ends guests past their last day and signs them out', async () => {
  const start = { schema: 1, guests: [...listed(shift(-1)).guests, { ...listed(shift(2)).guests[0], email: 'keep@other.example', until: shift(2) }], ended: [] };
  const { env, calls } = harness(start);
  const fetcher = async (url, init) => { calls.push({ url, method: init.method, body: JSON.parse(init.body) }); return Response.json({}); };
  const result = await endExpiredGuests(env, { fetcher });
  assert.deepEqual(result, { ended: ['zjc@other.example'], access: 'synced' });
  const saved = JSON.parse(env.BANK.store.get(guestsKey));
  assert.deepEqual(saved.guests.map(g => g.email), ['keep@other.example']);
  assert.deepEqual(saved.ended.map(g => g.email), ['zjc@other.example']);
  assert.deepEqual(calls.map(c => c.body), [{ name: 'MathsDock guests', include: [{ email: { email: 'keep@other.example' } }] }, { email: 'zjc@other.example' }]);
});
