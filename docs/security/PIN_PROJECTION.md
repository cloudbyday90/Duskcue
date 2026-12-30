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
