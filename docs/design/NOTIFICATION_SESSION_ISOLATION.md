# Phase 8S · Notification session isolation

## Authority and failure modes

The [notification routes](../../server/src/domains/notifications/handlers.rs) use the authenticated account. The [queries](../../server/src/domains/notifications/service.rs) scope list and cursor reads, unread totals, mark-one, mark-all, delete-one, delete-read and preferences by user ID. Notification types are shared definitions. The [dispatcher](../../server/src/services/notification_dispatch.rs) publishes each notification to that account's [event bus](../../server/src/services/event_bus.rs). Profile selection gates the shell. Switching profiles must retire the previous client view even when the server legitimately returns the same account's notifications.

The [router](../../server/src/domains/notifications/mod.rs) mounts the following paths under `/api/v1`.

| Method and path | Server authority | Client use |
| --- | --- | --- |
| `GET /notifications`, `GET /notifications/unread-count` | Authenticated account, including cursor queries | Initial or explicit refresh, pagination and count polling |
| `POST /notifications/{notification_id}/read`, `DELETE /notifications/{notification_id}` | Notification ID and authenticated account | Individual actions |
| `POST /notifications/read-all`, `DELETE /notifications/read` | All matching rows for the authenticated account, including unseen pages | Explicit bulk actions |
| `GET /user/notification-preferences`, `PUT /user/notification-preferences/{type_id}` | Account preferences keyed by notification type | Settings |
| `GET` and `POST /user/push-devices`, `PUT` and `DELETE /user/push-devices/{device_id}` | Authenticated account and device ID for individual operations | Settings lists and revokes. Registration and update are separate |
| `GET /notification-types` | Authenticated access to shared definitions | Outside feed loading |
| `POST /notifications/test` | `CanManageServer` | Outside ordinary notification actions |

The original bell removed its subscription and timer on destruction but retained the feed, count, cursor and errors. Older REST responses could publish later. A pending mark-read could still navigate. Settings requested a second initial refresh and read its pagination flags from the store object. The bell can remain mounted through a credential or profile change.

## Review and choice, December 31, 2026

[Svelte cleanup](https://svelte.dev/docs/svelte/lifecycle-hooks) supports disposing resources when a component leaves. [Fetch cancellation](https://developer.mozilla.org/en-US/docs/Web/API/AbortController) interrupts pending requests or body reads. An [abort signal](https://dom.spec.whatwg.org/) also supplies a synchronous retirement check for callbacks already scheduled. Preserve the [disclosure button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) and [status announcements](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA22.html). Use [Playwright role locators](https://playwright.dev/docs/locators) to exercise the real controls.

| Approach | Benefit | Cost |
| --- | --- | --- |
| Clear the store when the bell disappears | Simple | A delayed response can repopulate it. Session rotation can keep the bell mounted |
| Abort HTTP on logout | Stops some network work | Misses callbacks, other transitions and results that ignore cancellation |
| Own one view per verified session and ready profile | A single boundary retires data, requests, handlers and polling together | A fresh view must load on each transition |

Use the third approach. Share [session eligibility](../../clients/web/src/lib/events/session.js) with event delivery. Release the old owner before admitting a replacement, even for the same account. Keep one subscription, a 60-second poll and 20-item requests. Cancel reads and writes, check ownership after awaits and suppress retired UI feedback. A server may already have committed a write. Never replay it. Protect current deliveries from overlapping refreshes, pages, polls and bulk actions. Preserve internal link validation and credential handling.

## Verification plan

Hold old reads and writes through account, server and profile changes, expiry, suspension, remount and disposal. Exercise ignored cancellation, late errors, duplicate delivery, current stream updates during loading, accessible keyboard operation and actual account switching. Retain only redacted test evidence.

## Implementation and limits

The [shell](../../clients/web/src/routes/+layout.svelte) binds the [center](../../clients/web/src/lib/stores/notificationCenter.js) before opening the event stream. Both use the same verified account, selected profile, server-selection lifecycle and credential epoch. [Auth](../../clients/web/src/lib/stores/auth.js) now announces sign-out locally before awaiting the response. A successful sign-in over an active session or a direct context read that discovers a revision change advances the epoch. Proof in progress, uncertain credentials, peer verification and page suspension close the previous owner. A new eligible binding starts empty, even if all public IDs match again.

The [feed session](../../clients/web/src/lib/notifications/session.js) owns the abort signal, listener, count timer and publication checks. Disposal aborts outstanding [HTTP work](../../clients/web/src/lib/api/notifications.js), removes the listener and clears the interval. A late disposer cannot close the next owner. Each session has one 60-second timer and allows one periodic count read at a time. A mutation invalidates older read results. A newer delivery invalidates a pending poll. The [feed operations](../../clients/web/src/lib/notifications/feed.js) reject REST rows without the matching account, merge by notification ID, keep deliveries received during a list read and limit bulk changes to their original targets. The event payload can omit the account ID because the authenticated server stream enforces the audience.

[View lifetime](../../clients/web/src/lib/notifications/view.js) also bounds the [bell](../../clients/web/src/lib/components/NotificationBell.svelte) and [Settings](../../clients/web/src/routes/settings/notifications/+page.svelte) feedback, preference/device requests and asynchronous link resolution. Each view removes only its own notices. Notification actions and Delete are sibling buttons. Escape returns focus to the disclosure trigger. Screen readers can hear the unread count without changing the trigger's accessible name.

A cancelled request can have reached the server. There is no write retry or rollback claim. A later authorized read reconciles state. List, count and stream delivery are separate server operations without a shared snapshot. The client preserves observed deliveries and uses a subsequent count to reconcile timing differences. These guarantees apply to observed session boundaries. A silent change to the browser's shared cookie is outside this client-only guarantee.

[Phase 8T](BROWSER_ACCOUNT_TRANSITIONS.md) extends notification isolation to ordinary browser sign-ins and sign-outs. Protected requests carry the expected session. A peer checks a nonsecret revision before dispatch, and the server refuses stale operations even when notice delivery fails. Automatic browser resource loads have a separate boundary.

## Local evidence

The [Chromium journeys](../../clients/web/tests/e2e/notification-session.spec.ts) use the running Svelte application with controlled API responses. On the original application, pending list and count requests already cancelled on ordinary logout. A second test loaded the first account's message before logout, signed in to another account in the same document and held its list. Chromium still found one previous message where zero was expected.

With the fix, all five notification cases passed. They observed cancellation of both original reads and the pending mark-read POST, one write attempt, no stale navigation or feedback, an empty new view until the current reply and one copy of each paginated item. Enter and Space opened the bell. Escape closed it and restored focus. Synthetic pagehide and pageshow events in Chromium exercised the suspension path with three pending requests. The browser reported cancellation of pagination, preferences and devices before restoring one fresh view. These tests control HTTP timing and simulate page lifecycle events. They do not claim a physical browser-cache eviction or a new live-server authorization test.

The [store cases](../../clients/web/tests/unit/notification-session.test.ts) also hold promises through abort, reuse IDs across owners, release an obsolete owner after remount, exercise all four feed writes and check timer and listener counts. The [session tests](../../clients/web/tests/unit/session-notices.test.ts) cover a direct credential revision change outside a peer notice. The final guarded sequence passed 37 Node and 647 Vitest tests, 25 Chromium journeys with one worker and zero retries, Svelte diagnostics with zero errors or warnings, and both web and desktop builds.

The first dev-server start exceeded its existing timeout. One Settings test initially omitted the authenticated fixture and failed before reaching the page. A separate unit attempt hit two existing 10-millisecond fake DevTools readiness deadlines. The fixture was connected and the checks repeated under unchanged limits. [Storage evidence](../operations/DEVELOPMENT_STORAGE.md#december-31-notification-session-isolation-phase-8s) records cleanup.

## Hosted verification

[Implementation 2557e1c](https://github.com/cloudbyday90/Duskcue/commit/2557e1c951b128f22da0baabc7b20d2b4f39e4ea) passed all five new notification journeys in [the first full Chromium run](https://github.com/cloudbyday90/Duskcue/actions/runs/53051869922/job/164282388942). The suite passed 191 of 192 tests. The existing removed-link fixture omitted the account ID that the [server serializes](../../server/src/domains/notifications/types.rs). The client rejected that row before the keyboard test could use it. [Correction 7fa9c18](https://github.com/cloudbyday90/Duskcue/commit/7fa9c183fd67dda44ee69d9847dab5c9e0853624) supplies the fixture account ID and body in the [return-link test](../../clients/web/tests/e2e/return-links.spec.ts). All 12 local notification and return-link journeys then passed with zero retries. Production code and the ownership check stayed unchanged.

[Tonight qualification](https://github.com/cloudbyday90/Duskcue/actions/runs/53055341820) passed on the corrected commit, including Linux x64 and ARM64. [Shared web checks](https://github.com/cloudbyday90/Duskcue/actions/runs/53055341820/job/164287228971) repeated 37 Node and 647 Vitest passes with clean Svelte diagnostics. [Chromium](https://github.com/cloudbyday90/Duskcue/actions/runs/53055341820/job/164292854317) passed all 192 journeys, including the removed-link keyboard case and all five notification scenarios. The additional desktop fallback test passed.

[Windows WebView2 131](https://github.com/cloudbyday90/Duskcue/actions/runs/53055341820/job/164287228850) passed 19 groups. The digest-verified native report recorded 46 authenticated streams, zero errors and successful process cleanup. Both selected servers showed the notification badge and content from actual stream frames while their fixture metadata lists were empty. The failed credential adoption case admitted zero streams before sign-in.

[Client packaging](https://github.com/cloudbyday90/Duskcue/actions/runs/53055341593) passed for Windows, Linux and macOS along with iOS metadata and Android. The [initial Android job](https://github.com/cloudbyday90/Duskcue/actions/runs/53055341593/job/164287227584) timed out waiting for the Flutter extension after the app started. Shutdown was confirmed. Only [that job](https://github.com/cloudbyday90/Duskcue/actions/runs/53055341593/job/164291533141) was rerun. It passed 172 tests, the integration smoke test, confirmed shutdown and packaging under unchanged limits. [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/53055341684) and [copyright](https://github.com/cloudbyday90/Duskcue/actions/runs/53055341602) passed on their first attempts.
