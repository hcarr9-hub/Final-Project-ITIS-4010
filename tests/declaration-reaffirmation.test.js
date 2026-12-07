import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store.js';

const offer = {
  kind: 'offer', material: 'Gravel', quantity: 4, title: 'Fictional driveway gravel',
  area_id: 'demo-west', transport: 'Either', description: 'A fictional surplus lot.',
  condition_notes: 'Unused gravel stored outdoors.', material_declared: true
};

function fixture(t) {
  let clock = Date.parse('2026-12-06T09:00:00.000Z');
  const store = createStore(':memory:', { clock: () => clock });
  t.after(() => store.close());
  const owner = store.createUser({ email: 'owner@example.test', display_name: 'Owner Demo', password_record: { disabled: true } });
  const applicant = store.createUser({ email: 'applicant@example.test', display_name: 'Applicant Demo', password_record: { disabled: true } });
  return { store, owner, applicant, advance: () => { clock += 60_000; } };
}

function row(store, id) {
  return store.db.prepare('SELECT * FROM listings WHERE id=?').get(id);
}

function apply(store, item, applicant) {
  return store.applyToListing(item.id, applicant.id, {
    expected_revision: item.revision, full_quantity_confirmed: true, chosen_transport: 'Pickup',
    contact_email: 'coordination@example.test', contact_consent: true
  });
}

function savedState(store, listingId, exchangeId) {
  return {
    listing: row(store, listingId),
    exchange: store.db.prepare('SELECT * FROM exchanges WHERE id=?').get(exchangeId),
    events: store.db.prepare('SELECT * FROM exchange_events WHERE exchange_id=? ORDER BY id').all(exchangeId)
  };
}

const declarationError = error => error.status === 400 && error.code === 'VALIDATION_ERROR'
  && typeof error.fields?.material_declared === 'string';

for (const [field, changedValue] of [['material', 'Sand'], ['condition_notes', 'Mixed gravel with some clay.']]) {
  test(`changing offer ${field} requires explicit reaffirmation and rejection leaves applications unchanged`, t => {
    const { store, owner, applicant, advance } = fixture(t);
    const item = store.createListing(owner.id, offer);
    const exchange = apply(store, item, applicant);
    const before = savedState(store, item.id, exchange.id);
    advance();

    assert.throws(() => store.updateListing(item.id, owner.id, {
      expected_revision: item.revision, [field]: changedValue
    }), declarationError);
    assert.deepEqual(savedState(store, item.id, exchange.id), before);
    assert.equal(store.db.isTransaction, false);
  });
}

test('unrelated offer edits retain the original declaration time even with a prefilled true checkbox', t => {
  const { store, owner, advance } = fixture(t);
  for (const patch of [
    { title: 'Fictional gravel available today' }, { quantity: 7 }, { area_id: 'demo-east' },
    { transport: 'Delivery' }, { description: 'Updated fictional collection information.' },
    { title: 'Fictional gravel with revised title', material_declared: true },
    { title: 'Fictional gravel with trimmed notes', condition_notes: `  ${offer.condition_notes}  ` }
  ]) {
    const item = store.createListing(owner.id, offer);
    const before = row(store, item.id);
    advance();
    store.updateListing(item.id, owner.id, { expected_revision: item.revision, ...patch });
    const after = row(store, item.id);
    assert.equal(after.revision, before.revision + 1);
    assert.notEqual(after.updated_at, before.updated_at);
    assert.equal(after.declaration_at, before.declaration_at);
  }
});

test('normalized unchanged material and condition are a no-op without a new affirmation', t => {
  const { store, owner, applicant, advance } = fixture(t);
  const item = store.createListing(owner.id, offer);
  const exchange = apply(store, item, applicant);
  const before = savedState(store, item.id, exchange.id);
  advance();
  const result = store.updateListing(item.id, owner.id, {
    expected_revision: item.revision, material: offer.material, condition_notes: `  ${offer.condition_notes}\n`
  });
  assert.equal(result.revision, item.revision);
  assert.deepEqual(savedState(store, item.id, exchange.id), before);
});

test('explicit true permits revised material or condition and timestamps the new declaration atomically', t => {
  const { store, owner, applicant, advance } = fixture(t);
  for (const patch of [{ material: 'Sand' }, { condition_notes: 'Mixed gravel with some clay.' }]) {
    const item = store.createListing(owner.id, offer);
    const exchange = apply(store, item, applicant);
    const before = savedState(store, item.id, exchange.id);
    advance();
    const result = store.updateListing(item.id, owner.id, {
      expected_revision: item.revision, ...patch, material_declared: true
    });
    const after = savedState(store, item.id, exchange.id);
    assert.equal(result.revision, item.revision + 1);
    assert.equal(after.listing.material_declared, 1);
    assert.equal(after.listing.declaration_at, after.listing.updated_at);
    assert.notEqual(after.listing.declaration_at, before.listing.declaration_at);
    assert.equal(after.exchange.state, 'declined');
    assert.equal(after.exchange.terminal_reason, 'listing_updated');
    assert.equal(after.exchange.applicant_contact, null);
    assert.equal(after.exchange.owner_contact, null);
    assert.equal(after.exchange.listing_snapshot_json, before.exchange.listing_snapshot_json);
    assert.equal(after.events.length, before.events.length + 1);
  }
});

test('changed offers reject false, null, numeric and string declarations without updating the row', t => {
  const { store, owner, advance } = fixture(t);
  const item = store.createListing(owner.id, offer);
  const before = row(store, item.id);
  advance();
  for (const material_declared of [false, null, 1, 'true']) {
    assert.throws(() => store.updateListing(item.id, owner.id, {
      expected_revision: item.revision, material: 'Sand', material_declared
    }), declarationError);
    assert.deepEqual(row(store, item.id), before);
  }
});

test('request material edits keep declaration fields null and require no provider affirmation', t => {
  const { store, owner, advance } = fixture(t);
  const { condition_notes, material_declared, ...base } = offer;
  const item = store.createListing(owner.id, { ...base, kind: 'request' });
  advance();
  const result = store.updateListing(item.id, owner.id, { expected_revision: item.revision, material: 'Sand' });
  const stored = row(store, item.id);
  assert.equal(result.material, 'Sand');
  assert.equal(stored.material_declared, null);
  assert.equal(stored.condition_notes, null);
  assert.equal(stored.declaration_at, null);
});
