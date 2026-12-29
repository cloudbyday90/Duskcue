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
