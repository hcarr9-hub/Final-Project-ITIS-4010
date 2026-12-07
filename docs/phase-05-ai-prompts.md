# Phase 5 — Prompt and Context Record

**Date:** 6 December 2026. This is a partial textual record, not a complete transcript or a substitute for screenshots of every actual prompt and interaction.

## Exact student instruction

> next part

The prior conversation provides the application idea, assessment requirements, earlier milestones and the student's intention to send completed phases to Copilot. That context made the short continuation actionable. This explanation is a summary, not an invented longer student prompt.

## Context and responsibilities — summary

The coordinator read the preserved Phase 4 source and project documents before extending the package. Work was divided into three bounded internal reviews: a specific declaration inconsistency, a dependency-free project checker, and an assignment/evidence audit. File ownership prevented overlapping edits. The coordinator integrated the reviewed changes, prepared CI/publication instructions, ran final checks and packaged the result.

The instructions required actual reproduction before changing business behavior, minimal corrections, preservation of existing data and honest separation of automated results from browser/student evidence. These were ChatGPT task roles, not proof of another AI model or completed Copilot use.

## Exact internal correction instruction

> Proceed with the minimal src/validation.js + src/store.js fix you described. Require explicit boolean true when an offer's normalized material or condition notes change; preserve declaration_at for unrelated edits and normalized no-ops. Keep quantity/title edits and request behavior compatible. Save the current failing regression output to docs/evidence/phase-05-declaration-before.txt before fixing, then run the focused file and save after output to phase-05-declaration-after.txt. Report exact changes and counts; root will run the final combined suite and update docs. No browser work or unrelated edits.

The reviewer had reproduced three failures. The correction produced seven passing targeted tests. See the [work log](phase-05-worklog.md), [before output](evidence/phase-05-declaration-before.txt) and [after output](evidence/phase-05-declaration-after.txt). This is an assistant-to-agent instruction and finding, not a student-authored prompt or Copilot verdict.

## Review decisions — summary

- A material/condition change must not inherit an earlier affirmation silently.
- A title, quantity or other unrelated edit must not make the declaration timestamp newer.
- Trimming-only normalized no-ops do not change consent, revision or application history.
- Packaging must omit runtime/private data and reject unsafe references without scanning an enclosing unrelated repository.
- A project-integrity pass cannot certify real screenshots, model use, personal reflection or public access.
- Public source publication and remote CI remain pending without an authenticated GitHub connection.

## Evidence to retain

Capture the actual ChatGPT request/response and earlier phase interactions, the actual second model/tool label, the prompt you really send, its findings, your decisions and corrective follow-ups. Use the [prepared Copilot prompt](copilot-review-phase-05.md) and [review log](review-log.md).

The prepared prompt does not establish that it was used. No test output, screenshot, browser action, personal experience or external approval should be invented. When earlier interactions cannot be recovered, disclose the evidence gap honestly.
