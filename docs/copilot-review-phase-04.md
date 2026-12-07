# Copilot Review — Phase 4

This is a prepared prompt. It is not evidence that Copilot has already reviewed the project. Open the full folder, use a different model from the ChatGPT model used for this work, and record the actual model label and screenshots.

## Prompt to paste

> Independently review DirtDrop 0.4.0 for an AI-assisted software engineering final project. Inspect actual files before judging readiness.
>
> Read README.md, AGENTS.md, requirements.md, architecture.md, security.md, docs/phase-04-implementation.md, testing.md, the source and tests. This is a local Node 24 / SQLite / vanilla JavaScript application with vendored Leaflet 1.9.4.
>
> Implemented scope: accounts, owned offers/requests, filters, approximate demo-area distance, maps, rule-based matching and exchange applications through acceptance, cancellation and completion. Real addresses, delivery scheduling, payments, chat, email verification/recovery and public hosting are outside scope.
>
> Run npm test if permitted and record the exact command, runtime and observed result. Optionally run npm run benchmark and explain its small in-memory fixture limits. Never claim a command or browser check ran if it did not.
>
> Review these risks:
> 1. Authorization on every exchange action, correct owner completion for both offers and requests, unknown-field/type rejection, full-quantity confirmation and stale revisions.
> 2. Competing accept operations, atomic reservation/competitor decline/history, cancellation reopening and terminal immutability. Check rollback tests instead of trusting button visibility.
> 3. Contact consent, ordinary-response privacy, accepted-only contact access, terminal clearing and frontend races after navigation, logout or a terminal response.
> 4. Distance boundaries and ordering before pagination; match material/kind/quantity/owner/transport rules; no reservation or quantity mutation from viewing matches.
> 5. Optional map imports and tile failure must not block listings. Check current-page markers, safe popup text, local dependency integrity, visible OSM attribution, image-only network opt-in and CSP/referrer behavior.
> 6. Phase 3 database compatibility, conservative seeding, source archive completeness, and exclusion of credentials, session data and database files.
> 7. Documentation, real prompt screenshots, multiple-model evidence, student reflection and public GitHub accessibility against the assignment.
>
> If you can run a real browser, follow testing.md and docs/phase-04-demo-walkthrough.md with two isolated sessions at desktop/mobile widths. Report actual browser/version and outcomes; otherwise keep these checks pending.
>
> Return prioritized findings with file/function, requirement, reproduction/evidence, user impact and a minimal fix. Distinguish confirmed defects, hypotheses and intentional scope limits. State exactly what you executed and what remains unverified.
>
> First report your findings without rewriting the project. Do not reset data, weaken tests/security, add dependencies, publish a service or change the architecture to silence errors. I will evaluate findings and select fixes. Do not give a blanket “ready to submit” verdict while evidence or browser checks are missing.

## Real review record

| Item | Student entry |
| --- | --- |
| Date and reviewed version/commit | Pending |
| Actual Copilot model label | Pending |
| Prompt/response screenshot filenames | Pending |
| Commands and results actually observed | Pending |
| Findings accepted and reasons | Pending |
| Findings rejected or unconfirmed and reasons | Pending |
| Files changed and corrective verification | Pending |
| Remaining assignment requirements | Pending |

Bring the real findings back for final correction and submission preparation. Agreement between models is useful feedback, not proof that a claim is correct.
