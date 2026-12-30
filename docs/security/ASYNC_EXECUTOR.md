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
