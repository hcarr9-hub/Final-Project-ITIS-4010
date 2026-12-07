# DirtDrop — Phase 2 Review Packet

**Completed deliverable:** Architecture, interface/experience design, security design and coding-agent guidance.  
**Project state:** Design packet ready for review. Application implementation and final submission readiness are not complete.  
**Prepared:** 6 December 2026.

## What is included

| File | Purpose |
| --- | --- |
| [architecture.md](architecture.md) | Components, data model, API, location/matching rules, exchange transactions and non-destructive setup plan. |
| [design.md](design.md) | Page routes, layout, forms, two complete exchange workflows, errors and accessibility checks. |
| [security.md](security.md) | Authentication/session design, authorization, contact consent, input protections and demo limitations. |
| [AGENTS.md](AGENTS.md) | Project instructions for AI coding agents, including scope, evidence rules and verification workflow. |
| [docs/phase-02-decisions.md](docs/phase-02-decisions.md) | Explicit clarifications to the Phase 1 draft, with reasons and consequences. |
| [docs/traceability.md](docs/traceability.md) | All 14 functional and 8 non-functional requirements mapped to design and future checks. |
| [docs/copilot-review-phase-02.md](docs/copilot-review-phase-02.md) | Ready-to-use independent review prompt and finding format. |
| [docs/phase-02-worklog.md](docs/phase-02-worklog.md) | Actual work, internal review findings/corrections, evidence limitations and prompt records. |
| [docs/phase-02-ai-prompts.md](docs/phase-02-ai-prompts.md) | Actual user/delegation prompt text for this phase; supplements real screenshots. |
| [planning.md](planning.md), [requirements.md](requirements.md) | Unchanged Phase 1 copies supplied for convenient review context. |

## Add this packet to your project

1. Extract the ZIP and open your existing DirtDrop project folder in your editor.
2. Add the new architecture, design and security documents and the docs files. Read/merge AGENTS.md if you already have an agent instruction file; preserve your existing directions.
3. The included planning.md and requirements.md are unchanged originals. If you or Copilot edited your copies, keep those edits and compare them; do not overwrite them automatically.
4. Preserve your existing application code, README, screenshots and tests. This packet does not contain replacements for them.
5. Give Copilot the review prompt with the assignment, these documents and the current source code visible. If it cannot access a file, supply it instead of letting it infer its contents.
6. Record Copilot's actual model selection, screenshots of the prompts/replies, and your judgment on its findings. Keep real prompt screenshots in the repository's screenshots folder; a text log is supplementary.

## Decisions you should understand

- The frontend/Node/SQLite structure stays small and local. Authentication and ownership will be implemented next.
- An exchange reserves one entire target listing. Other listings are not automatically reduced or closed.
- Editing a listing invalidates pending applications so the old quantity/conditions cannot be accepted.
- Contact emails are revealed only to accepted participants after explicit consent, with later API access removed when the exchange ends.
- The map uses five clearly fictional supported areas for the academic demo. Real service coverage is not claimed.
- New database initialization preserves the old anonymous data rather than inventing owners or addresses.

Technical source links are included where they inform the designs. Internal document review found and corrected inconsistencies described in the worklog. Document integrity/consistency checks are separate from application tests; no application tests were rerun in this phase.

## Next phase

Phase 3 implements database initialization, authentication, listing ownership and the redesigned interface, with corresponding tests. Phase 4 adds exchange/location behavior. If Copilot identifies a genuine defect in this packet, record and resolve it before implementing the affected behavior. The student remains responsible for evaluating findings and checking the running application.

There is no public GitHub repository created by this phase and no finished-application screenshot included. The final assignment still requires the complete working code, actual verification results, evidence from more than one model/tool, a finished README/reflection and a publicly accessible repository URL.
