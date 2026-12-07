# DirtDrop

**Phase 5 · version 0.5.0 · local academic web application**

DirtDrop connects people offering surplus dirt, gravel, topsoil, sand and clean fill with people who need those materials. The application includes accounts, owned listings, maps, explainable matching and a complete exchange lifecycle. Phase 5 corrects material-declaration reaffirmation and adds project checks, CI configuration and submission guidance. Start with [PHASE-05-START-HERE.md](PHASE-05-START-HERE.md).

## 1. Project overview

### Current features

- Register, sign in/out and use one account as a material provider or recipient.
- Create offers and requests; edit or withdraw your own open listings.
- Search and combine material, type, area, quantity and transport filters.
- Filter within an approximate radius of a supported demo area, with nearest-first results.
- View the current result page on a locally bundled map. Posts at the same fictional location share a marker.
- Find compatible opposite-kind listings for your own open post, with explanations for each suggestion.
- Apply to another user's listing for its **whole listed quantity** and a concrete pickup/delivery arrangement.
- Review sent and received applications; accept, decline, cancel or record completion according to your role.
- Reserve a listing for one accepted application. Competitors are declined atomically.
- Share chosen contact emails only with accepted participants after separate explicit consent.
- Retain listing terms and event history while clearing exchange contact snapshots after terminal decisions.
- Keep accounts, listings and exchanges in SQLite across restarts.

The app uses **five fictional demo areas**, not real addresses. Quantities are cubic yards; distances are approximate straight-line miles. Materials and contact addresses are self-reported and unverified. Matching uses explicit rules, not an AI service.

### Run locally

Use **Node.js 24.x**. This release was tested with **Node v24.22.3 and npm 11.19.1**.

1. Extract the archive into a new folder and open its DirtDrop folder in VS Code.
2. If you want five sample posts and two generated demo accounts, run the optional seed command **before creating accounts**.
3. Start the server and open **http://localhost:3000**.

    npm run seed
    npm start

No npm install or external account is needed. Leaflet's versioned browser files and license are included locally. To start with an empty board, skip the seed command; supported demo areas are initialized automatically.

You can register a sample account with a 15–128-character password, then sign in. Alternatively, the seed command creates **provider@dirtdrop.test** and **recipient@dirtdrop.test** with randomly generated passwords in the private local file **data/demo-credentials.txt**. Keep that file and all database files out of GitHub and screenshots.

The server binds to loopback. Use localhost exactly, not a file URL or a different hostname. Stop the server with Ctrl+C.

### Preserve Phase 3 or Phase 4 data

The default remains **data/dirtdrop-v2.sqlite**, using the same recognized schema version as Phase 3. To retain your Phase 3 or Phase 4 accounts and posts, stop the old server and copy its data folder into the new project folder before starting this version. Preserve the original folder as a backup. Do not copy a database while its server is writing to it.

The seed command does not reset existing data: the same seed marker is a no-op, and populated unseeded databases are refused. The old anonymous v0.1 database, data/dirtdrop.sqlite, remains separate and is not assigned to a newly registered user.

### Commands and configuration

    npm run check
    npm test
    npm run benchmark

| Setting | Default | Purpose |
| --- | --- | --- |
| PORT | 3000 | Another local port if needed. |
| DIRTDROP_DB | data/dirtdrop-v2.sqlite | An explicitly selected local database path. |
| DIRTDROP_ORIGIN | http://localhost:PORT | Exact localhost origin with the selected port and no trailing slash; normally leave unset. |

PowerShell example: **$env:PORT=3001; npm start**. macOS/Linux example: **PORT=3001 npm start**. Then use http://localhost:3001.

The current integrated result is **99 tests passed, 0 failed**, with no cancelled, skipped or todo tests. See [testing.md](testing.md) and [the actual transcript](docs/evidence/phase-05-test-output.txt). The new project checker verifies required files, local links, frontend references, static routes and vendored asset hashes. Its pass does not certify assignment readiness. The prepared [GitHub workflow](.github/workflows/ci.yml) runs the checker and tests after publication; no remote CI run is claimed yet.

A preserved **Phase 4** performance exercise recorded 20 of 20 filtered HTTP requests below one second, ranging from 1.297 to 15.940 ms in a 100-listing in-memory fixture. This is a historical local exercise, not a Phase 5 load test or a production capacity claim; [raw measurements and environment](docs/evidence/phase-04-benchmark.json) are included.

**Browser acceptance remains pending.** Node/HTTP tests and source review do not prove desktop/mobile layout, keyboard behavior or successful real-browser workflows. The browser environment was unavailable in the prior phase; that restriction was respected here. See the manual checklist before marking UI requirements passed.

## 2. Architecture summary

| Layer | Technology and responsibilities |
| --- | --- |
| Browser | HTML/CSS and JavaScript ES modules; forms, route state, filtering, maps and exchange views. User text is rendered through DOM text operations. |
| HTTP | Node built-in server; exact Host/Origin checks, sessions, CSRF protection, body limits, throttling, static allowlist and structured errors. |
| Domain | Separate authentication, validation, distance, listing and exchange modules. All ownership is derived from the session. |
| Storage | SQLite via Node DatabaseSync; constraints, explicit serializers, immutable snapshots and synchronous transactions. |
| Map | Vendored Leaflet 1.9.4 with local markers. Optional OpenStreetMap tiles require a deliberate action in each view. |

An owner accepts one pending application in a single transaction: reserve the listing, capture their consented contact, accept the chosen exchange, decline competitors, clear those competitors' contacts and write history events. Completion closes the listing; cancellation of an accepted exchange reopens it. Terminal applications stay terminal. Only the listing owner records completion, including when the listing is a request.

A match never reserves or reduces a second posting. Applying to a 4 yd³ offer exchanges that entire 4 yd³; applying to a 2 yd³ request supplies that entire 2 yd³. The source posting used to discover the match remains unchanged. Partial inventory management is outside this MVP.

An offer edit that changes normalized material or condition notes requires a fresh explicit declaration. Unrelated edits preserve its original declaration time. Rejected edits do not invalidate applications.

Passwords use salted scrypt; sessions use random HttpOnly cookies and hashed tokens in SQLite. Contacts are excluded from ordinary listing/exchange/history responses. Only the dedicated accepted-contact endpoint returns chosen emails to the two participants. Profile prefilling never checks a consent box.

Map markers and listing cards remain available without external images. Online tiles receive network and viewport information after the user enables them; no account ID, contact email, cookie or CSRF token is sent by application code. The shell sends an origin-only referrer for provider compatibility; API responses remain no-referrer/no-store. There is no server tile proxy or bulk downloader.

See [the Phase 5 corrections](docs/phase-05-worklog.md), [the Phase 4 implementation](docs/phase-04-implementation.md), [the full architecture](architecture.md), [security considerations](security.md) and [third-party notices](THIRD_PARTY_NOTICES.md).

## 3. AI models and tools used

| Tool/model | Actual role and evidence |
| --- | --- |
| ChatGPT | Planning, implementation, integration, technical-reference checks and documentation. This environment identifies the primary assistant as GPT-6 Astra Pro; also capture the model label visible in the student's actual interface. |
| Internal ChatGPT agents | Bounded backend, frontend and independent test/review tasks. These are parallel roles, not proof of a second independent AI model. |
| Node test runner, SQLite, HTTP checks and worker threads | Executed verification, including two real database connections competing to accept applications. These are engineering tools, not AI models. |
| Web/documentation tools | Checked pinned Leaflet APIs, OSM tile requirements, Node SQLite APIs and official GitHub publishing/action references. |
| GitHub Copilot | **Student review pending; not represented as completed.** Use the prepared review prompt and record the actual selected model, findings and corrective work. |

The course requires more than one AI model and tool. Copilot is a tool name; record the actual model selected and use a different model from the one used for ChatGPT work. Keep real screenshots of prompts and responses. No Copilot verdict, user study, screenshot or public GitHub publication has been invented.

## 4. AI engineering analysis

### Productive prompting and coordination

Implementation was divided into bounded phases. Phase 4 covered map/matching/exchange functionality; Phase 5 reviewed specific correctness risks and prepared the submission package. Agents received explicit file ownership, method signatures, payload/response shapes, privacy rules and acceptance targets. Independent tests were drafted against those contracts while implementation proceeded. Review was requested in terms of reproducible defects and user impact.

The existing design files made a short continuation request actionable. That does not make “next part” a strong standalone engineering prompt: it works here because context had already defined roles, scope and invariants.

### Actual mistakes and corrections

- An offer PATCH could reuse a stored declaration after changing material/condition, and unrelated edits advanced its timestamp. Seven new regression tests reproduced three failures before the correction. The server now requires a new explicit affirmation for material/condition changes and preserves the original time for unrelated edits. [Before/after evidence and decision](docs/phase-05-worklog.md).
- The Phase 5 clean-copy test driver used an incorrect query-field name and failed its assertion. The driver was corrected after checking the API contract; the application validation rule was retained. [Failure and corrected result](testing.md#phase-5-project-and-distribution-checks).
- A SQLite lock could be misclassified because a generic error code hid the message. The mapper now checks SQLite primary error numbers and both code/message; a real lock regression verifies retryable 503 behavior and no partial mutation.
- An application to a hidden listing returned a different result from a nonexistent listing, revealing existence. A regression failed before the fix; nonowners now receive the same 404 for reserved, closed, withdrawn or missing targets.
- Quantity formatting could round away valid digits before whole-quantity confirmation. Display now retains enough significant digits, with round-trip assertions.
- Awaiting an optional map import held back otherwise ready listing cards. The map now loads into a placeholder without blocking the list, with pending/failure/abort regression coverage.
- Current generic map tutorials described a newer prerelease. Implementation stayed with the planned 1.9.4 API and vendored version instead of mixing incompatible examples.

[The Phase 4 work log](docs/phase-04-worklog.md) and [Phase 5 work log](docs/phase-05-worklog.md) record observed iterations and verification boundaries. [The Phase 4 diff](docs/evidence/phase-04-source-changes.diff) and [Phase 5 diff](docs/evidence/phase-05-source-changes.diff) preserve source/configuration changes from the preceding snapshots. These are AI implementation/review findings, not invented student discoveries.

### Tradeoffs and limits

A small vanilla stack makes the code and local setup inspectable, but custom routing, authentication and UI state require deliberate review. Synchronous database transactions simplify atomic decisions and are kept short; the benchmark does not establish public-service scalability. Rule-based matches are explainable but depend on self-reported material and quantities. Synthetic locations protect the demo from suggesting real addresses, while limiting geographic realism.

Automated API and domain tests provide strong evidence for specific rules. They cannot replace actual browser checks, human usability feedback or the student's independent evaluation.

## 5. Engineering reflection

**To be completed in the student's own words after running the application and reviewing it with another model.** This section does not claim those personal experiences have already occurred.

Use [the reflection worksheet](docs/engineering-reflection-worksheet.md) and [your review decisions](docs/review-log.md), then replace these questions with your own connected account. Use concrete evidence to address:

1. How would you have scoped, designed and tested this application without AI?
2. Which work became faster, and what extra checking did generated code require?
3. Which finding or proposed solution did you challenge, accept or reject? Why?
4. What did your actual Copilot review find, and how did you verify it?
5. What did the hidden-listing, database-lock or optional-map bugs teach you about specifications and feedback loops?
6. How would you change your prompts, context management, model selection and verification next time?

Support the reflection with your real prompt screenshots, decisions, code changes and test results. An unrun checklist or generated narrative is not evidence of completed work.

## 6. Supporting documentation and context files

| Document | Purpose |
| --- | --- |
| [PHASE-05-START-HERE.md](PHASE-05-START-HERE.md) | Current setup, upgrade and review sequence. |
| [Submission checklist](SUBMISSION-CHECKLIST.md), [evidence audit](docs/submission-audit.md) | Required work and current evidence status. |
| [GitHub publishing guide](docs/github-submission.md) | Source publication, CI, clean-clone and public-access verification. |
| [Reflection worksheet](docs/engineering-reflection-worksheet.md), [review log](docs/review-log.md) | Student model choices, findings, decisions and personal reflection. |
| [Browser result form](docs/browser-acceptance-results.md) | Pending manual outcomes and evidence references. |
| [Phase 4 demo walkthrough](docs/phase-04-demo-walkthrough.md) | Two-account offer/request scenarios and evidence targets. |
| [planning.md](planning.md), [requirements.md](requirements.md) | Original scope, constraints, personas, user stories and acceptance criteria. |
| [architecture.md](architecture.md), [design.md](design.md), [security.md](security.md) | Full design, UI expectations and security rules. |
| [AGENTS.md](AGENTS.md) | Coding-agent context and engineering requirements. |
| [Phase 4 implementation](docs/phase-04-implementation.md) | Actual modules, endpoints, state and compatibility. |
| [testing.md](testing.md) | Executed checks, coverage and pending browser tests. |
| [Phase 5 work log](docs/phase-05-worklog.md), [Phase 4 work log](docs/phase-04-worklog.md) | Iterations, defects, decisions and verification evidence. |
| [Phase 5 AI prompt record](docs/phase-05-ai-prompts.md), [Phase 4 prompt record](docs/phase-04-ai-prompts.md) | Partial prompt/context records and evidence gaps. |
| [Copilot review prompt](docs/copilot-review-phase-05.md) | Prepared independent review and findings template. |
| [Screenshots guide](screenshots/README.md) | Real prompt and application captures still required. |
| [Third-party notices](THIRD_PARTY_NOTICES.md) | Leaflet license/provenance and map-provider attribution. |
| [Full planned traceability](docs/traceability.md) | Original MVP acceptance targets and current-results pointer. |
| [Phase 4 README](README-v0.4.md), [Phase 4 testing](testing-v0.4.md), [Phase 3 README](README-v0.3.md) | Preserved previous milestones. |

## Submission status

The implemented core covers accounts, listings, map/matching and exchange workflows, with final-review corrections and project checks. The package is ready for your independent review; it is not yet evidence of a complete submission. **Final submission work still remains:** run and record browser acceptance, address confirmed Copilot findings, capture every real AI interaction and application screenshots, complete the student's reflection, and publish the full project in a public GitHub repository.

Email verification/recovery, payments, chat, photos, real addresses, delivery scheduling, ratings, material certification and public hosting are outside the stated local academic scope. Public source availability does not require exposing this local server on the internet.
