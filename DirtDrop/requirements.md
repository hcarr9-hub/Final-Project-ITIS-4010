# DirtDrop — Software Requirements

**Phase:** 01 — Planning and requirements  
**Version:** 1.0 draft for student approval and independent AI review  
**Companion document:** [Project plan](planning.md)

## 1. Product boundaries and terminology

DirtDrop connects providers of surplus dirt and related landscaping materials with recipients who need them. An **offer** advertises available material; a **request** advertises needed material. A listing is either an offer or a request. An **exchange application** is a user's proposal to fulfill another user's listing; it is separate from a material-request listing. A **match** is a suggestion, not an agreement or reservation.

All requirements below are proposed MVP requirements unless explicitly deferred. A requirement is not a claim that the feature has already been implemented or tested. The application is intended for local academic demonstration, using fictional users and sample data, not for live commercial operations.

## 2. User personas

These are fictional design personas, not results of user interviews or actual customer research.

| Persona | Background and goals | Needs and frustrations |
| --- | --- | --- |
| Alex Morgan — Provider | 39, small excavation contractor. Has leftover fill after grading jobs and wants to locate recipients. | Fast posting, quantity and location controls, clear pickup/delivery expectations; dislikes wasted calls and uncertain arrangements. |
| Jordan Ellis — Recipient | 29, homeowner working on a yard improvement project. Wants gravel or soil without purchasing unnecessary new material. | Simple filtering, understandable material descriptions, reasonable travel distance, and clear exchange status; concerned about poor-quality material and privacy. |
| Casey Rivera — Dual-role user | 34, independent landscaper. Sometimes has leftover material and sometimes needs more for another job. | One account that supports both roles, compatible match suggestions, and a dashboard for tracking multiple postings. |

## 3. Functional requirements and acceptance criteria

The IDs below should be preserved in architecture, implementation tasks, tests and the final README or test report. All acceptance checks are future verification targets.

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| FR-01 | Register, sign in and sign out. | A new user can register with a unique email and password; duplicate emails and invalid credentials are rejected; sign-out invalidates the session; a signed-out user cannot perform protected actions. |
| FR-02 | Manage one account with both provider and recipient capabilities. | An authenticated user can update their display name and contact-sharing preference and create both an offer and a request without registering a second account. |
| FR-03 | Publish material offers and requests. | A signed-in user can create either listing type with title, material, quantity, supported approximate area, transport option and any required condition declaration; a valid listing appears in browse; invalid or missing fields are rejected on the server. |
| FR-04 | View and manage owned listings. | A user can open listing details and edit or withdraw their own open listing; another user cannot change it even by direct API request. Reserved listings cannot be edited or withdrawn until the exchange is resolved. |
| FR-05 | Search and filter listings. | Visitors can search available listings by keyword, listing type, material, quantity range and compatible transport option. Combined filters return only matching open listings. Clear resets filters; no results produces an empty state. |
| FR-06 | Display approximate locations and distance. | Open listings with supported locations display at area centroids on an interactive map; selecting a marker reveals its listing. A radius filter includes only listings within the selected straight-line distance of a chosen supported area. No exact home or work address is required or shown. |
| FR-07 | Suggest compatible offers and requests. | An authenticated user sees eligible opposite-type, same-material listings from other users that satisfy the matching rules in Section 5; incompatible or reserved listings are excluded. Suggestions do not create reservations or applications. |
| FR-08 | Submit and manage exchange applications. | A signed-in non-owner can apply to an open listing and confirm its full listed quantity. The applicant and owner see the pending application. A second pending application from the same account to the same listing is rejected. |
| FR-09 | Accept, decline or cancel applications. | The owner can accept or decline pending applications, while the applicant can cancel their pending application. Acceptance reserves the listing atomically and declines all other pending applications. Competing acceptance attempts cannot both succeed. |
| FR-10 | Complete or cancel an accepted exchange. | The listing owner can mark an accepted exchange complete after real-world transfer is confirmed outside the app. Either participant can cancel an accepted exchange before completion. Completion closes the listing; cancellation reopens it. Invalid transitions and actions by unrelated users are rejected. |
| FR-11 | Provide a personal dashboard. | A signed-in user can view their own offers, requests, sent and received exchange applications, current statuses, completed exchanges and match suggestions. Data and private actions belonging to unrelated users are not exposed. |
| FR-12 | Support private coordination and material-condition disclosure. | Offers require a declaration about material condition and the absence of known or suspected contamination. Each participant consents to sharing a chosen contact email before acceptance (applicant on application, owner on acceptance). Contact details are returned only to the two participants while an exchange is accepted; the public listing and pending application do not expose them. The UI makes clear that suitability is not independently verified. |
| FR-13 | Save and recover application data. | Accounts, listings and exchange states persist after a server restart. A fresh installation can initialize a database and load clearly labeled fictional demonstration data. No real credentials or database records are committed to the repository. |
| FR-14 | Handle errors and unavailable services. | The UI displays useful validation, authorization, network and empty-state messages without exposing internal details. If map tiles or an optional map service fail, browse and listing details remain usable through the list view. |

## 4. Non-functional requirements

| ID | Requirement | Verification target |
| --- | --- | --- |
| NFR-01 | Usability | Both core workflows can be completed using labeled controls and visible status feedback. A manual test checks desktop and mobile widths (1280 px and 360 px) for usable layouts and no unintended horizontal scrolling. |
| NFR-02 | Accessibility | Core forms and navigation are keyboard-operable, focus is visible, inputs have labels, errors are conveyed in text, and listing/exchange state is not indicated by color alone. Check text contrast and provide a list alternative to the map. |
| NFR-03 | Security | Passwords are stored only as salted hashes using an appropriate password-hashing algorithm. Sessions use unpredictable identifiers with expiration and logout invalidation. Protected actions have server-side authorization. Test malformed input, script-like content, SQL-like input, session handling and unauthorized access. |
| NFR-04 | Privacy | Only coarse location and non-sensitive listing information are public. Account emails, contact details and private exchange data are excluded from public API responses; contact access follows FR-12. Real addresses and private information are excluded from screenshots and demo fixtures. |
| NFR-05 | Performance | On the documented local test machine with 100 seeded listings, target a successful filtered-list API response within one second for at least 19 of 20 consecutive requests. Record the environment and measured outcomes; this is a target, not an existing benchmark. |
| NFR-06 | Reliability and integrity | Database constraints and transactions protect valid listing and exchange states. Tests confirm persistence, invalid state rejection and prevention of duplicate reservations. Errors must not leave a partially accepted exchange. |
| NFR-07 | Maintainability | Separate UI, server/API and data-access responsibilities. Document data model, API, setup, and key decisions; maintain automated regression tests and use descriptive identifiers. |
| NFR-08 | Reproducibility | A clean checkout can be run with the documented runtime, setup and start commands, with no private credentials or paid service required for the core demo. Optional external services and offline limitations are documented. |

## 5. Business rules and validation

### Listings

- Materials: Dirt, Gravel, Topsoil, Sand, and Clean fill. Clean fill is a user-selected category, not a verified certification.
- Quantity is an estimated number from 0.01 to 100,000 cubic yards, retaining the starter's provisional validation bounds. Reject non-finite, zero, negative and out-of-range values. Quantity units must be visible.
- Title: 3–80 trimmed characters. Description: optional, up to 500 trimmed characters. A supported approximate area replaces the starter's unrestricted area field; existing data must be migrated or handled safely in the design phase.
- Transport: Pickup (recipient collects), Delivery (provider brings material), or Either (either arrangement is possible). For request listings, the option expresses what the recipient can arrange or accept. Either is compatible with Pickup and Delivery; Pickup and Delivery alone are incompatible. Search filters use this compatibility rule rather than the starter's exact-value comparison.
- Material is offered without an in-app charge. Transport costs, if any, are arranged outside the app.
- Only open listings appear in public browse and can receive new applications. Owners may withdraw an open listing, which also closes any pending applications by marking them declined. Withdrawn listings do not accept new applications. Closed listings remain in participant/owner history as appropriate.
- Users must not enter personal addresses, phone numbers, contact emails or other private details in public free-text fields. Display a warning before publishing; avoid promising automatic detection of all private information.

### Matching

- An offer and request are compatible when both are open, owned by different accounts, have the same material, have intersecting transport options, and the offer's quantity is at least the requested quantity.
- A suggested offer may exceed the requested estimate; the recipient must agree to take the entire offer to apply. If a provider applies to a request, the provider agrees to supply the entire requested amount. The platform does not split listings or reserve material automatically.
- Suggestions identify approximate straight-line distance when both areas have coordinates, sorted nearest first with a deterministic tie-breaker. A radius filter, when selected, excludes entries outside the chosen radius. Distances are not travel distances or delivery quotes.
- An exchange application targets exactly one listing. A suggestion does not automatically link, close or reserve a user's other listings. The user must manage their other postings separately.

### Exchange lifecycle

| State | Allowed next states | Authorized actor |
| --- | --- | --- |
| Pending | Accepted, Declined, Cancelled | Listing owner accepts/declines; applicant cancels. |
| Accepted | Completed, Cancelled | Listing owner completes; either participant cancels. |
| Declined | None | Terminal. |
| Cancelled | None | Terminal; a new application may be submitted if listing is open. |
| Completed | None | Terminal. |

Listing lifecycle: Open → Reserved → Closed (completed), or Reserved → Open (accepted exchange cancelled). Open → Withdrawn is a separate terminal path. Accepting an application reserves the whole listing and declines the other pending applications in one database transaction. All changes and identity checks must be performed on the server. Contact consent is required before either participant's chosen contact email becomes visible to the other. Contact details are not displayed through the app after the accepted state ends; previously shared information cannot be recalled.

### Location and material safety

Use a documented set of supported areas with approximate centroids. Unsupported areas must be rejected with a helpful message; no automatic geolocation or exact address is required. Do not represent centroid markers as precise pickup or delivery addresses. The architecture phase will determine map technology and service fallback. Require providers to disclose known material condition and confirm that the listing is not known or suspected to contain hazardous or contaminated material. Block offers with a negative declaration. This is self-reporting, not independent inspection or assurance of safety.

## 6. User stories

| ID | User story | Related requirements |
| --- | --- | --- |
| US-01 | As Alex, I want to post surplus dirt with its quantity and transport options so I can find a recipient. | FR-01–FR-04, FR-12 |
| US-02 | As Jordan, I want to filter offers by material, quantity and distance so I can find something suitable for my yard. | FR-05, FR-06 |
| US-03 | As Jordan, I want to apply to an offer and see whether it was accepted so I can plan the transfer. | FR-08–FR-11 |
| US-04 | As Alex, I want to choose one applicant and record completion so I do not promise the same material to multiple people. | FR-09, FR-10 |
| US-05 | As Casey, I want to post a material request and view compatible matches so I can find a provider. | FR-03, FR-07 |
| US-06 | As Casey, I want to track both my offers and requests through one account so I can manage multiple projects. | FR-02, FR-11 |
| US-07 | As Jordan, I want my contact information to remain private until an exchange is accepted so strangers cannot retrieve it from public listings. | FR-12, NFR-03, NFR-04 |
| US-08 | As Alex, I want to correct or withdraw a posting I own so outdated information does not remain in browse results. | FR-04, FR-05 |

## 7. Core end-to-end acceptance scenarios

**E2E-01 — Offer to completed exchange:** Create two fictional accounts. Provider creates a valid gravel offer. Recipient searches and finds the offer, views its approximate location, and applies with contact consent. Provider accepts with contact consent. Confirm that both participants see the reservation and each other's allowed contact details, and that the listing disappears from public availability. Provider records completion. Verify closed status in both dashboards and persistence after restart.

**E2E-02 — Material request fulfilled:** Recipient publishes a topsoil request. Provider finds it in the list or map and applies to provide the requested quantity. Recipient accepts, reserving the request. Verify an unrelated user cannot view private exchange information or perform a transition. After transfer, recipient marks the exchange complete and both users see the result.

**E2E-03 — Competing applications and cancellation:** Two users apply to the same offer. Owner attempts competing accept operations; only one succeeds, the other application becomes declined. The accepted participant cancels before completion. Verify the listing reopens, the old applications remain terminal, contact information is no longer disclosed through the app, and a fresh application can be submitted.

These scenarios complement the individual acceptance criteria. Record actual pass/fail results, defects and retests in the future `testing.md`; no outcomes are claimed here.

## 8. Deferred requirements and review

User-uploaded images, chat, ratings, partial fulfillment, payments, dispatching, live GPS, and production deployment are deferred. Do not add them unless the student approves a scope change after mandatory functionality is verified.

This document is a draft specification. The student and Copilot should review feasibility, ambiguities, security risks, and traceability before Phase 02. Any accepted changes must be reflected in both this file and `planning.md`, and recorded in the AI workflow evidence.
