import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { AREAS } from './areas.js';
import { HttpError, invalid } from './errors.js';
import * as validate from './validation.js';
import { distanceMiles } from './distance.js';
import { createExchangeService } from './exchanges.js';

export { materials, transportOptions } from './validation.js';
const APPLICATION_ID = 0x44445250; // DDRP — do not treat unrelated SQLite files as ours.
const SCHEMA_VERSION = 1;
const expectedTables = ['areas','exchange_events','exchanges','listings','schema_migrations','seed_runs','sessions','users'];
const expectedColumns = {
  users: ['id','email_key','email','display_name','password_record','contact_preference','created_at'],
  sessions: ['token_hash','user_id','csrf_token','created_at','last_seen_at','expires_at'],
  areas: ['id','label','latitude','longitude','source','is_demo'],
  listings: ['id','owner_id','kind','material','quantity','title','area_id','transport','description','condition_notes','material_declared','declaration_at','status','revision','is_demo','created_at','updated_at'],
  exchanges: ['id','listing_id','applicant_id','listing_revision','listing_snapshot_json','chosen_transport','state','applicant_contact','owner_contact','applicant_consent_at','owner_consent_at','consent_version','provider_condition_notes','provider_declared','created_at','updated_at','terminal_reason'],
  exchange_events: ['id','exchange_id','actor_id','from_state','to_state','reason','created_at'],
  schema_migrations: ['version','applied_at'], seed_runs: ['seed_version','applied_at']
};
const listingSelect = `SELECT l.*, u.display_name AS owner_display_name,
  a.label AS area_label, a.latitude AS area_latitude, a.longitude AS area_longitude,
  a.is_demo AS area_is_demo FROM listings l
  JOIN users u ON u.id = l.owner_id JOIN areas a ON a.id = l.area_id`;
const editable = ['material','quantity','title','area_id','transport','description','condition_notes','material_declared'];

export function publicUser(user) {
  return { id: user.id, email: user.email, display_name: user.display_name, contact_preference: user.contact_preference };
}

function serializeListing(row) {
  return {
    id: row.id, owner_id: row.owner_id, owner_display_name: row.owner_display_name,
    kind: row.kind, material: row.material, quantity: row.quantity, title: row.title,
    area_id: row.area_id,
    area: { id: row.area_id, label: row.area_label, latitude: row.area_latitude, longitude: row.area_longitude, is_demo: Boolean(row.area_is_demo) },
    transport: row.transport, description: row.description, condition_notes: row.condition_notes,
    material_declared: row.material_declared === null ? null : Boolean(row.material_declared),
    status: row.status, revision: row.revision, is_demo: Boolean(row.is_demo),
    created_at: row.created_at, updated_at: row.updated_at,
    ...(Object.hasOwn(row, 'distance_miles') ? { distance_miles: row.distance_miles } : {})
  };
}

function schemaError() {
  return new Error('Unrecognized or legacy DirtDrop database. Keep the original file unchanged and use a new data/dirtdrop-v2.sqlite database. Automatic ownership migration is not supported.');
}

export function createStore(filename, { clock = () => Date.now() } = {}) {
  const db = new DatabaseSync(filename, { enableForeignKeyConstraints: true, timeout: 1000 });
  try {
    const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(row => row.name);
    const schemaObjectCount = db.prepare("SELECT COUNT(*) AS count FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%'").get().count;
    const appId = db.prepare('PRAGMA application_id').get().application_id;
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (schemaObjectCount === 0 && appId === 0 && version === 0) {
      const sql = readFileSync(new URL('./migrations/001_initial.sql', import.meta.url), 'utf8');
      db.exec('BEGIN IMMEDIATE');
      try {
        db.exec(sql);
        const addArea = db.prepare('INSERT INTO areas (id,label,latitude,longitude,source,is_demo) VALUES (?,?,?,?,?,?)');
        for (const area of AREAS) addArea.run(area.id, area.label, area.latitude, area.longitude, area.source, Number(area.is_demo));
        db.exec(`PRAGMA application_id = ${APPLICATION_ID}; PRAGMA user_version = ${SCHEMA_VERSION}; COMMIT;`);
      } catch (error) { if (db.isTransaction) db.exec('ROLLBACK'); throw error; }
    } else {
      // Inspection only until the application identity and schema are recognized.
      if (appId !== APPLICATION_ID || version !== SCHEMA_VERSION || JSON.stringify(tables) !== JSON.stringify(expectedTables)) throw schemaError();
      for (const table of expectedTables) {
        const columns = db.prepare(`PRAGMA table_info(${table})`).all().map(row => row.name);
        if (JSON.stringify(columns) !== JSON.stringify(expectedColumns[table])) throw schemaError();
      }
      if (!db.prepare('SELECT 1 FROM schema_migrations WHERE version=?').get(SCHEMA_VERSION)) throw schemaError();
      const rows = db.prepare('SELECT * FROM areas ORDER BY id').all();
      if (rows.length !== AREAS.length || AREAS.some(area => !rows.some(row => row.id === area.id && row.label === area.label && row.latitude === area.latitude && row.longitude === area.longitude && row.source === area.source && row.is_demo === Number(area.is_demo)))) throw schemaError();
    }
    if (db.prepare('PRAGMA foreign_keys').get().foreign_keys !== 1) throw new Error('Foreign-key enforcement must be enabled.');
  } catch (error) { db.close(); throw error; }

  db.function('dirtdrop_distance', { deterministic: true }, distanceMiles);
  const now = () => new Date(clock()).toISOString();
  const rawUser = id => db.prepare('SELECT * FROM users WHERE id=?').get(validate.identifier(id));
  const rawListing = id => db.prepare(`${listingSelect} WHERE l.id=?`).get(validate.identifier(id));
  function requireUser(id) {
    const user = rawUser(id);
    if (!user) throw new HttpError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
    return user;
  }
  function requireOwned(id, ownerId) {
    const row = rawListing(id);
    if (!row) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
    if (row.owner_id !== ownerId) {
      if (row.status !== 'open') throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
      throw new HttpError(403, 'FORBIDDEN', 'Only the owner may change this listing.');
    }
    return row;
  }
  function transaction(operation) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = operation(); db.exec('COMMIT'); return result; }
    catch (error) { if (db.isTransaction) db.exec('ROLLBACK'); throw error; }
  }
  function declinePending(listingId, actorId, reason, timestamp) {
    const pending = db.prepare("SELECT id FROM exchanges WHERE listing_id=? AND state='pending'").all(listingId);
    db.prepare("UPDATE exchanges SET state='declined', applicant_contact=NULL, owner_contact=NULL, updated_at=?, terminal_reason=? WHERE listing_id=? AND state='pending'").run(timestamp, reason, listingId);
    const event = db.prepare("INSERT INTO exchange_events(exchange_id,actor_id,from_state,to_state,reason,created_at) VALUES (?,?,'pending','declined',?,?)");
    for (const row of pending) event.run(row.id, actorId, reason, timestamp);
  }
  function queryListings(rawFilters, ownerId, excludeOwnerId) {
    const filter = validate.filters(rawFilters, { owned: ownerId !== undefined });
    const conditions = [], params = [];
    if (ownerId !== undefined) { conditions.push('l.owner_id=?'); params.push(ownerId); }
    else conditions.push("l.status='open'");
    if (excludeOwnerId !== undefined) { conditions.push('l.owner_id != ?'); params.push(excludeOwnerId); }
    for (const key of ['kind','material','area_id','status']) {
      if (filter[key] !== undefined) { conditions.push(`l.${key}=?`); params.push(filter[key]); }
    }
    if (filter.transport && filter.transport !== 'Either') { conditions.push("l.transport IN (?, 'Either')"); params.push(filter.transport); }
    if (filter.min_quantity !== undefined) { conditions.push('l.quantity >= ?'); params.push(filter.min_quantity); }
    if (filter.max_quantity !== undefined) { conditions.push('l.quantity <= ?'); params.push(filter.max_quantity); }
    if (filter.q) {
      const q = `%${filter.q.replace(/[\\%_]/g, '\\$&')}%`;
      conditions.push("(l.title LIKE ? ESCAPE '\\' OR l.description LIKE ? ESCAPE '\\' OR a.label LIKE ? ESCAPE '\\')");
      params.push(q,q,q);
    }
    const origin = filter.origin_area_id ? AREAS.find(area => area.id === filter.origin_area_id) : null;
    const distanceSQL = 'dirtdrop_distance(?, ?, a.latitude, a.longitude)';
    if (filter.radius_miles !== undefined) {
      conditions.push(distanceSQL + ' <= ?');
      params.push(origin.latitude, origin.longitude, filter.radius_miles);
    }
    const where = conditions.length ? ' WHERE ' + conditions.join(' AND ') : '';
    const total = db.prepare('SELECT COUNT(*) AS total FROM listings l JOIN areas a ON a.id=l.area_id' + where).get(...params).total;
    const projection = origin ? listingSelect.replace('SELECT l.*,', 'SELECT l.*, ' + distanceSQL + ' AS distance_miles,') : listingSelect;
    const ordering = origin ? ' ORDER BY distance_miles ASC, l.id DESC' : ' ORDER BY l.id DESC';
    const distanceParameters = origin ? [origin.latitude, origin.longitude] : [];
    const items = db.prepare(projection + where + ordering + ' LIMIT ? OFFSET ?')
      .all(...distanceParameters, ...params, filter.limit, filter.offset).map(serializeListing);
    return { items, total, limit: filter.limit, offset: filter.offset };

  }

  const store = {
    db,
    close() { db.close(); },
    listAreas() { return AREAS.map(area => ({ ...area })); },
    getUser(id) { return rawUser(id); },
    findUserByEmail(emailKey) { return db.prepare('SELECT * FROM users WHERE email_key=?').get(emailKey.toLowerCase()); },
    createUser(input) {
      validate.objectFields(input, ['email','display_name','password_record'], ['email','display_name','password_record']);
      const address = validate.email(input.email);
      const name = validate.text(input.display_name, 'display_name', 2, 60);
      const record = typeof input.password_record === 'string' ? input.password_record : JSON.stringify(input.password_record);
      try {
        const parsed = record && JSON.parse(record);
        if (!record || record.length > 2048 || !parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
      } catch { throw invalid('password_record', 'Invalid internal password record.'); }
      try {
        return db.prepare('INSERT INTO users(email_key,email,display_name,password_record,created_at) VALUES (?,?,?,?,?) RETURNING *').get(address.toLowerCase(), address, name, record, now());
      } catch (error) {
        if (error.errcode === 2067 || error.message.includes('UNIQUE constraint failed: users.email_key')) throw new HttpError(409, 'ACCOUNT_CONFLICT', 'Unable to create an account with these details.');
        throw error;
      }
    },
    updateProfile(userId, input) {
      const user = requireUser(userId);
      const value = validate.profile(input);
      db.prepare('UPDATE users SET display_name=?, contact_preference=? WHERE id=?').run(value.display_name ?? user.display_name, value.contact_preference ?? user.contact_preference, user.id);
      return publicUser(rawUser(user.id));
    },
    createListing(userId, input, { isDemo = false } = {}) {
      const user = requireUser(userId);
      const value = validate.listing(input);
      const timestamp = now();
      const row = db.prepare(`INSERT INTO listings(owner_id,kind,material,quantity,title,area_id,transport,description,condition_notes,material_declared,declaration_at,is_demo,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`).get(user.id, value.kind, value.material, value.quantity, value.title, value.area_id, value.transport, value.description, value.condition_notes, value.material_declared === null ? null : 1, value.kind === 'offer' ? timestamp : null, Number(Boolean(isDemo)), timestamp, timestamp);
      return serializeListing(rawListing(row.id));
    },
    getListing(id, viewerId = null) {
      const row = rawListing(id);
      if (!row || (row.status !== 'open' && row.owner_id !== viewerId)) throw new HttpError(404, 'NOT_FOUND', 'Listing not found.');
      return serializeListing(row);
    },
    listListings(input = {}) { return queryListings(input); },
    listMyListings(userId, input = {}) { const user = requireUser(userId); return queryListings(input, user.id); },
    listMatches(id, ownerId, input = {}) {
      const user = requireUser(ownerId);
      const source = requireOwned(id, user.id);
      if (source.status !== 'open') throw new HttpError(409, 'LISTING_NOT_OPEN', 'Matches are available only for an open listing.');
      validate.objectFields(input, ['radius_miles', 'limit', 'offset']);
      const result = queryListings({
        ...input, origin_area_id: source.area_id,
        kind: source.kind === 'offer' ? 'request' : 'offer',
        material: source.material, transport: source.transport,
        ...(source.kind === 'offer' ? { max_quantity: source.quantity } : { min_quantity: source.quantity }),
      }, undefined, user.id);
      return {
        ...result,
        items: result.items.map(item => ({
          ...item,
          match_reasons: [
            'Same material: ' + source.material,
            'The offer quantity covers the request quantity.',
            'Compatible pickup or delivery option.',
            'Applying exchanges the entire target listing quantity: ' + item.quantity + ' yd³. Your source listing stays unchanged.',
          ],
        })),
      };
    },

    updateListing(id, ownerId, input) {
      const user = requireUser(ownerId);
      return transaction(() => {
        const current = requireOwned(id, user.id);
        if (current.status !== 'open') throw new HttpError(409, 'LISTING_NOT_OPEN', 'Only an open listing can be edited.');
        const { expected_revision, value } = validate.listingPatch(input, current);
        if (expected_revision !== current.revision) throw new HttpError(409, 'STALE_REVISION', 'The listing changed. Reload it before trying again.');
        const changed = editable.some(key => (key === 'material_declared' && value[key] !== null ? Number(value[key]) : value[key]) !== current[key]);
        if (!changed) return serializeListing(current);
        const timestamp = now();
        // Unrelated edits do not make the original material declaration newer.
        const declarationAt = value.kind === 'offer' && (value.material !== current.material || value.condition_notes !== current.condition_notes)
          ? timestamp : current.declaration_at;
        db.prepare(`UPDATE listings SET material=?, quantity=?, title=?, area_id=?, transport=?, description=?, condition_notes=?, material_declared=?, declaration_at=?, revision=revision+1, updated_at=? WHERE id=?`).run(value.material, value.quantity, value.title, value.area_id, value.transport, value.description, value.condition_notes, value.material_declared === null ? null : 1, declarationAt, timestamp, current.id);
        declinePending(current.id, user.id, 'listing_updated', timestamp);
        return serializeListing(rawListing(current.id));
      });
    },
    withdrawListing(id, ownerId, input) {
      const user = requireUser(ownerId);
      return transaction(() => {
        const current = requireOwned(id, user.id);
        validate.objectFields(input, ['expected_revision'], ['expected_revision']);
        const revision = validate.identifier(input.expected_revision, 'expected_revision');
        if (current.status !== 'open') throw new HttpError(409, 'LISTING_NOT_OPEN', 'Only an open listing can be withdrawn.');
        if (revision !== current.revision) throw new HttpError(409, 'STALE_REVISION', 'The listing changed. Reload it before trying again.');
        const timestamp = now();
        db.prepare("UPDATE listings SET status='withdrawn', updated_at=? WHERE id=?").run(timestamp, current.id);
        declinePending(current.id, user.id, 'listing_withdrawn', timestamp);
        return serializeListing(rawListing(current.id));
      });
    },
    seedDemo(accounts, seedVersion = 'demo-v1') {
      if (typeof seedVersion !== 'string' || !/^[a-z0-9_-]{1,40}$/.test(seedVersion)) throw invalid('seed_version', 'Invalid fixture version.');
      return transaction(() => {
        if (db.prepare('SELECT 1 FROM seed_runs WHERE seed_version=?').get(seedVersion)) return { seeded: false };
        if (['users','listings','exchanges'].some(table => db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count > 0)) throw new HttpError(409, 'SEED_DB_NOT_EMPTY', 'Demo seeding requires an empty database. Existing data was not changed.');
        if (!Array.isArray(accounts) || accounts.length !== 2) throw invalid('accounts', 'Provide two fictional demo accounts.');
        for (const account of accounts) {
          if (!account || typeof account.email !== 'string' || !account.email.toLowerCase().endsWith('.test')) throw invalid('email', 'Demo accounts must use fictional .test addresses.');
        }
        const users = accounts.map(account => store.createUser(account));
        const fixtures = [
          ['offer','Dirt',12,'Surplus fill from excavation','demo-north','Delivery'],
          ['offer','Gravel',4,'Extra driveway gravel','demo-west','Pickup'],
          ['request','Topsoil',3,'Topsoil for garden beds','demo-central','Either'],
          ['offer','Sand',2,'Unused landscaping sand','demo-east','Either'],
          ['request','Clean fill',8,'Fill for a grading project','demo-south','Delivery']
        ];
        for (const [kind,material,quantity,title,area_id,transport] of fixtures) {
          const listing = { kind,material,quantity,title,area_id,transport,description:'Fictional sample for the DirtDrop classroom demonstration.' };
          if (kind === 'offer') {
            listing.condition_notes = 'Fictional material: no known or suspected contamination in this demo scenario.';
            listing.material_declared = true;
          }
          store.createListing(kind === 'offer' ? users[0].id : users[1].id, listing, { isDemo: true });
        }
        db.prepare('INSERT INTO seed_runs(seed_version,applied_at) VALUES (?,?)').run(seedVersion, now());
        return { seeded: true, users: users.map(publicUser) };
      });
    },
    summary(userId) {
      const user = requireUser(userId);
      const rows = db.prepare("SELECT kind, COUNT(*) AS count FROM listings WHERE owner_id=? AND status IN ('open','reserved') GROUP BY kind").all(user.id);
      return { active_offers: rows.find(row => row.kind === 'offer')?.count ?? 0, active_requests: rows.find(row => row.kind === 'request')?.count ?? 0, awaiting_decision: db.prepare("SELECT COUNT(*) AS count FROM exchanges e JOIN listings l ON l.id=e.listing_id WHERE l.owner_id=? AND e.state='pending'").get(user.id).count };
    }
  };
  Object.assign(store, createExchangeService({ db, now, requireUser, rawListing, serializeListing, transaction }));
  return store;
}
