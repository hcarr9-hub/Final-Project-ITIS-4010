# Phase 3 — Actual Engineering Work and Evidence

**Date:** 6 December 2026.  
**Requested work:** The student asked for the next part of DirtDrop, continuing the phased project and intended independent Copilot review.  
**Runtime used:** Node.js **24.22.3**, npm **11.19.1**.

## Delivered scope

This phase implements local accounts, sessions, ownership, creation/editing/withdrawal of offers and requests, a personal listing dashboard, profile preferences, combined browse filters and persistent SQLite storage. The interface was updated to use the actual authenticated API and paginated collection contract. Optional fictional demo data is loaded explicitly; normal startup does not create demo accounts or silently repopulate listings.

Maps, distance/radius calculations, suggested matches and the exchange application/acceptance/completion workflow remain future implementation work. Existing exchange tables and directly inserted test fixtures are preparation for integrity rules, not completed exchange features. The dashboard's current listing functions do not satisfy every part of FR-11.

## How AI work was directed and reviewed

The Phase 1 requirements and Phase 2 architecture, design, security and [agent instructions](../AGENTS.md) provided the implementation context. Work was divided into bounded domain/authentication, HTTP integration/security tests, frontend and integration/documentation responsibilities. Internal review compared source against concrete contracts: server-derived ownership, exact request origins, cookie/CSRF handling, explicit public serialization, revision conflicts, input types and preservation of existing databases.

The earlier anonymous-create tests were updated because the agreed API now requires authentication. The checks were replaced with account/ownership assertions rather than removed to make the suite pass. Tests exercise real SQLite, HTTP and password hashing; a narrow client transport suite uses stubs only for the network and browser globals needed by `public/api.js`.

These were **internal ChatGPT engineering and review roles**. They are not a Copilot review and do not independently establish that a second model was used. The student still needs to supply the phase to Copilot, record the actual model/tool label shown, evaluate its findings and capture the real prompts and responses.

## Concrete iterations, findings and decisions

| Finding in the Phase 3 implementation or review | Correction and engineering decision | Evidence and limits |
| --- | --- | --- |
| An existing offer's declaration was stored as numeric `1`, while API validation correctly required Boolean `true`. Revalidating an edit with an omitted declaration reused the stored representation and rejected valid terms. Boolean/numeric comparison also needed consistent treatment for no-op detection. | Normalize the persisted value when merging an omitted declaration into existing terms; keep explicitly supplied numeric `1` invalid. Compare normalized representations so an unchanged save does not create a false revision change. Broad truthy coercion was rejected because it would weaken the client contract. | Valid edits, stale/no-op behavior and explicit numeric-declaration rejection are covered in [domain tests](../tests/domain.test.js) and [listing integration tests](../tests/listings.test.js). |
| Source review found that the database's equality-based offer declaration check did not express the required non-null true declaration reliably. | Change the offer constraint to `material_declared IS 1`, alongside required condition notes and declaration time. Keep API validation as a separate boundary. | The correction is visible in [the migration](../src/migrations/001_initial.sql). This is a source-review correction; no dedicated direct-SQL NULL-constraint regression is claimed. |
| Database initialization could treat an unrelated database containing only a view as empty if it counted only tables. | Inspect all non-internal schema objects before initializing. Refuse unknown/legacy databases instead of adding the new schema to them. Keep Phase 3 at the separate default `data/dirtdrop-v2.sqlite` path. | The domain persistence test creates both a legacy listing database and an unrelated view-only database, verifies refusal, and compares bytes before and after. No legacy owner migration is claimed. |
| Optional empty children could become unwanted text in the DOM helper. Separately, an offset beyond the remaining results could show an inverted range and remove all page-recovery controls. | Skip null/undefined/false children. Show an explicit empty-page state and a first-page recovery link when the offset is stale; only format a numeric range when items exist. | Static review of [ui.js](../public/ui.js) and [app.js](../public/app.js). Actual rendering and page recovery remain in the pending manual checklist; no DOM or browser pass is claimed. |
| A delayed 401 from session A could clear a newer login B. Comparing only user IDs would also fail when the same user signs in again. | Capture the session object that issued each request and expire only that still-current authenticated session. Preserve existing identity on pre-authentication errors. Route error handling respects the current identity. | The three [client transport tests](../tests/client-session.test.js) cover current-session expiry, pre-auth preservation and deferred old-session responses for both different and same user IDs. |
| Delayed session/profile responses and obsolete route work could overwrite state after navigation or an authentication transition. | Guard focus-based session refresh against a changed session/active auth transition; apply profile responses only to the still-relevant connected form and user; abort and disregard obsolete route work. | Source review and integration of client guards. Browser timing, navigation and private-view clearing are still manual checks, distinct from the tested `api.js` 401 logic. |
| Sample-account convenience could risk replacing real data or existing local credentials. | Require explicit seeding, generate local credentials, use a seed marker for exact no-op repeats, and refuse nonempty unrelated data or an existing credentials file. Do not ship fixed account passwords. | Three targeted [seed tests](../tests/seed.test.js) authenticate generated accounts, compare preservation hashes and check permission bits where supported. Tests avoid printing secret contents. |

These corrections are evidence of iteration and evaluation of AI output. They are not fabricated user-reported incidents, Copilot findings or results from a browser session. The substantive decisions were to preserve strict input types, isolate data ownership, reject ambiguous storage initialization, and protect newer authentication state from older responses.

## Actual verification record

The initial integrated domain, listing and HTTP-security suite passed **43 tests with zero failures**. After the session-race review, `node --test tests/client-session.test.js` passed **3 tests with zero failures**. The three seed regression tests also passed in their targeted run. These are recorded runs at their respective revisions, not a substitute for final integration.

**Final integrated result: 49 tests passed, 0 failed.** `npm test` completed with 0 cancelled, skipped or todo tests in 32,460.696929 ms (about 32.46 seconds), using Node.js 24.22.3 and npm 11.19.1. The actual output is preserved in [phase-03-test-output.txt](evidence/phase-03-test-output.txt). No application source changes followed this run. The reproducible command and coverage boundaries are in [testing.md](../testing.md).

Current tests cover direct unauthorized requests, session expiry/rotation, CSRF/Origin/Host restrictions, malformed and oversized input, request throttles, private response fields, literal text/search handling, listing revisions, persistence, rollback and controlled seeding. Clock injection makes expiry and throttle checks reproducible without long real-time waits.

Directly inserted future exchange fixtures test how existing listing edits/withdrawals handle pending rows and contact snapshots, including rollback after an injected event-write failure. They do **not** demonstrate that users can apply, accept, reserve, exchange contacts, cancel or complete an exchange through the application. Those features need their own implementation and acceptance tests later.

A separate clean-copy setup/HTTP smoke check passed; its [actual record](evidence/phase-03-clean-copy-check.txt) covers CLI seeding, startup, static assets, public demo listings, signed-out access and private-file denial. The [source changes against v0.1](evidence/phase-03-source-changes.diff) make the implementation evolution reviewable. These checks do not establish visual correctness.

## Browser boundary and remaining verification

**No browser tests were executed.** A local Chromium executable was missing. The cloud browser could not connect to the local server; policy blocked further access, and no workaround was attempted. Consequently, no actual UI screenshot, desktop/mobile layout pass, keyboard/dialog pass or complete browser workflow is attributed to this phase's automated work.

The student must run the two-account desktop/mobile/keyboard checklist in [testing.md](../testing.md), record actual outcomes and fix any defects it reveals. The performance target has not been benchmarked. Screen-reader behavior and contrast have not been certified. This phase is implementation progress toward the final project, not a claim that every requirement or submission condition is complete.

## Evidence and reflection still required

Save real screenshots of every AI prompt and interaction, including the original next-phase request, implementation directions, review findings, corrections, test discussion and documentation work. Suggested names under `screenshots/04-implementation/` are `phase-03-01-request.png`, `phase-03-02-implementation-context.png`, `phase-03-03-review-and-corrections.png` and `phase-03-04-follow-up.png`; add sequential images whenever a conversation does not fit in one capture. These are planned names, not supplied screenshot evidence.

Capture the actual Copilot review prompt, response, accepted/rejected findings and corrective retests under `screenshots/05-testing/`. Keep application captures separate and use the manual checklist's evidence names. Text records and test output support the evidence but do not replace the assignment's screenshots. Do not publish local credentials, session tokens or private database files with that evidence.

The student's reflection remains theirs to write: which AI suggestions they accepted or challenged, what they understood and checked, what Copilot found, and what they would change without AI. This worklog records actions and findings available for that reflection; it does not invent the student's opinions or claim a public GitHub repository was created or reviewed.
