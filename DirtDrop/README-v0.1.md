# DirtDrop

A local web application for offering and requesting surplus dirt, gravel, topsoil, sand, and clean fill. The first development iteration focuses on creating and browsing posts, rather than coordinating real deliveries.

## Run locally

Install Node.js **22.13 or later** (Node 22.16 was used for testing). Open a terminal in this folder and run:

```sh
npm start
```

Visit http://localhost:3000 in your browser. No npm installation or external services are required. SQLite data is created automatically in `data/dirtdrop.sqlite`. Five fictional sample posts are marked Demo. Stop the server with Ctrl+C. The database is not committed to Git.

Run the automated backend tests:

```sh
npm test
```

Node 22 may print an experimental SQLite warning. This is expected for that Node version. To start without demo posts, set the environment variable `DIRTDROP_DEMO=0` before first launch. The application listens only on the loopback interface. Do not expose this prototype publicly as a service.

## Architecture summary

- `public/`: HTML, CSS and browser JavaScript; communicates with the server through JSON HTTP requests.
- `src/server.js`: Node HTTP server, API routing, request limits, response headers, and static file serving.
- `src/store.js`: listing validation and SQLite persistence using parameterized queries.
- `tests/listings.test.js`: automated API and persistence tests using Node's built-in test runner.

The initial implementation has no third-party dependencies. The previously proposed React, Express, and PostgreSQL stack was not used because this environment could not reach the npm registry. This is a provisional technical decision to review before adding accounts or deploying a real marketplace.

## AI models and tools used

- ChatGPT (GPT-6.2): assisted with initial planning and generated the first implementation, backend tests, and documentation.
- Additional AI tools: not yet used in this delivered iteration. The student should use and document a second model/tool, such as Claude Code, for an independent review or a later implementation milestone.

## AI engineering analysis

This first iteration implemented a small vertical slice with database storage and an API. During implementation, the frontend's minimum quantity of 0.01 cubic yards was identified as inconsistent with the backend's original greater-than-zero validation. The validation and automated tests were aligned to 0.01. The package registry was unavailable, so the implementation uses built-in Node modules. All eight automated backend tests passed in the development environment; browser navigation was blocked by the environment, so end-to-end browser verification remains outstanding.

This section must be expanded with the student's own prompt screenshots, iterations, evaluation of AI output, and actual results from the rest of the project.

## Engineering reflection

To be completed by the student after reviewing the initial implementation, working with additional AI tools, and completing subsequent iterations. Do not claim work, tools, or test outcomes that did not occur.

## Supporting documentation and context files

- [Iteration 01 notes](iteration-01.md): scope, design decisions, API contract, limitations and test evidence.
- [Screenshots instructions](screenshots/README.md): organization for the required evidence.
- Add the project planning, requirements, architecture, security, AI agent context and testing documentation as the project progresses. Preserve any existing documents when merging this starter into the project folder.

## Current limitations

This is a local, single-user development prototype. It does not implement authentication, listing ownership, editing or deletion, exact/geographic matching, a map, exchange status management, or delivery coordination. Area is free text; users must avoid entering personal information. Material safety is not verified. No payment or public production deployment is included.
