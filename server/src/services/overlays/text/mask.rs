// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use std::collections::VecDeque;

use image::{Rgba, RgbaImage};
use tiny_skia::{FillRule, Mask, Transform};

use super::super::blend_pixel;
use super::{Result, invalid, layout::Glyph};

pub(super) struct Coverage {
    x: u32,
    y: u32,
    mask: Mask,
}

impl Coverage {
    pub fn new(glyph: &Glyph, left: i32, top: i32, radius: u32) -> Result<Self> {
        let mut mask = Mask::new(glyph.width + 2 * radius, glyph.height + 2 * radius)
            .ok_or_else(|| invalid("invalid mask size"))?;
        if glyph.width <= 128 && glyph.height <= 128 {
            sample_small_glyph(&mut mask, glyph, radius as usize)?;
        } else {
            mask.fill_path(
                &glyph.path,
                FillRule::Winding,
                true,
                Transform::from_translate(radius as f32, radius as f32),
            );
        }
        Ok(Self {
            x: (glyph.left - left) as u32 - radius,
            y: (glyph.top - top) as u32 - radius,
            mask,
        })
    }

    pub fn fill(&self, image: &mut RgbaImage, color: Rgba<u8>) {
        self.paint(image, &self.mask, color, false);
    }

    pub fn stroke(&self, image: &mut RgbaImage, color: Rgba<u8>, radius: u32) -> Result<()> {
        let expanded = dilate_mask(&self.mask, radius)?;
        self.paint(image, &expanded, color, true);
        Ok(())
    }

    fn paint(&self, image: &mut RgbaImage, mask: &Mask, color: Rgba<u8>, stroke: bool) {
        for (y, row) in mask.data().chunks_exact(mask.width() as usize).enumerate() {
            let y = self.y + y as u32;
            for (x, &coverage) in row.iter().enumerate() {
                let x = self.x + x as u32;
                if coverage == 0 || (stroke && image.get_pixel(x, y)[3] != 0) {
                    continue;
                }
                let mut pixel = color;
                pixel[3] = if stroke {
                    coverage
                } else {
                    ((u16::from(coverage) * u16::from(color[3]) + 127) / 255) as u8
                };
                blend_pixel(image, x, y, pixel);
            }
        }
    }
}

fn sample_small_glyph(mask: &mut Mask, glyph: &Glyph, pad: usize) -> Result<()> {
    let mut samples = Mask::new(glyph.width * 4, glyph.height * 4)
        .ok_or_else(|| invalid("invalid sample size"))?;
    samples.fill_path(
        &glyph.path,
        FillRule::Winding,
        true,
        Transform::from_scale(4.0, 4.0),
    );
    let stride = samples.width() as usize;
    let width = mask.width() as usize;
    for (y, rows) in samples.data().chunks_exact(4 * stride).enumerate() {
        for x in 0..glyph.width as usize {
            let sum: u16 = rows
                .chunks_exact(stride)
                .flat_map(|row| &row[4 * x..4 * x + 4])
                .map(|&a| u16::from(a))
                .sum();
            mask.data_mut()[(y + pad) * width + x + pad] = ((sum + 8) / 16) as u8;
        }
    }
    Ok(())
}

pub(in crate::services::overlays) fn dilate_mask(mask: &Mask, radius: u32) -> Result<Mask> {
    let mut out =
        Mask::new(mask.width(), mask.height()).ok_or_else(|| invalid("invalid stroke size"))?;
    let width = mask.width() as usize;
    let height = mask.height() as usize;
    let mut window = VecDeque::<usize>::with_capacity((radius * 2 + 1) as usize);
    for dy in 0..=radius {
        let half = (radius * radius - dy * dy).isqrt() as usize;
        let dy = dy as usize;
        for (y, row) in mask.data().chunks_exact(width).enumerate() {
            window.clear();
            let mut next = 0;
            for x in 0..width {
                while window.front().is_some_and(|&i| i + half < x) {
                    window.pop_front();
                }
                while next <= x + half && next < width {
                    while window.back().is_some_and(|&i| row[i] <= row[next]) {
                        window.pop_back();
                    }
                    window.push_back(next);
                    next += 1;
                }
                let value = row[window[0]];
                if value == 0 {
                    continue;
                }
                if y >= dy {
                    let above = &mut out.data_mut()[(y - dy) * width + x];
                    *above = (*above).max(value);
                }
                if dy > 0 && y + dy < height {
                    let below = &mut out.data_mut()[(y + dy) * width + x];
                    *below = (*below).max(value);
                }
            }
        }
    }
    Ok(out)
}
