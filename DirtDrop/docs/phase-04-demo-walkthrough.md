# Phase 4 — Two-account Demonstration

This is a **procedure to run**, not a claim that a browser session was performed. Use fictional information and capture your own results.

## Setup

Run the optional seed command on an empty database, then start the server. The generated account emails are provider@dirtdrop.test and recipient@dirtdrop.test; their private passwords are in data/demo-credentials.txt.

Open two isolated browser sessions: for example, a normal window for the provider and a private window for the recipient. Ordinary tabs share cookies. Multiple private windows may also share one private session; use separate profiles if you need a third independent account.

Keep passwords/tokens out of screenshots. Fictional .test contact addresses can demonstrate the privacy states without exposing real contact information.

## Scenario A: receive an offered material

| Step | Actor and action | Expected result |
| --- | --- | --- |
| 1 | Recipient signs in and browses for “Extra driveway gravel.” | The seeded offer shows 4 yd³, West district — demo, Pickup. |
| 2 | Recipient opens the listing and chooses its application action. | The application describes receiving the whole 4 yd³; confirmation and contact consent start unchecked. |
| 3 | Recipient chooses Pickup, confirms the full quantity, enters recipient-contact@example.test and actively checks consent. Submit. | A pending exchange appears under sent applications. No contact emails are available yet. |
| 4 | Provider signs in in the other session and opens received exchanges. | The same pending application and immutable terms are visible. |
| 5 | Provider enters provider-contact@example.test, actively consents, and accepts. | The offer becomes reserved, one exchange becomes accepted, and other pending applications are declined. |
| 6 | Both users open the accepted exchange. | Only these participants can retrieve the two chosen contact addresses. The ordinary exchange/list endpoints omit them. |
| 7 | Provider confirms the full transfer has finished and records completion. | The exchange is completed, the listing is closed, contacts disappear and history remains. |
| 8 | Recipient reloads/refocuses the exchange. | Completed state and cleared contacts are reflected; the recipient cannot record completion. |

Expected browser captures: pending terms with unchecked consent before submission; owner acceptance; accepted contact access using fictional addresses; completed history; public browse without the closed offer. Capture actual observed results, not just these expectations.

## Scenario B: supply a material request

1. As the recipient, create a request for **2 yd³ of Gravel**, Central district — demo, with Either transport. You may reuse an existing open request only if its details suit the scenario.
2. As the provider, open that request and apply to supply the **entire 2 yd³**. Choose one compatible transport option.
3. Supply condition notes and actively check the material declaration. Enter a fictional contact email and explicitly consent.
4. As the request owner/recipient, review and accept the application with a separately consented contact email.
5. Verify that the request is reserved and only the two participants can see contacts.
6. **The request owner/recipient records completion.** The provider/applicant cannot complete it.
7. Verify that the request closes, both contacts clear and the snapshot/history remain.

This reverses who provides material while keeping the completion rule consistent: the listing owner completes the exchange.

## Matching demonstration

Before closing an offer, create a compatible opposite-kind post under the other account. For example, an open 4 yd³ Gravel offer with Pickup can match a 2 yd³ Gravel request with Either. Open the source owner's listing and inspect its suggested matches.

Check that a same-owner listing, different material, insufficient offer amount, incompatible transport or non-open target does not appear. Select an origin/radius in Browse and compare displayed approximate distances.

**A match does not reserve or deduct inventory from either post.** Applying to the offer means receiving its whole 4 yd³; applying to the request means supplying its whole 2 yd³. The source listing used to discover the candidate stays unchanged. Update or withdraw duplicate physical-material posts yourself.

## Cancellation and competition

Use a new open listing for these checks:

- Submit an application and cancel it before acceptance. The listing stays open.
- Accept an application, then cancel as either participant. The listing reopens; contact snapshots clear; the cancelled exchange stays terminal.
- Apply again after reopening. A new application/history is created rather than reviving an old one.
- With a third isolated account, submit two competing applications. Accept one as the owner; verify the other is declined. Only one accepted reservation may exist.

The automated worker-thread test covers actual concurrent acceptance at the database boundary. Sequential browser clicking demonstrates the UI outcome but does not by itself prove race protection.

## Map behavior

Start with online images off. Verify the current page's markers and grouped listing links. Enable online images deliberately and confirm attribution remains visible. Block tile.openstreetmap.org in your browser's network tools or go offline, then load the images: the map must explain the failure while listing cards remain usable.

Separately delay or block map.js. Browse cards and pagination should still appear, with a local placeholder/fallback for the optional map. Check at 360 px and desktop widths, using keyboard controls as well as the mouse.

Record each check as pass/fail/pending with browser version, evidence filename and follow-up. These browser results are still pending in the delivered project.
