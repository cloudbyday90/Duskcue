// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::OverlayPipelineError;
use image::{ImageBuffer, Rgba, RgbaImage};
use resvg::{tiny_skia, usvg};

mod bounds;
mod images;
mod input;

pub(crate) use input::read_asset;

type Result<T> = std::result::Result<T, OverlayPipelineError>;

fn invalid(reason: &str) -> OverlayPipelineError {
    OverlayPipelineError::SvgParse(reason.to_owned())
}

pub(super) fn render(bytes: &[u8], width: u32, height: u32) -> Result<RgbaImage> {
    let tree = input::parse(bytes, usvg::Resolvers::default().font)?;
    rasterize(&tree, width, height)
}

fn rasterize(tree: &usvg::Tree, width: u32, height: u32) -> Result<RgbaImage> {
    let (w, h, transform) = bounds::canvas(tree, width, height)?;
    let mut pixmap =
        tiny_skia::Pixmap::new(w, h).ok_or_else(|| invalid("failed to allocate SVG output"))?;
    resvg::render(tree, transform, &mut pixmap.as_mut());
    Ok(pixmap_to_rgba(&pixmap))
}

pub(super) fn pixmap_to_rgba(pixmap: &resvg::tiny_skia::Pixmap) -> RgbaImage {
    let w = pixmap.width();
    let h = pixmap.height();
    let data = pixmap.data();
    let mut buf = ImageBuffer::new(w, h);
    for y in 0..h {
        for x in 0..w {
            let idx = ((y * w + x) * 4) as usize;
            let (r, g, b, a) = if idx + 3 < data.len() {
                let pa = data[idx + 3];
                if pa == 0 {
                    (0u8, 0u8, 0u8, 0u8)
                } else {
                    let pf = pa as u32;
                    let r = (data[idx] as u32 * 255 / pf).min(255) as u8;
                    let g = (data[idx + 1] as u32 * 255 / pf).min(255) as u8;
                    let b = (data[idx + 2] as u32 * 255 / pf).min(255) as u8;
                    (r, g, b, pa)
                }
            } else {
                (0, 0, 0, 0)
            };
            buf.put_pixel(x, y, Rgba([r, g, b, a]));
        }
    }
    buf
}

#[cfg(test)]
mod tests;
