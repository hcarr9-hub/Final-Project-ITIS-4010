# DirtDrop — Project Instructions for AI Coding Agents

These instructions guide work in the DirtDrop project. They supplement the user's directions and applicable environment instructions; do not use this file to override them. If an AGENTS.md already exists in the student's repository, merge the project guidance deliberately instead of replacing unrelated instructions.

## Read before making changes

1. Read README.md and the current source code to establish what actually runs.
2. Read planning.md, requirements.md and docs/phase-02-decisions.md for scope and explicitly proposed clarifications.
3. Read architecture.md, design.md and security.md for the implementation contract.
4. Review docs/traceability.md and actual test output. A future test target is not a passing test.

The delivered Phase 5 version 0.5.0 implements accounts, sessions, profiles, owned listings, filtering, distance/matching, maps and exchange workflows. Read docs/phase-04-implementation.md, docs/phase-05-worklog.md and testing.md for current contracts and actual evidence. Run npm run check for project integrity; it does not certify academic readiness. An actual partial Microsoft Copilot review is now recorded in docs/review-log.md; the student reports Auto mode, with its underlying model unconfirmed. Read docs/post-review-update.md for the documentation changes. Browser acceptance, real screenshots, distinct-model proof, student approval of the reflection draft and final public-repository verification remain pending. Repository upload is student-reported. Prior phase documents are historical baselines. Do not claim absent capabilities exist. Do not assume Copilot has reviewed a phase unless its real findings are supplied. The student's instruction to proceed authorizes work in that phase; avoid repeated requests for approval of already authorized routine steps. Surface genuine unresolved scope conflicts with concrete options.

## Scope and technology

- Retain the small Node.js/SQLite/HTML/CSS/JavaScript application unless the student authorizes a justified change. No runtime AI API is required.
- Use built-in Node APIs already supported by the selected runtime and record the exact tested version. Keep dependencies minimal, pinned and licensed. Leaflet 1.9.4 is the planned map library, hosted locally with its license/assets.
- Keep the app bound to loopback for the academic demo. Public source code is separate from public hosting.
- Do not add payments, chat, photo uploads, ratings, GPS tracking, delivery management or unimplemented certification claims.
- Preserve the existing README and evidence. Update accurately as implementation changes; avoid replacing the student's own reflection with invented experiences.

## Business invariants

- One account can offer and request material. Derive owner/actor from the server session, never the payload.
- A match suggests another listing; it never reserves or closes other posts.
- Applications target one complete listed quantity. Choose concrete Pickup or Delivery within the target's permitted options.
- At most one accepted exchange exists per listing. Reserve, decline competitors, change state and record events atomically.
- Only the listing owner completes an accepted exchange. Either accepted participant can cancel it; cancellation reopens the listing. Terminal applications stay terminal.
- Open-listing edits increment the terms revision and decline existing pending applications; never accept an application against changed terms.
- Providers declare material condition both on offers and when answering requests. An offer PATCH changing normalized material/condition must carry explicit boolean true; unrelated edits preserve declaration_at. This is self-reporting, not verified safety.
- Contacts are per-exchange snapshots with explicit unchecked consent at application and acceptance. Profile prefill is not consent. Only accepted participants can retrieve contacts; clear contacts on terminal transitions.
- Use only the documented fictional supported areas for the current demo. Do not infer real addresses or transfer anonymous legacy rows to a new user.

## Coding and verification workflow

Work on one bounded feature or defect at a time. Before editing, identify affected requirement IDs, files, security invariants and useful verification. Read the code before choosing an approach. Keep unrelated changes out of the patch.

Keep business logic out of the view layer, database operations parameterized and responses explicitly serialized. Use textContent for user text, including map popups. Maintain server-side field validation, origin/CSRF/session checks and direct object authorization. Do not introduce a homemade password algorithm or accept insecure fallback settings to make tests pass.

Write meaningful tests for authentication, privacy, authorization, state transitions, rollback, data persistence and other material risks. Update the old anonymous-post tests when the contract intentionally changes; do not delete checks simply because they fail. Run targeted tests during iteration, then relevant regression coverage at the integration boundary. Record command, environment, result and genuine limitations. Browser restrictions must be reported; do not bypass them or substitute backend tests for browser evidence.

No await, password hashing or network call belongs inside a synchronous database transaction. Check the map under the proposed CSP and deliberately test tile failure. Do not broadly weaken security headers to remove a console error.

After a change, report what changed, why, tests actually run, results, and remaining risks. If a command cannot run, state that precisely and give the next reproducible check. Never invent passing output, screenshots, a deployment, a Copilot review, model names or an instructor's approval.

## Data, files and publication

Preserve existing databases. Initialize the new schema at a separate path, detect legacy schemas, and stop instead of resetting unknown data. Never put credentials, sessions, database files or backups in source control. Use fictional sample data and exclude private information from screenshots. Public-facing text must distinguish demo material from real offers.

Do not send messages, publish a service, push a public repository or make destructive resets as an incidental step. Follow the student's explicit authorization and applicable environment rules. Ordinary read-only review, local edits and tests within the requested phase do not require another approval round.

## AI evidence

Use the actual tool/model label when visible; otherwise record “not confirmed.” Internal ChatGPT subagents do not automatically satisfy the course's second-model requirement. Capture real prompts and interactions, including independent Copilot review. Text logs complement the required screenshots; they cannot replace or fabricate them.

When handing off to Copilot, supply the assignment, the relevant documents, the diff and actual test output. Ask for file/requirement-specific findings and evidence. Evaluate each finding; do not accept or reject it solely because an AI generated it. Record the student's decision and corrective verification.
