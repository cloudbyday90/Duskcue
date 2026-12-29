// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program. If not, see <https://www.gnu.org/licenses/>.

mod archive;
mod download;

#[cfg(test)]
mod tests;

use crate::{services::geoip::GeoIpError, state::AppState};
use thiserror::Error;
use uuid::Uuid;

#[derive(Debug, Error)]
enum UpdateError {
    #[error("GeoIP download failed")]
    Download,
    #[error("GeoIP download returned HTTP {0}")]
    HttpStatus(reqwest::StatusCode),
    #[error("GeoIP update exceeds resource limits")]
    Limit,
    #[error("invalid GeoIP archive")]
    Extract,
    #[error("archive does not contain the City database")]
    NoMmdb,
    #[error("GeoIP preparation failed")]
    Preparation,
    #[error(transparent)]
    Database(#[from] GeoIpError),
}

pub async fn run_geoip_update(state: &AppState, task_id: Uuid, _config: serde_json::Value) {
    tracing::info!(task_id = %task_id, "Starting GeoIP database update task");

    let license_key = match state.bootstrap.geoip_license_key.as_deref() {
        Some(k) if !k.is_empty() => k,
        _ => {
            tracing::info!(
                task_id = %task_id,
                "No GeoIP license key configured — skipping database update \
                 (set DUSKCUE_GEOIP_LICENSE_KEY or geoip_license_key in config.toml to enable)"
            );
            return;
        }
    };

    match download_and_replace(state, license_key).await {
        Ok(()) => tracing::info!(task_id = %task_id, "GeoIP database replaced and loaded"),
        Err(error) => tracing::warn!(
            task_id = %task_id,
            error = %error,
            "GeoIP update failed, preserving the current database"
        ),
    }
}

async fn download_and_replace(state: &AppState, license_key: &str) -> Result<(), UpdateError> {
    let update = state.geoip.begin_update()?;
    let archive = download::fetch(license_key).await?;
    let prepared = tokio::task::spawn_blocking(move || {
        let data = archive::extract_mmdb(&archive)?;
        drop(archive);
        update.prepare(data).map_err(UpdateError::from)
    })
    .await
    .map_err(|_| UpdateError::Preparation)??;
    prepared.publish()?;
    Ok(())
}
