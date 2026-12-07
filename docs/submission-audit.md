# DirtDrop — Submission Evidence Audit

**Audit updated:** 6 December 2026, America/New_York · **Milestone:** Phase 5 follow-up after the student supplied Microsoft Copilot feedback

**Status: needs student evidence before final submission.** The project contains implementation, specifications, regression tests and recorded engineering iterations. A real partial Microsoft Copilot review is now recorded and the student reports uploading the repository. Required screenshots, distinct model identities, finalized personal evaluation, browser acceptance and current remote verification are not yet established.

This is an audit of the supplied files, not a new test run. Read [testing.md](../testing.md) for the current release result. The preserved [Phase 4 transcript](evidence/phase-04-test-output.txt) records **87 passed, 0 failed** on Node 24.22.3; that result applies to the Phase 4 revision. It must not be relabeled as a test run of later changes.

## Status definitions

- **Implemented:** the document or feature is present; this does not establish every acceptance criterion.
- **Verified:** an identified, executed check supports the stated result within its recorded scope.
- **Needs student evidence:** the required personal work, observation or external record has not been supplied.

## Assignment requirements and evidence

| Requirement | Available evidence | Status and remaining work |
| --- | --- | --- |
| Planning: purpose, scope, constraints and development plan | [planning.md](../planning.md) | **Implemented.** Preserved Phase 1 draft; capture original planning prompts and record actual scope decisions. No student or Copilot approval is inferred. |
| Requirements: functional/nonfunctional requirements, personas and user stories | [requirements.md](../requirements.md), [traceability.md](traceability.md) | **Implemented.** Personas are explicitly fictional. Planned acceptance targets are not passing results. |
| System and UI design; explained decisions | [architecture.md](../architecture.md), [design.md](../design.md), [security.md](../security.md), [Phase 2 decisions](phase-02-decisions.md) | **Implemented.** Historical design baselines point to current implementation/results. Actual usability and accessibility observations remain pending. |
| Functional application and iterative implementation | [Phase 3 implementation](phase-03-implementation.md), [Phase 4 implementation](phase-04-implementation.md), source and tests | **Implemented; verified in part.** Accounts, owned listings, filters, matching and exchange lifecycles have recorded domain/API coverage. Full rendered workflows need browser acceptance. |
| Testing strategy, meaningful tests, actual results | [testing.md](../testing.md), [Phase 4 evidence](phase-04-worklog.md#actual-verification-record) | **Verified within recorded scopes.** Automated regressions, independent SQLite connection races, compatibility and HTTP checks are documented. Browser checklist B-01–B-16 needs actual outcomes. |
| Professional documentation and AI context | [README.md](../README.md), [AGENTS.md](../AGENTS.md), supporting documents | **Implemented.** All six required README headings exist; incomplete personal/evidence sections are identified below. |
| More than one AI model and tool with intentional roles | [README model/tool record](../README.md#3-ai-models-and-tools-used), [prepared Copilot review](copilot-review-phase-05.md) | **Partly evidenced.** ChatGPT and Microsoft Copilot have both been used. [The supplied review](reviews/microsoft-copilot-01.md) is partial/static. The student reports Copilot Auto mode; its underlying model and distinct-model use remain unconfirmed. Model/mode screenshots are still needed. |
| Screenshots of all prompts and interactions, including planning | [screenshots guide](../screenshots/README.md), partial phase prompt records | **Needs student evidence.** The screenshots folders contain a guide and placeholders, with no real conversation captures. Text records and prepared prompts do not satisfy this requirement. |
| Completed application screenshots | [demo walkthrough](phase-04-demo-walkthrough.md), screenshots/07-final-application/ | **Needs student evidence.** No real running-application captures or browser results are supplied. A mockup is design evidence only. |
| Useful AI results, mistakes, corrections and critical evaluation | [Phase 3 work log](phase-03-worklog.md), [Phase 4 work log](phase-04-worklog.md), [Phase 5 work log](phase-05-worklog.md) | **Implemented; needs student evidence.** Actual AI-generated defects and corrections are documented. The student's own inspection, acceptance/rejection and reasoning must be recorded separately. |
| Public GitHub repository with complete code/assets/docs | Local project package and [README](../README.md) | **Student-reported publication.** The visible repository URL is now recorded in the [checklist](../SUBMISSION-CHECKLIST.md); a screenshot showed Public and the student reports upload. Current file completeness, signed-out access, clean-clone behavior and CI remain unverified. A failed lookup is not proof of an absent/private repository. |

The performance evidence is a local 100-listing, in-memory SQLite fixture with 20 filtered HTTP requests. It supports that documented exercise, not browser speed or production capacity. Map data and loader tests use stubs; they do not execute real Leaflet, tiles, focus behavior or rendering. These boundaries are recorded in [testing.md](../testing.md).

## Required README sections

| Required section | Current completion |
| --- | --- |
| 1. Project Overview | Present: purpose, features, local setup and scope. |
| 2. Architecture Summary | Present: technologies, component responsibilities and important decisions. |
| 3. AI Models and Tools Used | Updated with actual Microsoft Copilot use and reported Auto mode. Distinct-model identity and genuine screenshots remain unconfirmed. |
| 4. AI Engineering Analysis | Updated with the actual partial review, assistant triage and the observed attachment/context limit. The student's decisions still need explicit evaluation. |
| 5. Engineering Reflection | Student-informed draft now supplied in README Section 5 and [the draft file](student-reflection-draft.md). Student review/rewriting and finalization remain pending. |
| 6. Supporting Documentation and Context Files | Present: links to specifications, agent context, implementation, tests, work logs and screenshot instructions. |

## Exact remaining submission work

1. **Complete model and review evidence.** The real Microsoft Copilot report is now recorded, with Auto mode and explicit context limits. Save the actual prompt/response and mode-label screenshots. Establish use of a distinct named model, rather than inferring one from Auto. Evaluate the [triaged findings](review-log.md), record your own decisions, and use small source/specification sections for any follow-up review.
2. **Run browser acceptance.** Follow B-01–B-16 in [testing.md](../testing.md) and the [two-account walkthrough](phase-04-demo-walkthrough.md). Record version/commit, browser/version, operating system, steps, expected/actual result, pass/fail and evidence. The assignment permits manual and/or automated tests; these sixteen checks are the project's own acceptance plan, not sixteen additional instructor-mandated tests. Include both offer and request completion, cancellation, privacy transitions, map loading/failure, desktop/360 px, keyboard and 200% zoom. Fix confirmed defects and record retests. Automated work in this environment did not perform these checks; the known browser access boundary was respected.
3. **Collect all genuine screenshots.** Capture the actual prompts and interactions from every phase, including planning, independent review and corrections. Use ordered continuation images for long text, keep model labels readable and complete the screenshot index. Add real application captures. If an earlier interaction is unavailable, disclose the gap; do not recreate it as purported evidence. Use fictional data and exclude credentials, tokens and private contact details.
4. **Write the personal reflection and decision record.** Complete the [worksheet](engineering-reflection-worksheet.md), then review and finalize the student-informed draft in README Section 5. The stated months-without-AI comparison remains a personal estimate, not a measured result. Distinguish reading a result from personally running or reproducing it. Reference real screenshots, findings and changes.
5. **Verify the reported public repository and final contents.** Include all source, required assets, tests, documentation and completed screenshots. Exclude databases, generated credentials and secrets. Run documented setup/tests from a clean checkout of the final commit and record the outcome. Open the repository while signed out to confirm public access and inspect its files. Record its exact URL; submit that GitHub repository link in the assignment field.

Do not mark an item complete until its evidence exists. Update this audit and the README submission status after the real results are added; preserve historical phase reports and their original limits.
