# Android ambient playback during scope changes

## December 28, 2026 decision

Implement the existing [journal and scope contract](VOD_ANDROID_AMBIENT_MIGRATION.md#journal-and-scope) in the application owner. The [household checks](VOD_HOUSEHOLD_WAITS.md#recommendation-and-next-work) remain authoritative. Android interactive playback, legacy negotiation, unrelated devices and the production rollout keep their existing boundaries.

Astra's review found three gaps. Normal writes could recheck a weaker cleanup identity after a switch. A drain could miss work admitted by a still-running command, and a stronger change could leave a journal behind when restoration had no runtime yet. A retiring player could keep buffered audio, controller metadata, a bearer-bearing fallback or a service notification visible.

| Approach | Benefit | Cost and decision |
| --- | --- | --- |
| Immediately invalidate playback and retain completion in the app owner | Stops new use and lets navigation proceed while cleanup runs | Another ambient Start must wait. Recommended |
| Wait for all I/O before acknowledging the switch | Simple ordering for callers | Blocks account navigation on a player or filesystem. Reject |
| Discard state when the screen or service goes away | Faster apparent cleanup | Loses outstanding ownership and can revive stale work. Reject |

## Implementation and security

1. Invalidate playback and advancement as soon as Flutter reports a boundary. Detach the surface, pause the native player and remove its published session and metadata on the application thread. Keep release, loader, HTTP, storage and worker obligations tracked. Fence delayed fallback and service callbacks to the current owner. An old Stop cannot follow a later identity.
2. Check ordinary journal writes against the captured playback epoch and reserve cleanup authorization for explicit cleanup. After producers finish, drain their child work again. Read back the actual serialized file under the same owner. Drop a proven unsent Start. Keep possible dispatch and withdrawal evidence for authenticated same-session cleanup only. Keep failed or corrupt storage quarantined. The 4 KiB limit, one writer and observer timeouts stay in force.
3. A stronger change revokes the old authority even if the same credentials return before cleanup completes. Clear valid local evidence only after owned work settles. Preserve an unauthenticated cold launch until an actual authenticated session can reconcile it. Never send an old request, auto-replay a command, or claim server release based solely on a local clear.
4. Keep an explicit, accessible recovery status with stale identifiers and media details hidden. Separate view detachment from public player release and application-owned thread completion. Private Android audio, codec, HTTP and TLS internals remain outside that guarantee.

## Sources and recommended stack

- [Android AtomicFile](https://developer.android.com/reference/android/util/AtomicFile?authuser=471) requires caller serialization. Keep one private journal lane and read-back after replacement.
- [ExoPlayer threading](https://developer.android.com/media/media3/exoplayer/hello-world?authuser=8&hl=en) requires one application thread with the UI on main. Keep Media3 and background work on the existing locked versions.
- [Flutter MethodChannel](https://api.flutter.dev/flutter/services/MethodChannel-class.html) orders calls on the channel. Completion across separate operations still needs identity checks. [CompletableFuture](https://docs.oracle.com/en/java/javase/24/docs/api/java.base/java/util/concurrent/CompletableFuture.html) cancellation can complete a future exceptionally while owned work continues.
- [WCAG2ICT 4.1.3](https://www.w3.org/TR/2025/NOTE-wcag2ict-22-20251211/) supports announcing status changes without moving focus. Verify Flutter semantics and recovery controls. This does not establish TalkBack behavior on every device.

## Acceptance

During the first native attempts a simulated lost renewal coincided with an unconfirmed local release. Record only which public release step first failed, whether a player timeout occurred, and whether frames reached the native player. Expose those flags through the qualification channel only. A timeout or any failed cleanup step still quarantines playback.

Preserve the standalone worker guard and all existing Android journeys. Add controlled real journal and release waits in the qualification flavor, with finite off-main waits and no production controls. Exercise profile changes before and after dispatch, stronger changes, late completion, confirmed release, host retirement and exact database attribution. Verify no extra Start or withdrawal and no personal history. Keep locked SDKs, shared deadline, memory guard, operation capacities and production-off behavior unchanged.

## Implementation outcome

The [owner](../../clients/mobile/android/app/src/main/kotlin/com/duskcue/mobile/ambient/Owner.kt) distinguishes ordinary writes from cleanup writes and drops the legacy fallback when dispatch becomes possible or scope changes. The [scope handler](../../clients/mobile/android/app/src/main/kotlin/com/duskcue/mobile/ambient/ScopeFence.kt) waits for existing producers and their child I/O, checks the stored record and repeats reconciliation if the epoch changed. A stronger boundary remains latched through rapid identity changes. If restoration was interrupted without a runtime, valid retained data still clears after a stronger change. A profile switch can return the Start identifier for a same-session cleanup check after local retirement. It cannot return the previous title, playback position or output ID. During the switch even that Start ID is withheld.

The [output owner](../../clients/mobile/android/app/src/main/kotlin/com/duskcue/mobile/ambient/Output.kt) requests pause and revokes the controller state on main before releasing the session, facade and player. It attempts each public release even after an earlier failure, joins owned work and preserves failure. The service removes the retired notification after confirming the owner is idle. The [player screen](../../clients/mobile/lib/screens/ambient_player_screen.dart) makes the recovery message a live region. The widget test checks that a late Stop cannot navigate a different viewing session and that the announcement and Check status action remain available.

## Qualification results

The [native test protocol](../ci/ANDROID_AMBIENT_QUALIFICATION.md#december-28-storage-and-player-release-checks) ran on isolated Android with real HTTP, TLS, PostgreSQL and FFmpeg. The production and qualification debug APKs share Flutter input digest `edc8924d9aefe7fc0c43bc1a807020fc9ff8eb2111a60259b1aa22528998fce1`. Package identity checks passed. An archive check found the scope probe class, latch control method and fixture CA only in the qualification APK. These checks cover the tested builds. No release was created.

| Attempt | Observation |
| --- | --- |
| `36abab1a-e54a-4801-9c5f-e07b8a0213e1` | Windows telemetry reached 11,840 ms against the 10,000 ms freshness guard during compilation. No device launched. |
| `9b21e179-84b6-472d-aadb-5674af85e284` | The first renewal scenario saw a 403 on the HLS playlist. A monitor exceeded its deadline and PostgreSQL recorded a household lock timeout. |
| `7cd925c0-82de-4035-b390-ce6c1f222159` | Two segments were served. The initial playback assertion timed out. The owner retained a quarantined output after the dropped renewal. The first failing release step was unknown. This led to the diagnostic flags. |
| `9d83621c-c619-45a5-8c19-b74d5f02f515` | All 12 ambient journeys passed in the focused group. PostgreSQL confirmed all 15 viewers released, two completed seeks, one attributed interactive history entry, unchanged personal sentinel and zero unsettled Starts. |
| `93f2b4e0-3b42-4b81-9cd0-f6b897a34f65` | The combined run passed the encoder and two interactive scope cases. During interactive corrupt-retain the controller failed to initialize within 30 seconds, before corruption. The database lock timeout preceded this case. No evidence identifies a common cause. |
| `e07571b2-4538-48be-ac3a-13f5452eb6a0` | The encoder and both scope cases passed. The interactive driver failed to connect. The expected VM port forward disappeared, leaving driver cleanup unconfirmed. The outer emulator and PostgreSQL owners separately confirmed shutdown. |
| `8a2c73ed-897d-4ac4-94f4-81609f3239c3` | The encoder and both scope cases passed. The interactive baseline displayed frames, then reported `server_refused` while waiting for a new output after seek. The captured PostgreSQL log had no corresponding error. |
| `2517ae65-ce7a-4aed-92b9-3226b69e415e` | The separate relay boundary and format journeys both passed. |
| `9957ad0b-aa59-4e92-a3fc-b12dd9cc6e44` | The encoder, scope pair and interactive baseline including seek passed. The bootstrap command `forward --list` failed in cold-retain before the driver connected. The debug mapping check and outer cleanup completed. |

**Combined regression remains open.** The focused passes establish the ambient scope and relay results independently. None of the four combined runs completed the interactive group. CPU load fluctuated during testing. The evidence does not establish load as the cause. Each attempt used a new isolated server fixture and device state. No command was replayed inside a failed journey.

## Recommendation and next work

Keep the immediate pause and privacy boundary with an application-owned drain, serialized private storage, Media3 public release checks and explicit recovery. This can delay the next ambient Start, including across a service restart, but leaves navigation and the independently owned interactive player available. Keep production attachment and shared caps disabled.

Next, record bounded failure categories and timings for the [driver bootstrap](../../scripts/testing-memory/android-driver-bootstrap.mjs) and interactive attachment. The [transport](../../clients/mobile/lib/playback/commands/transport.dart) preserves the non-success HTTP status in `VodFailure`. The [baseline test](../../clients/mobile/integration_test/vod_commands_test.dart) reports only the broader failure code. Capture the integer status and an allowlisted test step, without URLs, identifiers, headers, bodies, raw driver logs or automatic retries. Distinguish an ADB command timeout from a missing mapping or a changed process. Re-run all 24 journeys together with the worker guard on a quiet host within the existing limits before claiming combined qualification.
