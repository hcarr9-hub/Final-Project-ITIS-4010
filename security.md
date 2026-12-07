# DirtDrop — Security and Privacy Design

> **Current implementation status (Phase 5):** This document preserves the Phase 2 design baseline. See [the delivered Phase 4 implementation](docs/phase-04-implementation.md) and [actual verification results](testing.md) for current behavior, corrections and remaining browser acceptance. Maps and exchange APIs are implemented. [Phase 5](docs/phase-05-worklog.md) adds declaration reaffirmation and submission checks without changing the schema.

**Phase 02 · Proposed controls · 6 December 2026**  
This is an implementation specification, not a completed security audit. The starter has no accounts or exchange permissions yet. Controls below require implementation and verification before they can be described as working.

See [architecture.md](architecture.md) for entities/endpoints, [design.md](design.md) for user interaction, and [traceability](docs/traceability.md) for planned checks. Numeric limits not attributed to a source are DirtDrop design choices.

## 1. Scope and trust boundaries

The intended release runs on a single machine, binds to 127.0.0.1, and uses fictional demo data. Browser input, direct API requests and listing text are untrusted. The server and local operating-system account are trusted. Someone who can read or modify the SQLite file can bypass application controls; database encryption and protection from a compromised host are outside this demo.

| Asset/threat | Required defense | Residual limitation |
| --- | --- | --- |
| Password theft or guessing | Slow salted password hashes, bounded requests and throttling. | No MFA, verified identity, email verification or recovery flow in this version. |
| Another user's listings/exchanges | Server-side ownership and participant checks on every operation. | Sequential IDs are identifiers, not secrets. |
| Forged browser actions | Exact Host/Origin checks, JSON/custom headers, CSRF tokens and constrained cookies. | These controls do not repair script execution on our own origin. |
| Script/SQL injection | Text rendering, parameterized SQL, field allowlists and CSP. | Public text still needs review for private information users voluntarily type. |
| Competing reservations or stale consent | Database constraints, revision checks and atomic state changes. | Duplicate physical material in separate listings cannot be detected. |
| Exposed contact details | Separate private endpoint, per-exchange consent, narrow field selection, contact clearing. | Previously displayed or copied addresses cannot be recalled. |
| Lost or mishandled local data | Retain old DB, explicit initialization, controlled backup/restore. | Local disk failure needs an actual backup; Git deliberately excludes private DBs. |

## 2. Authentication

Registration accepts a display name of 2–60 trimmed Unicode characters, an email and a password. Limit emails to 254 characters; trim surrounding whitespace and reject spaces, control characters, missing local/domain portions and malformed syntax with one shared validator. For this MVP, use a documented ASCII-address subset. Treat login emails case-insensitively by lowercasing email_key and enforcing uniqueness in the DB; do not remove dots or plus suffixes. Clearly state that email possession is not verified.

Passwords are 15–128 Unicode code points and at most 512 UTF-8 bytes. Permit spaces and paste/password managers; do not trim, silently truncate, normalize, or require arbitrary character-class combinations. OWASP treats fewer than 15 characters as weak for password-only authentication; the upper bounds are our resource limits. [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)

Use asynchronous node:crypto scrypt with N=131072, r=8, p=1, a new 16-byte random salt, a 64-byte derived key, and maxmem=256*1024*1024. Store the algorithm/version, approved parameters, salt and hash. OWASP lists this scrypt profile as an option when Argon2id is unavailable. Node's default memory ceiling is 32 MiB, so it must be set explicitly for this profile. [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) · [Node crypto](https://nodejs.org/docs/latest-v22.x/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback)

Use timingSafeEqual with equal-length decoded buffers for comparison. A missing user and wrong password both return 401 with “Email or password is incorrect”; perform a dummy hash verification for a missing user. This is not a claim of perfectly constant total response time. Unknown/corrupt stored hash formats must fail closed, not select unlimited work factors. Registration of an existing email returns a generic 409 “Unable to create an account with these details”; document that duplicate registration can still reveal account existence in this local demo.

Apply these project limits before expensive hashing:

| Limit | Selected behavior |
| --- | --- |
| Concurrent scrypt work | At most two operations; additional work returns 503 and Retry-After: 2. |
| Login attempts | Ten per normalized email + socket IP per 15 minutes, plus 60 combined auth requests per IP per 15 minutes. |
| Registration attempts | Five per socket IP per 15 minutes, also subject to combined auth limit. |
| General mutations | 120 per signed-in user per minute. |
| Throttle response | 429 with Retry-After until the bucket resets; no permanent account lockout. |

Use bounded, expiring in-memory rate-limit buckets; all caps are cumulative and the most restrictive wins. The rate limiter resets on server restart, a documented local-demo limitation. Do not trust client-supplied forwarding headers. An automated suite may inject a test clock and isolated limiter, but deployed defaults must not be silently disabled.

## 3. Sessions, request origin and CSRF

Generate a 32-byte random opaque session token and send it only in a host-only dirtdrop_session cookie. Store SHA-256(token), user ID, a separate random 32-byte CSRF token, creation/last-seen times and absolute expiry. The CSRF token may be stored in the session row; it cannot authenticate a request without the session cookie. Refreshing the page retrieves that same CSRF token from the private session response.

Use Path=/; HttpOnly; SameSite=Lax; no Domain and no persistent Max-Age. Enforce a 30-minute idle timeout and eight-hour absolute lifetime on the server; the shorter limit wins. Session lookup deletes/rejects expired records. Update last-seen only on valid authenticated requests. Create a fresh session after login and invalidate any existing session cookie presented to that login; logout deletes the record and expires the cookie with matching attributes. Do not accept a user-provided session ID for a new session.

For the explicit loopback HTTP demo, omit Secure and avoid a misleading __Host- prefix. An internet deployment requires a separate HTTPS/session review, Secure cookies and removal of demo defaults. HttpOnly and SameSite are useful layers, not substitutes for XSS/CSRF prevention. [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

Configure one canonical origin, initially http://localhost:3000, and validate its host/port at startup. Bind to 127.0.0.1 and require requests' Host to match the configured authority; an unexpected Host receives 400. When PORT changes, configure or derive the expected localhost authority from validated local configuration, never from request headers. Document that the 127.0.0.1 browser alias is not interchangeable with the canonical localhost origin. No reverse proxy or forwarded-host trust is enabled.

For every state-changing request:

1. Require the exact configured Origin; reject missing, null or foreign origins with 403. CLI/test clients must supply it explicitly.
2. Require application/json and a JSON object; reject simple form content types. Do not enable CORS.
3. Login/register additionally require X-DirtDrop-Request: 1. They do not create anonymous sessions or require a CSRF token before login.
4. All authenticated mutations, including logout, additionally require the session-bound X-CSRF-Token header.
5. Reject Sec-Fetch-Site: cross-site when present. GET/HEAD never change business records or perform logout.

The browser API wrapper sends custom headers only to our same-origin API. Store CSRF tokens in memory, never in URLs, localStorage or logs. GET /api/session returns null user/token when signed out and sets no new session cookie. Cookie renewal/expiry metadata is not a business action. OWASP describes synchronizer tokens, custom API headers and origin validation as complementary approaches. [OWASP CSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

## 4. Authorization matrix

Check permissions on every API call using the server-resolved session user. Hiding a button is not access control. This follows OWASP's per-request authorization guidance. [OWASP Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

| Action | Visitor | Signed-in nonowner | Listing owner | Applicant in that exchange |
| --- | --- | --- | --- | --- |
| Browse/view open listing | Yes | Yes | Yes | Yes |
| Create a listing | No | Yes, as self | Yes, as self | Yes, as self |
| View non-open original listing | No | No | Yes | History snapshot only |
| Edit/withdraw open listing | No | No | Yes | No |
| Apply to open listing | No | Yes | No self-application | Only if no active duplicate |
| Read an exchange/history | No | No, unless participant | Yes | Yes |
| Accept/decline pending | No | No | Yes | No |
| Cancel pending | No | No | Decline instead | Yes |
| Cancel accepted | No | No | Yes | Yes |
| Complete accepted | No | No | Yes | No |
| Read accepted contacts | No | No | Yes | Yes |

For clarity, the completion actor is always the listing owner: provider for an offer, recipient for a request. An applicant cannot complete it. Return 401 to unauthenticated protected calls; use 404 for missing/private exchanges and non-open listings requested by unrelated users. A known public listing mutation by a nonowner returns 403. State conflicts are 409 only after authorization succeeds, preventing private-state disclosure.

## 5. Contact privacy and declarations

Public listing data may include the owner's display name, listing terms, demo status and coarse area. Never serialize account rows, email, password records, session data or contact consent records in public responses. Use explicit serializer functions; no SELECT * object spread into an API response.

The profile preference controls future form prefilling only: ask_each_time or prefill_account_email. It is not standing permission to share. Both application and acceptance forms display the chosen contact email and an unchecked exchange-specific consent checkbox. The server records affirmative consent, its version and timestamp, plus an immutable chosen-email snapshot for that participant. Profile edits never replace an exchange snapshot.

Only GET /api/exchanges/:id/contacts can return the two emails, after checking that the requesting user is a participant and that the state is accepted at query time. Ordinary exchange, listing, dashboard and event responses omit contacts. Pending/terminal contact requests from a participant return contacts:null; unrelated callers receive 404. All these responses use Cache-Control: no-store.

Clear both snapshot email columns in the same transaction when an exchange becomes declined, cancelled or completed, including automatic declines after a competing acceptance, edit or withdrawal. Retain consent timestamps/version and state history without the emails. Account login email remains separately stored for login. DB backups may retain earlier values; clearing rows is not forensic secure erasure. Keep backups private.

Fetch contacts only on the accepted exchange screen; clear the in-memory display on logout, navigation or a terminal status response, and revalidate state on focus/visibility return. Do not use a service worker or browser storage to persist contacts. Previously viewed/copied information, or an already returned response, cannot be recalled. Cancelling an accepted exchange stops future API disclosure; the UI must not promise instantaneous recall from another person's screen.

Offers require condition notes and an affirmative self-declaration about absence of known or suspected hazardous/contaminated material. A provider answering a request supplies the same declaration in their application. Reject a false/missing declaration. Phase 5 also requires fresh explicit boolean true in an offer PATCH that changes normalized material or condition notes; a stored affirmation cannot substitute. Preserve the original declaration timestamp for unrelated edits or normalized no-ops. This captures a statement, not a safety inspection or legal determination. Explain that materials and contact emails are unverified. Free-text warnings cannot reliably prevent every accidental disclosure.

## 6. Input, browser and resource controls

Keep the 16 KiB request-body maximum, enforce it for both Content-Length and streamed bodies, and cap URL/query strings at 2048 characters. Reject malformed JSON, arrays instead of objects, unknown body keys, invalid numbers, control characters in emails and invalid IDs. Set bounded request/header timeouts during implementation and test slow/incomplete requests without weakening other limits.

Use parameterized SQL and allowlisted field/order names. Use textContent or created text nodes for user text, including map popups; do not interpolate listing text into HTML. Use explicit static asset paths and known MIME types so traversal cannot serve the database, backups, environment files or source code. Set X-Content-Type-Options: nosniff.

The proposed browser header policy is:

~~~text
default-src 'self'; script-src 'self'; style-src 'self';
img-src 'self' https://tile.openstreetmap.org;
connect-src 'self'; object-src 'none'; base-uri 'none';
frame-ancestors 'none'; form-action 'self'
~~~

Self-host Leaflet and its marker images. Keep scripts separate and prohibit inline scripts/eval. Test Leaflet's dynamic style positioning under this policy before broadening it. If the chosen build requires inline style attributes, document and test only the narrow style-src-attr exception required; never add unsafe-inline to script-src. Do not claim the CSP/map combination has been browser-tested in this phase.

Set Referrer-Policy: origin on the HTML shell when external OSM tiles are enabled; keep sensitive values out of every URL. This sends the site's origin rather than page/query details. API responses can retain no-referrer. The starter's blanket no-referrer setting conflicts with the tile service's browser Referer requirement. Honor tile-server caching, keep visible attribution and disable bulk/prefetch features. OSM tiles are optional and can be unavailable. [OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/)

Before enabling external tiles, show “Online map images are provided by OpenStreetMap; the provider receives network and map-view information. You can use the listing view without loading them.” Default the local demo to a user-selected Load online map action. Do not send account IDs, emails, consent data, cookies or CSRF headers to that provider. Requests still reveal IP/browser metadata and viewport tile coordinates. Never route arbitrary user-supplied tile URLs through the server.

## 7. Operational limits and release checks

The source repository may be public; the running service remains local. Keep data/, .env files, generated credentials, cookies, session dumps, DB backups and logs with sensitive values out of Git. Use .test addresses in examples and capture screenshots without passwords/tokens/contact emails. Logging is limited to route pattern, status, duration and a safe diagnostic code; never full request bodies, authorization headers or raw cookies.

Preserve the old database as described in architecture.md. Seed only deliberately and locally; never create a hardcoded shared administrator or auto-assign old anonymous listings. The student or instructor can register separate fictional accounts in distinct browser sessions. Do not claim password reset, email delivery, identity checks, material certification or a public production service.

Future implementation must prove authentication/session expiry, CSRF, ID-based authorization, contact state boundaries, input handling, competing acceptance, rollback, edited-listing consent, declaration coverage, clean setup and backup recovery. The [verification matrix](docs/traceability.md) assigns these cases. A passing backend suite alone does not establish browser correctness or production readiness.
