# DirtDrop — Phase 3 Testing

**Recorded environment:** Node.js **24.22.3**, npm **11.19.1**.  
**Date:** 6 December 2026.  
**Scope:** accounts, sessions, owned listings, filtering, persistence, optional local demo seeding, and client session transport. Phase 3 does not complete every acceptance criterion in [requirements.md](requirements.md).

## Run the automated suite

From the project directory, with the documented Node runtime installed:

```sh
node --version
npm --version
npm test
```

The npm script runs `node --test --test-concurrency=1`. No package installation or external service is needed. Tests use in-memory or temporary SQLite databases and local HTTP listeners; they do not reset the normal application database. Authentication tests use real scrypt hashing. Clock injection tests expiry and rate-limit boundaries without waiting for real time to pass. Run the suite sequentially as configured so password-hashing concurrency tests have a controlled process workload.

The client transport regression can also be run on its own:

```sh
node --test tests/client-session.test.js
```

## Recorded results

| Run | Observed result | Evidence boundary |
| --- | --- | --- |
| Initial integrated domain, listing and HTTP-security suite | 43 passed, 0 failed | Result from the earlier Phase 3 integration run, before the two additional test files. |
| Client session transport regression | 3 passed, 0 failed | Node tests with stubbed fetch/window/event objects; no browser execution. |
| Local seed regression | 3 passed, 0 failed | Targeted tests of real seed output, credentials, login and preservation behavior. |
| Final integrated suite: `npm test` | **49 passed, 0 failed** | [Saved test transcript](docs/evidence/phase-03-test-output.txt); 0 cancelled, skipped or todo; 32,460.696929 ms (about 32.46 seconds). |

The final integrated run completed after the additional test files were included. Its saved transcript is the evidence for the combined result; the earlier runs document the development iterations. No application source changes were made after that final run.

## Clean-copy setup and asset check

A separate isolated copy passed the documented seed CLI, server startup, five synthetic areas, all seven allowlisted static URLs, five marked public demo posts, signed-out session behavior, owner-route authentication and refusal to serve the private credential file. Generated data was removed after the check. See [the actual smoke record](docs/evidence/phase-03-clean-copy-check.txt). These are HTTP checks, not a browser pass.

## Automated coverage

| Test file | Behavior verified | Related scope |
| --- | --- | --- |
| [domain.test.js](tests/domain.test.js) | Salted password hashing and bounded work; session rotation/expiry; declaration and ownership rules; compatible filters; revision changes; transaction rollback; legacy and unknown-database preservation. | FR-01–FR-05, FR-13; NFR-03, NFR-06 |
| [listings.test.js](tests/listings.test.js) | Real HTTP account/listing workflows; both posting types on one account; direct unauthorized edits/withdrawals; private withdrawn history; stale and no-op edits; combined filters, pagination, literal wildcard search; text/quantity boundaries; restart persistence and safe public fields. | FR-01–FR-05, listing part of FR-11, FR-13; NFR-03–NFR-04 |
| [http-security.test.js](tests/http-security.test.js) | Cookie properties; token hashing; Origin/Host/CSRF enforcement; generic login failures; session limits; JSON/media type/size checks including streamed bodies; path/method limits; headers and throttling. | FR-01, API part of FR-14; NFR-03–NFR-04 |
| [client-session.test.js](tests/client-session.test.js) | A current authenticated 401 expires local identity; pre-authentication failures preserve it; a delayed prior-session 401 cannot clear a newer login, including a new login by the same user. | Client authentication transport; not rendered UI coverage |
| [seed.test.js](tests/seed.test.js) | Generated credentials can authenticate; fictional fixtures are labeled; exact reruns preserve rows and credential-file bytes; existing credential files or unrelated user data stop seeding without replacement. File permission assertion runs on non-Windows platforms. | FR-13; NFR-04, NFR-08 |

Some domain tests insert **future exchange rows directly as fixtures** to verify that editing or withdrawing a listing clears pending contact snapshots atomically and rolls back on failure. These are integrity checks around current listing operations. They do not test an exchange application API, acceptance, completion, matching, or an exchange UI; those features remain for a later phase.

The SQL offer-declaration constraint was strengthened to `IS 1` during source review. This is recorded in the [worklog](docs/phase-03-worklog.md); there is no claim of a dedicated direct-SQL NULL-constraint regression test. Explicit numeric declarations supplied by a client are covered by a rejection assertion in the domain tests.

## Browser verification status

**No browser tests were executed for this phase.** The local Chromium executable was missing. The cloud browser could not connect to the local server, and policy blocked further access. No workaround was attempted. Source inspection and the Node transport tests do not establish that layouts render correctly, native dialogs work, keyboard focus behaves correctly, or complete workflows succeed in a browser.

The checklist below is therefore **pending in full**. Performance benchmarking, screen-reader checks and contrast measurements also remain unrecorded. No accessibility conformance, complete end-to-end acceptance, Copilot approval or production-readiness claim follows from the automated results.

## Pending manual desktop, mobile and keyboard checks

Start with `npm start` and use `http://localhost:3000`. Keep existing data; use a disposable project copy for a clean empty-state check. Create two fictional accounts, A and B, in **separate browser profiles or isolated sessions**; ordinary tabs share login cookies. Choose local passwords and keep credentials, tokens and account emails out of public evidence. Record the browser/version, operating system, date, actual result and any defect for every check.

Save the suggested evidence filenames below under `screenshots/05-testing/`. Names are planned evidence locations, not files claimed to exist. Repeat the core account, posting, filtering and withdrawal flows at both **1280 px** and **360 px** widths.

| ID | Pending procedure and expected outcome | Suggested evidence filename |
| --- | --- | --- |
| M-01 | Signed out, open home and Browse on a fresh database. Empty states contain useful actions and no literal `null`/`undefined`; protected pages lead to sign-in; public navigation works. | `phase-03-01-desktop-empty.png` |
| M-02 | Register A, try a duplicate email and a short password, then sign in with incorrect and correct credentials. Registration requires a separate sign-in; errors identify the problem; entered non-secret fields remain usable. | `phase-03-02-account-validation.png` |
| M-03 | As A, publish one offer and one request. Try quantity 0, a missing area, missing offer condition and an unchecked declaration first. Errors are readable; valid details match the submitted data; requests have no supplier-declaration form. | `phase-03-03-offer-and-request.png` |
| M-04 | Combine material, type, area, quantity and transport filters; try a literal `%` keyword, zero results and Clear filters. Open `#/browse?offset=999` and `#/dashboard?offset=999` with existing posts: show an empty page and recovery to the first page, never an inverted range such as 1000–5. | `phase-03-04-filters-and-page-recovery.png` |
| M-05 | In B's isolated session, open A's public post and its edit URL. B cannot edit or withdraw it and sees only B's own dashboard. Public details contain a display name and coarse demo area, without account email or private controls. | `phase-03-05-two-account-ownership.png` |
| M-06 | Open A's edit form in two tabs of A's session. Save changed terms in one, then save the stale form in the other. Show a conflict and reload guidance; do not silently overwrite newer terms. Change material/condition and confirm that the declaration must be checked again. | `phase-03-06-stale-edit.png` |
| M-07 | As A, open withdrawal; cancel with Escape and verify focus returns to its trigger. Reopen and confirm. The post leaves public browse and remains in A's withdrawn history; B cannot retrieve its private detail page. | `phase-03-07-withdrawal-and-history.png` |
| M-08 | Save A's profile, sign out, use Back and revisit protected URLs; A's private view is cleared. Sign in as B and confirm A's profile/listings are not retained. Change login state in another tab and refocus this tab to check session refresh. | `phase-03-08-logout-and-switch.png` |
| M-09 | Use browser network throttling while navigating rapidly between pages and signing out; obsolete responses must not replace the current route or identity. Stop the local server during a request: show recovery guidance; uncertain mutations instruct the user to check the dashboard before retrying. | `phase-03-09-loading-and-network-error.png` |
| M-10 | At 360 px and desktop zoom 200%, repeat core flows without unintended horizontal scrolling. Use only Tab, Shift+Tab, Enter, Space and Escape: reach navigation/forms/dialogs, see focus, read labels and text errors, and return focus appropriately. Measure text contrast and record screen-reader findings separately. | `phase-03-10-mobile.png`, `phase-03-11-keyboard-errors.png` |
| M-11 | Restart the server and sign in again if needed. Previously saved users, terms, revisions and withdrawn history remain; startup does not add unexpected demo posts or assign legacy listings to A. | `phase-03-12-restart-persistence.png` |

Screenshots alone do not prove every step. Add a short result record with the check ID, steps actually performed, pass/fail, evidence name, and any fix/retest. Keep the [traceability plan](docs/traceability.md) for later map, matching and exchange acceptance checks, and preserve actual AI prompt/review screenshots separately from application evidence.
