import http from 'node:http';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createStore } from '../src/store.js';
import { createServer } from '../src/server.js';

// These credentials are synthetic, isolated test data, never shipped demo accounts.
export const TEST_PASSWORD = 'DirtDrop integration test passphrase 03';
export const OFFER = Object.freeze({
  kind: 'offer', material: 'Gravel', quantity: 4.5,
  title: 'Extra driveway gravel', area_id: 'demo-west', transport: 'Pickup',
  description: 'Unused gravel from a fictional landscaping project.',
  condition_notes: 'Unused dry gravel; material description is a test fixture.',
  material_declared: true,
});
export const REQUEST = Object.freeze({
  kind: 'request', material: 'Topsoil', quantity: 3,
  title: 'Topsoil wanted for garden beds', area_id: 'demo-central',
  transport: 'Either', description: 'A fictional project needs topsoil.',
});

export function expectStatus(response, status) {
  assert.equal(response.status, status, `${response.method} ${response.path}: ${response.text.slice(0, 600)}`);
  return response.json;
}

export async function fixture(t, options = {}) {
  let currentTime = options.now ?? Date.UTC(2026, 11, 6, 12, 0, 0);
  const store = createStore(options.database ?? ':memory:');
  const server = createServer(store, { clock: () => currentTime, logger: () => {} });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  const origin = `http://localhost:${port}`;
  let stopped = false;
  async function stop() {
    if (stopped) return;
    stopped = true;
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    store.close();
  }
  t.after(stop);

  async function request(path, options = {}) {
    const method = options.method ?? 'GET';
    const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(method);
    const headers = { host: `localhost:${port}`, connection: 'close' };
    if (unsafe) {
      headers['content-type'] = 'application/json';
      if (options.origin !== false) headers.origin = options.origin ?? origin;
      if (options.appHeader !== false) headers['x-dirtdrop-request'] = '1';
    }
    if (options.cookie) headers.cookie = options.cookie;
    if (options.csrf) headers['x-csrf-token'] = options.csrf;
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      if (value === null) delete headers[key.toLowerCase()];
      else headers[key.toLowerCase()] = value;
    }
    const content = options.rawBody !== undefined ? options.rawBody :
      options.body !== undefined ? JSON.stringify(options.body) : undefined;
    if (content !== undefined && !options.chunked && !('content-length' in headers)) {
      headers['content-length'] = Buffer.byteLength(content);
    }
    return new Promise((resolve, reject) => {
      const req = http.request({ hostname: '127.0.0.1', port, path, method, headers }, res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('error', reject);
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json;
          try { json = text ? JSON.parse(text) : null; } catch { json = undefined; }
          resolve({ status: res.statusCode, headers: res.headers, text, json, method, path });
        });
      });
      req.on('error', reject);
      req.setTimeout(10000, () => req.destroy(new Error('Integration request timed out')));
      if (content !== undefined) {
        if (options.chunked) {
          for (let i = 0; i < content.length; i += 1024) req.write(content.slice(i, i + 1024));
        } else req.write(content);
      }
      req.end();
    });
  }
  return { store, server, origin, request, stop, now: () => currentTime,
    advance: milliseconds => { currentTime += milliseconds; } };
}

export async function account(app, name = 'alice', options = {}) {
  const email = `${name}@example.test`;
  const password = options.password ?? TEST_PASSWORD;
  const registration = await app.request('/api/auth/register', {
    method: 'POST', body: { email, password, display_name: `Test ${name}` },
  });
  const user = expectStatus(registration, 201);
  assert.ok(Number.isInteger(user.id));
  const login = await app.request('/api/auth/login', { method: 'POST', body: { email, password } });
  const signedIn = expectStatus(login, 200);
  const setCookies = login.headers['set-cookie'] ?? [];
  const sessionCookie = setCookies.find(value => value.startsWith('dirtdrop_session='));
  assert.ok(sessionCookie, 'login sets the session cookie');
  const cookie = sessionCookie.split(';')[0];
  assert.equal(typeof signedIn.csrf_token, 'string');
  return { user: signedIn.user, cookie, csrf: signedIn.csrf_token, email, password, sessionCookie,
    request: (path, options = {}) => app.request(path, { cookie, csrf: signedIn.csrf_token, ...options }) };
}

export function assertNoPrivateFields(value) {
  const forbidden = /^(email|email_key|password|password_record|password_hash|salt|token|token_hash|csrf_token|applicant_contact|owner_contact|contact_email)$/;
  if (Array.isArray(value)) { for (const item of value) assertNoPrivateFields(item); return; }
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    assert.equal(forbidden.test(key), false, `private field exposed: ${key}`);
    assertNoPrivateFields(child);
  }
}
