// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::*;
use base64::{Engine, engine::general_purpose::STANDARD};
use std::io::{Cursor, Write};

fn svg(body: &str) -> String {
    format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="32" height="16">{body}</svg>"#
    )
}

fn render_body(body: &str) -> Result<RgbaImage> {
    render(svg(body).as_bytes(), 0, 0)
}

fn data_image(mime: &str, bytes: &[u8]) -> String {
    format!(
        r#"<image width="32" height="16" xlink:href="data:{mime};base64,{}"/>"#,
        STANDARD.encode(bytes)
    )
}

fn png(width: u32, height: u32) -> Vec<u8> {
    let mut data = Cursor::new(Vec::new());
    RgbaImage::from_pixel(width, height, Rgba([0, 255, 0, 255]))
        .write_to(&mut data, image::ImageFormat::Png)
        .unwrap();
    data.into_inner()
}

fn gzip(bytes: &[u8]) -> Vec<u8> {
    let mut writer = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
    writer.write_all(bytes).unwrap();
    writer.finish().unwrap()
}

struct Inter;

impl usvg::FontResolver for Inter {
    fn select_font(&self, _: &usvg::Font) -> Option<usvg::FontKey> {
        Some(usvg::FontKey(1))
    }

    fn select_fallback(
        &self,
        _: char,
        _: &usvg::Font,
        _: &[usvg::FontKey],
    ) -> Option<usvg::FontKey> {
        None
    }

    fn load(&self, key: usvg::FontKey) -> Option<usvg::FontData> {
        assert_eq!(key, usvg::FontKey(1));
        Some(usvg::FontData::new(
            include_bytes!("../../../../assets/fonts/Inter-Regular.ttf"),
            0,
        ))
    }
}

#[test]
fn explicit_font_shapes_visible_text() {
    let source = svg(r#"<text x="1" y="13" font-family="Inter" font-size="13">AVé</text>"#);
    let bytes = source.as_bytes();
    let empty = render(bytes, 0, 0).unwrap();
    assert!(empty.pixels().all(|p| p[3] == 0));
    let tree = input::parse(bytes, &Inter).unwrap();
    let image = rasterize(&tree, 0, 0).unwrap();
    assert!(image.pixels().filter(|p| p[3] > 100).count() > 30);
    assert!(
        image
            .enumerate_pixels()
            .any(|(x, _, p)| x > 18 && p[3] > 100)
    );
}

#[test]
fn scaling_clipping_and_alpha_are_preserved() {
    let source = svg(
        r##"<defs><clipPath id="slice"><rect width="8" height="8"/></clipPath></defs>
        <g transform="translate(12 4)" clip-path="url(#slice)">
        <rect fill="#ff0000" opacity=".5" width="20" height="10"/></g>"##,
    );
    for (width, height, expected) in [
        (0, 0, (32, 16)),
        (64, 0, (64, 32)),
        (0, 8, (16, 8)),
        (64, 16, (64, 16)),
    ] {
        let image = render(source.as_bytes(), width, height).unwrap();
        assert_eq!(image.dimensions(), expected);
        let center = image.get_pixel(expected.0 / 2, expected.1 / 2);
        assert_eq!(center[0], 255);
        assert!((127..=128).contains(&center[3]));
        for x in [expected.0 / 4, expected.0 * 3 / 4] {
            assert_eq!(*image.get_pixel(x, expected.1 / 2), Rgba([0; 4]));
        }
    }
}

#[test]
fn filter_and_pattern_pixels_are_visible() {
    let image = render_body(r##"<defs>
        <filter id="shift" filterUnits="userSpaceOnUse" x="0" y="0" width="32" height="16"><feOffset dx="12"/></filter>
        <pattern id="tile" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="2" height="4" fill="red"/></pattern>
        </defs><rect width="8" height="8" filter="url(#shift)" fill="blue"/>
        <rect y="8" width="32" height="8" fill="url(#tile)"/>"##).unwrap();
    assert_eq!(*image.get_pixel(4, 4), Rgba([0; 4]));
    assert_eq!(*image.get_pixel(16, 4), Rgba([0, 0, 255, 255]));
    assert_eq!(*image.get_pixel(8, 12), Rgba([255, 0, 0, 255]));
    assert_eq!(*image.get_pixel(11, 12), Rgba([0; 4]));
}

#[test]
fn embedded_rasters_and_nested_svg_render() {
    let bitmap = data_image("image/png", &png(4, 2));
    let nested = data_image("image/svg+xml", svg(&bitmap).as_bytes());
    for body in [bitmap, nested] {
        let image = render_body(&body).unwrap();
        assert_eq!(*image.get_pixel(16, 8), Rgba([0, 255, 0, 255]));
    }
    let rgb = image::RgbImage::from_pixel(4, 2, image::Rgb([0, 255, 0]));
    for (format, mime) in [
        (image::ImageFormat::Jpeg, "image/jpeg"),
        (image::ImageFormat::WebP, "image/webp"),
    ] {
        let mut bytes = Cursor::new(Vec::new());
        rgb.write_to(&mut bytes, format).unwrap();
        let image = render_body(&data_image(mime, bytes.get_ref())).unwrap();
        let pixel = image.get_pixel(16, 8);
        assert!(pixel[1] > 240 && pixel[3] == 255);
    }
    let mut gif = Vec::new();
    {
        let mut encoder = gif::Encoder::new(&mut gif, 4, 2, &[]).unwrap();
        encoder
            .write_frame(&gif::Frame::from_rgb(4, 2, rgb.as_raw()))
            .unwrap();
    }
    let image = render_body(&data_image("image/gif", &gif)).unwrap();
    assert_eq!(*image.get_pixel(16, 8), Rgba([0, 255, 0, 255]));
    gif[6..8].copy_from_slice(&4097u16.to_le_bytes());
    assert!(render_body(&data_image("image/gif", &gif)).is_err());
}

#[test]
fn external_images_never_resolve() {
    let path = std::env::temp_dir().join(format!("duskcue-overlay-{}.png", uuid::Uuid::now_v7()));
    std::fs::write(&path, png(4, 2)).unwrap();
    let mut outcomes = Vec::new();
    for href in [
        path.to_str().unwrap(),
        "https://invalid.invalid/image.png",
        "../missing.png",
    ] {
        let plain = format!(r#"<image width="32" height="16" xlink:href="{href}"/>"#);
        let filter = format!(
            r##"<defs><filter id="external"><feImage xlink:href="{href}"/></filter></defs>
            <rect width="32" height="16" fill="red" filter="url(#external)"/>"##
        );
        let nested = data_image("image/svg+xml", svg(&plain).as_bytes());
        for body in [plain, filter, nested] {
            outcomes.push(render_body(&body));
        }
    }
    std::fs::remove_file(path).unwrap();
    for result in outcomes {
        assert!(result.unwrap().pixels().all(|p| p[1] == 0));
    }
    let local = render_body(r##"<defs><rect id="box" width="32" height="16" fill="lime"/></defs><use xlink:href="#box"/>"##).unwrap();
    assert_eq!(*local.get_pixel(16, 8), Rgba([0, 255, 0, 255]));
}

#[test]
fn gzip_xml_and_file_limits_are_enforced() {
    let data = svg(r#"<rect width="32" height="16"/>"#);
    let mut compressed = gzip(data.as_bytes());
    assert_eq!(
        render(&compressed, 0, 0).unwrap(),
        render(data.as_bytes(), 0, 0).unwrap()
    );
    compressed.push(0);
    assert!(render(&compressed, 0, 0).is_err());
    let large = vec![b' '; input::MAX_BYTES + 1];
    let path = std::env::temp_dir().join(format!("duskcue-overlay-{}.svg", uuid::Uuid::now_v7()));
    std::fs::write(&path, &large).unwrap();
    let result = read_asset(&path, true);
    std::fs::remove_file(path).unwrap();
    assert_eq!(result.unwrap_err().kind(), std::io::ErrorKind::InvalidData);
    for bytes in [
        gzip(&large),
        large,
        vec![255],
        vec![31, 139, 0],
        b"<svg><g></svg>".to_vec(),
        format!(r#"<!DOCTYPE svg [<!ENTITY bad "example">]>{data}"#).into_bytes(),
    ] {
        assert!(matches!(
            render(&bytes, 0, 0),
            Err(OverlayPipelineError::SvgParse(_))
        ));
    }
    assert!(render_body(&"<rect/>".repeat(16_385)).is_err());
    let deep = format!("{}{}", "<g>".repeat(80), "</g>".repeat(80));
    assert!(render_body(&deep).is_err());
}

#[test]
fn raster_and_layer_budgets_reject_oversize() {
    let source = svg("");
    for (w, h) in [(u32::MAX, 0), (0, 4096), (4096, 4096), (4097, 1)] {
        assert!(render(source.as_bytes(), w, h).is_err());
    }
    let huge = source.replace("width=\"32\"", "width=\"4097\"");
    assert!(render(huge.as_bytes(), 1, 1).is_err());
    assert!(bounds::dimensions(f32::INFINITY, 1.0).is_err());
    assert!(bounds::dimensions(1.0, f32::NAN).is_err());
    assert_eq!(
        bounds::dimensions(4096.0, 2048.0).unwrap(),
        bounds::MAX_PIXELS
    );
    assert!(render_body(&data_image("image/png", &png(4097, 1))).is_err());
    assert!(render_body(&data_image("image/jpeg", &png(1, 1))).is_err());
    assert!(render_body(r##"<defs><pattern id="p" patternUnits="userSpaceOnUse" width="200" height="8" patternTransform="scale(32)"><rect width="1" height="1"/></pattern></defs><rect width="32" height="16" fill="url(#p)"/>"##).is_err());
    assert!(render_body(r##"<defs><filter id="b" width="30000%" height="30000%"><feOffset dx="2"/></filter></defs><rect width="32" height="16" filter="url(#b)"/>"##).is_err());
}

#[test]
fn nested_documents_share_limits() {
    let full = data_image("image/png", &png(1024, 1024));
    assert!(render_body(&full.repeat(9)).is_err());
    let one = data_image("image/png", &png(2, 1));
    let nested = data_image("image/svg+xml", svg(&one.repeat(16)).as_bytes());
    assert!(render_body(&nested.repeat(2)).is_err());
    let twice = data_image("image/svg+xml", svg(&nested).as_bytes());
    assert!(render_body(&twice).is_ok());
    let thrice = data_image("image/svg+xml", &gzip(svg(&twice).as_bytes()));
    assert!(render_body(&thrice).is_err());
}
