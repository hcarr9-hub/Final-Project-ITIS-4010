import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, getSession, setSession, request } from '../public/api.js';

// Transport/session unit tests only. These stubs do not render or verify a browser UI.
function transportEnvironment(t) {
  const names = ['fetch', 'window', 'CustomEvent'];
  const original = new Map(names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const events = [];
  Object.defineProperty(globalThis, 'window', {
    configurable: true, writable: true,
    value: { dispatchEvent(event) { events.push(event.type); return true; } },
  });
  Object.defineProperty(globalThis, 'CustomEvent', {
    configurable: true, writable: true,
    value: class { constructor(type) { this.type = type; } },
  });
  setSession(null);
  t.after(() => {
    setSession(null);
    for (const name of names) {
      const descriptor = original.get(name);
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });
  return {
    events,
    fetchWith(fn) {
      Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: fn });
    },
  };
}

function unauthorized() {
  return new Response(JSON.stringify({ error: { code: 'authentication_required', message: 'Sign in to continue.' } }), {
    status: 401, headers: { 'Content-Type': 'application/json' },
  });
}
const isUnauthorized = error => error instanceof ApiError && error.status === 401;

test('a current authenticated 401 clears local identity and announces session expiry', async t => {
  const env = transportEnvironment(t);
  setSession({ user: { id: 1, display_name: 'Test Alice' }, csrf_token: 'session-A-csrf' });
  env.fetchWith(async (path, options) => {
    assert.equal(path, '/api/me');
    assert.equal(options.credentials, 'same-origin');
    assert.equal(options.headers['X-CSRF-Token'], 'session-A-csrf');
    return unauthorized();
  });
  await assert.rejects(request('/api/me', { method: 'PATCH', data: { display_name: 'Updated' } }), isUnauthorized);
  assert.deepEqual(getSession(), { user: null, csrf_token: null });
  assert.deepEqual(env.events, ['dirtdrop-session-expired']);
});

test('a failed pre-authentication request preserves an existing session', async t => {
  const env = transportEnvironment(t);
  const existing = { user: { id: 1, display_name: 'Test Alice' }, csrf_token: 'session-A-csrf' };
  setSession(existing);
  env.fetchWith(async (_path, options) => {
    assert.equal(options.headers['X-DirtDrop-Request'], '1');
    assert.equal(options.headers['X-CSRF-Token'], undefined);
    return unauthorized();
  });
  await assert.rejects(request('/api/auth/login', {
    method: 'POST', preAuth: true,
    data: { email: 'fictional@example.test', password: 'An intentionally incorrect fixture passphrase' },
  }), isUnauthorized);
  assert.deepEqual(getSession(), existing);
  assert.deepEqual(env.events, []);
});

test('a delayed prior-session 401 cannot clear a newer login, even for the same user', async t => {
  const env = transportEnvironment(t);
  for (const newerId of [2, 1]) {
    setSession({ user: { id: 1, display_name: 'Original identity' }, csrf_token: 'session-A-csrf' });
    let deliverResponse;
    env.fetchWith((_path, options) => {
      assert.equal(options.headers['X-CSRF-Token'], 'session-A-csrf');
      return new Promise(resolve => { deliverResponse = resolve; });
    });
    const inFlight = request('/api/me', { method: 'PATCH', data: { display_name: 'Old request' } });
    const rejected = assert.rejects(inFlight, isUnauthorized);
    const newer = { user: { id: newerId, display_name: 'New login' }, csrf_token: 'session-B-csrf' };
    setSession(newer);
    deliverResponse(unauthorized());
    await rejected;
    assert.deepEqual(getSession(), newer);
    assert.deepEqual(env.events, []);
  }
});
