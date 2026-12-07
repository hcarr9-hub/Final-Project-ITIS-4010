# Phase 4 — Implemented System and Contract

**Version:** 0.4.0 · **Date:** 6 December 2026

Phase 4 adds distance browsing, compatible listing suggestions, an optional map, and the complete application/acceptance/cancellation/completion workflow. Accounts, sessions, owned listing management and conservative demo seeding continue from [Phase 3](phase-03-implementation.md). The interface and API are implemented; a successful browser acceptance run is still required. See [the worklog](phase-04-worklog.md) for actual verification and its limits.

## Implementation boundaries

| Files | Responsibility added or extended in this phase |
| --- | --- |
| [src/distance.js](../src/distance.js) | Validated Haversine calculation in miles. |
| [src/store.js](../src/store.js), [src/validation.js](../src/validation.js) | Distance queries, owned-source matching, real pending-decision counts and exchange-service integration. |
| [src/exchanges.js](../src/exchanges.js), [src/exchange-validation.js](../src/exchange-validation.js) | Application terms, participant authorization, private contact access and transactional state changes. |
| [src/server.js](../src/server.js) | Protected exchange/matching routes, map asset allowlist and retryable SQLite lock errors. |
| [public/app.js](../public/app.js), [public/exchanges-ui.js](../public/exchanges-ui.js) | Distance filters, matches, application forms, sent/received exchanges, decisions, history and private contact display. |
| [public/map-loader.js](../public/map-loader.js) | Immediate placeholder and asynchronous optional-map loading, independent of listing-card rendering. |
| [public/map.js](../public/map.js), [public/map-data.js](../public/map-data.js), [public/map.css](../public/map.css) | Grouped demo-area markers, page-scope labels, optional online tiles and map fallback. |
| [public/vendor/leaflet/](../public/vendor/leaflet/) | Locally hosted Leaflet 1.9.4 JavaScript, CSS, image assets, source map and license. |

The tested runtime remains Node.js **24.22.3** with npm **11.19.1**. Backend storage, HTTP and cryptography use Node built-ins. Leaflet is a vendored frontend dependency, with no CDN script or npm installation needed to run the delivered app. Its version, package origin and checksums are recorded in [leaflet-provenance.json](leaflet-provenance.json).

## HTTP routes and access

Existing account, session, profile and listing endpoints retain the [Phase 3 contract](phase-03-implementation.md). The following routes are new or have new behavior:

| Method and route | Access | Implemented behavior |
| --- | --- | --- |
| GET /api/listings | Public | Adds origin_area_id and radius_miles to existing filters; returns approximate distance when an origin is supplied. |
| GET /api/listings/:id/matches | Owner of an open source listing | Returns compatible candidates, distance and explanation strings; accepts radius_miles, limit and offset. |
| POST /api/listings/:id/applications | Signed-in nonowner of an open target | Creates a pending application for the entire target quantity; returns 201 with exchange detail. |
| GET /api/me/exchanges | Signed in | Lists only exchanges involving the actor, with direction, state, limit and offset filters. |
| GET /api/exchanges/:id | Participant | Returns agreed terms, current state, action permissions and history. |
| GET /api/exchanges/:id/contacts | Participant | Returns both agreed emails only while the exchange is accepted; otherwise contacts is null. |
| POST /api/exchanges/:id/accept | Listing owner | Accepts a pending application and reserves the target; declines competing pending applications atomically. |
| POST /api/exchanges/:id/decline | Listing owner | Declines a pending application. Body is an empty JSON object. |
| POST /api/exchanges/:id/cancel | Pending applicant, or either accepted participant | Cancels the exchange; an accepted cancellation reopens its target. Body is an empty JSON object. |
| POST /api/exchanges/:id/complete | Listing owner | Confirms the entire transfer and closes the reserved target. |
| GET /api/me/summary | Signed in | Counts owned open/reserved offers and requests, plus received pending applications awaiting a decision. |
| PATCH /api/listings/:id | Owner of an open listing | A substantive edit increments its terms revision and declines pending applications, clearing their contacts. A no-op does neither. |
| POST /api/listings/:id/withdraw | Owner of an open listing | Withdraws the target and declines pending applications with contact clearing. |

All mutations retain exact-origin and JSON checks; authenticated mutations also require the session cookie and its CSRF token. Identity comes from the session. Payload fields cannot assign an owner, applicant, state, revision result, demo flag or server timestamp. New payloads and supported collection filters reject unknown fields. Collection responses use `{items, total, limit, offset}`; default limit is 20 and maximum is 50. Duplicate URL parameters are rejected. [Server routes](../src/server.js) and [validation](../src/exchange-validation.js) are authoritative.

Unauthenticated protected calls return 401. An unrelated caller receives 404 for exchange details, contacts and exchange actions. Nonowners also receive the same 404 for missing or non-open application targets, including a previous applicant; they retain their own historical exchange snapshot. Owner self-application returns 403. Authorized state/revision conflicts return 409. SQLite BUSY/LOCKED failures return 503 with Retry-After instead of an apparent success or an unclassified internal error.

### Application, acceptance and completion payloads

An application requires these fields:

| Field | Rule |
| --- | --- |
| expected_revision | Positive JSON integer matching the current target listing revision. |
| full_quantity_confirmed | Exactly Boolean true; no partial quantity field is accepted. |
| chosen_transport | Concrete Pickup or Delivery, permitted by the target. Either is not a concrete agreement. |
| contact_email | A valid address within the documented ASCII email subset. It need not equal the login email. |
| contact_consent | Exactly Boolean true for this application. |
| provider_condition_notes, provider_declared | Required when answering a request: 3–500 Unicode characters of condition notes and exactly Boolean true. Offers already carry the owner's declaration. |

Acceptance accepts only expected_revision, contact_email and contact_consent. The listing owner consents separately; the stored applicant consent and terms revision must still be valid. Completion accepts only `{transfer_confirmed:true}`. Confirmation and consent controls start unchecked in the interface; the API independently requires true values. A profile preference may prefill an email but cannot supply consent. See [exchange validation](../src/exchange-validation.js) and [exchange forms](../public/exchanges-ui.js).

Quantities retain the existing finite JSON-number range, **0.01–100000 yd³**. A shared formatter uses up to 21 significant digits so application and completion text does not silently shorten valid fine precision. This is display formatting, not a new restriction on accepted quantities. Distances use a separate rounded display.

### Exchange response boundary

Ordinary exchange responses explicitly include id, listing_id, owner_id, applicant_id, the two display names, listing_revision, listing_snapshot, chosen_transport, state, provider_condition_notes, provider_declared, created_at, updated_at, terminal_reason and permissions. Permissions contain can_accept, can_decline, can_cancel and can_complete; they describe available actions and do not replace server authorization.

The immutable listing_snapshot contains public listing terms at application time, including the entire quantity and approximate demo area. Later edits and profile changes do not rewrite that snapshot. Detail and mutation responses additionally include events with id, actor_id, from_state, to_state, reason and created_at. Collection entries omit events. Normal exchange responses, snapshots and events omit contact emails, consent records, password records and session information. [Explicit serializers](../src/exchanges.js) enforce this separation.

## State changes and transaction guarantees

| Action | Exchange transition | Target listing and other effects |
| --- | --- | --- |
| Apply | New → pending | Target stays open. Duplicate pending/accepted applications by that applicant are rejected. |
| Owner accepts | pending → accepted | Target becomes reserved; all competing pending applications become declined. |
| Owner declines | pending → declined | Target remains open. |
| Applicant cancels pending | pending → cancelled | Target remains open. |
| Either participant cancels accepted | accepted → cancelled | Target reopens; previously declined applications stay declined. |
| Owner completes | accepted → completed | Target becomes closed. For a request, its recipient owner is still the completion actor. |
| Owner changes open terms | pending → declined | Target stays open with a new revision and reason listing_updated. |
| Owner withdraws open target | pending → declined | Target becomes withdrawn with reason listing_withdrawn. |

Declined, cancelled and completed exchanges are terminal. A fresh application creates a new row; it does not revive an old agreement. Only the targeted listing changes. A suggested match, another post by either person, or a duplicate description of the same physical material is not automatically reserved or closed.

Each mutation uses a short synchronous `BEGIN IMMEDIATE` transaction: read authoritative state, validate permissions/revisions, make conditional writes, clear contacts when required, append history and commit. Any error rolls the whole operation back. There is no password hashing, network request or await inside these transactions. Existing partial unique indexes enforce one accepted exchange per target and one active application per applicant/target. [Domain tests](../tests/exchanges-domain.test.js) include independent SQLite-worker competing acceptances and injected failures during acceptance, cancellation and completion; [HTTP tests](../tests/exchanges-http.test.js) include a real writer-lock response.

## Distance browsing and compatible matches

The five area records are the same explicitly fictional centroids defined in [areas.js](../src/areas.js). They are neither addresses nor researched administrative boundaries. No address entry or GPS tracking was added.

The server computes great-circle miles with the Haversine formula using the project radius **3958.8 miles**. For coordinate differences in radians, it computes the usual sine-squared latitude term plus the cosine-weighted sine-squared longitude term, clamps their sum to [0,1], and returns `2R × atan2(sqrt(a), sqrt(1-a))`. Coordinates must be finite and within latitude/longitude bounds. This is a spherical, straight-line approximation, not a road distance. [Calculation source](../src/distance.js)

A radius must be finite, greater than zero and at most 250 miles; public radius filtering also requires a valid origin_area_id. The separate area_id filter still selects the target's exact demo area. SQL applies radius and inclusive quantity bounds before counting and pagination, using unrounded distance. With an origin, results sort by distance ascending then ID descending; without one, they sort by newest ID first. The UI displays approximate miles to one decimal place. [Query implementation](../src/store.js) · [boundary and ordering tests](../tests/matching.test.js)

Matches use the owned source listing's area as the origin and require all of these conditions: an open candidate owned by someone else, opposite listing kind, identical material, intersecting transport options, and offer quantity at least request quantity. Pickup intersects Pickup/Either; Delivery intersects Delivery/Either; Either intersects both. Matching itself has no database side effects.

The **target controls the agreed amount**. A 10 yd³ offer can be suggested for a 6 yd³ request; applying to that offer means receiving all 10 yd³. Applying to the request means supplying all 6 yd³. Match explanations and the confirmation form make that distinction explicit. This is deterministic filtering, not an AI recommendation service.

## Map dependency, privacy and fallback

Leaflet **1.9.4** was pinned by the specification. The integration checked the [version-specific 1.9.4 reference](https://leafletjs.com/reference-1.9.4.html) after the generic quick-start documentation presented a 2.0 beta; the dependency was not silently upgraded to follow that tutorial. Original asset checksums, package URL and integrity value are in [leaflet-provenance.json](leaflet-provenance.json); the original [BSD 2-Clause license](../public/vendor/leaflet/LICENSE) is included.

Map groups contain the same listings as the current result page, sharing one marker per centroid. Labels state the page range and total; they do not imply that every matching listing is on the map. Popups construct DOM text and links from public fields, without interpolating user text into HTML. The optional map module loads after an immediate placeholder so a slow or failed module import does not hold up listing cards. Module-failure and route-abort handling are separate from tile-failure handling. [Loader](../public/map-loader.js) · [map adapter](../public/map.js)

Online OpenStreetMap images remain off until the user selects **Load online map**, following a visible explanation of provider network/map-view disclosure. The layer is configured for `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, visible attribution, bounded regional views and no bulk/offline prefetch feature. It uses anonymous image requests with an origin-only referrer, rather than the authenticated API wrapper. The HTML shell sends Referrer-Policy: origin; API responses retain no-referrer and no-store. The host-only local session cookie and CSRF header are not sent by this tile configuration. Provider requests can still reveal IP/browser metadata and tile coordinates. [Map source](../public/map.js) · [server headers](../src/server.js) · [OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/)

The adapter reports tile errors or an initial 10-second load timeout, removes failed tiles and keeps the listing view usable. Map initialization failure also leaves a textual fallback. The CSP retains same-origin scripts and styles, permits only the named external image host and does not add unsafe-inline to scripts. **No browser run has verified Leaflet rendering, CSP behavior, network fallback, keyboard controls or mobile layout.** Local asset delivery and checksum tests establish different, narrower facts.

## Contact retention and browser boundaries

The application stores per-exchange email snapshots after explicit consent, separately from account login emails. Only the dedicated contacts endpoint returns `{contacts:{owner_email,applicant_email}}`, and only to participants while accepted. For a participant's pending or terminal exchange it returns `{contacts:null}`. An unrelated caller gets 404.

Every transition to declined, cancelled or completed clears both contact columns in the same transaction, including automatic competitor declines and invalidation after edits/withdrawal. Consent timestamps/version, non-contact history and public agreed terms remain. Account login emails remain for authentication. Clearing live rows cannot erase older backups or recall information already seen, copied or photographed.

The frontend has explicit private-view cleanup and guards against obsolete contact responses, navigation, session changes and overlapping actions. These controls supplement the server check; they do not revoke previously delivered information or provide instant notification of a change in another browser. Email ownership and material condition are unverified. Browser acceptance and privacy cleanup still require the manual checks in [testing.md](../testing.md).

## Existing Phase 3 data and upgrade procedure

The database remains at **schema version 1**, with the same application identifier and default filename `data/dirtdrop-v2.sqlite`. Phase 3 already created the exchange tables and partial indexes; Phase 4 adds behavior around those structures. It does not reset accounts, rewrite ownership or require a schema migration. [Schema](../src/migrations/001_initial.sql) · [startup checks](../src/store.js)

To upgrade an existing local Phase 3 installation safely:

1. Stop its server cleanly. Copy its database to a private backup location while it is stopped; retain any locally generated credentials separately.
2. Keep the Phase 3 data files when installing the Phase 4 source. If using a separate extracted folder, set DIRTDROP_DB to the absolute path of the preserved Phase 3 database. Otherwise the new folder's default path starts a separate empty database.
3. Start Phase 4 with the documented Node version. Startup checks the application identity, schema version, required tables/columns and exact synthetic area dataset before use. It refuses unknown/legacy databases instead of modifying or assigning ownership to them.
4. Sign in with an existing local account and inspect its listings. Normal startup does not seed or reset data. Running the explicit seed command is unnecessary for an existing installation; an existing exact seed marker remains a no-op and populated unseeded databases are refused.

The older anonymous Phase 1 database is still a separate preservation case, not a supported automatic ownership migration. Keep databases, backups, credentials and session material out of the public repository and screenshot evidence. Local source availability does not turn this loopback academic service into a production deployment.

## Verification status

Targeted domain, HTTP, matching and map-data checks have run; the [worklog](phase-04-worklog.md) records the exact commands and revision-specific results. The final integrated run passed **87 tests with zero failures**, recorded in [phase-04-test-output.txt](evidence/phase-04-test-output.txt). The measured [100-listing benchmark](evidence/phase-04-benchmark.json) met the local target; it is not a production load test. Required prompt screenshots, actual application screenshots, manual browser results and an independent Copilot review remain evidence the student must capture and assess.
