# Quinn transport dependency security

## Decision, December 29, 2026

Phase 4 follows the [GeoIP update](GEOIP_DEPENDENCY_SECURITY.md). At `7d74433`, the workspace audit reports five vulnerabilities. Three involve Quinn. The independent compression fixture has no Quinn edge. The goal is two remaining entries on the same advisory revision, without new findings or changes in transport activation.

| Locked package | Finding | Selected patch |
| --- | --- | --- |
| quinn-proto 0.11.18 | [Stream limit enforcement](https://rustsec.org/advisories/RUSTSEC-2026-0523) and [Retry token length handling](https://rustsec.org/advisories/RUSTSEC-2026-0524.html) | 0.11.19 |
| quinn-udp 0.5.14 | [Receive loop after truncation](https://rustsec.org/advisories/RUSTSEC-2026-0538) on specific platforms including some Apple configurations | 0.5.16 |

## Dependency ownership

The server and Tauri desktop inherit reqwest 0.12.28 with defaults disabled and JSON, Rustls and HTTP/2 enabled. This is the sole lockfile parent of quinn 0.11.9. Quinn 0.11.9 requires `^0.11.12` for quinn-proto and `^0.5` for quinn-udp. The separate reqwest 0.13.4 path has no locked Quinn edge.

The [Cargo resolver](https://doc.rust-lang.org/stable/cargo/reference/resolver.html) distinguishes the locked graph from features selected for compilation. In reqwest 0.12.28, `quinn?/ring` uses [conditional forwarding](https://doc.rust-lang.org/stable/cargo/reference/features.html). That flag can configure an already selected Quinn. The optional `http3` feature activates Quinn and the H3 implementation. The pre-update [Cargo trees](https://doc.rust-lang.org/stable/cargo/commands/cargo-tree.html) showed no active Quinn, H3 or HTTP/3. The audit still covers those locked packages.

## Options and recommendation

| Option | Benefit | Cost |
| --- | --- | --- |
| [Package-scoped lock update](https://doc.rust-lang.org/cargo/commands/cargo-update.html) | Both fixed versions fit the existing parent and were selected together in the registry dry run | Future lock changes still require audit and feature review |
| Replace the HTTP client or move to another Quinn series | Could simplify a future transport migration | Changes the review scope and introduces avoidable compatibility work |
| Suppress inactive dependencies in the audit | Reduces report volume | Retains affected versions and hides future activation risk |

Apply the two compatible patches together. Preserve the current manifests, TLS providers, trust roots, proxy and redirect policy, authentication and playback behavior. Keep HTTP/3 disabled. No browser UI, accessibility or W3C-facing contract changes are required. Astra independently recommended the same approach and flagged Windows dependency selection for explicit comparison.

## Verification plan

Compare exact lockfile entries, the unfiltered Cargo Audit report and nonempty package and feature inventories. Check each client separately as well as the workspace. Include Apple dependency selection because the UDP advisory covers a receive path absent on Windows and Linux. Exercise existing Windows server, desktop compilation, authentication, TLS and playback checks plus managed Linux playback with the normal resource and cleanup controls. Do not activate a new transport to test a dormant dependency. Track GitHub alerts separately from RustSec.

## Lock and audit results

The offline update did not select the two uncached archives. The registry-backed `cargo update -p quinn-proto -p quinn-udp` selected both fixes but also reselected eight existing Windows dependency references. Restoring those eight to their prior versions kept the diff to the two package versions and two SHA-256 checksums. In particular, quinn-udp 0.5.16 accepts windows-sys 0.60.2. Cargo accepted the result with `--locked`. Both downloaded archive digests matched the lock. The two releases require Rust 1.85 and the host used Rust 1.100.1. Astra independently checked the final lock blob `fbba058c76ff0c9c47992427a7b604eed0a6d37f`.

Cargo Audit 0.22.2 compared both locks against advisory revision `ee00bf4f125d04e496d730bba9d98594d89493b9` with 1,698 advisories, no ignores and no severity, OS or architecture filter. Only the three Quinn findings disappeared. The 13 unmaintained, four unsound and four yanked warning identities were unchanged. Both audits exited 1. The remaining entries are [zbus 5.16.0](https://rustsec.org/advisories/RUSTSEC-2026-0724.html) and [libsqlite3-sys 0.30.1](https://rustsec.org/advisories/RUSTSEC-2026-0459.html).

## Feature comparison

Run `cargo tree --locked --offline --target TARGET --prefix none --format '{p} {f}'` with each selection below, once with defaults and once with `--all-features`. For the server this also checks `playback-qualification`. Strip Cargo's trailing duplicate markers and trailing spaces, deduplicate rows and compare ordinally sorted package, version and feature lines. Require a nonempty tree with the expected reqwest features.

| Targets | Selections | Comparisons |
| --- | --- | --- |
| x86_64-pc-windows-msvc, x86_64-unknown-linux-gnu, aarch64-apple-darwin, all | workspace, duskcue, duskcue-desktop | 24 |
| x86_64-unknown-linux-musl, aarch64-unknown-linux-musl | workspace, duskcue | 8 |

All 32 before/after digests matched. Both all-target workspace trees had 901 distinct rows. Every selection retained reqwest 0.12.28 with JSON, HTTP/2, Rustls, Ring and WebPKI roots. No selection activated Quinn, H3 or the reqwest HTTP/3 feature. The Apple and ARM checks here establish feature selection only. No native Apple UDP implementation or QUIC handshake was exercised.
