# Linux desktop D-Bus security

## December 31 Phase 8J compatibility

The [caller review and qualification](DESKTOP_DBUS_COMPATIBILITY.md) retain the patched 5.x runtime. The native Linux fixture now checks the direct zbus dependencies and required features of both builds. Its notification receiver compares every public argument to the fixture contract while the sender supplies synthetic private link data. Rejection, a second explicit delivery and the remaining desktop stages passed under the same limits. No production notification content, service permission or credential policy changed.

## December 30 Phase 8G widget layout

The [GTK field layout tests](GTK_FIELD_LAYOUT.md) add two checks to the private session. The X11 and Wayland processes each create a separate completion file after verifying layout and child release. The host requires `x11-layout` immediately before `x11-shell` and `wayland-layout` immediately before `wayland-shell`. All twelve stages must pass. The template and its Rust fixture are part of the source digest. No new D-Bus endpoint, GTK permission or timeout was added.

## December 30 Phase 8E executor lifecycle

The [Linux desktop executor check](ASYNC_EXECUTOR.md) adds a tenth required stage to the private session. It exercises cancellation and executor destruction before the existing display, bus and service tests. The runner requires the Rust completion file and a single ordered `executor-teardown` success marker. The 105-second session budget and isolation rules still apply. The Linux test dependency exercises the version already selected by zbus. Production D-Bus permissions, keyring behavior and notification content are unchanged.

## December 29 Phase 8C security follow-up

The closing audit for [validation compatibility](VALIDATION_MACROS.md) fetched RustSec revision `55fbfd2` with two additional advisories. Neither package changed in the validation update. RUSTSEC-2026-0740 covers [zbus message and connection handling](https://github.com/z-galaxy/zbus/pull/2272), and RUSTSEC-2026-0741 covers [zvariant allocation and conversion failures](https://github.com/z-galaxy/zbus/pull/2273). The new inventory reports both as vulnerabilities in the prior desktop lock.

Use the compatible 5.x patches. The targeted Cargo preview selects zbus and zbus_macros 5.19.2, zvariant 5.15.2 and zvariant_utils 4.2.1. A major-version migration would also require evaluating plugin APIs and the replacement of standalone bindings. Retain the maintenance notices pending that separate work. Require an unfiltered audit on the new database, compare server and desktop package features, verify temporary bus loss, notifications, tray, keyring and single-instance behavior with the existing private Linux fixture, and repeat the hosted checks. Keep the native sandbox, resource limits, production interfaces and advisory policy unchanged.

The [new RustSec revision](https://github.com/rustsec/advisory-db/commit/55fbfd28e673c42dbf029e5ad0271f8b8c68d22f) contains 1,711 entries. The unfiltered audit at `d92be8b` reported two vulnerabilities against that revision. The four-patch candidate restored zero and retained the same six unmaintained and four yanked package names. The existing zvariant maintenance notice applies to the patched version too.

Cargo's initial resolution also moved seventeen unrelated dependency edges. Restored the prior windows-sys, windows-link and getrandom selections and checked the lock with Cargo. The final diff contains only four version and checksum pairs. All four downloaded crates matched those checksums. Sorted package and feature sets remained identical for the Windows MSVC and GNU servers, Linux musl x64 and ARM64 servers, Windows MSVC desktop and Apple Silicon desktop. Both Linux GNU desktop graphs changed only the four patch versions. The final lock blob is `bacb89ac51ebc0b3a0eb31398c74b3ed3e7d3522`.

GitHub verified [signed patch 7ed2bfe](https://github.com/cloudbyday90/Duskcue/commit/7ed2bfe47edaad5ab612b76ea01d8460c2d818bb). Its 53-file desktop digest was `ed984512814200dccff6d1931d15955476406d2af39bfe373e08c7a0eaf0ad8e`. All nine tooling tests passed. Linux run `4177130a` produced nine markers but failed when reading WSL memory metadata exceeded five seconds. Run `d4b93a60` failed the same metadata limit before runtime. Neither qualifies. With normal telemetry restored, native Linux x64 run `6146a169-383f-4cc2-87c4-b77b98e94c7b` passed all nine checks and removed its container. No GTK critical occurred. The AppIndicator deprecation and Weston layer shutdown diagnostic also appear in the Phase 8B log. The isolated checks establish ordinary integration and loss handling. They do not exercise every malformed input addressed upstream.

## Phase 8B display integration

The [desktop display fixture](DESKTOP_DISPLAY_SAFETY.md) extends the isolated session to nine ordered checks. The original six checks still use the private keyring, controlled notification receiver and real secondary process. Before unlocking the test keyring, two fresh graphical processes use the existing shell and app_info command. Each must register its own tray on the private bus, expose the five expected menu commands and handle Server Status and Quit. The fixture checks the registration sender, bus owner and Unix PID before activating a menu. The Wayland child cannot fall back to the X11 server.

The public command surface, origin normalization, keyring service name and capability allowlist are unchanged. The loopback page, watcher and probe are isolated test resources. See [storage maintenance](../operations/DEVELOPMENT_STORAGE.md) for disposal of the source copies and test images.

## Phase 8A regression, December 29, 2026

The [I/O update](LINUX_IO_SAFETY.md) retained rustix 1.1.7 in the Linux GNU desktop graphs. The native amd64 isolated session passed cold bus loss, keyring, notification delivery, single-instance routing, service loss and live bus loss. The first pass preceded a line-ending correction in the workspace manifest. The first exact-source build completed but WSL lacked the required reserve for runtime admission. That attempt is excluded. After disposable PostgreSQL cleanup the same guard admitted the retry and all six phases passed again. The final 50-file desktop input SHA-256 was `ba975f8369ac273dad5e7a97a01db8539ea537d7cef90442446c0aa376387e23`. The session container was removed. No host bus, user secrets or external display was used. ARM64 desktop coverage is limited to dependency resolution.

## Decision, December 29, 2026

Phase 5 follows the [Quinn update](QUINN_TRANSPORT_SECURITY.md). At `66dc45d` an unfiltered audit lists two findings. [RUSTSEC-2026-0724](https://rustsec.org/advisories/RUSTSEC-2026-0724.html) concerns connection loss when reading unfamiliar D-Bus headers. Choose zbus 5.19.1, the first fixed 5.x version. Preserve the existing Tauri, notification, single-instance, deep-link and keyring packages. Keep the server, HTTP transport, operator settings and production playback controls unchanged.

| Option | Benefit | Tradeoff |
| --- | --- | --- |
| Scoped update to 5.19.1 | Fits the existing desktop dependencies and includes the upstream fix | Needs compatible zbus macros, names and zvariant family updates and their proc-macro dependencies |
| Change consumers to zbus 6 | A newer API also has a fix | Requires coordinated upstream changes and broader qualification |
| Restart after failure | Can limit downtime for some services | Does not resolve the advisory or preserve an in-flight desktop operation |

Use the scoped update. Compare both locked and selected graphs, including Windows and Apple selections. Verify one remaining entry on a common advisory revision. Review any Windows dependency reselection separately.

## Desktop contracts

The Linux Tauri desktop selects zbus through notify-rust, the single-instance plugin and the Secret Service keyring store. Astra independently identified that successful notification submission and secondary process exit are insufficient evidence of delivery. Observe a real [Notify call](https://specifications.freedesktop.org/notification/latest-single/) and the primary's navigation event. Inspect the [single-instance plugin](https://v2.tauri.app/plugin/single-instance/) and [deep-link integration](https://v2.tauri.app/plugin/deep-linking/) together. Retain the application's route allowlist and check that a normal link produces exactly one navigation, with no forwarding of unrelated URLs.

Use a disposable [session bus](https://dbus.freedesktop.org/doc/dbus-daemon.1.html), virtual display and [GNOME keyring](https://manpages.debian.org/experimental/gnome-keyring/gnome-keyring-daemon.1.en.html). Do not inherit the host display, session bus, keyring or application state. Use synthetic origins and nonpersistent test material. [Secret Service lookup attributes](https://specifications.freedesktop.org/secret-service/latest/lookup-attributes.html) can be visible to other clients. Keep tokens out of attributes, logs, evidence and arguments. Verify credential replacement, origin isolation, deletion, absence and failure on an unavailable store. Distinguish service failure and complete bus loss from normal absence.

Use the existing Windows resource supervisor, local Docker ownership checks, Linux telemetry and bounded runtime. Keep test controls out of production builds. No web interface or accessibility contract changes are needed.

## Lock and audit evidence

The workspace lock changes zbus and zbus_macros to 5.19.1, zbus_names to 4.3.5, zvariant and zvariant_derive to 5.15.1 and zvariant_utils to 4.2.0. This adds zcheapstr 1.4.0 and syn 3.0.12 alongside the previously locked syn versions. All eight downloaded archives matched the SHA-256 checksums. Their declared minimum Rust versions are at most 1.87. No manifest, package patch, advisory exception or operating system permission changed.

Compared sorted package and feature rows from `cargo tree --locked --offline -p duskcue-desktop` with identical target selections on both sides. The Windows x64 MSVC and Apple Silicon rows matched exactly, with 317 and 319 rows respectively. Both Linux GNU targets, x64 and arm64, went from 418 to 420 rows with the same zbus features. The all-target inventory went from 533 to 535. Unrelated Windows, num_enum_derive and tempfile resolutions were kept at their original values.

Unfiltered `cargo audit --json` with cargo-audit 0.22.2 used the same 1,699 advisories at `d64a489f4df0b8af2047fdf7bb6c59b92faa5178`. Vulnerabilities fell from two to one. Both runs exited 1. Only [RUSTSEC-2026-0459](https://rustsec.org/advisories/RUSTSEC-2026-0459.html) against bundled libsqlite3-sys 0.30.1 remains. No new advisory/package pair appeared. The 13 unmaintained, four unsound and four yanked warnings remain, including existing maintenance warnings for zbus_names, zvariant and zvariant_derive at their new versions.

## Implementation and limits

Register single-instance first. In the locked plugins, secondary Linux and Windows launches deliver the argument vector and can also emit a plugin event for a single configured link. Use the argument vector once for the application's navigation event, skip the executable and filter each URL through the existing route mapping. Retain the native URL listener on platforms with separate OS URL events. The web bridge still validates the route and server authorization remains mandatory. Avoiding duplicate transitions supports [predictable navigation](https://www.w3.org/WAI/WCAG21/Understanding/on-input). This work makes no accessibility conformance claim.

The three credential commands share origin normalization and keyring entry construction. Only a missing entry returns an empty read or an idempotent delete. Other storage errors return a fixed message, keeping native diagnostics out of the webview at the cost of less UI troubleshooting detail. There is no new persistence fallback, reconnect loop or request replay. Linux notification delivery stays asynchronous and best effort.

## Reproduction

Run each preset separately with `node scripts/testing-memory/run.mjs <preset>` on Windows. Use `desktop-bus-tooling` for evidence checks and `desktop-bus-linux` with a local amd64 Linux Docker engine for the session. The latter snapshots selected inputs, builds the locked Tauri executable and its library tests with two Cargo jobs, and rechecks the source digest. The compiler uses a digest-pinned Rust image, Debian packages and dedicated locked Cargo caches. Package installation and crate downloads need network access. Debian repository packages may advance between clean builds.

The two-minute runtime uses an unprivileged account, read-only root, no host mounts, no external network, no capabilities, no new privileges and a 128 MiB temporary filesystem. Limits are two CPUs, 4 GiB with no extra swap and 256 processes. The fixture owns Xvfb, a private bus with no service activation directories and a disposable unlocked Secret Service. The test primary uses the desktop plugin builder without a webview. It observes a notification receiver and navigation events from real secondary launches. The fixture requires explicit Rust completion, ordered evidence, a successful process and container exit, cleanup and passing memory telemetry. It does not exercise a window manager, tray interaction, notification clicks, first-launch rendering or an advisory-specific malformed message.

Windows checks use `desktop-cargo-check`, `desktop-cargo-test`, `desktop-cargo-clippy` and the shared web client tests. These avoid touching the signed-in user's credentials or launching an unisolated desktop.

## Local qualification, December 29

The final Linux run `a5001786-5b37-41da-af64-f2d3235c3d92` passed on source manifest `d38620c29c73471e6904b55627db73f772201ebe1224db2efffe6a77b54b5bad` with image `sha256:c39ad2ab739cd7c32c6c8f5fa578209b02204ccd9367dfb37a8ec9b28d1349a6`. The four Rust processes each ran the selected test and left their required completion marker. All six checks passed.

| Check | Observation |
| --- | --- |
| Absent bus | Cold read, write and clear returned the storage error |
| Keyring | An independent process read both normalized origins after replacement. Clearing one twice left the other available |
| Notifications | The receiver rejected one request and then received the expected title and body on the next explicit request |
| Single instance | Three secondary launches preserved the primary bus owner. An unrelated scheme and an unknown route produced no extra navigation. The one allowed link produced exactly one Live TV event |
| Lost service | Removing the keyring while the bus stayed up made the initialized primary refuse credential operations |
| Lost bus | A fresh process wrote and read a credential after keyring restart. Terminating the bus while the store was healthy made that process refuse all three operations |

On Windows, the desktop and server locked checks, strict desktop Clippy and five portable Rust tests passed. Cargo still reports the pre-existing unused desktop manifest dependency `duskcue-types`. Nine tooling tests, 37 Node playback and fixture checks and 100 Vitest cases in seven desktop, authentication, routing, selection and event suites passed. The client contract verifier checked 119 routes. No interactive Windows notification, credential prompt or macOS session was exercised. The all-target server tree does not select zbus.

## Publication and recommendation

Hosted Windows WebView2 setup initially stopped at the pinned FFmpeg URL with HTTP 404, also seen before Phase 5. The [Windows fixture](../ci/TONIGHT_DESKTOP_TESTS.md) now points to the publisher's archived copy verified against the unchanged digest. PowerShell parsing, local installation refusal and 31 combined tooling and hosted helper tests passed.

GitHub verified the signed [fixture correction](https://github.com/cloudbyday90/Duskcue/commit/ca07846872ed1222a13b969db3990f8428e57401). On that revision the [Windows WebView2 journey](https://github.com/cloudbyday90/Duskcue/actions/runs/52509703430/job/162459906198) passed installation, prerequisite checks, isolated compilation, native IPC, media and 400% zoom. Tauri packaging passed on [Windows](https://github.com/cloudbyday90/Duskcue/actions/runs/52509703506/job/162452075787), [Ubuntu](https://github.com/cloudbyday90/Duskcue/actions/runs/52509703506/job/162452075437) and [macOS](https://github.com/cloudbyday90/Duskcue/actions/runs/52509703506/job/162452075953). [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/52509703586) passed. These are desktop-specific results. The wider workflows reported Android relay, iOS metadata and [TV conformance](https://github.com/cloudbyday90/Duskcue/actions/runs/52509703431) failures. Linux server playback jobs on the implementation commit stopped at strict server Clippy.

GitHub verified [9d0b279](https://github.com/cloudbyday90/Duskcue/commit/9d0b279643bc121b4210aa286b5785e90fe85da2) directly on main. Its tree matched the staged tree and the remote Cargo.lock blob matched the tested blob `dc507abb567f835c36c6a8e190f4b90e825c408c`. GitHub reported zero open Dependabot alerts. No open PR or Dependabot branch was available to test or rebase. No release was created. See [development storage](../operations/DEVELOPMENT_STORAGE.md#december-29-rust-phase-5-maintenance) for the interrupted runs and cleanup.

Retain the fixed 5.x stack and the isolated test for future plugin or credential changes. Prioritize bundled SQLite next. The Windows server selects libsqlite3-sys 0.30.1 via rusqlite 0.32.1. The locked sqlx-sqlite 0.9.0 manifest allows versions from 0.30.1 up to, but excluding, 0.38.0. The first fixed bundled line is 0.39.0. Resolve the workspace constraint and confirm the selected native library before declaring the last finding closed.
