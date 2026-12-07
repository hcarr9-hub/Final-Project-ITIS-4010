import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixture, account, expectStatus, assertNoPrivateFields, OFFER, REQUEST } from './helpers.js';

test('fresh setup exposes five explicit demo areas and an empty paginated collection', async t => {
  const app = await fixture(t);
  const areas = expectStatus(await app.request('/api/areas'), 200);
  assert.equal(areas.length, 5);
  assert.deepEqual(new Set(areas.map(area => area.id)), new Set(['demo-central', 'demo-north', 'demo-south', 'demo-east', 'demo-west']));
  assert.ok(areas.every(area => area.is_demo && Number.isFinite(area.latitude) && Number.isFinite(area.longitude)));
  const page = expectStatus(await app.request('/api/listings'), 200);
  assert.deepEqual(page, { items: [], total: 0, limit: 20, offset: 0 });
});

test('signed-out users can browse but cannot post or access private account collections', async t => {
  const app = await fixture(t);
  expectStatus(await app.request('/api/listings', { method: 'POST', body: OFFER }), 401);
  for (const path of ['/api/me/listings', '/api/me/summary']) expectStatus(await app.request(path), 401);
  assert.deepEqual(expectStatus(await app.request('/api/session'), 200), { user: null, csrf_token: null });
  assert.equal(expectStatus(await app.request('/api/listings'), 200).total, 0);
});

test('one authenticated account publishes both offers and requests with safe public fields', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  const offer = expectStatus(await alice.request('/api/listings', { method: 'POST', body: OFFER }), 201);
  const request = expectStatus(await alice.request('/api/listings', { method: 'POST', body: REQUEST }), 201);
  assert.equal(offer.owner_id, alice.user.id);
  assert.equal(request.owner_id, alice.user.id);
  assert.equal(offer.kind, 'offer');
  assert.equal(request.kind, 'request');
  assert.equal(offer.revision, 1);
  assert.equal(offer.status, 'open');
  assert.equal(offer.area.id, 'demo-west');
  assert.equal(Boolean(offer.is_demo), false);
  assert.equal(request.condition_notes, null);
  const page = expectStatus(await app.request('/api/listings'), 200);
  assert.deepEqual(page.items.map(item => item.id), [request.id, offer.id]);
  assert.equal(page.total, 2);
  assertNoPrivateFields(page);
  assert.equal(JSON.stringify(page).includes(alice.email), false);
  const own = expectStatus(await alice.request('/api/me/listings'), 200);
  assert.equal(own.total, 2);
  const summary = expectStatus(await alice.request('/api/me/summary'), 200);
  assert.deepEqual(summary, { active_offers: 1, active_requests: 1, awaiting_decision: 0 });
});

test('ownership is enforced for direct API edits and withdrawals; withdrawn listings are private', async t => {
  const app = await fixture(t);
  const alice = await account(app, 'alice');
  const bob = await account(app, 'bob');
  const listing = expectStatus(await alice.request('/api/listings', { method: 'POST', body: OFFER }), 201);
  expectStatus(await bob.request(`/api/listings/${listing.id}`, { method: 'PATCH', body: { title: 'Unauthorized edit', expected_revision: 1 } }), 403);
  expectStatus(await bob.request(`/api/listings/${listing.id}/withdraw`, { method: 'POST', body: { expected_revision: 1 } }), 403);
  assert.equal(expectStatus(await app.request(`/api/listings/${listing.id}`), 200).title, OFFER.title);
  assert.equal(expectStatus(await bob.request('/api/me/listings'), 200).total, 0);
  const withdrawn = expectStatus(await alice.request(`/api/listings/${listing.id}/withdraw`, { method: 'POST', body: { expected_revision: 1 } }), 200);
  assert.equal(withdrawn.status, 'withdrawn');
  expectStatus(await app.request(`/api/listings/${listing.id}`), 404);
  expectStatus(await bob.request(`/api/listings/${listing.id}`), 404);
  assert.equal(expectStatus(await alice.request(`/api/listings/${listing.id}`), 200).status, 'withdrawn');
  assert.equal(expectStatus(await app.request('/api/listings'), 200).total, 0);
  assert.equal(expectStatus(await alice.request('/api/me/listings?status=withdrawn'), 200).total, 1);
  expectStatus(await alice.request(`/api/listings/${listing.id}`, { method: 'PATCH', body: { title: 'Cannot edit withdrawn', expected_revision: withdrawn.revision } }), 409);
});

test('revision checks reject stale updates; a no-op save does not advance the revision', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  const listing = expectStatus(await alice.request('/api/listings', { method: 'POST', body: OFFER }), 201);
  const updated = expectStatus(await alice.request(`/api/listings/${listing.id}`, { method: 'PATCH', body: { quantity: 5.5, expected_revision: listing.revision } }), 200);
  assert.equal(updated.quantity, 5.5);
  assert.equal(updated.revision, 2);
  expectStatus(await alice.request(`/api/listings/${listing.id}`, { method: 'PATCH', body: { quantity: 99, expected_revision: 1 } }), 409);
  expectStatus(await alice.request(`/api/listings/${listing.id}/withdraw`, { method: 'POST', body: { expected_revision: 1 } }), 409);
  const unchanged = expectStatus(await alice.request(`/api/listings/${listing.id}`, { method: 'PATCH', body: { quantity: 5.5, expected_revision: 2 } }), 200);
  assert.equal(unchanged.revision, 2);
  assert.equal(expectStatus(await app.request(`/api/listings/${listing.id}`), 200).quantity, 5.5);
});

test('listing fields, material declarations and privileged-field rejection are enforced server-side', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  const patches = [
    { quantity: 0 }, { quantity: -1 }, { quantity: 0.001 }, { quantity: '4' }, { quantity: 100001 }, { quantity: null },
    { kind: 'unknown' }, { material: 'Unknown' }, { transport: 'Courier' }, { area_id: 'real-address' },
    { title: '  ' }, { title: 'a'.repeat(81) }, { description: 'a'.repeat(501) },
    { condition_notes: '' }, { condition_notes: 'a'.repeat(501) }, { material_declared: false }, { material_declared: 'true' },
    { owner_id: alice.user.id }, { status: 'closed' }, { is_demo: true }, { created_at: '2000-01-01' },
  ];
  for (const patch of patches) {
    const response = await alice.request('/api/listings', { method: 'POST', body: { ...OFFER, ...patch } });
    const error = expectStatus(response, 400);
    assert.equal(typeof error.error.code, 'string');
    assert.equal(typeof error.error.message, 'string');
  }
  const withoutDeclaration = { ...OFFER }; delete withoutDeclaration.material_declared;
  expectStatus(await alice.request('/api/listings', { method: 'POST', body: withoutDeclaration }), 400);
  assert.equal(expectStatus(await app.request('/api/listings'), 200).total, 0);
  const listing = expectStatus(await alice.request('/api/listings', { method: 'POST', body: OFFER }), 201);
  for (const patch of [{ owner_id: alice.user.id }, { kind: 'request' }, { is_demo: true }, { status: 'reserved' }]) {
    expectStatus(await alice.request(`/api/listings/${listing.id}`, { method: 'PATCH', body: { ...patch, expected_revision: listing.revision } }), 400);
  }
});

test('Unicode text lengths and inclusive quantity boundaries use the documented contract', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  const title = '🌱'.repeat(80);
  const minimum = expectStatus(await alice.request('/api/listings', { method: 'POST', body: { ...OFFER, title, quantity: 0.01 } }), 201);
  assert.equal(minimum.title, title);
  assert.equal(minimum.quantity, 0.01);
  expectStatus(await alice.request('/api/listings', { method: 'POST', body: { ...OFFER, title: '🌱'.repeat(81) } }), 400);
  const maximum = expectStatus(await alice.request('/api/listings', { method: 'POST', body: { ...REQUEST, quantity: 100000 } }), 201);
  assert.equal(maximum.quantity, 100000);
  const decimal = expectStatus(await alice.request('/api/listings', { method: 'POST', body: { ...REQUEST, quantity: 0.015 } }), 201);
  assert.equal(decimal.quantity, 0.015);
});

test('filters combine compatible transport, material, area, quantity and literal keyword search', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  const records = [
    { ...OFFER, title: 'Driveway gravel pickup', quantity: 4, transport: 'Pickup' },
    { ...OFFER, title: 'Driveway gravel either', quantity: 6, transport: 'Either' },
    { ...OFFER, title: 'Driveway gravel delivery', quantity: 8, transport: 'Delivery' },
    { ...OFFER, material: 'Sand', title: 'Sand for west district', quantity: 6 },
    { ...REQUEST },
  ];
  for (const body of records) expectStatus(await alice.request('/api/listings', { method: 'POST', body }), 201);
  const combined = expectStatus(await app.request('/api/listings?kind=offer&material=Gravel&transport=Pickup&area_id=demo-west&min_quantity=4&max_quantity=6&q=DRIVEWAY'), 200);
  assert.equal(combined.total, 2);
  assert.deepEqual(combined.items.map(item => item.transport), ['Either', 'Pickup']);
  const delivery = expectStatus(await app.request('/api/listings?kind=offer&material=Gravel&transport=Delivery'), 200);
  assert.deepEqual(delivery.items.map(item => item.transport), ['Delivery', 'Either']);
  assert.equal(expectStatus(await app.request('/api/listings?material=Gravel&transport=Either'), 200).total, 3);
  assert.equal(expectStatus(await app.request('/api/listings?q=%25'), 200).total, 0);
  assert.equal(expectStatus(await app.request('/api/listings?q=_'), 200).total, 0);
  assert.equal(expectStatus(await app.request('/api/listings?q=impossible-result'), 200).total, 0);
  assert.equal(expectStatus(await app.request('/api/listings?q=Central'), 200).total, 1);
});

test('pagination returns consistent totals and explicit bounds instead of silently truncating', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  const ids = [];
  for (let n = 0; n < 4; n++) ids.push(expectStatus(await alice.request('/api/listings', { method: 'POST', body: { ...REQUEST, title: `Request number ${n}` } }), 201).id);
  const page = expectStatus(await app.request('/api/listings?limit=2&offset=1'), 200);
  assert.deepEqual(page.items.map(item => item.id), [ids[2], ids[1]]);
  assert.equal(page.total, 4); assert.equal(page.limit, 2); assert.equal(page.offset, 1);
  const empty = expectStatus(await app.request('/api/listings?limit=2&offset=4'), 200);
  assert.equal(empty.total, 4); assert.deepEqual(empty.items, []);
  const own = expectStatus(await alice.request('/api/me/listings?kind=request&limit=2&offset=2'), 200);
  assert.equal(own.total, 4); assert.equal(own.items.length, 2);
  for (const query of ['limit=0', 'limit=51', 'offset=-1', 'offset=1.5', 'min_quantity=10&max_quantity=1', 'material=Other', 'kind=other', 'area_id=unlisted', 'q=' + 'a'.repeat(101), 'unexpected=1']) {
    expectStatus(await app.request(`/api/listings?${query}`), 400);
  }
});

test('SQL-looking and HTML-looking text stays data and never discloses user credentials', async t => {
  const app = await fixture(t);
  const alice = await account(app);
  const title = "Test'); DROP TABLE listings; --";
  const description = '<img src=x onerror="alert(1)">';
  const listing = expectStatus(await alice.request('/api/listings', { method: 'POST', body: { ...OFFER, title, description } }), 201);
  const result = expectStatus(await app.request(`/api/listings?q=${encodeURIComponent(title)}`), 200);
  assert.equal(result.total, 1);
  assert.equal(result.items[0].title, title);
  assert.equal(result.items[0].description, description);
  assertNoPrivateFields(result);
  const detail = expectStatus(await app.request(`/api/listings/${listing.id}`), 200);
  assertNoPrivateFields(detail);
  expectStatus(await alice.request('/api/listings', { method: 'POST', body: REQUEST }), 201);
  assert.equal(expectStatus(await app.request('/api/listings'), 200).total, 2);
});

test('profile changes are scoped to the current user and cannot set privileged account fields', async t => {
  const app = await fixture(t);
  const alice = await account(app, 'alice');
  const bob = await account(app, 'bob');
  const updated = expectStatus(await alice.request('/api/me', { method: 'PATCH', body: { display_name: 'New display name', contact_preference: 'prefill_account_email' } }), 200);
  assert.equal(updated.id, alice.user.id);
  assert.equal(updated.display_name, 'New display name');
  assert.equal(updated.contact_preference, 'prefill_account_email');
  assert.equal(expectStatus(await bob.request('/api/session'), 200).user.display_name, bob.user.display_name);
  for (const body of [{ email: 'replacement@example.test' }, { id: bob.user.id }, { password: 'New password should not be accepted' }, { contact_preference: 'share_always' }]) {
    expectStatus(await alice.request('/api/me', { method: 'PATCH', body }), 400);
  }
  assert.equal(expectStatus(await alice.request('/api/session'), 200).user.email, alice.email);
});

test('registered ownership and sessions survive restarting against the same database', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'dirtdrop-http-persistence-'));
  const applications = [];
  t.after(async () => {
    for (const app of applications) await app.stop();
    await rm(directory, { recursive: true, force: true });
  });
  const database = join(directory, 'test.sqlite');
  const first = await fixture(t, { database });
  applications.push(first);
  const alice = await account(first);
  const listing = expectStatus(await alice.request('/api/listings', { method: 'POST', body: OFFER }), 201);
  await first.stop();
  const reopened = await fixture(t, { database });
  applications.push(reopened);
  const session = expectStatus(await reopened.request('/api/session', { cookie: alice.cookie }), 200);
  assert.equal(session.user.id, alice.user.id);
  const own = expectStatus(await reopened.request('/api/me/listings', { cookie: alice.cookie }), 200);
  assert.equal(own.items[0].id, listing.id);
  assert.equal(own.items[0].owner_id, alice.user.id);
});
