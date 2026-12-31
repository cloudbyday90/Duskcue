# Phase 8P · Event streams during owner proof

## Objective

[Phase 8O](LIVE_TV_NATIVE_REVIEW.md#remaining-risks) observed five same-origin event requests using the previous bearer on each final native run. Compare call order in the actual WebView2 document with authentication at the fixture. Cover successful replacement, a refused proof that preserves viewing, unresolved adoption, profile changes, server selection and teardown. Keep [owner adoption](HOUSEHOLD_MANAGEMENT_CLIENT.md), transport permissions, retry and resource limits intact.

## Evidence and recommendation, December 31, 2026

[Svelte effects](https://svelte.dev/docs/svelte/%24effect) track synchronous reads and run cleanup before rerunning. Reading a field from the auth store inside an effect can make the whole store update relevant. The [HTML event stream model](https://html.spec.whatwg.org/multipage/server-sent-events.html) specifies connection closure and terminal HTTP refusals. The desktop fetch implementation must cancel its own reader and timers with the [DOM abort mechanism](https://dom.spec.whatwg.org/). Keep the existing [accessible proof status](https://www.w3.org/WAI/WCAG21/Understanding/status-messages) and focus behavior.

| Approach | Benefit | Cost |
| --- | --- | --- |
| Reconnect on every auth update | Simple | Unrelated notifications can interrupt a healthy stream and expose an old bearer during rotation |
| Delay reconnect for a fixed interval | Easy to implement | No assurance that native persistence and session validation have finished |
| Bind the stream to the verified session and ready profile | Closes on pending proof and restores a single eligible connection after settlement | Events can be absent during proof. Unresolved credentials need an authoritative read or sign-in |

Use one shell owner, the existing event store, native EventSource for cookies and the existing bounded bearer fetch transport. Preserve explicit refusal handling, current-origin checks and listener isolation. Do not retry a failed proof or turn a 401 into a retry. Record only fixed operation names, counts and booleans for the dispatch trace. Compare those with the fixture's independent selected-origin checks. Require cancellation of the old stream, no dispatch during proof or verification and one eligible stream afterward. No new dependency or backend contract.

## Reproduction and implementation boundary

On the unchanged app with dispatch instrumentation, all five successful password operations called fetch for a stream between the proof POST and its response. Each produced one 401 with the previous bearer. After the adoption context response, each made two more stream calls. Only one of those two reached the event fixture. Both wrong-password submissions made an early call and a second call after refusal. The [layout](../../clients/web/src/routes/+layout.svelte) read the auth store directly in an effect with disconnect cleanup. Publishing pending, verified and settled states retriggered that effect. The old credential was still installed at the first dispatch.

[Session binding](../../clients/web/src/lib/events/session.js) observes auth updates synchronously while the shell has a ready account and profile. Closing at the start of proof also cancels a pending reconnect timer. Ignore unrelated store changes and wait for completion of storage, context verification and settlement before opening a new stream. A known proof refusal preserves viewing. Changed context or unresolved cookie adoption keeps the stream closed until an authoritative context read succeeds. Unresolved native adoption retains the existing credential clearance and sign-in path. Profile, server and shell teardown revoke the binding. The migration screen only subscribes to events.

## Local results

The [native trace](../../clients/web/tests/native/qualification-event-rotation.mjs) wraps the document's real fetch only for the observed operation and restores it on exit. It records at most 24 fixed labels and fails on saturation. A dispatch records the JavaScript call. A response label means the fetch promise resolved. The shell still waits for validated context and completed storage. The independent fixture confirms the authenticated request, selected server, cancellation of its predecessor and absence of a previous replay cursor.

| Exercise | Observed outcome |
| --- | --- |
| Five successful password proofs on the two servers | Five old requests aborted. Exactly one authenticated replacement per operation, after the adoption context response. Previous-bearer 401s fell from five to zero. |
| Two incorrect passwords | Old request aborted, no dispatch during proof, one authenticated viewing stream per refusal |
| [Switched-server adoption failure](../../clients/web/tests/native/qualification-event-settlement.mjs) | Hold the authoritative read after the actual keyring write and verify both slots. Return 503. No stream during the hold or before explicit login. The switched slot clears, the primary stays intact and a new login opens one stream. Only one proof POST. |
| [Chromium cookie tests](../../clients/web/tests/e2e/event-rotation.spec.ts) | Real EventSource closes before verification. Malformed proof and a failed status read keep it closed until successful reconciliation. All 14 focused browser cases passed with one worker and zero retries. |
| [Binding tests](../../clients/web/tests/unit/event-session.test.ts) and [desktop adoption](../../clients/web/tests/unit/desktop-auth.test.ts) | Pending timers cancelled, cursor reset, stale profile and server work fenced, storage and verification errors closed, unrelated auth updates ignored, teardown idempotent |

The final isolated Windows run on WebView2 159.0.4402.78 completed in 82 seconds. All 19 groups passed, including the original 18. All 46 event-stream requests that reached the fixture authenticated. The report included 52 captures, two cleared credentials, zero page or transport errors, both server reviews with zero writes and verified process cleanup. The 400% zoom and RTL checks stayed enabled. The diagnostic marker scan passed. The Node and static builds, 37 Node tests, 600 Vitest cases and Svelte checks passed. The first type check identified two test typing mistakes, both corrected before the final run.

## Hosted evidence

The [Windows job](https://github.com/cloudbyday90/Duskcue/actions/runs/53020668998/job/164172827263) ran commit [`c22b4d5`](https://github.com/cloudbyday90/Duskcue/commit/c22b4d51c0f38b383b5ff57270daf85b7f6e79a2) on WebView2 131.0.2903.86. It completed all 19 groups in 79.3 seconds of application exercise with 54 captures, zero page or transport errors and both fixture credentials cleared. All 46 stream requests authenticated. The five successful and two refused operations matched local dispatch order. The failed verification produced no stream until explicit sign-in. The archive matched the run, commit, byte count and published SHA-256 digest. All 16 text diagnostics checked were free of synthetic private markers.


The [hosted browser suite](https://github.com/cloudbyday90/Duskcue/actions/runs/53020668998/job/164184982540) passed all 181 cases plus the static fallback. The delayed adoption case took 1.7 seconds and the refusal and uncertain recovery case took 4.2 seconds. No retry or flaky result was reported. The shared web checks and both Linux playback jobs passed on the first workflow attempt.


## Remaining limits

Qualification uses real desktop IPC and keyring operations with controlled API responses. It cannot recall a request already on the wire, guarantee delivery of hints during proof, or prove when a separate browser tab learns of a cookie change. The new client behavior adds no replay, retry timer or server grace period. Existing [server shutdown rules](SSE_LIFECYCLE.md) still apply.

[Phase 8Q](EVENT_TAB_REVALIDATION.md) covers receiving tabs after a shared-cookie change notice arrives, including duplicate delivery, delayed reads and teardown.
