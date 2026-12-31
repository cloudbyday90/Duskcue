# Live TV household selection and review dialogs

## Phase 8N, December 31, 2026

The [hosted browser job](https://github.com/cloudbyday90/Duskcue/actions/runs/52951234942/job/163953534355) reached its 30-second test limit waiting for Discard changes after Escape and a second selection. The existing retry passed. Eight independent local Chromium executions of the original test at `d64a34b` also passed with retries disabled. That job has no event timeline to prove which interleaving occurred.

## Failure model and recommendation

The [HTML dialog algorithm](https://html.spec.whatwg.org/multipage/interactive-elements.html) closes the modal synchronously and queues a later close event. The previous frame reused a dialog and a mutable answer callback. A second selection could install its callback before the earlier close event arrived. The old event could then answer the new question with a refusal. A longer wait cannot restore a dismissed question.

Keep the [management contract](IPTV_MANAGEMENT_CLIENT.md) and native modal behavior. Give each question its own dialog element, answer and return-focus target. Settle once. Refuse overlapping reviews. Ignore obsolete callbacks, including delayed focus work. Cancel on scope reset, proof expiry or teardown. Use the household selector as the explicit invoker even when selecting an option did not move browser focus. Keep secret values in the form and out of the review state.

| Approach | Benefit | Cost |
| --- | --- | --- |
| Wait for the previous close event before accepting input | Reuses the node | Can drop a legitimate second choice or require a queue |
| Reuse the node and inspect its open flag | Small change | The same node can be closed while the next review awaits rendering |
| One keyed native dialog per question | Browser events have an unambiguous owner, including chained confirmations | Creates a short-lived element for each explicit question |

Follow [W3C technique H102](https://www.w3.org/WAI/WCAG22/Techniques/html/H102) and [WCAG focus order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html). Start on Keep editing. Escape preserves the selected household and its drafts. Return focus to the invoking control when available and use the management heading when the control disappears. An explicit discard clears the old forms before a new household can use them.

## Verification plan

Exercise the native close ordering directly and separately test real keyboard interaction. Check both feed fields with synthetic values, inspect outgoing management requests and confirm that switching households never writes. Include grant expiry and sequential confirmation paths. Keep the original test, browser limits and [Playwright actionability checks](https://playwright.dev/docs/actionability). Run independent repetitions with zero retries and record residual risks.

## What changed

The [frame](../../clients/web/src/lib/components/LiveTvManagementFrame.svelte) keys a [native review dialog](../../clients/web/src/lib/components/LiveTvReviewDialog.svelte) by its pending request. The native close listener captures its owner at mount and is removed at teardown. The frame compares request identity before answering, drops stale focus work when another review is open and refuses an outstanding question when the controller's secret epoch changes. The [administrator page](../../clients/web/src/routes/settings/live-tv/+page.svelte) restores the current selection immediately and passes the selector as the focus target. Approval still goes through the existing discard and metadata load paths. No HTTP, permission, command, translation, package or workflow contract changed.

## Regression evidence

Both new ordering checks in the [management suite](../../clients/web/tests/e2e/live-tv-management.spec.ts) failed against the unchanged application with zero retries.

* The deterministic check dispatches a cancelable cancel event and another selection in one JavaScript task. A capturing listener on the first dialog observed a second open dialog at native close delivery. The second Keep editing button was then gone. This uses the browser's queued close event. A separate keyboard journey sends a real Escape.
* The product flow edits policy and credentials, chooses replacement, then accepts the draft discard. The distinct Replace assignment confirmation disappeared without a decision. The test cancels that second review and requires zero submitted or accepted writes.

The first local management run after the fix passed both cases and 13 others. The self-household test failed to reach Unlock household management. Its prior assertion accepted the disabled Save button both during submission and after grant revocation. The test now waits for the existing saved status before asserting the lock and navigating. This removes an ambiguous readiness signal. The failed run did not capture the exact click time relative to completion.

During a five-pass run, the second keyboard execution lost the playlist value. The run stopped after 28 passes and one failure. A controlled regression held the assignment's initial refresh-status response while editing both a source and a destination. Both values existed before delivery. After the status update and native dismissal the playlist was empty. The forms' reset effects could observe every controller publication through the property getter, including successful status reads with no credential change.

The page now passes a [derived scalar](https://svelte.dev/docs/svelte/%24derived) for the secret epoch. An unchanged value suppresses downstream resets while expiry, discard, writes and scope changes still invalidate secrets. The regression checks both drafts before status, after status while the dialog is open, and after native dismissal. The [source form](../../clients/web/src/lib/components/LiveTvSourceForm.svelte) also captures its operation alongside the validated pair before awaiting a discard that can destroy the form. This avoids reading the old computed assignment flag from a destroyed component.

The keyboard journey tabs to the selector, changes it with Arrow Up, visits both actions with Tab and Shift+Tab, then escapes and checks the original value, focus and five drafts. Another Arrow Up and an explicit Enter on Discard select a different household. Returning to the original shows clean fields. The test checks synthetic draft markers against the URL, history state, web storage and API fixture records. The empty-selection path checks removal of forms and focus on the page heading. Grant expiry with a question open clears credentials, dismisses the question and leaves the selection unchanged.

## Local result and remaining limits

The final Windows Chromium run passed all 17 management tests five times each (85/85, one worker, retries disabled, 2.9 minutes). The original target-selection case took 1.1–3.0 seconds and the keyboard case 1.4–2.1 seconds under the unchanged 30-second test limit. Both ordering regressions and the late-status case passed every time. The runtime warning about reading a destroyed derived value disappeared. No new sleeps, retry policy, test exclusions or deadline changes were introduced.

Reproduce from the repository root with the existing guarded runner and an unused ignored output directory.

```powershell
node --max-old-space-size=128 scripts/testing-memory/run.mjs web-e2e live-tv-management.spec.ts --retries=0 --repeat-each=5 --max-failures=1 --reporter=list --output=../../.cache/testing-memory/live-tv-review-reproduction
```

The deterministic test fixes event ordering for diagnosis. It does not measure how frequently real users encounter that ordering. The observed native behavior is Chromium-specific evidence. The management API fixture records requests and writes, without testing server authorization or touching a real household. Dedicated native WebView2, other browser engines and assistive technology remain separate checks.

## Hosted outcome

Signed implementation [`b709b5a`](https://github.com/cloudbyday90/Duskcue/commit/b709b5aabf39197f2c901361b1c478737e358600) passed the [hosted browser job](https://github.com/cloudbyday90/Duskcue/actions/runs/52999458745/job/164111371907) on its first workflow attempt. The list report recorded 179 passes in 6.2 minutes, with no flaky cases. All 17 Live TV management cases ran once. The original target change took 996 ms, keyboard discard took 1.2 s, immediate reselection took 1.0 s, chained replacement took 994 ms and late status took 1.1 s. Static fallback passed separately. The existing retry configuration was unchanged.

The [Windows WebView2 job](https://github.com/cloudbyday90/Duskcue/actions/runs/52999458745/job/164101719352) passed both selected-server management journeys. Its [existing native check](../../clients/web/tests/native/qualification-live-tv-management.mjs) exercises Escape on destination revocation. The new household reselection and late-status checks run in Chromium. Extend those checks to the two native server contexts next. The earlier [rotation write-count observation](../security/DESKTOP_DBUS_COMPATIBILITY.md) did not recur and remains unattributed.

[Phase 8O](LIVE_TV_NATIVE_REVIEW.md) defines the follow-up WebView2 qualification for both server contexts.

The [phase record](../../BUILD_ORDER.md#december-31-live-tv-household-selection-phase-8n) links the remaining jobs and [storage record](../operations/DEVELOPMENT_STORAGE.md#december-31-live-tv-phase-8n-maintenance).
