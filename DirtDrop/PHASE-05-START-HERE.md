# DirtDrop — Phase 5: Final Review and Submission Preparation

**Version 0.5.0 · 6 December 2026**

This is the complete current project, including earlier implementation and documentation. Extract it into a new folder. You do not need to combine all the phase ZIPs.

## What this phase adds

- A server-side correction: changing an offer's material or condition requires a fresh explicit declaration. Unrelated edits preserve the original declaration time.
- Seven focused declaration regressions, with genuine failing-before and passing-after records.
- A dependency-free project checker and safe file manifest for packaging.
- A GitHub Actions workflow that runs the project checker and automated tests after publication.
- A requirement-by-requirement submission audit, review log, browser-results form, reflection worksheet and publishing guide.

The current automated result is in [testing.md](testing.md). **Browser acceptance, real prompt/application screenshots, a completed second-model review, your personal reflection and public repository access remain pending.** A working source package alone does not complete the assessment.

## 1. Open and run this version

Install Node.js 24.x; the recorded version is in [.nvmrc](.nvmrc). Open the extracted DirtDrop folder in VS Code. In its terminal run:

```sh
npm run check
npm test
```

To start with fictional sample posts and two demo accounts, seed an empty database before creating users:

```sh
npm run seed
npm start
```

Open **http://localhost:3000**. No npm install is needed. The optional seed creates random passwords in the local private file data/demo-credentials.txt. Do not publish or screenshot that file. You can skip seeding, register your own fictional account and sign in instead.

### Keeping your existing accounts and listings

Stop your old server first. Keep the old project as a backup, then copy its data folder into this project's folder before starting the new server. Phases 3–5 use the same recognized database schema and data/dirtdrop-v2.sqlite path. Do not copy a live database or replace an existing destination database blindly. Seed is not a reset command.

If you already maintain a Git repository or have your own source edits, merge the Phase 5 changes deliberately. Preserve your .git directory, evidence and personal reflection. The [Phase 5 change record](docs/phase-05-worklog.md) describes this milestone; older documents remain as historical evidence.

## 2. Give Copilot the whole project

Use [docs/copilot-review-phase-05.md](docs/copilot-review-phase-05.md). Select and record a model different from the ChatGPT model used here, as the assignment requires multiple models and tools. Capture the actual model label, prompt, response and follow-up interactions.

Ask for reproducible findings and actual test results. An AI saying “looks good” is not sufficient verification. Record each accepted, rejected or unconfirmed finding in [docs/review-log.md](docs/review-log.md), along with your reasoning and retest.

## 3. Verify the website in your browser

Follow the B-01–B-16 checklist in [testing.md](testing.md) and the [two-account walkthrough](docs/phase-04-demo-walkthrough.md). Enter actual results in [docs/browser-acceptance-results.md](docs/browser-acceptance-results.md). Capture both complete exchange workflows, mobile/keyboard behavior and map success/failure using fictional data.

The supplied automated checks exercise the server, domain rules and selected browser-module logic. They do not establish rendered-browser acceptance. No screenshot or browser pass has been manufactured.

## 4. Finish your assessment evidence

Use [SUBMISSION-CHECKLIST.md](SUBMISSION-CHECKLIST.md) and the detailed [submission audit](docs/submission-audit.md). Add real captures of **all** AI prompts and interactions, including planning, to the relevant screenshots folders. Complete [your reflection worksheet](docs/engineering-reflection-worksheet.md), then write README Section 5 in your own words.

If an old interaction is unavailable, disclose the gap. Do not recreate a screenshot and label it as historical evidence. The partial text prompt records support the history but do not replace the required screenshots.

## 5. Publish the source and verify access

Follow [docs/github-submission.md](docs/github-submission.md). Upload the extracted project contents, including the source, tests, local map assets, documentation, screenshots and workflow. Keep private local data out of Git.

After publishing, inspect the GitHub Actions result and test a clean clone of the final commit. Open the repository while signed out and confirm the files are accessible. Submit **only the public GitHub repository URL** in the assignment field.

A source repository does not need a publicly hosted running server for this assignment. The application is intended to run locally.
