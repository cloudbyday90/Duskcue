# Android interactive playback qualification

## December 28 combined acceptance

The [diagnostics run](ANDROID_INTERACTIVE_DIAGNOSTICS.md#combined-acceptance) passed all eight interactive journeys together with two scope, two relay and twelve ambient cases. It confirms actual player initialization after seek and reconfiguration, preserves the unchanged production debug APK and supersedes the open combined gate in the previous scope review. The [diagnostic format](ANDROID_INTERACTIVE_DIAGNOSTICS.md#reading-the-evidence) keeps private receipts separate from typed failure and timing data.

## November 1 relay and complete native acceptance

The [relay authority](ANDROID_RELAY_QUALIFICATION.md#final-complete-regression) owns the latest qualified boundary and exact fingerprints. All twelve journeys pass on resource `a7e2c0c0-5466-4af2-a23e-ee59024a79a7`, plus the standalone Windows worker guard. The original ten and their SQL assertions remain unchanged; the fresh companion proves two released viewers/two histories/zero unsettled Starts, two explicit quality changes and actual 1920×1080, 1280×720 and 854×480 H.264/AAC stereo BT.709 output with native authored frames. One unchanged guest at a time remains inside the shared thirty-minute deadline.

Clean analysis, 141 full Flutter tests plus two focused overflow cases, 46 host-tool checks/two Linux skips and both verified APKs pass. All owned processes, listeners and PostgreSQL are closed; six new AVDs across all attempts are retired with compact evidence retained. The first full attempt stops at the unchanged memory guard and remains failed. Final peak test-private allocation is 6.804 GiB, system commit 65.893/76.920 GiB, with no guard stop. Strict Clippy retains its existing 31 diagnostics. No SDK/dependency/OS change or release occurs.

Next is native Android ambient migration, after design review of its independent service lifetime and conclusive cleanup. Normal production advertisement/attachment/shared caps, iOS, offline, broader codecs/devices and provider/DVR work remain separate. Historical checkpoints below are not the latest status.

## Bootstrap and scope checkpoint — October 31

The [confirmed bootstrap outcome](ANDROID_DRIVER_BOOTSTRAP.md#implementation-and-qualification-outcome) completes the current-source scope/native gate: 120 Flutter tests, clean analysis, 44 host passes/two Linux skips, both APK builds, both real scope journeys and all eight original journeys pass. Resource `bd8e217e-d2b7-4eea-a1d1-a6f3380966cb` preserves exact SQL, authored-frame, real background/renewal-loss, cold/corrupt journal and worker-recovery evidence with complete owned cleanup. All resource, native-attachment, stage/result and shared-suite deadlines are unchanged. The SDK's public driver API disables raw communication-file logging; current versions stay locked. Private ADB discovery avoids the default scan range without stopping the unrelated server. Historical failures remain attributed below and in the authority.

Eight new AVDs are retired after observed owner completion, with 27.562 GiB host recovery; current reusable SDK/compiler/APK inputs and compact receipts remain. Remaining relay adversarial/backpressure/output-format qualification precedes ambient and production rollout. This is a scoped pass, not overall Android playback completion.

## Status and authority

Native first-use checkpoint, October 28, 2026. The complete contract at `21cd8b1` is confirmed. The operator authorized the [Flutter/Dart update](FLUTTER_TOOLCHAIN.md), WHPX enablement with `-NoRestart`, then a separate Windows restart. The reboot and usable WHPX are verified. The operator subsequently confirmed 2,560 MiB guest RAM, replacing 2,048 MiB while preserving every other resource/deadline limit. Boot and installed-APK identity now pass; actual application execution exposed a [locked secure-storage defect](../security/FLUTTER_JOURNAL_STORAGE.md). Playback qualification remains incomplete.

Qualification covers the existing Flutter interactive Android player and bounded video-encoded HLS lane. Native ambient remains independent, offline remains separate and iOS scaffold/runtime, typed decoder probes, direct/copied video and broader devices/formats remain deferred. Normal production routes/owner/advertisement/caps remain off.

## Verified starting environment

Read-only inspection found Flutter 3.44.4 stable/Dart 3.12.2, JDK 17.0.19, existing Android API/build-tools 36, NDK 28.2.13676358 and platform-tools 37.0.0. The project SDK and environment SDK variables disagree, so every helper must capture/use explicit verified executable/SDK paths. No emulator executable, installed system image or attached device was present; the AVD directory was empty.

At initial inspection Windows Hypervisor Platform (`HypervisorPlatform`, used for WHPX) was disabled. Hyper-V, Virtual Machine Platform and WSL were enabled; HypervisorPresent/firmware virtualization alone did not prove WHPX readiness. The operator subsequently approved enablement and restart separately. Future OS changes still require their own operator handoff.

Existing accepted SDK licenses match cached stable emulator 37.1.11 and API 36 image terms. Cached repository metadata is dated August 19, 2026. Installation must retrieve official package metadata, verify actual revision/archive/checksum/accepted-license identity and stop rather than accept changed terms or silently substitute another release. Reusing existing accepted terms does not authorize accepting new terms. No application dependency upgrade is required for emulator provisioning.

The iOS project has no native target or complete build scaffold; its CI skip is not compilation evidence. No Windows-host test can qualify iOS native playback.

Official prerequisite/tooling basis: [Android emulator command line](https://developer.android.com/studio/run/emulator-commandline) and [acceleration](https://developer.android.com/studio/run/emulator-acceleration), discovered through MCP search and followed official links. The documented CPU software-emulation mode is unsupported and very slow; it does not silently replace the supported emulator gate. Supported software graphics rendering is a distinct setting and must be recorded. Existing accepted-license matching and disabled feature state come from local read-only inspection, not an assumption from public guidance.

## Source, tool and application isolation

Create modular managed helpers for SDK discovery/acquisition, bounded build, AVD/ADB ownership, fixture transport, native scenarios, evidence and cleanup. Reuse existing memory sampling/guarded PostgreSQL/FFmpeg/source-inventory primitives. Heavy phases remain serial through the managed runner and use its unchanged admission/emergency policies. Do not weaken Linux/compiler or root/pool limits to accommodate mobile tooling.

Keep pubspec/lock and native build versions fixed, except the direct declaration of already locked uuid 4.5.3. Capture the actual resolved Media3/plugin/AAR graph: current app and plugin declarations differ, so a guessed version is insufficient. Record Flutter/Dart/JDK/Gradle/AGP/Kotlin/SDK/image versions, artifact hashes, application/package/AVD/device identities, source hashes before/after execution and all corrected attempts. No stale APK or cached test result qualifies current source. Build caches may reuse matching inputs; runtime tests execute fresh.

Use a qualification flavor/package distinct from `com.duskcue.mobile`, and a task-owned AVD/data directory/ports. Existing user devices, AVDs, emulator/adb processes and global Gradle daemons are not test resources. Use an owned ADB server/socket and exact owned emulator serial for installation, reverse forwarding, force-stop, screenshots and cleanup. A conflict or uncertain identity refuses execution; do not fall back to the default connected device or restart a global ADB daemon. Do not operate a physical device without separate authorization.

Pass ephemeral fixture credentials at runtime through an owned app-private test bootstrap, not source constants, public URLs, package metadata or committed files. Keep fixture material under ignored private paths, redact it before log persistence and clear exact app credential/journal/bootstrap state at verified cleanup. The normal application contains no production bypass endpoint/trust configuration. The controlled backend mounts only existing qualified routes/owner and uses disposable real accounts, sessions, PostgreSQL and authored media. No supplied Dispatcharr feed or identifying value is required.

## Initial local resource budgets

| Phase/resource | Limit and ownership |
|---|---|
| Managed admission | Existing check/build/native thresholds and active emergency reserves; no parallel heavy workloads or guard bypass. Account for owned child processes and VM/runtime memory. |
| Flutter/Dart | One tool/test owner at a time; use a verified 1,536-MiB Dart old-generation cap where the actual CLI supports it, plus managed measured process limits. Do not claim an unverified environment variable as enforcement. |
| Gradle/Kotlin | Maximum two workers; task-owned single-use build JVM with at most 3,072-MiB heap, 1,024-MiB metaspace and 256-MiB code cache; in-process Kotlin compilation, no surviving shared daemon. Override the current large project defaults only in this owned qualification/build path. |
| Emulator | One instance, two virtual CPUs and the separately approved 2,560-MiB guest RAM; isolated cold AVD, headless execution, no saved snapshots or account restoration. Record actual acceleration/rendering mode. VM/native/graphics overhead remains measured by the host guard, not called part of guest RAM. |
| Phase deadlines | SDK download/acquisition at most fifteen minutes; application build at most thirty minutes; emulator boot at most ten minutes; native scenario at most three minutes; complete native suite at most thirty minutes. No deadline extension disguised as a retry; matching completed build checkpoints may be reused. |
| Evidence | Bounded metadata-only journals and logs, at most sixteen MiB per tool/scenario log and a finite capture list; redact bearer/bootstrap/relay capabilities before persistence. Do not collect arbitrary host/device logs or packet captures. |
| Cleanup | Stop new work and join exact owned app/ADB/emulator/tool/HTTP/process resources. A thirty-second observation deadline marks unknown cleanup as failed and retained; it never licenses global termination or a success claim. |

These are initial application/tool/VM budgets, not a proof of total process RSS or disk byte usage. Verified CLI flags, child ownership, sampling and actual results must agree. If a tool cannot honor the selected controls or acceleration/package/license prerequisites are unavailable, retain the gate and report it; do not downgrade to source-only native qualification or alter OS/services implicitly.

## Required tests

1. **Pure/state/HTTP/socket behavior:** typed strict schemas, exact origin/session/profile/credential/transport/context capture, server-time UUIDv7/CSPRNG, stable immutable intent and no duplicate/revival, complete acknowledgement/no downgrade, returned resource/ETag/revision rejection, stale-response/401 fencing, one in-flight lease/checkpoint/status, output-epoch sequencing, positive worker recovery only and explicit correction. Test before/after-dispatch/response-loss paths; do not mirror implementation branches as assertions.
2. **Journal/native ownership:** known write/read-back before mutation, serialized late storage operations, unreadable/corrupt/missing state, scope invalidation despite storage failure, controlled process death and cold restart without automatic Start/URL reattachment, profile-only cleanup and stronger-boundary clearing, native initialization/disposal failure and quarantine. A read-back does not establish physical persistence under arbitrary power loss.
3. **Relay adversarial cases:** all admission/parser/URI/manifest/redirect/coding/byte/range/backpressure/cancellation bounds from the [relay authority](../security/FLUTTER_HLS_RELAY.md). Include actual loopback socket tests and a redirect canary; no bearer may reach the native player or an unapproved destination.
4. **Widget/navigation/accessibility:** preparing/changing/uncertain/expired/withdrawing/cleanup states, explicit Check status/Play/correction/Stop, Android Back during Start or source replacement, failed Close remaining truthful, focus/semantics, large text and RTL/narrow layout. Preserve legacy/offline and ambient bridge regressions. Semantics tests are not spoken screen-reader qualification.
5. **Actual native media and backend:** fresh isolated APK/AVD against real PostgreSQL/HTTP/FFmpeg. Native player consumes local bearer-free HLS; relay authenticates exact scoped upstream manifest/init/segment requests. Require decoded authored-frame capture plus advancing native presentation/position, actual output codec/dimensions/timing, paused seek and track/quality replacement, one viewer/history, correct absolute source checkpoints and positive server worker-recovery adoption. Metadata alone does not prove decoded playback.
6. **Lost outcomes and lifecycle:** lost accepted Start/change/renewal/withdrawal observations; explicit reconciliation without mutation replay; cold restart cleanup; pause/background/resume with mandatory explicit Play; real missed lease after suspension/process stop; scope changes while media/control/storage is pending; old-output request rejection and actual socket/controller cleanup. An expected failed attempt remains failed evidence until corrected and rerun with a fresh verified identity.
7. **Final attribution and hygiene:** SQL verifies exact viewer/history/revisions, retained receipts, no unresolved preparation/resource release claims and actual cleanup. Verify exact credential/bootstrap clearing, owned listeners gone and no owned adb/emulator/FFmpeg/test-server process remaining. Run Flutter analysis/tests, isolated APK plus supported normal packaging, relevant backend/workflow regressions, format/copyright/link/privacy checks. Record existing unrelated diagnostics separately; no blanket suppression.

Authored fixture images and known codec metadata can establish this emulator lane, not arbitrary physical devices, audible fidelity, HDR, other codecs or iOS. Capture limitations separately from passing cases. Service disruption is unnecessary unless an actual measured gate later warrants a separately authorized handoff.

## Initial preparation outcome and next gate

Flutter 3.47.8/Dart 3.13.7 are installed and selected for the project. Static analysis reports no diagnostics; all **52 Flutter tests pass**. New tests use real local HTTP/raw sockets for protocol and relay boundaries, plus widget-level large-text/RTL cleanup/status checks. The compiled native test entry is not a native execution result.

| Current check | Result / ignored memory receipt |
| --- | --- |
| Analysis | Pass; `2026-10-28T21-04-06-188Z-d43494e5-1e1d-4fc4-b279-567b126bd496.jsonl` |
| Complete Flutter suite | 52 pass; `2026-10-28T21-04-44-123Z-fcdd5152-2a58-4c08-ad73-4021f79023e7.jsonl` |
| Qualification APK / exact package+launcher | Pass; `2026-10-28T21-05-58-916Z-b12ab4b5-52c9-442c-80fd-f2eb793014c5.jsonl` |
| Normal debug APK / exact package+launcher | Pass; `2026-10-28T21-07-18-194Z-7edbced1-ca44-4107-a201-a2d4c8ba7f0e.jsonl` |

Both APKs bind source inventory `14171733fb942d9aff0741c5c4799c4598ac80be9cbd62d8a7950aab683fa26d`. Qualification APK SHA-256: `4e8776a18749d6c536536bc913f217c3f8f6bee99dd4e94c5a91db9b14cdacfa`. Normal APK SHA-256: `89d9a401f0490f12b8f647b0ba280a17c4da69d91356dbded5c4a9fe976ace74`. Resolved component graph SHA-256: `fd9934978d95097b2aa1a79d7b289f9e87b677cdfb68c2ed3888aa19d44c8409`; actual Media3 common/exoplayer/session select 1.10.1. Complete local source/tool/artifact receipts remain ignored under `.cache/android-playback/`.

Corrected attempts remain evidence: the initial locked Gradle 8.14 build failed moving an immutable Windows transform. After verifying owned JVM exit, only its three exact cache directories were quarantined; no antivirus setting, shared daemon or global cache was changed. The owned build uses one worker within the agreed two-worker maximum. A subsequent APK compiled but its dependency-graph finalizer failed on ambiguous artifact variants; component-graph capture corrected that failure, and complete fresh builds subsequently passed. The SDK update then required seven transitive lock changes and a fresh resolution/test/build cycle, as recorded in [toolchain evidence](FLUTTER_TOOLCHAIN.md). A failed/partial attempt was never treated as a completed checkpoint.

The successful updated-SDK build reports future-support warnings for Gradle 8.14, AGP 8.11.1 and Kotlin 2.2.20, plus existing Jetifier/deprecation diagnostics. No validation bypass or blanket suppression was added. Plan the coordinated build-stack migration separately.

The WHPX enablement completed at 21:11:07 UTC with `RestartNeeded=true`. After separate explicit restart approval, Windows accepted `shutdown.exe /r /t 0`, without forced application closure. The observed new boot is October 29 at 00:42:33 UTC (October 28 locally), later than the restart request. WMI reports the feature enabled and the actual emulator reports `WHPX(10.0.26300) is installed and usable`. Ignored receipts preserve the exact request and installation evidence.

## Post-reboot SDK and runtime preparation

Fresh official repository metadata selected stable emulator **37.2.12**, Windows build **16428233**, and API **36 default x86_64 revision 2**. SDK Manager installed only those packages with bounded JVM memory, closed stdin and no license-acceptance response. Both installed package manifests reference the already accepted `24333f8a63b6825ea9c5514f83c2829b004d1fee` license; the existing acceptance file remained byte-identical. The publisher advertises SHA-1 checksums in its HTTPS metadata; SDK Manager performs package verification. The local receipt additionally records SHA-256 executable identities. Repeated execution verifies/reuses the installed versions and refuses an unexpected version rather than updating it automatically.

The modular host helpers separate SDK acquisition, AVD/ADB/process ownership, application/bootstrap/driver execution and bounded evidence. The Rust fixture mounts the existing qualified backend against disposable PostgreSQL and actual media. Its first preparation checkpoint compiled without runtime execution; subsequent actual runs are attributed below. The driver uses the distinct qualification package, an app-private bootstrap supplied over stdin and exact owned ADB serial/reverse forwarding. Bootstrap, journal, native rendering, server settlement and resource-cleanup assertions still require actual runtime execution. No credentials or supplied Dispatcharr material are compiled into the APK or committed.

Owned ADB initially refused a hostname in its listener socket. The corrected invocation uses `-L tcp:<owned-port> server nodaemon`, retaining loopback binding without `-a`; client requests retain their exact socket/serial. That corrected attempt reached operational WHPX/SwiftShader, but the emulator **increased requested guest RAM from 2,048 to 2,560 MiB**. The attempt was stopped; the owned emulator/QEMU and ADB processes exited. The pre-existing unrelated default ADB server was left running. This is failed boot-preparation evidence, not a completed Android boot or playback result.

The actual generated `hardware-qemu.ini` established the mismatch. [Android's emulator implementation](https://android.googlesource.com/platform/external/qemu/+/emu-master-dev/android/android-emu/android/main-common.c) documents minimum-memory enforcement; the inspected binary's output is authoritative for this installation. No low-memory override or CPU software-emulation substitute was used. At `1670ab1` the helper refused device creation pending the resource decision. The operator has now explicitly approved 2,560 MiB guest RAM, replacing the earlier 2,048-MiB limit, and the helper validates that exact generated RAM/CPU configuration. Host admission/emergency thresholds, two CPUs, one emulator and all deadlines remain unchanged.

| Option | Benefit | Cost / outcome |
| --- | --- | --- |
| Use the observed 2,560-MiB minimum | Qualify the selected stable API 36 lane without overriding its minimum | Chosen and explicitly approved; adds 512 MiB of guest RAM |
| Keep the confirmed 2,048-MiB limit | Preserves the existing guest budget exactly | Actual native qualification remains pending |

Recommendation: the first option, then the complete native scenarios and adversarial/fault/cleanup gates above. The proposed stack remains Flutter 3.47.8/Dart 3.13.7, the existing locked Android build stack, emulator 37.2.12/API 36 r2, WHPX and SwiftShader, backed by real PostgreSQL 18/HTTP/FFmpeg 8.1.2. Guest RAM does not describe total host RSS. Existing build-stack warnings need their own coordinated migration.

| Fresh post-reboot check | Result / ignored memory receipt |
| --- | --- |
| SDK install and actual WHPX probe | Pass; `2026-10-29T00-57-46-876Z-924d1318-fc94-4a55-ae3d-e279d7cc18a8.jsonl` |
| Installed SDK reuse/probe | Pass; `2026-10-29T01-20-52-045Z-16ce22a3-a5d4-4ec9-9830-514c17bae062.jsonl` |
| Current qualification APK | Pass; `2026-10-29T01-06-16-156Z-3b93c7cd-d508-4bac-b6cf-e9fbafce005c.jsonl` |
| Android backend fixture compilation | Pass, no execution; `2026-10-29T01-08-28-711Z-0ee12f48-6569-4d2f-ae40-d58700cc01f5.jsonl` |
| Flutter analysis including driver | No issues; `2026-10-29T01-13-55-401Z-317b4a0c-7cfa-40ce-a5d0-39ac07763461.jsonl` |
| Flutter suite | 52 pass; `2026-10-29T01-21-22-207Z-b1a8b58d-d334-4592-89fb-de8a3563b4c8.jsonl` |
| Host tooling/qualification regression suite | 19 pass, two Linux-only skips; `2026-10-29T01-19-40-587Z-2c1b6a76-3d3c-4fac-be06-53c9b503c96b.jsonl` |
| Pending-budget admission guard | Expected refusal before device creation; `2026-10-29T01-25-33-707Z-6581b2ee-81ff-416a-a5b7-6662d0bbd7c4.jsonl`; not native qualification |

At `1670ab1`, the driver/input inventory was `6856c42df74f7072b50b44ba8a0aa8c1278b0e13cc76e216d368218c9a15956a`; the compiled APK and component-graph bytes remained identical to the prior checkpoint. New authored-frame and diagnostic source now requires a fresh qualification APK after the storage decision. Neither cache reuse nor source compilation substitutes for actual device tests. The earlier normal APK packaging result remains attributed to `08052e5`.

## Confirmed memory adjustment and actual first use

The isolated emulator boots with WHPX, SwiftShader, exactly 2,560 MiB guest RAM and two CPUs. Its Windows console response uses doubled carriage returns before line feeds; the harness now normalizes only that framing and requires the exact owned AVD name plus a terminal `OK`. A successful fresh boot took approximately 84 seconds. Its exact emulator/QEMU/ADB processes and listeners were subsequently closed and observed within the existing budget.

Actual installation is independently checked by querying only the qualification package's randomized `/data/app/~~.../` location and comparing its on-device SHA-256 with the verified host APK. ADB progress text before `Success` and Android's randomized `~~` directory names required corrections to the initial harness; those failed attempts remain evidence. The final installed hash matched `4e8776a18749d6c536536bc913f217c3f8f6bee99dd4e94c5a91db9b14cdacfa`.

The real app then failed before native media initialization: `flutter_secure_storage` 10.3.1 treated a fresh journal namespace as an algorithm migration and refused it under the existing disabled-migration/reset policy. The [storage authority](../security/FLUTTER_JOURNAL_STORAGE.md) records the publisher source review and minimal proposed 10.3.4 patch. Source was cached for review at that checkpoint. The operator subsequently approved the 10.3.4-only exception; the verified native follow-up is recorded below. No retry or reset was added to conceal the failure.

Flutter's drive implementation also stops and uninstalls the package by default. Consequently the host's redundant uninstall reported an unconfirmed app-cleanup observation, although VM/QEMU/ADB and PostgreSQL cleanup completed. The corrected harness requests `--keep-app-running` so it can explicitly force-stop, confirm process exit, clear app-private state and uninstall exactly its own package. That correction still requires native rerun. Bounded nested diagnostics retain both primary and cleanup failures, and new persisted logs redact local media and VM-service capability URLs as well as the fixture bearer. The earlier failed-attempt log was subsequently redacted after its VM-service port had closed; an ignored before/after hash receipt preserves that evidence change.

Authored-frame verification now requires the fixture's grayscale patches and encoded frame ID near observed native position; it also preserves screenshot data for the driver. Pure verifier tests reject black, impossible-ID, stale-position and malformed-buffer evidence. These tests are not an actual decoded-frame result. A newly added test lint issue was corrected and analysis rerun without suppression.

| New check | Result / ignored memory receipt |
| --- | --- |
| Approved-budget boot and observed shutdown | Pass; `2026-10-29T01-55-16-785Z-09b2e72d-6c02-40f6-9fb9-b55ec5215954.jsonl` |
| Real backend/app attempt and installed APK proof | Failed at journal first use; VM/ADB/PostgreSQL cleanup completed, app cleanup observation refused; `2026-10-29T02-04-27-537Z-5c367b78-c7aa-4f42-9649-b3e3bd58e947.jsonl` |
| Candidate storage source acquisition only | Pass, app lock unchanged; `2026-10-29T02-16-29-232Z-2dbb0e47-3d7b-46b4-8255-785c8461dc5f.jsonl` |
| Current analysis | No issues; `2026-10-29T02-22-54-698Z-aeba2dd5-baac-47d8-9c4d-377c5919d898.jsonl` |
| Current Flutter suite | 53 pass; `2026-10-29T02-23-55-388Z-4b66d024-6ce8-4202-9d71-dbcf39838f3e.jsonl` |
| Current host regression suite | 22 pass, two Linux-only skips; `2026-10-29T02-30-32-713Z-5cd27771-ecb6-4311-8960-0e26bfe549c0.jsonl` |

The storage exception is now approved and qualified below. Next: finish native track/quality, recovery, lost-outcome, actual OS background/lease/scope and adversarial relay qualification. After this Android gate, migrate native ambient playback through the complete command/output lifecycle before production caps. The [SvelteKit PR review](SVELTEKIT_3_UPGRADE_REVIEW.md) records a separate locally tested dependency migration prerequisite. Normal production attachment/caps, other platforms and broader media remain deferred. No release is created.

## Approved storage patch and decoded playback — October 29

The application pins `flutter_secure_storage` **10.3.4**, with only its lock entry/archive checksum changed. Reset-on-error, automatic migration and migration backup remain disabled. The complete [storage sequence](../security/FLUTTER_JOURNAL_STORAGE.md#verified-android-storage-sequence--october-29) passes first use, actual force-stop/cold restart, cleanup-only recovery, corrupt-ciphertext refusal across Close and default/second-namespace isolation. No automatic mutation replay or store reset was added.

The first post-patch run reached Media3 but failed with a relay HTTP 503. Inspection established that the backend can return a media playlist directly at `manifest.m3u8`; the initial relay incorrectly assumed that name always identified a master. The corrected parser distinguishes the actual validated playlist structure, keeps media references in one rendition and rejects mixed/nested/foreign references atomically. A fresh real run passed; its authored picture includes eight expected grayscale patches plus frame ID 19 near native position 693–1,049 ms. A later six-stage run independently passed with frame ID 16 near 632–988 ms. A 503 was never treated as decoder evidence.

| Check | Result / ignored memory receipt |
| --- | --- |
| First decoded baseline, real backend and observed cleanup | Pass; `2026-10-29T09-49-34-066Z-0a7f518b-cdb5-474c-9d3f-e9040c55fce4.jsonl` |
| Six-stage qualification APK | Pass; `2026-10-29T22-35-41-970Z-9135a5d1-7f9a-4d51-9c80-db232eafc75f.jsonl` |
| Analysis with native storage stages | No issues; `2026-10-29T22-35-31-933Z-1bcd6e90-0c5d-430d-acea-c4d27c3dfd3a.jsonl` |
| Six-stage real app/storage/backend and complete owned cleanup | Pass; `2026-10-29T22-36-57-783Z-e6919ff0-6f67-4e5b-a2da-d3eb4621399e.jsonl` |

The six-stage run uses resource `301adc13-1e89-415d-bab2-aa8f75ab543d`, source inventory `5626f705485fb574bbc1064ad17781a6a0f648584a6e4f78f74f12e2b3968ca0` and installed APK SHA-256 `e2954e09c739d313f4bd7d69d6b2ee36b2b68c01cf15beda160711b3248f5bad`. Native evidence remains in ignored per-stage directories. The host preserves application data between stages and independently force-stops/observes each process exit; it clears/uninstalls the exact package and removes its exact port reverse at final cleanup. SQL checks viewer/history attribution, released reservations, completed seek and no unsettled Start.

This checkpoint proves decoded playback, paused seek and storage/process-death behavior. The baseline's background calls exercise the coordinator boundary; they do **not** yet qualify Android OS background/suspension. Remaining required gates above include actual OS lifecycle/missed lease, track/quality output, positive worker recovery, lost accepted outcomes and the full adversarial relay matrix. The overall Android migration remains incomplete and normal production attachment/caps stay off. The existing toolchain/root/memory/deadline budgets remain unchanged.


Final checks for this storage/presentation checkpoint: all **54 Flutter tests pass**, analysis has no diagnostics, and **22 host checks pass** with two Linux-only skips. The normal APK builds and verifies `com.duskcue.mobile` / `MainActivity`; SHA-256 `72ee50a0d25fbf904f786b94bcb38ec8d91923d1f36eaf79389ec80e4acbfc08`. Its source inventory matches the six-stage qualification APK. Ignored receipts: Flutter suite `2026-10-29T22-42-10-559Z-786bbb9f-e35b-4d9f-9c4c-938928b683ce.jsonl`; host checks `2026-10-29T22-42-29-467Z-7dc2e18c-8aaf-477e-8c26-79e4b94c36e8.jsonl`; normal packaging `2026-10-29T22-42-31-504Z-b85b837f-cbbd-42e8-a3ff-88b6d065c79e.jsonl`. Existing future Gradle/AGP/Kotlin support warnings remain unsuppressed.

## Track, profile-context and OS lifecycle qualification

The first subtitled-source run failed before the background phase: the real media-files route returned an array, while the client assumed an object. The failed run is resource `a27e9cc2-d8f7-44e9-b133-c38bb336413c`, receipt `2026-10-29T22-46-23-118Z-47190dad-db85-4956-bfa4-51a1de36f1a3.jsonl`; cleanup completed. The harness now reports the primary driver failure before a missing later phase. A bounded endpoint-specific collection reader corrects the response shape without weakening command schemas. It rechecks authoritative context before metadata adoption; real HTTP tests reject context changes and exhausted/malformed collections.

The corrected run passed paused same-viewer audio/subtitle/quality replacement and real OS background/resume, resource `4cc6f5a8-d7b1-4f69-9dbe-f96dde18a21d`, receipt `2026-10-29T22-53-56-332Z-cbd31ab2-6d84-4aa6-a159-9a87f6aab854.jsonl`. The host sends Android Home, then foregrounds only the qualification activity. The test records the actual lifecycle event rather than relying on frame pumps while the renderer is paused. It observes old native disposal, no automatic reattachment and explicit Play. Driver exit/timeout still joins the already owned phase commands before app cleanup.

A subsequent run also passes the context recheck and a real missed lease: after force-stop and observed process exit, the host waits 65 seconds before cold restoration. The real status contains no ready playback or stream URL, and cleanup settles that same Start. All six stages, exactly three viewers/histories, and complete owned cleanup pass. Resource `78a3cf7f-7406-4d8a-80f5-78568fece859`; receipt `2026-10-29T22-59-45-025Z-e0597ee7-bc26-4932-98c7-54413303a165.jsonl`. Source inventory `49a859c648069ffab7ec9f82beb11070154e942a78ce96fadbb9653d408eec0e`, installed APK SHA-256 `440149eee82676d5c03ae52c13ceb8e2f422459f0e0439e739db90fe8aac6803`.

Current regressions: **56 Flutter tests pass**, analysis is clean, and **22 host checks pass** with two Linux-only skips. Full-suite receipt `2026-10-29T23-05-40-106Z-d66d1e27-65c1-4bb4-b614-e229bbd863cc.jsonl`; host receipt `2026-10-29T23-06-04-699Z-48dcebf4-f0ca-47f4-aec9-d76756b3b793.jsonl`; analysis receipt `2026-10-29T22-58-52-500Z-9d0d7c80-ceb3-44e5-a4ea-602d64483aed.jsonl`. Existing budgets, locked dependencies and production-off boundary are unchanged. The final tool-format/native repeat and normal packaging are attributed below when complete.

Next: positive worker recovery, lost accepted outcomes, pending scope/I/O and complete relay adversarial/backpressure/output-format qualification. Native ambient migration follows the finished Android gate. The passing storage, seek, track/quality, real OS lifecycle and lease-expiry cases do not establish that remaining matrix, physical-device fidelity or production readiness.


The subsequent final repeat, resource `1d8f8342-d3a7-4ace-905a-f153fcb39cb0`, passed its native baseline but timed out connecting the cold-stage Flutter VM service before the Dart test began. Receipt `2026-10-29T23-06-07-356Z-652a4af1-7b2e-407e-bd5f-c93bf3235b9a.jsonl` remains failed evidence. VM/QEMU/ADB and PostgreSQL cleanup completed; app-level reverse-removal observation failed because the mapping was absent. This timeout did not establish a native storage or playback pass.

Inspection of the installed Flutter tool's `ProtocolDiscovery` established that device-port filtering otherwise accepts the first matching service announcement. The harness now selects a fresh available host port per stage and supplies it both to the driver and the qualification activity's [FlutterShellArgs](https://api.flutter.dev/javadoc/io/flutter/embedding/engine/FlutterShellArgs.html). Only the private qualification source reads the bounded bootstrap's port; service authentication and ordinary loopback binding remain enabled. Driver completion must close the selected host listener. Captured guest boot identity must remain unchanged between and during stages; an unexpected guest reboot refuses qualification. No test or playback mutation is automatically replayed.

Port cleanup now reads the exact selected device's reverse table, refuses duplicate/replaced mappings, removes only a matching owned mapping when present and verifies absence afterward. Observed prior absence can prove that mapping is gone; a removal error alone cannot. Normal application packaging includes none of the qualification bootstrap/VM-port hooks. The fresh run after this correction is attributed below.


Further failed evidence: resource `578a30f1-ed72-4fa3-9d55-e452336baa99` connected with explicit VM ports but reported an attachment observation timeout; receipt `2026-10-29T23-17-58-616Z-de3b8b89-6e43-47a5-8df8-6b0065a8225e.jsonl`. Resource `474b405e-2c5e-453c-88e1-154b2068e5b2` connected but the test dereferenced a controller that disappeared while observing position; its cause is not established as the same timeout. Receipt `2026-10-29T23-23-24-078Z-7100bd01-46d3-4ae1-8a73-b0663514588f.jsonl`. Both also exposed a harness cleanup assumption about the requested host port; both failed attempts remain evidence with root VM/ADB/PostgreSQL cleanup recorded separately.

Installed Flutter source establishes that DDS defaults on, receives the requested host port, and creates a detached broker while its underlying ADB VM forward uses another random host port. `--keep-app-running` keeps that remote VM alive, so driver exit does not prove DDS closure. The qualification harness uses the supported **`--no-dds`** spelling, direct explicit host/device VM ports and unchanged VM authentication/origin checks. Production playback is unaffected. It validates and removes only the exact serial/host/device ADB pair, observes listener closure within five seconds and retains both driver and cleanup failures. Mapping evidence is bounded and captured without capability URLs. New real socket/mapping tests bring host coverage to **24 passing checks**, with two Linux-only skips; receipt `2026-10-29T23-23-19-956Z-dadb896b-e38f-4f20-8416-a8db1702cf66.jsonl`.

The native test now requires deliverable, non-quarantined ownership before sampling and keeps the same generation through frame evidence; disappearance yields a bounded diagnostic rather than a null dereference. The operator has confirmed **thirty seconds only for native attachment**: old retirement, relay creation, initialization, optional seek and initial Play. Five-second storage/control/native command observations, all relay/lease/root/resource budgets and scenario/suite deadlines remain unchanged. This increases observer patience without automatic replay, uncounted work or a cleanup claim. The [design decision](../design/VOD_FLUTTER_CLIENT_MIGRATION.md#approved-native-attachment-observer-decision) records the cost and exact scope; fresh implementation/runtime attribution follows.

## Final approved checkpoint

The direct-debug setup first passed all six stages with the old attachment observer, resource `1bfcc49e-4c82-4c97-953e-f35d27672f47`, receipt `2026-10-29T23-35-55-811Z-7385742c-05a4-47f2-a7bd-9e2821fdeb17.jsonl`. The approved thirty-second change was then applied solely to `NativeOutput.attach`, both APKs rebuilt, and a fresh complete native run passed.

| Final check | Result / ignored memory receipt |
| --- | --- |
| Analysis | No issues; `2026-10-29T23-42-40-759Z-3592538b-5b02-4089-b71c-a1623a55ff8d.jsonl` |
| Complete Flutter suite | 56 pass; `2026-10-29T23-42-48-863Z-2177b399-299e-4979-8131-f54d8400bbc7.jsonl` |
| Host/tooling regressions | 24 pass, two Linux-only skips; `2026-10-29T23-23-19-956Z-dadb896b-e38f-4f20-8416-a8db1702cf66.jsonl` |
| Qualification APK / exact package and launcher | Pass; `2026-10-29T23-43-13-988Z-e4040223-f1c8-4bab-9655-9bf499556f29.jsonl` |
| Normal APK / exact package and launcher | Pass; `2026-10-29T23-44-06-393Z-c868ad30-f54f-4e6e-a92a-e9407984b340.jsonl` |
| Real six-stage Android/PostgreSQL/HTTP/FFmpeg qualification | Pass with complete observed cleanup; `2026-10-29T23-45-05-320Z-2e83deda-61a6-4f54-882f-7807b92d2916.jsonl` |

Final resource: `77731a54-0e30-4d13-aaad-4b506542d02b`. Shared app source inventory: `33e52b9129b1887d19f6b31a2ea792cc1ce3ee220ded4a300021b598bd6d077b`. Qualification APK SHA-256: `4b86c118d73ade93a18dd68be362a7fdd4a61a0200a1a1dee368be9ca3a623da`; normal APK SHA-256: `8a555b384f9119a6a6d9f27f5f72eb8e9ed6cdcc367ff04fc4f8016b593a8b51`. Host-tool inventory: `72a058889757053a0d430f10954b22093a1ba75ed8c6728bfc509f7b7228183d`. The resolved Android component graph remains `fd9934978d95097b2aa1a79d7b289f9e87b677cdfb68c2ed3888aa19d44c8409`.

The authored frame proof reads frame ID 21 near native position 699–1,341 ms. The maximum observed whole native attachment in this run is **3,051 ms**; it is not a universal startup guarantee or evidence about which initialization substep was slow in prior failures. Paused seek/audio/subtitle/480p replacement preserves one viewer/history, actual Home/foreground requires explicit Play, cold restoration after 65 seconds permits cleanup without delivery, and corruption remains preserved through Close. Default and second-namespace sentinels survive the journal operations/restarts. SQL requires exactly three released viewers and corresponding histories, completed seek and zero unsettled Starts.

Every stage verifies the same guest boot identity, observes exact app process termination and validates/removes its direct VM forwarding pair. Final app data/bootstrap/journal removal, package uninstall, backend reverse absence, emulator/QEMU/ADB/listener exit and disposable PostgreSQL cleanup are confirmed. An independent exact-resource container query is empty. Existing SDK future-support warnings remain unsuppressed. No private Dispatcharr values or feed data were used or committed.

The current storage/startup/lifecycle checkpoint is qualified. Positive worker recovery, lost accepted Start/change/renew/withdraw outcomes, pending scope/I/O faults and the complete relay adversarial/backpressure/output-format matrix remain required before the overall Android gate closes. Native ambient migration follows that gate. Normal production advertisement/attachment/shared caps, iOS and broader formats remain deferred; no release is created.

## October 30 attachment and accepted-response loss checkpoint

Verified implementation: `528002d` on main. Documentation-only successors preserve the qualified source; no release.

The [documented increment](../design/VOD_FLUTTER_CLIENT_MIGRATION.md#october-30-attachment-and-lost-response-increment) is qualified on the locked stack. Current Play intent is sampled after initialization/seek. An old attachment's failure cannot invalidate a newer output, and the coordinator attaches the current output after actual old completion. Initial resume survives a lost Start response through one conditional seek before attachment. A small injected controller factory permits delayed native completion tests; the production factory and media engine are unchanged.

Five meaningful regressions exercise Pause during initialization, replacement while old initialization/disposal remains owned, scope invalidation, lost-Start resume and the real thirty-second attachment timeout with retained capacity/quarantine until actual completion. The first regression attempt failed because its test cleanup disposed the command owner twice (`2026-10-30T09-21-47-701Z-09543ef9-c34c-45f0-882d-101fc11e8852.jsonl`). The fixture was corrected; that attempt is not passing evidence.

A modular qualification-only HTTP witness forwards to one captured literal loopback backend, forwards unchanged bearer/context, refuses other routes/credentials, and follows no redirects or automatic retries. It retains request/socket completion and streams media with backpressure. No production route or fault flag was added. Only complete real successful upstream responses may become lost-response evidence. Renewal loss is armed by the owned native stage after paused replacement, leaving ordinary earlier renewals intact. The witness records only method, canonical ID-bearing path, status and completion/drop booleans, without bodies, credentials or imported metadata. Its fixed bounds and research/tradeoffs belong to the linked design.

| Check | Outcome / ignored memory receipt |
| --- | --- |
| Complete Flutter suite | 61 pass; `2026-10-30T09-23-02-898Z-89edcae8-2949-4391-b7f1-3b640461a4cf.jsonl` |
| Analysis | No issues; `2026-10-30T09-24-24-233Z-c1efa0d9-aad4-4920-b393-7b75e70fe689.jsonl` |
| Host/tooling | 31 pass, two Linux-only skips; `2026-10-30T09-27-36-090Z-bc2ddd97-c018-4802-82d1-ece2091aeb19.jsonl` |
| Qualification APK / verified package | Pass; `2026-10-30T09-25-17-847Z-b83e9551-23cf-4719-b10d-91fdc49e453a.jsonl` |
| Normal APK / verified package | Pass; `2026-10-30T09-26-21-332Z-7f14025a-6bee-4521-b42b-d70dd6dead2c.jsonl` |
| Actual seven-stage Android/PostgreSQL/HTTP/FFmpeg | Pass with cleanup; `2026-10-30T09-27-38-616Z-29db5834-2aeb-404d-bbaf-e9372deae8ff.jsonl` |

Resource `c968a183-3e28-4752-b48a-213c5015b51c` repeats all six existing stages and adds `lost-outcomes`. The 33-entry witness proves complete upstream Start/change/renew/withdraw successes with statuses **202/202/200/202**, then deliberate downstream response loss. Each selected mutation appears exactly once; explicit reads reconcile it. Native playback preserves one viewer/history and paused intent through replacement and lease reconciliation. Journal cleanup waits for definitive withdrawal settlement; no repeated Start/change/renew/withdraw or legacy downgrade occurs. SQL independently requires four released viewers/four published histories overall, exactly one fault-item viewer and completed seek, and zero unsettled Start intents.

The baseline again verifies authored frame 19 near native position 682–1,084 ms, paused seek/tracks/quality, actual Home/foreground/explicit Play, cold expiry and corruption refusal. Its maximum measured whole attachment is 2,462 ms, describing this run alone. App data/bootstrap removal, uninstall, exact forwarding/reverse removal, listener/emulator/QEMU/ADB exit and PostgreSQL cleanup are observed. An independent query finds no container with this resource label. No service stop, OS change, memory/deadline increase or private Dispatcharr feed was needed.

Attribution: mobile source `f5a4eaa98677879bab01cf7bc12a0bd9e14d8faf7652187422d2b4bdc775b58a`; backend inventory `c227e92822ef801c1ec23a7d7013c5ffbf84c281b7184bc9769752b7c8aa012c`; host tools `0c4647b09118897b4fa7458557cf925f0e35385f46e28ff6b43c62525fc9917c`; qualification APK `c60603fe06409b4219b1016642c68ccdd6354b2531e5c5d02ec7a63b20f2cafa`; normal APK `030bc09f93228df11feb190fef92d06a35416efb8293bfc39c5efda2cd76e04c`. Ignored receipts preserve full executable/source inventories. Dependencies, Flutter/Dart, the native thirty-second observer, control/storage five-second limits, relay/lease/root budgets and approved guest resources are unchanged.

**Next recommended item:** create the qualification-only Windows owned-FFmpeg pacing/stall fixture, then demonstrate positive server-worker recovery with an actual native output-bound checkpoint and the unchanged thirty-second watchdog. Existing Linux pidfd/SIGSTOP fixtures cannot simply run on Windows; arbitrary termination is not evidence of an eligible stall. Then finish pending scope/control/read cancellation and the remaining relay adversarial/backpressure/output-format matrix. This is a completed fault/attachment increment, not completion of the overall Android phase. Native ambient follows that gate; production advertisement/attachment/caps, iOS and broader media remain separate.

[PR #6 retrial](SVELTEKIT_3_UPGRADE_REVIEW.md#october-30-retrial) again fails framework configuration validation and is fully restored. No stale conflict/rebase, PR merge, dependency update or release occurs.


## Windows worker fixture follow-up

The historical pending result below is superseded by the [qualified October 31 observer](../design/FLUTTER_WORKER_RECOVERY_OBSERVER.md#passing-real-native-repeat-and-final-boundary): 94 Flutter tests, clean analysis, both APKs and all eight genuine native stages pass, with seventeen negative reads followed by positive proof and exactly one same-viewer Recover. Real checkpoint/Stalled/exit, SQL identity/budget and full cleanup are confirmed. Its authority retains exact inputs/receipts, the earlier memory interruption, research/tradeoffs and two-AVD cleanup. Next: pending Android scope/control/read cancellation and remaining relay adversarial/backpressure/output-format qualification before native ambient. Overall production attachment/caps, physical-device fidelity and other platform/format gates remain separate.

The next checkpoint's exact scope, official research/tradeoffs, backend proof, corrected and failed native attempts, artifact reuse, initial commit-headroom hold and latest client failure are maintained in [Android Windows worker recovery](ANDROID_WORKER_RECOVERY.md). Four real backend guard runs qualify owned suspension and the unchanged watchdog's Stalled/physical-exit/cleanup behavior. A bounded forty-second worker fixture gives a live process after readiness; the eight-second native picture stages remain separate. The latest controlled repeat passes all seven established native stages, then confirms a real 503-ms checkpoint/Stalled/physical exit but fails automatic recovery with `media_unavailable`. App/VM/backend cleanup is confirmed. Review bounded positive-evidence observation next; the overall Android gate remains pending. The controlled runner requests SwiftShader without guest Vulkan; no production manifest, SDK version, dependency or budget change is made.

## October 31 scope-ownership implementation checkpoint

The confirmed [scope authority](../design/FLUTTER_SCOPE_CANCELLATION.md#implementation-and-verification-checkpoint) owns current implementation and exact evidence. All 117 Flutter tests, analysis, host checks and both current APKs pass. Both actual-provider native scope journeys and their four released viewers/four histories/zero unsettled Starts checks pass. The latest current-source original suite passes seven journeys, then its host driver loses the VM-service connection before the worker journey begins. The earlier full original-suite pass and later memory/driver/helper failures remain independently attributed; overall current-source native acceptance is still pending.

The next fresh run executes the two new journeys first in a separately attributed database/VM suite, then preserves all original eight journeys and exact five-viewer/history assertions. The new suite has independent four-viewer/history and zero-unsettled checks. Both suites share one thirty-minute deadline; one VM runs at a time. Bounded failure diagnostics redact captured credentials and local capabilities, and do not replay application work. Existing three-minute native scenarios, SDK/guest/rendering, root and host limits remain unchanged. Reuse compiler/APKs only after current source/executable checks; runtime cases execute fresh.

Six new AVDs are removed after physical-owner/listener checks; [storage outcomes](../operations/DEVELOPMENT_STORAGE.md#scope-qualification-maintenance--october-31) preserve retained artifacts and the policy-blocked temporary-fixture deletion. [Host attribution](QUALIFICATION_MEMORY_ATTRIBUTION.md) confirms restored headroom and observed process release; the latest driver failure is not a memory-guard stop or demonstrated application crash. Review [explicit driver bootstrap](ANDROID_DRIVER_BOOTSTRAP.md) and complete overall native acceptance before the remaining relay matrix, then ambient. Production attachment/caps remain disabled; no release.
