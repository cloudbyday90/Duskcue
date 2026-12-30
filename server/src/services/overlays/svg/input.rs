// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{Result, bounds, images, invalid};
use flate2::bufread::GzDecoder;
use resvg::usvg::{self, roxmltree};
use std::{
    borrow::Cow,
    fs::{self, File},
    io::{self, Read},
    path::Path,
    sync::atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed},
};

pub(super) const MAX_BYTES: usize = 4 * 1024 * 1024;
const MAX_NODES: usize = 16_384;
const MAX_IMAGES: usize = 32;
const MAX_NESTING: u8 = 2;

pub(crate) fn read_asset(path: &Path, svg: bool) -> io::Result<Vec<u8>> {
    if !svg {
        return fs::read(path);
    }
    read_bounded(File::open(path)?, MAX_BYTES)
}

fn read_bounded(reader: impl Read, limit: usize) -> io::Result<Vec<u8>> {
    let mut bytes = Vec::new();
    reader.take(limit as u64 + 1).read_to_end(&mut bytes)?;
    if bytes.len() > limit {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "SVG byte limit exceeded",
        ));
    }
    Ok(bytes)
}

fn xml_bytes(input: &[u8], limit: usize) -> Result<Cow<'_, [u8]>> {
    if input.len() > MAX_BYTES {
        return Err(invalid("SVG byte limit exceeded"));
    }
    if input.starts_with(&[0x1f, 0x8b]) {
        let mut decoder = GzDecoder::new(input);
        let xml = read_bounded(&mut decoder, limit)
            .map_err(|_| invalid("invalid or oversized SVG gzip"))?;
        if !decoder.into_inner().is_empty() {
            return Err(invalid("unexpected data after SVG gzip"));
        }
        Ok(Cow::Owned(xml))
    } else {
        Ok(Cow::Borrowed(input))
    }
}

struct Budget {
    xml: AtomicUsize,
    nodes: AtomicUsize,
    images: AtomicUsize,
    pixels: AtomicUsize,
    rejected: AtomicBool,
}

fn charge(remaining: &AtomicUsize, n: usize) -> Result<()> {
    remaining
        .try_update(Relaxed, Relaxed, |left| left.checked_sub(n))
        .map(|_| ())
        .map_err(|_| invalid("SVG input budget exceeded"))
}

pub(super) fn parse(bytes: &[u8], font: &dyn usvg::FontResolver) -> Result<usvg::Tree> {
    Budget {
        xml: AtomicUsize::new(MAX_BYTES),
        nodes: AtomicUsize::new(MAX_NODES),
        images: AtomicUsize::new(MAX_IMAGES),
        pixels: AtomicUsize::new(bounds::MAX_PIXELS),
        rejected: AtomicBool::new(false),
    }
    .document(bytes, font, 0)
}

impl Budget {
    fn document(
        &self,
        input: &[u8],
        font: &dyn usvg::FontResolver,
        depth: u8,
    ) -> Result<usvg::Tree> {
        let bytes = xml_bytes(input, self.xml.load(Relaxed))?;
        charge(&self.xml, bytes.len())?;
        let text = std::str::from_utf8(&bytes).map_err(|_| invalid("invalid SVG encoding"))?;
        let options = roxmltree::ParsingOptions {
            allow_dtd: false,
            nodes_limit: self.nodes.load(Relaxed) as u32,
            ..Default::default()
        };
        let doc = roxmltree::Document::parse_with_options(text, options)
            .map_err(|_| invalid("invalid or oversized SVG document"))?;
        charge(&self.nodes, doc.descendants().count())?;
        let resolvers = usvg::Resolvers {
            font,
            image_href: usvg::ImageHrefResolver {
                resolve_string: Box::new(|_, _, _| None),
                resolve_data: Box::new(|mime, data, _, _| {
                    if self.rejected.load(Relaxed) {
                        return None;
                    }
                    match self.embedded(mime, data, font, depth) {
                        Ok(kind) => Some(kind),
                        Err(_) => {
                            self.rejected.store(true, Relaxed);
                            None
                        }
                    }
                }),
            },
        };
        let options = usvg::Options {
            max_depth: bounds::MAX_DEPTH,
            ..Default::default()
        };
        let tree = usvg::Tree::from_xmltree(&doc, &options, &resolvers)
            .map_err(|_| invalid("invalid SVG structure"))?;
        if self.rejected.load(Relaxed) {
            return Err(invalid("invalid or oversized embedded image"));
        }
        bounds::dimensions(tree.size().width(), tree.size().height())?;
        Ok(tree)
    }

    fn embedded(
        &self,
        mime: &str,
        data: std::sync::Arc<Vec<u8>>,
        font: &dyn usvg::FontResolver,
        depth: u8,
    ) -> Result<usvg::ImageKind> {
        charge(&self.images, 1)?;
        if mime == "image/svg+xml" || (mime == "text/plain" && image::guess_format(&data).is_err())
        {
            if depth >= MAX_NESTING {
                return Err(invalid("nested SVG limit exceeded"));
            }
            return self
                .document(&data, font, depth + 1)
                .map(usvg::ImageKind::SVG);
        }
        let (kind, pixels) = images::raster(mime, data)?;
        charge(&self.pixels, pixels)?;
        Ok(kind)
    }
}
