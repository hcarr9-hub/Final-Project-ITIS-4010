# Phase 3 — Implemented System and Contract

**Version:** 0.3.0 · **Date:** 6 December 2026

This document describes the delivered implementation. The Phase 2 architecture describes the full proposed MVP, including features not yet delivered. The student's instruction to continue authorized this milestone; no completed external Copilot review is inferred.

## Modules and boundaries

| Files | Implemented responsibility |
| --- | --- |
| public/index.html, styles.css, terrain.svg | Local page shell, responsive styles and original illustration. |
| public/app.js | Hash routes, forms, public and owner views, dialogs and asynchronous UI state. |
| public/api.js, ui.js | Same-origin requests, session state in memory, safe DOM helpers and field errors. |
| src/server.js | HTTP routing, static allowlist, origin/CSRF enforcement, request limits, rate limits and error envelope. |
| src/auth.js | Scrypt password records, account authentication, session generation, expiry and logout. |
| src/validation.js, areas.js | Exact field/type rules and five explicitly fictional supported areas. |
| src/store.js, migrations/001_initial.sql | Database identity/schema checks, prepared queries, explicit serializers, ownership and transactions. |
| src/seed.js | Explicit, conservative fixture setup with locally generated private credentials. |
| tests/ | Domain, HTTP, persistence, seed and client-transport regression tests. |

Node **v24.22.3** and npm **11.19.1** were actually used. The package declares Node >=24.0.0 and .nvmrc records the tested Node version. No runtime or development npm dependencies are needed. This release's result is not a claim that every later Node version has been tested.

## Working HTTP endpoints

| Method and route | Access | Behavior |
| --- | --- | --- |
| GET /api/areas | Public | Five synthetic area records. |
| GET /api/session | Public | Current safe account and CSRF token, or null values when signed out. No raw session token. |
| POST /api/auth/register | Public | Validates and creates an account; does not log in automatically. |
| POST /api/auth/login | Public | Checks credentials, rotates the supplied old session after success, returns safe account/CSRF and an HttpOnly session cookie. |
| POST /api/auth/logout | Signed in | Invalidates session and clears cookie. Empty JSON object body. |
| PATCH /api/me | Signed in | Updates display name/contact preference, never account ownership or email. |
| GET /api/me/listings | Signed in | Only the actor's listings, including non-open status when filtered. |
| GET /api/me/summary | Signed in | Current owned-listing counts. Future awaiting-decision value is zero and is not displayed as a working exchange feature. |
| GET /api/listings | Public | Filtered, paginated open listings. |
| POST /api/listings | Signed in | Creates a listing owned by the session actor. |
| GET /api/listings/:id | Public or owner | Open listing details; non-open originals are owner-only. |
| PATCH /api/listings/:id | Owner | Edits an open listing after checking its expected revision. |
| POST /api/listings/:id/withdraw | Owner | Withdraws an open listing after checking its expected revision. |

Every mutation requires the exact same Origin. Registration/login additionally require X-DirtDrop-Request: 1; authenticated mutations require the current X-CSRF-Token. The frontend supplies these headers. Requests use JSON objects, with a 16 KiB body cap. Errors use an error object containing code, message and field errors when relevant.

### Listing data

Create payload fields: kind, title, material, quantity, area_id, transport, optional description. Offers additionally require condition_notes and the boolean material_declared: true. A request has no supplier declaration. Owners, status, revisions and demo labels cannot be assigned by the client.

Kinds are offer/request. Materials are Dirt, Gravel, Topsoil, Sand and Clean fill. Transport is Pickup, Delivery or Either. Quantity is a finite JSON number from **0.01 to 100000 cubic yards**. Title is 3–80 Unicode characters; description is at most 500; offer condition notes are 3–500. Ordinary text is trimmed; password bytes are preserved.

Updates omit immutable kind and include expected_revision. Withdrawal sends only expected_revision. A substantive change advances the revision. Existing pending exchange fixtures are declined and their contacts cleared transactionally when terms change or a listing is withdrawn; there is no exchange-creation HTTP endpoint in Phase 3.

Browse filters: q, kind, material, transport, area_id, min_quantity, max_quantity, limit, offset. Owner browse additionally supports status. Unknown/duplicate parameters are rejected. Default page size is 20; maximum is 50; offsets are bounded. Pickup matches Pickup/Either and Delivery matches Delivery/Either. Wildcards in keyword input are treated literally. Responses contain items, total, limit and offset.

Public listings include the owner's display name and numeric ID, but not their email, password record, session or contact preference. All user-provided text is rendered with DOM text construction. Users are still told to avoid personal details in public free text; a warning is not an automatic personal-information detector.

## Authentication and local security

Passwords use scrypt N=131072, r=8, p=1, 16-byte random salts and 64-byte keys, with a 256 MiB memory ceiling. At most two hashes run concurrently. Password inputs must be 15–128 Unicode characters and at most 512 UTF-8 bytes. The selected profile follows the [password-storage design and references](../security.md).

Sessions use a random 32-byte token. Only its SHA-256 hash is stored; the browser receives the raw token in an HttpOnly, SameSite=Lax cookie. A separate random CSRF token is returned to the same-origin UI and kept in memory. Idle expiry is 30 minutes and absolute expiry is 8 hours. Session validity is checked again after receiving a mutation body, so a body arriving across expiry does not keep an expired session alive.

The server validates Host, Origin and supported methods, rejects cross-site mutations, uses a restrictive same-origin CSP, sends no-store/nosniff/no-referrer headers and serves only enumerated public assets. It binds only to loopback. Rate limits are held in memory and reset on process restart; they are not a distributed production control. The local HTTP cookie does not carry Secure; a real public deployment would need a separate HTTPS/session/deployment design and review.

## Persistence and fixture safety

The application uses data/dirtdrop-v2.sqlite. Database identity, expected schema and synthetic areas are checked before use. Unknown or legacy databases are refused rather than automatically reset. The original anonymous database remains separate because anonymous rows cannot be attributed to new accounts.

Seeding is an explicit command. Passwords are generated into a new ignored file using exclusive creation before account rows are inserted. Existing credential files are preserved. Exactly two .test accounts and five marked demo listings are installed atomically with a seed marker. A repeated marker is a no-op; nonempty unseeded account/listing/exchange data causes refusal. Database backups and credentials belong outside public source control.

## Current requirements coverage

| Requirements | Phase 3 status |
| --- | --- |
| FR-01 Accounts | Implemented and API/domain tested; manual browser flow pending. |
| FR-02 Dual-role/profile | Implemented; future form preference is stored, not contact-sharing consent. |
| FR-03 Publishing | Implemented and validated; browser form checks pending. |
| FR-04 Ownership/edits | Implemented for open listings, with revision checks and transactional fixture invalidation. |
| FR-05 Search/filter | Implemented with pagination and compatible transport; browser interactions pending. |
| FR-06 Locations/map | Supported synthetic areas implemented. Map and distance work deferred. |
| FR-07–FR-10 | Matching and exchange workflows deferred to Phase 4. |
| FR-11 Dashboard | Owned-listing views/counts implemented. Exchange views/counts deferred. |
| FR-12 Privacy/material | Offer declaration and public serializers implemented. Exchange consent/contact endpoints deferred. |
| FR-13 Persistence/setup | Implemented with automated restart, database preservation and seed checks. |
| FR-14 Failure behavior | HTTP failures tested; UI states implemented but not browser verified. |
| NFR-01/NFR-02 | Responsive and accessibility features implemented; manual acceptance remains pending. |
| NFR-03/NFR-04 | Tested security/privacy controls within this milestone; no production assurance claim. |
| NFR-05 | The planned 100-listing timing exercise has not been run. |
| NFR-06 | Current transaction/constraint tests run; future exchange-concurrency acceptance still pending. |
| NFR-07/NFR-08 | Modules, docs and local setup checked; clean-package smoke test recorded separately. |

## Deliberate phase boundary

No map library, external tiles, distance filter, match ranking, exchange API, contact-sharing endpoint, email delivery, reset-password flow, payment or upload system is shipped. Future exchange tables and constraints prepare the next phase; they do not constitute functioning exchange workflows. The full E2E scenarios in the requirements cannot pass until that work is implemented.
