# SQLite and SQLx qualification

## What counts as evidence

The [Phase 6 security decision](../security/SQLITE_MIGRATION_SECURITY.md) concerns both a native database reader and a PostgreSQL application. A lockfile scan cannot establish which SQLite engine executed a query. The migration tests compare the loaded C API version number, SQL version string and full SQLite source ID with the reviewed bundle. Review all three together when changing the dependency.

Run from the repository root. Use the [existing memory supervisor](../design/MEMORY.md) for one workload at a time. On Windows use the existing ignored FFmpeg 8.1.2 fixture directory, the eight-second audio-first source and the directory containing both `single` and `master` HLS fixtures. For Linux supply the immutable ID of the approved local Duskcue runtime image. No private Plex upload, service database or production URL is required.

```powershell
node scripts/testing-memory/run.mjs sqlite-tooling-test
node scripts/testing-memory/run.mjs cargo-test --lib domains::migration::
node scripts/testing-memory/run.mjs sqlite-linux --image $imageId
node scripts/testing-memory/run.mjs vod-linux --image $imageId
node scripts/testing-memory/run.mjs vod-output --ffmpeg-bin $bin --source $source --hls $hlsRoot
cargo audit --json
```

The Linux SQLite run uses the existing optimized native test executable under a non-root identity, read-only filesystem, bounded temporary storage and no network. It requires seven named reader tests, unique passing cases, a matching suite count, zero failed or ignored cases, normal container exit and no OOM kill. The separate PostgreSQL runs use disposable PostgreSQL 18. They exercise real SQLx transactions and the embedded migrations. The supervisor removes inherited `PGHOSTADDR` from child environments. The standalone PowerShell migration verifier sets loopback explicitly and restores the prior value.

## December 29, 2026 results

The Windows and x86-64 musl Linux migration suites each passed 23 tests, with no ignored cases. Both reported SQLite 3.54.1, number `3054001`, source ID `2026-10-16 14:45:20 555e07ef33f69a0957d24d8e555b702464a131d6f1607f4c3c1e4551e8e6ca76`. Synthetic databases exercised user discovery, watch state, secondary GUIDs, write refusal with unchanged file contents, committed WAL visibility and exclusion of pending writes. Missing input stayed absent. A non-database, a view replacing a required table, invalid account columns and a truncated file were refused. Truncation retained HTTP 422 and `MIGR_005`.

All 21 supervisor and evidence checks passed. These cover missing or duplicate named cases, conflicting summaries, abnormal exits, isolation and interrupted container cleanup. Four separate PowerShell checks simulated Docker and Cargo success and failure, with the caller's address override set and absent. Actual database results are recorded independently.

Linux runs `f96cd5ca` (SQLite) and `b79e723a` (PostgreSQL) used source manifest `d112ad3ce79037578489359641d8ee40d2c3de34e7f85f3196689c32a7d2346e`. All ten Linux VOD groups and the additional Stop contract passed. Earlier interrupted builds count only as [maintenance evidence](../operations/DEVELOPMENT_STORAGE.md). Linux ARM64 received dependency analysis only. The tests cover synthetic compatible databases and the application's existing queries. They do not certify arbitrary Plex schema versions or add support for uploading WAL sidecars.

Windows run `5b6419da` passed all twelve PostgreSQL and playback groups. On both platforms the retention fixture applied the older migration set, forced a schema collision, verified rollback and unchanged rows, then completed the upgrade while another writer committed. It checked all 304 existing rows, replay protection, quota races, maintenance failure, uncertain cleanup and old-viewer handling. The full set of 68 migration files was unchanged. Normal startup, resource authorization, HTTP delivery and Stop were exercised through the existing disposable suites.

The full Windows library run passed 1,035 tests with 18 ignored. The separately launched database suites above exercised selected ignored tests with their required fixtures. All 32 Linux GeoIP checks passed on the shared offline runner. Locked server check and workspace formatting passed. Strict server Clippy still exits 101 at the [previous baseline](../security/RUST_JSON_URL_TLS.md#windows-qualification). The all-target comparison reports 18 library and 22 library-test warnings (18 duplicated), two Tonight browse warnings, two unused manifest dependencies and the existing proc-macro-error2 future compatibility notice. No diagnostic pointed to the changed Rust sources.
