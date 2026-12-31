# Phase 8K · Timestamp and scheduler compatibility

## Decision

Keep chrono 0.4.45, croner 3.0.1 and SQLx 0.9.1 in the server. Keep the two empty shared crates as workspace members without dependencies. Preserve the public wire formats, PostgreSQL schema, parser limits, UTC scheduling, dependency versions and resource limits. No release.

[RustSec RUSTSEC-2026-0543](https://rustsec.org/advisories/RUSTSEC-2026-0543.html) covers all chrono versions and recommends considering time or Jiff. Updating chrono alone cannot retire this maintenance warning. Require the unfiltered audit to reach three maintenance warnings, zero yanks and zero vulnerabilities before claiming removal. Track the [three desktop notices](DESKTOP_DBUS_COMPATIBILITY.md) separately.

## Reproduce the inventory

At `e020a1d`, count dependencies named `chrono` in the root lock, then inspect selected packages with [Cargo tree](https://doc.rust-lang.org/cargo/commands/cargo-tree.html). For each package and target run `cargo tree --frozen -p PACKAGE --target TARGET -e normal,build --prefix depth --format "{p}|{f}"` and repeat with `-e normal,build,dev`. Inspect parents at the preceding depth, including repeated entries. Compare distinct package, version and feature sets for like targets. [Cargo resolution](https://doc.rust-lang.org/stable/cargo/reference/resolver.html) can retain optional edges outside those builds.

Use x86_64 Windows MSVC and GNU plus x86_64 and aarch64 Linux musl for each server and shared crate. For duskcue-desktop use x86_64 Windows MSVC, aarch64 macOS and both Linux GNU architectures. These are resolution checks. A target tree by itself says nothing about executable behavior.

| Locked caller | Evidence and action |
| --- | --- |
| duskcue | Direct UTC instants, calendar dates, intervals, JSON, queries and parser use. 108 server source files contain the word chrono at baseline. |
| croner | Required by 3.0.1. The scheduler passes UTC to [find_next_occurrence](https://docs.rs/croner/latest/croner/struct.Cron.html) and excludes the starting instant. |
| duskcue-types | Only parent when built independently. All three files are empty apart from license headers. Remove the unused declarations. |
| duskcue-db | Selects both shared declarations and the two SQLx paths. Both files contain only license headers. Remove the unused declarations, including the indirect path via SQLx. |
| sqlx-core | Shared chrono feature required for current SQL types. |
| sqlx-postgres | Active timestamps and dates in the server and database crate. Retain the [driver mappings](https://docs.rs/sqlx-postgres/latest/sqlx_postgres/types/index.html). |
| sqlx-mysql | Optional chrono support recorded in the lock. No selected chrono edge in the measured builds. |
| sqlx-sqlite | Optional chrono support recorded in the lock. No selected chrono edge in the measured builds. |
| serde_with | [Optional chrono support](https://docs.rs/serde_with/latest/serde_with/guide/feature_flags/index.html). Duskcue uses double-option handling. The dependency also reaches the workspace through other libraries. No selected chrono edge here. |

Only duskcue, croner and the two active SQLx callers directly select chrono in the server graph. None of the eight desktop views selects it.

## Compatibility gates

* Exercise the task row and actual response conversion. Preserve [chrono UTC JSON](https://docs.rs/chrono/latest/chrono/struct.DateTime.html) with `Z`, zero, three, six or nine fractional digits, nulls and explicit offset normalization across midnight. Manual RFC 3339 strings use `+00:00`. Keep media calendar dates independent of the session zone. Retain stricter Live TV window precision and XMLTV offset rules.
* Round-trip through the migrated scheduled task tables on an isolated PostgreSQL 18 instance. Compare binary binds on both sides of the 2000 epoch with literal expectations. [PostgreSQL](https://www.postgresql.org/docs/18/datatype-datetime.html) preserves the instant to microseconds and renders it in the session zone. Test [ambiguous and nonexistent times](https://www.postgresql.org/docs/18/datetime-invalid-input.html) with transaction-local settings and explicit offsets.
* Keep cron evaluation in UTC through both New York transitions, including the two instants sharing a wall time. Test scheduled Sundays, strict exclusion, leap dates, invalid cron fallback and elapsed intervals. [W3C time zone guidance](https://www.w3.org/TR/2026/DNOTE-timezone-20261120/) distinguishes a fixed instant from a future local appointment. A future wall-clock scheduler would need its own zone, rule-update and ambiguity decisions.

## Candidate tradeoffs

| Candidate | Benefit | Cost |
| --- | --- | --- |
| [time](https://docs.rs/time/latest/time/serde/rfc3339/index.html) 0.3.55 | Native SQLx support for OffsetDateTime and Date. | Explicit RFC 3339 handling and UTC normalization. SQLx requires at least 0.3.48 for this feature, above the locked 0.3.47. The evaluated cron path still needs a Jiff boundary. |
| [Jiff](https://docs.rs/jiff/latest/jiff/struct.Timestamp.html) 1.1.1 | Instants, civil dates and [named zones](https://docs.rs/jiff/latest/jiff/tz/struct.TimeZone.html) with explicit ambiguity handling. [croner](https://docs.rs/croner/latest/croner/) 5.1.3 has a Jiff backend. | [jiff-sqlx](https://docs.rs/jiff-sqlx/latest/jiff_sqlx/) 1.0.0 wrappers and a reviewed timezone database policy. Wire precision must match existing clients. |
| Current stack | Preserves the tested behavior and avoids a partial migration. | Retains the maintenance warning and needs a follow-up when the graph can converge. |

In two disposable workspace manifest configurations, remove all three direct chrono edges and SQLx chrono support. Use croner 5.1.3 with defaults disabled and `std,jiff`. Select either time with SQLx time support or Jiff with the PostgreSQL wrapper. Neither x86_64 Linux musl server normal/build tree selects chrono. Both locks retain it through croner and serde_with. Moving serde_with from 3.21.0 to 3.25.0 in the time experiment still leaves both entries. All three experimental locks return four maintenance warnings, zero yanks and zero vulnerabilities. These are resolver experiments, separate from a compiled application migration.

A fourth resolution removed Duskcue's direct serde_with declaration and selected only `jiff` in croner with defaults disabled. This removed croner's chrono entry. The lock still listed chrono under serde_with because tauri-utils, webauthn-attestation-ca, webauthn-rs-core and webauthn-rs-proto retained serde_with. The unfiltered audit still showed four maintenance warnings. Dropping the overlay helper would also require preserving the difference between omitted and explicitly cleared fields.

## Measurements and migration path

The intermediate shared-crate check removed just the two direct chrono declarations. The types crate then selected 15 Windows or 16 Linux package/feature combinations. The database crate retained 132 or 134 respectively and still reached chrono via SQLx. Cargo reported unused dependencies in both empty libraries. Removing the remaining unused declarations reduced each independent graph to the member itself. The server and desktop graphs stayed identical.

In an isolated test build, use the inputs from the [task API tests](../../server/src/domains/temporal_tests.rs), [scheduler tests](../../server/src/services/scheduler/temporal_tests.rs) and [database test](../../server/tests/temporal_compatibility.rs). SQLx 0.9.1 bound both `time::OffsetDateTime` and `jiff_sqlx::Timestamp` to PostgreSQL 18.7 with the session in America/New_York. Both matched all seven binary bind results. Fractional microseconds truncate toward the PostgreSQL epoch. For example, the last 500 ns of 1999 and the first 999 ns of 2000 both returned midnight UTC. This is a driver result for binary parameters. Do not infer the same rounding for PostgreSQL text input.

Both croner feature sets passed the six strict UTC schedules with Jiff. Jiff with bundled zone data mapped 06:59:59Z to 01:59:59 and 07:00Z to 03:00 on March 8, 2026 in New York. On November 1, 05:30Z and 06:30Z mapped to 01:30 with distinct offsets. PostgreSQL interpreted a zone-less 02:30 in the spring gap as 07:30Z and 01:30 in the autumn fold as 06:30Z. These database rules do not apply to the UTC scheduler or to XMLTV's existing missing-zone default.

| Input | Current contract | Candidate result |
| --- | --- | --- |
| `00:15+05:45` | Previous date, `18:30Z` | Jiff Timestamp normalizes. time RFC 3339 preserves the offset until explicitly converted to UTC. |
| Fractions `.12`, `.1234`, `.1234567` | `.120`, `.123400`, `.123456700` | time RFC 3339 and Jiff Timestamp JSON both trim trailing zeros. After UTC conversion, padding a nonempty fraction to the next multiple of three matched all five ordinary API examples. |
| Missing offset or invalid leap date | Refuse | Both refused. |
| `+25:00` | Refuse | time refused. Jiff parsed the input and shifted the date. |
| `2016-12-31T23:59:60Z` | The task response preserves second 60. Live TV windows and XMLTV reject it. | time returned 59.999999999 seconds. Jiff returned 59 seconds. Both lose the leap-second spelling. |
| Seven zero fractional digits | [Live TV](../../server/src/domains/live_tv/catalog/query.rs) refuses more than six digits | Both accepted. Check the input before normalization. |

**Recommended order**

1. Recheck the serde_with and croner feature paths before investing in a production rewrite. Require the root lock and audit to agree. Avoid warning exclusions, unrelated authentication or desktop downgrades and registry forks.
2. Prefer a Jiff pilot with the Jiff-only croner feature for UTC scheduling. Keep time as the alternative when native SQLx mappings outweigh a separate cron adapter. Check stored expressions and failure handling before any scheduler change. Keep monotonic deadlines independent of calendar time.
3. Introduce narrowly scoped UTC, date and parser adapters. Preserve explicit offsets, endpoint-specific input rejection, manual RFC 3339 strings and the task response's fractional groups. Decide how to represent leap seconds losslessly before replacing a type that can represent them.
4. Qualify SQLx conversion and range failures against migrated data. Preserve epoch units for authentication activity (milliseconds), scanner and playback freshness (microseconds), Live TV [record identity](../../server/src/domains/live_tv/feed/imports/codec.rs) (signed big-endian microseconds) and artwork cache keys (nanoseconds). Retest old records and encrypted snapshots. No storage rewrite is authorized here.
5. Replace the remaining application uses only after those comparisons pass. Repeat the graph matrix, PostgreSQL checks, platform gates and unfiltered advisory scan before retiring chrono.

## Repeating the checks

Run from the repository root on the managed Windows host. The last test needs the local PostgreSQL 18 image. It registers and removes a disposable container and never connects to the application database.

```powershell
node --max-old-space-size=128 scripts/testing-memory/run.mjs cargo-test --offline --lib temporal
node --max-old-space-size=128 scripts/testing-memory/run.mjs cargo-test --offline --lib window_requires_offsets_bounds_and_preserves_exact_instants
node --max-old-space-size=128 scripts/testing-memory/run.mjs cargo-test --offline --test temporal_compatibility -- --ignored --nocapture
cargo audit --json
```

The [managed unit inventory](../../scripts/qualification/cases.mjs) requires both scheduler cases, both API cases, the XMLTV offset case and the Live TV query case. The separate database fixture seeds the migrated task history, exercises the system service and checks JSON ordering, microseconds and a null completion. It stays opt-in so a developer's ordinary library run never launches Docker.

## Graph and audit outcome

All 32 frozen target and edge-set comparisons passed. For both normal/build and test-inclusive views the independent database crate went from 133 to one entry on Windows and 135 to one on Linux. The types crate went from 19 to one and 20 to one respectively. The eight server and eight desktop sets matched exactly. The only lock changes were the two placeholder packages' dependency lists. No package version, checksum, application feature or workspace member changed.

The December 31, 2026 baseline and closing audits each examined 885 packages with 1,712 advisories at RustSec revision `ccd639aafd7030e312d82a66fce10d66f77d019f`. Both reported **four maintenance warnings, zero yanks and zero vulnerabilities** with no exclusions. The seven remaining locked chrono callers include the four selected server callers. The target of three warnings remains blocked by the retained serde_with path even in the most favorable simulated migration.

## Qualification record

Signed commit [6b24909](https://github.com/cloudbyday90/Duskcue/commit/6b24909f890cbcd63f14aa4f2abcc2ef335209ef) kept the production server on its existing stack. The 946-file qualification input digest was `66c7629e7c92fc0404da0cda9bc0ddd76ac9e668ef417202e141a5630577b1c2`.

On Windows, all six focused cases passed before and after the dependency cleanup. The final pass also checked task leap-second spelling and the catalog rejection of `+25:00`. The server library passed 1,069 tests with 18 ignored. Both PostgreSQL service runs passed, including the final 18.7 fixture `b3d0544e-f40c-42e8-9ad7-7213b166ef1c` (memory receipt `d9ae5843-5610-4751-8c66-c50c526ab09b`). The two isolated candidate builds each passed their comparison and PostgreSQL tests. Formatting, copyright, locked all-target checks, strict server and qualification Clippy and the future-incompatibility check passed. The local tooling suite passed 63 tests with two platform skips. See [storage maintenance](../operations/DEVELOPMENT_STORAGE.md#december-31-rust-phase-8k-maintenance) for resource and cleanup evidence.

[Hosted qualification](https://github.com/cloudbyday90/Duskcue/actions/runs/52951234942) passed on its first workflow attempt. [Linux x64](https://github.com/cloudbyday90/Duskcue/actions/runs/52951234942/job/163941134110) and [native ARM64](https://github.com/cloudbyday90/Duskcue/actions/runs/52951234942/job/163941134515) passed the required unit inventory and strict Clippy. [Shared web checks](https://github.com/cloudbyday90/Duskcue/actions/runs/52951234942/job/163941134379), [Windows WebView2](https://github.com/cloudbyday90/Duskcue/actions/runs/52951234942/job/163941134431) media and 400% zoom, [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/52951234950) and [copyright compliance](https://github.com/cloudbyday90/Duskcue/actions/runs/52951234903) passed.

[Browser qualification](https://github.com/cloudbyday90/Duskcue/actions/runs/52951234942/job/163953534355) reported 174 passes and one flaky case. The [Live TV target selection test](../../clients/web/tests/e2e/live-tv-management.spec.ts) at line 161 exceeded its 30-second test budget waiting to click Discard changes at line 166. It passed on retry. Track the dialog interaction separately alongside the [previous management test observations](DESKTOP_DBUS_COMPATIBILITY.md). The static fallback passed and the three caption cases passed without retries. No release was created.

[Phase 8N](../design/LIVE_TV_DIALOG_LIFECYCLE.md) reproduced a delayed close dismissing the next review and a status read clearing edits. The historical job did not record the exact ordering.
