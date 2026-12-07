# Copilot Review — Phase 5

**Prepared prompt; no completed Copilot review is claimed.** Open the entire extracted DirtDrop project in VS Code. Choose a second model distinct from the ChatGPT model used for implementation, and record the exact visible model/tool labels. Save screenshots of the prompt you actually send, its response and every follow-up.

## Prompt to send

```text
You are independently reviewing my DirtDrop software engineering final project.
The project connects fictional providers and recipients of dirt/gravel and other
bulk material through owned listings and whole-quantity exchanges.

Read AGENTS.md, README.md, requirements.md, architecture.md, security.md,
docs/phase-04-implementation.md, docs/phase-05-worklog.md, testing.md and
docs/submission-audit.md before judging completeness. Inspect the actual source.
Older phase documents are preserved baselines; current claims must match code.

My goals:
1. Find reproducible correctness, privacy, authorization, usability or packaging
   defects. Prioritize user impact over stylistic preferences.
2. Check that declaration reaffirmation is enforced by the server when an
   offer's normalized material/condition changes, and unrelated edits preserve
   declaration_at. Verify rejected updates leave applications/events unchanged.
3. Review ownership, strict input validation, stale revisions, session/CSRF
   checks, one accepted exchange per listing, contact consent and terminal
   clearing, request-owner completion and cancellation/reapplication.
4. Run npm run check and npm test when execution is available. Report commands,
   runtime, exact results and limits. Never turn source inspection into a claim
   that a test or browser action ran. Do not rerun seeding on real user data.
5. Follow testing.md B-01–B-16 in a real local browser if you can. Otherwise
   identify precisely which checks I must perform. Check optional map failures,
   mobile layout, keyboard/focus behavior and both complete exchange workflows.
6. Audit the assignment evidence: six SDLC stages, all six README sections,
   actual second-model use, real screenshots of every prompt, personal reflection
   and a public GitHub URL. Placeholders are not completed evidence.

Do not replace the architecture or reset data to make a test pass. Do not weaken
security checks, fabricate screenshots/results or invent a personal reflection.
Keep runtime databases, generated credentials and tokens out of public files.

Return:
- The version/commit and model label you actually reviewed (or not confirmed).
- A table of findings: severity, file/function, requirement, reproduction,
  expected/actual behavior, evidence and smallest proposed correction.
- The actual test/browser results, with unrun checks marked pending.
- A separate list of assessment evidence still missing.
- A suggested verification step for each proposed fix.

Wait for me to evaluate the report before making broad changes. I will record
which findings I accept, reject or leave unconfirmed and why. Agreement with
another AI is not, by itself, evidence that the application is correct.
```

## Record the actual review

Use [review-log.md](review-log.md). If Copilot proposes a change, ask for the smallest correction with a regression that exercises the failure. Read the diff, run relevant checks, and keep the real failure/fix/retest evidence. Do not weaken a test solely to obtain a pass.

Use [browser-acceptance-results.md](browser-acceptance-results.md) for actual browser observations. The [reflection worksheet](engineering-reflection-worksheet.md) helps turn your decisions into the required personal account.

The text above is a prepared prompt. It becomes evidence of use only when you actually send it and retain the real interaction.
