# Server text overlay rendering

## Phase 8I decision, December 30, 2026

The [previous compatibility work](FONT_COMPATIBILITY.md) removed the withdrawn parser version. On `13866cc` the server still depended on the [unmaintained ttf-parser](https://rustsec.org/advisories/RUSTSEC-2026-0192) through ab_glyph and owned_ttf_parser. The initial audit reported five maintenance warnings and zero vulnerabilities.

| Option | Benefit | Cost |
| --- | --- | --- |
| Keep ab_glyph | Identical rasterizer | Retains the unsupported parser |
| Switch to full text shaping | Advanced layout support | Changes glyph sequences, spacing and established placement |
| Use the locked skrifa and tiny-skia versions | Maintained parsing and drawing without another font system | Requires explicit coordinate conversion and measured antialiasing parity |

Choose [skrifa metadata](https://docs.rs/skrifa/latest/skrifa/), [unhinted outline drawing](https://docs.rs/crate/skrifa/0.50.0) and [tiny-skia masks](https://docs.rs/tiny-skia/latest/tiny_skia/struct.Mask.html). The [SVG renderer](SVG_RENDERING.md) already brings these versions into the graph. Preserve its separate shaping policy. Keep plain text overlays single-line with the original per-character mapping, [pair kerning](https://learn.microsoft.com/en-us/typography/opentype/otspec140/kern), missing-glyph behavior and control filtering. Preserve the existing ascent-to-descent size convention. [W3C baseline terminology](https://www.w3.org/TR/css-inline/) helps distinguish this height from the em size and the visible ink bounds.

## Acceptance criteria

- First measure the old renderer on the bundled Inter font and an original, isolated OpenType CFF fixture. Lock positions, baseline, advances, bounds, padding and placement. Compare alpha coverage and the stroke edge allowing for rasterizer differences. Exercise transparent, semitransparent and opaque output with the same compositing rules.
- Keep filename-based selection, first-face collections, fallback order, owned font data and the no-font error. Use no host font search, network lookup or runtime fixture dependency. Reject invalid data and bound file, path, raster, dilation and backdrop work before allocating.
- Run the same tests on Windows and both hosted Linux architectures. Verify graph changes for production and test targets, run the unfiltered audit, inspect playback evidence and require the existing browser caption gates. Production attachment, viewer limits and release configuration remain unchanged.

## Layout and resource boundaries

The registry reads a maximum of 32 MiB per file plus one byte for overflow detection. It keeps the first face at its default location. Each clone shares the underlying font bytes. Validate headers, horizontal metrics, glyph count and character map. Match the original typographic, horizontal header and Windows line metric precedence. Scale by requested height divided by ascent minus descent. Add the first horizontal non-variable kern adjustment before advancing. Missing characters use glyph zero, which can have visible ink. Spaces advance even without ink.

Use [skrifa 0.50](https://docs.rs/crate/skrifa/0.50.0) with `ScalerFont::force_unhinted` in design units and a bounded path sink. Round the fractional caret and scaled control bounds outward, then translate by the integer caret. Invert Y for the image. [Winding fill](https://docs.rs/tiny-skia/latest/tiny_skia/struct.Mask.html) produces one byte of coverage per pixel. Keep straight RGBA blending and the original two-pixel padding plus stroke width. Apply all strokes before fills. A sliding maximum over horizontal chords reproduces a circular dilation. As before, the first nonzero stroke at a pixel wins and coverage sets its opacity. Fill opacity multiplies coverage by the requested alpha.

| Input or work | Bound per render |
| --- | --- |
| Text and layout | 16 KiB, 4,096 non-control characters, 64 kerning subtables |
| Font size and stroke radius | Existing API maxima of 500 and 50 pixels |
| Paths | 262,144 commands total, 4 MiB scratch per glyph, finite coordinates within 65,536 design units |
| Raster | 4,096 pixels per glyph axis before padding, 16,777,216 summed padded mask pixels |
| Stroke | At most 134,217,728 padded mask pixels multiplied by the number of radius steps, including zero |
| Text image and its backdrop | 32,768 pixels per axis, 16,777,216 pixels per image, checked padding arithmetic |

These limits bound individual requests. They do not cap aggregate memory across concurrent renders or across all fonts in the operator directory.

## Antialiasing

At native resolution, Inter's g at size 32 lost the last occupied column. Its right edge extends about 0.11 pixels into that column. Keep the original ink-boundary assertion. When both control bounds fit within 128 pixels, draw at four times each axis and average each 4 × 4 cell into the coverage mask. This adds at most 256 KiB of transient mask storage per glyph. Larger glyphs use the native antialiased mask. Apply dilation after sampling, at the requested pixel radius.

## Original measurements

Windows guard `810a37bf` ran all 69 previous overlay cases plus the measurement probe using the original lock. [The regression tests](../../server/src/services/overlays/tests/text_parity.rs) preserve glyph IDs, advances, positions and integer control bounds. Float comparisons allow 0.001 px. Require exact buffer dimensions, ink extents and solid reference pixels. Compare each summed alpha independently within 3% for antialiased edges.

| Face and sample | Size | Baseline | Plain buffer | Opaque fill | Half fill | Half fill plus radius 2 |
| --- | ---: | ---: | --- | ---: | ---: | ---: |
| Inter, AV space g | 32 | 25.62066 | 63 × 30 | 82,030 | 41,917 | 210,711 |
| Inter, j A U+10FFFF B é without spaces | 45.5 | 36.42938 | 110 × 47 | 312,452 | 158,792 | 636,183 |
| Probe, AV | 40 | 32 | 48 × 32 | 256,488 | 128,742 | 333,245 |
| Probe, A | 40 | 32 | 28 × 32 | 171,360 | 86,016 | 225,420 |

The test-only 820-byte [probe](../../server/src/services/overlays/tests/probe.otf) contains original geometric outlines built once with [FontTools](https://fonttools.readthedocs.io/en/latest/pens/t2CharStringPen.html) 4.69.1. No generator is needed to build or test. At 1,000 units per em the ascender is 800 and descender −200. Both visible glyphs advance 600 units. A is a rectangle from (−50, 0) to (550, 700). V is a cubic from (50, 0) to (550, 0) with controls at (50, 700) and (550, 700). A format 0 kerning pair subtracts 100 units, placing V at 20 px at size 40. The registry test wraps those tables in a collection with adjusted offsets.

## Candidate checks

On Windows, guard `e3ba7877` passed all 77 overlay tests. Each of the twelve comparisons matched its required buffer dimensions and ink boundaries. Positions and advances passed at the original tolerance. The largest summed alpha difference was 1.60%, on Inter at size 32 with alpha 128. Antialiased pixels can vary, so this comparison does not establish pixel identity for every font.

| Sample | Opaque fill | Half fill | Half fill plus radius 2 |
| --- | ---: | ---: | ---: |
| Inter, AV space g | 82,160 | 41,246 | 211,088 |
| Inter, missing glyph case | 312,271 | 156,706 | 636,384 |
| Probe, AV | 256,910 | 128,960 | 333,603 |
| Probe, A | 171,360 | 86,016 | 225,420 |

The lock moved from 889 packages to 885. Only ab_glyph, ab_glyph_rasterizer, owned_ttf_parser and ttf-parser left. No new package or unrelated version change appeared. Compared normal/build and test-inclusive package features for each server target (Windows MSVC, Windows GNU, Linux musl x64 and ARM64) and desktop target (Windows MSVC, macOS ARM64, Linux GNU x64 and ARM64). All eight server comparisons lost only those four packages and all eight desktop comparisons were identical. The independent compression fixture lock also excludes all four. Verified the local archive checksums for skrifa, read-fonts, font-types, tiny-skia and tiny-skia-path against the lock.
