# Server font compatibility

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
