# Rust JSON, URL and TLS dependency security

## Decision, December 28, 2026

Phase 2 follows the [WebAuthn dependency update](WEBAUTHN_DEPENDENCY_UPDATE.md). At `41d14cd` the unfiltered workspace audit reports 12 vulnerability entries. Six apply to four shared packages. The separate import-compression fixture lock contains none of these four. No audit exception remains to remove. The GitHub alert list and RustSec lockfile inventory have different coverage.

| Package | Locked before | Advisory floor | Selected | Evidence and scope |
| --- | --- | --- | --- | --- |
| serde_json | 1.0.150 | 1.0.157 | 1.0.157 | [Raw JSON validation](https://rustsec.org/advisories/RUSTSEC-2026-0649), [Value parsing](https://rustsec.org/advisories/RUSTSEC-2026-0650) and [map key errors](https://rustsec.org/advisories/RUSTSEC-2026-0659.html). Server, DB, types and desktop share this dependency. |
| url | 2.5.8 | 2.5.9 | 2.5.9 | [Nested blob origins](https://rustsec.org/advisories/RUSTSEC-2026-0592.html). Server and desktop use URL parsing directly. WebAuthn, SQLx, HTTP clients and Tauri also depend on it. |
| form_urlencoded | 1.2.2 | 1.2.3 required by url | 1.2.3 | The scoped dry run without this companion kept the old URL package. Shared with Axum, serde_urlencoded and SQLx SQLite. |
| rustls-webpki | 0.103.15 | 0.103.16 | 0.103.17 | [Intermediate distrust](https://rustsec.org/advisories/RUSTSEC-2026-0382). Only rustls 0.23.46 owns this edge. Keep it transitive and use its [current patch](https://github.com/rustls/webpki/releases). |
| webpki-roots | 1.0.7 | 1.0.10 | 1.0.12 | [Root distrust](https://rustsec.org/advisories/RUSTSEC-2026-0381). Duskcue, hyper-rustls and reqwest use the bundle. Follow [upstream trust maintenance](https://github.com/rustls/webpki-roots/releases) through the current compatible revision. |

## Options and review

- A lock-only change minimizes manifest edits but leaves earlier vulnerable direct versions eligible on a fresh or minimal resolution.
- Raising the three direct minimums and using a [package-scoped Cargo update](https://doc.rust-lang.org/cargo/commands/cargo-update.html) protects those direct edges and limits churn. The transitive verifier still needs locked builds and continuing audit checks. This is the recommended stack.
- A full refresh or changing the TLS provider could bring other fixes at the cost of unrelated platform changes and new trust decisions. Review the six remaining entries separately.

Astra independently reviewed owners, compatibility and coverage. Keep the current Rustls features and the existing split between public roots and test-only fixture trust. A refreshed Mozilla bundle can both add and remove anchors. Chains relying on withdrawn trust may now fail. Operators should replace affected chains. Never compensate with a verification bypass or alternate resolver. Compare the actual shipped root inventories as well as the controlled TLS tests. No new service, worker, runtime parser, database migration or custom certificate logic is needed.

[Cargo feature unification](https://doc.rust-lang.org/cargo/reference/resolver.html) matters here. The workspace resolves raw JSON support and one feature set includes unbounded-depth support. Preserve the default parser recursion check and Duskcue's 16 KiB client-context limit. Cover malformed, truncated, deeply nested and exact-boundary data. The local context filter is only a precheck. Preserve [WebAuthn](https://www.w3.org/TR/webauthn-3/) RP, origin, challenge, signature and user-verification checks with real credentials and negative cases.

Keep [IPTV destination authority](IPTV_DESTINATION_AUTHORITY.md) independent of URL serialization. Test ordinary escaped paths and queries, literal caret normalization, rejection of non-HTTP schemes and exact canonical origins. Apply [OWASP SSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html) by preserving explicit origin and IP approvals, bounded reads, and refusal of redirects and proxy fallback. Preserve the original service identity through the pinned connection per [RFC 9525](https://www.rfc-editor.org/rfc/rfc9525.html).

## Acceptance

1. Review both tracked lockfiles, every resolved target and feature set. Allow only these five version and checksum changes and the three direct minimums. Verify the upstream archives and confirm one version of each. Keep shipped permissions, profiles, credentials, history and delivery behavior intact.
2. Compare unfiltered Cargo Audit results on the same advisory revision. Remove the six specified entries, add no vulnerability or warning and retain the remaining findings visibly. Check open GitHub alerts again after pushing.
3. Run formatting, copyright, guarded Windows compilation, desktop, library, Clippy comparison, real PostgreSQL and Chromium owner checks, IPTV HTTP/TLS and Linux VOD qualification. Exercise registration, authentication, recovery, permission and session isolation. Preserve memory, process, deadline and cleanup limits. Record failures and any coverage gaps explicitly.
4. Retain reusable checkpoints, remove verified disposable artifacts and report resource usage. Sign on main without a release.

## Graph and audit results

Cargo resolved all five selected versions once with `cargo update -p serde_json -p url -p form_urlencoded -p rustls-webpki -p webpki-roots`. Each registry archive matched its lockfile SHA-256. Substituting the old version and checksum pairs for comparison left the original lock content intact. The fixture lock was unchanged. The sorted, deduplicated package and feature output from `cargo tree --workspace --target all --locked --offline --prefix none --format '{p} {f}'` agreed across 901 rows after normalizing versions and duplicate markers. The highest declared Rust minimum among these five is 1.71. The workspace used Rust 1.100.1.

The resolved root source contains 112 anchors, down from 119. Comparing subject inventories found four additions (Telia and SECOM) and eleven removals including emSign G3, C1 and C3. G1 remains present. The verifier's distrust checks and the public anchor inventory are separate from the isolated test CA. This change does not add online certificate revocation checks.

Cargo Audit 0.22.2 ran `cargo audit --json` on both locks with an empty ignore list, no severity or platform filter and the same advisory database revision `488409539a41dad06af92ce9b896740d80d25e19` (1,698 advisories). The six targeted entries disappeared. Both commands exited 1 because vulnerabilities remain. The 13 unmaintained, four unsound and four yanked warning identities were unchanged.

| Remaining locked package | RustSec entries |
| --- | --- |
| libsqlite3-sys 0.30.1 | RUSTSEC-2026-0459 |
| maxminddb 0.28.1 | RUSTSEC-2026-0712 |
| quinn-proto 0.11.18 | RUSTSEC-2026-0523 and RUSTSEC-2026-0524 |
| quinn-udp 0.5.14 | RUSTSEC-2026-0538 |
| zbus 5.16.0 | RUSTSEC-2026-0724 |

Prioritize the directly used [MaxMind reader](https://rustsec.org/advisories/RUSTSEC-2026-0712.html) next. Moving from 0.28.1 to the [fixed 0.31 line](https://github.com/oschwald/maxminddb-rust/releases/tag/v0.31.0) crosses a Cargo compatibility boundary. Verify bounded decoding, lookups and atomic GeoIP reload independently. The lock also records Quinn through reqwest, although the default all-target tree did not select quinn-proto. SQLite has both rusqlite and SQLx edges. The desktop D-Bus path includes notification, single-instance and secret-store dependencies. Review their owners individually.

## Disposable playback database readiness

The first Windows Stop run encountered an early PostgreSQL EOF. The [official image](https://github.com/docker-library/postgres/blob/master/18/trixie/docker-entrypoint.sh) starts an initialization server with TCP disabled. The old probe could succeed over its Unix socket before the service accepted the test's TCP connection. The EOF alone cannot establish that timing conclusively. Use [pg_isready](https://www.postgresql.org/docs/18/app-pg-isready.html) against container loopback with a one-second probe timeout, as in the Linux runner. Keep the existing 30-second readiness budget and disposable database checks. This avoids a blind sleep or retry of application commands.

## Windows qualification

The managed commands ran serially with two Cargo jobs and one Rust test thread. Evidence times identify local receipts by UTC start on December 29.

| Check | Outcome | UTC |
| --- | --- | --- |
| Formatting, copyright, Windows server and Tauri desktop checks | Passed. Desktop coverage is compilation. | 01:07:59, 01:19:55 |
| Library | 1,025 passed with 18 ignored. New checks cover the 16 KiB boundary, invalid and nested JSON, origin evidence, escaped request targets and rejected blob schemes. The first run produced the same test totals but exited 76 after host free RAM fell to 1.27 GiB. Only the guarded repeat counts. | 01:09:57, 01:18:21 |
| PostgreSQL 18 owner security and Chromium owner client | Signed passkeys, prior credential format, registration, authentication, recovery, RP and origin refusals, rotation, profile isolation, permission gates and replay checks passed. | 01:20:45, 01:27:17 |
| IPTV feed authority | HTTP limits, cancellation, source generation, hostname and IP TLS, wrong host, expiry, private-CA isolation and redirect refusal passed. Proxy trap received zero connections. No private feeds were requested. | 01:28:34 |
| Windows Stop contract | Passed against PostgreSQL and FFmpeg after correcting fixture readiness. | 01:37:15, 01:38:33 |
| Clippy | Strict exit 101 at the [existing baseline](../design/VOD_HOUSEHOLD_WAITS.md) of 18 library and 22 library-test diagnostics including 18 duplicates. The all-target warning comparison completed with two additional Tonight browse and two server manifest diagnostics. No changed file had a diagnostic. The proc-macro-error2 future compatibility notice remains. | 01:39:03, 01:40:18 |

## Linux qualification

Three managed `vod-linux` runs used source inventory `009c24a56519f0d8210ae7b6423e96870ab6f596a895b9c7cfc62de2b7a77e03`. A Docker metadata timeout interrupted the first compile. The second built the optimized executables and passed three groups before WSL available memory dropped below the 5.5 GiB admission reserve. Neither attempt counts as a pass. All three have successful cleanup and compiler-probe receipts.

Run `75eae984-f7e3-4133-84c2-9980b53a4fc6` used image `sha256:cee997f045a4c7243291c9705a210eb5fcfa85056583639ef389ea11806b005d`. All ten VOD groups (22 tests), the separate PostgreSQL, FFmpeg and HTTP Stop contract, and 17 compiler-cache checks passed. The Linux results cover server playback. Windows supplied the browser, owner and feed-authority evidence.

GitHub returned no open PR at selection or after qualification. There was no candidate for a local port and no Dependabot branch to rebase. No release or production playback switch is part of this change.

## Publication

GitHub verified signed commit `e806e3c` on main. The remote Cargo.lock blob matched the tested `e61c78b05b8947170635a292a22da26f1ab181b5`. The post-push Dependabot query returned zero open alerts. The [storage record](../operations/DEVELOPMENT_STORAGE.md#december-28-rust-phase-2-maintenance) accounts for the retained build artifacts and source copies.
