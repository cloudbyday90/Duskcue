# Server Rust quality gates

## Phase 7 decision, December 29, 2026

Start at `4e52f2f`. Windows Rust 1.100.1 reports 18 strict library diagnostics, 22 in the library tests including duplicates, two redundant Tonight test casts and two manifest warnings. The [preceding Linux run](https://github.com/cloudbyday90/Duskcue/actions/runs/52548551133) used Rust 1.96.0. Its x64 compiler container reported an OOM kill during Clippy. The ARM64 job succeeded despite a failed lint result. Astra independently flagged the separate lint result and the allocator's target condition.

| Choice | Benefit | Cost |
| --- | --- | --- |
| Named inputs for related state | Makes playback identities and download audit fields explicit at each call | Requires updating callers and checking field mapping |
| Match the [Cargo target dependency](https://doc.rust-lang.org/cargo/reference/specifying-dependencies.html) to the allocator declaration | Removes the unused MSVC dependency and preserves non-MSVC allocation | Requires verifying both target graphs |
| One [Cargo job](https://doc.rust-lang.org/stable/cargo/commands/cargo-build.html) for hosted lint | Avoids concurrent library and test lint peaks within existing limits | Can take longer |
| Treat lint as advisory | Retains runtime diagnostics | A failed check can appear green |

Use the first three together. Keep compiling tests with two jobs. Require [strict Clippy](https://doc.rust-lang.org/clippy/continuous_integration/) with all targets, the existing locked inputs and denied warnings. Retain runtime diagnostics even if lint fails. Require a positive lint receipt with zero exit and no signal before either Linux job can pass. Missing or inconsistent evidence must fail. Keep compiler, test, memory, security and cleanup limits. Do not modify product behavior, client contracts, production playback gates or the FFmpeg sandbox.

## Implementation

Playback now inserts a named session record using the caller's existing executor. Legacy playback and transactional command publication keep their own authority, output identity and cleanup. Download package and worker events share one insert with named identifiers. Device progress and sync summaries remain separate. The Rust convenience functions `start_playback` and `publish_tv_surface_changed` now accept `PlaybackActor` and `SurfaceTarget` respectively. All in-tree callers are updated. This changes those Rust signatures without changing the HTTP endpoints or event fields.

Audio, fingerprint and subtitle reads use [fixed-width slices](https://doc.rust-lang.org/std/primitive.slice.html) with the same byte order and discarded remainder. Control requests still require exactly one JSON media type and retain the byte limit. Tests cover these headers, the sync event shape and package file roles.

The [server manifest](../../server/Cargo.toml) retains mimalloc for every non-MSVC server binary. Removing the unused duskcue-db edge exposed a second unused local dependency, duskcue-types. Both remain workspace members. The only lockfile edits remove those server edges. The four target comparisons (MSVC, Windows GNU, musl x64 and musl ARM64) showed no added feature sets. Only MSVC also lost mimalloc and libmimalloc-sys.

## Verification

Use the Windows supervisor for lint, server tests, migration tests, PostgreSQL 18 and playback. Compare active Cargo features before and after the manifest cleanup. Exercise both hosted Linux architectures at the signed implementation revision, inspect strict lint and runtime outcomes independently and check cleanup. Keep the [dependency roadmap](../security/RUST_DEPENDENCY_ROADMAP.md) separate from runtime changes.

## Execution record

GitHub verified three signed commits on main. The first, `82f49cb`, restored strict Windows checks. The [first hosted run](https://github.com/cloudbyday90/Duskcue/actions/runs/52558599453) confirmed the new failure rule on both architectures. Runtime cases passed (64 x64 and 63 ARM64) and neither compiler was killed for memory use. Both jobs failed with lint exit 101 and 14 diagnostics in Linux-only test code. Windows excludes those helpers. Commit `31594e7` shares the encoder fault injector, groups fixture and seek inputs, and simplifies conditions without changing the refusal checks. It changes only those helpers.

The [second hosted run](https://github.com/cloudbyday90/Duskcue/actions/runs/52563566344) cleared the integration test diagnostics. Both library test builds then reported one unused fixture. The only callers of `client_media::subtitled` are Android harness tests compiled on Windows. The helper now shares their target condition. No test selection or lint level changed. Both sets of runtime cases and cleanup passed again. Neither failed workflow qualifies as a pass.

### Windows

| Supervised check | Observed outcome |
| --- | --- |
| Rust 1.100.1, `cargo-clippy` and `cargo-iptv-clippy` | Both strict all-target checks passed on all three revisions |
| `cargo-check` and tooling tests on the first implementation | No unused dependency diagnostics. All 63 tooling tests passed, including absent, contradictory, signalled and timed-out lint receipts |
| Server library | Each run passed 1,038 tests, with 18 ignored |
| Focused migration filter | All 23 tests passed each time, including the SQLite 3.54.1 reader. These tests are a subset of the library count |
| PostgreSQL 18 and FFmpeg 8.1.2 | Each of three disposable runs passed 23 tests in 12 groups, including schema collision rollback, retained cleanup, direct output, seek, recovery, HLS authorization, shutdown and Stop. All reported successful cleanup and no database OOM kill |

### Hosted Linux

The [final workflow](https://github.com/cloudbyday90/Duskcue/actions/runs/52567715338) passed all five jobs on `d27c5ea`. The Windows playback receipt, hosted result files and Linux artifact manifests matched the same 919-file source SHA-256, `7edcce0f2f8a95844459aab1d2a0dd215e0b53d8a092533fa2737fe6e58bb05d`. Both hosted builds used Rust 1.96.0. Each archive matched GitHub's reported size and SHA-256.

| Native job | Strict Clippy | Managed cases | Compiler and cleanup |
| --- | --- | --- | --- |
| [x64](https://github.com/cloudbyday90/Duskcue/actions/runs/52567715338/job/162651320353) | Exit 0 in 4m 53s | 64 of 64 | No OOM kill, cleanup passed |
| [ARM64](https://github.com/cloudbyday90/Duskcue/actions/runs/52567715338/job/162651319663) | Exit 0 in 7m 13s | 63 of 63 | No OOM kill, cleanup passed |

Each case ran exactly one matching test with exit zero. Both jobs passed producer, event, PostgreSQL, progressive HTTP and HTTP cleanup checks. The exported library and Stop test compiler logs contained no warning or error diagnostics. The dependent [browser journeys](https://github.com/cloudbyday90/Duskcue/actions/runs/52567715338/job/162661763471) and separate [Docker runtime smoke test](https://github.com/cloudbyday90/Duskcue/actions/runs/52567715245) passed. The [maintenance record](../operations/DEVELOPMENT_STORAGE.md#december-29-rust-phase-7-maintenance) identifies the retained evidence.

### Independent checks

Astra reviewed the allocator condition, strict receipt validation and named field mappings. The implementation requires both a successful process outcome and consistent evidence. The [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/52558599478), shared web checks, Windows WebView2 and desktop packaging on three operating systems passed at `82f49cb`. Shared web checks, WebView2 and all three desktop packages passed again at `d27c5ea`.

The [client checks](https://github.com/cloudbyday90/Duskcue/actions/runs/52567715367) and [packaging workflow](https://github.com/cloudbyday90/Duskcue/actions/runs/52567715339) at `d27c5ea` still had independent failures present before Phase 7. Track the Flutter relay loopback reset (169 passed, one failed), iOS asset JSON validation and unavailable Android TV and Fire TV `sdkmanager` separately. No client feature, production playback attachment, viewer cap or release change was made.
