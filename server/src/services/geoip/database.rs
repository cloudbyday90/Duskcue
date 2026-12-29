// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use super::{GEOIP_DB_FILENAME, GeoIpError, GeoIpService};
use maxminddb::Reader;
use std::{
    fs::{self, File},
    io::{Read, Seek, Write},
    path::{Path, PathBuf},
    sync::Arc,
};
use tokio::sync::OwnedSemaphorePermit;
use uuid::Uuid;

pub(crate) const MAX_DATABASE_BYTES: u64 = 256 * 1024 * 1024;

type CityReader = Reader<Vec<u8>>;

pub(super) fn open(path: &Path) -> Result<CityReader, GeoIpError> {
    let file = File::open(path).map_err(|source| GeoIpError::OpenFailed {
        path: path.to_owned(),
        source: source.into(),
    })?;
    verified(file, path)
}

fn verified(mut file: File, path: &Path) -> Result<CityReader, GeoIpError> {
    let metadata = file.metadata()?;
    if !metadata.is_file() || !(1..=MAX_DATABASE_BYTES).contains(&metadata.len()) {
        return Err(GeoIpError::InvalidDatabase);
    }
    let size = metadata.len() as usize;
    let mut data = Vec::new();
    data.try_reserve_exact(size)
        .map_err(|_| GeoIpError::InvalidDatabase)?;
    data.resize(size, 0);
    file.read_exact(&mut data)?;
    if file.read(&mut [0])? != 0 {
        return Err(GeoIpError::InvalidDatabase);
    }
    let invalid = |source| GeoIpError::OpenFailed {
        path: path.to_owned(),
        source,
    };
    let reader = Reader::from_source(data).map_err(invalid)?;
    if !matches!(
        reader.metadata().database_type.as_str(),
        "GeoLite2-City" | "GeoIP2-City"
    ) {
        return Err(GeoIpError::InvalidDatabase);
    }
    reader.verify().map_err(invalid)?;
    Ok(reader)
}

pub(crate) struct Update {
    service: Arc<GeoIpService>,
    _permit: OwnedSemaphorePermit,
}

impl GeoIpService {
    pub(crate) fn begin_update(self: &Arc<Self>) -> Result<Update, GeoIpError> {
        if self.db_path.parent().is_none() {
            return Err(GeoIpError::InvalidDatabase);
        }
        Ok(Update {
            service: Arc::clone(self),
            _permit: self
                .writer
                .clone()
                .try_acquire_owned()
                .map_err(|_| GeoIpError::Busy)?,
        })
    }
}

struct StagedFile(Option<PathBuf>);

impl Drop for StagedFile {
    fn drop(&mut self) {
        if let Some(path) = self.0.take()
            && let Err(error) = fs::remove_file(path)
            && error.kind() != std::io::ErrorKind::NotFound
        {
            tracing::warn!(kind = ?error.kind(), "Failed to remove staged GeoIP database");
        }
    }
}

pub(crate) struct Prepared {
    file: StagedFile,
    reader: Arc<Option<CityReader>>,
    update: Update,
}

impl Update {
    pub(crate) fn prepare(self, data: Vec<u8>) -> Result<Prepared, GeoIpError> {
        if !(1..=MAX_DATABASE_BYTES).contains(&(data.len() as u64)) {
            return Err(GeoIpError::InvalidDatabase);
        }
        let dir = self
            .service
            .db_path
            .parent()
            .ok_or(GeoIpError::InvalidDatabase)?;
        fs::create_dir_all(dir)?;
        let path = dir.join(format!(".{GEOIP_DB_FILENAME}.{}.tmp", Uuid::now_v7()));
        let mut options = File::options();
        options.create_new(true).read(true).write(true);
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            options.mode(0o600);
        }
        let handle = options.open(&path)?;
        let staged = StagedFile(Some(path.clone()));
        let mut file = handle;
        file.write_all(&data)?;
        drop(data);
        file.sync_all()?;
        file.rewind()?;
        let reader = verified(file, &path)?;
        Ok(Prepared {
            file: staged,
            reader: Arc::new(Some(reader)),
            update: self,
        })
    }
}

impl Prepared {
    pub(crate) fn publish(mut self) -> Result<(), GeoIpError> {
        let service = &self.update.service;
        let path = self.file.0.as_ref().ok_or(GeoIpError::InvalidDatabase)?;
        fs::rename(path, &service.db_path)?;
        service.reader.store(self.reader);
        self.file.0 = None;
        Ok(())
    }
}
