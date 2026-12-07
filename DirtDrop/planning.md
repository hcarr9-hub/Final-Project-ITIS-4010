# DirtDrop — Project Plan

**Phase:** 01 — Planning and requirements  
**Version:** 1.0 draft for student approval and independent AI review  
**Companion document:** [Requirements](requirements.md)

## 1. Purpose and problem

DirtDrop is a local material exchange web application inspired by the wood-chip exchange concept of ChipDrop. Instead of wood, it connects people and businesses with surplus dirt, gravel, topsoil, sand, and clean fill to people who need those materials. The project aims to make reusable material easier to find, reduce unnecessary disposal, and help users coordinate free exchanges. These are intended benefits, not measured environmental or financial outcomes.

## 2. Intended users

- Excavation and construction contractors who have leftover material and need a practical way to find recipients.
- Landscaping businesses and homeowners who have excess material after a project.
- Homeowners, gardeners, and landscapers who need material for a project.

One account may act as either a provider or a recipient; separate account types are unnecessary. Detailed hypothetical personas and user stories appear in `requirements.md`.

## 3. Scope

### Minimum viable product (MVP)

The final academic application must support these two complete workflows:

1. A provider registers or signs in, publishes an offer, receives an exchange application, accepts it, coordinates transportation with the recipient, and records completion.
2. A recipient registers or signs in, searches and filters available materials, views an offer and its approximate location, applies for the exchange, receives the owner's decision, and views completion. A recipient may also publish a material request that a provider can respond to.

Supporting capabilities:

- Authentication and a personal dashboard.
- Creation, viewing, editing and withdrawal of offers and requests.
- Five material categories, estimated quantities in cubic yards, and pickup/delivery preferences.
- Search, quantity and transport filters, approximate location map, and radius-based search.
- Suggested matches between compatible offers and requests.
- Exchange status management and safeguards against double reservation.
- Clear material-condition declarations, privacy controls, validation, and useful error messages.

### Outside the initial scope

Payment processing, delivery fleet management, automated scheduling, live tracking, full in-app messaging, photos uploaded by users, ratings, commercial moderation systems, material safety certification, real-time notifications, and public production deployment. These may be considered only after the MVP is working and verified.

## 4. Constraints and assumptions

- The course requires a public source repository and complete SDLC evidence. Public source code does not require the running application to be publicly hosted.
- The MVP is intended to run locally on an instructor's computer with documented setup. The initial architecture will remain small and maintainable.
- Prefer free or open-source tools and avoid introducing dependencies without a clear benefit. If an external map service is used, document its requirements, attribution, and fallback behavior.
- Materials are exchanged without an in-app fee; transportation is arranged by users outside the platform. The application does not promise free transportation.
- Quantities are estimates. Each listing represents one lot or requested amount; partial fulfillment and automatic splitting are excluded.
- Public locations use approximate area centroids from a documented supported-location dataset. Exact property addresses are not collected. Demo locations and accounts must be labeled as fictional where applicable.
- Users must disclose material condition and should not list known or suspected contaminated or hazardous material. DirtDrop does not inspect, certify, or guarantee suitability. Users must independently confirm material suitability and applicable disposal or transportation rules before real-world use.
- Time and available development tools are limited. Prioritize complete, tested core workflows over optional features or visual polish.

## 5. Technical direction

The existing v0.1 starter uses HTML, CSS, browser JavaScript, Node.js (22.13 or newer), and SQLite. The original implementation selected built-in Node modules because the package registry was unavailable in its environment. Retaining that stack avoids unnecessary migration and preserves existing work. The architecture phase will review this decision, especially authentication, map dependencies, data migrations, and exchange transactions.

The initial UI mockup establishes the visual direction: navigation, material search controls, map, listing cards, and a personal dashboard. It is an illustrative design, not evidence of implemented functionality. The implementation may simplify its layout where necessary for accessibility or feasibility.

### Existing baseline

The starter archive contains listing creation, search and categorical filters, SQLite persistence, validation, fictional sample posts, and automated backend tests. The iteration notes report eight passing tests and a blocked browser smoke test. The archive was inspected while drafting this plan; the tests were not rerun in this planning phase. Accounts, geographic filtering, matching, exchanges, and authenticated dashboards are not yet implemented. The current transport filter uses exact values and needs compatibility-based behavior in the final version.

## 6. Development plan and review gates

| Phase | Deliverables | Exit condition |
| --- | --- | --- |
| 01 — Planning and requirements | `planning.md`, `requirements.md` | Student agrees with scope and requirements; Copilot review findings are evaluated. |
| 02 — Design and security | `architecture.md`, `design.md`, `security.md`, `CLAUDE.md` or `AGENTS.md` | Architecture, UI flows, data model, authorization rules, and AI instructions are reviewed and consistent. |
| 03 — Foundation and UI | Updated code, UI matching the agreed mockup, account and listing ownership features | Existing behavior is preserved or intentionally changed; registration, login, and listing operations pass relevant tests. |
| 04 — Exchange and location | Map, search, matching, dashboard and exchange lifecycle | Both core user workflows succeed; state transitions, location privacy, and concurrent acceptance are verified. |
| 05 — Verification | `testing.md`, test code, bug records, screenshots | All mandatory acceptance criteria are exercised; critical defects are fixed and retested. |
| 06 — Documentation and release | `README.md`, `ai-workflow.md`, screenshots, complete source and assets | Public repository is accessible, setup works from a clean checkout, and actual AI usage and limitations are documented. |

Keep each phase small enough to review independently. Commit changes after review and successful relevant tests. If a reviewer requests a change, record the reason, make the smallest suitable revision, and verify the revised result before moving forward. Do not rewrite project history or invent defects to create evidence.

## 7. AI-assisted engineering workflow

**ChatGPT:** Used for initial planning, the v0.1 starter implementation, UI mockup, and this planning draft. Intended subsequent role: produce bounded implementations, specifications, tests and documentation.

**GitHub Copilot:** Selected by the student as an independent reviewer for each phase. Intended role: inspect requirements, design, code, tests, security and documentation for mistakes, contradictions and omissions. Its actual usage and selected model must be recorded when used; no Copilot review is claimed yet. Confirm that the final project demonstrates use of more than one model as well as more than one tool, not just two interfaces to the same model.

**Student:** Owns the requirements, chooses the accepted design, evaluates AI recommendations, runs the application and tests, verifies results, records decisions, and approves each phase. Neither AI is the final authority.

Engineering practices to demonstrate:

- Prompt engineering: give specific goals, constraints, expected output and acceptance criteria.
- Context engineering: provide the relevant project documents, current code, and test output rather than unrelated information.
- Spec engineering: use numbered requirements and explicit acceptance criteria to guide changes.
- Loop engineering: implement a bounded change, test, request independent review, correct problems, retest and record decisions.
- Model selection: record the actual model/tool used for each task and why it was appropriate. Do not claim a model was used unless confirmed.

## 8. Risks and mitigation

| Risk | Mitigation |
| --- | --- |
| Excessive scope | Freeze MVP before expanding; defer optional features and review each phase. |
| AI-generated defects or conflicting advice | Require reproducible findings, human decisions, automated tests and targeted independent review. |
| Unauthorized access or leaked contact information | Enforce server-side ownership checks, authenticated sessions and limited contact disclosure. |
| Double reservation | Make acceptance a transactional, server-controlled operation; test competing applications. |
| Incorrect material information | Require honest condition declarations and show clear limitations; do not present listings as certified. |
| Map/service failure | Use coarse public locations and a usable list fallback; test degraded behavior. |
| Incomplete assignment evidence | Capture every prompt and interaction as it happens, including planning and Copilot reviews. |
| Sensitive information in a public repository | Use fictional demo data; exclude databases, credentials, secrets and real private contact details. |

## 9. Definition of done

The project is ready for academic submission only when both core workflows run from a clean setup, mandatory requirements have documented verification, any remaining limitations are disclosed, and the public GitHub repository includes all source code, assets, context files, screenshots, and the required README sections. Actual test results and AI failures must be reported accurately. The student will verify repository access and submit its public URL.

## 10. Decisions pending approval

DirtDrop is a working name. The proposed local-first stack, supported-area location model, whole-lot exchanges, quantity limits, free-material policy, contact-sharing mechanism, and completion rules in `requirements.md` are draft engineering decisions made to keep the project manageable. The student should approve or amend them after independent review. The exact map implementation and authentication design are reserved for Phase 02.
