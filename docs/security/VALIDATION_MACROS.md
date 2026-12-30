# Validation macro compatibility

## Phase 8C decision, December 29, 2026

At `1f3f962`, the server reaches [proc-macro-error2 2.0.1](https://rustsec.org/advisories/RUSTSEC-2026-0173.html) through validator 0.20.0 and its derive crate. RustSec reports discontinued maintenance with no patched version. Rust 1.100.1 also reports a future-incompatible re-export. The [Phase 8B inventory](RUST_DEPENDENCY_ROADMAP.md#phase-8b-dependency-results-and-phase-8c-recommendation) counts this as one of seven maintenance warnings.

| Choice | Benefit | Cost |
| --- | --- | --- |
| Keep the current lock | No generated-code change | Retains the maintenance warning and compiler risk |
| Update the derive crate precisely | Keeps the public validator and request definitions unchanged | A new macro implementation and parser dependency edge need qualification |
| Update the entire workspace | Could retire other warnings | Mixes unrelated changes into the comparison |

Use [Cargo's conservative update](https://doc.rust-lang.org/stable/cargo/commands/cargo-update.html) for validator_derive 0.20.1. The [published manifest](https://docs.rs/crate/validator_derive/latest/source/Cargo.toml) requires Rust 1.88 and switches to darling 0.23 and [proc-macro-error3](https://docs.rs/proc-macro-error3/latest/proc_macro_error3/). Both supported compilers meet this requirement. Check the exact resolved versions and reject unrelated dependency movement. Keep existing validation, response and playback behavior.

## Verification plan

Compare the same server tests on both locks. Use actual request types. Check required, optional, range, custom and email rules. In the [nested validation model](https://docs.rs/crate/validator_derive/0.20.0), struct fields and list indices identify the failure. A valid deserialization followed by a failure at a nonzero index distinguishes generated validation from an earlier parser rejection.

Astra recommended exercising the device token route with a closed pool to prove rejection before database access. Check its existing JSON response, no-store policy, status, instance, field code and trace ID. Reject reflected request values and internal diagnostics. Preserve the distinction between extractor and validation errors. [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html) addresses disclosure in problem responses. The existing field identifier and code allow clients to [describe errors in text](https://www.w3.org/WAI/WCAG22/Understanding/error-identification). This server check cannot establish screen reader behavior.

Compare current-build [future incompatibility reports](https://doc.rust-lang.org/stable/cargo/reference/future-incompat-report.html) with the flag enabled. A previously saved report can survive a dependency update. Use an empty target for the candidate and check that the changed packages actually compile. Retain the [server regression gates](../ci/RUST_SERVER_QUALITY.md), unfiltered advisory comparison, open-alert check and resource limits. No warning suppression, client rollout or release.

## Implementation

The [lockfile](../../Cargo.lock) changes three package records. Validator remains at 0.20.0. Its derive crate now uses the existing darling 0.23.0 and syn 2.0.117. The new diagnostic helper and its attribute crate resolve to 3.2.0. The helper uses the already locked syn 3.0.12. Neither old diagnostic crate remains. No request definition, validator implementation, handler logic, manifest or exception changed.

Windows MSVC and GNU and Linux musl x64 and ARM64 resolve the same chain through the server. The Windows MSVC, macOS ARM64 and Linux GNU x64 and ARM64 desktop graphs contain none of the three changed packages. The scope of this qualification is the server.

| Test boundary | Contract |
| --- | --- |
| [Invitations](../../server/src/domains/auth/validation_tests.rs) | Missing optional display name and 200 Unicode characters pass. Invalid email and an overlong name return both codes without relying on map order. |
| [Device token](../../server/src/domains/auth/validation_tests.rs) | Lengths 1 and 512 validate. The actual Axum router returns no-store JSON with 422, VALID_001, UUIDv7 trace, exact field data and no extra fields for lengths 0 and 513. Malformed JSON returns 400. The closed lazy pool cannot query a database. |
| [Playback](../../server/src/domains/playback/validation_tests.rs) | A flattened selection with an optional capability report preserves the error at observations[1].candidate_id for 33 characters. The 32-character case passes. Heartbeats keep required and range errors distinct and allow an omitted or zero position. |
| [Household security](../../server/src/domains/household_security/handlers/validation_tests.rs) | The shape validator accepts an object. An array produces invalid_credential. The body validator and problem response adapter return 400 and OWNER_005 without the supplied marker. This checks the mapping independently of authentication and real passkey verification. |

All five tests passed under both locks. The [Linux selectors](../../scripts/qualification/cases.mjs) require every named case on both native architectures. The baseline Windows check reproduced E0365 on proc-macro-error2's private proc_macro re-export. Comparing the same 1,709-advisory RustSec database at `68db7fd` removed RUSTSEC-2026-0173 alone. The candidate has zero unfiltered vulnerabilities, six unmaintained entries and four yanked versions.

## Verification results

GitHub verified signed [implementation d92be8b](https://github.com/cloudbyday90/Duskcue/commit/d92be8bd3b390adbb995a85d6ad69536050fd172) on main. The Cargo.lock blob is `afc36104b3dc535c88b151f95a71fa719dd34ecf`. The 923-file server input SHA-256 is `309b6bcff5b774df91c5b8d82c1b6a63c8aa918e42129fe8b9b403925b4b49a0`.

On Windows with Rust 1.100.1 the managed all-target check ran locked and offline with `--future-incompat-report --message-format=json` and an empty dedicated target. The server, validator, validator_derive and both new diagnostic packages all produced artifacts there with `fresh: false`. Cargo reported a successful build, zero compiler warnings or errors and zero dependencies with future-incompatible warnings. There was no new incompatibility report file. Historical report 1 in the ordinary target still identifies the old E0365.

Strict all-target Clippy passed both normally and with playback-qualification. The library passed 1,044 tests with 18 ignored. The focused migration run passed 23 tests. The qualification tooling passed 63 tests with two platform skips. [Shared web checks](https://github.com/cloudbyday90/Duskcue/actions/runs/52628397607/job/162860250634) and [Windows WebView2 journeys](https://github.com/cloudbyday90/Duskcue/actions/runs/52628397607/job/162860251042) passed.

The [full hosted run](https://github.com/cloudbyday90/Duskcue/actions/runs/52628397607) passed all five jobs. Both archives matched GitHub's byte counts, SHA-256, commit and server input digest. Both native receipts showed strict single-job Clippy exit zero without a signal, successful compiler exit without OOM, successful producer, event, PostgreSQL and progressive HTTP checks and confirmed cleanup. Each required test ran once. The individual logs showed one passing test for each of the five new selectors.

| Native Rust 1.96.0 job | Cases | Verification |
| --- | ---: | --- |
| [Linux x64](https://github.com/cloudbyday90/Duskcue/actions/runs/52628397607/job/162860250976) | 76 | 5 validation cases passed |
| [Linux ARM64](https://github.com/cloudbyday90/Duskcue/actions/runs/52628397607/job/162860250836) | 75 | 5 validation cases passed |

The shared web suite passed 582 tests, with zero Svelte errors or warnings. [Chromium](https://github.com/cloudbyday90/Duskcue/actions/runs/52628397607/job/162869148111) reported 174 passes and one flaky result. The Live TV target-change case passed on retry. All three caption checks and the separate static fallback check passed. [Docker Validation](https://github.com/cloudbyday90/Duskcue/actions/runs/52628397670) and [Copyright Compliance](https://github.com/cloudbyday90/Duskcue/actions/runs/52628397833) passed.

### Guarded Windows playback

The first six full runs against the same signed source failed at different points. Each recorded database cleanup with no OOM kill.

| Run prefix | Last observation |
| --- | --- |
| `3fc44237` | Readiness returned 503 after a household lock wait of 530 ms |
| `c5ceb690` | The quota fixture counted 64, 64, 0 and 64 deletions. The four-pass assertion expected 256 |
| `c7a1c434` | A current-output check and monitor reached the outer transaction deadline |
| `50f5dfc4` | Retirement status logged an acquisition I/O failure and returned 503 |
| `42777746` | A Start after the credential revocation case returned VOD_COMMAND_006 |
| `4b668e9d` | A monitor reported a 534 ms lock wait. The configuration assertion observed 412 where it expected 503 |

[Receipt pruning](../../server/src/services/playback_admission/vod/revisions/retention.rs) can skip a locked household. The zero-count pass alone does not establish which condition it encountered. Other builds ran intermittently on the host. The results do not establish a workload or dependency as the cause. Investigate connection acquisition, lock ownership and the zero-count branch in a separate playback diagnostics change. Preserve [the current limits](../design/VOD_HOUSEHOLD_WAITS.md) and all assertions.

The reconfiguration-only diagnostic `23ed6f7e-0bfb-458a-9f87-f4715081e82a` passed, including four 64-row pruning batches. The subsequent full run `d7ee7238-71b3-42fe-9d72-f17c16a0e1d5` independently passed all 23 tests in 12 groups on PostgreSQL 18 and FFmpeg 8.1.2. The four pruning passes removed 64 rows each in 69, 56, 151 and 162 ms. Both runs used the hosted source digest and confirmed database cleanup with no OOM kill. No guard or assertion changed. A passing run leaves the prior intermittent failures unexplained.

The [D-Bus security follow-up](DESKTOP_DBUS_SECURITY.md#december-29-phase-8c-security-follow-up) addresses two later advisories before closing Phase 8C. Its desktop-only lock changes alter the combined source digest. The Windows and hosted results above refer to the exact initial source. The follow-up records its own input and outcomes.

### Final workspace lock

The D-Bus patch at `7ed2bfe` produces the 923-file server input SHA-256 `0304b9868466d736630fe5cf92727624d783c5dc4f557d77a532dcd64e4bde31`. The Windows all-target check again reported zero future-incompatible dependencies. All 1,044 library tests and the 23 migration checks passed again with the same 18 ignored library tests. Both all-target Clippy configurations passed. The isolated compiler run above covers the same server package versions and features.

Windows playback run `65504890-3211-4c79-adfd-be377fcec38c` passed all 23 tests across 12 groups with that input digest. The database was removed and the receipt recorded no OOM kill. The earlier intermittent failures remain open for diagnosis.

All five jobs in the [final hosted run](https://github.com/cloudbyday90/Duskcue/actions/runs/52647395495) passed. The Linux x64 and ARM64 archives matched their GitHub byte counts, SHA-256 values, commit and final server input. The 76 x64 cases and 75 ARM64 cases each included all five validation tests. Both architectures passed strict Clippy and confirmed cleanup. Windows WebView2 passed. Shared web passed 582 tests with zero Svelte errors or warnings. Chromium passed all 175 journeys with no flaky results, including all three caption checks. The separate static fallback test, [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/52647395493) and [copyright check](https://github.com/cloudbyday90/Duskcue/actions/runs/52647395527) passed.

The final unfiltered audit against [1,711 advisories](https://github.com/rustsec/advisory-db/commit/55fbfd28e673c42dbf029e5ad0271f8b8c68d22f) reported zero vulnerabilities, six existing unmaintained packages and four existing yanks. No advisory, platform or severity filters were applied. GitHub showed zero open Dependabot alerts, no open pull requests and no Dependabot branches to update.

## Outcome

Keep the updated lock and the five required tests. Production playback attachment and shared caps remain off. No release was created. See the [maintenance record](../operations/DEVELOPMENT_STORAGE.md#december-29-rust-phase-8c-maintenance) and [next dependency goal](RUST_DEPENDENCY_ROADMAP.md#phase-8c-dependency-results-and-phase-8d-recommendation).
