import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceMiles } from '../src/distance.js';
import { fixture, expectStatus, assertNoPrivateFields } from './helpers.js';
import { actors, publish, apply, accept, action, businessSnapshot } from './phase4-helpers.js';

test('distance uses the documented spherical radius and remains finite at coincident and antipodal points', () => {
  const quarterCircumference = 3958.8 * Math.PI / 2;
  assert.equal(distanceMiles(47.6, -122.33, 47.6, -122.33), 0);
  assert.ok(Math.abs(distanceMiles(0, 0, 0, 90) - quarterCircumference) < 1e-9);
  const a = distanceMiles(47.6, -122.33, 47.75, -122.1);
  const b = distanceMiles(47.75, -122.1, 47.6, -122.33);
  assert.ok(a > 0);
  assert.ok(Math.abs(a - b) < 1e-10);
  for (const coordinates of [[0, 0, 0, 180], [89.999999, 0, -89.999999, 179.999999]]) {
    const antipodal = distanceMiles(...coordinates);
    assert.ok(Number.isFinite(antipodal));
    assert.ok(Math.abs(antipodal - 3958.8 * Math.PI) < 0.001);
  }
  assert.ok(Math.abs(distanceMiles(0, 179, 0, -179) - 3958.8 * 2 * Math.PI / 180) < 1e-9);
});

test('public distance browsing sorts before paging and includes the exact unrounded radius boundary', async t => {
  const { app, owner } = await actors(t, ['owner']);
  const north = await publish(owner, { area_id: 'demo-north', title: 'Northern gravel' });
  const centralOld = await publish(owner, { area_id: 'demo-central', title: 'Older central gravel' });
  const west = await publish(owner, { area_id: 'demo-west', title: 'Western gravel' });
  const centralNew = await publish(owner, { area_id: 'demo-central', title: 'Newer central gravel' });
  const withoutOrigin = expectStatus(await app.request('/api/listings'), 200);
  assert.deepEqual(withoutOrigin.items.map(item => item.id), [centralNew.id, west.id, centralOld.id, north.id]);
  const ranked = expectStatus(await app.request('/api/listings?origin_area_id=demo-central'), 200);
  const expected = [north, centralOld, west, centralNew].map(item => ({
    id: item.id,
    distance: distanceMiles(47.6, -122.33, item.area.latitude, item.area.longitude),
  })).sort((left, right) => left.distance - right.distance || right.id - left.id);
  assert.deepEqual(ranked.items.map(item => item.id), expected.map(item => item.id));
  assert.equal(ranked.items[0].id, centralNew.id);
  assert.equal(ranked.items[0].distance_miles, 0);
  assert.equal(ranked.items[1].id, centralOld.id);
  const paged = expectStatus(await app.request('/api/listings?origin_area_id=demo-central&limit=1&offset=1'), 200);
  assert.equal(paged.total, 4);
  assert.deepEqual(paged.items.map(item => item.id), [centralOld.id]);
  const boundary = ranked.items.find(item => item.id === north.id).distance_miles;
  const meridianDistance = (47.75 - 47.6) * Math.PI / 180 * 3958.8;
  assert.ok(Math.abs(boundary - meridianDistance) < 1e-10);
  assert.notEqual(boundary, Number(boundary.toFixed(1)), 'the API returns unrounded distance for filtering');
  const prefix = '/api/listings?origin_area_id=demo-central&area_id=demo-north&material=Gravel&transport=Pickup&min_quantity=4&max_quantity=5';
  const included = expectStatus(await app.request(`${prefix}&radius_miles=${boundary}`), 200);
  assert.deepEqual(included.items.map(item => item.id), [north.id]);
  const excluded = expectStatus(await app.request(`${prefix}&radius_miles=${boundary - 1e-8}`), 200);
  assert.equal(excluded.total, 0);
  const tinyRadius = expectStatus(await app.request('/api/listings?origin_area_id=demo-central&radius_miles=0.000001'), 200);
  assert.deepEqual(tinyRadius.items.map(item => item.id), [centralNew.id, centralOld.id]);
  assertNoPrivateFields(ranked);
});

test('distance filters reject invalid radii and origins while preserving the exact-area filter', async t => {
  const app = await fixture(t);
  for (const query of [
    'radius_miles=25', 'radius_miles=25&area_id=demo-central',
    'origin_area_id=not-supported',
    'origin_area_id=demo-central&radius_miles=0', 'origin_area_id=demo-central&radius_miles=-1',
    'origin_area_id=demo-central&radius_miles=250.01', 'origin_area_id=demo-central&radius_miles=Infinity',
    'origin_area_id=demo-central&radius_miles=NaN', 'origin_area_id=demo-central&radius_miles=1mile',
    'origin_area_id=demo-central&radius_miles=25&radius_miles=30',
  ]) expectStatus(await app.request(`/api/listings?${query}`), 400);
  for (const query of ['area_id=demo-west', 'origin_area_id=demo-central', 'origin_area_id=demo-central&radius_miles=250']) {
    assert.deepEqual(expectStatus(await app.request(`/api/listings?${query}`), 200), { items: [], total: 0, limit: 20, offset: 0 });
  }
});

test('request matches enforce material, complete quantity, transport, owner, state, distance, and pagination without side effects', async t => {
  const { app, owner, applicant } = await actors(t);
  const source = await publish(owner, { kind: 'request', material: 'Gravel', quantity: 6, transport: 'Pickup', area_id: 'demo-central' });
  const centralOld = await publish(applicant, { quantity: 6, area_id: 'demo-central' });
  const farther = await publish(applicant, { quantity: 10, transport: 'Either', area_id: 'demo-west' });
  const centralNew = await publish(applicant, { quantity: 20, area_id: 'demo-central' });
  await publish(owner, { quantity: 20, area_id: 'demo-central', title: 'Same owner is excluded' });
  await publish(applicant, { quantity: 5.999, title: 'Not enough quantity' });
  await publish(applicant, { quantity: 20, material: 'Topsoil', title: 'Wrong material' });
  await publish(applicant, { kind: 'request', material: 'Gravel', quantity: 6, title: 'Same kind' });
  await publish(applicant, { quantity: 20, transport: 'Delivery', title: 'Incompatible transport' });
  const withdrawn = await publish(applicant, { quantity: 20, title: 'Withdrawn gravel' });
  expectStatus(await applicant.request(`/api/listings/${withdrawn.id}/withdraw`, { method: 'POST', body: { expected_revision: withdrawn.revision } }), 200);
  const reserved = await publish(applicant, { quantity: 20, title: 'Reserved gravel' });
  await accept(applicant, reserved, await apply(owner, reserved));
  const closed = await publish(applicant, { quantity: 20, title: 'Closed gravel' });
  const closedExchange = await apply(owner, closed);
  await accept(applicant, closed, closedExchange);
  await action(applicant, closedExchange, 'complete', { transfer_confirmed: true });
  const before = businessSnapshot(app);
  const path = `/api/listings/${source.id}/matches`;
  const matches = expectStatus(await owner.request(path), 200);
  assert.equal(matches.total, 3);
  assert.deepEqual(matches.items.map(item => item.id), [centralNew.id, centralOld.id, farther.id]);
  for (const item of matches.items) {
    assert.ok(Number.isFinite(item.distance_miles));
    assert.ok(Array.isArray(item.match_reasons) && item.match_reasons.length > 0);
    assert.ok(item.match_reasons.every(reason => typeof reason === 'string' && reason.trim().length > 0));
  }
  assertNoPrivateFields(matches);
  const page = expectStatus(await owner.request(`${path}?limit=1&offset=1`), 200);
  assert.deepEqual({ total: page.total, limit: page.limit, offset: page.offset }, { total: 3, limit: 1, offset: 1 });
  assert.deepEqual(page.items.map(item => item.id), [centralOld.id]);
  const radius = matches.items[2].distance_miles;
  assert.equal(expectStatus(await owner.request(`${path}?radius_miles=${radius}`), 200).total, 3);
  assert.equal(expectStatus(await owner.request(`${path}?radius_miles=${radius - 1e-8}`), 200).total, 2);
  assert.equal(expectStatus(await owner.request(`${path}?offset=999`), 200).items.length, 0);
  for (const query of ['radius_miles=0', 'radius_miles=251', 'radius_miles=NaN', 'origin_area_id=demo-west', 'material=Topsoil', 'limit=51']) {
    expectStatus(await owner.request(`${path}?${query}`), 400);
  }
  expectStatus(await app.request(path), 401);
  expectStatus(await applicant.request(path), 403);
  expectStatus(await owner.request('/api/listings/999999/matches'), 404);
  assert.equal(businessSnapshot(app), before, 'reading suggestions never reserves, edits or creates an exchange');
  assert.equal(expectStatus(await owner.request(`/api/listings/${source.id}`), 200).status, 'open');
  expectStatus(await owner.request(`/api/listings/${source.id}/withdraw`, { method: 'POST', body: { expected_revision: source.revision } }), 200);
  expectStatus(await owner.request(path), 409);
  expectStatus(await applicant.request(path), 404);
});

test('offer matches admit smaller or equal requests and require a concrete shared transport option', async t => {
  const { app, owner, applicant } = await actors(t);
  const source = await publish(owner, { quantity: 10, transport: 'Delivery', area_id: 'demo-central' });
  const smaller = await publish(applicant, { kind: 'request', material: 'Gravel', quantity: 6, transport: 'Either', area_id: 'demo-central' });
  const equal = await publish(applicant, { kind: 'request', material: 'Gravel', quantity: 10, transport: 'Delivery', area_id: 'demo-central' });
  await publish(applicant, { kind: 'request', material: 'Gravel', quantity: 10.001, transport: 'Delivery' });
  await publish(applicant, { kind: 'request', material: 'Gravel', quantity: 5, transport: 'Pickup' });
  await publish(owner, { kind: 'request', material: 'Gravel', quantity: 5, transport: 'Either' });
  const before = businessSnapshot(app);
  const matches = expectStatus(await owner.request(`/api/listings/${source.id}/matches`), 200);
  assert.deepEqual(matches.items.map(item => item.id), [equal.id, smaller.id]);
  assert.equal(matches.total, 2);
  assert.equal(businessSnapshot(app), before);
  assert.equal(expectStatus(await app.request(`/api/listings/${source.id}`), 200).quantity, 10);
});
