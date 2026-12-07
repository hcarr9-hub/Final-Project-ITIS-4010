# Phase 4 — Prompt and Context Record

**Date:** 6 December 2026. This is a partial textual record of the current work. It does not replace screenshots of every real prompt and interaction.

## Exact student instruction

> next part

The continuing conversation supplies the project idea, assessment, prior phases and the student's plan to send completed work to Copilot. That context is necessary to interpret the short request; this explanation is a summary, not an invented longer student prompt.

## Context and orchestration — summary

The coordinator read the existing project instructions, architecture/security requirements, schema and source. Work was divided into an exchange-service implementation, frontend workflows, independently drafted HTTP/matching tests, and coordinator-owned integration/distance/maps/documentation. File ownership and method/payload/response contracts were specified before parallel edits.

The agent instructions required server-derived ownership, complete-quantity exchanges, per-exchange consent, accepted-only contacts, synchronous atomic transitions, preserved Phase 3 data, honest test evidence and no bypass of the known browser restriction. Internal task agents are ChatGPT roles; they are not proof that the student used a different AI model.

Relevant context: [AGENTS.md](../AGENTS.md), [requirements.md](../requirements.md), [architecture.md](../architecture.md), [security.md](../security.md), [Phase 4 implementation](phase-04-implementation.md).

## Exact internal follow-up: privacy defect

> Accept the privacy finding. Please implement smallest fix: unrelated nonowner applications to non-open listing return404 like missing/private listing. Prefer all nonowners on non-open target to404 unless an explicit spec reason requires participant distinction; owner self-application stays403. Add a meaningful regression covering reserved/closed/withdrawn target privacy (and successful open apply) in your domain test; adjust prior assertions only if intentionally affected, document exact change. Coordinate HTTP test agent if expectedstatus needs update. Run targeted domain regression and report, then stop editing. Root will integrate final full suite.

This was an assistant-to-agent engineering instruction. A regression reproduced the 409/404 distinction before the implementation was corrected. It is not a student-authored Copilot prompt.

## Exact internal follow-up: independent optional-map regression

> Please now implement the deferred/rejected/aborted optional-map loader regression tests in NEW tests/map-loader.test.js, coordinating helper signature directly with frontend agent. I accepted your defect and assigned them a nonblocking placeholder + optional public/map-loader.js fix. Root will allowlist helper. Node stubs only, no browser claims. This regression should prove the listing route need not await map-module load and a stale/aborted import cannot mount after navigation. Do not modify other files.

The actual helper returns immediately while the optional module loads independently. Five promise/lifecycle tests passed without executing a browser. See [the work log](phase-04-worklog.md) and [final test output](evidence/phase-04-test-output.txt).

## Exact internal follow-up: preserve displayed terms

> Root map.js/map.css/map-data.js now written; static allowlist being finalized. New exchange/matching domain+HTTP tests pass. One review issue to fix in your owned ui.js: formatQuantity currently maximumFractionDigits:10 can hide valid higher-precision listing terms despite full-quantity consent. Please use maximumSignificantDigits:21 (or equivalent round-trip-preserving display for allowed JS quantities) so the actual target amount is shown in confirmation/snapshots. Keep quantity unit labels unchanged.

The quantity formatter was changed and representative allowed values round-tripped in tests.

## Other recorded review findings — summaries

- SQLite BUSY/LOCKED detection must not ignore the message when Node uses a generic error code.
- An optional map-module request must not block otherwise available listing cards.
- Contact display needs session, route and request-generation guards plus state revalidation; terminal updates must clear it.
- The generic current Leaflet quick-start used a newer prerelease API; the implementation kept the specified 1.9.4 reference and verified vendored package.
- The existing database schema could be reused without resetting accounts or inventing ownership.

These are summaries. They are not represented as complete verbatim prompts or screenshots.

## Student evidence still required

Capture the actual ChatGPT request/response, earlier planning/design prompts, your real Copilot model label, the prompt you actually send, its findings, your follow-up questions and any fixes. [The prepared Copilot prompt](copilot-review-phase-04.md) is not proof of a completed review.

Record your own engineering decisions: what you inspected, accepted, rejected or asked to change, and the evidence supporting that decision. Keep original screenshots and actual command output. A textual log, generated prompt card or mockup cannot be relabeled as a real interaction/application screenshot.

No browser session, real UI screenshot, Copilot approval, student reflection or public repository publication is claimed by this prompt record.
