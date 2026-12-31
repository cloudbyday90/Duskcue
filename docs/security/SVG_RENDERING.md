# Server SVG rendering

## Phase 8H decision, December 30, 2026

The server uses resvg for SVG image overlays. The separate [text renderer](TEXT_OVERLAY_RENDERING.md) now reuses the font and raster libraries through its own registry. At `02cc891` only usvg 0.47.0 brings in [unmaintained rustybuzz](https://rustsec.org/advisories/RUSTSEC-2026-0206). The baseline unfiltered audit reports six maintenance warnings, no yanks and no vulnerabilities. All 61 overlay tests passed under the original lock.

| Candidate | Advantage | Cost |
| --- | --- | --- |
| 0.47.0 | No migration | Retains rustybuzz and permits default local image resolution |
| 0.48.1 | Switches shaping engines with Rust 1.85 and a smaller API change | Misses subsequent rendering and reference fixes |
| 0.51.0 | Uses harfrust and skrifa, updates filter rendering, fixes panics and clips off-canvas work | Requires Rust 1.89, new resolver wiring and visual checks |

Prefer 0.51.0 after comparing the resolved graphs. The [upstream changelog](https://github.com/linebender/resvg/blob/main/CHANGELOG.md) identifies changes in filter processing, fonts and image callbacks. Keep text and raster support. Disable automatic gzip handling, system font discovery and memory-mapped fonts. Production SVG text retains the empty font selection used before the migration. Exercise shaping through an explicit test-only Inter resolver. The separate text overlay registry is unchanged.

## Security and compatibility contract

Follow the [W3C secure static processing model](https://www.w3.org/TR/svg-integration/) for embedded artwork. No active behavior or external loads are needed. The [default string resolver](https://docs.rs/usvg/latest/usvg/struct.ImageHrefResolver.html) can open local files. Replace it for both image and filter inputs. Ignore external references, allow local fragments and handle embedded data under a shared per-render budget. Apply the same policy to nested SVG. Reject malformed XML and DTDs using [bounded XML parsing](https://docs.rs/roxmltree/latest/roxmltree/struct.ParsingOptions.html).

Bound initial SVG reads and decoded XML before rendering. Check natural dimensions, single-axis aspect scaling, explicit two-axis stretch, embedded raster sizes and intermediate surfaces. Preserve straight-alpha output for the compositor. A source limit is separate from the final encoded artwork setting. These checks bound individual inputs and allocations. They do not establish a process-wide memory or CPU ceiling.

Compare server and desktop targets, check actual pixels and rejection behavior on Windows and both Linux server architectures, retain caption, real playback and security checks, and keep existing resource and shutdown limits. Keep production playback attachment and shared caps off. No release.

## Implementation

Under identical text and raster features, 0.48.1 resolved harfrust 0.12, skrifa 0.44 and fontdb 0.24. The selected 0.51.0 resolves harfrust 0.16.2, skrifa 0.50 and filtra 0.1.1, with no fontdb dependency. The older candidate was evaluated by source and graph. Only 0.51.0 was selected for the full runtime checks. The [GIF header reader](https://docs.rs/gif/latest/gif/struct.DecodeOptions.html) uses gif 0.14.2, already in the lock. This keeps GIF detection local to SVG images without enabling a new decoder in the general image pipeline.

Verified all 14 new or updated package archives plus gif against lock checksums. Both normal/build and test-inclusive inventories matched the old lock exactly on desktop Windows MSVC, Apple Silicon and Linux GNU x64 and ARM64. Server Windows MSVC and GNU and Linux musl x64 and ARM64 all picked up the renderer changes, including shared crate feature changes. The old system font and memory mapping dependencies disappeared. The separate ab_glyph path still depends on ttf-parser via owned_ttf_parser.

| Check | Per-render limit |
| --- | --- |
| [Source and XML](../../server/src/services/overlays/svg/input.rs) | 4 MiB source, 4 MiB combined decoded XML, 16,384 XML nodes and depth 64 |
| Embedded data | 32 images and two nested SVG levels, sharing the XML and image budgets |
| [Raster metadata](../../server/src/services/overlays/svg/images.rs) | 4,096 pixels per side, 8,388,608 embedded pixels in total |
| [Canvas and drawing](../../server/src/services/overlays/svg/bounds.rs) | 4,096 pixels per side, 8,388,608 pixels per surface, 32,768 expanded node visits and 33,554,432 weighted layer pixels |

The renderer accepts UTF-8 XML or one bounded gzip member. The parser checks XML before usvg conversion. A non-data image reference resolves to no image. Rejected embedded data fails the render even if usvg could continue without that element. The drawing check charges filtered layers by their primitive count and checks transformed pattern tiles. This is a preflight estimate. Library parsing, temporary filter buffers, codec overhead and concurrent previews have separate costs.

## Verification

The [signed implementation](https://github.com/cloudbyday90/Duskcue/commit/80038a793547b7407629ecabb1b8c710d53f0516) uses lock blob `1aaba0e2e1b59ba51e60636ecfa2ec77dcdbaabb`. Windows passed all 61 original overlay test names and eight [new tests](../../server/src/services/overlays/svg/tests.rs). The initial build reported a deprecated atomic method. The final source uses the equivalent try_update operation. Both strict Clippy configurations passed, and the all-target check reported zero future-incompatible dependencies.

The new cases verify text rendered with an explicit Inter fixture and absent without one, all four scaling paths, clipping, half alpha, a shifted filter and repeating pattern, PNG, GIF, JPEG, WebP and nested SVG. They check external image and filter references against a local file with known pixels. They also exercise local fragments, file and gzip limits, malformed XML, DTD rejection, invalid dimensions and aggregate nested resource limits.

The Windows library run passed 1,056 tests with 18 ignored. All 23 migration tests passed separately. Tooling passed 63 checks with two platform skips. Authenticated PostgreSQL and TCP event-stream guard `1a06fde2` confirmed no-store and retained cleanup. The [shared web job](https://github.com/cloudbyday90/Duskcue/actions/runs/52800391842/job/163436087299) passed 582 tests with zero Svelte errors or warnings. [Windows WebView2](https://github.com/cloudbyday90/Duskcue/actions/runs/52800391842/job/163436086853) and [copyright checks](https://github.com/cloudbyday90/Duskcue/actions/runs/52800391983) passed.

Windows playback run `5003f815` passed all 23 tests in twelve groups on its first attempt, with confirmed database cleanup and no OOM kill. Both hosted Linux server jobs matched the Windows 934-file input digest `fe7903ecd5ef555ca4b3de78bb5b4cc72f5016485d07c760568e531fcc020756` and signed commit. Verified both archive sizes and SHA-256 digests, strict Clippy, individual logs for the eight new cases and twelve retained overlay and pinning checks, progressive HTTP, producer and cleanup results.

| Target | Cases passed | Archive SHA-256 |
| --- | ---: | --- |
| [Linux x64](https://github.com/cloudbyday90/Duskcue/actions/runs/52800391842/job/163436087373) | 96 | `f9bc958437dfa54d5e6ad8acc1b3255783b5f0b09486a510559af8fc31b81852` |
| [Linux ARM64](https://github.com/cloudbyday90/Duskcue/actions/runs/52800391842/job/163436087321) | 95 | `57dbe775b51f37d020214b46695ebe3ed3e836247b8eb012f3308429e9bd72cd` |

## Browser and security outcome

All five [playback jobs](https://github.com/cloudbyday90/Duskcue/actions/runs/52800391842) and [Docker validation](https://github.com/cloudbyday90/Duskcue/actions/runs/52800391802) passed. [Chromium](https://github.com/cloudbyday90/Duskcue/actions/runs/52800391842/job/163447591531) reported 173 passes, two flaky cases and a separate static pass. All three real caption cases passed with zero retries. Two other checks passed on their first retry.

- The [Live TV target-change test](../../clients/web/tests/e2e/live-tv-management.spec.ts) timed out after 30 seconds with the Discard changes button hidden. This also occurred in [Phase 8F](FONT_COMPATIBILITY.md#browser-captions-and-outcome).
- The [background tab test](../../clients/web/tests/e2e/playback-tab-background.spec.ts) measured 10,999.51 ms against a minimum of 11,000 ms. Inspect the elapsed-time wait independently of the playback countdown. The web client, timing thresholds and retry policy were unchanged.

Keep 0.51.0. Baseline, candidate and closing audits used 1,712 RustSec advisories at `3231c6234257742c4c9db43aa07cf9eaad7f9279`. The unfiltered warning count fell from six to five. No yanks or vulnerabilities remained. GitHub reported zero open Dependabot alerts, open pull requests or Dependabot branches. Production playback attachment and shared caps stayed off. No release was created. See [cleanup results](../operations/DEVELOPMENT_STORAGE.md#december-30-rust-phase-8h-maintenance) and the [remaining font migration](RUST_DEPENDENCY_ROADMAP.md#phase-8h-dependency-results-and-phase-8i-recommendation).
