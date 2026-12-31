# Server font compatibility

## Phase 8I migration

The [current text renderer](TEXT_OVERLAY_RENDERING.md) replaces the historical parser and rasterizer below. It uses the same registry and compares the new output against measurements taken with this Phase 8F pair.

## Phase 8H boundary

The [SVG renderer](SVG_RENDERING.md) now uses harfrust and skrifa. The separate text overlay registry still uses ab_glyph, which retains ttf-parser through owned_ttf_parser. Keep these checks as the baseline for the [Phase 8I text migration](RUST_DEPENDENCY_ROADMAP.md#phase-8h-dependency-results-and-phase-8i-recommendation).

## Phase 8F decision, December 30, 2026

Qualify ab_glyph 0.2.33 and owned_ttf_parser 0.25.3 together. The [parser changelog](https://github.com/alexheretic/owned-ttf-parser/blob/main/CHANGELOG.md) records the yank of 0.25.1. Moving its public face field could leave subtables unsafe to use. The replacement API allows a borrow or consumes the owner. The locked glyph library read the old field to expose its bytes. The [updated caller](https://github.com/alexheretic/ab-glyph/blob/main/glyph/CHANGELOG.md) requires 0.25.3.

| Choice | Benefit | Cost |
| --- | --- | --- |
| Keep the lock | Avoid a rebuild | Retains the withdrawn parser and its ownership defect |
| Update only the parser | Smaller lock diff | Leaves the old caller using a removed field |
| [Precisely update](https://doc.rust-lang.org/cargo/commands/cargo-update.html) the pair | Adopts the compatible API without changing the overlay contract | Requires a server rebuild and rendering checks on both target architectures |

Choose the pair. Preserve the workspace version range, rasterizer, ttf-parser version and enabled features. Compare normal/build and test-inclusive inventories for four server and four desktop targets. Reject unrelated movement or a new exclusion. The separate maintenance advisory for ttf-parser remains in scope for future dependency work.

## Verification contract

The [overlay service](../../server/src/services/overlays.rs) loads configured fonts and draws text into images. Use the bundled Inter Regular fixture for repeatable tests. Check the [FontVec byte APIs](https://docs.rs/ab_glyph/latest/ab_glyph/struct.FontVec.html), reparse the recovered bytes and verify rendering after dropping an original font handle. Check a missing glyph between visible characters, stroke coverage, malformed input and discovery alongside a valid file. Use bounded geometry and pixel assertions so harmless platform rounding does not require updating a screenshot. Run the same tests against both locks and require named cases on both hosted Linux architectures.

[Playback captions](../design/PLAYBACK_CAPTION_FONTS.md) use FFmpeg, libass and runtime fonts. Keep the real caption producer and browser checks, including language and timing behavior, independent of the overlay tests. [WCAG 2.2 on prerecorded captions](https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html) calls for captions with synchronized audio. Passing these fixtures cannot establish the quality or completeness of captions in a user's library.

Repeat compiler, strict lint, migration, SSE, playback, desktop and security checks with the existing resource limits. Keep production playback attachment and shared caps disabled.

## Implementation

Cargo's targeted update of ab_glyph selected owned_ttf_parser 0.25.3 as required. The new caller borrows with `face()` and consumes with `into_face()`. The lock diff contains two versions and their checksums. Both downloaded crate hashes matched the index and lock. No production source, dependency range, font file, renderer or permission changed.

| Inventory | Build and normal dependencies | Including test dependencies |
| --- | --- | --- |
| Server on Windows x64 MSVC and GNU, Linux musl x64 and ARM64 | Only the two versions changed | Only the two versions changed |
| Desktop on Windows x64 MSVC, Apple Silicon and Linux GNU x64 and ARM64 | Unchanged | Unchanged |

Compared resolved package names, versions and features under the original lock at `e19e2d9` and candidate lock blob `38881407371d5e95c018671049b9fd5d0d0f93c0`. All enabled features matched. Graph resolution alone does not establish native execution.

The [font tests](../../server/src/services/overlays/tests/fonts.rs) use the bundled Inter Regular file with SHA-256 `29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031`. They verify the borrowed and recovered bytes, reparse those bytes and render through a surviving shared handle. U+10FFFF resolves to glyph zero. The assertions require the A and B outlines on either side without assuming the font lacks a visible missing-glyph symbol. The outlined image must retain the fill and add stroke pixels within the expected padding.

Each directory scan creates a fresh UUIDv7 fixture and removes only that directory on scope exit. The tests include valid font bytes under non-font extensions, a truncated header, an empty OpenType file and an invalid collection. A mixed directory must retain exactly the working family. These checks cover representative input errors. They do not validate arbitrary fonts or impose new limits on production file loading.

The [Linux inventory](../../scripts/qualification/cases.mjs) requires seven exact cases covering ownership, malformed fonts, compositing with and without a backdrop, missing fonts, valid SVG and invalid SVG. Missing selectors fail before execution.

## Local results

On Windows the original lock and candidate each passed the same 61 distinct overlay tests, including the seven required Linux selectors. The test tooling passed 63 cases with two Linux-only skips, and all nine desktop harness checks passed. Windows desktop passed five tests and strict Clippy. The [private Linux x64 desktop session](DESKTOP_DBUS_SECURITY.md) passed all ten stages on the changed workspace lock and removed its container. Its 54-file input digest was `86b865d34086b56e70bcbc574b848d4980f4eac766451072561a28ed968f9c6f` and the run ID was `bf4e5ccf-cd90-4c8c-8756-e437b3d65c3a`.

On the same 1,712-advisory RustSec database at `3231c623`, the unfiltered audit reported zero vulnerabilities before and after. The warnings fell from eight to seven. Only the owned_ttf_parser yank disappeared. Six unmaintained packages and the field-offset yank remain.

## Server regression results

The [signed implementation](https://github.com/cloudbyday90/Duskcue/commit/53306dc02d3762252efd15d2316692ac21091e94) passed the Windows all-target check with zero future-incompatible dependencies. Normal and playback-qualification Clippy passed with warnings denied. The server library passed 1,048 tests with 18 ignored. All 23 migration tests passed in the separate run. SSE emitted exactly one positive result for guard identity `d528c6d4`, confirming authenticated TCP, no-store and retained cleanup against PostgreSQL.

Windows playback run `647ff25f-6849-4fe2-9af5-da26226f8ca0` passed all 23 tests in 12 groups on the first attempt with PostgreSQL 18 and FFmpeg 8.1.2. This covers commands, recovery, retention, direct and HLS delivery, worker termination, shutdown and Stop. Database cleanup completed with no OOM kill. This run did not reproduce the [earlier lock timeouts](ASYNC_EXECUTOR.md#windows-playback). The reliability investigation remains separate.

Both hosted Linux musl archives matched the exact implementation commit, the GitHub archive digests and the Windows 927-file server digest `60c9b093ee27df95ae7193e8e3ef4b2f68e3c8cce220d6a08bdd59196ff02680`. Verified Rust 1.96.0, strict lint, media production, progressive HTTP, SQL and cleanup. Each archive contained separate passing logs for all seven overlay cases and the five prior cancellation checks. The result counts include these cases.

| Platform | Verified cases | Archive SHA-256 |
| --- | ---: | --- |
| [Linux x64](https://github.com/cloudbyday90/Duskcue/actions/runs/52765703980/job/163317415941) | 88 | `f9847f0ef3dfacababc0eb9f83d755ae846b62e375767b34bc9e09bcf782b8de` |
| [Linux ARM64](https://github.com/cloudbyday90/Duskcue/actions/runs/52765703980/job/163317415882) | 87 | `63c330d28a95a5ffbcfe46e76fc9a789a6dad9cb76f5c7fbaaaf9a223bb1d5fa` |

## Browser captions and outcome

All five [hosted playback jobs](https://github.com/cloudbyday90/Duskcue/actions/runs/52765703980) passed. This includes Windows WebView2 and 582 shared web tests with zero Svelte errors or warnings. [Chromium](https://github.com/cloudbyday90/Duskcue/actions/runs/52765703980/job/163329223005) verified the actual burned caption band with transport controls and disclosures, on short screens, and beneath Up next through Cancel. All three caption cases passed with zero skips or retries. The separate keyboard navigation check for the compiled desktop fallback passed.

Chromium reported 174 passes and one flaky case. The [Live TV target-change test](../../clients/web/tests/e2e/live-tv-management.spec.ts) timed out after 30 seconds waiting for Discard changes in the review dialog. It passed on the first retry in 1.8 seconds. Investigate dialog state after Escape and selection clearing separately. The web client and its tests were unchanged.

[Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/52765704182) and [copyright compliance](https://github.com/cloudbyday90/Duskcue/actions/runs/52765704043) passed. Client packaging was outside this server change's workflow paths. The prior [mobile packaging failures](ASYNC_EXECUTOR.md#hosted-packaging) remain separate.

Keep the paired update. The closing unfiltered audit reproduced all seven candidate warnings and zero vulnerabilities. GitHub reported no open Dependabot alerts, open pull requests or Dependabot branches. Production playback attachment and shared caps stayed off. No release was created. See [artifact cleanup](../operations/DEVELOPMENT_STORAGE.md#december-30-rust-phase-8f-maintenance) and the [next dependency goal](RUST_DEPENDENCY_ROADMAP.md#phase-8f-dependency-results-and-phase-8g-recommendation).
