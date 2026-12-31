// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use image::{ImageBuffer, Rgba, RgbaImage};

use super::{OverlayPipelineError, TRANSPARENT};
use mask::Coverage;

mod font;
mod layout;
mod mask;
mod pen;

pub use font::OverlayFont;
pub(super) use layout::layout_glyphs;
#[cfg(test)]
pub(super) use mask::dilate_mask;

type Result<T> = std::result::Result<T, OverlayPipelineError>;

fn invalid(reason: &str) -> OverlayPipelineError {
    OverlayPipelineError::Decode(reason.to_owned())
}

pub(super) fn check_dimensions(width: u32, height: u32) -> Result<()> {
    if width > 32768 || height > 32768 || u64::from(width) * u64::from(height) > 16_777_216 {
        return Err(invalid("text overlay exceeds pixel budget"));
    }
    Ok(())
}

pub(super) fn render_text_to_buffer(
    text: &str,
    font: &OverlayFont,
    size: f32,
    color: Rgba<u8>,
    stroke_color: Option<Rgba<u8>>,
    stroke_width: u32,
) -> Result<RgbaImage> {
    if stroke_width > 50 || !size.is_finite() {
        return Err(invalid("invalid text parameters"));
    }
    if size <= 0.0 {
        return Ok(ImageBuffer::from_pixel(1, 1, TRANSPARENT));
    }
    let glyphs = layout_glyphs(font, size, text)?;
    let Some(first) = glyphs.first() else {
        return Ok(ImageBuffer::from_pixel(1, 1, TRANSPARENT));
    };
    let pad = stroke_width as i32 + 2;
    let mut left = first.left;
    let mut top = first.top;
    let mut right = first.left;
    let mut bottom = first.top;
    let stroke = stroke_color.filter(|_| stroke_width > 0);
    let radius = if stroke.is_some() { stroke_width } else { 0 };
    let mut area = 0u64;
    for g in &glyphs {
        left = left.min(g.left);
        top = top.min(g.top);
        right = right.max(g.left + g.width as i32);
        bottom = bottom.max(g.top + g.height as i32);
        area += u64::from(g.width + 2 * radius) * u64::from(g.height + 2 * radius);
    }
    if area > 16_777_216 || area * u64::from(radius + 1) > 134_217_728 {
        return Err(invalid("glyph coverage budget exceeded"));
    }
    let width = (right - left + pad * 2) as u32;
    let height = (bottom - top + pad * 2) as u32;
    check_dimensions(width, height)?;
    let mut buf = ImageBuffer::from_pixel(width, height, TRANSPARENT);
    let mut fills = Vec::new();
    for glyph in glyphs {
        let coverage = Coverage::new(&glyph, left - pad, top - pad, radius)?;
        if let Some(sc) = stroke {
            coverage.stroke(&mut buf, sc, radius)?;
            fills.push(coverage);
        } else {
            coverage.fill(&mut buf, color);
        }
    }
    for coverage in fills {
        coverage.fill(&mut buf, color);
    }
    Ok(buf)
}

pub(super) fn backdrop_dimension(explicit: Option<u32>, ink: u32, padding: u32) -> Result<u32> {
    if let Some(value) = explicit {
        return Ok(value);
    }
    padding
        .checked_mul(2)
        .and_then(|p| ink.checked_add(p))
        .ok_or_else(|| invalid("text backdrop overflow"))
}
