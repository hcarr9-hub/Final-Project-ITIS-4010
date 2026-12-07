import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { groupListingsByArea, pageMapLabel } from '../public/map-data.js';
import { formatQuantity } from '../public/ui.js';
import { fixture, expectStatus } from './helpers.js';

const makeListing = (id, latitude = 47.6, longitude = -122.33) => ({
  id, title: 'Fixture ' + id,
  area: { id: 'demo-central', label: 'Central district — demo', latitude, longitude, is_demo: true },
});

test('map groups shared centroids without losing listings or modifying page items', () => {
  const items = [makeListing(7), makeListing(6), makeListing(2, 47.75)];
  const before = JSON.stringify(items);
  const groups = groupListingsByArea(items);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].items.map(item => item.id), [7, 6]);
  assert.deepEqual(groups[1].items.map(item => item.id), [2]);
  assert.equal(JSON.stringify(items), before);
  assert.equal(groupListingsByArea([makeListing(1, NaN), makeListing(2, 100), { id: 3 }]).length, 0);
});

test('map page labels expose pagination scope and recoverable empty pages honestly', () => {
  assert.match(pageMapLabel({ items: [makeListing(3), makeListing(2)], total: 35, offset: 20 }), /21–22 of 35/);
  assert.match(pageMapLabel({ items: [], total: 5, offset: 20 }), /No posts on this result page/);
  assert.doesNotMatch(pageMapLabel({ items: [], total: 0, offset: 0 }), /1–0/);
});

test('whole-quantity display retains valid fine precision without changing exchange terms', () => {
  for (const quantity of [0.010000000001, 4.123456789012345, 99999.12345678901, .01, 100000]) {
    assert.equal(Number(formatQuantity(quantity).replaceAll(',', '')), quantity);
  }
});

test('all map module dependencies and vendored assets are locally served with verified original bytes', async t => {
  const app = await fixture(t);
  for (const [path, type] of [
    ['/map.js', 'text/javascript'], ['/map-data.js', 'text/javascript'], ['/map-loader.js', 'text/javascript'], ['/map.css', 'text/css'],
    ['/exchanges-ui.js', 'text/javascript'], ['/vendor/leaflet/leaflet.js', 'text/javascript'],
    ['/vendor/leaflet/leaflet.css', 'text/css'], ['/vendor/leaflet/leaflet.js.map', 'application/json'],
    ['/vendor/leaflet/images/marker-icon.png', 'image/png'], ['/vendor/leaflet/LICENSE', 'text/plain'],
  ]) {
    const response = await app.request(path);
    expectStatus(response, 200);
    assert.ok(response.headers['content-type'].startsWith(type), path);
    assert.ok(response.text.length > 0, path);
  }
  const home = expectStatus(await app.request('/'), 200);
  assert.equal(home, undefined); // The shell is HTML, not an accidental JSON API response.
  const provenance = JSON.parse(await readFile(new URL('../docs/leaflet-provenance.json', import.meta.url), 'utf8'));
  assert.equal(provenance.version, '1.9.4');
  for (const asset of provenance.files) {
    const bytes = await readFile(new URL('../' + asset.path, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path);
  }
});
