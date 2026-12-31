# Phase 8R · Browser startup during cookie rotation

## Objective

Close the gap before [authenticated tab revalidation](EVENT_TAB_REVALIDATION.md) takes over. A new tab may have a cached user summary while its first session-context GET is pending. A peer's owner proof changes the shared HttpOnly cookie. A response from the old request must neither authenticate this tab nor clear the shared user cache on expiry. No stream may open before current verification and profile readiness.

## Research and decision, December 31, 2026

The [HTML messaging standard](https://html.spec.whatwg.org/multipage/web-messaging.html) describes channel delivery between eligible documents. Keep the existing origin and nonce checks for channel and storage notices. [Fetch cancellation](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch) can interrupt a request or response body. The [DOM abort model](https://dom.spec.whatwg.org/) also requires a caller to handle already settled work. Use an independent current-request check before any state or storage mutation. [Playwright pages](https://playwright.dev/docs/pages) share context cookies in the browser tests. Preserve current [status announcements](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA22.html) and focus behavior.

| Approach | Benefit | Risk |
| --- | --- | --- |
| Ignore notices until sign-in completes | No extra request | Obsolete success or expiry can win |
| Start a new request for every delivery | Quick dispatch | Overlap, duplicate responses and stale side effects |
| Invalidate immediately and serialize checks | Only the latest verified read can admit the first stream | Startup waits for the superseded read to settle |

Use the third approach. Keep the startup check separate from authenticated revalidation. Coalesce invalidations while one check settles. The first current error ends verification without replay. Hold a departing document until restoration and cancel on disposal or a newer boot. Pin the cached account, use the verified profile and preserve desktop server selection and native keyring handling. Keep the existing 15-second and 32 KiB per-read limits, proof and retry policy, and redacted observers. No new dependency or endpoint.

## Evidence plan

Hold a browser's initial GET across a peer notice, observe both delivery paths and require one fresh check before the first event stream. Exercise obsolete success and expiry, failures, account and profile transitions, lifecycle cancellation, repeated notices and ordinary startup. Repeat the rotation with a WebAuthn passkey, a real Rust server and PostgreSQL. Keep cookies, account identifiers and response bodies out of evidence.

## Reproduction and implementation

Before the fix, the Chromium observer saw both a BroadcastChannel delivery and a storage event while the original session check was on hold. The peer issued only one GET in total. The listener had already recorded the nonce, but [authenticated revalidation](../../clients/web/src/lib/household/session-revalidation.js) could not suspend an unauthenticated cached user.

- The [browser startup verifier](../../clients/web/src/lib/household/startup-verification.js) keeps one pending request. The abort signal invalidates its result immediately. Multiple invalidations of the same request produce a single fresh check once that request settles. The shell waits for this sequence before checking setup or publishing readiness. Native server selection and keyring restoration retain the [desktop path](../../clients/web/src/lib/desktop/startup.js).
- The [auth store](../../clients/web/src/lib/stores/auth.js) checks the request signal, session and profile selection before publishing either success or failure. For a browser boot the cached identity at the start, the server account and the current cache entry must agree. A current 401 can remove the matching cache entry. A different account's entry survives. An unavailable check preserves the cache and leaves the tab signed out. The authoritative session supplies profile selection. Normal profile loading still gates the first stream.
- The [layout](../../clients/web/src/routes/+layout.svelte) shares one deduplicating listener between startup and established sessions. A page leaving during verification aborts the read and waits for restoration. Disposal cancels both the active read and any pending replacement. A newer boot waits for earlier verification to settle. After authentication, Phase 8Q handles subsequent notices even while the setup request is still pending.

## Browser evidence

The [controlled Chromium tests](../../clients/web/tests/e2e/event-startup.spec.ts) held each session response independently. An obsolete success followed by either a 401 or 503 opened no stream. A stale 401 followed by current success preserved the account and opened exactly one stream. Each case observed both notice transports, cancellation of the original request and two total session reads. All 20 focused browser cases passed with one worker and no retries.

The [real owner journey](../../clients/web/tests/owner-client/startup-peer.ts) used two Chromium pages, Duskcue's Rust HTTP server, PostgreSQL 18 and a WebAuthn virtual authenticator. The new tab held an actual pre-rotation 200. One successful passkey submission changed the HttpOnly session cookie. The replacement check carried the new cookie without a bearer. The observer recorded zero sources while waiting for the current check and again while waiting for the profile list, followed by one successful SSE opening with a peak of one source. The complete owner journey passed in 53.7 seconds. No service credentials or response bodies are part of the reported trace.

## Automated coverage and limits

The [startup tests](../../clients/web/tests/unit/startup-verification.test.ts) use responses that ignore abort so late success and expiry actually reach the client code. They cover a burst of 100 notices, a duplicate of the latest notice, current expiry and unavailability, changed accounts, required profile selection, hide and restore, disposal during both reads, a newer boot and the transition to authenticated revalidation. The final local run passed 626 Vitest and 37 Node tests. Svelte reported no errors or warnings. Web and static desktop builds passed. [Local maintenance](../operations/DEVELOPMENT_STORAGE.md#december-31-browser-startup-verification-phase-8r) records the preliminary fixture issues and artifact cleanup.

This evidence assumes a notice reaches the listener. The browser cannot guarantee delivery during a crash or detect every cookie change made outside the application. Page lifecycle tests simulate hide and restore. They do not establish back-forward cache admission in all browsers. Cancellation prevents local publication of a superseded result and cannot retract an HTTP request already received by the server. No production retry, credential or server policy changed.

The next review should hold [notification center](../../clients/web/src/lib/stores/notificationCenter.js) list, page and unread-count requests across shutdown and account changes. The current shutdown removes the subscription and poll timer, while an earlier REST result can still update the store. Verify the scope of each API before deciding how to clear and reload the bell.

## Hosted results

[Signed implementation `4580f69`](https://github.com/cloudbyday90/Duskcue/commit/4580f69600ea39eb6b5583402df1598810df41e1) passed all four workflows on their first attempts. [Tonight qualification](https://github.com/cloudbyday90/Duskcue/actions/runs/53038715294) passed on Linux x64 and ARM64. [Shared web checks](https://github.com/cloudbyday90/Duskcue/actions/runs/53038715294/job/164232615446) repeated the 37 Node and 626 Vitest passes with clean Svelte diagnostics. [Chromium](https://github.com/cloudbyday90/Duskcue/actions/runs/53038715294/job/164243655722) passed 187 journeys, including the three startup races, and the static desktop fallback. [Windows WebView2 131](https://github.com/cloudbyday90/Duskcue/actions/runs/53038715294/job/164232615133) passed 19 groups with 46 authenticated streams, zero reported errors and no stream before sign-in after failed credential adoption.

[Client packaging](https://github.com/cloudbyday90/Duskcue/actions/runs/53038715338) passed on Windows, macOS and Linux. The iOS metadata and Android checks passed, including the Android screen assertion and confirmed emulator shutdown. [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/53038715331) and [copyright](https://github.com/cloudbyday90/Duskcue/actions/runs/53038715349) passed.
