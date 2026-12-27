# Android ambient recovery after a lost Stop response

## December 27 decision

This increment qualifies the Stop rule in the [Android ambient contract](VOD_ANDROID_AMBIENT_MIGRATION.md) after [seek recovery](ANDROID_AMBIENT_SEEK_RECOVERY.md). Stop retires local playback and requests withdrawal of the exact Start. A lost acknowledgement leaves an explicit cleanup obligation. Check status reads the authenticated settlement for that viewer. The channel can start again after confirmed release and journal clearing.

Astra found three ways for the client to lose that distinction. Check could send a final checkpoint, repeated Stop or replacement could resend withdrawal, and the last status update could leave a foreground notification running. The existing 4 KiB journal has a cleanup phase. Reserve that phase for a withdrawal that may have been dispatched. A profile change or cold restore alone permits the first explicit Stop. Fence replacement at both the service ticket and owner. An old controller loses its authority when its output detaches.

## Evidence and tradeoffs

| Approach | Benefit | Cost |
| --- | --- | --- |
| Persist the withdrawal boundary and read settlement | Survives a lost response and process recreation with one command identity | A write lost before dispatch can require waiting for server expiry and confirmed retirement |
| Assume a disconnect confirms Stop | Immediate navigation | Can hide a counted viewer or incomplete teardown |
| Repeat the mutation on every recovery action | Can reach a server that missed the original request | Loses single-dispatch evidence and creates work during status checks |

An accepted response can precede completion. The exact status resource allows a safe read after losing a mutation response. Verify the protocol, Start UUIDv7, resource, method-specific response code and required release evidence. A settled response must confirm the admission fence, preparation completion and either parent release or an explicit absent parent under the [server contract](VOD_START_SETTLEMENT.md). [RFC 9110, sections 9.2.2 and 15.3.3](https://www.rfc-editor.org/rfc/rfc9110.html).

Media3 gives the service a lifecycle independent of the Flutter activity. Keep the application owner and its retained completion across service callbacks. Retire the service after reconciliation while protecting any newer pending ticket. Expose cleanup uncertainty and completion through a semantic status message and keep Check status reachable without moving focus. [Android background playback](https://developer.android.com/media/media3/session/background-playback?authuser=482) and [W3C WCAG2ICT, status messages](https://www.w3.org/TR/2025/NOTE-wcag2ict-22-20250821/).

## Recommended stack and acceptance

Keep Rust and PostgreSQL as the source of settlement evidence, Kotlin and Media3 as the native owner, and Flutter as the control surface. Extend the existing test-only loopback TLS gateway with a separate withdrawal witness. Verify exactly one Start and one accepted withdrawal, then drop that acknowledgement. Require a failed read and explicit successful Check, preserved identity and no further mutations, output requests or replacement Start while cleanup is uncertain. Verify the native journal, service shutdown, an independent read and the matching database rows. Run the original 21 journeys and worker guard alongside the new stage under the shared deadline. Production protocol attachment and shared caps stay disabled.

## Implementation

The native owner writes the existing cleanup phase before dispatch. An in-flight Stop shares the pending completion. After an uncertain response, the owner refuses duplicate Stop and replacement requests. The foreground notification drops its Stop action, and the previous Media3 controller can no longer target the detached output. The screen shows cleanup status, disables playback and keeps Check status available. A refused check leaves the same Start and output in the journal.

The status path skips the final checkpoint and withdrawal. Successful settlement clears the journal after local retirement. The service waits for commands to drain and checks the owner epoch and pending launch ticket before stopping. This prevents delayed completion from stopping a newly launched channel.

The host checks the identity of all three fault modules before and after each Android group. The gateway checks application traffic before forwarding it. The qualification build alone exposes journal and service observations. These checks add no production route, fixture trust or persistent identifier.

## Local verification

Flutter analysis passed. All 26 focused Flutter tests passed, including disabled controls, status announcements, preserved Check focus and an ordinary Stop refusal before withdrawal. The full Flutter run passed all 166 tests. The final host suite passed 52 tests with two Linux-only skips on Windows. It checks duplicate commands, invalid evidence, mismatched identities and continued media requests. The native and shared ambient contract checks passed.

The first two qualification builds failed during Windows Gradle cache moves. A fresh guarded attempt succeeded with the same inputs and limits. Gradle completed its own cache entries. The production-flavor debug build also passed. Independent inspection matched each SHA-256 receipt to the current source, then checked the compiled DEX files and resources for the journal and host probes and the fixture CA.

| Input or artifact | SHA-256 | Result |
| --- | --- | --- |
| Mobile source | `5ae439d2d36cc96505e71e575e9b185bb124194dc33f4c314c7a7e766f6f755c` | Both flavors |
| Qualification debug APK | `596538f8933a33eb32dba3fc125b6a9838fb35a12fe85ea3d9f4f06978e38e5e` | Both probes and one fixture CA |
| Production debug APK | `30dc6e0d1c30be46aaae962cce3bd55e73be6fa8e6d18bdd37f5c437f61cf138` | Neither probe and no fixture CA |

The [Dart Code extension](https://dartcode.org/releases/latest/) and Flutter extension both reported 3.150.0 after the [VS Code CLI update check](https://code.visualstudio.com/docs/configure/command-line). The locked build still uses Flutter 3.47.8 and Dart 3.13.7. Flutter warned about future support for Gradle 8.14, Android Gradle Plugin 8.11.1 and Kotlin 2.2.20. Qualify that coordinated tooling change separately.

## Combined runtime outcome

Implementation commit `e96e7df371a7137d1844c13cbefda3b7d10c5d4a` on main matches the verified input hashes. Rustfmt flagged the same two existing blocks in the Android Rust test helper as in the parent commit. Comparing all 23 formatting line changes found zero differences between the two reports.

Run `920f1c15-b2b6-480f-afea-339f03273bf8` passed the Windows FFmpeg stall guard and all 22 Android journeys on an isolated emulator. The two scope, eight interactive, two relay and ten ambient cases all matched the current mobile source and qualification APK. Backend aggregate SHA-256 was `16e95244edb9249815b64c7f726e9544b52e17a7c271c36a1f8618818e500d6a`. All four groups matched tool digest `62e42114b7416b3266f736b4c0f5c215eaeacd7e07b650d05bb9170970bdae06`.

The TLS gateway dropped one complete HTTP 202 withdrawal acknowledgement. Android retained the same journal identity and rejected repeated Stop and replacement. The first Check received an injected 503. The next explicit Check confirmed release using reads alone. The journal cleared, the native host detached and an independent read confirmed settlement.

PostgreSQL verified ten core viewers, one separate viewer for each of the Start, seek and Stop response losses, two completed seeks and zero unsettled Starts. It confirmed a single retired output for the lost Stop case. The one interactive history row and unchanged ambient sentinel preserved the history boundary. All groups and the root reported cleanup. The [storage record](../operations/DEVELOPMENT_STORAGE.md#december-27-stop-qualification-cleanup) covers emulator retirement.

The managed run took 35 minutes 26 seconds including the cold Rust build and worker guard. It finished with 551 seconds left in the shared thirty-minute native window. Windows commit peaked at 84.23% and test-owned private memory at 7.41 GiB. Receipt `2026-12-27T22-31-18-465Z-7bb950d5-7c5c-49cb-a206-36a9cc3a4d54.jsonl` recorded no memory stop.

## Next increment

Qualify a lost successful renewal response. Verify immediate detachment on lease uncertainty, no mutation replay, and an explicit Check of the exact viewer and output. Require explicit Play after an unexpired lease is confirmed and verify cleanup after expiry. Keep production attachment, shared-cap enforcement and the remaining controller and scope races separate.
