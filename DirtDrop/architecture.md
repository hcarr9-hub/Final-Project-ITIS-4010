# DirtDrop — System Architecture

> **Current implementation status (Phase 5):** This document preserves the Phase 2 design baseline. See [the delivered Phase 4 implementation](docs/phase-04-implementation.md) and [actual verification results](testing.md) for current behavior, corrections and remaining browser acceptance. Maps and exchange APIs are implemented. [Phase 5](docs/phase-05-worklog.md) adds declaration reaffirmation and submission checks without changing the schema.

**Phase 02 · Design specification · 6 December 2026**  
**Status:** Proposed implementation contract. No application code changes are included in this phase. The student requested the next phase; independent Copilot review and final acceptance are not recorded.

Read with [requirements.md](requirements.md), [design.md](design.md), [security.md](security.md), and the [Phase 2 decision addendum](docs/phase-02-decisions.md). Phase 1 originals are preserved. The addendum makes proposed clarifications visible rather than silently changing earlier requirements.

## 1. Architecture and tradeoffs

DirtDrop will remain a single local web application: browser UI, same-origin JSON API, and one SQLite database. Retain HTML, CSS, JavaScript ES modules and Node built-ins. Avoid a React/Express/PostgreSQL migration while implementing the agreed workflows. This keeps setup small and preserves the starter, but means authentication, routing and validation require careful implementation and review.

The starter declares Node >=22.13 and reports testing on 22.16. The next implementation must select a currently supported, patched Node release satisfying that API floor, record the exact version, and run its tests there; the old minimum is not a recommendation to install an old patch. DatabaseSync executes synchronously, so database transactions must be short and contain no network calls or awaited password hashing. [Node SQLite documentation](https://nodejs.org/download/release/v22.16.0/docs/api/sqlite.html)

~~~mermaid
flowchart TB
    UI["Browser interface"] -->|"Same-origin JSON"| HTTP["HTTP routes"]
    HTTP --> PUBLIC["Public listing queries"]
    HTTP --> GUARD["Session and permission checks"]
    GUARD --> SERVICES["Account and exchange services"]
    PUBLIC --> DB[("SQLite database")]
    SERVICES --> DB
    HTTP -->|"HTML, CSS and scripts"| UI
    UI -->|"Optional map images"| TILES["Map tile provider"]
    UI --> FALLBACK["Accessible listing view"]
~~~

The database is authoritative. The browser displays server results and never decides ownership, consent visibility, acceptance eligibility, or inventory state. No background job, message broker, payment service or AI inference service is needed at runtime.

## 2. Module boundaries

These are proposed paths, not files already implemented.

| Module/path | Responsibility |
| --- | --- |
| public/index.html, public/styles.css | Semantic application shell and responsive styles. |
| public/app.js, public/api.js, public/views/ | Hash navigation, same-origin requests, page rendering, in-memory form state. |
| public/map.js, public/vendor/leaflet/ | Map adapter and vendored Leaflet 1.9.4 JS/CSS/images/license. |
| src/server.js, src/routes/ | Startup, explicit static-file allowlist, HTTP parsing, routes and response headers. |
| src/auth.js, src/validation.js | Password/session handling, permissions and input contracts. |
| src/services/listings.js, exchanges.js, matching.js | Business rules; exchange operations own their transaction boundaries. |
| src/store.js, src/migrations/ | Database initialization, prepared statements, constraints and versioned migrations. |
| src/areas.js | Fixed, documented approximate-area dataset; no user-submitted coordinates. |
| tests/ | Node tests for services/API/persistence; browser tests when the environment supports them. |

Split modules when they gain a real responsibility; do not create empty scaffolding solely to match this table. Serve only explicitly registered public assets. Data, documentation, backups and source modules are not static assets.

## 3. Data model

Use integer primary keys for users, listings, exchanges and exchange events; areas use the stable text IDs below, and sessions use a hashed text key. Foreign keys are enabled and verified on each connection. Timestamps are server-assigned UTC strings. Enumerations and quantity bounds use database CHECK constraints plus server validation. Keep user/account deletion outside this MVP; use no cascading deletion that silently erases exchange history.

| Entity | Required fields and constraints |
| --- | --- |
| users | id; unique email_key; email; display_name; password_record containing algorithm, salt, hash and approved parameters; contact_preference; created_at. Preference is ask_each_time or prefill_account_email. |
| sessions | token_hash primary key; user_id; csrf_token; created_at; last_seen_at; expires_at. Raw session token is never stored. Expiry rules are in security.md. |
| areas | id; label; latitude; longitude; source; is_demo. IDs and coordinates are server-owned and immutable for this release. |
| listings | id; owner_id; kind; material; quantity; title; area_id; transport; description; condition_notes; material_declared; declaration_at; status; revision; is_demo; created_at; updated_at. Owner and kind are immutable. |
| exchanges | id; listing_id; applicant_id; listing_revision; listing_snapshot_json; chosen_transport; state; applicant_contact; owner_contact; applicant_consent_at; owner_consent_at; consent_version; provider_condition_notes; provider_declared; created_at; updated_at; terminal_reason. |
| exchange_events | id; exchange_id; actor_id (nullable for automatic actions); from_state; to_state; reason; created_at. No contact addresses, passwords or raw request bodies. |
| schema_migrations | version and applied_at, preventing repeated application. |
| seed_runs | seed_version primary key and applied_at, identifying an explicitly installed demo fixture set. |

Relationships: a user owns many listings and sessions; an area contains many listings; a listing receives many exchanges; an exchange has one applicant and its listing's immutable owner; an exchange has many state events. The applicant must differ from the owner, enforced by the service. Do not add a permanent provider/recipient role: a user's role depends on the particular listing.

For an offer, condition_notes (3–500 trimmed characters) and a true self-declaration are mandatory. Phase 5 clarifies edit semantics: if normalized material or condition notes change, the PATCH must itself include material_declared: true and declaration_at is updated. Unrelated edits preserve declaration_at; trimming-only no-ops preserve revision and history. For a request, those listing fields are null; its applying provider supplies the same information in the application. A listing description remains optional, up to 500 characters. An exchange snapshot contains the public listing terms at application time, including quantity, condition, area and revision, but no private account data. It is immutable. The snapshot preserves history when a listing is later edited.

Two intended database safeguards are:

~~~sql
CREATE UNIQUE INDEX one_accepted_exchange
ON exchanges(listing_id) WHERE state = 'accepted';

CREATE UNIQUE INDEX one_active_application_per_user
ON exchanges(listing_id, applicant_id)
WHERE state IN ('pending', 'accepted');
~~~

These are schema design fragments, not a delivered migration. SQLite unique partial indexes can enforce uniqueness over only the rows matching their predicate. The first protects one listing, not physical material duplicated across separate posts. [SQLite partial indexes](https://sqlite.org/partialindex.html)

## 4. Listing, matching and location rules

Retain the Phase 1 fields and bounds: five material labels; quantity 0.01–100000 yd³; title 3–80 characters; description at most 500. Accept finite JSON numbers without adding a new decimal-place restriction. Validate positive integer IDs, exact enumerations, and allowed payload fields; the client cannot assign ownership, status, demo flags or timestamps. Character limits are counted as Unicode code points after trimming ordinary text; passwords follow their separate, untrimmed rule.

Transport compatibility:

| Stored listing option | Pickup filter | Delivery filter | Any/either filter |
| --- | --- | --- | --- |
| Pickup | Include | Exclude | Include |
| Delivery | Exclude | Include | Include |
| Either | Include | Include | Include |

Search considers title, description and the supported area label. Keyword matching remains literal and case-insensitive for ASCII; the MVP does not claim language-aware search. Escape SQL LIKE wildcard characters. Filter by open state before pagination. Quantity bounds are inclusive; reject min greater than max. With an origin area, filter using unrounded straight-line distance and sort distance ascending then listing ID descending. Without one, sort newest ID first. Return total count and a page: default 20, maximum 50, nonnegative offset. Map markers represent that same result page, clearly labeled; never claim all regional listings are displayed when only a page is loaded.

A match is an open, opposite-kind, same-material listing from another owner, with intersecting transport options and offer.quantity >= request.quantity. Sort using the source listing's area and the same distance/ID tie-breaker. No machine learning is needed. Suggestions are explanatory results only. The application target determines the entire exchange amount: applying to a 10 yd³ offer means receiving 10; applying to a 6 yd³ request means providing 6. The other posting remains unchanged.

**Supported areas for the academic demo:** use the original fictional district labels with deliberately synthetic map centroids. These are design fixtures, not researched administrative boundaries or addresses. The surrounding Seattle map region follows the earlier mockup; no real listing is implied.

| Stable ID | Label shown to user | Latitude | Longitude |
| --- | --- | ---: | ---: |
| demo-central | Central district — demo | 47.60 | -122.33 |
| demo-north | North district — demo | 47.75 | -122.33 |
| demo-south | South district — demo | 47.45 | -122.33 |
| demo-east | East district — demo | 47.60 | -122.10 |
| demo-west | West district — demo | 47.60 | -122.55 |

Source/provenance for every row is “Synthetic DirtDrop teaching fixture, 2026-12-06.” Label the supported-area selector and all markers “Demo areas; approximate locations.” An unsupported area cannot be selected or submitted. A future real service needs a sourced area dataset and a separate review. Do not silently map existing free-text rows to these coordinates.

Compute great-circle distance server-side with the Haversine formula and a documented spherical radius of 3958.8 miles as a project approximation; clamp intermediate values to [0,1]. Validate radius_miles as a finite positive number at most 250; require origin_area_id when radius is set. Quantities remain cubic yards, distances miles. Display distance rounded to one decimal place, labeled approximate straight-line distance. Test zero distance, symmetry, ordering and exact threshold inclusion; these are not driving directions.

Use locally hosted Leaflet 1.9.4, not a floating CDN release or prerelease. Online raster tiles are optional. Group listings at the same centroid into an area marker that opens all matching cards. If tile loading fails, keep the list usable and explain the map limitation. Record vendored version, origin, checksum and license during implementation. [Leaflet 1.9.4 reference](https://leafletjs.com/reference-1.9.4.html)

If enabling OpenStreetMap's standard tiles, use its documented HTTPS endpoint, visible attribution, normal browser caching and a suitable Referer header; no scraping or offline tile downloads. The starter's no-referrer policy must be revised for the map shell, as detailed in security.md. Map availability is external and best effort. [OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/)

## 5. Exchange lifecycle and transaction rules

~~~mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Accepted: Owner accepts
    Pending --> Declined: Owner declines or listing changes
    Pending --> Cancelled: Applicant cancels
    Accepted --> Completed: Listing owner completes
    Accepted --> Cancelled: Either participant cancels
    Declined --> [*]
    Cancelled --> [*]
    Completed --> [*]
~~~

All mutations check the authenticated actor, resource permissions and current state on the server. Require expected_revision when applying, editing, withdrawing or accepting; it is the revision of the listing terms, not an authentication credential. An application also records that revision permanently. Do not silently retry stale decisions.

| Operation | Preconditions | One atomic result |
| --- | --- | --- |
| Apply | Listing open; actor not owner; current revision; full amount confirmed; allowed concrete transport chosen; consent; supplier declaration when answering a request. | Create pending exchange, immutable snapshot and event. Duplicate active application returns 409. |
| Edit | Owner; listing open; expected revision matches. | Change allowed terms, increment revision, decline all pending applications with listing_updated reason and clear their contacts. A no-op save has no side effects. |
| Withdraw | Owner; listing open; matching revision. | Set withdrawn; decline pending applications with listing_withdrawn reason; clear their contacts. |
| Accept | Owner; listing open; application pending; its revision and submitted revision equal current terms; both consents valid. | Mark chosen exchange accepted; capture owner's contact; reserve listing; decline competitors and clear their contacts; record events. |
| Decline / cancel pending | Owner declines, or applicant cancels; state pending. | Set terminal state, clear contacts and record event; listing stays open. |
| Complete | Listing owner; exchange accepted; listing reserved for it. | Set completed and listing closed; clear both contacts; record event. |
| Cancel accepted | Either participant; exchange accepted; listing reserved for it. | Set cancelled and listing open; clear both contacts; record event. Previously terminal applications stay terminal. |

Use a short BEGIN IMMEDIATE transaction: read authoritative records, recheck preconditions, apply all changes, write events, commit. On any error roll back everything; no await inside it. An accepted application requires a matching reserved listing and vice versa. Conditional writes and the partial indexes protect competing operations. Return 409 for state/revision conflicts; a database lock timeout returns retryable 503, not a false success. [SQLite transaction behavior](https://sqlite.org/lang_transaction.html)

Repeated transitions against an already changed state return 409. After a lost response, refetch the state instead of automatically resending. The unique active-application constraint covers duplicate application submissions; the browser also disables pending submit buttons. General idempotency for repeated listing creation is outside this MVP, so show “Check your dashboard before trying again” after an uncertain create response.

## 6. Proposed HTTP contract

All paths below are proposed, except the starter's basic GET/POST listings route. Static/browser hash routes are specified in design.md. JSON keys use snake_case. Protected mutations require the cookie, exact-origin check and CSRF header defined in security.md.

| Method and route | Access | Input / output |
| --- | --- | --- |
| GET /api/areas | Public | Supported demo area IDs, labels, centroids and provenance. |
| GET /api/listings | Public | q, kind, material, transport, min_quantity, max_quantity, origin_area_id, radius_miles, limit, offset; returns items, total, limit, offset. |
| GET /api/listings/:id | Open listing public; owner otherwise | Whitelisted listing detail and current revision. Nonowner non-open access returns 404. |
| POST /api/auth/register | Pre-auth origin/header checks | email, password, display_name; returns 201 user summary. Then sign in; no auto-login. |
| POST /api/auth/login | Pre-auth origin/header checks | email, password; returns 200 user summary and csrf_token, sets fresh session cookie. |
| GET /api/session | Public bootstrap, scoped by cookie | Signed out: user:null, csrf_token:null. Signed in: own account summary and CSRF token. Does not create anonymous sessions. |
| POST /api/auth/logout | Session + CSRF | Empty JSON body; invalidates session, clears cookie; 204. |
| PATCH /api/me | Signed-in user | display_name and/or contact_preference; 200 own profile. Login email changes and password recovery are deferred. |
| POST /api/listings | Signed in | kind, material, quantity, title, area_id, transport, description, condition_notes, material_declared as applicable; 201 listing. |
| PATCH /api/listings/:id | Owner | Editable fields + expected_revision; kind and owner immutable; 200 listing. |
| POST /api/listings/:id/withdraw | Owner | expected_revision; 200 resulting listing. |
| GET /api/me/listings | Signed in | Optional kind/status, limit, offset; only owned records in the standard collection envelope. |
| GET /api/listings/:id/matches | Owner of open source listing | Optional radius_miles, limit, offset; uses source area; returns candidates and compatibility explanations in the standard collection envelope. |
| POST /api/listings/:id/applications | Signed-in nonowner | expected_revision, full_quantity_confirmed:true, chosen_transport, contact_email, contact_consent:true, provider condition fields if required; 201 pending exchange. |
| GET /api/me/exchanges | Signed in | direction=sent/received/all, optional state, limit, offset; only participant records in the standard collection envelope, no contact fields. |
| GET /api/exchanges/:id | Participants only | Status, immutable listing snapshot, condition information, actor permissions and event history; no contacts. |
| GET /api/exchanges/:id/contacts | Participants only | Accepted: both chosen emails; otherwise contacts:null. No unrelated-user access. |
| POST /api/exchanges/:id/accept | Owner | expected_revision, contact_email, contact_consent:true; 200 state summary. |
| POST /api/exchanges/:id/decline | Owner | Empty JSON body; 200 state summary. |
| POST /api/exchanges/:id/cancel | Applicant if pending; either if accepted | Empty JSON body; 200 state summary. |
| POST /api/exchanges/:id/complete | Owner if accepted | transfer_confirmed:true; 200 state summary. |
| GET /api/me/summary | Signed in | Active offers/requests = owned open+reserved; awaiting_decision = received pending. |

chosen_transport is exactly Pickup or Delivery, compatible with the target. “Either” is a listing capability, not the final transport agreement. Unknown body fields are rejected. provider_condition_notes/provider_declared are mandatory only when applying to a request.

Success responses use the resource shape in the table, with list envelopes for collections. Errors use {error:{code,message,fields?}}. Define 400 validation/unknown fields, 401 unauthenticated, 403 forbidden/CSRF, 404 missing or private resource, 409 stale/duplicate/state conflict, 413 body limit, 415 non-JSON, 429 throttle with Retry-After, and 503 transient capacity/DB failure. Use 405 plus Allow for a recognized route with the wrong method. Never expose stack traces or private resource details in errors.

**Compatibility change:** v0.1 returned a bare listing array and allowed anonymous posting. Phase 3 must update the browser and API tests together for the envelope, ownership and new fields. No compatibility with external clients is promised for this unreleased prototype.

## 7. Initialization and the old database

Keep the original data/dirtdrop.sqlite untouched. The new implementation will initialize data/dirtdrop-v2.sqlite with versioned schema, including the five supported synthetic area rows so ordinary registration/posting does not depend on seeded accounts. Startup must detect a legacy schema at any configured database path and stop with an actionable migration message; never treat it as the new schema or drop tables automatically.

There is no trustworthy owner or area for anonymous legacy rows. Do not assign them to the first registrant, expose a claim-by-ID endpoint, or invent coordinates. Preserve the old file locally for manual review. Recreate desired sample posts explicitly under new fictional demo accounts; a human may re-enter their own legitimate post after signing in. This is a documented fresh-database transition with retained originals, not a claimed automatic data migration.

Implement an explicit local-only seed command with a seed_runs marker such as demo-v1. If that exact marker exists, exit without modifying records or passwords. Without it, require all user/listing/exchange tables to be empty and confirm the initialized area dataset; otherwise refuse. Seed fictional .test accounts and listings, then record the marker in the same transaction. Obtain demo passwords through interactive local input or generate them into a local ignored credentials file; compute their hashes before the transaction and never include passwords in screenshots or Git. A marker does not authorize deleting or restoring fixtures that a user later changed. Document fixture identifiers and setup steps in Phase 3. Reset/destructive operations require a separate deliberate command; normal startup never resets data.

Use SQLite's normal rollback journal for this small single-process application; avoid adding WAL backup complexity without a need. For a backup, stop the server cleanly before copying the DB. Keep backups outside the served directory and Git. Verify recovery on a separate test path, not the working user's data.

## 8. Implementation order and verification

1. Schema initialization, fixtures and validation; preserve legacy data.
2. Authentication, session/origin/CSRF protections and direct API authorization tests.
3. Listing ownership, forms, editing/withdrawal and revised API contract.
4. Exchange service with consent snapshots, transactional state changes and competing-operation tests.
5. Supported locations, distance/matching, map adapter and dashboard.
6. Browser workflows, keyboard/mobile checks, offline-map fallback and documentation.

Use the [traceability matrix](docs/traceability.md) for planned evidence. The current phase verifies document consistency only; none of these future features or benchmarks is reported as implemented or passed.
