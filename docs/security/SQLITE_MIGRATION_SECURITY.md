# Plex SQLite reader and PostgreSQL compatibility

## Decision, December 29, 2026

Phase 6 follows [desktop D-Bus security](DESKTOP_DBUS_SECURITY.md). At `d02070a`, the unfiltered workspace audit reports [RUSTSEC-2026-0459](https://rustsec.org/advisories/RUSTSEC-2026-0459.html) on libsqlite3-sys 0.30.1. SQLite fixed a page-cache disclosure involving a database and its write-ahead log in [3.54.0](https://sqlite.org/releaselog/3_54_0.html). Duskcue accepts a single Plex database upload. The server must still use a patched library for every open.

| Option | Benefit | Tradeoff |
| --- | --- | --- |
| rusqlite 0.41.1 and libsqlite3-sys 0.39.1 | Earlier fixed combination bundling SQLite 3.54.1 | Misses subsequent wrapper fixes |
| rusqlite 0.43.0 and libsqlite3-sys 0.40.0 | Same patched SQLite plus later [wrapper fixes](https://github.com/rusqlite/rusqlite/releases) | Requires a coordinated SQLx patch |
| rusqlite 0.44.0 | Newer SQLite bundle | Needs libsqlite3-sys 0.41.0 outside SQLx 0.9.1's range |
| System SQLite | Distribution controls patching | Varies across installations and changes the deployment contract |

Choose rusqlite 0.43.0 with the bundled feature, libsqlite3-sys 0.40.0 and [SQLx 0.9.1](https://github.com/transact-rs/sqlx/blob/v0.9.1/CHANGELOG.md). Astra independently recommended this combination. Cargo [resolves optional dependencies for the workspace lock](https://doc.rust-lang.org/stable/cargo/reference/resolver.html). The [SQLx SQLite driver](https://docs.rs/sqlx/latest/sqlx/sqlite/) participates in that resolution even though Duskcue selects PostgreSQL. Its published upper bound moves from below 0.38.0 to below 0.41.0. Keep a single native SQLite implementation, PostgreSQL features and all existing migrations. Avoid overrides and audit exceptions.

## Boundary

Route both upload validation and extraction through one read-only connection helper. Apply [SQLite's guidance for untrusted files](https://www.sqlite.org/security.html) before schema queries. Disable trusted schema, enable defensive mode and set query-only. Keep literal paths, parameter binding, the canonical filename, size and directory checks, admin requirement and existing invalid-file responses. No extension loading, recovery, external resources or automatic file repair. Do not use immutable mode to ignore valid committed WAL changes. No change to web forms, focus or user permissions.

SQLx 0.9.1 validates migration filenames and treats PostgreSQL `hostaddr` separately from `host`. Check the full migration chain and replay on disposable PostgreSQL 18. Keep test database destinations on loopback and prevent inherited `PGHOSTADDR` from redirecting fixture connections. Operators should review any explicit address override before deployment.

## Acceptance

Compare unfiltered audits on the same advisory revision, warning identities, locked sources and activated features. Check the loaded SQLite version on Windows and Linux. Exercise both valid Plex reads and refusal paths, including missing tables, malformed input, write refusal and a normal live WAL. Verify migrations and PostgreSQL failure handling using the guarded disposable database suite. Record incomplete runs separately. Do not use application databases or private uploads.

## Resolved stack and evidence

The workspace selects rusqlite 0.43.0 with `bundled` and `cache` explicitly. This preserves statement caching and keeps the optional WebAssembly backend out of the native dependency change. The only native binding is libsqlite3-sys 0.40.0. SQLx 0.9.1 retains its previous PostgreSQL features. The locked SQLx SQLite package is absent from the active server tree. Windows x64, Linux musl x64, Linux musl ARM64 and Cargo's combined target view showed the same SQLx feature sets before and after the update. All eleven new or changed registry archives matched their recorded checksums. No migration file changed.

The [runtime qualification](../ci/SQLITE_QUALIFICATION.md) confirmed the same SQLite 3.54.1 source on Windows and Linux. Keep the runtime source assertion alongside the dependency audit. An alternative linked library or an unexpected package change should fail the check. Astra's second review identified a separate PowerShell verifier that bypassed the supervisor. It now pins the disposable address and restores the previous setting. Review [PostgreSQL connection settings](../operations/CONFIGURATION.md) when upgrading an installed server.

At advisory revision `a55cc7fefab101e5223852f9110e3f61692a139b` (1,701 advisories), unfiltered `cargo audit --json` went from one vulnerability to zero with no ignores, target filters or severity floor. Warning identities were unchanged across 13 unmaintained, four unsound and four yanked dependencies. These warnings remain follow-up work.

GitHub verified [implementation commit 9d2f0e9](https://github.com/cloudbyday90/Duskcue/commit/9d2f0e967a9ee563fddb3eb93e608d9dca98e23f) on main. Its Git tree and lockfile matched the tested files. GitHub returned zero open Dependabot alerts. There was no open PR for local evaluation and no stale Dependabot branch. No release was created.

Hosted copyright and [shared web checks](https://github.com/cloudbyday90/Duskcue/actions/runs/52548551133) passed. [Android TV and Fire TV conformance](https://github.com/cloudbyday90/Duskcue/actions/runs/52548550953) both exited 127 during SDK installation because the runner could not locate `sdkmanager`. The database results above come from guarded local runs. They do not establish a green hosted pipeline.
