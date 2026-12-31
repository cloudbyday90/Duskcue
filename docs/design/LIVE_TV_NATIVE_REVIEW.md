# Phase 8O · Native Live TV management reviews

## Objective and boundaries

Extend the [household selection regressions](LIVE_TV_DIALOG_LIFECYCLE.md) to the existing isolated Tauri qualification on Windows. Exercise both server selections, including the actual same-document server transition. Keep the existing [management permissions and proof rules](IPTV_MANAGEMENT_CLIENT.md). The application still talks to synthetic API fixtures and uses the isolated native keyring. Preserve the current zoom, media, accessibility, cleanup, timing and resource checks. No new capability or production endpoint is needed.

## Evidence and recommendation, December 31, 2026

| Choice | Benefit | Limitation |
| --- | --- | --- |
| Browser-only fixture | Forces callback order cheaply | Cannot verify WebView2 focus, selected native origin or keyring use |
| Native checks with fixed delays | Little fixture code | Cannot prove the status response arrived while the review was open |
| Native fixture with one held status request | Observes the actual keyboard, dismissal, response and cancellation order | Requires release on every exit and independent transport assertions |

Use the existing [Playwright WebView2 connection](https://playwright.dev/docs/webview2) to the isolated app. [Tauri capabilities](https://v2.tauri.app/reference/acl/capability/) limit native permissions. Keep the existing window-specific zoom permission. [W3C H102](https://www.w3.org/WAI/WCAG22/Techniques/html/H102) informs the keyboard, Escape and return-focus checks. Use [Playwright request events](https://playwright.dev/docs/api/class-request) for the attempted request and cancellation, separately from successful fixture writes. Follow [Microsoft's WebView2 process guidance](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/process-related-events?tabs=win32cpp) when verifying shutdown before removing disposable data.

## Acceptance

* In each context, prove the selected household and source fields are clean. Hold a real status read while editing synthetic source URLs, origin, addresses and policy. Open a household change from the keyboard, deliver status, verify retention and Escape, then repeat and explicitly discard. Verify empty drafts in the new and original households.
* Leave the primary management screen with unsaved edits and a pending status request. Require an explicit discard and observe cancellation before continuing the same-document switch. Check both credential slots and server-specific requests, including a request to the other allowed fixture origin.
* Count attempted and accepted management writes separately, including refused requests. Keep the existing setup mutations. Accept none from the review journeys. Keep synthetic inputs and bearer values out of recorded results. Retain the original 400% RTL focus and reflow checks.
* Use the existing [guarded build and qualification sequence](../ci/TESTING_MEMORY.md). Record actual outcomes, limits and cleanup. A successful run cannot prove screen-reader speech, OS scaling or real backend authorization.

## How the checks work

[Management review journeys](../../clients/web/tests/native/qualification-management-review.mjs) use the production forms, selected server and Playwright keyboard input. The [fixture audit](../../clients/web/tests/native/qualification-management-audit.mjs) holds only the targeted GET. With the review open it releases the response and requires the visible refresh result before Escape. A second selection and Enter on Discard must leave clean inputs in both households. The harness inspects the actual selector outline and exposure as well as the existing RTL source focus at 400% zoom.

The earlier profile exercise revokes proof, so [server switching](../../clients/web/tests/native/qualification-connection.mjs) first observes locked management and unlocks through the password screen. Verify a new keyring value before editing. Start the same-document marker on Live TV, leave via the user menu, discard and require the held status request's own WebView2 abort event. A network failure cannot substitute for cancellation. Assert the original SSE connection closes, the new one stays open and the two keyring slots retain their respective identities.

[API observation](../../clients/web/tests/native/qualification-api.mjs) checks attempts before fixture handling. Every relevant request must target the selected fixture origin with the corresponding current bearer. A reconnect with the preceding credential on the same origin's event stream may reach the normal 401 response. A retired credential never authorizes management. Count eight successful setup operations in order on each origin. During review any attempted management write fails the run, even if it never reaches a successful receipt.

The [Tauri IPC transport](https://v2.tauri.app/concept/inter-process-communication/) also carries the legitimate keyring command. When the engine exposes a write, the audit verifies its [runtime-generated URL](https://v2.tauri.app/reference/javascript/api/namespacecore/), POST method, exact payload fields, selected origin and current token. Draft markers are forbidden on requests. Check URL, history state, cookies, DOM values and both web storage areas for carryover. Compare credentials as booleans and suppress failure screenshots while private drafts could be visible. [Audit tests](../../clients/web/tests/unit/native-management-audit.test.ts) exercise wrong-server traffic, mismatched credentials, duplicate holds, unrelated failures, teardown and redaction.

## Local results

Six fresh identities were built on Windows. Three early runs caught test assumptions. The first treated the prior same-server SSE credential as foreign during rotation. The second tried to edit after a profile change had locked management. The fourth counted a legitimate local keyring command as an outbound credential. Preserve those distinctions in the harness. The third run passed the review flows and the fifth and sixth passed with stricter abort and keyring checks. Each launch used a new manifest, native executable identity, origins and isolated WebView2 data. No extra retry or timeout was added.

The final WebView2 159.0.4402.78 run took 79.7 seconds. All 18 groups passed with 52 captures, two cleared fixture credentials, zero page or transport errors and verified process teardown. Both household selectors had visible, fully exposed keyboard focus. Each RTL surface at 400% zoom measured 320 CSS pixels with equal client and scroll widths of 316 pixels.

| Review interval | Audited reads including context | Management writes | Held status |
| --- | ---: | ---: | --- |
| Primary | 29 | 0 | Delivered during review |
| Leaving for server settings | 10 | 0 | Aborted on navigation |
| Switched | 29 | 0 | Delivered during review |

Each fixture separately accepted eight expected setup operations. The audit observed three keyring writes by the end of each server's management group. The primary switch required another fresh proof afterward. No cross-origin credential, submitted draft or unexpected write was observed. The final run's retained JSON and log files contained no synthetic draft, handoff, password or bearer markers. The static and Node web builds passed, Svelte reported zero diagnostics, and 37 Node tests plus 594 Vitest cases passed.

## Hosted verification

The [first Windows job](https://github.com/cloudbyday90/Duskcue/actions/runs/53009058903/job/164133998885) exercised WebView2 131.0.2903.86. The native keyring rotated but the browser observer saw zero keyring POSTs. Requiring a positive request count made the test depend on IPC visibility. Read both slots through the native bridge immediately before and after each management group. Require the selected credential and either an empty second slot before switching or the distinct, correctly scoped pair afterward. Keep exact checks on every visible IPC write and report its count separately. The sixth local launch passed all four slot comparisons. The reason for the visibility difference remains unproven.

The [corrected Windows job](https://github.com/cloudbyday90/Duskcue/actions/runs/53010893216/job/164148847754) passed all 18 groups on that same engine in 74.7 seconds of app exercise. Both management groups passed their before and after keyring checks with zero visible IPC writes. Each recorded eight expected setup operations, 29 review reads, zero review writes and a delivered status. Leaving the primary server involved seven reads, zero writes and a confirmed abort. Read counts describe each run and may vary. Both selectors had visible, fully exposed focus. At 400% zoom the RTL management views measured 257 CSS pixels with equal scroll and client widths of 253 pixels.

The hosted archive matched the reported commit, run, byte length and SHA-256 digest. Its report recorded 54 captures, zero page or transport errors, verified process shutdown and two cleared fixture credentials. All 16 text diagnostics checked were free of synthetic private markers. The original event stream closed and the selected server had a single active stream.

The [initial Android packaging job](https://github.com/cloudbyday90/Duskcue/actions/runs/53009058989/job/164133998582) failed reading the downloaded API 36 system image before app launch. The [Android job for the corrected commit](https://github.com/cloudbyday90/Duskcue/actions/runs/53010893250/job/164140161270) completed the integration smoke test and package builds.

The [browser job](https://github.com/cloudbyday90/Duskcue/actions/runs/53010893216/job/164157056491) passed all 179 cases, including 17 Live TV management cases, and the static fallback. The late-status and native dismissal regression took 1.6 seconds. The log reported no retry or flaky result. Both Linux playback jobs and the shared web checks also passed.


## Remaining risks

[Phase 8P](EVENT_CREDENTIAL_ROTATION.md) traced the same-origin rejections below to premature client dispatch. The current native audit rejects every previous bearer, including on the event route. The counts below describe the Phase 8O baseline.


On each of the final local and hosted runs, the fixtures rejected five event-stream requests using a preceding same-server credential with HTTP 401. Three were on the primary and two on the switched server. Each final stream authenticated. In both request records, each rejection appears between the owner password request and the authenticated session-context request. The observations alone cannot distinguish an already dispatched request from a fresh connection attempt.

Phase 8P should trace [credential replacement](../../clients/web/src/lib/household/credential-replacement.js), the [layout's connection effect](../../clients/web/src/routes/+layout.svelte) and [event transport](../../clients/web/src/lib/events/transport.js) with redacted ordering markers. Separate dispatch from arrival, test delayed adoption and failure, keep server switching isolated and require one current authenticated stream after success. Preserve rejection of revoked credentials, bounded backoff and the existing deadlines.

These measurements cover fixture traffic visible to Playwright and the native commands exercised here. Other transports, real servers, screen reader output and engines beyond WebView2 require independent verification. Recheck the keyring URL, payload shape and Chromium abort signal when Tauri or WebView2 changes.
