# Phase 8T · Shared browser account transitions

## What can go wrong

[Owner rotation](EVENT_TAB_REVALIDATION.md) already tells peer tabs to verify the shared cookie. The [ordinary auth store](../../clients/web/src/lib/stores/auth.js) has separate setup, password, invite and passkey paths. The three sign-out paths revoke a session or the account's sessions, with an additional reauthentication code for the user settings endpoint. Previously ordinary transitions bypassed peer verification. [Notification isolation](NOTIFICATION_SESSION_ISOLATION.md) can retire the old feed only after the client observes a boundary. A peer can otherwise keep a live stream and cached profile while the browser sends another account's cookie.

A browser applies response cookies independently of the app's eventual handling of the body. [RFC 6265](https://www.rfc-editor.org/rfc/rfc6265.html) describes the race between simultaneous responses. [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) requires server invalidation on logout. [BroadcastChannel](https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API) and [storage events](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event) deliver hints within a storage partition. Neither can establish identity. [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API) require a secure context and cooperation from all participants.

## Decision, December 31, 2026

| Option | Benefit | Limitation |
| --- | --- | --- |
| Announce only | Quick response in active peer tabs | A missed signal leaves stale authority |
| Check the session before every write | Catches many changes | A different cookie can arrive between the two requests |
| Serialize all tabs with Web Locks | Avoids overlapping cooperating cookie writers | Unavailable on ordinary HTTP LAN origins. Holding a slow request can block sign-in |
| Bind requests to the verified session and also signal changes | The server can reject stale actions even with lost delivery. Tabs can retire promptly | Requires matching client and server support and explicit recovery on uncertainty |

Use the last option. Preserve [startup verification](EVENT_STARTUP_VERIFICATION.md), the existing profile and owner boundaries, native bearer adoption and existing resource ceilings. Keep the session identifier in memory and send the expected identifier only to the same-origin API. The server must still authenticate the HTTP credential and match its actual session. A precondition never authorizes a request. Legacy clients remain compatible.

On all three sign-out routes, a matching browser precondition opts into server revocation without a response that expires the shared cookie by name. An older response must be unable to overwrite a later login. The cost is that an already revoked HttpOnly value may remain until replacement or expiry. Deleting the database session is the security boundary. Unbound callers keep the existing cookie expiration behavior. A failed request cannot establish revocation.

## Lifecycle

Publish only origin and a random nonce through the existing channels. Keep the bounded duplicate history. Recheck the durable marker on return and before acting. A different account or session retires the current view. Never automatically adopt another account from local storage. Retire the previous stream and notification feed, invalidate profile work and detach the player locally. Prevent stale callbacks and cache deletion even if the next login uses the same account. Recheck through the existing bounded session-context read. An unavailable account check cannot authorize further actions. Never replay a mutation.

## Qualification plan

Hold real HTTP replies while switching tabs. Cover ordinary logout, full-account logout, sign-in to another account, a later login to the same account, a delayed logout, duplicated and missed signals, rejected bindings and stale cache writes. Check cancellation, redirects, keyboard-accessible status, cleanup and unchanged exposure of credentials. Use actual Chromium, the existing managed PostgreSQL and HTTP fixture and the normal guarded builds.

## Implementation boundaries

- The [login API](../../clients/web/src/lib/api/auth.js) signals a successful or indeterminate cookie issuance once, including setup, password, invite, passkey completion and reauthentication. A definite credential refusal does not announce a login. The wrapper also covers the reserved TOTP client function. Its [server handler](../../server/src/domains/auth/handlers.rs) is still unfinished.
- The [notice transport](../../clients/web/src/lib/household/session-sync.js) retains only an origin and a random nonce for each notice. The `account.` prefix distinguishes an ordinary transition from an owner rotation. A separate durable nonce allows [the tab](../../clients/web/src/lib/household/browser-account.js) to detect missed delivery at focus, visibility change, page return, event delivery and request boundaries. No credential, account, profile or session identifier is in either notice. Duplicates share the existing 64-entry window. A delayed hint can cause another check and grants no authority.
- The [shell](../../clients/web/src/routes/+layout.svelte) removes old controls and shows a localized [status message](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) during an ordinary transition. It retires the event source, notification feed, profile list, PIN prompt, viewing preferences and local player context. Profile callbacks check their originating lease. The [revalidator](../../clients/web/src/lib/household/session-revalidation.js) waits for a current session answer. A different account, a new session for the same account or unavailable evidence cannot reopen the old view.
- The [API client](../../clients/web/src/lib/api/core.js) uses `X-Duskcue-Session` on protected same-origin browser requests, refuses redirects, cancels outstanding work even when independent of the profile and checks ownership after body reads. The session-context request remains independent so it can inspect the actual cookie. [Server extraction](../../server/src/extractors/browser_session.rs) accepts a single canonical identifier matching the authenticated cookie session. The independent [playback cleanup path](../../server/src/domains/playback/commands/cleanup_auth.rs) checks it during resolution too. Mismatch returns the existing session-expired response. No operation is automatically repeated.
- The [auth store](../../clients/web/src/lib/stores/auth.js) handles all three sign-out paths. The user settings route still creates its reauthentication response. A later sign-in invalidates older cleanup. A rejected session cannot remove a newer cached identity. A full-account revocation applies to sessions present when the server executes it. No client guard can undo an already committed action.

## Remaining limits

The header is an optional consistency precondition requiring an updated server. Existing clients still clear cookies by name. Cookies can change independently of web storage and notifications can be unavailable. Tabs cannot retract prior responses or guarantee immediate removal of pixels in a suspended window. Browser-managed EventSource reconnects and media or image elements cannot set this header through the common API client. They need separate verification when both a notification and its durable marker are absent. The native desktop bearer flow keeps its current authority and origin rules.

## Local evidence

The [account journeys](../../clients/web/tests/e2e/account-tabs.spec.ts) reproduced the original fault with a peer stream still active after logout and no notice on either channel. With the fix, the peer closed its stream before the context read. During a different-account login it removed private content while that response was held. With both channels suppressed, the protected click started verification and sent zero writes. All 35 related Chromium journeys passed with retries disabled. [Unit coverage](../../clients/web/tests/unit/browser-account.test.ts) includes duplicate delivery, late expiry, unavailable authority on page return, independent reads, ambiguous responses and stale cleanup. The final web suite passed 37 Node and 663 Vitest tests.

The [real two-tab test](../../clients/web/tests/owner-client/shared-login.spec.ts) used the [PostgreSQL and HTTP harness](../../server/tests/household_client.rs). It held the logout response, confirmed the original session had already expired, signed the same account in again and released the reply. The HttpOnly cookie, server session and cached user survived. All four stale requests returned 401. The current full logout succeeded and the subsequent session check returned 401. The [owner journey](../../clients/web/tests/owner-client/household.spec.ts) also passed real WebAuthn registration, rotation, recovery and two successful stream openings.

The first real run observed a peer stream close before its second open and a 429 on the last logout check. The original stream response status was unavailable, so its cause remains unconfirmed. The fixture now records both stream statuses and allows replenishment between test phases at the existing server rates. The repeat passed both journeys in one worker without retries or changes to deadlines, quotas or authorization.

The shared web and desktop frontend builds passed. Svelte reported zero errors or warnings. Rust formatting, the focused extractor test, locked server check and all-target Clippy with warnings denied passed. [Storage evidence](../operations/DEVELOPMENT_STORAGE.md#december-31-browser-account-transitions-phase-8t) records the scope of cleanup.
