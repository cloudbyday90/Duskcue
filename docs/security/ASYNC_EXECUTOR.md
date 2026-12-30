# Linux desktop executor teardown

## Phase 8E decision, December 30, 2026

Use [async-executor 1.14.1](https://crates.io/crates/async-executor/1.14.1) with zbus 5.19.2. The [maintainer's changelog](https://docs.rs/crate/async-executor/latest/source/CHANGELOG.md) identifies a use-after-free in 1.14.0 involving a wake during executor destruction. Cargo's refreshed registry marks 1.14.0 yanked and 1.14.1 available. The 1.14.1 crate matched the index SHA-256 `f426a31126c735126297bc5ea7a521263c9faff4f63ca415267ee625651c4f37`. The minimum Rust version is 1.63. The baseline audit reported no vulnerability for this issue, which makes the upstream release notes important.

The Linux desktop resolves zbus with async-io via notifications, the Secret Service keyring store and single-instance routing. Both GNU Linux desktop graphs select async-executor. The Windows MSVC and Apple Silicon desktops, both Windows server toolchains and both Linux musl server targets do not. A successful bus request alone cannot establish how pending work is destroyed.

| Option | Benefit | Cost |
| --- | --- | --- |
| Retain 1.14.0 | Avoids rebuilding the stack | Keeps the withdrawn version and a known lifetime defect |
| [Precise Cargo update](https://doc.rust-lang.org/cargo/commands/cargo-update.html) with a [Linux test dependency](https://doc.rust-lang.org/cargo/reference/specifying-dependencies.html) | Exercises the same executor directly and retains production dependencies | Adds an explicit test edge to maintain |
| Change the zbus backend | Avoids one executor path | Changes runtime selection and requires broader integration work |

Choose the precise update. Compare both normal/build and test-inclusive package and feature inventories. Require no other package movement. Keep production APIs, secrets, notifications, accessibility behavior and [desktop permissions](DESKTOP_DBUS_SECURITY.md) unchanged. No new interaction or status surface changes the [WCAG baseline](https://www.w3.org/WAI/standards-guidelines/wcag/).

## Evidence required

Use an isolated Linux-only process and the public [Executor](https://docs.rs/async-executor/latest/async_executor/struct.Executor.html) and [Task cancellation](https://docs.rs/async-task/latest/async_task/struct.Task.html) APIs. Drive a real pending task with finite nonblocking ticks. Verify cancellation completion, one destruction, absence of another poll and successful reuse. Separately destroy the executor while the task handle is live. Exercise a wake during destruction and another after teardown. The checks target safe behavior on the fixed crate and cannot prove the absence of all concurrent races.

Require positive Rust completion and the exact ordered host marker while retaining all nine desktop checks, the existing per-process and container deadlines and the private non-root sandbox. Verify X11, Wayland, credential isolation, notifications, instance routing, service loss and bus loss. Repeat the guarded server, playback, desktop, hosted and audit checks. Leave production playback attachment and shared caps disabled.

## Implementation and initial results

Only the version, checksum and [Linux test dependency](../../clients/desktop/src-tauri/Cargo.toml) changed in the lock. The eight normal/build inventories and eight test-inclusive inventories were compared with the baseline at `ccb6a55`. In each comparison only the two Linux desktop targets changed, replacing the single async-executor package with 1.14.1 and keeping all features. The normal graph still reaches it solely through zbus. No runtime dependency or alternative executor was added.

The [Rust fixture](../../clients/desktop/src-tauri/src/desktop_bus_tests/executor.rs) uses a task that records its first poll, retains the waker and wakes on destruction. One case polls cancellation, drives one more tick and requires cancellation to resolve without a value. It checks an empty executor and successful fresh work. The second drops the executor while the task handle remains live, verifies destruction before consuming that handle, and checks that no value survived. Both observe exactly one poll and one destruction. No sleep, busy loop or network access is needed.

The [session](../../docker/desktop-bus/session.py) requires the exact ignored Rust test to exit successfully within 12 seconds and create its own completion file before printing the new marker. The [host verifier](../../scripts/testing-memory/desktop-bus.mjs) requires all ten markers exactly once in order and a successful container exit. The original 105-second session limit remains. All nine tooling tests passed, including missing, repeated and reordered marker rejection.

Linux x64 input SHA-256 `f16a494d06e9893cd921f07dd2a004edf906b84c7e48c58fff2c2db731e7be07` covers 54 files. The first attempt `fc1dad9a` failed when a Docker metadata read exceeded five seconds. The guard removed its probe with no cleanup error. That run does not qualify. The unchanged repeat `fd7cf8dd-953f-4456-bcb2-c4eaa5be934e` passed executor teardown, unavailable display, cold bus loss, X11, Wayland, keyring, notifications, single-instance routing, service loss and bus loss. Its container was removed. The prior AppIndicator deprecation diagnostic remains. Windows desktop passed all five library tests and strict all-target Clippy.

With 1,712 advisories at RustSec revision `3231c623`, both unfiltered audits reported zero vulnerabilities and six unmaintained packages. The three baseline yanks fell to two. Only async-executor left the warning set.

## Regression results

The [signed implementation](https://github.com/cloudbyday90/Duskcue/commit/0e0b980948a406f56d15fe7c6ae7979be0d68fce) uses Cargo.lock blob `74f07d16d25743129265ab657a8491fd481f8683`. The Windows all-target server check reported zero dependencies with future-incompatible warnings. Normal and playback-qualification Clippy passed with warnings denied. The library passed 1,047 tests with 18 ignored. All 23 migration tests passed separately. The tooling suite passed 63 tests with two Linux-specific skips. The authenticated SSE test over TCP and PostgreSQL emitted one positive result for its exact guard identity `af7f69cf`, including no-store and retained cleanup.

### Windows playback

Windows runs `e6a8605d`, `d45ef95f` and `7b759afd` failed during the commands group after the no-slot settlement, observer loss and policy writes checks respectively. All three reported readiness lookup storage errors and HTTP 503. Each time PostgreSQL logged a timeout while acquiring the [household row lock](../../server/src/services/playback_admission/database.rs) less than 120 ms before the refusal. Cleanup succeeded for all three databases without OOM kills.

Host CPU use sampled at 100% after the second failure. It fell to 32–44% before the third run and averaged 93% over three minutes after that run. The logs establish contention, but cannot identify the holder or prove a CPU cause. Preserve the 500 ms lock timeout and refusal behavior. Investigate time spent holding the row during setup and publication alongside the [earlier pruning observation](PIN_PROJECTION.md#windows-playback-reliability).

The full repeat `f02cb0dd-069a-4267-8ba6-7ddfcf249a15` passed 23 tests in 12 groups using PostgreSQL 18 and FFmpeg 8.1.2. It exercised revocation, recovery, the long-running viewer, worker termination, direct and HLS delivery, shutdown and Stop. The database was removed without an OOM kill. All four attempts used the same server digest as both hosted Linux builds. The successful repeat leaves the earlier reliability issue open. No retry, lock timeout or resource limit was changed in the application or test suite.

### Hosted playback

All five jobs in [Tonight Qualification](https://github.com/cloudbyday90/Duskcue/actions/runs/52754904210) passed. Both Rust 1.96.0 Linux musl archives matched the signed commit and the 926-file server digest `a40e91a73984fb009fa729f75137a2d37e263205609e6d0c99136ffcabb2fddd`. Each contained five independently confirmed pin and cancellation tests. Checked strict Clippy, one-test results, media production, progressive HTTP, SQL and cleanup against both receipts.

| Platform | Verified cases | Archive SHA-256 |
| --- | ---: | --- |
| [Linux x64](https://github.com/cloudbyday90/Duskcue/actions/runs/52754904210/job/163280893334) | 81 | `2f60d83cc2e1a3a0f616ca2002bdf81b6982324fe71d02c4034cc1b71df042dd` |
| [Linux ARM64](https://github.com/cloudbyday90/Duskcue/actions/runs/52754904210/job/163280893120) | 80 | `d6527adc919917bb531bf0a35898b9fa96388dd3c76654055300452bf8dc4abc` |

Windows WebView2 and all 582 shared web tests passed. Svelte reported no errors or warnings. [Chromium](https://github.com/cloudbyday90/Duskcue/actions/runs/52754904210/job/163289795784) passed 175 journeys including three caption cases with zero retries and the separate keyboard-accessible desktop fallback. [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/52754904236) and [copyright compliance](https://github.com/cloudbyday90/Duskcue/actions/runs/52754904261) passed.

### Hosted packaging

All three desktop jobs in [Client Packaging Smoke](https://github.com/cloudbyday90/Duskcue/actions/runs/52754904201) built and verified their bundles and checked packaged dependency locks. These were debug checks for Debian, Windows NSIS and macOS app bundles.

The combined workflow remains red. [iOS metadata](https://github.com/cloudbyday90/Duskcue/actions/runs/52754904201/job/163280891824) passed Info.plist and failed when plutil read the icon JSON. [Android](https://github.com/cloudbyday90/Duskcue/actions/runs/52754904201/job/163280892227) passed 169 tests and failed the relay header bound and pipelining case with a double completion in `rawFetch`. The [prior run](https://github.com/cloudbyday90/Duskcue/actions/runs/52604168952) failed at the same checks, with a peer reset in the Android case. The mobile tree, SDK selection script and packaging workflow match that run at `c8061ac`. Track JSON validation and single completion of the socket fixture separately. Preserve the assertions on bytes returned and upstream request count.

## Outcome

Keep 1.14.1. The closing audit reproduced the candidate warning set without filters or exclusions. GitHub reported zero open Dependabot alerts, zero open pull requests and no Dependabot branches. Production playback attachment and shared caps stay off. No release was created.

The private desktop runtime check covers Linux x64. ARM64 desktop and the Windows GNU server received dependency graph checks only. Server ARM64 playback is a separate hosted result. See [storage maintenance](../operations/DEVELOPMENT_STORAGE.md#december-30-rust-phase-8e-maintenance) and [Phase 8F font compatibility](RUST_DEPENDENCY_ROADMAP.md#phase-8e-dependency-results-and-phase-8f-recommendation).
