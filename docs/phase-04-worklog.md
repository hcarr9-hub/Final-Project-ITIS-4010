# Phase 4 — Actual Engineering Work and Evidence

**Date:** 6 December 2026 · **Application version:** 0.4.0  
**Runtime used:** Node.js **24.22.3**, npm **11.19.1**.

The student's next-part request authorized continuing DirtDrop with maps, matching and the exchange workflow. This work builds on the Phase 3 source and preserves earlier documentation as historical evidence. [The implementation contract](phase-04-implementation.md) describes what the new code does; this worklog describes the decisions, corrections and checks actually available for review.

## Directed work and integration

The existing [requirements](../requirements.md), [architecture](../architecture.md), [security design](../security.md) and [agent instructions](../AGENTS.md) supplied the context. Work was divided into bounded responsibilities: exchange domain rules and regressions; HTTP/matching tests; frontend forms, private views and asynchronous behavior; and root integration of distance queries, routes, map assets, performance measurement and documentation. Separate file ownership reduced conflicting edits. The exchange response shape, authorization rules and method signatures were agreed before integration.

The design deliberately retained Node built-ins, SQLite, the existing schema and the plain JavaScript interface. No runtime AI service was added. Material matching is explainable filtering; exchange decisions remain explicit user actions. The service reserves one target listing, not physical inventory described in other posts.

These are internal ChatGPT collaboration and review roles. They are **not an independent Copilot review** and do not establish use of a second model. No student opinion, external model label, user research, screenshot or instructor acceptance is inferred from this work. The student intends to supply the phase to Copilot; its actual findings and the student's decisions remain to be recorded.

## Findings, corrections and engineering decisions

| Actual finding | Decision and change | Evidence and limit |
| --- | --- | --- |
| SQLite's generic error code could hide the useful lock message. Checking `error.code || error.message` could misclassify a database lock as an internal 500. | Inspect the primary SQLite error code and both code/message strings. Return retryable 503 with Retry-After for BUSY/LOCKED errors. | [server.js](../src/server.js); the HTTP suite holds a real second-connection writer lock and checks the response and unchanged exchange data. |
| Applications to a hidden non-open target returned 409 while missing targets returned 404. Ordinary listing GET hid both, so the action exposed existence/state contrary to the privacy contract. | All nonowners now receive the same 404 NOT_FOUND and message for missing, reserved, closed or withdrawn application targets. Owner self-application remains 403; stale open terms and active duplicates remain 409. | A new domain regression first failed with actual 409 versus expected 404, then passed after the small service change. It covers real transitions, strangers and previous applicants, and unchanged contacts/history. No prior assertions were weakened. |
| A quantity display formatter could round accepted fine-precision amounts to fewer digits than the full-quantity agreement. | Use a shared formatter with up to 21 significant digits in listing, application, exchange, completion and map text. Keep the existing numeric input contract. | The map-data suite includes numeric round-trip cases. A separate frontend check covered .010000000000000002, 1.2345678901234567, 99999.99999999999 and 100000. These are display checks, not visual browser checks. |
| Awaiting optional map-module initialization in a view could delay otherwise available listing cards. A failed or slow optional feature should not block the primary list. | Add [map-loader.js](../public/map-loader.js), which returns a placeholder immediately, starts the dynamic import separately, catches failure and ignores obsolete route work. Listing cards can render independently. | Five [loader regressions](../tests/map-loader.test.js) passed with deferred promises and minimal placeholder stubs. They cover pending/resolved imports, import/construction failure and cancellation before/after loading. They do not load the real DOM, Leaflet or tiles. |
| A contacts:null response combined with a still-accepted detail response could cause repeated refresh work. Revalidating a pending view could also discard an unfinished acceptance form. | Avoid recursive refresh for that contact result; preserve an unchanged pending form during focus revalidation. On stale/uncertain mutations, refetch state without repeating the POST. Clear contact inputs and refresh sent applications when a target becomes private/unavailable. | Source review and frontend corrections in [exchanges-ui.js](../public/exchanges-ui.js). Browser timing and private-view behavior remain unverified. |
| The generic Leaflet quick-start documentation described a 2.0 beta although the project design pinned 1.9.4. | Consult the [1.9.4 reference](https://leafletjs.com/reference-1.9.4.html), retain the specified release and vendor its original assets/license. Record origin and checksums instead of silently following a different tutorial version. | [leaflet-provenance.json](leaflet-provenance.json), original [license](../public/vendor/leaflet/LICENSE), and passing asset-byte checks. This does not prove browser compatibility under the CSP. |

Internal review also examined distance SQL parameter order, inclusive thresholds, filtering before pagination, match ownership/transport rules, and exchange/contact atomicity. No additional concrete defects were found in those inspected paths. That statement records a code review conclusion, not a guarantee that defects cannot remain.

The privacy fix is a useful example of rejecting plausible AI-generated behavior: 409 sounded appropriate for an unavailable target, but the authorization contract required hiding that private state first. The correction was grounded in the existing specification and a failing regression, rather than accepting the implementation merely because earlier tests passed.

## Actual verification record

The following are targeted runs at their respective implementation revisions. Counts must not be added together: some checks overlap, and later changes require the final integrated run.

| Command actually run | Observed result | What it established |
| --- | --- | --- |
| `node --test tests/exchanges-domain.test.js` | 14 passed, 0 failed, before the additional hidden-target regression. | Whole-quantity terms, strict declarations/consent, permissions, immutable snapshots, lifecycle, rollback, persistence and competing acceptance through independent SQLite workers. |
| `node --test --test-name-pattern='applications hide reserved' tests/exchanges-domain.test.js` | 1 failed before the fix, as intended by the new assertion. | Demonstrated the hidden-target 409/404 discrepancy. This was a discovered failure, not a passing test. |
| `node --test --test-name-pattern='applications hide reserved\|strict apply validation' tests/exchanges-domain.test.js` | 2 passed, 0 failed after the fix. | Protected non-open target existence without changing successful open applications, self-application, stale revision or duplicate rules. |
| `node --test --test-concurrency=1 tests/exchanges-http.test.js tests/matching.test.js` | 14 passed, 0 failed. | HTTP lifecycle and privacy, request-provider completion rules, competing decisions, contact clearing, rollback, real SQLite locking, distance and compatible matches. |
| `node --test tests/map-data.test.js` | 4 passed, 0 failed. | Centroid grouping, honest pagination labels, precise quantity formatting, local map-asset delivery and recorded checksums. |
| `node --test tests/map-loader.test.js` | 5 passed, 0 failed; reported duration 177.659743 ms. | Immediate placeholder return, page-data forwarding, successful deferred creation, failure fallback, and suppression of late work after cancellation. Uses promise/lifecycle stubs, not a browser. |
| `node --test tests/client-session.test.js` | 3 passed, 0 failed; reported duration 164.961104 ms. | Existing client-session regressions remained passing after frontend integration. |

Frontend syntax checks also passed for app.js, api.js, exchanges-ui.js, map-loader.js and ui.js. Syntax and isolated client tests do not exercise rendering, focus or the real map library in a browser.

**Final integrated run: 87 passed, 0 failed.** The completed command was npm test with stdout/stderr captured in [phase-04-test-output.txt](evidence/phase-04-test-output.txt). It reported 0 cancelled, skipped or todo tests and 54,335.638676 ms (about 54.34 seconds), on Node v24.22.3/npm 11.19.1. No application source changed after this run.

### Performance measurement

The command actually executed was:

```sh
node scripts/benchmark.mjs > docs/evidence/phase-04-benchmark.json
```

The saved [benchmark record](evidence/phase-04-benchmark.json) reports 100 synthetic listings and 20 consecutive filtered HTTP requests, including quantity, material, origin and radius filters. All **20 of 20** completed below one second, meeting the planned threshold of at least 19 of 20. Recorded times ranged from **1.297 to 15.940 ms**; the query matched 40 listings and returned a page of 20.

The benchmark used Node 24.22.3 on Linux/x64 with isolated **in-memory SQLite**, not the student's database. It measures this local fixture and request shape. It does not establish disk-backed latency, concurrent-user capacity, browser rendering speed, internet performance or production readiness. The JSON records the environment and individual samples so the result can be evaluated without inflating its scope.

## Data compatibility and publication boundaries

Phase 4 uses the existing schema version 1 and exchange tables created by Phase 3. It does not reset data or assign old anonymous listings to new owners. Startup retains application/schema/area checks; explicit seeding retains its exact-marker no-op and nonempty-database refusal. The [upgrade instructions](phase-04-implementation.md#existing-phase-3-data-and-upgrade-procedure) call for a stopped-server backup and an explicit path when moving source into a different folder.

Privacy verification concerns live response and database behavior: participant-scoped contact access, no contact fields in ordinary responses/history, and atomic clearing on terminal transitions. It cannot revoke copies already displayed or erase old backups. The local HTTP/loopback deployment boundary remains unchanged. No public deployment or public GitHub publication is claimed by this worklog.

The [Phase 3 compatibility check](evidence/phase-04-upgrade-check.txt) used the preserved previous implementation to create a temporary database. Initial Phase 4 open/read preserved its bytes, accounts and terms, then existing credentials and a listing completed a new exchange with terminal contact clearing across restart. The [clean extracted-copy check](evidence/phase-04-clean-copy-check.txt) passed seeding/startup, all 21 allowlisted asset URLs, ordered distance results and protected/private endpoints. These are data/HTTP checks, not browser verification.

## Browser and assignment evidence still required

**No browser checks were executed in this phase.** Browser access remained blocked; no workaround was attempted. Therefore there is no claimed desktop/mobile rendering pass, keyboard/focus pass, live Leaflet/CSP pass, real tile-failure pass, two-account browser workflow or application screenshot from this automated work. Pure map-data tests and HTTP asset checks do not replace those observations.

The student should complete the manual acceptance checks in [testing.md](../testing.md), record what actually happens and address resulting defects. Capture real screenshots of the Phase 4 prompts, role/context directions, the privacy finding and correction, the map/quantity review, test discussions and independent Copilot review. Preserve each prompt when a conversation requires multiple screenshots. No placeholder image or reconstructed prompt is evidence of an actual interaction.

The final repository still needs the student's own reflection and real evidence of using more than one model/tool. Record Copilot's actual displayed model label, review prompt, response, accepted/rejected findings and corrective tests. Keep public application screenshots separate from private credentials and contact details. This worklog supplies verifiable engineering material for that reflection; it does not invent the student's judgments or claim the assignment is ready for submission solely because the application code exists.
