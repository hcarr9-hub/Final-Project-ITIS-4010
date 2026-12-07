import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expectStatus } from './helpers.js';
import {
  actors, publish, applicationBody, apply, acceptanceBody, accept, action,
  assertExchangePrivacy, assertContactsCleared, businessSnapshot,
} from './phase4-helpers.js';

const noPermissions = { can_accept: false, can_decline: false, can_cancel: false, can_complete: false };

test('an offer exchange transfers the complete target quantity and only its owner can complete it', async t => {
  const { app, owner, applicant } = await actors(t);
  const offer = await publish(owner, { quantity: 10, transport: 'Either' });
  const separateRequest = await publish(applicant, { kind: 'request', material: 'Gravel', quantity: 6 });
  const applicantContact = 'chosen-recipient@exchange.test';
  const ownerContact = 'chosen-provider@exchange.test';
  const pending = await apply(applicant, offer, { chosen_transport: 'Delivery', contact_email: applicantContact });
  assert.equal(pending.state, 'pending');
  assert.equal(pending.owner_id, owner.user.id);
  assert.equal(pending.applicant_id, applicant.user.id);
  assert.equal(pending.listing_revision, offer.revision);
  assert.equal(pending.listing_snapshot.quantity, 10, 'the target offer controls the whole exchange amount');
  assert.equal(pending.chosen_transport, 'Delivery');
  assert.deepEqual(pending.events.map(event => event.to_state), ['pending']);
  for (const participant of [owner, applicant]) {
    assert.deepEqual(expectStatus(await participant.request(`/api/exchanges/${pending.id}/contacts`), 200), { contacts: null });
  }
  assert.deepEqual(expectStatus(await owner.request('/api/me/summary'), 200), { active_offers: 1, active_requests: 0, awaiting_decision: 1 });

  // Profile changes do not replace either participant's selected contact snapshot.
  expectStatus(await applicant.request('/api/me', { method: 'PATCH', body: { display_name: 'Renamed recipient', contact_preference: 'prefill_account_email' } }), 200);
  const accepted = await accept(owner, offer, pending, { contact_email: ownerContact });
  assert.equal(accepted.state, 'accepted');
  assert.deepEqual(accepted.listing_snapshot, pending.listing_snapshot);
  assert.equal(accepted.permissions.can_complete, true);
  const reserved = expectStatus(await owner.request(`/api/listings/${offer.id}`), 200);
  assert.equal(reserved.status, 'reserved');
  assert.equal(reserved.revision, offer.revision, 'reserving does not edit the listing terms');
  expectStatus(await applicant.request(`/api/listings/${offer.id}`), 404);
  assert.equal(expectStatus(await app.request('/api/listings'), 200).items.some(item => item.id === offer.id), false);
  assert.equal(expectStatus(await applicant.request(`/api/listings/${separateRequest.id}`), 200).status, 'open');
  for (const participant of [owner, applicant]) {
    const response = await participant.request(`/api/exchanges/${pending.id}/contacts`);
    assert.deepEqual(expectStatus(response, 200), { contacts: { owner_email: ownerContact, applicant_email: applicantContact } });
    assert.match(response.headers['cache-control'], /no-store/);
    const detail = expectStatus(await participant.request(`/api/exchanges/${pending.id}`), 200);
    assertExchangePrivacy(detail, [owner.email, applicant.email, ownerContact, applicantContact]);
    const history = expectStatus(await participant.request('/api/me/exchanges'), 200);
    assertExchangePrivacy(history, [owner.email, applicant.email, ownerContact, applicantContact]);
  }
  expectStatus(await applicant.request(`/api/exchanges/${pending.id}/complete`, { method: 'POST', body: { transfer_confirmed: true } }), 403);
  expectStatus(await owner.request(`/api/exchanges/${pending.id}/complete`, { method: 'POST', body: { transfer_confirmed: false } }), 400);
  const completed = await action(owner, pending, 'complete', { transfer_confirmed: true });
  assert.equal(completed.state, 'completed');
  assert.deepEqual(completed.permissions, noPermissions);
  assert.deepEqual(completed.events.map(event => event.to_state), ['pending', 'accepted', 'completed']);
  assert.deepEqual(completed.listing_snapshot, pending.listing_snapshot);
  assert.equal(expectStatus(await owner.request(`/api/listings/${offer.id}`), 200).status, 'closed');
  assertContactsCleared(app, pending.id);
  for (const participant of [owner, applicant]) assert.deepEqual(expectStatus(await participant.request(`/api/exchanges/${pending.id}/contacts`), 200), { contacts: null });
  assert.deepEqual(expectStatus(await owner.request('/api/me/summary'), 200), { active_offers: 0, active_requests: 0, awaiting_decision: 0 });
  expectStatus(await owner.request(`/api/exchanges/${pending.id}/complete`, { method: 'POST', body: { transfer_confirmed: true } }), 409);
  expectStatus(await applicant.request(`/api/exchanges/${pending.id}/cancel`, { method: 'POST', body: {} }), 409);
});

test('answering a request requires the provider declaration and the recipient owner completes it', async t => {
  const { app, owner, applicant } = await actors(t);
  const request = await publish(owner, { kind: 'request', quantity: 3, transport: 'Delivery' });
  for (const changes of [
    { provider_condition_notes: undefined }, { provider_condition_notes: '' },
    { provider_declared: undefined }, { provider_declared: false }, { provider_declared: 1 },
  ]) {
    expectStatus(await applicant.request(`/api/listings/${request.id}/applications`, {
      method: 'POST', body: applicationBody(applicant, request, changes),
    }), 400);
  }
  assert.equal(app.store.db.prepare('SELECT COUNT(*) AS n FROM exchanges').get().n, 0);
  const pending = await apply(applicant, request);
  assert.equal(pending.provider_declared, true);
  assert.equal(pending.provider_condition_notes, applicationBody(applicant, request).provider_condition_notes);
  assert.equal(pending.listing_snapshot.kind, 'request');
  assert.equal(pending.listing_snapshot.quantity, 3);
  assert.equal(pending.listing_snapshot.condition_notes, null);
  assertExchangePrivacy(pending);
  await accept(owner, request, pending);
  expectStatus(await applicant.request(`/api/exchanges/${pending.id}/complete`, { method: 'POST', body: { transfer_confirmed: true } }), 403);
  const completed = await action(owner, pending, 'complete', { transfer_confirmed: true });
  assert.equal(completed.state, 'completed');
  assert.equal(completed.provider_declared, true);
  assert.equal(expectStatus(await owner.request(`/api/listings/${request.id}`), 200).status, 'closed');
  assertContactsCleared(app, pending.id);
});

test('application and acceptance inputs require explicit consent, valid terms, and server-owned identity', async t => {
  const { app, owner, applicant } = await actors(t);
  const offer = await publish(owner);
  const path = `/api/listings/${offer.id}/applications`;
  const valid = applicationBody(applicant, offer);
  expectStatus(await app.request(path, { method: 'POST', body: valid }), 401);
  expectStatus(await owner.request(path, { method: 'POST', body: applicationBody(owner, offer) }), 403);
  expectStatus(await applicant.request(path, { method: 'POST', body: valid, csrf: false }), 403);
  expectStatus(await applicant.request(path, { method: 'POST', body: valid, origin: false }), 403);
  for (const changes of [
    { expected_revision: undefined }, { expected_revision: 0 },
    { full_quantity_confirmed: undefined }, { full_quantity_confirmed: false }, { full_quantity_confirmed: 1 },
    { chosen_transport: 'Either' }, { chosen_transport: 'Delivery' },
    { contact_consent: undefined }, { contact_consent: false }, { contact_consent: 'true' },
    { contact_email: 'not-an-email' }, { contact_email: 'a\nb@example.test' },
    { owner_id: applicant.user.id }, { applicant_id: owner.user.id }, { listing_id: offer.id },
    { state: 'accepted' }, { listing_snapshot: {} }, { quantity: 1 },
    { provider_condition_notes: 'Unexpected offer-target provider terms', provider_declared: true },
  ]) {
    expectStatus(await applicant.request(path, { method: 'POST', body: { ...valid, ...changes } }), 400);
  }
  expectStatus(await applicant.request(path, { method: 'POST', body: { ...valid, expected_revision: offer.revision + 1 } }), 409);
  assert.equal(app.store.db.prepare('SELECT COUNT(*) AS n FROM exchanges').get().n, 0);
  assert.equal(app.store.db.prepare('SELECT COUNT(*) AS n FROM exchange_events').get().n, 0);
  const pending = await apply(applicant, offer);
  expectStatus(await applicant.request(path, { method: 'POST', body: valid }), 409);
  const acceptPath = `/api/exchanges/${pending.id}/accept`;
  for (const changes of [
    { contact_consent: undefined }, { contact_consent: false }, { contact_consent: 1 },
    { contact_email: 'invalid' }, { applicant_id: owner.user.id }, { state: 'completed' },
  ]) {
    expectStatus(await owner.request(acceptPath, { method: 'POST', body: acceptanceBody(owner, offer, changes) }), 400);
  }
  expectStatus(await owner.request(acceptPath, { method: 'POST', body: acceptanceBody(owner, offer, { expected_revision: offer.revision + 1 }) }), 409);
  assert.equal(expectStatus(await owner.request(`/api/exchanges/${pending.id}`), 200).state, 'pending');
  assert.equal(expectStatus(await app.request(`/api/listings/${offer.id}`), 200).status, 'open');
  await accept(owner, offer, pending);
});

test('competing acceptance has one winner, clears competitors, and cancellation permits a new application', async t => {
  const { app, owner, first, second } = await actors(t, ['owner', 'first', 'second']);
  const offer = await publish(owner);
  const applications = [await apply(first, offer), await apply(second, offer)];
  assert.equal(expectStatus(await owner.request('/api/me/summary'), 200).awaiting_decision, 2);
  const decisions = await Promise.all(applications.map(exchange => owner.request(`/api/exchanges/${exchange.id}/accept`, {
    method: 'POST', body: acceptanceBody(owner, offer),
  })));
  assert.deepEqual(decisions.map(response => response.status).sort(), [200, 409]);
  const winnerIndex = decisions.findIndex(response => response.status === 200);
  const winner = applications[winnerIndex];
  const loser = applications[1 - winnerIndex];
  const loserActor = [first, second][1 - winnerIndex];
  assert.equal(app.store.db.prepare("SELECT COUNT(*) AS n FROM exchanges WHERE state='accepted'").get().n, 1);
  const declined = expectStatus(await loserActor.request(`/api/exchanges/${loser.id}`), 200);
  assert.equal(declined.state, 'declined');
  assert.ok(declined.terminal_reason);
  assert.deepEqual(declined.permissions, noPermissions);
  assertContactsCleared(app, loser.id);
  assert.equal(expectStatus(await owner.request('/api/me/summary'), 200).awaiting_decision, 0);
  expectStatus(await owner.request(`/api/listings/${offer.id}`, { method: 'PATCH', body: { expected_revision: offer.revision, quantity: 9 } }), 409);
  expectStatus(await owner.request(`/api/listings/${offer.id}/withdraw`, { method: 'POST', body: { expected_revision: offer.revision } }), 409);

  await action(owner, winner, 'cancel');
  assertContactsCleared(app, winner.id);
  assert.equal(expectStatus(await app.request(`/api/listings/${offer.id}`), 200).status, 'open');
  assert.equal(expectStatus(await loserActor.request(`/api/exchanges/${loser.id}`), 200).state, 'declined', 'automatic declines never revive');
  const reapplied = await apply(loserActor, offer);
  assert.notEqual(reapplied.id, loser.id);
  assert.equal(reapplied.listing_revision, offer.revision);
  await accept(owner, offer, reapplied);
  await action(loserActor, reapplied, 'cancel');
  assertContactsCleared(app, reapplied.id);
  assert.equal(expectStatus(await app.request(`/api/listings/${offer.id}`), 200).status, 'open');
  assert.equal(expectStatus(await owner.request('/api/me/exchanges'), 200).total, 3);
});

test('private exchange access and actor permissions hold in pending, accepted, and terminal states', async t => {
  const { app, owner, applicant, outsider } = await actors(t, ['owner', 'applicant', 'outsider']);
  const offer = await publish(owner);
  const exchange = await apply(applicant, offer);
  const operations = {
    accept: acceptanceBody(owner, offer), decline: {}, cancel: {}, complete: { transfer_confirmed: true },
  };
  async function privateBoundary(state) {
    for (const suffix of ['', '/contacts']) {
      expectStatus(await app.request(`/api/exchanges/${exchange.id}${suffix}`), 401);
      expectStatus(await outsider.request(`/api/exchanges/${exchange.id}${suffix}`), 404);
    }
    for (const [operation, body] of Object.entries(operations)) {
      expectStatus(await app.request(`/api/exchanges/${exchange.id}/${operation}`, { method: 'POST', body }), 401);
      expectStatus(await outsider.request(`/api/exchanges/${exchange.id}/${operation}`, { method: 'POST', body }), 404);
    }
    assert.equal(expectStatus(await outsider.request('/api/me/exchanges'), 200).total, 0);
    for (const participant of [owner, applicant]) {
      const response = await participant.request(`/api/exchanges/${exchange.id}`);
      const detail = expectStatus(response, 200);
      assert.equal(detail.state, state);
      assert.match(response.headers['cache-control'], /no-store/);
      assertExchangePrivacy(detail, [owner.email, applicant.email]);
    }
  }
  await privateBoundary('pending');
  const ownerPending = expectStatus(await owner.request(`/api/exchanges/${exchange.id}`), 200);
  const applicantPending = expectStatus(await applicant.request(`/api/exchanges/${exchange.id}`), 200);
  assert.deepEqual(ownerPending.permissions, { can_accept: true, can_decline: true, can_cancel: false, can_complete: false });
  assert.deepEqual(applicantPending.permissions, { can_accept: false, can_decline: false, can_cancel: true, can_complete: false });
  expectStatus(await owner.request(`/api/exchanges/${exchange.id}/cancel`, { method: 'POST', body: {} }), 403);
  for (const operation of ['accept', 'decline', 'complete']) expectStatus(await applicant.request(`/api/exchanges/${exchange.id}/${operation}`, { method: 'POST', body: operations[operation] }), 403);
  expectStatus(await owner.request(`/api/exchanges/${exchange.id}/complete`, { method: 'POST', body: { transfer_confirmed: true } }), 409);
  expectStatus(await owner.request(`/api/exchanges/${exchange.id}/accept`), 405);
  expectStatus(await owner.request(`/api/exchanges/${exchange.id}/accept`, { method: 'POST', body: operations.accept, csrf: false }), 403);
  expectStatus(await owner.request(`/api/exchanges/${exchange.id}/accept`, { method: 'POST', body: operations.accept, origin: 'http://unrelated.example' }), 403);
  await accept(owner, offer, exchange);
  await privateBoundary('accepted');
  assert.deepEqual(expectStatus(await owner.request(`/api/exchanges/${exchange.id}`), 200).permissions, { can_accept: false, can_decline: false, can_cancel: true, can_complete: true });
  assert.deepEqual(expectStatus(await applicant.request(`/api/exchanges/${exchange.id}`), 200).permissions, { can_accept: false, can_decline: false, can_cancel: true, can_complete: false });
  await action(applicant, exchange, 'cancel');
  await privateBoundary('cancelled');
  assert.deepEqual(expectStatus(await applicant.request(`/api/exchanges/${exchange.id}`), 200).permissions, noPermissions);
  assertContactsCleared(app, exchange.id);
  expectStatus(await owner.request('/api/exchanges/999999'), 404);
  expectStatus(await applicant.request('/api/me/exchanges?owner_id=1'), 400);
});

test('editing or withdrawing invalidates every pending application while preserving immutable history', async t => {
  const { app, owner, first, second } = await actors(t, ['owner', 'first', 'second']);
  const offer = await publish(owner);
  const pending = [await apply(first, offer), await apply(second, offer)];
  const unchanged = expectStatus(await owner.request(`/api/listings/${offer.id}`, {
    method: 'PATCH', body: { expected_revision: offer.revision, title: offer.title },
  }), 200);
  assert.equal(unchanged.revision, offer.revision);
  assert.equal(expectStatus(await owner.request('/api/me/summary'), 200).awaiting_decision, 2);
  const edited = expectStatus(await owner.request(`/api/listings/${offer.id}`, {
    method: 'PATCH', body: { expected_revision: offer.revision, title: 'Updated terms for this gravel', quantity: 9 },
  }), 200);
  assert.equal(edited.revision, offer.revision + 1);
  for (const exchange of pending) {
    const historical = expectStatus(await owner.request(`/api/exchanges/${exchange.id}`), 200);
    assert.equal(historical.state, 'declined');
    assert.equal(historical.terminal_reason, 'listing_updated');
    assert.deepEqual(historical.listing_snapshot, exchange.listing_snapshot);
    assert.equal(historical.listing_snapshot.quantity, offer.quantity);
    assert.deepEqual(historical.events.map(event => event.to_state), ['pending', 'declined']);
    assertContactsCleared(app, exchange.id);
    expectStatus(await owner.request(`/api/exchanges/${exchange.id}/accept`, { method: 'POST', body: acceptanceBody(owner, edited) }), 409);
  }
  expectStatus(await first.request(`/api/listings/${offer.id}/applications`, { method: 'POST', body: applicationBody(first, offer) }), 409);
  const fresh = await apply(first, edited);
  assert.equal(fresh.listing_snapshot.quantity, 9);
  expectStatus(await owner.request(`/api/listings/${offer.id}/withdraw`, { method: 'POST', body: { expected_revision: edited.revision } }), 200);
  const historical = expectStatus(await first.request(`/api/exchanges/${fresh.id}`), 200);
  assert.equal(historical.state, 'declined');
  assert.equal(historical.terminal_reason, 'listing_withdrawn');
  assert.deepEqual(historical.listing_snapshot, fresh.listing_snapshot);
  assertContactsCleared(app, fresh.id);
  assert.equal(expectStatus(await owner.request('/api/me/summary'), 200).awaiting_decision, 0);
  expectStatus(await first.request(`/api/listings/${offer.id}`), 404);
  assert.equal(expectStatus(await app.request('/api/listings'), 200).total, 0);
});

test('exchange collections apply direction and state filters before pagination and count only received decisions', async t => {
  const { owner, applicant } = await actors(t);
  const ownerOffer = await publish(owner);
  const otherOffer = await publish(applicant, { title: 'Other member gravel', quantity: 8 });
  const received = await apply(applicant, ownerOffer);
  const sent = await apply(owner, otherOffer);
  const declined = await apply(applicant, await publish(owner, { title: 'Declined fixture listing' }));
  await action(owner, declined, 'decline');
  const cancelled = await apply(applicant, await publish(owner, { title: 'Cancelled fixture listing' }));
  await action(applicant, cancelled, 'cancel');
  const all = expectStatus(await owner.request('/api/me/exchanges?direction=all&limit=2&offset=1'), 200);
  assert.deepEqual({ total: all.total, limit: all.limit, offset: all.offset }, { total: 4, limit: 2, offset: 1 });
  assert.deepEqual(all.items.map(item => item.id), [declined.id, sent.id]);
  const onlySent = expectStatus(await owner.request('/api/me/exchanges?direction=sent'), 200);
  assert.deepEqual(onlySent.items.map(item => item.id), [sent.id]);
  const receivedPending = expectStatus(await owner.request('/api/me/exchanges?direction=received&state=pending&limit=1'), 200);
  assert.equal(receivedPending.total, 1);
  assert.equal(receivedPending.items[0].id, received.id);
  const terminal = expectStatus(await applicant.request('/api/me/exchanges?direction=sent&state=cancelled'), 200);
  assert.deepEqual(terminal.items.map(item => item.id), [cancelled.id]);
  assertExchangePrivacy(all);
  assert.equal(expectStatus(await owner.request('/api/me/summary'), 200).awaiting_decision, 1);
  assert.equal(expectStatus(await applicant.request('/api/me/summary'), 200).awaiting_decision, 1);
  for (const query of ['direction=private', 'state=reserved', 'limit=0', 'limit=51', 'offset=-1', 'owner_id=1']) {
    expectStatus(await owner.request(`/api/me/exchanges?${query}`), 400);
  }
  expectStatus(await owner.request(`/api/exchanges/${received.id}/decline`, { method: 'POST', body: { state: 'completed' } }), 400);
  expectStatus(await applicant.request(`/api/exchanges/${received.id}/cancel`, { method: 'POST', body: { applicant_id: owner.user.id } }), 400);
});

test('a failure during acceptance rolls back reservation, competitors, contacts, and event writes', async t => {
  const { app, owner, first, second } = await actors(t, ['owner', 'first', 'second']);
  const offer = await publish(owner);
  const chosen = await apply(first, offer);
  await apply(second, offer);
  const before = businessSnapshot(app);
  app.store.db.exec("CREATE TRIGGER fail_accept_event BEFORE INSERT ON exchange_events WHEN NEW.to_state='accepted' BEGIN SELECT RAISE(ABORT, 'Injected acceptance failure'); END;");
  try {
    const response = await owner.request(`/api/exchanges/${chosen.id}/accept`, { method: 'POST', body: acceptanceBody(owner, offer) });
    expectStatus(response, 500);
    assert.equal(response.text.includes('Injected acceptance failure'), false);
    assert.equal(businessSnapshot(app), before, 'no partial listing, exchange, contact or event changes survive');
    assert.equal(app.store.db.isTransaction, false);
  } finally { app.store.db.exec('DROP TRIGGER fail_accept_event'); }
  await accept(owner, offer, chosen);
});

test('a real SQLite writer lock returns retryable 503 without partially accepting an exchange', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'dirtdrop-exchange-lock-'));
  const database = join(directory, 'locked.sqlite');
  const { app, owner, applicant } = await actors(t, ['owner', 'applicant'], { database });
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const offer = await publish(owner);
  const exchange = await apply(applicant, offer);
  const before = businessSnapshot(app);
  const lock = new DatabaseSync(database);
  try {
    lock.exec('BEGIN IMMEDIATE');
    const response = await owner.request(`/api/exchanges/${exchange.id}/accept`, { method: 'POST', body: acceptanceBody(owner, offer) });
    expectStatus(response, 503);
    assert.ok(Number(response.headers['retry-after']) >= 1);
    assert.equal(response.text.includes('SQLITE'), false);
  } finally {
    if (lock.isTransaction) lock.exec('ROLLBACK');
    lock.close();
  }
  assert.equal(businessSnapshot(app), before);
  assert.equal(app.store.db.isTransaction, false);
  assert.equal(expectStatus(await owner.request(`/api/exchanges/${exchange.id}`), 200).state, 'pending');
  const accepted = await accept(owner, offer, exchange);
  assert.equal(accepted.state, 'accepted');
});
