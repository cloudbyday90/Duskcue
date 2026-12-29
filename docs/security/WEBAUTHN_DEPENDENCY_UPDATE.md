# WebAuthn dependency update for Dependabot 43

## Decision on December 28, 2026

[GitHub alert 43](https://github.com/cloudbyday90/Duskcue/security/dependabot/43) identifies the workspace Cargo.lock. [RustSec RUSTSEC-2023-0071](https://rustsec.org/advisories/RUSTSEC-2023-0071.html) and GitHub agree that the patched range begins at `rsa 0.10.0`. At `f492e63`, the reverse Cargo tree is server → webauthn-rs 0.6.1-dev → webauthn-rs-core 0.6.1-dev → crypto-glue 0.1.15 → rsa 0.9.10. The same core also reaches crypto-glue via webauthn-attestation-ca. The desktop application, SQLx and the separate compression fixture add no RSA path. The previous [audit review](PLAYBACK_DEPENDENCY_FOLLOWUP.md) predates the stable fix.

| Option | Benefit | Cost or limitation |
| --- | --- | --- |
| Update the existing WebAuthn family together | Keeps the relying-party API, account model and registration flow. Resolves both dependency paths. | Requires Rust 1.89 for WebAuthn and compatibility checks on serialized credentials. |
| Update RSA or crypto-glue alone | Smaller theoretical change | The old glue requires RSA 0.9 and the old parents require glue 0.1. Adding a direct dependency could leave the old copy installed. |
| Trim features | Useful when a dependency is optional | Defaults are already off. Both dependency edges are mandatory. Existing code uses server-side ceremony state and credential internals. |
| Replace the relying-party library | Could avoid this graph entirely | Would require new review of enrollment, origin checks, stored credentials and recovery. A supported upgrade is available. |

Use the [stable WebAuthn release](https://docs.rs/crate/webauthn-rs/latest) at 0.6.3 with its existing feature policy. Its [core](https://docs.rs/crate/webauthn-rs-core/latest) and [attestation library](https://docs.rs/crate/webauthn-attestation-ca/0.6.3) require [crypto-glue 0.2.3](https://docs.rs/crate/crypto-glue/0.2.3), which selects stable RSA 0.10. Use a [package-specific Cargo update](https://doc.rust-lang.org/cargo/commands/cargo-update.html), review the transitive diff and remove the single obsolete advisory exception. Preserve platform support, authentication rules, PostgreSQL schema and playback behavior. No new cryptographic implementation is needed.

## Acceptance criteria

Astra independently recommended checking credential compatibility across the upgrade. Exercise a synthetic old-format stored passkey through the real owner flow alongside fresh registration, session and permission checks. Preserve the [W3C WebAuthn](https://www.w3.org/TR/webauthn-3/) relying-party, origin, challenge and user verification checks. A household unlock does not establish that the separate general login flow works with discoverable credentials.

Follow [OWASP component guidance](https://top10proactive.owasp.org/the-top-10/c6-use-secure-dependencies/) by checking the resolved dependency inventory and comparing audits without ignores. Baseline RustSec database `bc5cd087` reported 15 vulnerability entries including the ignored RSA entry. Check the entire lockfile for duplicate vulnerable versions and any new advisories. Run guarded Windows and Linux checks, auth and PostgreSQL tests, desktop checks where shared packages change, formatting and Clippy. Verify GitHub again after publication. No release or alert dismissal.

## Resolved graph

The first dry run against WebAuthn alone identified a shared constraint. The published crypto-glue manifest requires `aes ^0.9.4` and ZIP 9.0.5 used the locked 0.9.3. After raising the WebAuthn floor, `cargo update -p webauthn-rs -p aes@0.9.3` locked 57 packages and left 352 other dependencies behind latest. The server's direct password library remains Argon2 0.5.3. The new Argon2 0.6.0 is transitive. Cargo also reselected existing Windows bindings, including `windows-sys 0.61.2` for muda and tray-icon. Astra recommended explicit ZIP and Windows desktop coverage for these shared edges.

The workspace lock SHA-256 changed from `87f2dca6e1295476eff1a23f8eb1ef4b8d15ec56fe28b1e391d18b8dff45b5e8` to `7827b00fdf6f689ddbb4d27e80a8be128c932064121f8f5c701ab709c4a3e48f`. `cargo tree --locked --workspace --target all -i rsa` resolves a single RSA 0.10.0 via crypto-glue 0.2.3 on both WebAuthn 0.6.3 paths. The server feature tree still enables only the two existing switches. The desktop package has no WebAuthn or RSA edge. The compression fixture lock remains unchanged.

## Audit results

This section records Phase 1. The [JSON, URL and TLS follow-up](RUST_JSON_URL_TLS.md#graph-and-audit-results) accounts for the next six fixes.

After signed commit `d5b9474` reached main, GitHub marked [alert 43](https://github.com/cloudbyday90/Duskcue/security/dependabot/43) fixed at 2026-12-29 00:47:32 UTC (December 28 locally). The alert has no dismissal timestamp. GitHub returned zero open Dependabot alerts. The remote lock blob matched the tested commit.

Cargo Audit 0.22.2 ran against the original lock outside the repository ignore configuration, then against the updated lock with the sole ignore file removed. Using the same 1,695-advisory database, vulnerability entries fell from 15 to 12. RUSTSEC-2023-0071, RUSTSEC-2026-0387 and RUSTSEC-2026-0385 disappeared with the RSA, crypto-bigint and ctutils changes. No new findings appeared. The original 13 unmaintained, four unsound and four yanked warnings remain. **Cargo Audit still exits 1.** GitHub's alert inventory covers a different set of findings.

Prioritize a separate compatible patch review for [serde_json](https://rustsec.org/advisories/RUSTSEC-2026-0650), [url](https://rustsec.org/advisories/RUSTSEC-2026-0592.html), rustls-webpki and [webpki-roots](https://rustsec.org/advisories/RUSTSEC-2026-0381). These account for six entries. Exercise request parsing, passkey persistence, origin checks and outbound TLS. Track the other six entries for libsqlite3-sys, maxminddb, quinn-proto (two), quinn-udp and zbus separately. Keep failures visible until the affected packages are updated or removed.

## Windows verification

The [managed workflows](../ci/TESTING_MEMORY.md) used Rust 1.100.1 on Windows. Each receipt below is the unique prefix of the corresponding ignored memory log on December 28 UTC. No private credential, handoff or browser fixture is retained in this document.

| Check | Observed outcome | Receipt prefix |
| --- | --- | --- |
| `cargo-check` and `desktop-cargo-check` | Both locked builds passed. | 22-26-48, 22-44-12 |
| `cargo-test --test household_owner_security -- --ignored --nocapture` | PostgreSQL 18 route contract passed before and after. Both runs verified password and signed passkey proof, cookie and bearer rotation, cross-session and replay refusal, revocation, protected mutations and 61 safe audit events. | 22-17-43, 22-30-24 |
| `owner-client` | Chromium WebAuthn registration, signed unlock, operator recovery and replacement passed against PostgreSQL. | 22-42-53 |
| `cargo-test --lib` | 1,022 passed, 18 ignored, zero failed. Includes auth and all seven ZIP subtitle cases. | 22-47-24 |
| `cargo-clippy` and `cargo-clippy -W warnings` | Strict mode exited 101 at the [existing baseline](../design/VOD_HOUSEHOLD_WAITS.md) of 18 library and 22 library-test diagnostics with 18 duplicates. The all-target diagnostic run completed, also reporting two Tonight browse and two server manifest warnings. No warning pointed to the changed test code. | 22-45-39, 22-54-32 |

The [synthetic authenticator](../../server/tests/support/owner_authenticator.rs) constructs the 0.6.1-dev credential layout observed during the baseline with a new public key and credential ID per run. The [owner regression](../../server/tests/support/owner_passkey_cases.rs) decodes both the old fixture and a fresh registration, compares their normalized representations, stores the old bytes for that user, then proves enrollment, unlock and counter persistence. This checks one ES256 profile. It does not certify every historical authenticator or repair ordinary discoverable login.

`cargo fmt --all -- --check` passed. Copyright checks passed for 1,112 files. Cargo still reports future incompatibility in proc-macro-error2 2.0.1.

The separate guarded `cargo-test --test playback_stop_contract -- --ignored --nocapture` run passed with the existing FFmpeg fixture and a disposable PostgreSQL database. It exercised idempotent Stop, concurrent heartbeat and seek, and original-profile retention. Its memory receipt starts at 00-32-21 on December 29 UTC.

## Linux verification and limits

The optimized Linux server, integration executable, library tests and retention executable built under the existing [build and cache controls](../ci/LINUX_BUILD_DURABILITY.md). The twelve Linux attempts shared source inventory `52901be1b81146ffa3051f9a0dc7b72637ba0796260452ab69fe2fc9c5f8bab2`. The first recovery workflow lost a WSL identity sample. The guarded `vod-linux` workflow reused completed compiler work across Docker metadata timeouts and memory reserve refusals. Two partial runtime passes stopped at 5.48 and 5.46 GiB available before the next test. Neither counts as a suite pass.

With more headroom, run `a70fcdf2-0828-4266-a926-e8819c9922d7` passed all ten Linux groups (22 tests), the separate HTTP Stop contract with real PostgreSQL and FFmpeg, and 17 Cargo cache checks. The optimized runtime image was `sha256:2e30e3618590e604047d0ff8c521e60ee053515731b98d634e99814a80747c84`. The result and probe cleanup receipts passed. Admission still required 5.5 GiB. The Windows suites provide the signed WebAuthn evidence.

All owned test containers and duplicate qualification sources were removed. The [maintenance record](../operations/DEVELOPMENT_STORAGE.md#december-28-webauthn-dependency-maintenance) identifies the retained build exclusions and evidence. No PR was open and no Dependabot branch needed a rebase. This change does not enable any playback feature or publish a release.
