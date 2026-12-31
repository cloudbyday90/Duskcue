// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use std::{fmt, fs::File, io::Read, path::Path};

use skrifa::{
    Font,
    raw::{TableProvider, tables::os2::SelectionFlags},
};

use super::{Result, invalid};

const MAX_FONT_BYTES: usize = 32 * 1024 * 1024;

#[derive(Clone)]
pub struct OverlayFont {
    pub(in crate::services::overlays) face: Font,
    pub(super) ascent: f32,
    pub(super) height: f32,
}

impl fmt::Debug for OverlayFont {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("OverlayFont")
            .field("glyphs", &self.face.num_glyphs())
            .finish_non_exhaustive()
    }
}

impl OverlayFont {
    pub(in crate::services::overlays) fn read(path: &Path) -> Result<Self> {
        let file = File::open(path)?;
        if file.metadata()?.len() > MAX_FONT_BYTES as u64 {
            return Err(invalid("font exceeds byte limit"));
        }
        let mut data = Vec::new();
        file.take((MAX_FONT_BYTES + 1) as u64)
            .read_to_end(&mut data)?;
        Self::try_from_vec(data)
    }

    pub fn try_from_vec(bytes: Vec<u8>) -> Result<Self> {
        if bytes.len() > MAX_FONT_BYTES {
            return Err(invalid("font exceeds byte limit"));
        }
        let face = Font::new(bytes, 0).ok_or_else(|| invalid("invalid font"))?;
        let tables = face.tables();
        let head = tables.head().map_err(|_| invalid("missing font header"))?;
        let hhea = tables
            .hhea()
            .map_err(|_| invalid("missing horizontal metrics"))?;
        if !(16..=16384).contains(&head.units_per_em())
            || face.num_glyphs() == 0
            || tables.hmtx().is_err()
            || tables.cmap().is_err()
        {
            return Err(invalid("invalid font tables"));
        }
        let mut ascent = f32::from(hhea.ascender().to_i16());
        let mut descent = f32::from(hhea.descender().to_i16());
        if let Ok(os) = tables.os2() {
            let use_typo = os.fs_selection().contains(SelectionFlags::USE_TYPO_METRICS);
            let top = f32::from(os.s_typo_ascender());
            let bottom = f32::from(os.s_typo_descender());
            if use_typo {
                ascent = top;
                descent = bottom;
            } else {
                if ascent == 0.0 {
                    ascent = if top == 0.0 {
                        f32::from(os.us_win_ascent())
                    } else {
                        top
                    };
                }
                if descent == 0.0 {
                    descent = if bottom == 0.0 {
                        -f32::from(os.us_win_descent())
                    } else {
                        bottom
                    };
                }
            }
        }
        let height = ascent - descent;
        if height <= 0.0 {
            return Err(invalid("invalid line height"));
        }
        Ok(Self {
            face,
            ascent,
            height,
        })
    }
}
