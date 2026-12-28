# Android interactive qualification diagnostics

## December 28, 2026 review

Four [combined runs](../design/ANDROID_AMBIENT_SCOPE.md#qualification-results) stopped during interactive playback. The old evidence cannot tell whether an ADB invocation timed out, the forwarded endpoint disappeared, or an HTTP response refused one particular command. Neither high CPU load nor an unrelated database delay proves causation.

Astra identified a cleanup gap in the [bootstrap](ANDROID_DRIVER_BOOTSTRAP.md). Writing readiness evidence after handing off the return value can throw before the caller receives its cleanup handle. A VM request could also be created before checking the remaining time. Resolve these ownership defects as part of the existing qualification contract. The service, mobile application and playback policy stay unchanged.

## Options

| Approach | Benefit | Cost and decision |
| --- | --- | --- |
| Retain complete platform dumps and driver errors | More context after unexpected failures | May expose credentials, identifiers or unrelated app state. Reject |
| Record named phases and typed outcomes at the owner | Separates command, transport, identity, player and cleanup failures | New bounded observers require adversarial tests. Recommended |
| Increase deadlines or relaunch | Could mask transient load | Changes the tested behavior and weakens evidence. Reject |

## Recommended stack and evidence boundaries

1. Keep the [ADB](https://android.googlesource.com/platform/packages/modules/adb/%2B/refs/heads/master/docs/user/adb.1.md) serial, private server and no-rebind forwards. Verify process start, boot, PID, command identity and exact mapping before and after the paused VM probe. Bound every forward inventory before parsing it. Retain actual process and stream closure as required by the [Node child-process lifecycle](https://nodejs.org/api/child_process.html). Keep primary and cleanup failures independent even if writing evidence fails.
2. Record fixed host steps and outcomes. Use monotonic durations in each process, following the measurement guidance in [W3C High Resolution Time](https://www.w3.org/TR/hr-time-3/) and [Dart Stopwatch](https://api.dart.dev/dart-core/Stopwatch-class.html). Do not subtract device time from host time. Existing absolute deadlines remain authoritative.
3. Use the existing Flutter integration entry point and real HLS controller. Distinguish command refusals, active attachment, player initialization and playback. Record a bounded local ordinal, never an output ID. Preserve the first failure independently of later cleanup. Accept only finite labels and valid [HTTP status codes](https://www.rfc-editor.org/rfc/rfc9110.html). An absent HTTP response must stay distinct from a refusal.
4. Follow [Android logging guidance](https://developer.android.com/privacy-and-security/risks/log-info-disclosure?authuser=63). Keep new evidence free of paths, identifiers, arguments, URLs, credentials, arbitrary errors, bodies, media metadata and raw platform output. Retain required private identity receipts separately. Measurements never authorize playback or satisfy a scenario assertion.
5. Preserve the existing SDKs, memory guards, 5-second ADB command bound during driver bootstrap, 30-second bootstrap and attachment observers, three-minute test, 240-second stage, 16 MiB shared output limit and 30-minute suite. Require the encoder guard and all 24 journeys together. No application retries, driver relaunch or extension of a deadline.

## Verification plan

Test injected command failures, forward loss and foreign ownership, evidence-write failures, closed budget before VM requests, split and malformed log input, credential exclusion, first-failure retention and replacement identity. Run host and Flutter checks, build the isolated APK, run the complete Android suite against PostgreSQL and FFmpeg and retain separate outcomes. Clean only confirmed disposable resources under the [storage policy](../operations/DEVELOPMENT_STORAGE.md).

## Reading the evidence

- The [host observation](../../scripts/testing-memory/android-observation.mjs) in each stage's `stage-budget.json` stores wall deadlines separately from elapsed durations. The phase totals cover measured operations. They exclude work between steps. The slowest bootstrap step and first primary and cleanup failures carry the phase, step, elapsed milliseconds and bootstrap time left when the step began. A missing mapping differs from an inventory the owner could not read. A foreign or malformed table cannot authorize removal.
- The [forward owner](../../scripts/testing-memory/android-debug-forward.mjs) bounds the inventory at 65,536 bytes, uses exact mapping checks and verifies listener closure. The [bootstrap](../../scripts/testing-memory/android-driver-bootstrap.mjs) keeps responsibility through readiness persistence. If a write fails it still attempts both log and mapping cleanup. VM reads check their remaining time before opening a request.
- The [test player](../../clients/mobile/integration_test/playback_observation.dart) uses the existing controller factory with the same HLS and background options. Its events identify the journey step and player generation at observation. A begin event without a completion means completion was not observed. The timer for a frame sample measures time to observed playback progress before a separately verified authored frame. It cannot measure the exact hardware decode time. Replacement assertions now require an initialized, undisposed and unquarantined player with a new matching output.
- The [transport observer](../../clients/mobile/integration_test/observed_transport.dart) returns the original futures and retained reads. It observes the first failed request, including expected failures during fault injection. A zero status means no valid refusal status was observed. Configuration and status reads can fail during a seek, so distinguish the request operation from the test step.
- The [PID-filtered parser](../../scripts/testing-memory/android-player-events.mjs) accepts up to 48 sequential events of at most 128 characters. The app reserves four positions for exceptional outcomes. Events carry local ordinals and bounded durations. The saved `app.log` is a structured summary with column names, lifecycle phases and optional approved ambient cleanup booleans. The SDK driver log retains a fixed result category. System failure diagnostics contain aggregate counts only. These counts may include unrelated processes and cannot identify the cause of a failure.

## Combined acceptance

On December 28 the Windows encoder guard and all 24 emulator journeys passed together on `121b77a8-daf5-4f65-bb75-6f246eb611a6` with real PostgreSQL, HTTP, TLS and FFmpeg. The final monitored process completed with about 198 seconds left against the original shared deadline. All four suites recorded the same tooling digest. The 24 stage receipts had no primary or cleanup failures, and contained at most 939,797 counted output bytes per stage. The longest stage was ambient renewal loss at 139,293 ms. Peak test-owned private allocation was 7.95 GiB and peak Windows commit was 79.74 GiB. The [cleanup record](../operations/DEVELOPMENT_STORAGE.md#december-28-interactive-diagnostics-cleanup) covers all three attempts.

| Group | Observed result |
| --- | --- |
| Scope, 2 journeys | Four viewers released, four history records, zero unsettled Starts |
| Interactive, 8 journeys | Decoded authored media, verified replacement, background return, storage, lost responses, worker recovery and confirmed release |
| Relay, 2 journeys | Two viewers released, two histories, two quality changes, zero unsettled Starts |
| Ambient, 12 journeys | Fifteen viewers released, two completed seeks, one personal interactive history, unchanged ambient sentinel and zero unsettled Starts |

The parser retained 112 typed events. In the baseline, player initialization took 4,590 ms at Start, 2,566 ms after seek, 1,851 ms after reconfiguration and 1,838 ms on resume. The injected lost Start response recorded uncertainty and status zero. A local test exercised 409 and 503 attribution. The live run did not reproduce the earlier HTTP refusal. Use these initialization times only as observations from that run.

| Verified input | SHA-256 |
| --- | --- |
| Backend qualification | `c34697be51eba60ffb1e1a4e90780dd0e7d457256a2da005d2a026798c4dffa2` |
| Android host tools | `37a22412c4e0da2adc85a0f952c35e5d8aac9aa22af62178e23f2169f4e9a233` |
| Flutter source | `926af7c519d45bebd1b292b7b00da2576befe814b8fb691d9fe3322d678ca9b7` |
| Qualification debug APK | `8fa02185a38bad2458230c08c3c913487493663e50f7b51ffc69ffd07ef8249b` |
| Production debug APK | `19b5f2aa31b699c2244c065efec9876b07e2c0278c5bfba6077261d708e01772` |

Both package identities passed. Only the qualification archive contained the Dart observation marker, the scope probe and latch control, and the fixture CA. The production APK hash matches the previous build. Host tests passed 62 cases with two platform skips. Flutter analysis and formatting passed. The first Flutter run saw a cancelled loopback connection and a trickled header observation at 7,949 ms. All 15 targeted tests and then all 170 Flutter tests passed without changing those bounds.

## Earlier attempts and follow-up

- `53d88bbc-e07f-433f-a64e-9cab3a7eb340` passed the worker guard before the Windows monitor stopped the first scope case. The measurement was 10,831 ms old against a 10,000 ms guard. There is no completed stage report for this interrupted process.
- `79c06d70-8c1f-4812-93ab-31bfe43156b3` passed the worker and scope cases. The VM isolate read failed after 449 ms with 21,841 ms available at its start. Cleanup separately observed a missing forward. ADB logged a transport read failure. The outer owner verified emulator retirement. This finding led to distinct reset, connection refusal, timeout, incomplete response and invalid payload categories for the final run. The available evidence cannot assign the earlier failure to one of those new categories.

Keep the fixed summaries and existing budgets. They reduce disclosure and show the failing boundary, but omit free-form exception detail. Investigate recurring ADB disconnects with this evidence before changing transport policy. Keep production attachment and shared caps off. Prioritize the [patched web dependency migration](SVELTEKIT_3_UPGRADE_REVIEW.md#december-27-review) separately.
