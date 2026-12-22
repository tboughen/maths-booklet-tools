import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteHeaders, robotsTxt, parseHeaders, headersFor, contentSecurityPolicy } from './site-headers.mjs';

const rules = parseHeaders(siteHeaders);

test('every page gets the security headers and a noindex tag', () => {
  const page = headersFor(rules, '/tools/venn');
  assert.equal(page['X-Content-Type-Options'], 'nosniff');
  assert.equal(page['X-Frame-Options'], 'SAMEORIGIN');
  assert.equal(page['X-Robots-Tag'], 'noindex, nofollow');
  assert.match(page['Strict-Transport-Security'], /^max-age=\d{8}/);
  assert.equal(page['Content-Security-Policy'], contentSecurityPolicy);
  assert.equal(page['Cache-Control'], undefined);
});

test('cache rules still apply alongside the security headers', () => {
  assert.equal(headersFor(rules, '/bank/catalogue.json')['Cache-Control'], 'no-cache');
  const asset = headersFor(rules, '/assets/index-abc123.js');
  assert.equal(asset['Cache-Control'], 'public, max-age=31536000, immutable');
  assert.equal(asset['X-Content-Type-Options'], 'nosniff');
});

test('post-16 cache rules use one splat each, with a placeholder for the qualification folder', () => {
  for (const { pattern } of rules) assert.ok(pattern.split('*').length <= 2, `${pattern} has more than one splat`);
  assert.ok(rules.some(rule => rule.pattern === '/bank/post16/:qualification/catalogue-papers/*'));
  const paper = headersFor(rules, `/bank/post16/alevel-maths/catalogue-papers/9MA0_JUN_2023_31.${'c'.repeat(16)}.json`);
  assert.equal(paper['Cache-Control'], 'public, max-age=31536000, immutable');
  assert.equal(paper['X-Content-Type-Options'], 'nosniff');
  assert.equal(headersFor(rules, '/bank/post16/alevel-further/catalogue-index.json')['Cache-Control'], 'no-cache');
  assert.equal(headersFor(rules, '/bank/post16/alevel-maths/catalogue.json')['Cache-Control'], 'no-cache');
  assert.equal(headersFor(rules, '/bank/post16/qualifications.json')['Cache-Control'], 'no-cache');
  // The placeholder is one folder only.
  assert.equal(headersFor(rules, '/bank/post16/a/b/catalogue.json')['Cache-Control'], undefined);
});

test('the policy keeps pdf.js and exports working without allowing eval or other origins', () => {
  // The only other origins: the three AI providers (Anthropic, OpenAI, Google Gemini) the worksheet maker calls with the teacher's own key, for fetch only.
  const providers = "connect-src 'self' data: blob: https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com";
  assert.ok(contentSecurityPolicy.includes(providers));
  assert.match(contentSecurityPolicy, /script-src 'self' 'wasm-unsafe-eval'(;|$)/);
  assert.match(contentSecurityPolicy, /worker-src 'self' blob:/);
  assert.match(contentSecurityPolicy, /img-src 'self' data: blob:/);
  assert.doesNotMatch(contentSecurityPolicy.replace(providers, ''), /'unsafe-eval'|https?:|\*/);
  assert.match(contentSecurityPolicy, /frame-ancestors 'self'/);
});

test('robots.txt blocks every crawler', () => {
  assert.equal(robotsTxt, 'User-agent: *\nDisallow: /\n');
});
