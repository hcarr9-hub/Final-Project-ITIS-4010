# Phase 3 — AI Prompt and Context Record

**Date:** 6 December 2026. This is a partial textual record. It does not replace the assignment's screenshots of every real prompt and interaction. Earlier delegation prompts are summarized where a complete verbatim transcript is not included; summaries are not represented as original prompts.

## Student instruction — exact text

> next part

Context from the conversation: DirtDrop is the student's dirt/gravel alternative to a material-drop service. Work is delivered in phases, and the student plans to give each completed part to Copilot for review. The assignment and existing planning/design files define the broader goals. This context statement is a summary, not a quotation.

## Engineering context supplied — summary

- Continue from the preserved starter and Phase 2 design.
- Build a bounded Phase 3: accounts, sessions, owned listing management, profile, filtering and dashboard.
- Retain Node/SQLite and vanilla browser modules.
- Separate backend, frontend and test file ownership during parallel work.
- Derive owner identity from sessions, keep account data private, preserve old databases and use explicit safe seeding.
- Review actual contracts and tests; report unavailable browser verification accurately.
- Keep maps, matching and exchange APIs for Phase 4.

The project context files are [AGENTS.md](../AGENTS.md), [architecture.md](../architecture.md), [security.md](../security.md), [requirements.md](../requirements.md) and [current implementation details](phase-03-implementation.md).

## Internal review follow-up — exact assistant-to-agent prompt

> Independent static review found two concrete defects. Please fix only public/api.js and public/app.js: (1) capture the session object when each request starts and clear on 401 only if the current session is still that same session, so an old request cannot invalidate a newer login; pre-auth 401 must never clear. (2) For a stale offset beyond results, avoid a reversed range such as 21–5 of 5 and always offer a first-page recovery link, even when total <= limit or now zero. Keep existing normal pagination and filters. Review related asynchronous logout/login state for the same race, but keep scope focused. Run node --check and report exact changes. No browser calls or new dependencies; browser verification remains blocked.

Result: request-session guards, route expiry handling, auth transition guards and pagination recovery were revised. The current code and work log are the evidence. This was an internal ChatGPT instruction, not a student-authored Copilot prompt.

## Independent regression task — exact assistant-to-agent prompt

> Thanks; both concrete findings are accepted and assigned to the frontend agent. Please add a small meaningful unit test file tests/client-session.test.js using Node's built-in test runner and stubbed fetch/window/CustomEvent for public/api.js only. Verify a current authenticated 401 clears session and dispatches expiry; pre-auth 401 preserves it; delayed 401 from a prior session cannot clear a newer session. Coordinate/read frontend change as needed. Do not run browsers or add dependencies. Run the targeted file, report results. This is explicitly transport logic testing, not browser/UI verification.

Result: three transport regression tests were added and passed. The final integrated output is linked from [testing.md](../testing.md).

## Seed safety review — exact assistant-to-agent prompt

> Please add focused tests for root's src/seed.js seedLocalDemo wrapper, in new tests/seed.test.js only (no other edits unless report defect first). Use temporary DB directories and real hash policy. Verify: initial seed creates 2 users/5 demo listings and a private credentials file whose passwords authenticate (do not print secrets); repeat exact seed preserves rows and credentials bytes; a preexisting credentials file refuses without adding accounts/listings; a populated unseeded DB refuses without changing existing rows. Tests must clean temp data. Prefer 2–3 meaningful tests grouping related invariants, no unnecessary broad suite. Run targeted file and report. Browser checks remain blocked; no browser/network tools.

Result: three seed tests were added and passed, covering credential usability, repeat safety and refusal paths. Tests use isolated temporary directories and do not print generated secrets.

## Evidence limits and student actions

- The visible model label in the student's interface must be captured. Internal task delegation does not prove a second independent AI model.
- This file does not reproduce every tool invocation or claim to be a complete transcript.
- Actual browser execution and application screenshots are still pending.
- Copilot has not been used within this delivered record. [The prepared review prompt](copilot-review-phase-03.md) becomes evidence only after the student actually sends it and captures the interaction.
- Add screenshots of all real prompts, responses and follow-ups, including the earlier planning stages. Record what you accepted, questioned or changed and why.
