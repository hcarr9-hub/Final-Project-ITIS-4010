# Phase 3 — Accounts and Owned Listings

**Delivered:** 6 December 2026 · DirtDrop 0.3.0

This is a complete source snapshot for the third phase. It includes the earlier planning and design documents. Extract it into a **new folder** so your old project, database and screenshots remain available. If you already made local changes or collected evidence, compare and merge deliberately.

## 1. Start it

Use Node.js 24.x. Open a terminal in the DirtDrop folder containing package.json:

    node --version
    npm run seed
    npm start

Seeding is optional. It adds two fictional accounts and five posts only to an empty database. Run it before creating accounts if you want sample data. Open **http://localhost:3000** after the server starts. No package installation is necessary.

Create a sample account, or privately open data/demo-credentials.txt to use a generated demo account. Do not upload or screenshot that file. Registration is followed by a separate sign-in step. Use a 15–128-character test password that you do not use elsewhere.

The new default database is data/dirtdrop-v2.sqlite. Startup does not migrate, replace or reset the old data/dirtdrop.sqlite. Preserve your previous version separately.

## 2. Try this phase

1. Browse and filter the sample listings.
2. Register and sign in with a new sample account.
3. Publish one offer and one request using that same account.
4. Edit the offer; confirm the new terms appear.
5. Withdraw one of your posts; verify it leaves public browse and remains in your dashboard history.
6. Sign out; confirm posting and private dashboard actions ask for sign-in.
7. Follow the fuller manual checklist in [testing.md](testing.md), including a second account and mobile layout.

Browser execution could not be completed in the development environment. The source includes responsive and accessibility features, but they must be verified on your computer before being marked passed.

## 3. Run the automated checks

In another terminal in this folder:

    npm test

The recorded development result is **49 passed, 0 failed**. Your own run is separate evidence: capture the command, result and runtime version. Keep credentials and tokens out of screenshots.

## 4. Give Copilot a real review task

Open the entire project folder in VS Code. Read [docs/copilot-review-phase-03.md](docs/copilot-review-phase-03.md) and paste its prompt into Copilot. Let it inspect the files and tests, then evaluate its findings yourself. Record Copilot's actual model label and the prompts, responses, fixes and rerun results.

A review saying “looks good” is not sufficient evidence. Request file-specific issues, reproduction steps and requirement coverage. Keep unsupported findings marked unconfirmed. Do not claim Copilot ran commands unless it actually did.

## 5. Save assessment evidence

Capture real screenshots of this conversation and your previous planning/design prompts, the Copilot interaction, the running app and test results. Follow [screenshots/README.md](screenshots/README.md). This package supplies source and written records; it does not manufacture conversation screenshots.

## 6. Next development phase

Phase 4 is maps, distance/matching and exchange coordination: apply to a listing, accept or decline, reserve material, complete or cancel, and share contact details only after explicit consent. Those workflows are not implemented by this phase.

After that, finish end-to-end browser verification, the final reflection and README, collect all prompt/application screenshots and publish the complete project to a public GitHub repository. The assignment requires only that repository URL in the final submission field.
