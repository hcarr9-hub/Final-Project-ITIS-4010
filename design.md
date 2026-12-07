# DirtDrop — Interface and Experience Design

> **Current implementation status (Phase 4):** This document preserves the Phase 2 design baseline. See [the delivered Phase 4 implementation](docs/phase-04-implementation.md) and [actual verification results](testing.md) for current behavior, corrections and remaining browser acceptance. Maps and exchange APIs are now implemented.

**Phase:** 02 — Proposed design, not implemented functionality  
**Basis:** [Requirements](requirements.md), the earlier DirtDrop mockup, and [Phase 2 decisions](docs/phase-02-decisions.md).  
**Related specifications:** [Architecture](architecture.md) and [security](security.md).

## 1. Design purpose

Help people offer or find material, understand the full quantity and transportation arrangement, and track an exchange through completion. Retain the mockup’s earthy green and brown palette, clear navigation, material cards, map, and dashboard. Treat the mockup as visual direction: its photographs, example statistics, map pins, and matches are illustrative, not evidence of working features.

Use one account for providing and receiving. Describe a material-request listing as “Wanted material” where it could be confused with an application. Use “Exchange application” for a proposal to fulfill someone else’s listing. A suggested match is a discovery aid and does not reserve material.

## 2. Screens and navigation

The browser uses hash navigation within one shared HTML shell. Reloading a route must restore that screen; authentication determines which actions and private data are available.

| Route | Purpose and main controls | Access |
| --- | --- | --- |
| `#/` | Introduction, Find material, Offer material, Request material, recent open listings. | Public |
| `#/browse` | Search, combined filters, results count, cards, list/map switch. | Public |
| `#/map` | Same filters and result set, grouped area markers, selected-area listing panel. | Public |
| `#/listings/:id` | Material, full quantity, area, transportation, condition, owner display name, relevant action. | Public while open; owner only after it leaves open state. Applicants use their exchange history. |
| `#/post/offer`, `#/post/request` | Create the selected listing type. | Signed in |
| `#/listings/:id/edit` | Edit an owned open listing, with consequences explained before saving. | Listing owner |
| `#/dashboard` | Own listings, applications sent/received, active exchanges, history, suggested matches. | Signed in |
| `#/exchanges/:id` | Agreed terms, state, permitted transitions, and contact details when accepted. | Applicant and listing owner |
| `#/login`, `#/register` | Account access, labeled inputs, errors, return to intended internal screen. | Public |
| `#/profile` | Display name and contact-prefill preference. | Signed in |

Navigation includes Home, Browse, Map, Post material, and account actions. Show Dashboard and Sign out after login. A protected action directs visitors to sign in and then returns them to the originating internal screen; it does not submit an application automatically. Sign-out clears private interface state.

## 3. Layout and visual rules

At the 1280-pixel desktop test width, use a centered container, full-width header, compact hero, filter row, and readable material cards. Browse may place the map beside results. Dashboard summaries use actual counts: Active offers and Active requests include the user’s open and reserved listings; Awaiting your decision counts received pending applications. Avoid placeholder success statistics or an undefined match total.

At the 360-pixel mobile test width, stack controls and cards in one column. Collapse navigation into a labeled menu, keep primary actions visible, and show the map as an optional view rather than a narrow strip. Forms use full-width controls. Dialogs must fit the viewport and scroll internally if necessary.

Use dark green for primary actions, brown for request accents, off-white surfaces, dark readable text, and restrained borders and corner rounding. Maintain a consistent spacing scale of 4, 8, 12, 16, 24, and 32 pixels. Body text starts at 16 pixels; small metadata must remain readable. Offer/request and exchange states require text labels in addition to color.

Cards show title, category, quantity with `yd³`, approximate area, transport, and View details. Label fictional examples “Demo.” Decorative material graphics may be used, but user-uploaded photos remain deferred. Do not imply that a stock illustration depicts the actual offered material.

## 4. Forms and validation

Use dedicated pages for longer forms. Preserve entered values after recoverable validation failures. Mark required fields in text, place errors beside their fields, and focus an error summary after unsuccessful submission. Server validation is authoritative; browser validation provides earlier feedback.

| Form/field | UI rule |
| --- | --- |
| Listing type | Offer or Request; make the selected meaning visible. |
| Title | Required, 3–80 trimmed characters. |
| Material | Select Dirt, Gravel, Topsoil, Sand, or Clean fill. |
| Quantity | Required finite number, 0.01–100,000 cubic yards; no additional decimal-place restriction. |
| Approximate area | Select one of five explicitly fictional demo areas defined in architecture.md; no exact-address or browser-geolocation field. |
| Transportation | Pickup, Delivery, or Either, described from the provider/recipient perspective. |
| Description | Optional, up to 500 trimmed characters; warn against private information. |
| Condition notes | Offers require 3–500 trimmed characters describing the material’s condition. |
| Material declaration | Offer provider must explicitly confirm no known or suspected contamination; negative or missing confirmation blocks publishing. |
| Application to a request | Provider supplies condition notes and the same material declaration. |
| Exchange quantity | Show the target listing’s entire quantity as fixed, with explicit confirmation. |
| Exchange transportation | Choose concrete Pickup or Delivery from the target’s allowed options; Either requires a choice. |
| Contact email and consent | Select/enter a contact email and tick an initially unchecked exchange-specific consent box. Required on application and acceptance. |
| Account | Registration requires display name, email and password. Password accepts 15–128 Unicode code points, at most 512 UTF-8 bytes. Explain these limits and allow password managers. Email verification and account recovery are not implemented in this local demo. |
| Profile | Display name: 2–60 trimmed characters. Contact preference: ask each time or prefill account email. Prefill never checks consent. |

While submission is pending, disable repeated submission and announce progress. Do not show a success state until the server confirms the change. If the connection fails after submission, explain that the outcome is uncertain and offer a dashboard refresh before resubmitting.

Saving a substantive edit increments the listing revision and declines its pending applications. Reserved listings offer an exchange-details link instead of edit/withdraw controls. Withdrawal asks for confirmation and explains that pending applications will be declined. Do not label withdrawal as permanent deletion.

## 5. Search, maps, and matching

Filters combine keyword, listing type, material, minimum/maximum quantity, transportation, reference area, and radius. Show units and reject minimum greater than maximum. Label the unfiltered transport option “Any transport” to distinguish it from a listing that allows Either. Clear filters restores the default open-listing view.

Search and map share results. Show approximate straight-line distance only when a reference area is selected. Preserve filters in navigation so opening a listing and returning does not erase the search. Mark loading, empty, and failed states separately.

Use self-hosted Leaflet assets with optional online OpenStreetMap tiles. Show a Load online map action and the provider privacy notice before making tile requests. Several listings may share a supported area centroid: present one grouped area marker and a list of matching posts there. Label markers and the selector as fictional demo areas. Selecting a listing opens its details; keyboard users can perform the same task through the list. Keep required map attribution visible. Results are paginated, 20 by default; show total count, Previous/Next controls and “Map shows this page of results.” Do not hide listings by implying the first page is the whole dataset.

If tiles or the map component fail, preserve the usable list, filters, and listing actions. Display “Map unavailable. You can still browse the listings below.” Do not show an unmarked blank map as though its data loaded successfully.

Suggested matches show the target quantity and distance. For a recipient whose own request is 6 yd³, a suggested 10 yd³ offer must clearly require receiving all 10 yd³. Applying to a 6 yd³ request requires providing 6 yd³. Explain that other postings remain unchanged and may need manual withdrawal.

## 6. Complete user workflows

### Offer material through completion

1. The provider signs in, selects Offer material, completes the form and condition declaration, and publishes. Confirm success with a link to the open listing and dashboard.
2. A recipient finds the offer, reviews its full quantity and conditions, signs in if necessary, and applies with a concrete transport choice and contact consent.
3. Both participants see Pending. Neither participant receives the other’s contact email yet. The provider reviews the terms, explicitly consents to share their chosen email, and accepts.
4. Show Accepted in the exchange and Reserved on the owner’s listing. Other pending applications become Declined. Only the accepted participants can view contact snapshots for coordination outside the app.
5. After transfer, the provider confirms “Mark exchange complete.” The exchange becomes Completed, the listing becomes Closed, and the updated interface clears contact details. Future contact requests return no emails; previously viewed/copied information cannot be recalled. Keep non-sensitive history visible.

### Request material through completion

1. The recipient publishes a material request with quantity, area, and transport preferences.
2. A provider discovers it through browse, map, or a suggested match. The provider agrees to supply the full requested amount, supplies condition notes and declaration, selects transportation, and submits contact consent.
3. The recipient reviews the proposed material conditions and accepts with their own email consent. The request becomes Reserved and coordination details become available to the two participants.
4. After receiving the material, the recipient marks the exchange complete because the recipient owns this request listing. The request closes; both participants retain non-sensitive history.

For either workflow, applicants may cancel Pending applications; owners may decline them. Either accepted participant may cancel before completion, reopening the listing and clearing contact snapshots. Terminal applications stay terminal; users submit a new application if the listing reopens.

## 7. Feedback, privacy, and accessibility

Use clear recovery actions: sign in after 401; explain denied access after 403; show unavailable after 404; reload current terms after a 409 conflict; explain the retry delay after 429; preserve input and offer a later retry after 503. Refetch accepted exchange state/contacts when the screen regains focus. Do not expose internal stack traces or another user’s private data.

Use these notices where relevant:

- **Public posting:** “Use an approximate area. Do not include addresses, phone numbers, or contact emails in public fields.”
- **Material condition:** “Material descriptions are provided by users. DirtDrop does not inspect or certify material suitability.”
- **Contact consent:** “Share this email with the other participant while this exchange is accepted.”
- **Cancellation/completion:** “The app will stop displaying contact details. Information already copied cannot be recalled.”
- **Reservation limit:** “This reserves this listing only. Review your other posts if they describe the same material.”
- **Editing:** “Saving these changes will decline pending applications. Applicants will need to apply again.”

Use semantic headings, buttons, links, labels, and status regions. Maintain visible keyboard focus and logical tab order; restore focus after a dialog closes. Announce submission results without moving focus unnecessarily. Contrast, zoom/reflow, screen-reader labels, and complete keyboard workflows require verification; this design does not claim accessibility conformance.

## 8. Planned design acceptance checks

- **FR-03–FR-05; NFR-01–NFR-02:** Create, edit, withdraw, filter, and read validation errors at 1280 and 360 pixels, with keyboard access and no unintended horizontal overflow.
- **FR-06–FR-07; FR-14:** Verify grouped markers, preserved filters, target quantities, distance labels, and a usable list when maps fail.
- **FR-08–FR-12:** Complete both workflows; verify permitted actor actions, stale-edit recovery, cancellation/reapplication, and contact visibility in every state.
- **FR-02; NFR-04:** Confirm profile prefill does not grant consent and sign-out clears private views.
- Capture actual application screenshots after implementation. Record results in the testing report; no checks in this document have been executed.
