// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::*;
use ab_glyph::FontVec;
use std::{fs, path::PathBuf};

struct FontDirectory(PathBuf);

impl Drop for FontDirectory {
    fn drop(&mut self) {
        let removed = fs::remove_dir_all(&self.0);
        if !std::thread::panicking() {
            removed.expect("remove isolated font fixture");
        }
    }
}

fn scan_files(files: &[(&str, &[u8])]) -> FontRegistry {
    let dir = std::env::temp_dir().join(format!("duskcue-fonts-{}", uuid::Uuid::now_v7()));
    fs::create_dir(&dir).unwrap();
    let fixture = FontDirectory(dir);
    for (name, bytes) in files {
        fs::write(fixture.0.join(name), bytes).unwrap();
    }
    FontRegistry::scan_dir(&fixture.0)
}

#[test]
fn owned_font_round_trip_preserves_outlines_and_stroke() {
    let owned = FontVec::try_from_vec(INTER.to_vec()).unwrap();
    assert!(owned.as_slice() == INTER);
    let bytes = owned.into_vec();
    assert!(bytes == INTER);
    let original = FontArc::try_from_vec(bytes).unwrap();
    let font = original.clone();
    drop(original);

    let text = "A\u{10ffff}B";
    assert_eq!(font.glyph_id('\u{10ffff}'), GlyphId(0));
    let outlines = layout_glyphs(&font, 32.0, text);
    let visible: Vec<_> = outlines
        .iter()
        .map(|g| g.glyph().id)
        .filter(|id| *id != GlyphId(0))
        .collect();
    assert_eq!(visible, [font.glyph_id('A'), font.glyph_id('B')]);

    let fill = Rgba([255, 255, 255, 255]);
    let stroke = Rgba([0, 0, 0, 255]);
    let plain = render_text_to_buffer(text, &font, 32.0, fill, None, 0).unwrap();
    let outlined = render_text_to_buffer(text, &font, 32.0, fill, Some(stroke), 2).unwrap();
    assert!((1..=128).contains(&plain.width()));
    assert!((1..=64).contains(&plain.height()));
    assert!(plain.pixels().any(|p| *p == fill));
    assert_eq!(
        outlined.dimensions(),
        (plain.width() + 4, plain.height() + 4)
    );
    assert!(outlined.pixels().any(|p| *p == fill));
    assert!(outlined.pixels().any(|p| *p == stroke));
    assert!(count_opaque_pixels(&outlined) > count_opaque_pixels(&plain));
}

#[test]
fn scan_dir_skips_malformed_fonts_and_keeps_valid_family() {
    let truncated = &INTER[..12];
    assert!(FontVec::try_from_vec(truncated.to_vec()).is_err());
    let registry = scan_files(&[
        ("truncated.ttf", truncated),
        ("empty.otf", b""),
        ("invalid.ttc", b"not a collection"),
        ("Inter.ttf", INTER),
    ]);
    assert_eq!(registry.len(), 1);
    assert!(registry.resolve("truncated").is_none());
    let font = registry.resolve("INTER").unwrap();
    assert!(std::ptr::eq(registry.first().unwrap(), font));
    assert!(!layout_glyphs(font, 24.0, "A").is_empty());
}

#[test]
fn scan_dir_ignores_non_font_files() {
    let registry = scan_files(&[("readme.txt", INTER), ("image.png", INTER)]);
    assert!(registry.is_empty());
}
