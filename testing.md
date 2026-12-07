# DirtDrop — Phase 5 Testing

**Version:** 0.5.0 · **Date:** 6 December 2026  
**Recorded environment:** Node v24.22.3; npm 11.19.1; Linux x64.

## Executed automated result

**99 tests passed, 0 failed.** No tests were cancelled, skipped or left todo. The final integrated run completed in **55,531.705929 ms** (about 55.53 seconds), on Node v24.22.3 and npm 11.19.1. No application, checker or automated-suite source changed after this run.

Reproduce from the project folder:

```sh
node --version
npm --version
npm run check
npm test -- --test-reporter=tap
```

The package uses Node's built-in test runner with test concurrency set to one. Authentication tests use real scrypt. SQLite/HTTP fixtures are isolated from the normal application database; concurrency tests deliberately create independent connections and worker threads. No package installation or external service is needed.

The [Phase 5 full transcript](docs/evidence/phase-05-test-output.txt) records the current run. Targeted declaration checks are retained separately: [before](docs/evidence/phase-05-declaration-before.txt) has 4 passed and 3 failed; [after](docs/evidence/phase-05-declaration-after.txt) has 7 passed and 0 failed. These overlapping runs must not be added to the integrated count.

## What the tests cover

| Files | Verified behavior and boundary |
| --- | --- |
| [declaration-reaffirmation.test.js](tests/declaration-reaffirmation.test.js) | Seven Phase 5 regressions: new explicit affirmation for changed material/condition, timestamp preservation for unrelated edits, normalized no-ops, strict Boolean handling, request exemption and rejected/accepted mutation effects on applications/events. |
| [project-check.test.js](tests/project-check.test.js) | Five Phase 5 path/export regressions: containment, symlink escapes, excluded runtime directories, enclosing-repository boundaries and unsafe tracked filenames. This is not a content/history secret scan or academic-readiness assessment. |
| [domain.test.js](tests/domain.test.js) | Password/session rules, strict listing fields, ownership, listing revision/edit invalidation, transaction rollback and unknown/legacy database preservation. |
| [listings.test.js](tests/listings.test.js), [http-security.test.js](tests/http-security.test.js) | Real account/listing HTTP operations, authorization, public serializers, body/method/path limits, Host/Origin/CSRF, cookies, expiry, throttles, filters and restart persistence. HTML origin-referrer behavior is distinguished from no-referrer API responses. |
| [client-session.test.js](tests/client-session.test.js) | Current versus stale authentication responses, including a newer login for the same user. Fetch/window/event objects are stubbed; this is transport logic, not browser execution. |
| [seed.test.js](tests/seed.test.js) | Generated credentials authenticate; repeating the seed preserves data/credential bytes; preexisting credentials and populated unseeded data are preserved. POSIX file-mode assertions are platform-dependent. |
| [exchanges-domain.test.js](tests/exchanges-domain.test.js) | Both complete exchange workflows, strict consent/provider declaration, participant roles/privacy, stale terms, cancellation/reapplication, rollback, persistence and hidden-target privacy. Two worker threads with independent SQLite connections compete to accept; exactly one succeeds. |
| [exchanges-http.test.js](tests/exchanges-http.test.js) | Real API offer/request completion, competing acceptance, contact visibility/clearing, dashboard collections, ownership, snapshots, cancellation, edit/withdrawal invalidation and injected acceptance rollback. A real second-connection lock produces retryable 503 without partial business mutation, then a successful retry. |
| [matching.test.js](tests/matching.test.js) | Known spherical distances, zero/symmetry/antipodes, exact unrounded radius inclusion, sorting before pagination, material/kind/quantity/transport/owner/state eligibility, authorization and no business-state change from browsing matches. |
| [map-data.test.js](tests/map-data.test.js) | Shared-coordinate grouping preserves current-page items, page labels are accurate, quantity display round-trips, local assets are served with correct types and vendored bytes match provenance hashes. No rendered map is tested. |
| [map-loader.test.js](tests/map-loader.test.js) | Optional imports cannot block immediate placeholder/list construction; rejection/factory failure have a local fallback; aborted routes cannot import or mount stale maps. Promise/placeholder stubs do not execute a DOM, Leaflet or map tiles. |

The full requirements scenarios E2E-01/E2E-02/E2E-03 have automated service/API coverage for offer completion, request completion and competing acceptance. **Their real-browser acceptance is still pending.** A concurrency assertion is supported by the independent-connection tests, not by sequential UI clicks.

## Preserved Phase 4 performance exercise

Executed in Phase 4, not rerun or relabeled as a Phase 5 measurement:

    node scripts/benchmark.mjs

The same script is available as npm run benchmark. It creates **100 synthetic listings** in an isolated in-memory database, starts the real HTTP server and measures **20 consecutive filtered listing requests**, including distance calculation and sorting.

Observed: **20/20 below one second**, range **1.297–15.940 ms**. The target was at least 19/20 below one second. Machine details, every timing and the query are preserved in [phase-04-benchmark.json](docs/evidence/phase-04-benchmark.json).

This measures a small local fixture. It is not a disk benchmark, concurrency/load test, network-latency prediction or production capacity guarantee.

## Compatibility and packaging checks

[The preserved Phase 4 check of a Phase 3 database](docs/evidence/phase-04-upgrade-check.txt) records opening a database created by the preserved previous implementation, confirming its original bytes/ownership/credentials/terms before new writes, then authenticating and completing an exchange with the current code. It uses only temporary synthetic data.

[The preserved Phase 4 clean-copy HTTP check](docs/evidence/phase-04-clean-copy-check.txt) records actual seeding/startup and static/API delivery from an isolated extracted source copy. It does not render the interface.

## Phase 5 project and distribution checks

The project checker verifies required files, local Markdown links, literal frontend imports/assets, static routes and all nine Leaflet hashes. It omits known runtime/private/generated paths from the export manifest and rejects unsafe local references. Git indexed-path inspection is limited to this exact project root and is explicitly unassessed when no matching repository exists.

The checker does not inspect external links, Markdown anchors, arbitrary secrets in file contents, screenshot pixels or Git history. The prepared CI workflow runs the same checker and tests; it has not executed remotely. Workflow YAML was parsed locally, and its event triggers, read-only contents permission, full action commit pins and two run commands were verified.

[The final project-check output](docs/evidence/phase-05-project-check.txt) records the actual integrity result. [The fresh-copy check](docs/evidence/phase-05-clean-copy-check.txt) verified all 115 candidate files after extraction, ran the checker, seeded disposable data, started the real server, fetched all 21 static routes with exact bytes/MIME types, queried five distance-sorted demo posts, and confirmed private endpoints/files remained unavailable to signed-out/public requests. A second export inventory after seeding excluded the data directory. The final package adds these evidence records and updated documentation; its bytes are verified against the final source inventory.

The first clean-copy driver used the wrong query key, origin_area instead of origin_area_id, and its listing assertion failed. The [initial failure record](docs/evidence/phase-05-clean-copy-initial-failure.txt) is retained. The driver was corrected to the documented API field; application validation and expectations were not weakened. The corrected run passed. This was an assistant test-driver mistake, not an application defect or a failing regression in the 99-test suite.

## Browser verification status

**No real browser acceptance was executed in this phase.** In Phase 3 the local browser executable was missing, the cloud browser could not reach the local server, and subsequent access was blocked. That boundary was respected here; no workaround is presented as a browser pass.

The following remain unverified in a browser: rendering, desktop/mobile layouts, keyboard focus, native dialogs, screen readers, contrast, CSP interaction with actual Leaflet positioning, actual tile success/failure, and full rendered exchange flows. JavaScript syntax, HTTP responses, source review and promise stubs cannot substitute for those checks.

## Pending manual checklist

Use fictional accounts in isolated browser sessions. Ordinary tabs share cookies. A normal window plus one private window can represent two users; a third distinct profile can represent a competitor. Record browser/version, operating system, date, actual outcome, evidence filename and any fix/retest. Repeat the main flows at desktop width and **360 px**; include **200% zoom** and keyboard-only use.

Every row below is **pending**, not a claimed pass. Save real captures in screenshots/05-testing/ and screenshots/07-final-application/.

| ID | Procedure and acceptance target |
| --- | --- |
| B-01 Startup/account | Start the fresh or upgraded project. Register, try duplicate/invalid credentials, sign in/out, navigate back and switch account. Protected/private views must follow the current identity. |
| B-02 Listing forms | Create an offer and request under the same user. Invalid quantity, unsupported/missing area, missing offer condition and unchecked declaration produce clear errors. Valid Unicode text renders as text. |
| B-03 Ownership/revision | A second user cannot edit/withdraw the first user's post. Save different edits from two tabs; the stale save must show a conflict and reload rather than overwrite silently. Changing an offer's material/condition must clear the declaration checkbox and require affirmation again; unrelated title/quantity edits remain possible. |
| B-04 Filtering/distance | Combine filters and origin/radius. Check approximate distance order and units, empty results, reset and pagination. A stale offset gives first-page recovery without an inverted count. |
| B-05 Offline markers | With online images off, open shared-area markers and every popup listing link. Counts/map labels reflect only the current page. Keyboard/list controls provide an alternative to map interaction. |
| B-06 Optional module | Delay/block map.js or the local Leaflet script. Listing cards, filters and pagination must appear and remain usable while the map is pending/unavailable. |
| B-07 Online map | Deliberately enable online images. Check visible OSM attribution and provider notice. Block the tile host or go offline; failure must preserve the list and local markers. Check the browser console for CSP violations without weakening policy to hide them. |
| B-08 Matching | Create compatible and incompatible opposite-kind posts. Verify explanations, sufficient offer amount, shared transport and exclusion of own/non-open posts. Viewing a match must not reserve or reduce either post. |
| B-09 Offer workflow | Follow the offer scenario in the walkthrough: unchecked full-quantity/contact consent, pending application, owner acceptance/reservation, accepted contacts, owner completion and cleared contacts/history. |
| B-10 Request workflow | Apply as a provider to a request, with condition notes/declaration. The request owner/recipient accepts and completes; the applicant cannot complete. Verify contacts clear and the request closes. |
| B-11 Competing applications | Submit two applicants for one listing. Accept one; the other becomes declined with no contacts, and only one reservation is active. Automated tests separately verify concurrent writers. |
| B-12 Cancellation/reapply | Cancel pending as applicant; cancel accepted as either participant. The accepted target reopens; prior terminal records do not revive. A new application is a distinct history item. |
| B-13 Privacy/timing | On accepted detail, navigate, sign out, switch windows, background/refocus and trigger a terminal decision in the other session. Contacts clear/revalidate and old responses cannot restore them. An unrelated user cannot retrieve exchange/contact endpoints. |
| B-14 Ambiguous outcomes | Stop the server or throttle requests during a decision. Show recovery guidance and refetch state; no automatic mutation retry. Retry only after inspecting the actual resulting state. |
| B-15 Usability/accessibility | At 360 px/desktop/200% zoom, complete both flows without unintended horizontal scroll. Use Tab/Shift+Tab/Enter/Space/Escape, inspect focus/error labels, native withdrawal dialog behavior, text contrast and screen-reader output. Record specific findings. |
| B-16 Persistence | Restart the server after saved/accepted/terminal states. Users, listing ownership, terms, state and cleared contacts persist; seeding/startup do not overwrite existing data. |

Record actual outcomes in [the browser results form](docs/browser-acceptance-results.md). Use [the two-account walkthrough](docs/phase-04-demo-walkthrough.md) for exact seed-based actions. Suggested evidence names: P04-B09-offer-pending.png, P04-B09-accepted-contact-access.png, P04-B10-request-completed.png, P04-B07-tile-fallback.png and P04-B15-mobile-keyboard.png. These are planned names, not supplied images.

Use only fictional .test addresses in any contact-screen evidence. Never publish passwords, session cookies, CSRF tokens, local credential files, real email addresses or databases.

## Honest completion record

For each manual check add: ID, version/commit, steps actually performed, expected result, actual result, pass/fail/pending, screenshot name and any corrective test. Separately record the real Copilot model/prompt/findings and the student's acceptance or rejection of suggestions. Public GitHub accessibility, all prompt screenshots and the student's own reflection remain final submission work.

## Follow-up Microsoft Copilot review

The student supplied an actual [partial static review](docs/reviews/microsoft-copilot-01.md). Copilot reported substantial unread code/documentation and no executed tests, browser checks or GitHub inspection. The prior 99-test transcript remains the same historical result; it is not a Copilot test run. No reproducible new code defect was supplied, so no application source change or broad test rerun was justified by this report.

The assignment permits manual and/or automated tests. B-01–B-16 are this project's acceptance checks for its UI/workflow requirements. Their actual outcomes still need recording. The documentation update is checked separately in [the post-review record](docs/post-review-update.md).
