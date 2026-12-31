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

The [initial Android packaging job](https://github.com/cloudbyday90/Duskcue/actions/runs/53009058989/job/164133998582) failed reading the downloaded API 36 system image before app launch. This provides no Android playback result.

## Remaining risks

The fixtures rejected five event-stream requests using a preceding same-server credential with HTTP 401. Three were on the primary and two on the switched server. Each final stream authenticated. Investigate the ordering of token rotation, cancellation and reconnection separately. A server rejection does not establish that the client avoided every stale attempt.

These measurements cover fixture traffic visible to Playwright and the native commands exercised here. Other transports, real servers, screen reader output and engines beyond WebView2 require independent verification. Recheck the keyring URL, payload shape and Chromium abort signal when Tauri or WebView2 changes.
