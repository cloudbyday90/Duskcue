// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::UpdateError;
use crate::services::geoip::{GEOIP_DB_FILENAME, MAX_DATABASE_BYTES};
use flate2::bufread::GzDecoder;
use std::{io::Read, path::Component};

const MAX_INFLATED: u64 = 272 * 1024 * 1024;
const MAX_ENTRIES: usize = 64;

pub(super) fn extract_mmdb(bytes: &[u8]) -> Result<Vec<u8>, UpdateError> {
    extract(bytes, MAX_INFLATED, MAX_DATABASE_BYTES)
}

pub(super) fn extract(bytes: &[u8], inflated: u64, database: u64) -> Result<Vec<u8>, UpdateError> {
    let mut archive = tar::Archive::new(GzDecoder::new(bytes).take(inflated + 1));
    let entries = archive.entries().map_err(|_| UpdateError::Extract)?;
    let mut found = None;
    for (index, entry) in entries.raw(true).enumerate() {
        if index >= MAX_ENTRIES {
            return Err(UpdateError::Limit);
        }
        let mut entry = entry.map_err(|_| UpdateError::Extract)?;
        let kind = entry.header().entry_type();
        let path = entry.path().map_err(|_| UpdateError::Extract)?;
        if !path
            .components()
            .all(|part| matches!(part, Component::Normal(_)))
        {
            return Err(UpdateError::Extract);
        }
        if kind.is_dir() && entry.size() == 0 {
            continue;
        }
        if !kind.is_file() {
            return Err(UpdateError::Extract);
        }
        if path.extension().is_none_or(|ext| ext != "mmdb") {
            continue;
        }
        if path
            .file_name()
            .is_none_or(|name| name != GEOIP_DB_FILENAME)
            || found.is_some()
        {
            return Err(UpdateError::Extract);
        }
        if !(1..=database).contains(&entry.size()) {
            return Err(UpdateError::Limit);
        }
        let size = entry.size() as usize;
        let mut data = Vec::new();
        data.try_reserve_exact(size)
            .map_err(|_| UpdateError::Limit)?;
        data.resize(size, 0);
        entry
            .read_exact(&mut data)
            .map_err(|_| UpdateError::Extract)?;
        found = Some(data);
    }

    let mut decoder = archive.into_inner();
    let mut padding = 0;
    let mut tail = [0; 8192];
    loop {
        let count = decoder.read(&mut tail).map_err(|_| UpdateError::Extract)?;
        if decoder.limit() == 0 {
            return Err(UpdateError::Limit);
        }
        if count == 0 {
            break;
        }
        if tail[..count].iter().any(|&byte| byte != 0) {
            return Err(UpdateError::Extract);
        }
        padding += count;
    }
    if padding < 512 || !padding.is_multiple_of(512) || !decoder.into_inner().get_ref().is_empty() {
        return Err(UpdateError::Extract);
    }
    found.ok_or(UpdateError::NoMmdb)
}
