# Phase 2 — Actual Engineering Work and Evidence

**Date:** 6 December 2026.  
**Task requested:** The user wrote “next part” after Phase 1, authorizing the architecture/design/security phase of the agreed roadmap.

## What was actually done

- Retrieved and inspected the previously supplied Phase 1 ZIP and v0.1 starter ZIP. Read the real planning/requirements and source rather than assuming the mockup represented implemented functionality.
- Preserved the Phase 1 text and application source. Wrote a separate Phase 2 design packet.
- Used internal ChatGPT review roles for requirements consistency, security design research and interface specification. The primary assistant integrated and reviewed their output. These roles do not prove a second model or a Copilot review.
- Consulted official Node/SQLite/Leaflet documentation and OWASP/OSMF guidance, with links beside relevant decisions in the documents. Source guidance and project-selected limits are distinguished.
- Made draft business-rule gaps explicit: edited-listing consent, declarations by providers answering requests, per-listing reservations and private contact snapshots.
- Reviewed the resulting documents again and corrected the issues below.
- Checked local links, document structure, requirement coverage, unchanged source/Phase 1 files and the packaged archive. These are document/package checks, not application execution.

## Genuine internal review findings and responses

| Finding in an intermediate Phase 2 draft | Evaluation and correction | Why it matters |
| --- | --- | --- |
| Architecture said all primary keys except sessions were integers, then defined area IDs such as demo-central. | Accepted. Explicitly made areas use stable text IDs and enumerated which entities use integer keys. | A coding agent otherwise could create incompatible foreign-key fields. |
| Collection endpoints used an undefined page parameter while browse specified limit/offset. | Accepted. Standardized collection inputs and the items/total/limit/offset envelope. | Frontend and backend can implement one pagination contract. |
| Seed requirements promised both idempotence and rejection of nonempty databases without explaining how to distinguish a repeat run. | Accepted. Added a seed_runs version marker; exact repeats do nothing, other nonempty databases are refused. | Prevents duplicate fixtures or unintended password/data resets. |
| Area data availability could be tied to seeded demo accounts. | Clarified during integration. Schema initialization includes supported area rows; optional account/listing seeding checks that dataset. | Users can register and post without loading sample accounts. |

These were documentation defects or ambiguities discovered during the current work. They are not claimed runtime bugs, security incidents or Copilot findings.

## Technical choices critically evaluated

The starter's unrestricted anonymous creation API cannot simply be labeled authenticated: the next implementation must change the server, client and tests together. The existing exact transport comparison must change intentionally to compatible filtering. Anonymous legacy listings provide no ownership evidence, so automatic reassignment was rejected. The design preserves the old DB instead.

The security review identified a configuration trap before implementation: the chosen scrypt cost exceeds Node's default memory allowance. The design sets an explicit larger ceiling and bounds concurrent work. This is a prospective configuration correction, not a test failure that occurred in DirtDrop.

The source inspection showed a blanket no-referrer header. The OSMF policy requires a browser Referer for standard tiles, so the planned map shell uses origin-only referrers and excludes sensitive URL fields. This is a documented integration change, not a claim that map requests were tested.

## What has not happened

No application code was changed, no application/backend/browser tests were rerun, and no redesigned website was deployed. The previous iteration's eight passing backend tests are historical reported results. The browser limitation from that iteration is not proof that every future environment is blocked. No user research, accessibility certification, material certification, Copilot findings or final repository publication is fabricated.

The old starter README names a model for that earlier work. This phase does not independently verify that historical model label. Record model labels from the actual interfaces used; if unconfirmed, say so. Copilot is planned as the student's independent tool, but its real review has not been supplied.

## Evidence the student still captures

Save actual screenshots of this request, the delivered design explanation, Copilot's review prompt and response, and any corrective follow-up. Suggested folders are screenshots/03-design/ and screenshots/06-documentation/. Preserve earlier planning and implementation screenshots too. Name files sequentially and reference them from the final AI workflow document.

The [prompt record](phase-02-ai-prompts.md) contains actual user/delegation text from this phase. It supplements screenshots; it is not an image of a conversation. The [Copilot prompt](copilot-review-phase-02.md) is a future prompt until used. Do not record its review as complete just because the prompt exists.

The final README's reflection must describe the student's real decisions and experience. This worklog offers evidence they can evaluate; it does not invent first-person opinions for them or declare the project submission-ready.
