# Phase 5 — Final Review and Submission Preparation

**Date:** 6 December 2026 · **Version:** 0.5.0

## Scope and control

The student's continuation instruction was “next part.” Prior context established DirtDrop, phased delivery and the student's plan to have Copilot independently review each completed package. This phase completes bounded review/corrections and submission preparation. It does not claim that an absent Copilot report, personal reflection, browser observation or repository publication has occurred.

The coordinator preserved Phase 4 separately and copied its README/testing reports to README-v0.4.md and testing-v0.4.md. Three internal review roles worked on isolated responsibilities: declaration correctness, packaging checks, and assignment evidence. The coordinator reviewed the changes and owns integration, documentation, CI preparation and final packaging. Internal roles are not evidence of another independent AI model.

## Observed defect and correction

### Offer declaration reaffirmation

The browser form already unchecked the declaration when the user changed material or condition notes. The server merged an omitted material_declared field with the old saved truth value, allowing a direct PATCH to bypass that fresh affirmation. The store also updated declaration_at for unrelated edits, implying a newer statement than the user had made.

A focused seven-test file reproduced **three failures**: omitted affirmation on material change, omitted affirmation on condition change, and an unrelated edit advancing the timestamp. Four other boundary tests already passed. The actual [before transcript](evidence/phase-05-declaration-before.txt) records 4 passed, 3 failed, duration 190.790733 ms.

The smallest correction changes two modules:

- src/validation.js validates/normalizes the merged listing and then requires explicit input.material_declared === true if an offer's normalized material or condition differs.
- src/store.js updates declaration_at only for such an affirmed change. Unrelated edits retain its old value; normalized no-ops make no changes.

Rejected updates preserve the listing, pending application, contacts, immutable snapshot and events. Valid substantive changes keep the existing revision increment and pending-application invalidation. Requests retain null provider-declaration fields. No schema change, database reset, UI change or dependency was needed.

The [after transcript](evidence/phase-05-declaration-after.txt) records **7 passed, 0 failed**, duration 209.206792 ms. Both targeted runs used:

```sh
node --test --test-reporter=tap tests/declaration-reaffirmation.test.js
```

This was an **assistant-discovered frontend/backend inconsistency**. Earlier specifications required supplier affirmation but did not explicitly define re-affirmation timing. The Phase 5 rule clarifies that ambiguity. It is not described as a student or Copilot discovery.

## Project checks and packaging

scripts/check-project.mjs uses Node built-ins. It verifies required files, local Markdown targets, literal browser module/asset references, server static routes and all nine vendored Leaflet file hashes. It enumerates regular export files while omitting runtime data, dependencies, credentials and common private/generated artifacts. It rejects exported symlinks and traversals.

Git indexed-path inspection is performed only when this exact project folder is the Git top-level. An enclosing workspace is not treated as the student's repository. The checker does not scan arbitrary file contents, screenshots, secrets in history, remote URLs or Markdown anchors. It explicitly leaves academic readiness unassessed.

Five focused tests cover path containment, outward symlinks, excluded runtime directories, enclosing-repository boundaries and tracked private paths versus legitimate synthetic test fixtures. The full-suite result belongs in [testing.md](../testing.md); do not add targeted and full-suite counts together.

.gitattributes preserves vendored file bytes and uses LF for first-party text files. The workflow uses read-only permissions and pinned official checkout/setup-node commits; references are in [the publication guide](github-submission.md). No dependency install, seeding or deployment is part of CI. A prepared workflow is not a remotely executed pass.

## Assessment audit and evidence

The [submission audit](submission-audit.md) maps all six SDLC areas and README sections to actual files. The [reflection worksheet](engineering-reflection-worksheet.md), [review log](review-log.md) and [browser record](browser-acceptance-results.md) help the student supply their own evaluation. They are clearly uncompleted forms.

All real prompt and application screenshots remain outstanding. Textual logs and test transcripts cannot substitute for them. The known browser access boundary was respected; no browser workaround or manufactured image was used. No new Copilot findings have been supplied. GitHub authentication was unavailable, so no repository or remote workflow run was claimed.

## Verification record

The final integrated suite ran with npm test -- --test-reporter=tap: **99 passed, 0 failed**, zero cancelled/skipped/todo, **55,531.705929 ms** on Node v24.22.3 / npm 11.19.1. No application, checker or automated-suite source changed afterward.

The fresh-copy check initially failed because the assistant's temporary driver used origin_area instead of the documented origin_area_id query field. The [observed failure](evidence/phase-05-clean-copy-initial-failure.txt) was preserved. Source inspection identified the harness mistake; correcting the driver produced the [successful clean-copy check](evidence/phase-05-clean-copy-check.txt). The application validation rule was retained. This demonstrates that test drivers also need review; it is not attributed to the student or presented as an application defect.

[The final project-check output](evidence/phase-05-project-check.txt) records current file/reference/vendor integrity. Git tracking remained unassessed because this folder was not a standalone readable repository; remote CI/public access and browser acceptance remain pending.

See [testing.md](../testing.md) and its linked current transcripts for the final integrated suite, project integrity, extracted-package checks and exact limitations. Phase 4's benchmark and database-upgrade measurements are preserved historical results rather than relabeled Phase 5 runs.

The first-party [source change record](evidence/phase-05-source-changes.diff) compares Phase 5 against the preserved Phase 4 source. Historical documents remain available alongside the updated current README/testing report.

## Remaining student work

1. Complete and evaluate the real second-model/Copilot review.
2. Run and record the browser acceptance checks and any fixes.
3. Capture every real AI interaction and running-application screenshots.
4. Write the personal reflection and update the README evidence records.
5. Publish, verify a clean clone/CI/public access, and submit the exact repository URL.
