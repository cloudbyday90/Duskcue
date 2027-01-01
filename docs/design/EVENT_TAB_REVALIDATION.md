# Phase 8Q · Event streams in other browser tabs

## Scope

[Phase 8P](EVENT_CREDENTIAL_ROTATION.md) bound the initiating tab's stream to its verified credential. This follow-up checks other tabs that share its cookie. Retire the old source as soon as a matching notice arrives. Only a current authoritative session read can admit a new connection. Preserve the existing local proof, keyring and session-expiry behavior, transport limits and retry policies.

## Research and choice, December 31, 2026

The [HTML messaging standard](https://html.spec.whatwg.org/multipage/web-messaging.html) describes channel delivery and closure. A [storage event](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event) can also reach a second same-origin document. One operation can therefore arrive twice. A notice carries an origin and nonce, never permission to read events. Under the [EventSource lifecycle](https://html.spec.whatwg.org/multipage/server-sent-events.html), closing the source also prevents its own reconnection. [Playwright browser contexts](https://playwright.dev/docs/api/class-browsercontext) let the test use real tabs sharing cookies. Preserve [accessible status reporting](https://www.w3.org/WAI/WCAG21/Understanding/status-messages) without moving focus on a background check.

| Choice | Benefit | Cost |
| --- | --- | --- |
| Keep listening until a read completes | No interruption for unchanged authority | An obsolete source remains active during delays or failures |
| Reconnect on the notice | Fast | Cannot establish the current account, profile or session |
| Close on notice and verify before reconnecting | Retires stale callbacks and browser reconnects immediately | Hints may be missed during the check or an outage |

Use the existing bounded notice history and authoritative context endpoint. Verify sender and receiver independently. Abort superseded reads and ignore any late results, including 401s. A failed check leaves the stream closed until successful verification or sign-in. Disposing the shell must also close its listener and outstanding read. No new transport or proof replay.

## What failed

Before the fix the receiving Chromium tab observed a stream open followed by a session read. The source stayed open while the server response was on hold. An unavailable response could leave it subscribed indefinitely. A separate regression test delayed the read across a local profile switch. Late success restored the previous profile and a late 401 signed the viewer out.

## Implementation

1. The [notice listener](../../clients/web/src/lib/household/session-sync.js) checks origin and nonce, remembers the last 64 nonces per listener and bounds the storage input to 2 KiB. A local notice marks its nonce before channel delivery so the proof owner keeps its own adoption path. A peer may hear either transport first.
2. The [shell coordinator](../../clients/web/src/lib/household/session-revalidation.js) immediately suspends [event eligibility](../../clients/web/src/lib/events/session.js). It retains one in-flight context read and only the newest pending notice. It waits for a local proof to settle, aborts superseded reads and never submits a proof. The [auth store](../../clients/web/src/lib/stores/auth.js) checks notice, session and selection revisions before publishing. A delayed response cannot undo a newer selection, including a change back to the original profile.
3. A verified account, session and ready profile may reopen one source. Current expiry signs out. An unexpected session does not transfer authority. A transient failure keeps the source closed until another successful check or sign-in. The [event store](../../clients/web/src/lib/stores/events.js) releases its reference before close and checks source identity between handlers.
4. Teardown removes listeners and cancels the read. A document leaving via `pagehide` suspends the stream. A matching [pageshow](https://developer.mozilla.org/en-US/docs/Web/API/Window/pageshow_event) restores the listener and checks current authority. An ordinary switch between visible and hidden tabs does not trigger that sequence.

The change preserves existing HTTP deadlines, native and browser transport policies, proof and retry budgets, redaction and profile readiness. Observers count operations and record at most 32 fixed labels. The stream trace contains no cookie, proof, account or message payload. The controlled password test compares a synthetic HttpOnly cookie only in memory.

## Local evidence

Astra's review identified a second way to supersede a pending check. When a manual **Check status** adopted the new context first, both late success and late expiry left the global loading flag set, blocking later owner proof. The notice now owns its own pending state. A manual verification can satisfy a superseded check only for that exact notice and current session and profile revisions. Teardown and failed verification cannot use that exception.

- The [notice tests](../../clients/web/tests/unit/session-notices.test.ts) cover both delivery orders, invalid inputs, an external notice during proof, a burst of 100 notices, late success and expiry, session mismatch, selection changes, a manual check, teardown and remount, and simulated page lifecycle events. [Dispatcher tests](../../clients/web/tests/unit/events-store.test.ts) include retirement inside a callback. The final web unit run passed 37 Node and 614 Vitest tests. An earlier Node run exceeded a pre-existing 10 ms fake DevTools setup timeout. The fixture passed on subsequent runs without changing that deadline.
- All 17 focused Chromium cases passed with one worker and no retries. The [multi-tab tests](../../clients/web/tests/e2e/event-tabs.spec.ts) used real storage, BroadcastChannel and EventSource with controlled HTTP responses. One password submission produced one notice on each transport, one peer context read and no active peer stream during the hold. The new stream carried the current cookie without a bearer. Two identical notification frames produced a single unread item. Storage alone also retired the source before closing a tab with a pending read. A second distinct notice aborted the prior request. A 503 kept the stream closed until explicit recovery.
- The [real owner test](../../clients/web/tests/owner-client/household.spec.ts) used Chromium, WebAuthn, Duskcue's Rust HTTP routes and PostgreSQL 18. The proof committed and rotated the cookie even though the initiating tab received a malformed body. The receiving tab saw one channel notice and one storage notice, closed before the held read and recorded one successful SSE open on each side of rotation. At most one source was active. The initiator used a finite event fixture. Neither tab repeated the proof. The peer needed an explicit status check to display the management grant.

Svelte checks reported zero errors and warnings. Web and static desktop builds passed. [Local maintenance](../operations/DEVELOPMENT_STORAGE.md#december-31-cross-tab-event-verification-phase-8q) records the memory hold and cleanup.

## Hosted evidence

[Signed implementation `80dc229`](https://github.com/cloudbyday90/Duskcue/commit/80dc229d670dc4e84754731f0f3718c3ea898fe4) passed [Tonight qualification](https://github.com/cloudbyday90/Duskcue/actions/runs/53031560401) on the first attempt. Both Linux targets passed. [Shared web checks](https://github.com/cloudbyday90/Duskcue/actions/runs/53031560401/job/164208988546) repeated the 37 Node tests, 614 Vitest cases and clean Svelte checks. [Chromium](https://github.com/cloudbyday90/Duskcue/actions/runs/53031560401/job/164217226305) passed all 184 journeys including the three cross-tab cases, followed by the static desktop fallback. [WebView2 131](https://github.com/cloudbyday90/Duskcue/actions/runs/53031560401/job/164208988599) preserved all 19 groups, 46 authenticated streams and zero errors. The failed-adoption case had one submission and no stream before explicit login. [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/53031560413) and [copyright](https://github.com/cloudbyday90/Duskcue/actions/runs/53031560517) passed.

[Client packaging](https://github.com/cloudbyday90/Duskcue/actions/runs/53031560460) passed after rerunning only Android. The [first Android attempt](https://github.com/cloudbyday90/Duskcue/actions/runs/53031560460/job/164208988098) reported Flutter exit at 360.098 seconds during discovery, before attachment or assertions. The [same-source rerun](https://github.com/cloudbyday90/Duskcue/actions/runs/53031560460/job/164214357453) attached, passed the named assertion and completed the suite at 265.196 seconds. Both confirmed emulator shutdown. These [smoke observations](../ci/ANDROID_SMOKE_STARTUP.md) do not establish the cause of the first exit. The implementation changed no mobile code, workflow or deadline.

## Limits and follow-up

The evidence starts with an already authenticated receiving tab. A notice is a best-effort hint. Delivery can be delayed or missed and the bounded nonce history can evict old entries. The client cannot retract transmitted data, observe simultaneous closure of server sockets or guarantee notification backfill through a gap. The [browser observer](../../clients/web/tests/fixtures/event-observer.ts) distinguishes constructed sources from successful open events. Tests include real tab closure and simulated page lifecycle events. Browser-specific back-forward cache admission remains unproven.

[Phase 8R](EVENT_STARTUP_VERIFICATION.md) covers a notice received by a newly opened tab during initial authentication. Outstanding notification list and unread-count requests still need an independent review across scope changes.

[Phase 8S](NOTIFICATION_SESSION_ISOLATION.md) covers outstanding notification work. [Phase 8T](BROWSER_ACCOUNT_TRANSITIONS.md) handles ordinary account transitions, including missed hints and a login during logout. Owner rotation still verifies the same session before reconnecting.
