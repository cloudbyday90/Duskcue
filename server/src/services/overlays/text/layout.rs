// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use skrifa::{
    DrawMemory, GlyphId, ScalerFont,
    raw::{TableProvider, tables::kern::SubtableKind},
};
use tiny_skia::Path;

use super::{OverlayFont, Result, invalid, pen::Outline};

pub(crate) struct Glyph {
    pub path: Path,
    pub left: i32,
    pub top: i32,
    pub width: u32,
    pub height: u32,
    #[cfg(test)]
    pub id: GlyphId,
    #[cfg(test)]
    pub position: (f32, f32),
    #[cfg(test)]
    pub advance: f32,
}

fn kerning(tables: &[SubtableKind<'_>], left: GlyphId, right: GlyphId) -> f32 {
    tables
        .iter()
        .find_map(|table| match table {
            SubtableKind::Format0(t) => t.kerning(left, right),
            SubtableKind::Format2(t) => t.kerning(left, right),
            SubtableKind::Format3(t) => t.kerning(left, right),
            _ => None,
        })
        .unwrap_or_default() as f32
}

pub(in crate::services::overlays) fn layout_glyphs(
    font: &OverlayFont,
    size: f32,
    text: &str,
) -> Result<Vec<Glyph>> {
    if !size.is_finite() || !(0.0..=500.0).contains(&size) || text.len() > 16384 {
        return Err(invalid("invalid overlay font size or text length"));
    }
    let face = &font.face;
    let scale = size / font.height;
    let baseline = font.ascent * scale;
    let map = face.charmap();
    let metrics = face.glyph_metrics();
    let scaler = ScalerFont::force_unhinted(face.clone(), None);
    let mut tables = Vec::new();
    if let Ok(kern) = face.tables().kern() {
        for (index, sub) in kern.subtables().enumerate() {
            if index >= 64 {
                return Err(invalid("too many kerning tables"));
            }
            let Some(sub) = sub.ok().filter(|s| s.is_horizontal() && !s.is_variable()) else {
                continue;
            };
            if let Ok(table) = sub.kind() {
                tables.push(table);
            }
        }
    }

    let mut result = Vec::new();
    let mut previous = None;
    let mut x = 0.0;
    let mut budget = 262144;
    for (index, c) in text.chars().filter(|c| !c.is_control()).enumerate() {
        if index >= 4096 {
            return Err(invalid("too many glyphs"));
        }
        let id = map.map_unicode(c).unwrap_or_default();
        if let Some(last) = previous {
            x += kerning(&tables, last, id) * scale;
        }
        let advance = metrics.h_advance(id) * scale;
        let start = x;
        x += advance;
        previous = Some(id);
        if !x.is_finite() || x.abs() > 1_000_000.0 {
            return Err(invalid("invalid glyph position"));
        }
        let Some(outline) = scaler.outline(id) else {
            continue;
        };
        if outline.required_memory_size() > 4 * 1024 * 1024 {
            return Err(invalid("glyph scratch limit exceeded"));
        }
        let mut pen = Outline::new(&mut budget);
        outline
            .draw(DrawMemory::Scratch, &mut pen)
            .map_err(|_| invalid("invalid glyph outline"))?;
        let Some(path) = pen.finish()? else { continue };
        let b = path.bounds();
        if b.width() <= 0.0 || b.height() <= 0.0 {
            continue;
        }
        let left = (b.left() * scale + start.fract()).floor();
        let top = (-b.bottom() * scale + baseline.fract()).floor();
        let width = (b.right() * scale + start.fract()).ceil() - left;
        let height = (-b.top() * scale + baseline.fract()).ceil() - top;
        if !(1.0..=4096.0).contains(&width) || !(1.0..=4096.0).contains(&height) {
            return Err(invalid("oversized glyph"));
        }
        let transform = tiny_skia::Transform::from_row(
            scale,
            0.0,
            0.0,
            -scale,
            start.fract() - left,
            baseline.fract() - top,
        );
        result.push(Glyph {
            path: path
                .transform(transform)
                .ok_or_else(|| invalid("invalid scaled path"))?,
            left: left as i32 + start.trunc() as i32,
            top: top as i32 + baseline.trunc() as i32,
            width: width as u32,
            height: height as u32,
            #[cfg(test)]
            id,
            #[cfg(test)]
            position: (start, baseline),
            #[cfg(test)]
            advance,
        });
    }
    Ok(result)
}
