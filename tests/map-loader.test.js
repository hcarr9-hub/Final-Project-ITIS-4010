import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMapPlaceholder } from '../public/map-loader.js';

// Promise/lifecycle tests only: no browser, DOM, Leaflet, or network is executed.
const settle = () => new Promise(resolve => setImmediate(resolve));
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function placeholder() {
  let text = 'Loading optional map';
  const changes = [];
  return {
    changes,
    get textContent() { return text; },
    set textContent(value) { text = value; changes.push({ text: value }); },
    replaceChildren(...children) { changes.push({ children }); },
  };
}
const page = Object.freeze({
  items: Object.freeze([{ id: 21 }, { id: 22 }]), total: 48, limit: 2, offset: 20,
});

test('the optional map returns synchronously while its module is pending, then mounts the current result page', async () => {
  const load = deferred();
  const slot = placeholder();
  const controller = new AbortController();
  let importCalls = 0;
  let createCalls = 0;
  let received;
  const map = { kind: 'map fixture' };
  const returned = createMapPlaceholder(page, controller.signal, {
    createPlaceholder: () => slot,
    load: () => { importCalls += 1; return load.promise; },
  });
  assert.equal(returned, slot, 'the caller receives a placeholder without awaiting the optional import');
  assert.equal(typeof returned.then, 'undefined', 'rendering the listing route does not require a map promise');
  await settle();
  assert.equal(importCalls, 1);
  assert.equal(createCalls, 0);
  assert.deepEqual(slot.changes, [], 'a still-pending import does not replace the placeholder');

  load.resolve({ createListingMap(result) { createCalls += 1; received = result; return map; } });
  await settle();
  assert.equal(createCalls, 1);
  assert.equal(received.items, page.items, 'only the caller-provided result page goes to the map');
  assert.deepEqual({ total: received.total, limit: received.limit, offset: received.offset }, { total: 48, limit: 2, offset: 20 });
  assert.equal(received.signal, controller.signal);
  assert.deepEqual(slot.changes, [{ children: [map] }]);
});

test('a rejected optional import produces a local fallback without rejecting the listing route', async () => {
  const load = deferred();
  const slot = placeholder();
  const controller = new AbortController();
  assert.equal(createMapPlaceholder(page, controller.signal, {
    createPlaceholder: () => slot, load: () => load.promise,
  }), slot);
  await settle();
  load.reject(new Error('Deliberate map-module load failure'));
  await settle();
  assert.equal(slot.changes.length, 1);
  assert.match(slot.textContent, /map unavailable/i);
  assert.match(slot.textContent, /listing cards/i);
  assert.equal(slot.textContent.includes('Deliberate'), false, 'the fallback does not expose exception details');
});

test('map construction failure is contained inside the optional map placeholder', async () => {
  const slot = placeholder();
  const controller = new AbortController();
  let createCalls = 0;
  createMapPlaceholder(page, controller.signal, {
    createPlaceholder: () => slot,
    load: async () => ({ createListingMap() { createCalls += 1; throw new Error('Deliberate construction failure'); } }),
  });
  await settle();
  assert.equal(createCalls, 1);
  assert.equal(slot.changes.length, 1);
  assert.match(slot.textContent, /map unavailable/i);
  assert.match(slot.textContent, /listing cards/i);
});

test('an already aborted route never starts importing or mounting its optional map', async () => {
  const controller = new AbortController();
  controller.abort();
  const slot = placeholder();
  let importCalls = 0;
  createMapPlaceholder(page, controller.signal, {
    createPlaceholder: () => slot,
    load: async () => { importCalls += 1; throw new Error('This import must not start'); },
  });
  await settle();
  assert.equal(importCalls, 0);
  assert.deepEqual(slot.changes, []);
});

test('navigation during an import prevents both late map creation and stale error updates', async () => {
  for (const outcome of ['resolve', 'reject']) {
    const oldLoad = deferred();
    const oldSlot = placeholder();
    const oldRoute = new AbortController();
    let oldCreateCalls = 0;
    let oldImportCalls = 0;
    createMapPlaceholder(page, oldRoute.signal, {
      createPlaceholder: () => oldSlot,
      load: () => { oldImportCalls += 1; return oldLoad.promise; },
    });
    await settle();
    assert.equal(oldImportCalls, 1, 'abort is exercised after the import has actually started');
    oldRoute.abort();

    const currentSlot = placeholder();
    const currentMap = { kind: 'current route map fixture' };
    const currentRoute = new AbortController();
    createMapPlaceholder({ ...page, offset: 0 }, currentRoute.signal, {
      createPlaceholder: () => currentSlot,
      load: async () => ({ createListingMap: () => currentMap }),
    });
    await settle();
    assert.deepEqual(currentSlot.changes, [{ children: [currentMap] }]);
    if (outcome === 'resolve') {
      oldLoad.resolve({ createListingMap() { oldCreateCalls += 1; return { kind: 'stale map fixture' }; } });
    } else oldLoad.reject(new Error('Late failure from the prior route'));
    await settle();
    assert.equal(oldCreateCalls, 0, 'an obsolete map must not create widgets, observers or other view resources');
    assert.deepEqual(oldSlot.changes, [], 'a stale import may not mount or overwrite its discarded placeholder');
    assert.deepEqual(currentSlot.changes, [{ children: [currentMap] }], 'the current route remains unchanged');
  }
});
