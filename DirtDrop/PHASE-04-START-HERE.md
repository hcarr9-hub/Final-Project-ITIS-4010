# Phase 4 — Maps, Matching and Exchanges

**DirtDrop 0.4.0 · 6 December 2026**

This archive contains the complete application and all earlier project documents. It is a new snapshot; keep your earlier folder and actual screenshots.

## Start a fresh demo

Use Node.js 24.x. In VS Code, open the extracted DirtDrop folder containing package.json and run:

    npm run seed
    npm start

Then open **http://localhost:3000**. No package installation is needed. The optional seed step creates five posts and two fictional accounts. Their generated passwords are in data/demo-credentials.txt on your computer. Keep passwords and that file private.

You can also skip seeding and register your own sample account. Registration is followed by sign-in. Use a unique test password of 15–128 characters.

## Continue with your Phase 3 accounts

Stop the old server. Copy its data folder into the new project before starting the new server, preserving the original as a backup. The database path and recognized schema are unchanged. Do not copy an actively written database or overwrite the original folder.

Do not expect seeding to reset existing data. An existing seed marker is a no-op; nonempty unseeded data is refused. The older anonymous v0.1 database is not imported.

## What to try first

1. Browse posts, select an origin area and a radius, and compare approximate distances.
2. Open a map area marker. Street-map images are optional; use Load online map only if desired.
3. Use two isolated browser sessions to run the offer exchange from application to completion.
4. Run the request exchange with the opposite provider/recipient roles.
5. Try cancellation and confirm that the accepted listing reopens.
6. Run the automated suite and the manual checklist.

The detailed [two-account walkthrough](docs/phase-04-demo-walkthrough.md) tells you exactly which sample listing to use and what each role does.

## Verification

    npm test
    npm run benchmark

Recorded final suite: **87 passed, 0 failed**. The separate 100-listing benchmark met its local timing target. See [testing.md](testing.md) for evidence and limits.

Browser execution remains pending. No actual UI, mobile-layout or keyboard pass is claimed. Run the checklist on your computer and record what happens.

## Your Copilot handoff

Open the entire project folder in VS Code, then use [docs/copilot-review-phase-04.md](docs/copilot-review-phase-04.md). Record the actual selected model, prompts, findings, your decisions and any corrective tests. Bring its report back for the next phase.

Your assignment needs real screenshots of every AI interaction, including planning, plus application screenshots. The [screenshots guide](screenshots/README.md) supplies names and an index; these are capture instructions, not fabricated evidence.

## Remaining final work

The next phase is final verification and submission preparation: resolve actual review findings, finish browser acceptance and screenshots, write your personal engineering reflection, check the README and publish the complete source in a public GitHub repository. The running application remains a local academic demo.
