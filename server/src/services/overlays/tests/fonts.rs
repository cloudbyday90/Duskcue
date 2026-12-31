// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::*;
use skrifa::{GlyphId, font::Source};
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
    let original = OverlayFont::try_from_vec(INTER.to_vec()).unwrap();
    let Source::Blob(bytes) = original.face.source() else {
        panic!("expected owned data")
    };
    assert!(bytes.as_ref() == INTER);
    let font = original.clone();
    drop(original);

    let map = font.face.charmap();
    let glyph_id = |c: char| map.map_unicode(c).unwrap_or_default();
    let text = "A\u{10ffff}B";
    assert_eq!(glyph_id('\u{10ffff}'), GlyphId::default());
    let outlines = layout_glyphs(&font, 32.0, text).unwrap();
    let visible: Vec<_> = outlines
        .iter()
        .map(|g| g.id)
        .filter(|id| *id != GlyphId::default())
        .collect();
    assert_eq!(visible, [glyph_id('A'), glyph_id('B')]);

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
    assert!(OverlayFont::try_from_vec(truncated.to_vec()).is_err());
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
    assert!(!layout_glyphs(font, 24.0, "A").unwrap().is_empty());
}

#[test]
fn scan_dir_ignores_non_font_files() {
    let registry = scan_files(&[("readme.txt", INTER), ("image.png", INTER)]);
    assert!(registry.is_empty());
}

#[test]
fn otf_and_collection_use_the_first_owned_face() {
    let otf = include_bytes!("probe.otf");
    let mut collection = b"ttcf\x00\x01\x00\x00\x00\x00\x00\x01\x00\x00\x00\x10".to_vec();
    collection.extend_from_slice(otf);
    for i in 0..usize::from(u16::from_be_bytes([otf[4], otf[5]])) {
        let at = 16 + 12 + i * 16 + 8;
        let offset = u32::from_be_bytes(collection[at..at + 4].try_into().unwrap());
        collection[at..at + 4].copy_from_slice(&(offset + 16).to_be_bytes());
    }
    let r = scan_files(&[
        ("probe.OTF", otf),
        ("set.TTC", &collection),
        ("bad.ttc", &collection[..16]),
    ]);
    assert_eq!(r.len(), 2);
    for key in ["probe", "set"] {
        let font = r.resolve(key).unwrap();
        let glyphs = layout_glyphs(font, 40.0, "AV").unwrap();
        assert_eq!(glyphs.len(), 2);
        assert_eq!(glyphs[1].position, (20.0, 32.0));
    }
}
