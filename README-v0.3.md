# DirtDrop

**Phase 3 · version 0.3.0 · local academic application**

DirtDrop is a material-sharing website for people who have surplus dirt, gravel, topsoil, sand or clean fill and people who need it. This phase delivers accounts and owned material listings. The full proposed MVP also includes maps, matching and exchange coordination; those features are scheduled for Phase 4.

## 1. Project overview

### What works in this version

- Create an account; sign in and sign out.
- Use one account to offer material and request material.
- Publish listings with material, quantity, approximate demo area, transport and description. Offers require condition notes and a material declaration.
- Browse public open listings; combine keyword, type, material, quantity, area and compatible transport filters; paginate results.
- View listing details, edit your own open listings and withdraw them from public browse.
- Review your own listings and current counts in a personal dashboard.
- Update your display name and future contact-form preference. Your account email is excluded from public listing responses.
- Save accounts and listings in SQLite across server restarts.
- Optionally install two fictional demo accounts and five marked demo posts.

The interface includes a new home page, listing cards, forms, account pages, error states and responsive styles. **Browser and visual verification remains pending**; see [the testing report](testing.md).

### Run the application

Use **Node.js 24.x**. Development and automated tests used **Node v24.22.3 and npm 11.19.1**. There are no npm package dependencies, so no package installation step is required.

1. Extract this ZIP into a new folder, preserving your earlier project and database.
2. Open a terminal in the extracted DirtDrop folder, which contains package.json.
3. If you want sample posts, run **npm run seed before registering accounts**.
4. Run **npm start**.
5. Open **http://localhost:3000**. Use this hostname exactly; the server validates Host and Origin headers. Opening public/index.html directly will not run the application.
6. Stop it with **Ctrl+C**.

Commands, in order:

    npm run seed
    npm start

Seeding is optional. Without it, startup creates an empty board and five supported fictional areas. You can register your own sample account. Passwords must contain 15–128 Unicode characters and at most 512 UTF-8 bytes. Registration does not automatically sign you in.

When seeded, the fictional login emails are **provider@dirtdrop.test** and **recipient@dirtdrop.test**. Their randomly generated passwords are written to the local, ignored **data/demo-credentials.txt**. Open that file privately on your own computer. It is not included in this download. Do not publish or screenshot its contents.

The new database is **data/dirtdrop-v2.sqlite**. The earlier data/dirtdrop.sqlite is preserved and is not imported or assigned to a new owner. Repeating the seed command leaves an already seeded database and passwords unchanged. A populated database without the seed marker is refused; the command does not reset your work. The old DIRTDROP_DEMO automatic-seeding setting is no longer used.

Run the tests in another terminal:

    npm test

Latest recorded result: **49 tests passed, 0 failed**. See [test evidence](docs/evidence/phase-03-test-output.txt) for actual output and [testing.md](testing.md) for coverage and limits. These results do not establish browser accessibility or visual correctness.

### Optional configuration

| Variable | Default | Use |
| --- | --- | --- |
| PORT | 3000 | Choose another local port if occupied. |
| DIRTDROP_DB | data/dirtdrop-v2.sqlite | Use a separate database path; preserve existing files. |
| DIRTDROP_ORIGIN | http://localhost:PORT | Must be an exact HTTP localhost origin using that port, without a trailing slash. Usually leave unset. |

For a different port, in PowerShell use **$env:PORT=3001; npm start**; in macOS/Linux shells use **PORT=3001 npm start**. Then open http://localhost:3001. The server binds to the loopback interface, 127.0.0.1.

## 2. Architecture summary

DirtDrop is one local application with three layers:

| Layer | Implementation | Responsibility |
| --- | --- | --- |
| Browser | HTML, CSS and JavaScript ES modules | Hash-based navigation, forms, filters, safe text rendering and temporary session state. |
| HTTP and business rules | Node built-ins | API routing, validation, authentication, authorization, CSRF checks and rate limits. |
| Persistence | Node DatabaseSync and SQLite | Accounts, hashed sessions, owned listings, revisions, constraints and short transactions. |

Important decisions:

- Retain the small vanilla application so the student can inspect the entire request path and run it without paid services or package installation.
- Derive ownership from the server session. A hidden edit button is not an authorization boundary.
- Use asynchronous scrypt with random salts for passwords, random session cookies, hashed session tokens in storage and server-side expiry. The cookie is HttpOnly and SameSite=Lax. The HTTP cookie exception is confined to the local demo.
- Use explicit response serializers to exclude account email, password records and session data from public listings.
- Require expected revisions for edits and withdrawals. Substantive edits increment the revision, preventing a stale form from silently overwriting newer terms.
- Keep the old anonymous database separate because it contains no trustworthy ownership information.
- Use five explicitly synthetic areas, with no address or GPS field. The original local SVG and CSS illustrations are application assets, not photographs of material.

[Current implementation details](docs/phase-03-implementation.md) distinguish working endpoints from planned features. [architecture.md](architecture.md), [security.md](security.md) and [design.md](design.md) retain the broader Phase 2 design.

## 3. AI models and tools used

| Tool/model | Actual role and evidence |
| --- | --- |
| ChatGPT | Planning, design, implementation, documentation and integration review. The Phase 3 execution environment identifies the assistant as GPT-6 Astra Pro; the student should also capture the model label actually visible in their ChatGPT interface. Earlier labels in historical files are not independently reverified here. |
| Internal ChatGPT agents | Parallel backend, frontend and test work, followed by independent static review. These are coordinated roles within ChatGPT, not evidence that a second independent AI model was used. |
| Node test runner, HTTP requests and SQLite | Executed verification tools. These are software tools, not AI models. |
| Browser automation tools | Attempted verification: local browser executable was missing; the separate cloud browser could not connect to the local server. No browser test or application screenshot is claimed. |
| GitHub Copilot | **Planned student review; not yet evidenced.** Use [the Phase 3 review prompt](docs/copilot-review-phase-03.md), record the actual selected model, save screenshots and evaluate its findings. |

The assignment's multiple-model/tool requirement remains a student action until that second AI interaction actually occurs and is documented. Do not label an internal review as a completed Copilot review.

## 4. AI engineering analysis

### Where AI helped

A bounded phase and explicit contracts allowed backend, interface and tests to be developed separately. Requirements for ownership, public serialization, body limits, database preservation and expiry became executable checks. Focused review found issues that an attractive interface alone would not reveal.

### Mistakes found and corrected

- An update path converted a client-supplied numeric declaration into a boolean. It now rejects invalid client types while converting only stored SQLite values. A regression test covers the distinction.
- A nullable SQL CHECK could allow an absent declaration because of SQL's NULL behavior. The constraint now requires IS 1; this correction was verified by source review.
- Initial database detection needed to consider unrelated views as well as tables. An unknown view-only database is now rejected without modifying its bytes.
- Empty pagination could render the word null. It now produces an empty DOM fragment.
- Static review identified delayed authentication responses that could overwrite newer UI identity. Session-aware guards and transport regression tests address these races.
- Stale offsets could display a reversed range and hide navigation after listings were removed. The interface now provides a first-page recovery action.

[The work log](docs/phase-03-worklog.md) records what was observed, what changed and the limits of the evidence. These are AI implementation/review findings; the student's personal acceptance or rejection of them has not been invented.

### Prompting and orchestration lessons

Prompts with a defined file boundary, API contract, forbidden scope expansion and concrete verification produced more reviewable work than a broad request to build everything. Review prompts requested defects and evidence, rather than reassurance. Follow-up prompts narrowed individual bugs to reproducible failure modes. In contrast, a short instruction such as “next part” depends on preserved project context and is not by itself a strong standalone engineering specification.

The main tradeoff is custom implementation effort: avoiding runtime dependencies makes setup simple but places more responsibility on the project to get authentication, validation, state handling and tests right. Backend tests cannot prove that forms, dialogs, mobile layouts or focus behavior work in a browser.

## 5. Engineering reflection

**Student reflection to complete after running and reviewing the project.** This is an honest status note, not a first-person reflection written on the student's behalf.

Use specific evidence to answer:

1. Without AI, how would you have planned, designed, implemented and tested the same scope?
2. Which tasks did AI accelerate, and what extra review work did it create?
3. Which proposed implementation did you question, correct or reject? Link to the actual prompt, diff, test and screenshot.
4. What did Copilot find? Which findings did you accept or reject, and why?
5. What would you change about your prompts, context files, model selection and feedback loop next time?

Candidate evidence includes the declaration-type regression, SQL NULL constraint correction, session race and unsuccessful browser verification. Describe your own actions and decisions after reviewing them; do not claim these as your discoveries unless that is what happened.

## 6. Supporting documentation and context files

| File | Purpose |
| --- | --- |
| [PHASE-03-START-HERE.md](PHASE-03-START-HERE.md) | Student handoff, setup and review sequence. |
| [planning.md](planning.md) | Original purpose, constraints, phases and plan. |
| [requirements.md](requirements.md) | Original functional/non-functional requirements, personas and stories. |
| [architecture.md](architecture.md) | Full proposed system design and decisions. |
| [design.md](design.md) | Proposed screens, workflows and accessibility targets. |
| [security.md](security.md) | Authentication, privacy, state and data requirements. |
| [AGENTS.md](AGENTS.md) | Context and rules supplied to coding agents. |
| [Phase 3 implementation](docs/phase-03-implementation.md) | Actual modules, API contract and current requirement coverage. |
| [testing.md](testing.md) | Executed automated checks and pending manual browser checks. |
| [Phase 3 work log](docs/phase-03-worklog.md) | Iteration and critical evaluation evidence. |
| [Phase 3 prompt record](docs/phase-03-ai-prompts.md) | Available exact prompts, context summaries and evidence gaps. |
| [Copilot review prompt](docs/copilot-review-phase-03.md) | Independent review instructions and findings template. |
| [Screenshot guide](screenshots/README.md) | Required real conversation and application captures. |
| [Phase 2 decisions](docs/phase-02-decisions.md) | Rationale for clarified requirements. |
| [Planned traceability](docs/traceability.md) | Full MVP verification targets, including future work. |
| [Historical starter README](README-v0.1.md) | Preserved earlier iteration; its setup/status is historical. |

## Current limits and remaining submission work

Maps, geographic distance, matching suggestions, exchange applications, accept/decline/complete/cancel workflows and consent-based contact sharing are **not available yet**. The schema contains some future exchange structures and integrity tests; their presence does not implement those user workflows. Dashboard exchange activity is not advertised as functional.

The application has no email verification, password recovery, payments, messaging, uploads, delivery scheduling or material certification. There is no public deployment or created public GitHub repository in this packet. Real UI screenshots, Copilot evidence, manual browser checks and the student's reflection remain pending. This is an implementation milestone with stated verification limits, **not a final submission-ready project**.
