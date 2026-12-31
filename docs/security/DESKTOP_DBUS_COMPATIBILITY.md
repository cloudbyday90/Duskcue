# Linux desktop D-Bus compatibility

## Phase 8J decision, December 31, 2026

Keep the patched zbus 5.19.2 and zvariant 5.15.2 stack. The three maintenance notices can go away only after all selected users of the old standalone crates migrate. The [zbus 6 upgrade guide](https://z-galaxy.github.io/zbus/upgrading-to-6.html) describes the integrated wire format, names, macros and changed runtime features. [RustSec's zbus](https://rustsec.org/advisories/RUSTSEC-2026-0740.html) and [zvariant](https://rustsec.org/advisories/RUSTSEC-2026-0741.html) fixes already apply to the current lock. Retain all advisory checks.

## Caller evidence

Compared the locked versions and checksums to the [Cargo sparse index](https://doc.rust-lang.org/stable/cargo/reference/registry-index.html). Checked the newest non-yanked stable releases and the actual Linux [reverse dependency graph](https://doc.rust-lang.org/cargo/commands/cargo-tree.html) on `41e0f99`. The requirements below describe published manifests at review time.

| Direct zbus caller | Locked requirement | Upgrade path or blocker |
| --- | --- | --- |
| [notify-rust](https://docs.rs/crate/notify-rust/latest) 4.18.0 | ^5 through the enabled zbus backend | 4.19.1 requests ^6 with proxy support. The notification plugin allows it but uses zbus directly too. |
| [Notification plugin](https://docs.rs/crate/tauri-plugin-notification/latest/source/Cargo.toml) 2.8.1 | ^5 on Linux | Latest stable still requires 5. The plugin builds its own blocking connection, sends notifications and listens for signals. |
| [Single-instance plugin](https://docs.rs/crate/tauri-plugin-single-instance/latest/source/Cargo.toml) 2.5.5 | ^5.9 on Linux | Latest stable still requires 5 for bus ownership and secondary launches. Keep the deep-link feature. |
| Secret Service 5.1.0 | ^5 with blocking API | 6.0.0 requests ^6. The locked store requires Secret Service ^5.1. |
| Secret Service keyring store 1.0.0 | ^5.14 | 2.0.0 requests both zbus and Secret Service ^6. [Keyring](https://docs.rs/crate/keyring/latest/source/Cargo.toml.orig) 4.1.2 requires store ^1.0.0 and even 4.2.0 requires ^1. Preserve the Rust crypto backend. |

Cargo rejected precise updates to zbus 6.11.1, Secret Service 6.0.0 and the store 2.0.0 in a disposable copy. The first offline notify-rust experiment lacked the necessary futures-lite selection. With the registry available, notify-rust 4.19.1 resolved both zbus 5.19.2 and 6.11.1 on Linux, kept zvariant 5.15.2 and changed Windows and macOS dependencies. No candidate application was shipped or run.

| Choice | Benefit | Cost |
| --- | --- | --- |
| Keep the patched lock and verify the graph | Preserves the qualified integrations with one D-Bus runtime | Three D-Bus maintenance notices remain alongside chrono |
| Advance notify-rust alone | Gains the new notification backend | Two runtimes, all old notices and unrelated platform changes |
| Fork the plugins and replace the keyring integration | Could remove old dependencies sooner | Ongoing maintenance of credential, signal and process-lifetime behavior |
| Coordinate supported upstream releases | Can remove the old stack without forks | Requires compatible Tauri plugins and a keyring path to store 2 |

## Qualification contract

Use the existing [isolated desktop workflow](DESKTOP_DBUS_SECURITY.md). Check frozen production and test graphs against the reviewed five direct callers, required features and patched 5.x line. A mixed or missing zbus selection must fail before a test image qualifies. Compare full server and desktop graphs separately, including ARM64 resolution. Keep the compiler, memory, isolation and 105-second session limits unchanged.

Exercise private [Secret Service](https://specifications.freedesktop.org/secret-service/latest-single/) storage and loss handling, real single-instance routing, X11 and Wayland. For the [Notify message](https://specifications.freedesktop.org/notification/latest/protocol.html), submit synthetic navigation data and allow only the expected public fields on the wire. Check both controlled refusal and subsequent delivery. The executable name in the fixture is `check`. This verifies the fixture payload, without asserting notification clicks or screen-reader behavior. Keep [programmatically available status messages](https://www.w3.org/WAI/WCAG21/Understanding/status-messages) in the client independent of native notification success.

## Local results

The [build check](../../docker/desktop-bus/build/check_graph.py) runs Cargo with `--frozen` and unqualified `--invert zbus` for the native Linux desktop. Both production and test trees must have one reviewed 5.x root at or above 5.19.2, blocking and async I/O, the five expected direct users, the Rust crypto features and deep-link support. Three [build-only tests](../../docker/desktop-bus/build/test_check_graph.py) cover valid patches, shape and version drift, and missing features. The check requires review when Cargo changes its output or a caller changes. It cannot replace the vulnerability and yank audit.

The disposable mixed lock split the callers four to one between 5.19.2 and 6.11.1. Cargo rejected the unqualified selection as ambiguous in both production and test graphs for x64 and ARM64 Linux. Explicit reverse trees confirmed notify-rust alone selected 6. The main lock stayed byte-identical. All 16 sorted package and feature inventories matched Phase 8I.

| Target | Production packages and features | Including test dependencies | zbus |
| --- | ---: | ---: | --- |
| Windows server MSVC / GNU | 571 / 574 | 571 / 574 | Absent |
| Linux server musl x64 / ARM64 | 570 / 569 | 570 / 569 | Absent |
| Desktop Windows MSVC / Apple Silicon | 309 / 303 | 309 / 303 | Absent |
| Desktop Linux GNU x64 / ARM64 | 400 / 400 | 400 / 400 | 5.19.2 only |

Windows passed nine tooling tests, the locked desktop check, five portable Rust tests, strict all-target desktop Clippy and formatting of the changed Rust fixture. The 58-file desktop input digest was `88038e679c9025e16f3483d846fef7b24190e28070669d5800411a53e88a582c`. Build `ed450386` passed both graph checks, then failed runtime admission with less than 5.5 GiB available in WSL. The unchanged retry used the cached build after memory recovered. No service was stopped.

Native Linux x64 run `67842e74-7641-4689-b2a8-3bc45301459c` passed all twelve stages and removed its container. It covered executor teardown, absent display and bus, layout and shell on both displays, keyring isolation, controlled notification rejection and delivery, single-instance navigation, keyring loss and live bus loss. The [test receiver](../../docker/desktop-bus/notifications.py) checked app, icon, title, body, order, replacement ID, actions, hints and timeout. The private link did not appear in these fields. The existing AppIndicator deprecation and Weston layer shutdown diagnostic recurred. ARM64 desktop coverage here is graph resolution only.

## Audit and publication

GitHub verified [signed commit `61fd869`](https://github.com/cloudbyday90/Duskcue/commit/61fd869797784e90d137c4d1c2764877516473dd) on main. Both unfiltered audits used RustSec revision `3231c6234257742c4c9db43aa07cf9eaad7f9279` with 1,712 entries. The lock blob stayed `811d4b619aeb7a724b8b10a931dd783bc870c620`. Zero vulnerabilities and zero yanked packages were reported. The one-warning target remains blocked. The four maintenance notices are chrono 0.4.45, zvariant 5.15.2, zvariant_derive 5.15.1 and zbus_names 4.3.5. No open GitHub PR, Dependabot branch or open Dependabot alert was available at review time.

[Client packaging](https://github.com/cloudbyday90/Duskcue/actions/runs/52936723084) verified the Ubuntu DEB, macOS app and Windows NSIS installer. The Ubuntu build compiled the same patched zbus and zvariant versions. Android and iOS metadata jobs passed. [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/52936723413) and [copyright checks](https://github.com/cloudbyday90/Duskcue/actions/runs/52936723288) passed. These are validation builds. No release was created.

[Hosted qualification](https://github.com/cloudbyday90/Duskcue/actions/runs/52936723303) passed shared web checks, [Windows WebView2](https://github.com/cloudbyday90/Duskcue/actions/runs/52936723303/job/163892602638) media and 400% zoom, and both x64 and ARM64 Linux server playback jobs with strict Clippy. Chromium reported 173 passes and two cases that passed on retry. In [Live TV management](../../clients/web/tests/e2e/live-tv-management.spec.ts), the self-household save test initially timed out waiting for the household route. The rotation and replacement test observed zero writes where it expected one after closing the dialog. Track both independently. The static fallback and all three caption checks passed without retries.

[Phase 8N](../design/LIVE_TV_DIALOG_LIFECYCLE.md) captured another self-household navigation timeout and now waits for a confirmed save before navigation. The rotation and replacement journey passed five local repetitions. The earlier zero-write observation remains unattributed.

See [storage maintenance](../operations/DEVELOPMENT_STORAGE.md#december-31-rust-phase-8j-maintenance) for cleanup and the [dependency roadmap](RUST_DEPENDENCY_ROADMAP.md#phase-8j-dependency-results-and-phase-8k-recommendation) for migration prerequisites.
