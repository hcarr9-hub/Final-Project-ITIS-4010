# Copilot Review — Phase 3

Open the entire extracted project in VS Code and use Copilot chat. Capture the real model label, your prompt, its response and follow-up changes in screenshots. The text below is a prepared prompt, not evidence of an already completed Copilot interaction.

## Prompt to paste

> You are independently reviewing DirtDrop Phase 3 for an AI-assisted software engineering assessment. Inspect the actual repository before reaching a conclusion.
>
> Context:
> - This is a local academic Node.js 24 / SQLite / vanilla JavaScript web app.
> - Read README.md, AGENTS.md, requirements.md, architecture.md, security.md, docs/phase-03-implementation.md, testing.md and the actual source/tests.
> - Current scope: accounts, sessions, profile, owned listing creation/editing/withdrawal, public filtering and a personal listing dashboard.
> - Maps, matching, exchange APIs, contact sharing and deployment are future Phase 4 work. Do not mark those implemented merely because database tables exist.
> - Recorded development tests passed, but browser/UI verification was blocked. Do not claim to have run any command or browser check you did not perform.
>
> Tasks:
> 1. Run npm test if your environment permits and record the exact runtime, command and results. Otherwise state the blocker.
> 2. Find correctness, security, privacy, data-loss and frontend integration defects. Prioritize reproducible problems over style preferences.
> 3. Inspect owner authorization, public serializers, password/session handling, CSRF/Origin/Host checks, expiry, revision conflicts and safe seed/legacy-database behavior.
> 4. Inspect asynchronous frontend session responses, expired-login navigation, filter pagination, field errors, safe text rendering and static asset paths.
> 5. Follow the manual browser checklist at desktop and mobile widths if you can actually run a browser. Keep unrun checks marked pending.
> 6. Compare current behavior to the Phase 3 requirements table. Distinguish current defects from later-phase requirements.
> 7. Check documentation claims against source and evidence. Point out missing assignment evidence such as real screenshots, the student's reflection or the public repository.
>
> Output:
> - Findings ordered by severity, with file/function, requirement, reproduction or evidence, user impact and a minimal recommended fix.
> - Tests actually executed and exact results.
> - Browser checks actually performed and remaining gaps.
> - Whether this milestone is ready to proceed to Phase 4, with conditions. Do not declare the entire project submission-ready.
>
> First report findings without rewriting the project. I will evaluate them and select changes. Do not add dependencies, reset data, weaken security, publish a service or replace the architecture to make tests pass.

## Record the real review

| Item | Student entry |
| --- | --- |
| Date and project version/commit | Pending |
| Copilot model shown in the interface | Pending |
| Prompt and response screenshots | Pending |
| Commands actually executed | Pending |
| Findings accepted, with reasons | Pending |
| Findings rejected or unconfirmed, with reasons | Pending |
| Files changed and verification after fixes | Pending |

Bring Copilot's actual report back to the next development turn. Evaluate each claim against source and reproducible evidence; neither an AI's confidence nor agreement between models proves correctness.
