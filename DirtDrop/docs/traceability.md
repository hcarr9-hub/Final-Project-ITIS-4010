# Requirements to Design and Planned Verification

**Current results:** See [Phase 4 implementation coverage](phase-04-implementation.md), [Phase 5 corrections](phase-05-worklog.md) and [testing.md](../testing.md). This document preserves the full original planned coverage.

**Phase 2 status:** Test plan and traceability only. Every test below is **not run in Phase 2**. Assign actual results, dates, runtime/browser versions, commands and evidence in the later testing report. Refer to the unmodified [requirements](../requirements.md), [architecture](../architecture.md), [UI design](../design.md), [security plan](../security.md) and [decision addendum](phase-02-decisions.md).

## Functional coverage

| Requirement | Design owner | Planned check and acceptance evidence |
| --- | --- | --- |
| FR-01 Accounts | auth/session service; account screens | T-01: register two users; reject duplicate/invalid credentials; login, logout, expired session and previously invalidated cookie; record API results. |
| FR-02 Dual-role profile | users and profile screen | T-02: one account creates both kinds; display-name/preference updates; prefill never checks consent or changes active snapshots. |
| FR-03 Publishing | listings service and post forms | T-03: both kinds persist; field boundaries, unknown fields and missing supplier declarations rejected; browser form errors. |
| FR-04 Ownership/edits | permissions, revisions and transactions | T-04: user B cannot mutate A's listing; owner edits/withdraws only open; pending applications declined on changed terms; reserved edit rejected. |
| FR-05 Search/filter | list query and shared filters | T-05: combined type/material/quantity/keyword/compatible transport; literal %, _ and SQL-like input; inclusive ranges; no-result, clear and pagination/total behavior. |
| FR-06 Locations/map | areas dataset, distance service, Leaflet adapter | T-06: only allowed synthetic areas; no address field; distance boundary, zero, symmetry and ordering; grouped markers and page scope; map keyboard/list alternative. |
| FR-07 Matching | matching service and dashboard | T-07: same-material opposite-kind different-owner matches, offer >= request, transport intersection, radius/order; no reservation side effect; whole-target quantity shown. |
| FR-08 Applications | exchange apply transaction | T-08: nonowner applies once; duplicate pending/accepted rejected; target quantity, transport, revision and consent captured; request-provider declaration checked. |
| FR-09 Decisions | acceptance transaction/partial indexes | T-09: owner accepts exactly one, competitors declined; race two accepts; inject failure halfway and prove rollback; stale revision never accepted. |
| FR-10 Lifecycle | state machine and exchange screen | T-10: complete by correct listing owner; either participant cancels accepted; pending cancel actor correct; invalid transitions rejected; reapplication after reopen uses a new record. |
| FR-11 Dashboard | scoped queries and summary counts | T-11: each account sees only its own/participant data; active open+reserved counts and awaiting-decision count match DB; no contact fields in summaries. |
| FR-12 Privacy/material | serializers, contact route, declarations | T-12: anonymous/third-user access denied; no contact in public/pending/history JSON; accepted pair sees consented snapshots; terminal transitions clear them; profile changes do not replace them. |
| FR-13 Persistence/setup | versioned DB, explicit seed, legacy policy | T-13: restart retains accounts/listings/states; second seed doesn't duplicate/reset; old DB hash remains unchanged; unknown legacy path fails safely; restore test backup. |
| FR-14 Failure behavior | HTTP error contract and UI states | T-14: invalid JSON/content type/body limit/unknown route/method; service outage, uncertain submission and map failure; no false success or internal details. |

## Non-functional coverage

| Requirement | Planned check |
| --- | --- |
| NFR-01 Usability | T-15: both complete workflows at 1280 and 360 px; usable controls, no unintended horizontal scroll; actual screenshots. |
| NFR-02 Accessibility | T-16: keyboard-only workflows, focus return, form labels/errors, state text, contrast and zoom/reflow; accessible list alternative to map. Record limitations, not a blanket conformance claim. |
| NFR-03 Security | T-17: password storage contains no plaintext; login throttle; scrypt limits; Host/Origin/custom-header/CSRF matrix; session idle/absolute expiry; unauthorized direct requests and static-file traversal. |
| NFR-04 Privacy | T-12 plus T-18: contact cache/storage/log audit; URLs and third-party map requests contain no account/contact tokens; public free-text warning; screenshots omit secrets. |
| NFR-05 Performance | T-19: seed 100 listings, document machine/runtime, time 20 consecutive filtered API calls; target at least 19 responses below one second. Keep raw timings; target is not achieved until measured. |
| NFR-06 Integrity | T-09/T-10/T-13: constraints, transactional rollback, competing acceptance, terminal immutability and restart consistency. |
| NFR-07 Maintainability | T-20: review module boundaries, dependency/license record, API/docs agreement and focused regression tests. |
| NFR-08 Reproducibility | T-21: clean checkout and documented setup without private credentials/paid services; deliberate offline-map fallback; exact runtime recorded. |

## End-to-end scenarios

E2E-01, E2E-02 and E2E-03 in requirements.md remain mandatory. Run them in two or three isolated browser sessions as needed. Each fixture uses fictional people, contact addresses and material descriptions. For the competition scenario, also use concurrent API operations; sequential clicking alone cannot demonstrate protection against competing writes.

Capture the listing state, application state, permitted actions and contact-visibility result at each step. After completion/cancellation, check API responses as well as rendered pages. The request-listing owner is the recipient and is the completion actor in E2E-02.

## Future result record

| Check ID | Commit/version | Command or manual steps | Expected | Actual | Pass/fail/blocked | Evidence | Follow-up |
| --- | --- | --- | --- | --- | --- | --- | --- |
| To be recorded after execution | — | — | — | Not executed | Not run | No screenshot yet | Implement first |

Do not replace “Not run” with “Passed” because the design looks plausible. If a browser or service is blocked, record the precise limitation and complete available checks without claiming coverage you do not have. A document/ZIP integrity check is not an application test.
