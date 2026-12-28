# Android ambient renewal response loss

## December 27, 2026 design

The [Android ambient contract](VOD_ANDROID_AMBIENT_MIGRATION.md) requires independent renewal during preparation, pause, seek and background playback. This increment follows [Stop recovery](ANDROID_AMBIENT_STOP_RECOVERY.md). It addresses a successful server renewal whose acknowledgement the native owner never receives.

Astra identified four gaps. A late renewal could write the clock and deadline after a timeout. A status read could restart renewal while playback was detached. A ready response could substitute another output without an accepted operation. Reattaching the same revision could give old controller callbacks authority over a new player.

## Decisions and tradeoffs

| Choice | Benefit | Cost |
| --- | --- | --- |
| Invalidate the renewal generation and retire media immediately | Late work cannot revive the viewer or advance the queue | A transient disconnect interrupts playback |
| Require a scoped Check, then explicit Play with fresh evidence | Status stays read-only and an expired lease cannot authorize delivery | The user may miss the remaining lease while deciding |
| Keep the exact Start and output in the existing journal until settlement | No extra viewer or recovery token | Cleanup can outlive lease expiry |
| Reuse one viewer for two separately observed losses | Demonstrates successful reattachment and expiry on the same server identity | The real test must wait through a renewal interval and a server deadline |

Use Rust and PostgreSQL for the lease and release decision, Kotlin and Media3 for resource ownership, and the existing Flutter screen for accessible recovery. Continue the fifteen-second single-flight cadence while authorized. A lost response suspends that cadence. A fresh status read must match the current session, Start, item, file, playback session and known output. Only a completed, bound seek may change that output. Successful Check keeps media detached. Play checks again before starting a new timer and attaching a fresh player. An expired viewer requires explicit Stop and verified settlement.

## Official guidance

The [HTTP retry rules](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2) support using the status resource after a lost response. A second renewal could extend the lease again. Use [Android elapsed realtime](https://developer.android.com/reference/android/os/SystemClock.html) across device sleep, preserving a conservative request-start bound on observed server time. [Media3 service ownership](https://developer.android.com/media/media3/session/background-playback?authuser=160) keeps release independent of screen presence. Apply [WCAG2ICT status messages](https://www.w3.org/TR/wcag2ict-22/) through the existing live region. Explain the next available action without moving focus.

## Acceptance

Keep the existing 22 journeys, standalone worker guard, shared thirty-minute native deadline and individual test budgets. Add one emulator stage with a bounded TLS witness. Drop two complete, successful renewals on the same viewer, separated by a refused Check, a successful read-only Check, a full idle renewal interval, explicit Play and newly decoded media. Wait past the second server deadline, verify refusal to resume and confirm final cleanup. Require the exact released output in PostgreSQL, unchanged personal history, and no additional Start. Verify malformed evidence, stale completion and installation isolation separately. Production attachment, shared caps, new recovery protocols and other clients stay out of scope.

## Findings during qualification

The first combined run passed the worker guard and twelve non-ambient journeys. The isolated ADB connection closed during the first ambient VM startup. A combined retry passed the worker and scope groups, then the interactive baseline reported an observation timeout before native attachment. A focused attempt reproduced the lost ADB forward. The device logs show a transport disconnect and reconnection. They do not identify the cause. The [Android ADB documentation](https://developer.android.com/tools/adb?authuser=1) distinguishes connectivity from readiness. Keep checking boot, device, process and exact forward identity. Do not adopt another connection or relaunch a command on a failed stage.

The next isolated attempt reached background playback and detached on a completed HTTP 200 renewal. Review found that both Start and renewal used a timestamp from before the database work that set the deadline. The [ledger correction](PLAYBACK_ADMISSION.md#receipt-timestamps-on-december-27-2026) samples the saved row and its observation together. The gateway checks the Start interval, the first ready deadline and each renewal independently. Android keeps its sixty-second bound.

Review also found that the presence of a pending seek ID could admit an unrelated revision on a failed or cancelled operation. Only an explicitly completed operation may supply a replacement ID. All other reads must preserve the known revision. The native probes cover missing operation authority and mismatched replacement evidence.

The [qualification guide](../ci/ANDROID_AMBIENT_QUALIFICATION.md#december-27-renewal-evidence) describes the independent evidence required for this change.

One later run received HTTP 503 for the initial HLS manifest. Another reached the first lost renewal but a teardown exception obscured the initial failure. Neither run counted as passing. The test harness now retains the primary failure, reports a concurrent disposal failure and limits extra diagnostics to qualification-only cleanup flags. The 503 and the masked assertion remain unattributed. No automatic replay or budget increase was added.

## Focused Android outcome

Run `4a1a31b0-e160-4d0b-85eb-4a10e2140ecf` passed all eleven ambient journeys in 663 seconds, including the new cold-app case. Windows commit peaked at 82.57% and owned private memory at 7.70 GiB. The managed root and emulator owner confirmed cleanup.

The gateway observed two extended deadlines for a single Start and output. Both responses were lost downstream. The app detached each time. A refused Check and then a successful Check left the viewer detached without renewal for a full interval. Explicit Play obtained a fresh status and decoded more frames. After the second loss the server deadline passed, Play stayed unavailable and Stop confirmed settlement. PostgreSQL independently attributed the four loss cases to four distinct viewers in addition to ten baseline viewers. All released with zero unsettled Starts, two completed seeks and a single interactive history entry. The ambient history sentinel was unchanged.

The verified qualification APK was `f2fdd1a63a62434095b110b17437a26c2e674b64bae0227415b7308cfc247ace` from mobile input `42d3bf8c90e36cf54c3bbd78fc76c18b07d99b598700184f63f0519652005ee3`. The backend input was `a8c2740042704bf21c01105e99748495e10756bf6b997fc86335825921097190` and host tool input was `f0a1307fc99b0d1485473daa9089641232c9392b1f89779b4d8a4a58f33346fd`.

## Regression evidence

Implementation `2b7088b5a881e3167ee85092fc6c3afb6c270311` on main contains the tested client, ledger and qualification tooling. Production attachment and shared-cap enforcement remain disabled.

Flutter analysis and formatting passed. All 167 Flutter tests and 56 applicable host tests passed, with two platform-specific skips. Both APKs matched the final mobile input. Only the qualification package contained the test CA, detachment check, cleanup diagnostics and service-release probe. The production-flavor debug APK was `4bf1693370378a743f6f32af7dcacad02de609e36aa3ce9ce4b09627c46c4da7`. Flutter warned about future Android Gradle and Kotlin plugin support. No dependency or build validation change was made.

Combined attempt `fd10a6de-cd12-42ce-b810-907339c1e020` passed the worker, scope, interactive and relay groups plus the renewal, background and controls journeys. Automatic advancement then reported playback uncertainty after 142 frames. This viewer had nine successful manifest reads, two successful renewals and only one media segment request. The corresponding focused case fetched two segments after one manifest read. The traces do not establish why the second segment was never requested. Cleanup completed. Keep this attempt separate from any passing evidence.

Combined attempt `496e45a6-05ce-4c0c-ad39-b1d0f7c85fb4` passed the worker, scope and interactive groups. The relay bootstrap could not confirm the qualification process identity. It stopped before the first relay assertion and verified root cleanup.

Attempt `abce915b-5f80-4c22-a96b-3ff1556d8d07` confirmed APK identity but the scope bootstrap command reached its deadline before the first journey. Root cleanup completed.

### Combined gate remains incomplete

This heading records the December 27 result. The [December 28 combined pass](VOD_SETTLEMENT_READS.md#combined-android-outcome) supersedes it for current qualification.

Final run `9b35e085-2857-4724-8719-1b7fdaa08ea5` matched the focused APK, mobile, backend and host tool inputs. It passed the worker guard, both scope journeys, eight interactive journeys, both relay journeys and six ambient journeys including renewal, advancement and cold restore. All 23 journeys thus passed across matching runs. No combined run passed all 23.

During `ambient-scope`, the profile switch returned 200, withdrawal returned 202 and the native settlement read returned 200. The independent settlement GET at `clients/mobile/integration_test/ambient_journeys.dart:222` then received a complete HTTP 503 with `VOD_COMMAND_006`. The gateway did not inject this response. The run stopped before the ambient group's independent database assertions. The trace establishes neither a leaked viewer nor the cause of the refusal.

The final run lasted 1,456 seconds with 411 seconds remaining on the shared native deadline. Windows commit peaked at 87.67% and owned private memory at 6.80 GiB. Group and root cleanup completed. The [storage record](../operations/DEVELOPMENT_STORAGE.md#december-27-renewal-qualification-cleanup) covers disposal of the isolated emulators.

## Next increment

The [December 28 investigation](VOD_SETTLEMENT_READS.md) follows the independent profile-switch observation through credential validation, PostgreSQL and commit.

First, trace the profile-switch settlement refusal through the authenticated request, admission, database lookup and response. Record bounded error categories and phase durations. Reproduce with the same withdrawal and independent read, correct the demonstrated cause and require a clean combined run. Preserve the independent assertion and all deadlines.

Capture bounded phase durations, process identity outcomes, playlist revision and segment counts, encoder completion and the public Media3 error category. Avoid URLs, response bodies, raw exceptions and credentials. Correlate those observations for the same output to distinguish slow publication from loader or decoder failure. Retain the current budgets and fail closed on missing ADB identity. Then exercise profile and stronger scope changes during pending journal and player release work.
