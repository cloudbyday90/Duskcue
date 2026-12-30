# Pin projection and cancellation

## Phase 8D decision, December 29, 2026

Use [pin-project-lite 0.2.19](https://crates.io/crates/pin-project-lite/0.2.19) through the existing workspace lock. The [maintainer's December 2 changelog](https://github.com/taiki-e/pin-project-lite/blob/main/CHANGELOG.md) explains the withdrawal of 0.2.17 and 0.2.18. Older macros accepted replacement and pinned destruction on one type and failed to reject several invalid drop or projection declarations. Rust's [pinning contract](https://doc.rust-lang.org/std/pin/) requires a pinned value to remain valid in place until destruction. A clean vulnerability count alone cannot establish that property.

| Option | Benefit | Cost |
| --- | --- | --- |
| Retain the locked version | Reuses existing async build artifacts | Retains a withdrawn release and its macro defects |
| Select 0.2.19 with [Cargo's precise update](https://doc.rust-lang.org/cargo/commands/cargo-update.html) | Isolates the parser fix without adding a direct dependency | Many transitive consumers recompile and invalid forms now fail compilation |
| Refresh the whole workspace | Could clear other yanks | Makes behavior changes harder to attribute |

The local Cargo index after refresh marks 0.2.17 and 0.2.18 yanked and 0.2.19 available. The downloaded crate matches SHA-256 `f120c8d5021b34abd2f2ffd7ee96687cbcd6c54a3e68d86b6169f4a5cd480ffe`. The minimum supported Rust version is 1.37. The precise dry run selected a single update.

## Exposure and acceptance criteria

Duskcue has no direct macro invocation. Reviewing the source trees of 26 locked immediate consumers found no combined replacement and pinned destructor on a single type. This is a source review, not proof about every generated expansion. Tokio 1.55.1 uses replacement for MaybeDone in [try_join!](https://docs.rs/tokio/latest/tokio/macro.try_join.html) and pinned destruction for timer entries. [Tracing's instrumented future](https://docs.rs/tracing/latest/tracing/trait.Instrument.html) also has a pinned destructor. Desktop consumers include GIO cancellable futures and async-lock. Its RawWrite destructor and WriteState replacement apply to distinct types.

Exercise actual scheduler cancellation after a timer returns Pending. Check one in-place destruction, resource reuse and bounded join. Test both completion and early failure of joined work, cancellation of a pending [Tokio read](https://docs.rs/tokio/latest/tokio/macro.select.html), and a dropped HTTP shutdown observer. Keep real playback, connected SSE and shutdown checks. The [EventSource contract](https://html.spec.whatwg.org/multipage/server-sent-events.html) and the [existing accessible client behavior](https://www.w3.org/WAI/standards-guidelines/wcag/) stay unchanged. No new status UI is required.

Run focused tests under both locks. Require the same package and feature sets except this version on both Windows server toolchains, Linux musl x64 and ARM64 servers, Windows MSVC and Apple Silicon desktop, and both Linux GNU desktop targets. Graph comparisons establish resolution only. Repeat the guarded compiler, strict lint, server, playback, desktop session and hosted checks, compare unfiltered audits and inspect alerts. Preserve resource limits, production flags and cleanup rules.

## Implementation and comparison

The [workspace lock](../../Cargo.lock) changed only the version and checksum. All eight sorted Cargo package and feature inventories matched after substituting that version. The four server targets resolved 570 to 573 entries each. The four desktop targets resolved 303 to 400. The unfiltered baseline and candidate audits both used [RustSec revision 55fbfd2](https://github.com/rustsec/advisory-db/commit/55fbfd28e673c42dbf029e5ad0271f8b8c68d22f). Both had zero vulnerabilities and six unmaintained packages. Yanked packages went from four to three, removing only pin-project-lite.

| Required check | What establishes success |
| --- | --- |
| [Joined result](../../server/src/services/runtime/pin_tests.rs) | A non-Unpin future instrumented by tracing drops once at its polled address. Its result survives another branch yielding before the join completes. |
| [Interrupted join](../../server/src/services/runtime/pin_tests.rs) | Ordered polling starts pending work, an HTTP join and a duplex read before a sibling fails. The pending future drops in place, the original server can still be closed and joined, and the reader receives a subsequent byte. |
| [Scheduler cancellation](../../server/src/services/scheduler/cancellation_tests.rs) | A real timer reports Pending while the handler owns its only permit. Cancellation joins the handler, records one destruction and makes the permit available. |
| [Idle SSE](../../server/src/services/event_streams/tests.rs) | Polling registers a real waker before cancellation. The sender stays live until the next poll returns EOF. The separate disconnect test verifies that another connection survives. |

All five [required Linux selectors](../../scripts/qualification/cases.mjs) passed on Windows with 0.2.17 and 0.2.19. The candidate compiler log showed the new crate being compiled. The first candidate process passed the tests but Windows returned EBUSY during workflow marker removal. The existing guard recovered the stale marker after owner exit and the full focused group passed again with normal guard completion. No runtime handler, protocol or resource policy changed.

## Regression evidence

GitHub verified [signed implementation bb4f4a4](https://github.com/cloudbyday90/Duskcue/commit/bb4f4a43ed0014bbceabef8ae0993ab4f5db6148) on main. The lock blob is `ff8a32011126656a3b876d84e996958522ba38f1`. The 925-file server input SHA-256 is `9e731fd5979455088be7415884ae4587b4e7e3245d1efe6b6c453e4cb1e90b34`.

On Windows with Rust 1.100.1, the locked offline all-target check reported zero dependencies with future-incompatible warnings. Strict all-target Clippy passed in both the default and playback-qualification configurations. Library tests passed 1,047 with 18 ignored, migration tests passed 23, and the two tooling suites passed 63 with two platform skips and nine with no skips. The separate authenticated [SSE integration](../../server/tests/sse_lifecycle.rs) passed over TCP with PostgreSQL 18. The result and guard resource IDs matched, including positive no-store and cleanup evidence.

Both hosted archives matched GitHub's byte counts and SHA-256 digests, the commit, and the server input above. Each Rust 1.96.0 build passed strict single-job Clippy and the managed, producer, event and progressive HTTP checks. The [x64 job](https://github.com/cloudbyday90/Duskcue/actions/runs/52656608463/job/162954470811) passed 81 cases and the [ARM64 job](https://github.com/cloudbyday90/Duskcue/actions/runs/52656608463/job/162954471839) passed 80. Each of the five required tests had a separate single-pass result on both architectures. Both confirmed cleanup with no compiler OOM kill.

### Windows playback reliability

Windows run `3dbac441-f274-46fc-bbd2-378c60928e0c` passed the command group but stopped at the [full-quota check](../../server/src/domains/playback/commands/tests/reconfiguration/quotas.rs). The four batches removed 64, 64, 64 and zero operations. The assertion required 256. Database cleanup succeeded with no OOM kill. [Phase 8C](VALIDATION_MACROS.md#guarded-windows-playback) previously recorded a zero batch with the old dependency.

The [pruner](../../server/src/services/playback_admission/vod/revisions/retention.rs) advances the scan cursor and can return zero when there is no eligible household or when [PostgreSQL skips a locked row](https://www.postgresql.org/docs/18/sql-select.html). The log includes a neighboring monitor transaction but cannot identify the branch taken. Preserve the assertion, transaction limits and resource budgets. In a separate playback investigation record eligibility and lock outcomes without identifiers, and distinguish contention from exhaustion. Do not infer causation from the dependency change.

On the same input, full repeat `f51b450f-59b7-46c6-bd40-ace230df9341` passed reconfiguration and removed four groups of 64 in 91, 104, 168 and 148 ms. No assertion or limit changed.

That repeat passed all 23 tests in 12 groups including the 307-second viewer renewal exercise, direct delivery, worker failure, FFmpeg retirement, authenticated HLS, shutdown and Stop. Its receipt matched the hosted server digest and confirmed database cleanup with no OOM kill. A passing repeat does not resolve the earlier intermittent failure.

### Hosted clients

The [hosted workflow](https://github.com/cloudbyday90/Duskcue/actions/runs/52656608463) passed all five jobs. Windows WebView2 passed, as did all 582 shared web tests with no Svelte errors or warnings. [Chromium](https://github.com/cloudbyday90/Duskcue/actions/runs/52656608463/job/162965233147) reported 173 passes and two flaky tests. The Live TV household-save URL assertion and background-tab countdown assertion passed on retry. All three caption checks passed without retries and the separate static desktop fallback passed. [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/52656608465) and [copyright compliance](https://github.com/cloudbyday90/Duskcue/actions/runs/52656608498) passed.

### Desktop and final outcome

The 53-file desktop input SHA-256 was `35ed3c80049578566ff244b28ab7a28c1ee688ef7232d853f12789899fdc2f48`. Linux x64 run `22d7447f-632d-419f-97ea-d1f53f73b17d` passed all nine [private desktop session checks](DESKTOP_DBUS_SECURITY.md), including X11 and Wayland, keyring, notifications, single-instance routing, service loss and D-Bus loss. The test container was removed. The existing AppIndicator deprecation diagnostic remains. Windows desktop passed all five library tests and strict all-target Clippy. macOS and the Windows GNU server were checked through Cargo resolution only.

Retain the precise update. The closing unfiltered audit matched the candidate with zero vulnerabilities and nine warnings. No new warning, exclusion or lint suppression was introduced. GitHub showed zero open Dependabot alerts, no open pull requests and no Dependabot branches. Production playback attachment and shared caps stay off. No release was created. See [storage maintenance](../operations/DEVELOPMENT_STORAGE.md#december-29-rust-phase-8d-maintenance) and the [next dependency goal](RUST_DEPENDENCY_ROADMAP.md#phase-8d-dependency-results-and-phase-8e-recommendation).
