# Server SVG rendering

## Phase 8H decision, December 30, 2026

The server uses resvg for SVG image overlays. The separate ab_glyph path draws text overlays. At `02cc891` only usvg 0.47.0 brings in [unmaintained rustybuzz](https://rustsec.org/advisories/RUSTSEC-2026-0206). The baseline unfiltered audit reports six maintenance warnings, no yanks and no vulnerabilities. All 61 overlay tests passed under the original lock.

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
