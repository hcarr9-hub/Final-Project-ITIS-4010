CREATE TABLE schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  email_key TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 2 AND 60),
  password_record TEXT NOT NULL CHECK(json_valid(password_record)),
  contact_preference TEXT NOT NULL DEFAULT 'ask_each_time'
    CHECK(contact_preference IN ('ask_each_time','prefill_account_email')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY CHECK(length(token_hash) = 64),
  user_id INTEGER NOT NULL REFERENCES users(id),
  csrf_token TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
) STRICT;
CREATE INDEX session_expiry ON sessions(expires_at);

CREATE TABLE areas (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  latitude REAL NOT NULL CHECK(latitude BETWEEN -90 AND 90),
  longitude REAL NOT NULL CHECK(longitude BETWEEN -180 AND 180),
  source TEXT NOT NULL,
  is_demo INTEGER NOT NULL CHECK(is_demo IN (0,1))
) STRICT;

CREATE TABLE listings (
  id INTEGER PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK(kind IN ('offer','request')),
  material TEXT NOT NULL CHECK(material IN ('Dirt','Gravel','Topsoil','Sand','Clean fill')),
  quantity REAL NOT NULL CHECK(quantity BETWEEN 0.01 AND 100000),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 80),
  area_id TEXT NOT NULL REFERENCES areas(id),
  transport TEXT NOT NULL CHECK(transport IN ('Pickup','Delivery','Either')),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 500),
  condition_notes TEXT,
  material_declared INTEGER,
  declaration_at TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reserved','closed','withdrawn')),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision >= 1),
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK(is_demo IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK((kind = 'offer' AND material_declared IS 1 AND condition_notes IS NOT NULL
      AND length(condition_notes) BETWEEN 3 AND 500 AND declaration_at IS NOT NULL)
    OR (kind = 'request' AND material_declared IS NULL AND condition_notes IS NULL AND declaration_at IS NULL))
) STRICT;
CREATE INDEX listing_browse ON listings(status, material, id DESC);
CREATE INDEX listing_owner ON listings(owner_id, status, id DESC);

-- Phase 4 uses these existing Phase 3 tables for the full exchange lifecycle.
-- The schema remains compatible; no data reset or ownership reassignment.
CREATE TABLE exchanges (
  id INTEGER PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES listings(id),
  applicant_id INTEGER NOT NULL REFERENCES users(id),
  listing_revision INTEGER NOT NULL CHECK(listing_revision >= 1),
  listing_snapshot_json TEXT NOT NULL CHECK(json_valid(listing_snapshot_json)),
  chosen_transport TEXT NOT NULL CHECK(chosen_transport IN ('Pickup','Delivery')),
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','declined','cancelled','completed')),
  applicant_contact TEXT,
  owner_contact TEXT,
  applicant_consent_at TEXT NOT NULL,
  owner_consent_at TEXT,
  consent_version TEXT NOT NULL,
  provider_condition_notes TEXT,
  provider_declared INTEGER CHECK(provider_declared IS NULL OR provider_declared IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  terminal_reason TEXT,
  CHECK(state NOT IN ('declined','cancelled','completed') OR (applicant_contact IS NULL AND owner_contact IS NULL)),
  CHECK(state != 'accepted' OR (applicant_contact IS NOT NULL AND owner_contact IS NOT NULL AND owner_consent_at IS NOT NULL))
) STRICT;
CREATE UNIQUE INDEX one_accepted_exchange ON exchanges(listing_id) WHERE state = 'accepted';
CREATE UNIQUE INDEX one_active_application_per_user ON exchanges(listing_id, applicant_id)
  WHERE state IN ('pending','accepted');

CREATE TABLE exchange_events (
  id INTEGER PRIMARY KEY,
  exchange_id INTEGER NOT NULL REFERENCES exchanges(id),
  actor_id INTEGER REFERENCES users(id),
  from_state TEXT,
  to_state TEXT NOT NULL,
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;
CREATE INDEX exchange_history ON exchange_events(exchange_id, id);

CREATE TABLE seed_runs (
  seed_version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;
INSERT INTO schema_migrations(version) VALUES (1);
