# Iteration 01: Material listing foundation

## Objective
Build and test a small, runnable foundation for DirtDrop. Users can publish offers and requests, browse existing posts, and search or filter by material, post type, and transportation option.

## Technical decisions
- Use built-in Node.js HTTP and SQLite, with HTML/CSS/JavaScript for the UI. The npm registry could not be reached in the development environment. This is an initial decision, not a finalized stack requirement.
- Store material quantities in cubic yards, from 0.01 to 100,000. The maximum is a provisional guardrail rather than an industry standard.
- Use approximate text locations only; no geocoding or exact addresses. Demo districts are fictional.
- Keep the first release local and single-user, bound to 127.0.0.1. No production deployment or authenticated access.
- Render user text through DOM textContent and use parameterized SQL queries. These safeguards are not a complete security audit.
- The browse API returns the most recent 200 matching posts. Transport filtering is exact (Either is a separate selection); geographic proximity is not implemented.

## API

`GET /api/listings` accepts optional `kind`, `material`, `transport` and `q` parameters. Returns an array ordered newest first. Invalid filters return 400.

`POST /api/listings` accepts JSON with `kind` (offer or request), `material`, `quantity` (number), `title`, `area`, `transport`, and optional `description`. Returns the new record with HTTP 201; invalid fields return 400, unsupported content types return 415, and oversized request bodies return 413.

## Testing evidence
Executed `npm test` in Node.js 22.16.0: 8 tests passed, 0 failed. Tests cover offer/request creation, filtering, input validation, HTTP error handling, SQL-like input, sample data, database persistence, and static assets/security headers. During development the frontend and API quantity bounds were aligned after detecting a mismatch.

Browser smoke test was attempted using Chromium/Playwright, but navigation to localhost was blocked by an administrator restriction in the development environment. No browser workflow or screenshot is claimed as verified. Run the manual checks below on your machine and record actual results.

| ID | Manual browser check | Expected result |
|---|---|---|
| UI-01 | Open localhost:3000 | Five demo posts appear on a fresh database |
| UI-02 | Offer material, enter valid fields, publish | New offer appears |
| UI-03 | Request material, enter valid fields, publish | New request appears |
| UI-04 | Search and apply filters | Matching posts appear; clear resets filters |
| UI-05 | Search for a nonexistent title | Empty-state message appears |
| UI-06 | Refresh the page | Previously created posts remain |
| UI-07 | Submit missing fields or a negative quantity | Form prevents invalid submission |
| UI-08 | Narrow browser to phone width | No horizontal overflow, controls usable |
| UI-09 | Cancel post dialog | Dialog closes without creating a post |

## Next milestones (proposed)
1. Review code and test results with a second AI model/tool; finalize requirements and architecture before extending the stack.
2. Add user accounts and authenticated listing ownership; implement edit/delete with authorization tests.
3. Add exchange requests and status transitions, including prevention of duplicate reservations.
4. Add a map with privacy-preserving approximate locations and distance filters.
5. Complete accessibility, security and integration testing; document actual outcomes and finalize README and AI evidence.
