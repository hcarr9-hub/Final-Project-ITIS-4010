# Publish DirtDrop and Submit the Repository Link

**Current status: the student reports uploading the project to [hcarr9-hub/Final-Project](https://github.com/hcarr9-hub/Final-Project), and an earlier screenshot showed its Public label. Current contents, signed-out accessibility and remote CI remain unverified.** Use that existing repository; the creation instructions below are for readers who do not yet have one. The current lookup could not retrieve the repository, which does not establish that it is missing or private.

The assessment requires a public **source repository**. Public web hosting is a separate task and is outside this local application's scope.

## 1. Finish and inspect the project

Extract the current package and open the DirtDrop folder containing package.json and README.md. Keep your own edits and screenshots if upgrading an existing repository. Do not publish only the ZIP: your instructor should see the source files directly.

Complete the [submission checklist](../SUBMISSION-CHECKLIST.md), [browser results](browser-acceptance-results.md), [independent review](review-log.md) and your README reflection. Collect the real prompt and application screenshots. Source can be published during development, but keep incomplete work marked pending until the evidence exists.

From the project folder run:

```sh
node --version
npm run check
npm test
```

The checker verifies required files, local document links, browser asset references, static routes and vendored Leaflet hashes. When this exact folder is a Git repository it also flags known private/runtime paths in the index. It does **not** scan arbitrary file contents, screenshot pixels or all Git history, and does not certify academic readiness. Inspect staged files and captures yourself.

Do not commit data/, generated demo credentials, .env files, databases or real private information. .gitignore helps prevent accidental additions; it cannot remove something already committed.

## 2. Create an empty public repository on GitHub

Sign in to your own GitHub account and create a repository, for example **dirtdrop**. Select **Public**. Because the project already contains a README and .gitignore, leave GitHub's initial-file options unchecked. Copy the HTTPS repository URL that GitHub displays.

If you already have a repository for this project, keep it and inspect its existing branch/remotes. Do not create a second history or force-push over your prior work.

GitHub's official [local-code publishing guide](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) describes initializing an existing project, adding a remote and pushing. It also links the GitHub Desktop alternative for a graphical workflow.

## 3. Commit the reviewed source

The following commands are for a **new extracted project that is not already a Git repository**. Run them from the DirtDrop folder:

```sh
git init -b main
git add .
git status --short
git diff --cached --stat
npm run check
```

Inspect the staged filenames and diff. The checker should now assess this repository's tracked/indexed paths. If it reports private data, stop and remove that item from the index before committing; preserve the local file if you need it. Inspect screenshots for private content too.

Commit after inspection:

```sh
git commit -m "Prepare DirtDrop application and project evidence"
```

If Git asks for your name/email, configure your own commit identity using your GitHub account's preferred or private noreply email. Do not paste an assistant's or a fabricated identity. GitHub documents [commit email settings](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address).

## 4. Push and inspect the result

Replace **YOUR-USERNAME** and the repository name below with the exact values from the repository you created. If an origin remote already exists, inspect it before changing anything.

```sh
git remote add origin https://github.com/YOUR-USERNAME/dirtdrop.git
git push -u origin main
```

Use your Git client's normal secure GitHub sign-in flow. Do not put a token in source files, chat or screenshots. A push rejection is a reason to inspect the remote history, not to force-push automatically.

Open the repository and confirm these are visible at its root:

- README.md and package.json.
- src/, public/ and tests/.
- scripts/, docs/ and screenshots/ with your actual captures.
- Planning, requirements, architecture, design, security and AGENTS.md.
- .github/workflows/ci.yml, .gitignore and .nvmrc.
- THIRD_PARTY_NOTICES.md and the complete local Leaflet assets/license.

Under **Actions**, open the **Project checks** run for the commit you pushed. The workflow runs npm run check and npm test on the Node version in .nvmrc. It has read-only repository contents permission, does not seed data or deploy a server, and needs no npm dependency installation. A locally passing suite is not proof that a remote workflow has run; record the actual outcome after it does.

## 5. Verify the exact submission

Clone the published repository into a separate new folder, open that folder and run the documented setup/checks. Use fictional data. Save the actual command results and the commit identifier:

```sh
git rev-parse HEAD
npm run check
npm test
npm run seed
npm start
```

Use seed only on this fresh copy if you want the demo accounts. Follow the browser checks against the published version and record any corrections. If you fix something, commit/push it and verify the new final commit rather than submitting evidence for an older revision.

Open the repository URL in a signed-out/private browser session. Confirm that the source, README, documentation and screenshots are readable without authentication. Record the exact URL in [SUBMISSION-CHECKLIST.md](../SUBMISSION-CHECKLIST.md), update the evidence statuses, and commit those final records.

Paste **only the public GitHub repository URL** into the assignment submission field.

## Workflow provenance and limits

The workflow pins official action commits rather than movable version tags:

| Action | Pinned version and verified source |
| --- | --- |
| actions/checkout | [v7.0.1 release](https://github.com/actions/checkout/releases/tag/v7.0.1), [commit 3d3c42e5aac5ba805825da76410c181273ba90b1](https://github.com/actions/checkout/commit/3d3c42e5aac5ba805825da76410c181273ba90b1) |
| actions/setup-node | [v6.4.0 release](https://github.com/actions/setup-node/releases/tag/v6.4.0), [commit 48b55a011bda9f5d6aeb4c2d9c7362e8dae4041e](https://github.com/actions/setup-node/commit/48b55a011bda9f5d6aeb4c2d9c7362e8dae4041e) |

These sources were checked during Phase 5. The workflow is prepared but has not executed remotely in the available project record. Review future dependency/action updates intentionally and rerun checks; pinning is not a guarantee of correctness or permanent security.
