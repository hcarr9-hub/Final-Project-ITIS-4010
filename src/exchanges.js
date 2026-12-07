import { HttpError } from './errors.js';
import { identifier } from './validation.js';
import { application, acceptance, completion, emptyAction, exchangeFilters, CONTACT_CONSENT_VERSION } from './exchange-validation.js';

const exchangeSelect = `SELECT e.*, l.owner_id, l.status AS listing_status,
  l.revision AS current_listing_revision, l.kind AS listing_kind,
  owner.display_name AS owner_display_name, applicant.display_name AS applicant_display_name
  FROM exchanges e JOIN listings l ON l.id=e.listing_id
  JOIN users owner ON owner.id=l.owner_id JOIN users applicant ON applicant.id=e.applicant_id`;

const conflict = (code, message) => new HttpError(409, code, message);
const forbidden = () => new HttpError(403, 'FORBIDDEN', 'You cannot perform this action on this exchange.');

/** Keep immutable historical terms public-field-only, including legacy snapshots. */
function snapshotView(json) {
  const item = JSON.parse(json);
  const area = item.area;
  return {
    id: item.id, owner_id: item.owner_id, owner_display_name: item.owner_display_name,
    kind: item.kind, material: item.material, quantity: item.quantity, title: item.title,
    area_id: item.area_id,
    area: area ? { id: area.id, label: area.label, latitude: area.latitude, longitude: area.longitude, is_demo: Boolean(area.is_demo) } : null,
    transport: item.transport, description: item.description,
    condition_notes: item.condition_notes ?? null, material_declared: item.material_declared ?? null,
    status: item.status, revision: item.revision, is_demo: Boolean(item.is_demo),
    created_at: item.created_at, updated_at: item.updated_at
  };
}

/** All writes use the caller's synchronous transaction; no async work is done here. */
export function createExchangeService({ db, now, requireUser, rawListing, serializeListing, transaction }) {
  function scopedExchange(id, userId) {
    const row = db.prepare(`${exchangeSelect} WHERE e.id=?`).get(identifier(id, 'exchange_id'));
    if (!row || (row.owner_id !== userId && row.applicant_id !== userId)) {
      throw new HttpError(404, 'NOT_FOUND', 'Exchange not found.');
    }
    return row;
  }
  function event(exchangeId, actorId, from, to, reason, timestamp) {
    db.prepare('INSERT INTO exchange_events(exchange_id,actor_id,from_state,to_state,reason,created_at) VALUES (?,?,?,?,?,?)')
      .run(exchangeId, actorId, from, to, reason, timestamp);
  }
  function view(row, userId, includeEvents = false) {
    const owner = row.owner_id === userId;
    const applicant = row.applicant_id === userId;
    const pending = row.state === 'pending';
    const accepted = row.state === 'accepted' && row.listing_status === 'reserved';
    const result = {
      id: row.id, listing_id: row.listing_id, owner_id: row.owner_id, applicant_id: row.applicant_id,
      owner_display_name: row.owner_display_name, applicant_display_name: row.applicant_display_name,
      listing_revision: row.listing_revision, listing_snapshot: snapshotView(row.listing_snapshot_json),
      chosen_transport: row.chosen_transport, state: row.state,
      provider_condition_notes: row.provider_condition_notes,
      provider_declared: row.provider_declared === null ? null : Boolean(row.provider_declared),
      created_at: row.created_at, updated_at: row.updated_at, terminal_reason: row.terminal_reason,
      permissions: {
        can_accept: owner && pending && row.listing_status === 'open' && row.listing_revision === row.current_listing_revision,
        can_decline: owner && pending,
        can_cancel: (applicant && pending) || ((owner || applicant) && accepted),
        can_complete: owner && accepted
      }
    };
    if (includeEvents) {
      result.events = db.prepare('SELECT id,actor_id,from_state,to_state,reason,created_at FROM exchange_events WHERE exchange_id=? ORDER BY id').all(row.id)
        .map(item => ({ id: item.id, actor_id: item.actor_id, from_state: item.from_state, to_state: item.to_state, reason: item.reason, created_at: item.created_at }));
    }
    return result;
  }
  function mutate(operation) {
    try { return transaction(operation); }
    catch (error) {
      // A uniqueness constraint remains a second defense against duplicate
      // applications/reservations, even if another writer reaches this database.
      if (error.errcode === 2067) throw conflict('EXCHANGE_CONFLICT', 'An active application or reservation already exists. Reload the exchange before continuing.');
      throw error;
    }
  }
  function ensureState(row, state) {
    if (row.state !== state) throw conflict('INVALID_EXCHANGE_STATE', `This action requires a ${state} exchange. Reload the current status.`);
  }
  function ensureReserved(row) {
    if (row.listing_status !== 'reserved' || row.current_listing_revision !== row.listing_revision) {
      throw conflict('RESERVATION_CONFLICT', 'The listing no longer matches this reservation. Reload the exchange.');
    }
  }
  function terminal(row, actorId, state, reason, timestamp) {
    const changed = db.prepare('UPDATE exchanges SET state=?, applicant_contact=NULL, owner_contact=NULL, terminal_reason=?, updated_at=? WHERE id=? AND state=?')
      .run(state, reason, timestamp, row.id, row.state).changes;
    if (changed !== 1) throw conflict('EXCHANGE_CONFLICT', 'The exchange changed. Reload before trying again.');
    event(row.id, actorId, row.state, state, reason, timestamp);
  }

  return {
    applyToListing(listingId, userId, input) {
      const user = requireUser(userId);
      const id = identifier(listingId, 'listing_id');
      return mutate(() => {
        const listing = rawListing(id);
        if (!listing) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
        if (listing.owner_id === user.id) throw new HttpError(403, 'SELF_APPLICATION', 'You cannot apply to your own listing.');
        // Nonowners cannot discover private listing state through this action.
        if (listing.status !== 'open') throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
        const value = application(input, listing);
        if (value.expected_revision !== listing.revision) throw conflict('STALE_REVISION', 'The listing terms changed. Review them before applying.');
        if (db.prepare("SELECT 1 FROM exchanges WHERE listing_id=? AND applicant_id=? AND state IN ('pending','accepted')").get(id, user.id)) {
          throw conflict('DUPLICATE_APPLICATION', 'You already have an active application for this listing.');
        }
        const timestamp = now();
        const snapshot = JSON.stringify(serializeListing(listing));
        const created = db.prepare(`INSERT INTO exchanges(listing_id,applicant_id,listing_revision,listing_snapshot_json,chosen_transport,
          applicant_contact,applicant_consent_at,consent_version,provider_condition_notes,provider_declared,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`).get(id, user.id, listing.revision, snapshot, value.chosen_transport,
            value.contact_email, timestamp, CONTACT_CONSENT_VERSION, value.provider_condition_notes,
            value.provider_declared === null ? null : 1, timestamp, timestamp);
        event(created.id, user.id, null, 'pending', 'application_submitted', timestamp);
        return view(scopedExchange(created.id, user.id), user.id, true);
      });
    },
    getExchange(exchangeId, userId) {
      const user = requireUser(userId);
      return view(scopedExchange(exchangeId, user.id), user.id, true);
    },
    listExchanges(userId, rawFilters = {}) {
      const user = requireUser(userId);
      const filter = exchangeFilters(rawFilters);
      const where = [], params = [];
      if (filter.direction === 'sent') { where.push('e.applicant_id=?'); params.push(user.id); }
      else if (filter.direction === 'received') { where.push('l.owner_id=?'); params.push(user.id); }
      else { where.push('(e.applicant_id=? OR l.owner_id=?)'); params.push(user.id, user.id); }
      if (filter.state) { where.push('e.state=?'); params.push(filter.state); }
      const clause = ` WHERE ${where.join(' AND ')}`;
      const total = db.prepare(`SELECT COUNT(*) AS count FROM exchanges e JOIN listings l ON l.id=e.listing_id${clause}`).get(...params).count;
      const rows = db.prepare(`${exchangeSelect}${clause} ORDER BY e.id DESC LIMIT ? OFFSET ?`).all(...params, filter.limit, filter.offset);
      return { items: rows.map(row => view(row, user.id)), total, limit: filter.limit, offset: filter.offset };
    },
    getExchangeContacts(exchangeId, userId) {
      const user = requireUser(userId);
      const row = scopedExchange(exchangeId, user.id);
      if (row.state !== 'accepted' || row.listing_status !== 'reserved' || !row.owner_contact || !row.applicant_contact
        || !row.owner_consent_at || !row.applicant_consent_at) return { contacts: null };
      return { contacts: { owner_email: row.owner_contact, applicant_email: row.applicant_contact } };
    },
    acceptExchange(exchangeId, userId, input) {
      const user = requireUser(userId);
      return mutate(() => {
        const row = scopedExchange(exchangeId, user.id);
        if (row.owner_id !== user.id) throw forbidden();
        ensureState(row, 'pending');
        const value = acceptance(input);
        if (row.listing_status !== 'open') throw conflict('LISTING_NOT_OPEN', 'This listing is no longer available.');
        if (value.expected_revision !== row.current_listing_revision || row.listing_revision !== row.current_listing_revision) {
          throw conflict('STALE_REVISION', 'The application no longer matches the current listing terms.');
        }
        if (row.consent_version !== CONTACT_CONSENT_VERSION || !row.applicant_contact || !Number.isFinite(Date.parse(row.applicant_consent_at))) {
          throw conflict('CONTACT_CONSENT_REQUIRED', 'The applicant must apply again with current contact consent.');
        }
        const timestamp = now();
        const accepted = db.prepare("UPDATE exchanges SET state='accepted', owner_contact=?, owner_consent_at=?, updated_at=? WHERE id=? AND state='pending'")
          .run(value.contact_email, timestamp, timestamp, row.id).changes;
        if (accepted !== 1) throw conflict('EXCHANGE_CONFLICT', 'The application changed. Reload before accepting.');
        const reserved = db.prepare("UPDATE listings SET status='reserved', updated_at=? WHERE id=? AND status='open' AND revision=?")
          .run(timestamp, row.listing_id, row.listing_revision).changes;
        if (reserved !== 1) throw conflict('RESERVATION_CONFLICT', 'The listing is no longer available.');
        event(row.id, user.id, 'pending', 'accepted', 'owner_accepted', timestamp);
        const competitors = db.prepare("SELECT id,state FROM exchanges WHERE listing_id=? AND state='pending'").all(row.listing_id);
        for (const competitor of competitors) terminal(competitor, user.id, 'declined', 'another_application_accepted', timestamp);
        return view(scopedExchange(row.id, user.id), user.id, true);
      });
    },
    declineExchange(exchangeId, userId, input) {
      const user = requireUser(userId);
      return mutate(() => {
        const row = scopedExchange(exchangeId, user.id);
        if (row.owner_id !== user.id) throw forbidden();
        ensureState(row, 'pending'); emptyAction(input);
        terminal(row, user.id, 'declined', 'owner_declined', now());
        return view(scopedExchange(row.id, user.id), user.id, true);
      });
    },
    cancelExchange(exchangeId, userId, input) {
      const user = requireUser(userId);
      return mutate(() => {
        const row = scopedExchange(exchangeId, user.id);
        if (row.state === 'pending' && row.applicant_id !== user.id) throw forbidden();
        if (!['pending','accepted'].includes(row.state)) throw conflict('INVALID_EXCHANGE_STATE', 'Only a pending or accepted exchange can be cancelled.');
        emptyAction(input);
        if (row.state === 'accepted') ensureReserved(row);
        const timestamp = now();
        terminal(row, user.id, 'cancelled', row.state === 'pending' ? 'applicant_cancelled' : 'participant_cancelled', timestamp);
        if (row.state === 'accepted') {
          const reopened = db.prepare("UPDATE listings SET status='open', updated_at=? WHERE id=? AND status='reserved'").run(timestamp, row.listing_id).changes;
          if (reopened !== 1) throw conflict('RESERVATION_CONFLICT', 'The reservation changed. Reload the exchange.');
        }
        return view(scopedExchange(row.id, user.id), user.id, true);
      });
    },
    completeExchange(exchangeId, userId, input) {
      const user = requireUser(userId);
      return mutate(() => {
        const row = scopedExchange(exchangeId, user.id);
        if (row.owner_id !== user.id) throw forbidden();
        ensureState(row, 'accepted'); ensureReserved(row); completion(input);
        const timestamp = now();
        terminal(row, user.id, 'completed', 'transfer_completed', timestamp);
        const closed = db.prepare("UPDATE listings SET status='closed', updated_at=? WHERE id=? AND status='reserved'").run(timestamp, row.listing_id).changes;
        if (closed !== 1) throw conflict('RESERVATION_CONFLICT', 'The reservation changed. Reload the exchange.');
        return view(scopedExchange(row.id, user.id), user.id, true);
      });
    }
  };
}
