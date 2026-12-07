# Phase 2 — Decisions and Requirements Addendum

**Status:** Proposed clarifications for review, not retroactive student approval.  
**Date:** 6 December 2026.  
The original [planning](../planning.md) and [requirements](../requirements.md) files are included unchanged. Use them together with this addendum when reviewing or implementing the next phase. Record accepted/rejected changes in the real AI workflow log after student/Copilot review.

## Decisions made concrete

| ID | Requirement / issue | Phase 2 decision and rationale | Consequence to verify |
| --- | --- | --- | --- |
| D2-01 | FR-04, FR-08–FR-09: editing can leave stale applications. | Keep a listing terms revision. On a substantive edit, increment it and decline pending applications in the same transaction. Applications retain their agreed snapshot/revision. | Old applications cannot be accepted after quantity, material, condition, area or transport changes. |
| D2-02 | FR-03, FR-12: declarations covered offers but not providers answering a request. | Require 3–500-character condition notes and an affirmative material declaration on both supply paths. | Missing/negative declarations block an offer or provider application. This extends explicit acceptance coverage. |
| D2-03 | FR-02, FR-12: profile preference and consent could be confused. | The preference only asks each time or prefills account email. Both exchange participants always affirm consent separately. Capture contact snapshots; clear them on terminal states. | Profile updates never silently change accepted contacts; no public/pending disclosure. |
| D2-04 | FR-07–FR-10: “double reservation” could imply shared inventory. | Reservation is per target listing. Suggestion links do not bind inventory. Targeting an offer takes the whole offer; targeting a request supplies the whole request. | Other postings stay unchanged; UI explains that the user must manage duplicate physical material. |
| D2-05 | FR-05, FR-08: compatible transport needs an actual choice. | Pickup includes Pickup/Either; Delivery includes Delivery/Either; Any includes all. An application chooses one concrete compatible mode. | Regression tests replace v0.1's exact transport filtering; owner sees the applicant's proposed mode before accepting. |
| D2-06 | FR-06, FR-13: legacy “North district” has no known coordinates or owner. | Use five explicitly synthetic supported demo areas. Initialize a new versioned DB; preserve the old DB without publishing or assigning old anonymous rows. | Fresh setup is reproducible; old data is unchanged; maps make no real-address claims. |
| D2-07 | FR-09–FR-12: state and privacy rules need executable boundaries. | Owner accepts/declines/completes; applicant cancels pending; either cancels accepted. Contact-only endpoint checks participation/current accepted state. Non-open original listings are owner-only, with snapshots for applicants. | Direct API permission tests, two competing accept operations, terminal contact clearing, and history access. |
| D2-08 | NFR-07–NFR-08: preserve a feasible technology scope. | Retain plain frontend and Node/SQLite. Use password hashing/session controls from security.md; vendor Leaflet 1.9.4. No public deployment, email delivery/recovery, or commercial services. | Record the exact runtime; review custom auth carefully; no unsupported “production ready” claim. |
| D2-09 | FR-05–FR-06, FR-14: first-page data and maps can mislead. | Default 20/max 50 result pages with totals; map shows the same page. Online tiles load only after a user action, with attribution/provider notice and a list fallback. | No hidden truncation, overlapping markers handled, pagination preserved, unavailable tiles do not block exchanges. |

These decisions elaborate a draft specification. D2-01 and D2-02 add missing business rules; D2-03, D2-05, D2-06 and D2-09 choose specific behavior that was previously open. They are visible here so the student can explain and evaluate the choices. The user has not supplied Copilot findings, so none are recorded as accepted or resolved.

## Deliberately rejected approaches

- Assigning all anonymous posts to the first registered account: there is no evidence of ownership.
- Hiding owner-only buttons without server checks: direct API calls would remain possible.
- Automatically reserving both a matched offer and request: Phase 1 explicitly makes suggestions independent and excludes partial inventory management.
- Automatically checking a contact-consent box from a profile preference: a default address is not consent to an individual exchange.
- Adopting a floating map-library version or broadening script permissions without evidence: it introduces avoidable integration uncertainty.
- Treating a generated mockup, planned test or earlier test report as proof of current working features.

These are design evaluations, not claims that any of these flawed approaches was deployed or that a bug was reproduced.

## Verification status

Phase 2 includes source inspection, technical-reference checks, internal ChatGPT review, document consistency checks and packaging validation. It does not include implementation, application tests, user testing, a Copilot review, a GitHub publication or screenshots of a running redesigned website. The existing starter's report of eight passing tests remains historical and was not rerun in this phase.
