// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{Result, bounds, invalid};
use image::{ImageFormat, ImageReader};
use resvg::usvg::ImageKind;
use std::{io::Cursor, sync::Arc};

pub(super) fn raster(mime: &str, data: Arc<Vec<u8>>) -> Result<(ImageKind, usize)> {
    let format = image::guess_format(&data).map_err(|_| invalid("unknown image format"))?;
    let (width, height) = if format == ImageFormat::Gif {
        gif_size(&data)?
    } else {
        if !matches!(
            format,
            ImageFormat::Jpeg | ImageFormat::Png | ImageFormat::WebP
        ) {
            return Err(invalid("unsupported image format"));
        }
        let mut reader = ImageReader::with_format(Cursor::new(data.as_slice()), format);
        let mut limits = image::Limits::default();
        limits.max_image_width = Some(bounds::MAX_SIDE);
        limits.max_image_height = Some(bounds::MAX_SIDE);
        limits.max_alloc = Some((bounds::MAX_PIXELS * 4) as u64);
        reader.limits(limits);
        reader
            .into_dimensions()
            .map_err(|_| invalid("invalid raster dimensions"))?
    };
    let pixels = bounds::dimensions(width as f32, height as f32)?;
    let kind = match (format, mime) {
        (ImageFormat::Jpeg, "image/jpeg" | "image/jpg" | "text/plain") => ImageKind::JPEG(data),
        (ImageFormat::Png, "image/png" | "text/plain") => ImageKind::PNG(data),
        (ImageFormat::Gif, "image/gif" | "text/plain") => ImageKind::GIF(data),
        (ImageFormat::WebP, "image/webp" | "text/plain") => ImageKind::WEBP(data),
        _ => return Err(invalid("embedded image format mismatch")),
    };
    Ok((kind, pixels))
}

fn gif_size(data: &[u8]) -> Result<(u32, u32)> {
    let mut options = gif::DecodeOptions::new();
    options.check_frame_consistency(true);
    let mut decoder = options
        .read_info(data)
        .map_err(|_| invalid("invalid GIF"))?;
    let (width, height) = (u32::from(decoder.width()), u32::from(decoder.height()));
    let frame = decoder
        .next_frame_info()
        .ok()
        .flatten()
        .ok_or_else(|| invalid("invalid GIF frame"))?;
    bounds::dimensions(f32::from(frame.width), f32::from(frame.height))?;
    Ok((width, height))
}
