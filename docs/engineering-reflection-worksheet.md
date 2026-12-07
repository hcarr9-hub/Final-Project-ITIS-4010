# DirtDrop — Engineering Reflection Worksheet

**Status:** student input has been supplied and [a draft](student-reflection-draft.md) prepared; this worksheet remains available for the student's final evaluation. These questions guide the student's own reflection; they are not a claim that the student performed the actions described.

Complete this after inspecting the application, carrying out the available checks and reviewing with another AI model/tool. Use specific examples and honest limits. If you read generated output but did not run a check or find a defect yourself, say so. AI can help edit your wording, but it cannot supply personal experiences you did not have.

## 1. Record actual model and tool use

The current [README](../README.md#3-ai-models-and-tools-used) records ChatGPT development and an actual partial Microsoft Copilot review. The student reports Auto mode; the underlying model is unconfirmed. Record the visible model label; if it cannot be confirmed, write “not confirmed.” Copilot is a tool name, so also record its selected model. Internal ChatGPT roles alone do not demonstrate a second model.

| Task/date | Tool and actual model label | Why this model/tool suited the task | Context supplied | Prompt/response screenshots |
| --- | --- | --- | --- | --- |
| Planning/design — student entry | | | | |
| Implementation/refinement — student entry | | | | |
| Independent review — student entry | | | | |
| Corrective follow-up — student entry | | | | |

For the independent review, also record the reviewed version/commit, actual commands/results, and which findings you accepted, rejected or left unconfirmed. Use the [prepared review prompt](copilot-review-phase-05.md) as a starting point; retain the exact prompt you actually send.

## 2. Select real engineering examples

These examples are documented in the [Phase 4 work log](phase-04-worklog.md#findings-corrections-and-engineering-decisions) and [Phase 5 work log](phase-05-worklog.md). They are available for investigation, not automatically the student's own discoveries or Copilot findings.

| Recorded issue | What was corrected | Evidence and limit |
| --- | --- | --- |
| An offer edit could reuse a prior declaration after changing material/condition, and unrelated edits advanced its time. | Changed material/condition now requires explicit true in the PATCH; other edits preserve declaration_at. | Seven [declaration tests](../tests/declaration-reaffirmation.test.js) reproduced three failures; [before](evidence/phase-05-declaration-before.txt) and [after](evidence/phase-05-declaration-after.txt) outputs are preserved. |
| A hidden listing's existence could be inferred from an application error. | Nonowners receive the same 404 result for missing and non-open targets. Open-state conflicts retain their intended handling. | A new domain regression failed before the correction and passed afterward. Inspect [exchange tests](../tests/exchanges-domain.test.js) and the work log. |
| SQLite's generic error code could hide a database-lock condition. | Lock detection inspects the SQLite code and message and returns retryable 503 without partial exchange changes. | A real second-connection writer-lock HTTP check exists in [exchange HTTP tests](../tests/exchanges-http.test.js). |
| Waiting for the optional map module could delay listing cards. | Map initialization became independent of list rendering, with obsolete work ignored. | Five [loader tests](../tests/map-loader.test.js) use deferred promises/stubs. Actual browser rendering remains unverified. |
| Quantity formatting could round away digits from an agreed full quantity. | The shared formatter preserves up to 21 significant digits. | Numeric round-trip checks exist in [map data tests](../tests/map-data.test.js); these are not visual browser tests. |

Choose examples you actually inspect, or use real findings from your review. For each chosen example, answer:

1. **Goal and constraint:** What user need, requirement or business rule mattered?
2. **AI proposal/output:** What did the AI produce or recommend? Link the real prompt/response.
3. **Your investigation:** What did you personally read, run, reproduce or question? Separate those actions from the assistant's recorded work.
4. **Your decision:** What did you accept, reject or request to change, and why? A hypothesis that remains unconfirmed is a valid outcome when described accurately.
5. **Verification:** What changed? Which command/browser steps ran on which revision? What actually happened, and what is still unknown?
6. **Lesson:** How will this affect your next specification, prompt or review step?

**Student decision record:**

| Example and evidence link | Your actions | Decision and reason | Actual verification | Remaining limit |
| --- | --- | --- | --- | --- |
| Student entry | | | | |
| Student entry | | | | |
| Student entry | | | | |

## 3. Explain your engineering process

Write notes in your own words for each question. Use evidence when making a claim about this project.

- **Without AI:** How would you have planned, learned the unfamiliar parts, implemented and tested DirtDrop? Which tasks would you have reduced or postponed? Treat time estimates as estimates unless you measured them.
- **Useful assistance:** Which concrete result helped most: clarifying requirements, dividing work, generating a draft, finding a bug or writing a regression? What did you still need to verify?
- **Extra difficulty:** Where did AI create plausible but wrong behavior, too much code, inconsistent context or documentation that risked overstating completion? What did you do about it?
- **Prompt engineering:** Compare an actual broad request with a later bounded instruction. What goal, constraint, output format or acceptance condition improved the response? Include one strategy that did not work, if you observed one; do not invent a failure.
- **Context and specification:** Which documents or requirement IDs helped the model make decisions? What happened when context was missing, outdated or ambiguous? Explain one decision you made about scope.
- **Feedback loops:** Trace one real sequence: proposal, inspection, failing observation/test, correction and verification. If you only reviewed an assistant-recorded loop, describe your role that way.
- **Model orchestration:** Why did you assign different tasks to the actual models/tools used? How did you resolve conflicting advice? Agreement between tools is feedback; explain your independent basis for accepting a claim.
- **Limits and next steps:** Which browser, accessibility or submission checks remain unverified? What would you improve in your process before another project?

## 4. Turn your notes into the README reflection

Review and finalize README Section 5's student-informed draft as a short, connected account that covers the required topics:

1. Your likely approach without AI and the scope choices you made.
2. What AI made more effective, illustrated by actual work.
3. What AI made harder or potentially worse, including a real decision/correction.
4. What you learned about directing models, supplying context and verifying output.

Use first person only for experiences and decisions that were actually yours. Link the supporting screenshots, review findings, work logs and test results. Do not claim a Copilot review, browser pass, user interview, public repository, time saving or student discovery that has not occurred. Keep the [submission audit](submission-audit.md) current as you complete the remaining work.

## Student input already recorded

The student said AI helped complete the development work in a timely manner and estimated that it would have taken months without AI. Preserve the distinction between that estimate and a measured comparison. Actual review-file limits, the change from five attachments to two, and Copilot's admission that much content remained unread provide a documented example to evaluate in the reflection.
