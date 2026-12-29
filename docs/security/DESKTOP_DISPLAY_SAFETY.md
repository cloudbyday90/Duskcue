# Linux desktop display safety

## Phase 8B decision, December 29, 2026

Starting from `33f3c41`, [RustSec's tao advisory](https://rustsec.org/advisories/RUSTSEC-2026-0717.html) covers unchecked X11 display pointers. [The glib advisory](https://rustsec.org/advisories/RUSTSEC-2024-0429.html) covers a mutable output in the string variant iterator. Both appear in the desktop lock. A failed GTK startup and a failed X11 handle request after startup are distinct cases.

| Option | Benefit | Cost |
| --- | --- | --- |
| Update the runtime within the old GTK family | Smaller rebuild, patched tao | Trial resolution chose Tauri 2.12.7 with glib 0.18.5 still present |
| Add independent patched crates | Easy to declare | Old transitive copies can remain and native library links can conflict |
| Upgrade the desktop stack together | Removes both affected families from the lock and exercises one set of native bindings | Requires plugin, tray, packaging and JavaScript compatibility checks |

Use the third option. Align [Tauri 2.13.1](https://v2.tauri.app/release/tauri/v2.13.1/), [runtime-wry 2.14](https://docs.rs/crate/tauri-runtime-wry/latest/source/Cargo.toml.orig), tao 0.38, [GTK 0.19](https://docs.rs/crate/gtk/latest), glib 0.22, WebKit bindings 3, [tray-icon 0.27](https://github.com/tauri-apps/tray-icon/releases) and [dialog 2.9](https://docs.rs/crate/tauri-plugin-dialog/latest/source/Cargo.toml.orig). Keep [GTK 3 and system WebKitGTK 4.1](https://tauri.app/start/prerequisites/), the AppIndicator backend and the existing capability list. Align the [JavaScript API](https://v2.tauri.app/develop/updating-dependencies/) and [CLI](https://tauri.app/release/tauri-cli/v2.13.1/) with the runtime. Cargo initially selected cargo-platform 0.3.5, which requires Rust 1.97. Lock compatible 0.3.3 for the existing Rust 1.96 image. Compare the server graphs before and after and check the entire lock without audit exemptions.

## Startup and verification

On Linux, check [GTK initialization](https://docs.rs/gtk/latest/src/gtk/rt.rs.html) on the main thread before entering tao. Report a fixed, nonzero startup refusal if no display opens. Never print a launch URL or try to select a different backend. Keep normal toolkit choice, single-instance handling and tray commands. Outside Linux, retain the existing launch behavior.

Astra identified that the [private D-Bus suite](DESKTOP_DBUS_SECURITY.md) skips the shell and window. Preserve those six checks. Add clean-process checks for missing and unreachable displays, plus a private Xvfb session and [Weston nested on the virtual display](https://manpages.debian.org/trixie/weston/weston.1.en.html). Force one [GDK backend](https://docs.gtk.org/gtk3/running.html) at a time only in the fixture. Observe the actual handle, string iteration, window, event loop, tray registration and menu action. Keep the existing sandbox, compiler, runtime and cleanup limits. No host display, credentials, network service or production test command is needed.

The initial headless compositor had no keyboard seat. Both page and tray interactions completed despite GDK critical diagnostics. Provide Weston with the virtual Xvfb seat and force software compositing. Remove DISPLAY and XAUTHORITY from the Wayland client and require a Wayland handle. Run each graphical test with fatal GLib critical errors. The existing [AppIndicator deprecation](https://github.com/tauri-apps/tray-icon/issues/260) is a native system library diagnostic. Keep it visible. Evaluate [linux-ksni](https://v2.tauri.app/release/tauri/v2.13.0/) independently because that backend changes Linux click handling and tray behavior when a session bus is unavailable.

Check Windows Rust and WebView2, Linux on both server architectures, and desktop bundles on Ubuntu, Windows and macOS. Retain the existing web keyboard and zoom checks. [Visible focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible) remains necessary for keyboard navigation. A synthetic tray selection alone cannot establish assistive technology behavior. Keep production viewer enforcement and playback attachment off.

## Implementation

The Linux [entry point](../../clients/desktop/src-tauri/src/main.rs) performs the display check. A successful call stays on the same thread through Tauri startup. Linux tests add the already resolved raw-window-handle as a development dependency. The desktop manifest drops the unused direct duskcue-types and Tokio dependencies. The runtime still uses Tokio through Tauri. The web client uses API 2.13.0 and the desktop build uses CLI 2.13.1. [Packaging](../../.github/workflows/client-packaging.yml) fails if a desktop build rewrites a dependency lock.

| Boundary | Required observation |
| --- | --- |
| No display | The actual binary with no display and with an unreachable X11 address exits with code 1 and only the fixed error. A sentinel launch argument must stay out of both output streams |
| GTK and tao | Separate fresh processes report Xlib and Wayland handles. Temporarily withholding the private Xvfb authority copy after a successful open must yield an unavailable handle. Restoring it must permit a fresh open. The Wayland process has no X11 display |
| glib | The same processes exercise forward, reverse, indexed and last iteration on a string variant with non-ASCII values |
| WebKit | A fixture-only loopback document changes title only after the existing app_info command returns Duskcue. No test IPC command or broader capability is installed |
| Tray | A private [watcher](https://specifications.freedesktop.org/status-notifier-item/latest/status-notifier-watcher.html) observes registration. Verify [D-Bus](https://dbus.freedesktop.org/doc/dbus-specification.html) ownership against the running process, exercise Server Status through the exported menu, require the exact settings and status events, then exit via Quit |

Use the [desktop session](../../docker/desktop-bus/session.py) and [display checks](../../docker/desktop-bus/display.py) with the [Rust fixture](../../clients/desktop/src-tauri/src/desktop_display_tests.rs). Tests run in a disposable home. A missing, extra, reordered or repeated output marker, missing child completion, memory failure or dirty exit invalidates the result. Preserve the 105-second inner timeout and the 120-second supervised runtime limit.

Locked feature comparisons covered Windows MSVC and GNU plus Linux musl x64 and ARM64 for the server. The only change in each is [pkg-config](https://docs.rs/crate/pkg-config/latest) 0.3.33 to 0.3.34, required by system-deps 9.0.1. The desktop graphs for Windows MSVC, Apple Silicon and Linux GNU x64 and ARM64 select tao 0.38.0. Both Linux graphs select GTK 0.19.0, glib 0.22.11 and WebKit bindings 3.1.0. The lock contains no older copies of those four crates.

## Native verification

GitHub verified signed implementation [48dc205](https://github.com/cloudbyday90/Duskcue/commit/48dc2053df90b70af3ee246642b674e83fa1dce8). The tested Cargo.lock blob is `8c791fb5e6344f28892e43cb47181f246e6c3357`. Windows passed locked desktop check, strict all-target Clippy and all five portable tests. All nine desktop tooling tests passed. The hosted [WebView2 run](https://github.com/cloudbyday90/Duskcue/actions/runs/52602392053/job/162771333700) passed native IPC, media and 400% zoom.

The first Linux build completed but a WSL metadata read exceeded five seconds before runtime. The next run exposed a fixture error when a tray registered by unique name. Compare unique names directly and resolve only well-known names before checking the PID. The first nine-check pass exposed the missing input seat described above. With that corrected, native Linux amd64 run `b2f72bcc-8704-4ec4-914f-5de6496d5b9b` passed all nine checks with no GTK criticals. Its 53-file SHA-256 was `df8e7e0a30e2fdb33d24584d277609b28202a38c2a704df82821fb988a1d8500`, image `sha256:f70a7f7fb4e1ea7929ea765825e8bb52946b8dc1b9ac24dae617bc40326c9851`. Both the old and new Debian images installed libayatana-appindicator3-1 0.5.94-1. The expanded test now observes its deprecation notice on both displays.

Native tests used software displays and an isolated page. Physical input, GPU behavior, the full web UI under WebKitGTK, distribution-specific panels and ARM64 desktop execution remain outside that evidence. No sandbox exceptions, host display sockets or operating system changes were needed.

## Bundle verification

The original smoke job could pass with only an executable because [bundling defaults to off](https://v2.tauri.app/reference/config/). Following Astra's review, [7a6a544](https://github.com/cloudbyday90/Duskcue/commit/7a6a54467f362911af53c3f71d7da28df8face97) requested [explicit bundle formats](https://v2.tauri.app/reference/cli/). The first Debian check assumed a particular path prefix in a text listing and did not establish the binary's presence. [c8061ac](https://github.com/cloudbyday90/Duskcue/commit/c8061ace5dfb227e45d78f282f87ada3cfa45923) switched to temporary extraction and direct inspection. Both CI changes preserved the tested desktop and server inputs.

| Debug artifact | Check on the final packaging revision | Result |
| --- | --- | --- |
| [Debian x64](https://github.com/cloudbyday90/Duskcue/actions/runs/52604168952/job/162777504699) | Extract the package, require the application ELF header and executable permission | Passed, 65.97 MiB |
| [Windows x64 NSIS](https://github.com/cloudbyday90/Duskcue/actions/runs/52604168952/job/162777504233) | Require a single nonempty installer with an executable header | Passed, 5.32 MiB |
| [macOS app](https://github.com/cloudbyday90/Duskcue/actions/runs/52604168952/job/162777504700) | Check bundle identity and nonempty executable named by Info.plist | Passed, 49.93 MiB |

The three packages preserved all tested dependency locks. These are debug build checks. No installer was distributed, no signing or notarization claim is made for these packages, and no release was created. The combined packaging workflow remains red on two existing mobile failures. [Android](https://github.com/cloudbyday90/Duskcue/actions/runs/52604168952/job/162777504756) passed 169 tests and reported a peer reset in the relay header and late pipelining test. [iOS metadata](https://github.com/cloudbyday90/Duskcue/actions/runs/52604168952/job/162777504877) passed Info.plist and failed when plutil read the icon set JSON. Neither mobile path changed.

## Regression evidence

[All five hosted jobs](https://github.com/cloudbyday90/Duskcue/actions/runs/52602392053) passed on the implementation revision. Verified each Linux evidence ZIP against its GitHub byte count and SHA-256. Both results identify the 920-file input digest `72f636639ca83a1b92ba9f8e53868533a2d96e5806c5df4dab588f8196b26f10`. [Linux x64](https://github.com/cloudbyday90/Duskcue/actions/runs/52602392053/job/162771334408) passed 71 cases and [Linux ARM64](https://github.com/cloudbyday90/Duskcue/actions/runs/52602392053/job/162771334537) passed 70, each exactly once. Both passed strict single-job lint with zero exit, no signal or OOM kill, producer, event, PostgreSQL, progressive delivery and cleanup. Docker Validation and Copyright Compliance passed.

[Chromium](https://github.com/cloudbyday90/Duskcue/actions/runs/52602392053/job/162781919500) reported 173 passes and two flaky results. Both Live TV management cases passed on retry. The self-household save case initially failed its URL assertion and the declined target change case timed out on a click. The separate fallback test and three caption checks passed. Locally, clean locked installs reported zero npm vulnerabilities. All 582 web tests in 44 files and 119 contract routes passed. Svelte reported zero errors and warnings.

Windows passed the locked server check and strict all-target lint both normally and with playback-qualification. The server library passed 1,039 tests with 18 ignored. The separate 23 migration tests passed. Tooling passed 63 tests with two platform skips. The existing Cargo future compatibility message for proc-macro-error2 remains. The [dependency roadmap](RUST_DEPENDENCY_ROADMAP.md#phase-8b-dependency-results-and-phase-8c-recommendation) records the warning comparison and next candidate.

Six initial guarded Windows VOD runs used the same 920-file server digest as the hosted runs. Four stopped in the command group and two in reconfiguration, including one focused reconfiguration run. Readiness, monitor or history operations reported lock or transaction deadlines. Refusals included HTTP 503 during delivery and Stop. All six confirmed database cleanup with no OOM kill. Other container tests were active during observations. The logs do not establish the cause of the latency. The [household wait limits](../design/VOD_HOUSEHOLD_WAITS.md) remained at 500 ms for locks, 1,500 ms per statement and three seconds per transaction.

Run `19476caf-ca8c-4762-8a4a-c54ed9fc485a` passed the first eleven groups (22 tests). The final [Stop contract](../../server/tests/playback_stop_contract.rs) rejected the supplied Linux CI media path before executing its assertions. The run correctly reported failure and cleaned up. For the full Windows suite, pass the original ignored `.cache/tonight-server-ffmpeg/<run>/source.mkv` as `--source`. Verify its location and streams before starting. A hosted diagnostics copy can pass the earlier groups and still fail this check.

The final guarded Windows run `9258f101-7978-436b-ba81-af33fba69acc` used the verified local eight-second fixture, FFmpeg 8.1.2 and disposable PostgreSQL 18. It passed all 23 tests across 12 groups, including commands, reconfiguration, receipt retention, worker loss, direct and HLS delivery, shutdown and Stop. The 920-file digest matched the hosted runs. Cleanup succeeded with no OOM kill. No timeout, assertion, service or resource limit changed.

## Outcome

Keep the coordinated stack and native package checks. The [maintenance record](../operations/DEVELOPMENT_STORAGE.md#december-29-rust-phase-8b-maintenance) covers local resource use and retained artifacts. Production playback attachment and shared caps remain off. No release was created.

The final unfiltered audit against 1,709 RustSec entries at `68db7fd` found zero vulnerabilities and zero unsoundness warnings. Seven unmaintained and four yanked dependencies remained, with no new entries or exclusions. GitHub reported zero open Dependabot alerts, zero open pull requests and no Dependabot branches. There was no candidate for local PR testing or rebasing.
