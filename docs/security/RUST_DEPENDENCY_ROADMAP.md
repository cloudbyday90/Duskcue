# Rust dependency follow-up

## Phase 8K results and migration criteria

The [chrono assessment](TEMPORAL_COMPATIBILITY.md) at `6b24909` reduced the root lock from nine chrono callers to seven. The server still selects four. All four simulated locks retained the warning. Four maintenance warnings remain in total with zero yanks and zero vulnerabilities.

Revisit the root lock when serde_with can resolve without chrono across Tauri and WebAuthn, or a compatible upstream change removes those paths. Check croner with defaults disabled and only Jiff enabled. A future migration must reproduce the [wire, date, database and UTC schedule results](TEMPORAL_COMPATIBILITY.md#measurements-and-migration-path) before removing the production chrono paths. Keep the [desktop D-Bus gates](DESKTOP_DBUS_COMPATIBILITY.md) independent. Recheck both paths on dependency updates.

Meanwhile, prioritize the [Windows playback reliability work](TEXT_OVERLAY_RENDERING.md#windows-playback-attempts). Collect one correlated timeline per failed command, configuration change or retirement. Include pool waits, PostgreSQL lock waits, readiness and lease decisions and host CPU pressure. Redact credentials and playback payloads. Require repeatable evidence under the existing guards before attributing a cause or changing behavior.

## Phase 8J dependency results and Phase 8K recommendation

The [Linux desktop review](DESKTOP_DBUS_COMPATIBILITY.md) at `61fd869` retains zbus 5.19.2. The two Tauri plugins still require 5.x and the current keyring line selects store 1.x. Updating notify-rust in isolation left four callers on 5.x and one on 6.x. Revisit when both plugins and the keyring chain can use the same maintained stack. Require a reviewed update to the build check, one selected runtime, removal of all three standalone crates from the lock, the target matrix, a clean vulnerability and yank audit, and the full isolated session before accepting migration.

**Investigate chrono compatibility separately.** [RustSec](https://rustsec.org/advisories/RUSTSEC-2026-0543.html) recommends evaluating time or Jiff. The lock records nine callers. A frozen normal/build reverse tree for the Linux x64 musl server selects four distinct callers across host and target builds (duskcue, croner, sqlx-core and sqlx-postgres). Inspect the independent workspace crates and targets before treating the other five as removable. Inventory actual serialized timestamps, offsets, fractional precision, [SQLx PostgreSQL mappings](https://docs.rs/sqlx-postgres/latest/sqlx_postgres/types/index.html) and [cron scheduling](https://docs.rs/croner/latest/croner/). Capture compatibility cases including daylight-saving transitions before choosing an implementation. An application-only change could leave transitive callers and the warning in place.

## Phase 8I dependency results and Phase 8J recommendation

The [server text migration](TEXT_OVERLAY_RENDERING.md) at `9960876` removed the last ttf-parser path. All 16 package and feature comparisons matched the expected delta. The unfiltered audit on RustSec revision `3231c6234257742c4c9db43aa07cf9eaad7f9279` (1,712 advisories) went from five maintenance warnings to four, with zero yanked packages and zero vulnerabilities. GitHub reported zero open Dependabot alerts, open pull requests or Dependabot branches at the closing check.

**Assess the five Linux desktop D-Bus callers next.** RustSec identifies zbus 6 as the successor for [zvariant wire types](https://rustsec.org/advisories/RUSTSEC-2026-0370), [zbus_names](https://rustsec.org/advisories/RUSTSEC-2026-0371) and [zvariant_derive](https://rustsec.org/advisories/RUSTSEC-2026-0372). Removing those standalone crates could clear three warnings. The tradeoff is a major-version change across credential storage, notifications and single-instance activation.

Inspect notify-rust, secret-service, tauri-plugin-notification, tauri-plugin-single-instance and zbus-secret-service-keyring-store for compatible releases and feature requirements. Adding a second major alongside zbus 5.19.2 would retain the old graph. If callers block convergence, record the blockers and retain the patched stack. Before adopting a change, compare all target graphs, repeat the unfiltered audit and pass the [isolated desktop suite](DESKTOP_DBUS_SECURITY.md) including secret storage, notification privacy, activation and both display servers under its existing limits. Keep the nine chrono callers separate.

## Phase 8H dependency results and Phase 8I recommendation

The [SVG migration](SVG_RENDERING.md) at `80038a7` removes rustybuzz. The remaining five maintenance warnings cover ttf-parser, chrono, zvariant, zvariant_derive and zbus_names. No yanked packages or vulnerabilities appeared in the unfiltered candidate audit.

Prioritize the separate **server text overlay** path. The only remaining locked path to ttf-parser is Duskcue → ab_glyph → owned_ttf_parser → ttf-parser. In contrast, chrono has nine direct callers in the lock and zbus has five. Keep the time and D-Bus migrations separate.

[RustSec recommends skrifa](https://rustsec.org/advisories/RUSTSEC-2026-0192), already resolved at 0.50.0 through usvg. Compare [font metrics](https://docs.rs/skrifa/latest/skrifa/metrics/index.html) and [outline drawing](https://docs.rs/skrifa/latest/skrifa/outline/index.html) with the existing [font pipeline](FONT_COMPATIBILITY.md). Using skrifa with tiny-skia can remove the last font maintenance warning but requires explicit layout and coverage handling. Keeping ab_glyph avoids raster changes and retains the warning.

First capture the current glyph positions, baseline, advance, bounds, stroke edge and alpha coverage against known fonts. Qualify TTF and OTF loading, malformed or missing fonts, missing glyphs, placement and backdrop behavior on both implementations. Preserve font registry ownership and avoid host font discovery. Remove ab_glyph only after those checks pass. Repeat the graph, server, playback and caption gates under the same limits. Aim for four maintenance warnings, zero yanks, zero vulnerabilities and no open Dependabot alerts.

## Phase 8G dependency results and Phase 8H recommendation

The [GTK update](GTK_FIELD_LAYOUT.md) at `8595df7` clears the final yanked package. The six remaining warnings are maintenance notices for rustybuzz, ttf-parser, chrono, zvariant, zvariant_derive and zbus_names. The unfiltered audit found zero vulnerabilities.

Prioritize the **server SVG renderer** next. Only usvg 0.47.0 brings in rustybuzz in the lock. [RustSec recommends a maintained shaping library](https://rustsec.org/advisories/RUSTSEC-2026-0206). The [resvg changelog](https://github.com/linebender/resvg/blob/main/CHANGELOG.md) records a switch to harfrust and skrifa in 0.48. Compare 0.48.1, which limits unrelated rendering changes, with 0.51.0, which also changes resolvers and filter processing and fixes rendering panics. Prefer the current compatible release after confirming compiler support, resource bounds, feature parity and actual output. A direct rustybuzz substitution cannot update usvg's implementation.

Trace the [overlay renderer](../../server/src/services/overlays.rs) and the resolved graph before selecting the upgrade. Keep text and raster support. Exercise text shaping with explicitly supplied test font data, embedded images, transforms, clipping, filters and malformed or oversized input. Verify that external references cannot trigger unintended file or network access. Keep resource limits and the existing real playback and caption gates. Aim for five unfiltered warnings, zero yanks, zero vulnerabilities and zero open Dependabot alerts. The separate ttf-parser notice remains through ab_glyph. Assess the time and D-Bus dependencies independently.

## Phase 8F dependency results and Phase 8G recommendation

The [server font update](FONT_COMPATIBILITY.md) at `53306dc` pairs ab_glyph 0.2.33 and owned_ttf_parser 0.25.3. All four desktop inventories stayed unchanged. The four server inventories changed only these two versions. The unfiltered audit dropped from eight to seven warnings with no vulnerabilities. The ttf-parser maintenance notice remains separate.

Next qualify **field-offset 0.3.8**. The Cargo index marks 0.3.6 and 0.3.7 yanked. Version 0.3.8 is available and requires Rust 1.87. Only the Linux GNU desktop graphs resolve it through GTK 0.19.0. GTK uses field offsets in widget subclass template binding. The [maintainer's API documentation](https://docs.rs/field-offset/latest/field_offset/struct.FieldOffset.html) describes alignment checks before forming references.

Use a precise update after refreshing the index. Review the removed build dependency on rustc_version and any resulting graph changes. Check field alignment and round-trip access through the public API on an ordinary aligned structure. Exercise the existing GTK display, tray and D-Bus fixtures, verify the desktop packages and repeat the security and playback gates. A focused update limits the scope of any layout regression. Replacing the GTK stack would change multiple client dependencies and the native window integration.

Target zero yanked packages, six remaining maintenance warnings and no vulnerabilities or open Dependabot alerts. Keep the resource budgets and production playback settings intact. Review the remaining maintenance notices individually after the last yank clears.

## Phase 8E dependency results and Phase 8F recommendation

[Linux executor teardown](ASYNC_EXECUTOR.md) at `0e0b980` replaces yanked async-executor 1.14.0 with 1.14.1. Only the Linux desktop inventories changed. The unfiltered audit fell from nine to eight warnings, with zero vulnerabilities. The remaining yanks are field-offset 0.3.6 and owned_ttf_parser 0.25.1.

Next, qualify **ab_glyph 0.2.33 and owned_ttf_parser 0.25.3 together**. The [parser changelog](https://github.com/alexheretic/owned-ttf-parser/blob/main/CHANGELOG.md) explains why 0.25.2 removed the public face field. Moving the face could leave subtables unsafe to use. Version 0.25.3 adds an accessor. The locked ab_glyph 0.2.32 reads the old field directly in `src/ttfp.rs`. [Version 0.2.33](https://github.com/alexheretic/ab-glyph/blob/main/glyph/CHANGELOG.md) requires the new parser. Updating the parser alone risks breaking that caller.

Limit changes to the pair and check the four server and four desktop inventories before and after. Test [overlay rendering](../../server/src/services/overlays.rs) with the bundled font, missing glyphs, strokes and malformed input. Verify caption display in real playback, then repeat the locked builds, cleanup and security gates. Target seven unfiltered warnings, no new advisory or exclusion, zero vulnerabilities and zero open alerts. Keep the separate ttf-parser maintenance notice visible. Leave the GTK field-offset change for independent layout and desktop qualification.

## Phase 8D dependency results and Phase 8E recommendation

[Pin projection and cancellation](PIN_PROJECTION.md) at `bb4f4a4` moves pin-project-lite from 0.2.17 to 0.2.19. The eight resolved inventories changed only that version. On the same advisory database the unfiltered warning count dropped from ten to nine, with zero vulnerabilities. Six unmaintained packages remain. The three remaining yanks are async-executor, field-offset and owned_ttf_parser.

Prioritize **async-executor 1.14.1**. The [maintainer's changelog](https://docs.rs/crate/async-executor/latest/source/CHANGELOG.md) identifies a use-after-free fixed in 1.14.1 when a waker runs during executor destruction. RustSec's zero vulnerability count does not rule out defects reported by maintainers. The refreshed index marks 1.14.0 yanked and 1.14.1 available. Only the two Linux desktop targets among these eight select the crate, through zbus 5.19.2 with its optional async-executor dependency enabled. Its 1.11.0 requirement permits the patch.

Check a precise update, the selected features and all target graphs. Require the private Linux desktop session, notification and keyring behavior, single-instance routing and bus-loss shutdown to pass. Include bounded cancellation and teardown checks, the normal server and hosted gates and an unfiltered advisory comparison. Keep GTK layout and font dependency updates separate so any regression can be isolated.

## Phase 8C dependency results and Phase 8D recommendation

The [validation macro update](VALIDATION_MACROS.md) at `d92be8b` removed proc-macro-error2 and its E0365 diagnostic. Five validation contracts passed on both lockfiles. The same 1,709-advisory audit now reports zero vulnerabilities, six maintenance warnings, four yanked packages and no unsoundness warnings. No new advisory or exclusion appeared.

Next qualify pin-project-lite separately. The [maintainer's changelog](https://github.com/taiki-e/pin-project-lite/blob/main/CHANGELOG.md) marks both the locked 0.2.17 and 0.2.18 as yanked. Release 0.2.19 rejects previously accepted macro combinations involving pinned destruction and replacement. A [locked dependency can still build after a yank](https://doc.rust-lang.org/cargo/commands/cargo-yank.html). The advisory count alone cannot establish that affected expansions are unreachable.

Verify registry status and compare the target graphs before selecting 0.2.19 or a later compatible fix. Trace the affected uses in the server and desktop. A precise update limits unrelated dependency movement but invalidates many async build artifacts. Test cancellation and destruction of pinned work, Tokio I/O, SSE and HTTP shutdown, playback cleanup and desktop D-Bus, then repeat the compiler and unfiltered security checks. Keep font, GTK, D-Bus and time dependency changes separate.

The subsequent [D-Bus patch](DESKTOP_DBUS_SECURITY.md#december-29-phase-8c-security-follow-up) cleared both new vulnerabilities when the closing audit database grew to 1,711 advisories. The ten remaining warnings refer to the same advisory and package names as before that patch.

## Phase 8B dependency results and Phase 8C recommendation

[Desktop display safety](DESKTOP_DISPLAY_SAFETY.md) at `48dc205` updates the GTK bindings through a coordinated Tauri upgrade. On the same 1,709-advisory database at `68db7fd`, the unfiltered audit went from 19 to 11 warnings and retained zero vulnerabilities. Neither tao nor glib has an unsoundness warning. Six unmaintained dependencies also left the lock, comprising proc-macro-error 1 and five unic crates. The seven outstanding maintenance warnings and four yanked versions were already present. No advisory filter or lint exception changed.

Next, isolate the [validator_derive 0.20.1 manifest](https://docs.rs/crate/validator_derive/latest/source/Cargo.toml). The current validator 0.20.0 requirement admits it. Its maintained [proc-macro-error3](https://docs.rs/crate/proc-macro-error3/latest) dependency could retire [proc-macro-error2](https://rustsec.org/advisories/RUSTSEC-2026-0173.html) and the E0365 warning without changing the validation API. The tradeoff is adopting another procedural macro implementation. Verify generated validation behavior, nested and invalid inputs, error paths and HTTP response contracts before accepting it. Require a clean [fresh compiler report](https://doc.rust-lang.org/stable/cargo/reference/future-incompat-report.html) for the updated dependencies, unfiltered audits and the existing server gates. Keep the other maintenance and yank changes separate.

## Phase 8A outcome and Phase 8B recommendation

The [Linux I/O change](LINUX_IO_SAFETY.md) at `7189182` removed the Tokio and rustix unsoundness warnings. The unfiltered workspace audit now reports zero vulnerabilities and 19 warnings, including two desktop unsoundness warnings. The maintenance and yank lists below are unchanged.

Next, qualify the Linux desktop dependency graph together. The current lock reaches [tao 0.35.3](https://rustsec.org/advisories/RUSTSEC-2026-0717.html) through tauri-runtime-wry 2.11.4. Twelve immediate dependents of [glib 0.18.5](https://rustsec.org/advisories/RUSTSEC-2024-0429.html) in the Linux x64 desktop graph include GTK, WebKit, JavaScriptCore and libappindicator. A direct dependency addition could leave both old versions reachable.

Evaluate [tauri-runtime-wry 2.14.0](https://docs.rs/crate/tauri-runtime-wry/latest/source/Cargo.toml.orig) as a candidate. Its manifest selects tao 0.38, GTK 0.19 and WebKitGTK bindings 3. [GTK 0.19](https://docs.rs/crate/gtk/latest) selects glib 0.22. Reconcile the tray and plugin constraints, system libraries and minimum compiler before committing to that stack. The wider rebuild is the cost of keeping native bindings compatible. Verify absence of both affected versions in the lock and target graphs. Test missing display, X11, Wayland, tray and notification behavior, keyring isolation, single-instance navigation and cross-platform packaging. Keep the Phase 7 server gates and both Phase 8A I/O fixes in force.

## Phase 7 review, December 29, 2026

Preserve the [Phase 6](SQLITE_MIGRATION_SECURITY.md) unfiltered baseline while restoring the server quality gates. Treat audit categories separately. An unsoundness warning merits source and platform review even when the vulnerability count is zero. Version requirements below describe upstream fixes. Each change needs a locked build, tests and fresh audit.

| Priority | Evidence | Proposed work and tradeoff |
| --- | --- | --- |
| 1. Linux I/O | [Tokio 1.52.3](https://rustsec.org/advisories/RUSTSEC-2026-0386.html) and [rustix 1.1.4](https://rustsec.org/advisories/RUSTSEC-2026-0486) | Qualify Tokio 1.53.3 or later with the owned descriptor in `sandbox/descriptors.rs`. Review rustix 1.1.6 or later alongside [xattr](https://docs.rs/crate/xattr/latest). Check descriptor lifetime, cancellation, filesystem metadata and both Linux bootstrap architectures. These changes affect multiple callers. Keep them isolated from lint repairs. |
| 2. Desktop | [glib 0.18.5](https://rustsec.org/advisories/RUSTSEC-2024-0429.html) and [tao 0.35.3](https://rustsec.org/advisories/RUSTSEC-2026-0717.html) | Resolve glib 0.20.0 or later and tao 0.37.2 or later through compatible [Tauri runtime](https://docs.rs/crate/tauri-runtime-wry/latest/source/Cargo.toml.orig), GTK, WebKit, plugins and tray versions. A coordinated change costs a wider rebuild and avoids conflicting native bindings. Exercise display absence, X11, Wayland, D-Bus, keyring and packaging. |
| 3. Compiler compatibility | [proc-macro-error2 2.0.1](https://rustsec.org/advisories/RUSTSEC-2026-0173) arrives through validator_derive 0.20.0 | Cargo's [future incompatibility report](https://doc.rust-lang.org/stable/cargo/commands/cargo-report-future-incompatibilities.html) identifies E0365, a private `proc_macro` re-export. No patched release is listed. Prefer a [validator](https://github.com/Keats/validator) upgrade that drops the macro dependency. A replacement requires comparing request validation, invalid payloads and API errors. Avoid local registry edits and lint exceptions. |

## Phase 8A acceptance criteria

1. The server uses `AsyncFd::new` for the owned, nonblocking read end of the [FFmpeg acknowledgment pipe](../../server/src/services/sandbox/descriptors.rs). The code holds an `OwnedFd` through the read. The [Tokio advisory](https://rustsec.org/advisories/RUSTSEC-2026-0386.html) identifies the constructor and its deprecation in the patched versions. Try the checked [pipe receiver](https://docs.rs/tokio/latest/tokio/net/unix/pipe/struct.Receiver.html) first to preserve descriptor ownership without introducing a new unsafe registration. Prove partial reads, invalid acknowledgments, early EOF, cancellation and the existing five-second timeout on native Linux x64 and ARM64.
2. Both musl server graphs reach rustix through tar 0.4.46 and xattr 1.6.1. The [GeoIP reader](../../server/src/workers/geoip_updater/archive.rs) reads bounded raw entries into memory. First test disabling [tar's default xattr feature](https://docs.rs/crate/tar/0.4.46/features) and verify no other server feature restores it. Exercise the archive size, path, type and duplicate-entry checks. If xattr remains necessary, verify its handling of [zero-length size queries](https://rustsec.org/advisories/RUSTSEC-2026-0486) with patched rustix.
3. Even with that feature removed, the Linux desktop graph uses rustix through async I/O, polling and zbus. Verify the patched version across the workspace, including desktop startup and D-Bus checks. Require the two Linux I/O warnings to disappear, zero new warnings, zero unfiltered vulnerabilities, zero open Dependabot alerts and the [Phase 7 gates](../ci/RUST_SERVER_QUALITY.md) under the same limits.

The locked graph identifies affected packages. This review did not establish unsafe descriptor reuse or an extended-attribute call from the GeoIP reader. Phase 7 leaves these dependency versions unchanged.

## Maintenance queue

Review the remaining unmaintained packages by their direct callers in the locked Linux graph. A blanket lockfile refresh would make regression attribution harder.

| Packages | Owning change and regression check |
| --- | --- |
| proc-macro-error | Resolve through glib-macros and gtk3-macros alongside the desktop change. Verify GTK initialization. |
| unic-char-range, unic-char-property, unic-common, unic-ucd-ident, unic-ucd-version | Trace through urlpattern and tauri-utils. Check desktop URL and navigation rules. |
| rustybuzz, ttf-parser | Check text shaping, glyph selection and font fallback with usvg, fontdb and ab_glyph. |
| zvariant, zvariant_derive, zbus_names | Requalify [D-Bus](DESKTOP_DBUS_SECURITY.md), message decoding and foreground activation. |
| chrono | Check SQLx, serialized timestamps, scheduling, daylight saving transitions and EPG handling. |

The baseline audit lists async-executor 1.14.0, field-offset 0.3.6, owned_ttf_parser 0.25.1 and pin-project-lite 0.2.17 as yanked. [Cargo retains locked versions](https://doc.rust-lang.org/cargo/commands/cargo-yank.html). Recheck registry status before each replacement and qualify updates with the owning component. A yank alone does not establish vulnerability or runtime reachability.

Pair async-executor with zbus, field-offset with GTK and owned_ttf_parser with ab_glyph. Treat pin-project-lite separately because async crates across the graph depend on it. Confirm cancellation, I/O and shutdown behavior. The initial and post-change audits both report the same four yanks. A separate concern about tauri-plugin-single-instance 2.4.2 did not reproduce in the active registry index or either audit.

## Phase 7 outcome

The advisory database advanced from `a55cc7f` (1,701 entries) to `b686723` (1,709 entries) during qualification. Unfiltered `cargo audit --json` at `d27c5ea` returned zero vulnerabilities and exactly the baseline warning identities, including versions. There were 13 unmaintained, four unsound and four yanked packages. No audit exclusions or new lint suppressions were introduced. GitHub reported zero open Dependabot alerts, no Dependabot branches and no open pull requests to sample, test or rebase. The [server quality results](../ci/RUST_SERVER_QUALITY.md) cover the current locked versions. The four unsound packages remain open work.
