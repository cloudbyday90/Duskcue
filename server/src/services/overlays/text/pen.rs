// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use skrifa::PathSink;
use tiny_skia::{Path, PathBuilder};

use super::{Result, invalid};

pub(super) struct Outline<'a> {
    builder: PathBuilder,
    remaining: &'a mut usize,
    failed: bool,
}

impl<'a> Outline<'a> {
    pub fn new(remaining: &'a mut usize) -> Self {
        Self {
            builder: PathBuilder::new(),
            remaining,
            failed: false,
        }
    }

    fn accept(&mut self, coords: &[f32]) -> bool {
        if self.failed || *self.remaining == 0 || !coords.iter().all(|n| n.abs() <= 65536.0) {
            self.failed = true;
            return false;
        }
        *self.remaining -= 1;
        true
    }

    pub fn finish(self) -> Result<Option<Path>> {
        if self.failed {
            return Err(invalid("invalid or oversized outline"));
        }
        Ok(self.builder.finish())
    }
}

impl PathSink for Outline<'_> {
    fn move_to(&mut self, x: f32, y: f32) {
        if self.accept(&[x, y]) {
            self.builder.move_to(x, y);
        }
    }
    fn line_to(&mut self, x: f32, y: f32) {
        if self.accept(&[x, y]) {
            self.builder.line_to(x, y);
        }
    }
    fn quad_to(&mut self, cx: f32, cy: f32, x: f32, y: f32) {
        if self.accept(&[cx, cy, x, y]) {
            self.builder.quad_to(cx, cy, x, y);
        }
    }
    fn curve_to(&mut self, a: f32, b: f32, c: f32, d: f32, x: f32, y: f32) {
        if self.accept(&[a, b, c, d, x, y]) {
            self.builder.cubic_to(a, b, c, d, x, y);
        }
    }
    fn close(&mut self) {
        if self.accept(&[]) {
            self.builder.close();
        }
    }
}
