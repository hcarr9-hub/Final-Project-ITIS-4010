import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fixture, account, expectStatus, OFFER, TEST_PASSWORD } from './helpers.js';

test('registration validates credentials and duplicate email keys; login errors are generic', async t => {
  const app = await fixture(t);
  expectStatus(await app.request('/api/auth/register', { method: 'POST', body: { email: 'not-an-email', password: TEST_PASSWORD, display_name: 'Tester' } }), 400);
  expectStatus(await app.request('/api/auth/register', { method: 'POST', body: { email: 'short@example.test', password: 'too short', display_name: 'Tester' } }), 400);
  const alice = await account(app, 'alice');
  const duplicate = await app.request('/api/auth/register', { method: 'POST', body: { email: 'ALICE@EXAMPLE.TEST', password: TEST_PASSWORD, display_name: 'Duplicate' } });
  expectStatus(duplicate, 409);
  const wrong = await app.request('/api/auth/login', { method: 'POST', body: { email: alice.email, password: 'A wrong but long enough passphrase' } });
  const absent = await app.request('/api/auth/login', { method: 'POST', body: { email: 'missing@example.test', password: TEST_PASSWORD } });
  expectStatus(wrong, 401); expectStatus(absent, 401);
  assert.equal(wrong.json.error.message, absent.json.error.message);
  assert.equal(wrong.json.error.code, absent.json.error.code);
  assert.equal(expectStatus(await app.request('/api/session'), 200).user, null);
});

test('passwords preserve spaces rather than being silently trimmed', async t => {
  const app = await fixture(t);
  const password = `  ${TEST_PASSWORD}  `;
  const alice = await account(app, 'alice', { password });
  expectStatus(await app.request('/api/auth/login', { method: 'POST', body: { email: alice.email, password: password.trim() } }), 401);
  expectStatus(await app.request('/api/auth/login', { method: 'POST', body: { email: alice.email, password } }), 200);
});

test('session cookies have local-demo protections and the database stores only token hashes', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  assert.match(alice.sessionCookie, /;\s*HttpOnly\b/i);
  assert.match(alice.sessionCookie, /;\s*SameSite=Lax\b/i);
  assert.match(alice.sessionCookie, /;\s*Path=\/(?:;|$)/i);
  assert.doesNotMatch(alice.sessionCookie, /;\s*Domain=/i);
  assert.doesNotMatch(alice.sessionCookie, /;\s*Secure(?:;|$)/i);
  const rawToken = alice.cookie.slice('dirtdrop_session='.length);
  const expectedHash = createHash('sha256').update(rawToken).digest('hex');
  const session = app.store.db.prepare('SELECT * FROM sessions').get();
  assert.equal(session.token_hash, expectedHash);
  assert.equal(JSON.stringify(session).includes(rawToken), false);
  const user = app.store.db.prepare('SELECT * FROM users').get();
  assert.equal(JSON.stringify(user).includes(TEST_PASSWORD), false);
  const refreshed = expectStatus(await alice.request('/api/session'), 200);
  assert.equal(refreshed.user.id, alice.user.id);
  assert.equal(refreshed.csrf_token, alice.csrf);
  assert.equal(Object.hasOwn(refreshed, 'token'), false);
});

test('successful login rotates the presented session and logout invalidates it on the server', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  const response = await alice.request('/api/auth/login', { method: 'POST', body: { email: alice.email, password: TEST_PASSWORD } });
  const data = expectStatus(response, 200);
  const cookie = response.headers['set-cookie'].find(value => value.startsWith('dirtdrop_session=')).split(';')[0];
  assert.notEqual(cookie, alice.cookie);
  assert.equal(expectStatus(await alice.request('/api/session'), 200).user, null);
  expectStatus(await alice.request('/api/me/listings'), 401);
  const loggedOut = await app.request('/api/auth/logout', { method: 'POST', body: {}, cookie, csrf: data.csrf_token });
  expectStatus(loggedOut, 204);
  assert.match(loggedOut.headers['set-cookie'].join(';'), /Max-Age=0|Expires=/i);
  assert.equal(expectStatus(await app.request('/api/session', { cookie }), 200).user, null);
  expectStatus(await app.request('/api/me/listings', { cookie }), 401);
});

test('a forged cookie never creates a session or authorizes a protected route', async t => {
  const app = await fixture(t);
  const cookie = `dirtdrop_session=${'A'.repeat(43)}`;
  assert.equal(expectStatus(await app.request('/api/session', { cookie }), 200).user, null);
  expectStatus(await app.request('/api/me/listings', { cookie }), 401);
  assert.equal(app.store.db.prepare('SELECT COUNT(*) AS count FROM sessions').get().count, 0);
});

test('server-enforced idle expiry rejects the old cookie without waiting in real time', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  app.advance(30 * 60 * 1000 + 1);
  assert.equal(expectStatus(await alice.request('/api/session'), 200).user, null);
  expectStatus(await alice.request('/api/listings', { method: 'POST', body: OFFER }), 401);
});

test('absolute session expiry still applies when regular requests avoid idle expiry', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  for (let interval = 1; interval <= 23; interval++) {
    app.advance(20 * 60 * 1000);
    assert.equal(expectStatus(await alice.request('/api/session'), 200).user.id, alice.user.id);
  }
  app.advance(20 * 60 * 1000 + 1);
  assert.equal(expectStatus(await alice.request('/api/session'), 200).user, null);
  expectStatus(await alice.request('/api/me/summary'), 401);
});

test('mutations reject absent, null, foreign, suffix-spoofed and cross-site origins', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  for (const origin of [false, 'null', 'https://evil.example', `${app.origin}.evil.example`, `${app.origin}/unexpected-path`]) {
    expectStatus(await alice.request('/api/me', { method: 'PATCH', body: { display_name: 'Unwanted change' }, origin }), 403);
  }
  expectStatus(await alice.request('/api/me', { method: 'PATCH', body: { display_name: 'Unwanted change' }, headers: { 'sec-fetch-site': 'cross-site' } }), 403);
  assert.equal(expectStatus(await alice.request('/api/session'), 200).user.display_name, alice.user.display_name);
  for (const path of ['/api/auth/login', '/api/auth/register']) {
    expectStatus(await app.request(path, { method: 'POST', body: {}, origin: false }), 403);
    expectStatus(await app.request(path, { method: 'POST', body: {}, appHeader: false }), 403);
  }
});

test('authenticated mutations require a matching CSRF token, not merely a cookie', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  for (const csrf of [null, 'incorrect-token']) {
    expectStatus(await app.request('/api/listings', { method: 'POST', body: OFFER, cookie: alice.cookie, csrf }), 403);
    expectStatus(await app.request('/api/auth/logout', { method: 'POST', body: {}, cookie: alice.cookie, csrf }), 403);
  }
  assert.equal(expectStatus(await app.request('/api/listings'), 200).total, 0);
  expectStatus(await alice.request('/api/listings', { method: 'POST', body: OFFER }), 201);
  assert.equal(expectStatus(await alice.request('/api/session'), 200).user.id, alice.user.id);
});

test('unexpected Host headers are rejected independently of client-supplied Origin', async t => {
  const app = await fixture(t);
  for (const host of ['evil.example', 'localhost.evil.example', '127.0.0.1']) {
    expectStatus(await app.request('/api/listings', { headers: { host } }), 400);
  }
  expectStatus(await app.request('/api/auth/login', { method: 'POST', body: {}, headers: { host: 'evil.example', origin: 'http://evil.example' } }), 400);
  expectStatus(await app.request('/api/listings'), 200);
});

test('JSON parsing, media type, body limits and streamed bodies fail with structured errors', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  for (const rawBody of ['{', '[]', 'null', 'true']) {
    const response = await alice.request('/api/listings', { method: 'POST', rawBody });
    expectStatus(response, 400);
    assert.equal(typeof response.json.error.message, 'string');
  }
  expectStatus(await alice.request('/api/listings', { method: 'POST', rawBody: '{}', headers: { 'content-type': 'text/plain' } }), 415);
  const oversized = JSON.stringify({ description: 'a'.repeat(17 * 1024) });
  expectStatus(await alice.request('/api/listings', { method: 'POST', rawBody: oversized }), 413);
  expectStatus(await alice.request('/api/listings', { method: 'POST', rawBody: oversized, chunked: true }), 413);
  assert.equal(expectStatus(await app.request('/api/listings'), 200).total, 0);
});

test('unsupported methods, long URLs and traversal attempts cannot serve private files', async t => {
  const app = await fixture(t);
  const method = await app.request('/api/listings', { method: 'DELETE', body: {} });
  expectStatus(method, 405);
  assert.match(method.headers.allow, /GET/);
  expectStatus(await app.request('/api/auth/login'), 405);
  expectStatus(await app.request('/api/unknown'), 404);
  expectStatus(await app.request('/api/listings?q=' + 'a'.repeat(2050)), 414);
  for (const path of ['/src/store.js', '/data/dirtdrop-v2.sqlite', '/docs/security.md', '/.env', '/%2e%2e/src/store.js', '/public/../../data/dirtdrop-v2.sqlite', '/%2e%2e%2fdata%2fdirtdrop-v2.sqlite']) {
    const response = await app.request(path);
    assert.ok([400, 404].includes(response.status), `${path} unexpectedly returned ${response.status}`);
  }
});

test('HTML and API responses keep restrictive security and caching headers without CORS', async t => {
  const app = await fixture(t);
  for (const path of ['/', '/api/session', '/api/listings']) {
    const response = await app.request(path);
    expectStatus(response, 200);
    assert.equal(response.headers['x-content-type-options'], 'nosniff');
    assert.match(response.headers['cache-control'], /no-store/);
    const csp = response.headers['content-security-policy'];
    assert.match(csp, /script-src 'self'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /style-src 'self'/);
    assert.match(csp, /img-src 'self' https:\/\/tile\.openstreetmap\.org(?:;|$)/);
    assert.equal(response.headers['referrer-policy'], path === '/' ? 'origin' : 'no-referrer');
    assert.doesNotMatch(csp, /script-src[^;]*(?:unsafe-inline|unsafe-eval)/);
    assert.equal(response.headers['access-control-allow-origin'], undefined);
  }
  const home = await app.request('/');
  assert.match(home.text, /DirtDrop/);
  for (const path of ['/app.js', '/styles.css']) expectStatus(await app.request(path), 200);
});

test('registration throttles count invalid attempts and recover after their time window', async t => {
  const app = await fixture(t);
  const invalid = { email: 'bad-email', password: 'short', display_name: 'Test' };
  for (let attempt = 0; attempt < 5; attempt++) expectStatus(await app.request('/api/auth/register', { method: 'POST', body: invalid }), 400);
  const blocked = await app.request('/api/auth/register', { method: 'POST', body: invalid });
  expectStatus(blocked, 429);
  assert.ok(Number(blocked.headers['retry-after']) > 0);
  app.advance(15 * 60 * 1000 + 1);
  expectStatus(await app.request('/api/auth/register', { method: 'POST', body: invalid }), 400);
});

test('ten failed login attempts throttle the next attempt and allow recovery after expiry', async t => {
  const app = await fixture(t);
  const email = 'limited@example.test';
  expectStatus(await app.request('/api/auth/register', { method: 'POST', body: { email, password: TEST_PASSWORD, display_name: 'Limited account' } }), 201);
  for (let attempt = 0; attempt < 10; attempt++) expectStatus(await app.request('/api/auth/login', { method: 'POST', body: { email, password: 'Wrong password with sufficient length' } }), 401);
  const blocked = await app.request('/api/auth/login', { method: 'POST', body: { email, password: TEST_PASSWORD } });
  expectStatus(blocked, 429);
  assert.ok(Number(blocked.headers['retry-after']) > 0);
  app.advance(15 * 60 * 1000 + 1);
  expectStatus(await app.request('/api/auth/login', { method: 'POST', body: { email, password: TEST_PASSWORD } }), 200);
});

test('authenticated mutation throttling is independent from login and registration', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  for (let n = 0; n < 120; n++) {
    expectStatus(await alice.request('/api/me', { method: 'PATCH', body: { display_name: 'Same display name' } }), 200);
  }
  const blocked = await alice.request('/api/me', { method: 'PATCH', body: { display_name: 'Rate limit exceeded' } });
  expectStatus(blocked, 429);
  assert.ok(Number(blocked.headers['retry-after']) > 0);
  assert.equal(expectStatus(await alice.request('/api/session'), 200).user.display_name, 'Same display name');
  app.advance(60 * 1000 + 1);
  expectStatus(await alice.request('/api/me', { method: 'PATCH', body: { display_name: 'Window reset' } }), 200);
});
