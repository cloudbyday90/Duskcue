// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::*;
const PROBE: &[u8] = include_bytes!("probe.otf");

type ExpectedGlyph = (u32, f32, f32, (i32, i32, u32, u32));

fn assert_layout(data: &[u8], text: &str, size: f32, baseline: f32, expected: &[ExpectedGlyph]) {
    let font = OverlayFont::try_from_vec(data.to_vec()).unwrap();
    let glyphs = layout_glyphs(&font, size, text).unwrap();
    assert_eq!(glyphs.len(), expected.len());
    for (g, &(id, x, advance, rect)) in glyphs.iter().zip(expected) {
        assert_eq!(g.id.to_u32(), id);
        assert!((g.position.0 - x).abs() < 0.001, "x {:?}", g.position);
        assert!(
            (g.position.1 - baseline).abs() < 0.001,
            "baseline {:?}",
            g.position
        );
        assert!((g.advance - advance).abs() < 0.001, "advance {}", g.advance);
        assert_eq!((g.left, g.top, g.width, g.height), rect);
    }
}

#[test]
fn original_ttf_positions_and_missing_glyph() {
    assert_layout(
        INTER,
        "AV g",
        32.0,
        25.62066,
        &[
            (2, 0.0, 18.246973, (0, 6, 18, 20)),
            (456, 18.246973, 18.246973, (18, 6, 18, 20)),
            (658, 43.9322, 16.219532, (45, 11, 14, 21)),
        ],
    );
    assert_layout(
        INTER,
        "jA\u{10ffff}Bé",
        45.5,
        36.42938,
        &[
            (719, 0.0, 9.107345, (-1, 8, 8, 37)),
            (2, 9.107345, 25.944914, (10, 9, 25, 28)),
            (0, 35.052258, 24.677965, (41, 2, 13, 43)),
            (65, 59.730225, 24.604519, (63, 9, 20, 28)),
            (618, 84.33475, 21.923729, (86, 7, 19, 30)),
        ],
    );
}

#[test]
fn text_placement_and_backdrop_use_ink_dimensions() {
    let mut fonts = FontRegistry::empty();
    fonts.add(
        "probe".into(),
        OverlayFont::try_from_vec(PROBE.to_vec()).unwrap(),
    );
    let mut layer = make_overlay("title", None, 0);
    layer.overlay_type = OverlayType::Text;
    layer.font_family = "missing".into();
    layer.text = Some("A".into());
    layer.font_size = 40.0;
    layer.font_color = Rgba([255, 250, 225, 255]);
    layer.back_padding = 3;
    layer.back_color = Some(Rgba([11, 27, 42, 255]));
    layer.horizontal_align = HorizontalAlignment::Right;
    layer.horizontal_offset = 2;
    layer.vertical_align = VerticalAlignment::Bottom;
    layer.vertical_offset = 5;
    let mut canvas = make_blank(100, 100, TRANSPARENT);
    composite_text(&mut canvas, &layer, &fonts).unwrap();
    assert_eq!(*canvas.get_pixel(63, 57), TRANSPARENT);
    assert_eq!(*canvas.get_pixel(64, 57), layer.back_color.unwrap());
    assert_eq!(*canvas.get_pixel(69, 62), layer.font_color);
    assert_eq!(*canvas.get_pixel(97, 94), layer.back_color.unwrap());
    assert_eq!(*canvas.get_pixel(97, 95), TRANSPARENT);
    layer.back_padding = u32::MAX;
    assert!(composite_text(&mut canvas, &layer, &fonts).is_err());
    layer.back_width = Some(10000);
    layer.back_height = Some(10000);
    assert!(composite_text(&mut canvas, &layer, &fonts).is_err());
}

#[test]
fn text_rejects_extreme_work_before_rasterization() {
    let font = OverlayFont::try_from_vec(PROBE.to_vec()).unwrap();
    let draw = |s: &str, size, width| {
        render_text_to_buffer(s, &font, size, Rgba([255; 4]), Some(Rgba([0; 4])), width)
    };
    for size in [f32::INFINITY, f32::NEG_INFINITY, f32::NAN, 501.0] {
        assert!(draw("A", size, 1).is_err());
    }
    assert!(draw("A", 32.0, u32::MAX).is_err());
    assert!(draw(&"A".repeat(4097), 12.0, 0).is_err());
    assert!(draw(&"A".repeat(25), 500.0, 50).is_err());
    assert!(draw(&"A".repeat(500), 160.0, 0).is_err());
    assert_eq!(draw(" \r\n\t", 32.0, 0).unwrap().dimensions(), (1, 1));
    assert_eq!(draw("A", 0.0, 0).unwrap().dimensions(), (1, 1));
}

#[test]
fn disk_dilation_matches_neighborhood_maximum() {
    let mut mask = tiny_skia::Mask::new(11, 7).unwrap();
    for (i, alpha) in mask.data_mut().iter_mut().enumerate() {
        *alpha = (i * 39 % 251) as u8;
    }
    for radius in [0, 1, 2, 3, 5, 10, 50] {
        let result = dilate_mask(&mask, radius).unwrap();
        for (i, actual) in result.data().iter().enumerate() {
            let expected = mask
                .data()
                .iter()
                .enumerate()
                .filter(|(j, _)| {
                    let dx = (i % 11).abs_diff(j % 11);
                    let dy = (i / 11).abs_diff(j / 11);
                    dx * dx + dy * dy <= (radius * radius) as usize
                })
                .map(|(_, a)| a)
                .max()
                .unwrap();
            assert_eq!(actual, expected);
        }
    }
}

#[test]
fn cff_pair_adjustment_and_negative_bearing() {
    assert_layout(
        PROBE,
        "A\nV",
        40.0,
        32.0,
        &[
            (2, 0.0, 24.0, (-2, 4, 24, 28)),
            (3, 20.0, 24.0, (22, 4, 20, 28)),
        ],
    );
}

fn ink(data: &[u8], text: &str, size: f32, alpha: u8, radius: u32) -> RgbaImage {
    let font = OverlayFont::try_from_vec(data.to_vec()).unwrap();
    render_text_to_buffer(
        text,
        &font,
        size,
        Rgba([193, 37, 99, alpha]),
        Some(Rgba([12, 45, 100, 96])),
        radius,
    )
    .unwrap()
}

#[test]
fn original_ink_coverage_and_padding() {
    for (data, text, size, w, h, sums) in [
        (INTER, "AV g", 32.0, 63, 30, [82030u64, 41917, 210711]),
        (
            INTER,
            "jA\u{10ffff}Bé",
            45.5,
            110,
            47,
            [312452, 158792, 636183],
        ),
        (PROBE, "AV", 40.0, 48, 32, [256488, 128742, 333245]),
        (PROBE, "A", 40.0, 28, 32, [171360, 86016, 225420]),
    ] {
        for ((alpha, radius), expected) in [(255, 0), (128, 0), (128, 2)].into_iter().zip(sums) {
            let b = ink(data, text, size, alpha, radius);
            let sum: u64 = b.pixels().map(|p| u64::from(p[3])).sum();
            let mut xy = (u32::MAX, u32::MAX, 0, 0);
            for (x, y, p) in b.enumerate_pixels() {
                if p[3] > 0 {
                    xy = (xy.0.min(x), xy.1.min(y), xy.2.max(x), xy.3.max(y));
                }
            }
            let dims = (w + radius * 2, h + radius * 2);
            println!(
                "{text:?} {alpha}/{radius}: {:?} {sum} {xy:?}",
                b.dimensions()
            );
            assert_eq!(b.dimensions(), dims);
            assert_eq!(xy, (2, 2, dims.0 - 3, dims.1 - 3));
            assert!(sum.abs_diff(expected) * 100 <= expected * 3);
        }
    }
}

#[test]
fn stroke_edge_and_translucent_fill_match() {
    let large = ink(PROBE, "A", 500.0, 255, 0);
    assert_eq!(large.dimensions(), (304, 354));
    assert_eq!(count_opaque_pixels(&large), 300 * 350);
    let b = ink(PROBE, "A", 40.0, 128, 2);
    assert_eq!(*b.get_pixel(1, 4), TRANSPARENT);
    assert_eq!(*b.get_pixel(2, 4), Rgba([12, 45, 100, 255]));
    assert_eq!(*b.get_pixel(6, 5), Rgba([102, 40, 99, 255]));
    assert_eq!(
        *ink(PROBE, "A", 40.0, 128, 0).get_pixel(6, 5),
        Rgba([193, 37, 99, 128])
    );
}
