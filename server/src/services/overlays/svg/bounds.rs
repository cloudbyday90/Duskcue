// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{Result, invalid};
use resvg::usvg::{Group, Node, Paint, Transform, Tree};

pub(super) const MAX_SIDE: u32 = 4096;
pub(super) const MAX_PIXELS: usize = 8 * 1024 * 1024;
pub(super) const MAX_DEPTH: u32 = 64;

pub(super) fn dimensions(width: f32, height: f32) -> Result<usize> {
    if ![width, height]
        .iter()
        .all(|&n| n > 0.0 && n <= MAX_SIDE as f32)
    {
        return Err(invalid("SVG dimensions out of bounds"));
    }
    let pixels = width.ceil() as usize * height.ceil() as usize;
    if pixels > MAX_PIXELS {
        return Err(invalid("SVG pixel limit exceeded"));
    }
    Ok(pixels)
}

pub(super) fn canvas(tree: &Tree, width: u32, height: u32) -> Result<(u32, u32, Transform)> {
    let (w, h) = (tree.size().width(), tree.size().height());
    let (out_w, out_h) = match (width, height) {
        (0, 0) => (w, h),
        (0, y) => (w * (y as f32 / h), y as f32),
        (x, 0) => (x as f32, h * (x as f32 / w)),
        (x, y) => (x as f32, y as f32),
    };
    let (out_w, out_h) = (out_w.round().max(1.0), out_h.round().max(1.0));
    dimensions(out_w, out_h)?;
    let transform = Transform::from_scale(out_w / w, out_h / h);
    let mut budget = Work {
        nodes: 32_768,
        pixels: 4 * MAX_PIXELS,
    };
    budget.group(tree.root(), transform, 0)?;
    Ok((out_w as u32, out_h as u32, transform))
}

struct Work {
    nodes: usize,
    pixels: usize,
}

impl Work {
    fn surface(&mut self, width: f32, height: f32, copies: usize) -> Result<()> {
        let cost = dimensions(width, height)?;
        self.pixels = cost
            .checked_mul(copies)
            .and_then(|n| self.pixels.checked_sub(n))
            .ok_or_else(|| invalid("SVG layer budget exceeded"))?;
        Ok(())
    }

    fn layer(&mut self, group: &Group, transform: Transform) -> Result<Transform> {
        if !group.should_isolate() {
            return Ok(transform);
        }
        let Some(bbox) = group.layer_bounding_box() else {
            return Ok(transform);
        };
        if group.filters().is_empty() {
            let rect = bbox
                .transform(transform)
                .ok_or_else(|| invalid("invalid SVG layer"))?;
            self.surface(rect.width(), rect.height(), 1)?;
            return Ok(transform);
        }
        let sx = transform.sx.hypot(transform.ky);
        let sy = transform.kx.hypot(transform.sy);
        let filters: usize = group.filters().iter().map(|f| f.nodes().len()).sum();
        self.surface(bbox.width() * sx, bbox.height() * sy, 1 + filters)?;
        Ok(Transform::from_scale(sx, sy))
    }

    fn tiles(&mut self, path: &resvg::usvg::Path, transform: Transform, depth: u32) -> Result<()> {
        let fill = path.fill().map(|f| f.paint());
        let stroke = path.stroke().map(|s| s.paint());
        for paint in [fill, stroke].into_iter().flatten() {
            if let Paint::Pattern(pattern) = paint {
                let (sx, sy) = transform.pre_concat(pattern.transform()).get_scale();
                let rect = pattern.rect();
                let width = (rect.width() * sx).round();
                let height = (rect.height() * sy).round();
                self.surface(width, height, 1)?;
                let tile = Transform::from_scale(width / rect.width(), height / rect.height());
                self.group(pattern.root(), tile, depth + 1)?;
            }
        }
        Ok(())
    }

    fn group(&mut self, group: &Group, parent: Transform, depth: u32) -> Result<()> {
        let transform = parent.pre_concat(group.transform());
        if depth > MAX_DEPTH || !transform.is_valid() {
            return Err(invalid("SVG transform or nesting out of bounds"));
        }
        self.nodes = self
            .nodes
            .checked_sub(group.children().len())
            .ok_or_else(|| invalid("SVG expanded node limit exceeded"))?;
        let transform = self.layer(group, transform)?;
        for node in group.children() {
            let parent = match node {
                Node::Group(child) => {
                    self.group(child, transform, depth + 1)?;
                    transform.pre_concat(child.transform())
                }
                Node::Path(path) => {
                    self.tiles(path, transform, depth)?;
                    continue;
                }
                Node::Image(_) | Node::Text(_) => transform,
            };
            let mut result = Ok(());
            node.subroots(|root| {
                if result.is_ok() {
                    result = self.group(root, parent, depth + 1);
                }
            });
            result?;
        }
        Ok(())
    }
}
