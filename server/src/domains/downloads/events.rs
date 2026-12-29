// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use crate::extractors::AuthenticatedUser;
use serde_json::{Value, json};
use sqlx::PgPool;
use uuid::Uuid;

pub(crate) struct DownloadEvent<'a> {
    pub user_id: Option<Uuid>,
    pub user_session_id: Option<Uuid>,
    pub download_job_id: Option<Uuid>,
    pub download_package_id: Option<Uuid>,
    pub media_item_id: Option<Uuid>,
    pub device_identifier: Option<&'a str>,
    pub event_type: &'a str,
    pub reason: Option<&'a str>,
    pub details: Value,
}

pub(super) struct PackageEvent<'a> {
    pub job_id: Option<Uuid>,
    pub package_id: Uuid,
    pub media_item_id: Option<Uuid>,
    pub device_identifier: &'a str,
    pub event_type: &'a str,
    pub reason: Option<&'a str>,
}

impl PackageEvent<'_> {
    pub(super) async fn record(self, pool: &PgPool, user: &AuthenticatedUser) -> sqlx::Result<()> {
        DownloadEvent {
            user_id: Some(user.user_id),
            user_session_id: Some(user.session_id),
            download_job_id: self.job_id,
            download_package_id: Some(self.package_id),
            media_item_id: self.media_item_id,
            device_identifier: Some(self.device_identifier),
            event_type: self.event_type,
            reason: self.reason,
            details: json!({"source": "downloads_serving"}),
        }
        .record(pool)
        .await
    }
}

impl DownloadEvent<'_> {
    pub(crate) async fn record(self, pool: &PgPool) -> sqlx::Result<()> {
        sqlx::query(
            "INSERT INTO download_events \
         (user_id, user_session_id, download_job_id, download_package_id, media_item_id, \
          device_identifier, event_type, reason, details) \
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
        )
        .bind(self.user_id)
        .bind(self.user_session_id)
        .bind(self.download_job_id)
        .bind(self.download_package_id)
        .bind(self.media_item_id)
        .bind(self.device_identifier)
        .bind(self.event_type)
        .bind(self.reason)
        .bind(self.details)
        .execute(pool)
        .await?;
        Ok(())
    }
}
