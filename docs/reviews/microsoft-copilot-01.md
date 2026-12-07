# Microsoft Copilot Review 01 — Supplied Report and Scope

**Recorded:** 6 December 2026 (America/New_York; the recording session was 7 December UTC).  
**Tool:** Microsoft Copilot website/app. **Mode:** Auto, as reported by the student. **Underlying model:** not confirmed.  
**Reviewed material:** the two DirtDrop Phase 5 v0.5.0 text attachments supplied for review. No reviewed Git commit was identified.

## Provenance

The student pasted Copilot's assessment, detailed findings and scope limitations into the project conversation. This document is a faithful summary with selected exact excerpts, **not a verbatim transcript**. The source report's personal OneDrive links are not reproduced. Screenshots of the actual prompts/responses and the visible Auto label still need to be added by the student.

The student subsequently reported the mode as “auto.” This confirms the reported mode label; it does not identify the underlying model. Two AI tools have now been used: ChatGPT for development and Microsoft Copilot for this review. The course's separate multiple-model requirement remains unconfirmed until model evidence establishes distinct models.

## What Copilot actually reviewed

Copilot reported reading the assignment, README excerpts, submission checklist, start guide, AGENTS instructions, project-plan content and the coverage index. It reported reading substantial portions of package.json, the CI workflow, src/auth.js, src/exchange-validation.js, src/exchanges.js, src/migrations/001_initial.sql, src/seed.js and src/server.js.

It explicitly could not fully read src/store.js, most frontend files, test/evidence contents or most supporting specifications. Its assessments of those unread documents were based largely on their existence and references elsewhere, not a complete independent inspection.

Exact scope excerpts from the supplied report:

> The attachments are much larger than the portion available in my context.

> I also did **not** run the application, execute tests, inspect GitHub, or verify browser behavior.

The reviewer did not report a confirmed, reproducible implementation bug. That observation is bounded by its partial access; it is not a finding that the application has no bugs.

## Findings supplied by Copilot

| Report item | What Copilot reported | Scope qualification |
| --- | --- | --- |
| 1. Prompt screenshots | Required screenshots were missing from the reviewed project package. | Confirmed for the supplied source snapshot; screenshots elsewhere were not inspected. |
| 2. Multiple models/tools | The README still described Copilot review/model evidence as pending. | The supplied report now demonstrates actual Microsoft Copilot review use. Distinct model identities still are not established. |
| 3. Reflection | README Section 5 contained unfinished questions. | Accurate for the reviewed snapshot. A later draft uses the student's own stated estimate and recorded decisions; student review remains required. |
| 4. Browser acceptance | The project browser checklist was still pending. | Accurate for recorded project evidence. B-01–B-16 are the project's checklist, not sixteen separately mandated instructor tests. |
| 5. Application screenshots | The reviewed screenshots folders lacked running-app captures. | Accurate for the supplied package. |
| 6. Public repository verification | Documents said publication/public access/CI were pending. | The conversation includes the student's upload report and a screenshot of a repository marked Public. Current remote completeness, access and CI remain unverified. |
| 7. AI model record | The README contained model-label/handoff language. | Record confirmed tool/mode separately from unconfirmed underlying model; do not guess a model name. |
| 8. Review incorporation | Findings and decisions had not been recorded. | Superseded by this actual report record and the updated review log. Student decisions remain distinct from assistant triage. |
| 9. Screenshot index | The evidence index was incomplete. | Still needs genuine filenames, outcomes and references. |
| 10. Node 24 | Older course environments might create setup friction. | A speculative environment concern; no instructor restriction or compatibility failure was supplied. |
| 11. Browser functionality | UI/mobile/keyboard workflows remained unverified. | Review source/Node evidence does not establish rendered-browser behavior. |

Copilot viewed documented planning, architecture, iteration, security controls and automation as strengths, while expressly limiting its conclusion to readable excerpts. No grading guarantee or software approval is recorded.

## Coordinator evaluation

The evidence gaps deserve action. However, the report reused status text from its input snapshot: the real review now exists, and repository upload is student-reported rather than known to be absent. Those status statements are updated in current documents without inventing independent verification.

The course permits manual and/or automated tests. The existing executed Node suite is valid testing evidence within its scope. Browser checks remain needed to substantiate this application's UI/workflow requirements and obtain genuine application screenshots; they should not be presented as sixteen additional instructor-imposed requirements.

The Node 24 requirement is consistent across package metadata, setup instructions and the recorded runtime. Keep it unless an actual course/environment constraint is identified. This report supplies no evidence requiring a runtime downgrade or broad code rewrite.

The two-file handoff solved the attachment-count constraint but failed to make all content readable to the reviewer. This is an actual context-engineering limitation. Subsequent review should use small, named source/specification sections, explicit reviewed/unreviewed lists and evidence-backed findings.

The proposed dispositions are recorded in [the review log](../review-log.md). They are assistant triage recommendations; the student's acceptance/rejection and reasoning must be recorded separately. Original work logs and test results remain historical evidence.
