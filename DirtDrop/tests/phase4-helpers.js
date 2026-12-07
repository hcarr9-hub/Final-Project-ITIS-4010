import assert from 'node:assert/strict';
import { fixture, account, expectStatus, OFFER, REQUEST, assertNoPrivateFields } from './helpers.js';

// Each scenario has its own database/server and uses normal registration/login.
// These fictional contact choices differ from account emails on purpose.
export async function actors(t, names = ['owner', 'applicant'], options = {}) {
  const app = await fixture(t, options);
  const result = { app };
  for (const name of names) result[name] = await account(app, name);
  return result;
}

export async function publish(actor, changes = {}) {
  const base = changes.kind === 'request' ? REQUEST : OFFER;
  return expectStatus(await actor.request('/api/listings', {
    method: 'POST', body: { ...base, ...changes },
  }), 201);
}

export function applicationBody(actor, listing, changes = {}) {
  return {
    expected_revision: listing.revision,
    full_quantity_confirmed: true,
    chosen_transport: listing.transport === 'Delivery' ? 'Delivery' : 'Pickup',
    contact_email: `applicant-choice-${actor.user.id}@exchange.test`,
    contact_consent: true,
    ...(listing.kind === 'request' ? {
      provider_condition_notes: 'Unused fictional material; no known or suspected contamination.',
      provider_declared: true,
    } : {}),
    ...changes,
  };
}

export async function apply(actor, listing, changes = {}) {
  return expectStatus(await actor.request(`/api/listings/${listing.id}/applications`, {
    method: 'POST', body: applicationBody(actor, listing, changes),
  }), 201);
}

export function acceptanceBody(actor, listing, changes = {}) {
  return {
    expected_revision: listing.revision,
    contact_email: `owner-choice-${actor.user.id}@exchange.test`,
    contact_consent: true,
    ...changes,
  };
}

export async function accept(actor, listing, exchange, changes = {}) {
  return expectStatus(await actor.request(`/api/exchanges/${exchange.id}/accept`, {
    method: 'POST', body: acceptanceBody(actor, listing, changes),
  }), 200);
}

export async function action(actor, exchange, operation, body = {}) {
  return expectStatus(await actor.request(`/api/exchanges/${exchange.id}/${operation}`, {
    method: 'POST', body,
  }), 200);
}

export function assertExchangePrivacy(value, privateValues = []) {
  assertNoPrivateFields(value);
  function visit(item) {
    if (Array.isArray(item)) return item.forEach(visit);
    if (!item || typeof item !== 'object') return;
    for (const [key, child] of Object.entries(item)) {
      assert.equal(/email|contact|consent|password|token/i.test(key), false, `private exchange field exposed: ${key}`);
      visit(child);
    }
  }
  visit(value);
  const serialized = JSON.stringify(value);
  for (const privateValue of privateValues) {
    assert.equal(serialized.includes(privateValue), false, 'private fixture value exposed outside contacts endpoint');
  }
}

export function assertContactsCleared(app, exchangeId) {
  const row = app.store.db.prepare('SELECT applicant_contact, owner_contact FROM exchanges WHERE id=?').get(exchangeId);
  assert.ok(row, 'exchange history remains present');
  assert.equal(row.applicant_contact, null);
  assert.equal(row.owner_contact, null);
}

export function businessSnapshot(app) {
  return JSON.stringify(['listings', 'exchanges', 'exchange_events'].map(table =>
    app.store.db.prepare(`SELECT * FROM ${table} ORDER BY id`).all()));
}
